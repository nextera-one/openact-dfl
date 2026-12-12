import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { root, output, origin, routes } from './build.mjs';
import { sourceExamples } from './probe-examples.mjs';

const expected = ['index.html','spec/index.html','articles/index.html','coordinates/index.html','integration/index.html','history/index.html','license/index.html','examples/intent-article/index.html','examples/intent-article/record.json','404.html','styles.css','theme.js','opp.json','robots.txt','sitemap.xml','llms.txt','LICENSE-MIT.txt','openat-reading.css','openat-reading.js'].sort();
async function files(directory, prefix = '') {
  const result = [];
  for (const entry of await readdir(directory)) {
    const path = join(directory, entry), relative = prefix + entry;
    const stat = await lstat(path);
    assert.equal(stat.isSymbolicLink(), false, relative + ' symlink');
    if (stat.isDirectory()) result.push(...await files(path, relative + '/'));
    else { assert.ok(stat.isFile()); result.push(relative); }
  }
  return result.sort();
}

test('closed artifact contains only the authored public pages and signed example', async () => {
  assert.deepEqual(await files(output), expected);
});

test('all eight routes have a single canonical, useful no-JS content and accessible navigation', async () => {
  for (const page of routes) {
    const html = await readFile(join(output,page.path,'index.html'),'utf8');
    assert.equal((html.match(/<h1>/g)||[]).length,1);
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
    assert.ok(html.includes(`rel="canonical" href="${origin}${page.path}"`));
    assert.ok(html.includes('<a class="skip" href="#main">Skip to content</a>'));
    assert.ok(html.includes('id="main"'));
    assert.ok(html.includes('aria-label="Main"'));
    assert.ok(html.includes('data-openat-theme'));
    assert.ok(html.includes('data-openat-reading'));
    assert.ok(html.includes('rel="alternate https://opp.openat.nextera.one/relations/project/" type="application/json"'));
    assert.ok(html.length > 2000);
    assert.equal((html.match(/data-openat-reading-script/g)||[]).length,1);
    assert.ok(/src="\/openat-reading\.js\?v=[a-f0-9]{12}"/.test(html));
  }
});

test('all local links and fragments resolve; documentation pages cannot submit actions', async () => {
  for (const name of expected.filter(v=>v.endsWith('.html'))) {
    const html = await readFile(join(output,name),'utf8');
    assert.doesNotMatch(withoutAppearance(html),/<form\b|<iframe\b|on(?:click|submit)=|https:\/\/[^" ]+\.js[" ]/i);
    for (const [,raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (raw.startsWith('https:')) continue;
      assert.ok(raw.startsWith('/') || raw.startsWith('#'),raw);
      const url = new URL(raw, origin + '/' + name);
      let relative = decodeURIComponent(url.pathname).slice(1);
      if (!relative || relative.endsWith('/')) relative += 'index.html';
      assert.ok(expected.includes(relative), `${name} -> ${relative}`);
      if (url.hash) {
        const target = await readFile(join(output,relative),'utf8');
        assert.ok(target.includes(`id="${url.hash.slice(1)}"`),raw);
      }
    }
  }
});

test('canonical OPP bytes identify owner-granted MIT without changing maturity or release', async () => {
  const original = await readFile(join(root,'opp.json'));
  assert.deepEqual(await readFile(join(output,'opp.json')),original);
  const record = JSON.parse(original);
  assert.equal(record.opp_version,'0.3');
  assert.equal(record.id,'urn:opp:project:nextera-one:openact-dfl');
  assert.equal(record.payload.links.home,origin + '/');
  assert.equal(record.payload.links.source,'https://github.com/nextera-one/openact-dfl');
  assert.equal(record.payload.license,'MIT');
  assert.equal(record.payload.release_status,'experimental');
  assert.equal(record.payload.deployment_status,'published');
  assert.equal(record.version,undefined);
  assert.equal(record.released,undefined);
});

test('documented examples equal unchanged local source results; source never ships', async () => {
  assert.deepEqual(JSON.parse(JSON.stringify(await sourceExamples())),JSON.parse(await readFile(join(root,'examples.json'),'utf8')));
  assert.ok(expected.every(name=>!name.includes('sdk')&&!name.endsWith('.ts')&&!name.endsWith('.map')));
  const script = await readFile(join(output,'openat-reading.js'),'utf8');
  assert.doesNotMatch(script,/fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|https?:|import\s/);
  assert.ok(script.includes("'openat-theme'"));
});

test('discovery lists exactly the eight canonical documentation routes', async () => {
  const sitemap = await readFile(join(output,'sitemap.xml'),'utf8');
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]),routes.map(page=>origin+page.path));
  assert.ok((await readFile(join(output,'robots.txt'),'utf8')).includes(origin+'/sitemap.xml'));
  const llms = await readFile(join(output,'llms.txt'),'utf8');
  for (const page of routes) assert.ok(llms.includes(origin+page.path));
  assert.ok(llms.includes('not a live law service'));
});

test('the example page and download describe the same public decision records', async () => {
  const original = await readFile(join(root, 'intent-example.json'));
  assert.deepEqual(await readFile(join(output, 'examples/intent-article/record.json')), original);
  const artifact = JSON.parse(original);
  assert.deepEqual(artifact.records.map(record => record.entry.data.outcome), ['allow', 'deny', 'deny']);
  assert.deepEqual(artifact.records.map(record => record.entry.data.actionExecuted), [true, false, false]);
  assert.equal(artifact.records[2].entry.data.reason, 'missing_mapping');
  assert.equal(artifact.finalCounter, 3);
  assert.equal(artifact.verification.applicationBindings, 'pass');
  for (const layer of ['integrity', 'signatures', 'trust', 'semantics', 'policy']) assert.equal(artifact.verification.openlogs[layer].ok, true);
  const html = await readFile(join(output, 'examples/intent-article/index.html'), 'utf8');
  assert.ok(html.includes(artifact.publicKeyHex));
  assert.ok(html.includes('record.json'));
  assert.ok(html.includes('npm test --workspace @nextera.one/openact-dfl-sdk'));
  assert.doesNotMatch(original.toString(), /privateKey|secretKey|BEGIN PRIVATE KEY/i);
  assert.equal(artifact.records[0].entry.data.lawRef, artifact.records[1].entry.data.lawRef);
  assert.match(artifact.records[0].entry.data.lawRef, /@T:/);
  const home = await readFile(join(output, 'index.html'), 'utf8');
  assert.ok(home.includes('href="/examples/intent-article/"'));
});

test('integration and license pages retain the key source boundaries', async () => {
  const integration = await readFile(join(output,'integration/index.html'),'utf8');
  for (const text of ['LawArticlePresenceSensor','LawEvaluationSensor','application callback','Strict mode','audit mode','not automatically']) assert.ok(integration.includes(text),text);
  const coordinates = await readFile(join(output,'coordinates/index.html'),'utf8');
  assert.match(coordinates, /legacy/i);
  assert.ok(coordinates.includes('remain strings'));
  const license = await readFile(join(output,'license/index.html'),'utf8');
  assert.ok(license.includes('DFL is licensed under MIT.'));
  assert.ok(license.includes('Dependency licenses, upstream notices'));
  assert.deepEqual(await readFile(join(output,'LICENSE-MIT.txt')),await readFile(join(root,'LICENSE-MIT.txt')));
  assert.match(await readFile(join(output,'LICENSE-MIT.txt'),'utf8'),/Copyright \(c\) Nextera\.one/);
  const notfound = await readFile(join(output,'404.html'),'utf8');
  assert.ok(notfound.includes('name="robots" content="noindex"'));
});

function withoutAppearance(html){
 assert.match(html,/data-theme="light"/);assert.match(html,/data-reading="false"/);
 assert.equal((html.match(/data-openat-theme(?=\s|>)/g)||[]).length,1);
 assert.equal((html.match(/data-openat-reading(?=\s|>)/g)||[]).length,1);
 assert.equal((html.match(/data-openat-js-notice/g)||[]).length,1);
 assert.match(html,/<body\b[^>]*>\s*<div class="openat-js-note" data-openat-js-notice role="note">/);
 assert.ok(html.includes('<span aria-hidden="true">⚠️</span>'));
 return html.replace(/<script data-openat-reading-script src="\/(?:adapters\/)?openat-reading\.js\?v=[a-f0-9]{12}"><\/script>/g,'');
}
