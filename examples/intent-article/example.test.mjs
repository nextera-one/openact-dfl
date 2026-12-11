import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { ACTOR, CASES, FIXTURE_TIME, LAW, MAPPING, admit, openlogs, runExample, signDecisions, trustPolicy, verifyExample } from './example.mjs';
import { parseCoordinate, validateLawSchema, isActiveAt } from '@nextera.one/openact-dfl-sdk';

const keys = await openlogs.generateEd25519Keypair();
const trustedPublicKeyHex = Buffer.from(keys.publicKey).toString('hex');
const artifact = await runExample({ keypair: keys });
const clone = value => JSON.parse(JSON.stringify(value));

test('actual public package pins and installed sensor exports match the lock', async () => {
  const require = createRequire(import.meta.url);
  const sensors = require('@nextera.one/axis-server-sdk/sensors');
  assert.equal(typeof sensors.LawArticlePresenceSensor, 'function');
  assert.equal(typeof sensors.LawEvaluationSensor, 'function');
  const manifest = JSON.parse(await readFile(new URL('package.json', import.meta.url)));
  const lock = JSON.parse(await readFile(new URL('package-lock.json', import.meta.url)));
  const evidence = JSON.parse(await readFile(new URL('dependency-evidence.json', import.meta.url)));
  for (const dependency of evidence.public_packages) {
    assert.equal(manifest.dependencies[dependency.name], dependency.version);
    const entry = lock.packages['node_modules/' + dependency.name];
    assert.equal(entry.version, dependency.version);
    assert.equal(entry.integrity, dependency.integrity);
  }
  for (const name of ['sdk', 'types']) {
    const entry = lock.packages['node_modules/@nextera.one/openact-dfl-' + name];
    assert.equal(entry.link, true);
    assert.equal(entry.resolved, '../../packages/dfl-' + name);
  }
});

test('real AXIS sensors allow/deny/missing-mapping; only allowed fixture changes memory', () => {
  const [allowed, denied, missing] = artifact.records.map(record => record.entry.data);
  assert.equal(allowed.outcome, 'allow');
  assert.equal(allowed.sensors.presence.action, 'ALLOW');
  assert.equal(allowed.sensors.evaluation.allow, true);
  assert.equal(allowed.counterAfter, 3);
  assert.equal(denied.outcome, 'deny');
  assert.equal(denied.sensors.evaluation.action, 'DENY');
  assert.equal(denied.actionExecuted, false);
  assert.equal(denied.counterAfter, denied.counterBefore);
  assert.equal(missing.reason, 'missing_mapping');
  assert.equal(missing.sensors.presence.action, 'DENY');
  assert.equal(missing.sensors.evaluation, null);
  assert.equal(missing.actionExecuted, false);
  assert.equal(missing.lawRef, null);
  assert.equal(artifact.finalCounter, 3);
});

test('intent mapping selects exact law/article versions; target metadata cannot authorize another intent', async () => {
  assert.equal(validateLawSchema(LAW).ok, true);
  assert.equal(isActiveAt(LAW, FIXTURE_TIME), true);
  assert.equal(isActiveAt(LAW.articles[0], FIXTURE_TIME), true);
  const parsed = parseCoordinate(artifact.records[0].entry.data.lawRef);
  for (const key of ['law_id', 'law_version', 'article_id', 'article_version']) assert.equal(parsed[key], MAPPING[key]);
  assert.equal(parsed.tps, FIXTURE_TIME);
  for (const changed of [
    { ...clone(LAW), version: '9.0.0' },
    { ...clone(LAW), articles: [{ ...clone(LAW.articles[0]), version: '9.0.0' }] },
  ]) {
    const state = { counter: 0 };
    const result = await admit(CASES[0], state, { law: changed });
    assert.equal(result.reason, 'missing_mapping');
    assert.equal(result.actionExecuted, false);
    assert.equal(state.counter, 0);
  }
  const changed = clone(LAW);
  changed.articles[0].target = ['fixture.counter.unmapped'];
  const result = await admit(CASES[2], { counter: 0 }, { law: changed });
  assert.equal(result.outcome, 'deny');
  const overridden = await admit({ ...CASES[1], lawRef: 'dfl://L:permissive;LV:1.0.0' }, { counter: 0 });
  assert.equal(overridden.outcome, 'deny');
  assert.equal(overridden.lawRef, artifact.records[1].entry.data.lawRef);
});

test('application validates intents/amounts before a sensor applicability skip; conditional is denied', async () => {
  for (const bad of ['', ' ', null]) await assert.rejects(admit({ id: 'bad', intent: bad, amount: 1 }, { counter: 0 }), /intent/);
  for (const amount of [0, -1, NaN, Infinity, 1.5, '3']) await assert.rejects(admit({ ...CASES[0], amount }, { counter: 0 }), /Amount/);
  const law = clone(LAW);
  law.articles[0].article_type = 'obligation';
  const state = { counter: 0 };
  const result = await admit(CASES[0], state, { law });
  assert.equal(result.evaluation.decision, 'conditional');
  assert.equal(result.sensors.evaluation.action, 'DENY');
  assert.equal(result.actionExecuted, false);
  assert.equal(state.counter, 0);
});

test('real OpenLogs chain verifies all layers using caller-trusted key and actor', async () => {
  const verified = await verifyExample(artifact, { trustedPublicKeyHex });
  assert.equal(verified.finalCounter, 3);
  for (const layer of ['integrity', 'signatures', 'trust', 'semantics', 'policy']) assert.equal(verified.openlogs[layer].ok, true);
  assert.equal(verified.openlogs.trust.actorBound, 3);
  assert.equal(artifact.records[0].prev_hash, null);
  assert.equal(artifact.records[1].prev_hash, artifact.records[0].hash);
  assert.equal(artifact.records[2].prev_hash, artifact.records[1].hash);
  await assert.rejects(verifyExample(artifact), /explicit trusted/);
  const untrusted = await openlogs.generateEd25519Keypair();
  await assert.rejects(verifyExample(artifact, { trustedPublicKeyHex: Buffer.from(untrusted.publicKey).toString('hex') }), /verification failed/);
  const wrongActorPolicy = trustPolicy(trustedPublicKeyHex);
  wrongActorPolicy.trustedKeys[0].actors = ['example:someone-else'];
  assert.equal((await openlogs.verifyV2Chain(artifact.records, wrongActorPolicy)).ok, false);
});

test('full verifier rejects hash, law reference, outcome, signature and chain mutations', async () => {
  const mutations = [
    copy => { copy.records[0].hash = '0'.repeat(64); },
    copy => { copy.records[0].entry.data.lawRef = 'dfl://L:other;LV:1.0.0'; },
    copy => { copy.records[1].entry.data.outcome = 'allow'; },
    copy => { copy.records[0].sig.sigHex = '0'.repeat(128); },
    copy => { copy.records[1].prev_hash = null; },
    copy => { copy.records.reverse(); },
  ];
  for (const mutate of mutations) {
    const copy = clone(artifact); mutate(copy);
    await assert.rejects(verifyExample(copy, { trustedPublicKeyHex }), /verification failed/);
  }
});

test('recomputed/re-signed unknown-key records remain untrusted', async () => {
  const unknown = await openlogs.generateEd25519Keypair();
  const copy = clone(artifact);
  copy.records = await signDecisions(copy.records.map(record => record.entry.data), unknown);
  const result = await openlogs.verifyV2Chain(copy.records, trustPolicy(trustedPublicKeyHex));
  assert.equal(result.integrity.ok, true);
  assert.equal(result.signatures.ok, true);
  assert.equal(result.trust.ok, false);
  await assert.rejects(verifyExample(copy, { trustedPublicKeyHex }), /verification failed/);
});

test('valid trusted signatures still require application law/outcome/effect bindings', async () => {
  for (const [change, reason] of [
    [data => { data[0].lawRef = data[0].lawRef.replace('AV:1.0.0', 'AV:9.0.0'); }, /law\/article version binding/],
    [data => { data[1].outcome = 'allow'; }, /outcome binding/],
    [data => { data[1].actionExecuted = true; }, /effect binding/],
  ]) {
    const copy = clone(artifact);
    const decisions = copy.records.map(record => record.entry.data); change(decisions);
    copy.records = await signDecisions(decisions, keys);
    assert.equal((await openlogs.verifyV2Chain(copy.records, trustPolicy(trustedPublicKeyHex))).ok, true);
    await assert.rejects(verifyExample(copy, { trustedPublicKeyHex }), reason);
  }
});

test('serialized output contains public proof and no private signing material', () => {
  const serialized = JSON.stringify(artifact);
  assert.doesNotMatch(serialized, /privateKey|secretKey|BEGIN PRIVATE KEY/i);
  assert.equal(serialized.includes(Buffer.from(keys.privateKey).toString('hex')), false);
  assert.equal(serialized.includes(Buffer.from(keys.privateKey).toString('base64')), false);
  assert.equal(artifact.records.length, CASES.length);
  assert.equal(artifact.records.every(record => record.entry.actor === ACTOR), true);
  assert.equal(MAPPING.intent, CASES[0].intent);
});
