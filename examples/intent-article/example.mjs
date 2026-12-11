import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildArticleCoordinate, evaluateLawForExecution, validateLawSchema, isActiveAt } from '@nextera.one/openact-dfl-sdk';

// These are the actual published CommonJS entry points, not copied SDK code.
const require = createRequire(import.meta.url);
require('reflect-metadata');
const { LawArticlePresenceSensor, LawEvaluationSensor } = require('@nextera.one/axis-server-sdk/sensors');
const { normalizeSensorDecision } = require('@nextera.one/axis-server-sdk');
export const openlogs = require('@nextera.one/openlogs-sdk');

export const ACTOR = 'example:operator';
export const KEY_ID = 'example-run-key';
export const EVENT = 'dfl.intent.decision';
export const FIXTURE_TIME = 'T:greg.m3.c1.y26.m12.d5.h12.m0.s0.m0';
export const MAPPING = Object.freeze({
  intent: 'fixture.counter.add', law_id: 'law.fixture.counter', law_version: '1.0.0',
  article_id: 'art.counter.increment_limit', article_version: '1.0.0',
});
export const LAW = Object.freeze({
  law_id: MAPPING.law_id, version: MAPPING.law_version, title: 'Fixture counter law',
  status: 'active', created_tps: FIXTURE_TIME,
  articles: [{
    law_id: MAPPING.law_id, article_id: MAPPING.article_id, version: MAPPING.article_version,
    article_type: 'constraint', title: 'Bound a counter increment', content: 'Add between 1 and 5.',
    status: 'active', created_tps: FIXTURE_TIME,
    conditions: [{ field: 'amount', operator: '>=', value: 1 }, { field: 'amount', operator: '<=', value: 5 }],
  }],
});
export const CASES = Object.freeze([
  { id: 'allowed', intent: MAPPING.intent, amount: 3 },
  { id: 'denied', intent: MAPPING.intent, amount: 30 },
  { id: 'missing-mapping', intent: 'fixture.counter.unmapped', amount: 1 },
]);

function selectArticle(intent, law) {
  if (intent !== MAPPING.intent) return null;
  if (law.law_id !== MAPPING.law_id || law.version !== MAPPING.law_version) return null;
  return law.articles.find(article => article.law_id === MAPPING.law_id &&
    article.article_id === MAPPING.article_id && article.version === MAPPING.article_version) ?? null;
}

function reference(article) {
  return article ? buildArticleCoordinate({
    law_id: MAPPING.law_id, law_version: MAPPING.law_version,
    article_id: article.article_id, article_version: article.version,
    tps: FIXTURE_TIME,
  }) : null;
}

function validateRequest(request) {
  assert.ok(request && typeof request.id === 'string' && request.id.length > 0, 'A case ID is required');
  assert.ok(typeof request.intent === 'string' && request.intent.trim() === request.intent && request.intent.length > 0, 'A nonempty intent is required');
  assert.ok(Number.isSafeInteger(request.amount) && request.amount > 0, 'Amount must be a positive safe integer');
}

// This is application orchestration of two real sensors, not an AXIS server.
export async function admit(request, state, { law = LAW } = {}) {
  validateRequest(request);
  assert.ok(state && Number.isSafeInteger(state.counter) && state.counter >= 0, 'Invalid fixture state');
  assert.equal(validateLawSchema(law).ok, true, 'Fixture law must pass the real DFL schema validator');
  assert.equal(isActiveAt(law, FIXTURE_TIME), true, 'Fixture law must be active at its current TPS point');
  for (const item of law.articles) assert.equal(isActiveAt(item, FIXTURE_TIME), true, 'Fixture article must be active at its current TPS point');
  const article = selectArticle(request.intent, law);
  const input = { intent: request.intent, actorId: ACTOR, frameBody: { amount: request.amount }, metadata: {} };
  const presence = new LawArticlePresenceSensor({
    mode: 'strict', exemptIntents: [],
    getLawArticleCount: intent => selectArticle(intent, law) ? 1 : 0,
  });
  const evaluation = new LawEvaluationSensor({
    conditionalDecision: 'deny',
    evaluator: context => {
      const selected = selectArticle(context.intent, law);
      assert.ok(selected, 'No exact mapped article');
      return evaluateLawForExecution([selected], { amount: context.frameBody.amount }, FIXTURE_TIME);
    },
  });
  assert.equal(presence.supports(input), true, 'Required presence sensor was skipped');
  const presenceResult = await presence.run(input);
  let evaluationResult = null;
  if (normalizeSensorDecision(presenceResult).allow) {
    assert.equal(evaluation.supports(input), true, 'Required evaluator was skipped');
    evaluationResult = await evaluation.run(input);
  }
  // FLAG and THROTTLE never authorize this demo's side effect.
  const accepts = result => result !== null && !['DENY', 'FLAG', 'THROTTLE'].includes(result.action) && normalizeSensorDecision(result).allow === true;
  const allowed = accepts(presenceResult) && accepts(evaluationResult);
  const before = state.counter;
  if (allowed) {
    assert.ok(Number.isSafeInteger(before + request.amount), 'Counter overflow');
    state.counter += request.amount; // The only fixture action: an in-memory increment.
  }
  return {
    caseId: request.id, intent: request.intent, requestedAmount: request.amount,
    lawRef: reference(article), outcome: allowed ? 'allow' : 'deny',
    reason: !article ? 'missing_mapping' : input.metadata.lawEvaluation?.decision === 'conditional' ? 'conditional' : allowed ? 'article_permitted' : 'article_denied',
    actionExecuted: allowed, counterBefore: before, counterAfter: state.counter,
    sensors: { presence: presenceResult, evaluation: evaluationResult },
    evaluation: input.metadata.lawEvaluation ?? null,
  };
}

export function trustPolicy(trustedPublicKeyHex) {
  assert.match(trustedPublicKeyHex ?? '', /^[a-f0-9]{64}$/, 'An explicit trusted run public key is required');
  return {
    requireSignature: true, requireKid: true, requireTrustedKey: true, requireActorBinding: true,
    requireMonotonicTps: true, requireEventPolicy: true, allowedCalendars: ['greg'],
    trustedKeys: [{ kid: KEY_ID, publicKeyHex: trustedPublicKeyHex, actors: [ACTOR] }],
    eventPolicies: { [EVENT]: { allowedCalendars: ['greg'], allowedActorPrefixes: ['example:'] } },
  };
}

export async function signDecisions(decisions, keypair) {
  const chain = openlogs.createV2Chain(decisions.map((decision, index) => ({
    id: '01ARZ3NDEKTSV4RRFFQ69G5FA' + index, actor: ACTOR,
    tps: FIXTURE_TIME, event: EVENT, data: decision,
  })));
  return Promise.all(chain.map(record => openlogs.signV2Record(record, { ...keypair, kid: KEY_ID })));
}

export async function verifyExample(artifact, { trustedPublicKeyHex } = {}) {
  const policy = trustPolicy(trustedPublicKeyHex);
  const verification = await openlogs.verifyV2Chain(artifact.records, policy);
  assert.equal(verification.ok, true, 'OpenLogs integrity/signature/trust/semantic verification failed');
  for (const layer of ['integrity', 'signatures', 'trust', 'semantics', 'policy']) {
    assert.equal(verification[layer].ok, true, `OpenLogs ${layer} failed`);
  }
  assert.equal(artifact.records.length, CASES.length, 'Missing or additional decision records');
  // These application checks bind valid signed bytes to this fixture's request,
  // exact rule version and effect. Cryptographic verification alone cannot do so.
  let counter = 0;
  for (const [index, record] of artifact.records.entries()) {
    const request = CASES[index];
    const data = record.entry.data;
    assert.equal(record.entry.actor, ACTOR, 'Wrong record actor');
    assert.equal(record.entry.event, EVENT, 'Wrong record event');
    assert.equal(data.caseId, request.id, 'Wrong case binding');
    assert.equal(data.intent, request.intent, 'Wrong intent binding');
    assert.equal(data.requestedAmount, request.amount, 'Wrong amount binding');
    const article = selectArticle(request.intent, LAW);
    const result = article ? evaluateLawForExecution([article], { amount: request.amount }, FIXTURE_TIME) : null;
    const allowed = result?.decision === 'allow';
    assert.equal(data.lawRef, reference(article), 'Wrong law/article version binding');
    assert.equal(data.outcome, allowed ? 'allow' : 'deny', 'Wrong outcome binding');
    assert.equal(data.actionExecuted, allowed, 'Wrong effect binding');
    assert.equal(data.counterBefore, counter, 'Wrong before-state binding');
    if (allowed) counter += request.amount;
    assert.equal(data.counterAfter, counter, 'Wrong after-state binding');
  }
  assert.equal(artifact.finalCounter, counter, 'Wrong final fixture counter');
  return { openlogs: verification, applicationBindings: 'pass', finalCounter: counter };
}

export async function runExample({ keypair } = {}) {
  const keys = keypair ?? await openlogs.generateEd25519Keypair();
  const trustedPublicKeyHex = Buffer.from(keys.publicKey).toString('hex');
  const state = { counter: 0 }, decisions = [];
  for (const request of CASES) decisions.push(await admit(request, state));
  const artifact = {
    format: 'dfl-intent-article-example/1',
    scope: 'Local AXIS sensor admission, DFL evaluation and OpenLogs recording; no frame decoding, network service or real operation.',
    fixtureTime: 'Fixed example time; not a trusted-clock assertion.',
    publicKeyHex: trustedPublicKeyHex, finalCounter: state.counter,
    records: await signDecisions(decisions, keys),
  };
  artifact.verification = await verifyExample(artifact, { trustedPublicKeyHex });
  return artifact; // Private keys stay in memory and are never returned or logged.
}
