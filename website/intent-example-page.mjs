export function intentExamplePage(example, { escape, code, table }) {
  const decisions = example.records.map(record => record.entry.data);
  const firstReference = decisions.find(decision => decision.lawRef)?.lawRef;
  const layers = [
    ['integrity', 'Record hashes and chain links'],
    ['signatures', 'Ed25519 signatures'],
    ['trust', 'The application-selected signer and actor'],
    ['semantics', 'Record time and event semantics'],
    ['policy', 'The supplied verification policy'],
  ];
  const repository = 'https://github.com/nextera-one/openact-dfl';
  return {
    path: '/examples/intent-article/',
    title: 'Intent → article → decision → record',
    description: 'A runnable local example using real AXIS admission sensors, versioned DFL articles and verified signed OpenLogs records.',
    body: `
      <p class="eyebrow">Runnable local example · Node 24</p>
      <h1>See the rule behind an action.</h1>
      <p class="lead">An intent asks to add to a counter. AXIS checks its article mapping, DFL evaluates the rule, and OpenLogs records the decision. Only the permitted request changes the in-memory counter.</p>
      <p>This page displays a recorded local run. You can inspect its signed records or run the example yourself using the commands below.</p>
      <div class="actions"><a class="button" href="/examples/intent-article/record.json" download>Download the signed run</a><a href="${repository}/tree/main/examples/intent-article">Read the example source →</a></div>
      <section><h2>One intent. One exact article.</h2>
      <p><code>fixture.counter.add</code> maps to law <code>law.fixture.counter</code> version <code>1.0.0</code> and article <code>art.counter.increment_limit</code> version <code>1.0.0</code>. The article permits an increment from 1 through 5. This reference identifies that rule:</p>
      ${code(firstReference)}
      <p>The application selects those exact versions. Article text or a matching title alone does not select a rule.</p></section>
      <section><h2>Three requests, three explained outcomes</h2>
      <p class="outcome-hint">Scroll the table horizontally to compare all columns.</p>
      <div class="outcome-comparison">${table(['Case', 'Request', 'Decision', 'Counter'], decisions.map(decision => [
        escape(decision.caseId),
        `<code>${escape(decision.intent)}</code><br>Amount: ${escape(decision.requestedAmount)}`,
        `<strong>${escape(decision.outcome)}</strong><br>${escape(decision.reason.replaceAll('_', ' '))}`,
        `${escape(decision.counterBefore)} → ${escape(decision.counterAfter)}<br>${decision.actionExecuted ? 'Action performed' : 'Action blocked'}`,
      ]))}</div>
      <p>The counter starts at 0 and ends at <strong>${escape(example.finalCounter)}</strong>. The denied request leaves it unchanged. An unmapped intent stops at the article-presence check, before condition evaluation.</p></section>
      <section><h2>What actually runs</h2><ol class="steps">
      <li><strong>Check the mapping.</strong> The published AXIS <code>LawArticlePresenceSensor</code> runs in strict mode with no exempt intents.</li>
      <li><strong>Evaluate the article.</strong> A supplied evaluator calls the local DFL <code>evaluateLawForExecution</code> function. The AXIS <code>LawEvaluationSensor</code> denies conditional results.</li>
      <li><strong>Apply the decision.</strong> The application validates the request and permits its fixture action only after both checks allow it. Flags and throttles do not authorize the action.</li>
      <li><strong>Retain the evidence.</strong> OpenLogs hashes and signs all three decision records, including the exact article reference, outcome and counter values.</li></ol>
      <p>The example uses published <code>@nextera.one/axis-server-sdk@3.0.0</code>, <code>@nextera.one/openlogs-sdk@2.2.0</code> and <code>reflect-metadata@0.2.2</code>, plus the built DFL source from this repository. It uses the packages’ working CommonJS entry points from Node; it starts no AXIS transport or server.</p></section>
      <section><h2>Check the record, its signer and its meaning</h2>
      ${table(['Verification layer', 'Recorded result'], layers.map(([key, label]) => [
        label, example.verification.openlogs[key].ok ? 'Pass' : 'Fail',
      ]))}
      <p>Application checks also bind each signed record to the expected intent, article version, decision and counter effect. Those checks ${example.verification.applicationBindings === 'pass' ? 'passed' : 'failed'}.</p>
      <p>A fresh signing key is generated for each local run. Its private key stays in memory. Verification uses the public key explicitly selected by that run’s application; it does not accept any key merely because a record contains it. For this downloadable fixture, that public key is:</p>
      ${code(example.publicKeyHex)}
      <p>The key identifies this example run, not an external authority. The tests reject changed records, broken links, unknown signing keys, and even validly re-signed records whose law, outcome or effect no longer matches the application’s expected decision.</p></section>
      <section><h2>Run it locally</h2><p>Clone the public repository and use Node 24. The DFL changes are unreleased source work; installing the separately published DFL package is not the same checkout.</p>
      ${code(`git clone https://github.com/nextera-one/openact-dfl.git
cd openact-dfl
npm ci --ignore-scripts --workspace @nextera.one/openact-dfl-types --workspace @nextera.one/openact-dfl-sdk --include-workspace-root
npm test --workspace @nextera.one/openact-dfl-sdk
npm ci --prefix examples/intent-article --ignore-scripts --workspaces=false
npm test --prefix examples/intent-article --workspaces=false
node examples/intent-article/run.mjs > example-run.json`)}
      <p>Each new run produces its own public key and signatures. To check the download shown on this page, save it as <code>downloaded-run.json</code> and use this fixture’s key:</p>
      ${code(`node examples/intent-article/run.mjs --verify downloaded-run.json --trusted-key ${example.publicKeyHex}`)}
      <p><a href="${repository}/tree/main/examples/intent-article">Source, locked dependencies and tests</a> · <a href="${repository}/blob/main/docs/TPS-COMPATIBILITY.md">TPS compatibility contract</a>.</p></section>
      <aside><h2>Time and enforcement boundaries</h2><p>The fixture uses a fixed current TPS Gregorian point and checks its DFL law/article metadata. Time compatibility tests cover supported current forms, millisecond boundaries and legacy behavior. Legacy <code>TPS.y…</code> references keep their existing ordering; mixed legacy/current comparisons fail because no conversion epoch is defined.</p><p>This is a local application pipeline with a small memory-only effect. The site publishes the example and records; it does not enable strict enforcement in existing production applications or provide an execution endpoint. <a href="/coordinates/">Read the supported time forms</a>.</p></aside>
    `,
  };
}
