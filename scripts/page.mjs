import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { queries } from '../src/queries.mjs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const examples = readdirSync(new URL('../examples/', import.meta.url))
  .sort()
  .map((f) => JSON.parse(read('examples/' + f)));
const guides = Object.fromEntries(
  Object.keys(queries).map((k) => [k, read('guides/' + k + '/SKILL.md')]),
);
const data = {
  examples,
  guides,
  queries,
  pin: JSON.parse(read('proof/pin.json')),
  proof: JSON.parse(read('proof/verify.json')),
};
const html = read('src/page.html')
  .replace('/*STYLE*/', () => read('src/page.css'))
  .replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  .replace('/*ENGINE*/', () => read('src/analyze.mjs').replaceAll('export function', 'function'))
  .replace('/*APP*/', () => read('src/page.js'));
writeFileSync(new URL('../index.html', import.meta.url), html);
