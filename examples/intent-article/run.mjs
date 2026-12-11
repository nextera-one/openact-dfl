import { readFile, writeFile } from 'node:fs/promises';
import { runExample, verifyExample } from './example.mjs';

const args = process.argv.slice(2);
if (args[0] === '--verify' && args.length === 4 && args[2] === '--trusted-key') {
  const artifact = JSON.parse(await readFile(args[1], 'utf8'));
  console.log(JSON.stringify(await verifyExample(artifact, { trustedPublicKeyHex: args[3] }), null, 2));
} else if (args.length === 0 || (args.length === 1 && args[0] === '--write')) {
  const artifact = await runExample();
  if (args[0] === '--write') {
    await writeFile(new URL('./example-output.json', import.meta.url), JSON.stringify(artifact, null, 2) + '\n');
    console.log('Saved example-output.json: ephemeral public key and signed records only. Private key discarded.');
  } else console.log(JSON.stringify(artifact, null, 2));
} else {
  throw new Error('Usage: node run.mjs [--write] | --verify PATH --trusted-key PUBLIC_KEY_HEX');
}
