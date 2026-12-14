import {createHash} from 'node:crypto';
import {applyStaticReadingUI,copyStaticReadingStyles} from './reading/scripts/static-reading-ui.mjs';
import {copyReadingAssets} from './reading/scripts/reading-ui.mjs';
import {pageMetadata} from './seo.mjs';
import {projectInfo, projectMark, presentationHead, homepageBody, documentationNotice, documentationPath, copyPresentationAssets} from './presentation.mjs';
import { mkdir, readFile, writeFile, rm, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { pages, escape } from './pages.mjs';

export const root = fileURLToPath(new URL('./', import.meta.url));
export const output = join(root, 'dist');
export const origin = 'https://dfl.openat.nextera.one';
const examples = JSON.parse(await readFile(join(root, 'examples.json')));
const intentExample = JSON.parse(await readFile(join(root, 'intent-example.json')));
export const routes = pages(examples, intentExample);
const presentation = projectInfo(JSON.parse(await readFile(join(root, 'opp.json'))));
export const canonicalPaths = [...routes.map(page => page.path), documentationPath];
const navigation = [['/','DFL'],['/spec/','Specification'],['/articles/','Articles'],['/coordinates/','Coordinates'],['/integration/','Integration'],['/examples/intent-article/','Example']];
const appearanceStyleHash=createHash('sha256').update(await readFile(join(root,'styles.css'))).digest('hex').slice(0,12);
function document(page, noindex = false) {
  const homepage = page.path === '/';
  return presentationHead(applyStaticReadingUI(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(page.title)} · Open@Nextera</title><meta name="description" content="${escape(page.description)}"><meta name="color-scheme" content="light dark">${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${origin}${page.path}">`}${pageMetadata({siteURL:origin+'/',url:origin+page.path,title:page.title+' · Open@Nextera',description:page.description,siteName:'DFL — Digital Fabric Law',noindex})}<link rel="stylesheet" href="/styles.css?v=${appearanceStyleHash}"><link rel="alternate https://opp.openat.nextera.one/relations/project/" type="application/json" title="OPP project record" href="/opp.json"></head>
<body><a class="skip" href="#main">Skip to content</a><header><div class="header-inner"><a class="brand" href="/" aria-label="DFL home">${projectMark}<span>Digital Fabric Law</span></a></div><nav aria-label="Main">${navigation.map(([url,label])=>`<a href="${url}"${url===page.path?' aria-current="page"':''}>${label}</a>`).join('')}</nav></header>
<main${homepage ? ' tabindex="-1"' : ''} id="main">${homepage ? homepageBody(page.body, presentation) : page.body}</main><footer><a href="https://openat.nextera.one/">Open@Nextera directory</a><a href="/history/">History &amp; status</a><a href="/license/">License &amp; source</a><a href="/opp.json">OPP record</a><p>DFL · versioned application rules · experimental reference work</p></footer></body></html>\n`,{"legacyThemeKey": "dfl-color-theme"}), homepage);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  for (const page of routes) {
    const directory = join(output, page.path);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.html'), document(page));
  }
  await writeFile(join(output, '404.html'), document({path:'/404.html',title:'Page not found',description:'Return to the DFL documentation.',body:'<h1>Page not found.</h1><p>Explore the <a href="/">DFL reference</a> or <a href="https://openat.nextera.one/">Open@Nextera directory</a>.</p>'},true));
  await writeFile(join(output, 'documentation.html'), documentationNotice(presentation));
  await copyPresentationAssets(output);
  for (const name of ['styles.css','theme.js','opp.json','LICENSE-MIT.txt']) await copyFile(join(root,name),join(output,name));
  await copyFile(join(root, 'intent-example.json'), join(output, 'examples/intent-article/record.json'));
  await writeFile(join(output,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  await writeFile(join(output,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(p=>`<url><loc>${origin}${p.path}</loc></url>`).join('')}  <url><loc>${origin}${documentationPath}</loc></url>
</urlset>\n`);
  await writeFile(join(output,'llms.txt'),'# DFL — Digital Fabric Law\n\nNextera OpenAct DFL describes versioned application laws and articles, dfl:// references and condition evaluation. Experimental reference work; consumers configure intent mapping and enforcement. This host serves documentation and an OPP record, not a live law service.\n\n'+routes.map(p=>`- [${p.title}](${origin}${p.path}): ${p.description}`).join('\n')+`\n- [Project record](${origin}/opp.json)\n- [Public source](https://github.com/nextera-one/openact-dfl)\n\nThe authored DFL project is licensed MIT; upstream dependencies retain their own terms. DFL-1.0.0 is a specification label, not an umbrella package release.\n\n- [Documentation, license and privacy](${origin}${documentationPath})\n`);
  await copyReadingAssets(output);
  await copyStaticReadingStyles(output);
  console.log(`Built ${routes.length} routes and a closed static presence.`);
}
