// Read-only, isolated examples from the existing source. No service starts.
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export async function sourceExamples() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const temporary = await mkdtemp(join(tmpdir(), 'dfl-doc-examples-'));
  try {
    await writeFile(join(temporary, 'package.json'), '{"type":"module"}');
    for (const name of ['parser', 'serializer', 'context', 'errors', 'evaluator', 'tps']) {
      let code = await readFile(join(root, 'packages/dfl-sdk/src', name + '.ts'), 'utf8');
      code = code.replaceAll('@nextera.one/openact-dfl-types', './types.ts').replace(/from "\.\/(\w+)\.js"/g, 'from "./$1.ts"');
      await writeFile(join(temporary, name + '.ts'), code);
    }
    await writeFile(join(temporary, 'types.ts'), await readFile(join(root, 'packages/dfl-types/src/index.ts')));
    const { parseCoordinate, parseCoordinateSafe } = await import(pathToFileURL(join(temporary, 'parser.ts')));
    const { evaluateLawForExecution } = await import(pathToFileURL(join(temporary, 'evaluator.ts')));
    const coordinate = 'dfl://L:law.transfer.security;LV:1.2.0;A:art.transfer.limit;AV:1.0.0#C:channel=mobile;amount=90';
    const parsed = parseCoordinate(coordinate);
    const article = {
      law_id: 'law.transfer.security', article_id: 'art.transfer.limit', version: '1.0.0',
      article_type: 'constraint', title: 'Transfer amount limit', content: 'Amount must be at most 100.',
      status: 'active', created_tps: 'TPS.y29.M01.W01.D1.H00.m00',
      conditions: [{ field: 'amount', operator: '<=', value: 100 }],
    };
    const examples = {
      coordinate: { input: coordinate, parsed }, article,
      evaluations: [90, 150].map(amount => ({ context: { amount }, result: evaluateLawForExecution([article], { amount }) })),
    };
    assert.equal(examples.evaluations[0].result.decision, 'allow');
    assert.equal(examples.evaluations[1].result.decision, 'deny');
    assert.equal(parsed.context.amount, '90');
    assert.equal(parsed.canonical_string, coordinate.replace('channel=mobile;amount=90', 'amount=90;channel=mobile'));
    assert.equal(parseCoordinateSafe('dfl://L:law.transfer.security;LV:1.2.0;A:art.transfer.limit').ok, false);
    assert.equal(parseCoordinateSafe('dfl://L:law.transfer.security;LV:1.2.0;LV:2.0.0').ok, false);
    return examples;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

if (process.argv.includes('--write')) {
  await writeFile(new URL('examples.json', import.meta.url), JSON.stringify(await sourceExamples(), null, 2) + '\n');
  console.log('Saved local source-derived examples; no DNS, HTTP or service calls.');
}
