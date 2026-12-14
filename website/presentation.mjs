// Authored presentation templates and reviewed facts. No network or build-time clock.
import {createHash} from 'node:crypto';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {escape} from './pages.mjs';
import {staticReadingAssets} from './reading/scripts/static-reading-ui.mjs';

export const documentationPath = '/documentation.html';
export const profile = JSON.parse(await readFile(new URL('./presentation/profile.json', import.meta.url)));
const assetInputs = [
  ['logo.svg', 'openat-project-logo', 'svg'],
  ['logo.png', 'openat-project-logo', 'png'],
  ['logo.css', 'openat-project-logo', 'css'],
  ['document-profile.css', 'openat-document-profile', 'css'],
];
const assets = await Promise.all(assetInputs.map(async ([file, stem, extension]) => {
  const bytes = await readFile(new URL('./presentation/' + file, import.meta.url));
  const digest = createHash('sha256').update(bytes).digest('hex');
  return {file, path: `assets/${stem}.${digest.slice(0, 16)}.${extension}`, bytes};
}));
export const presentationAssets = Object.freeze(Object.fromEntries(assets.map(asset => [asset.file, asset.path])));
const svg = presentationAssets['logo.svg'], png = presentationAssets['logo.png'];
const logoStyle = presentationAssets['logo.css'], documentStyle = presentationAssets['document-profile.css'];

function checkedRevision(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) !== value) {
    throw new Error('Documentation revision must be an explicitly reviewed civil date');
  }
  return value;
}
export function projectInfo(record, configuration = profile) {
  checkedRevision(configuration.documentationRevision);
  if (record.owner !== configuration.owner || record.payload.links.home !== 'https://dfl.openat.nextera.one/') {
    throw new Error('Review presentation stewardship and canonical identity before changing them');
  }
  return {...configuration, title: record.payload.title};
}
export function documentationMetadata(info) {
  const revision = checkedRevision(info.documentationRevision);
  return `<div class="openat-doc-details">
<p><strong>${escape(info.status)}</strong> · Documentation version <time datetime="${revision}">${revision}</time> · Updated <time datetime="${revision}">${revision}</time></p>
<p><a href="${escape(info.owner)}">Stewarded by ${escape(info.steward)}</a> · <a href="/documentation.html#license">Documentation license information</a></p>
<p class="openat-doc-declaration">Free to read. No registration required. <a href="/documentation.html#privacy">Privacy information</a>.</p>
</div>`;
}
export const projectMark = `<img class="openat-project-mark" data-openat-project-logo="" src="/${svg}" width="34" height="34" alt="">`;
export function presentationHead(html, homepage = false) {
  if ((html.match(/<\/head>/g) || []).length !== 1) throw new Error('Expected one complete document head');
  const links = `<link rel="icon" type="image/png" sizes="512x512" href="/${png}">
<link rel="icon" type="image/svg+xml" sizes="any" href="/${svg}">
<link rel="apple-touch-icon" href="/${png}">
<link rel="stylesheet" href="/${logoStyle}">
${homepage ? `<link rel="stylesheet" href="/${documentStyle}">\n` : ''}`;
  return html.replace('</head>', links + '</head>');
}
export function homepageBody(body, info) {
  if ((body.match(/<\/h1>/g) || []).length !== 1) throw new Error('Expected one authored homepage heading');
  return body.replace('</h1>', '</h1>' + documentationMetadata(info));
}
export function documentationNotice(info) {
  const title = escape(info.title), legal = info.documentationLicense;
  // This notice records the reviewed logging configuration, not a new privacy promise.
  if (info.accessLoggingConfirmed !== true || info.logRetentionVerified !== false) {
    throw new Error('Review the authored privacy notice when logging evidence changes');
  }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Documentation information · ${title}</title>
<meta name="description" content="Documentation license, access, privacy and review information for ${title}.">
<link rel="canonical" href="https://dfl.openat.nextera.one/documentation.html">
<link rel="https://opp.openat.nextera.one/relations/project/" type="application/json" href="/opp.json">
<link rel="icon" type="image/png" sizes="512x512" href="/${png}">
<link rel="icon" type="image/svg+xml" sizes="any" href="/${svg}">
<link rel="stylesheet" href="/openat-static.css?v=${staticReadingAssets.cssHash.slice(0,12)}">
<link rel="stylesheet" href="/${logoStyle}">
<link rel="stylesheet" href="/${documentStyle}">
</head><body class="openat-doc-page"><a class="openat-doc-skip" href="#main">Skip to main content</a>
<nav aria-label="Project navigation"><a class="brand" href="/">${projectMark}${title}</a></nav>
<div class="openat-reading-tools" aria-label="Appearance">
<label><input type="checkbox" id="openat-dark" autocomplete="off"> Dark mode</label>
<label><input type="checkbox" id="openat-reading" autocomplete="off"> Reading mode</label>
</div><main id="main" tabindex="-1"><header>
<h1>Documentation information</h1>${documentationMetadata(info)}
</header><section id="license"><h2>Documentation license</h2><p>${escape(legal.text)}</p>
<p><a href="${escape(legal.url)}">License evidence and scope</a>.</p></section>
<section id="privacy"><h2>Privacy and access</h2><p>The homepage and this notice load without an account.
The appearance controls use CSS and do not write browser storage. Opening a linked destination makes a request to that service.</p>
<p>The web server is configured to record access requests. The log retention period was not verified. Standard request logs can contain a network address, requested URL and time.</p></section>
<section id="assessment"><h2>Presentation review</h2>
<p>The homepage and this notice were reviewed against the automated checks in the
<a href="https://opp.openat.nextera.one/presentation-profile/">Open Presentation Profile v0.4.0 draft</a>.</p>
<p>Documentation licensing review status: ${escape(legal.status)}. A full accessibility and operational review remains pending.</p>
</section></main></body></html>
`;
}
export async function copyPresentationAssets(directory) {
  await mkdir(join(directory, 'assets'), {recursive: true});
  for (const asset of assets) await writeFile(join(directory, asset.path), asset.bytes);
}
