import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir, lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {root, output} from './build.mjs';
import {profile, projectInfo, presentationAssets, documentationMetadata, documentationNotice, homepageBody, presentationHead} from './presentation.mjs';

async function inventory(directory, prefix = '') {
  const files = {};
  for (const name of await readdir(directory)) {
    const path = join(directory, name), relative = prefix + name;
    const entry = await lstat(path);
    assert.equal(entry.isSymbolicLink(), false, relative);
    if (entry.isDirectory()) Object.assign(files, await inventory(path, relative + '/'));
    else {
      assert.ok(entry.isFile(), relative);
      const body = await readFile(path);
      files[relative] = {sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length};
    }
  }
  return files;
}

test('the complete source build matches the independently approved 25-file live inventory', async () => {
  const approved = JSON.parse(await readFile(join(root, 'presentation/approved-live-files.json')));
  assert.equal(approved.host, 'dfl.openat.nextera.one');
  assert.equal(approved.documentationRevision, profile.documentationRevision);
  assert.equal(Object.keys(approved.files).length, 25);
  assert.deepEqual(await inventory(output), approved.files);
});

test('all ten HTML pages retain the approved local project mark and favicon assets', async () => {
  const files = await inventory(output), htmlFiles = Object.keys(files).filter(name => name.endsWith('.html'));
  assert.equal(htmlFiles.length, 10);
  for (const name of htmlFiles) {
    const html = await readFile(join(output, name), 'utf8');
    assert.equal((html.match(/data-openat-project-logo=""/g) || []).length, 1, name);
    assert.ok(html.includes(`src="/${presentationAssets['logo.svg']}"`), name);
    for (const kind of ['logo.png', 'logo.svg', 'logo.css']) assert.ok(html.includes(`href="/${presentationAssets[kind]}"`), name);
    assert.equal(html.includes(`href="/${presentationAssets['document-profile.css']}"`),
      ['index.html', 'documentation.html'].includes(name), name);
  }
});

test('reviewed homepage facts, dated document revision and notice scopes stay separate from OPP release facts', async () => {
  const home = await readFile(join(output, 'index.html'), 'utf8');
  const notice = await readFile(join(output, 'documentation.html'), 'utf8');
  const record = JSON.parse(await readFile(join(output, 'opp.json')));
  assert.equal(profile.documentationRevision, '2026-12-14');
  assert.notEqual(record.updated_at.slice(0, 10), profile.documentationRevision);
  for (const html of [home, notice]) {
    assert.equal((html.match(/Documentation version <time /g) || []).length, 1);
    assert.ok(html.includes(`datetime="${profile.documentationRevision}"`));
    assert.ok(html.includes('Stewarded by Nextera'));
    assert.ok(html.includes('Free to read. No registration required.'));
    assert.ok(html.includes('href="/documentation.html#license"'));
    assert.ok(html.includes('href="/documentation.html#privacy"'));
    assert.doesNotMatch(html, /<script(?! type="application\/ld\+json")|<form\b|<iframe\b|localStorage|sessionStorage|data-openat-reading-script/);
  }
  assert.match(home, /<main tabindex="-1" id="main">/);
  assert.ok(notice.includes(profile.documentationLicense.text));
  assert.ok(notice.includes('The web server is configured to record access requests.'));
  assert.ok(notice.includes('The log retention period was not verified.'));
  assert.ok(notice.includes('A full accessibility and operational review remains pending.'));
  assert.ok(notice.includes('id="assessment"'));
  assert.equal('version' in record, false); assert.equal('released' in record, false);
});

test('presentation inputs require reviewed dates and identity, escape text and reject ambiguous templates', async () => {
  const record = JSON.parse(await readFile(join(root, 'opp.json')));
  assert.throws(() => projectInfo(record, {...profile, documentationRevision: '2026-02-30'}), /reviewed civil date/);
  assert.throws(() => projectInfo({...record, owner: 'https://unreviewed.invalid/'}), /stewardship/);
  const malicious = {...projectInfo(record), title: '<img src=x onerror=alert(1)>', steward: '<script>bad()</script>'};
  assert.ok(documentationNotice(malicious).includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(documentationMetadata(malicious).includes('&lt;script&gt;bad()&lt;/script&gt;'));
  assert.throws(() => homepageBody('<h1>One</h1><h1>Two</h1>', malicious), /one authored/);
  assert.throws(() => presentationHead('<body></body>'), /one complete/);
  assert.throws(() => documentationNotice({...projectInfo(record), logRetentionVerified: true}), /logging evidence/);
});
