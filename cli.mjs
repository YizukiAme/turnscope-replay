import { readFileSync } from 'node:fs';
import { analyze } from './src/analyze.mjs';
try {
  const text = readFileSync(process.argv[2] ?? 0, 'utf8');
  console.log(JSON.stringify(analyze(JSON.parse(text)), null, 2));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
