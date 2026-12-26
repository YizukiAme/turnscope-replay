// Same publisher / receiver split as knolo-core/examples/pack-share.
// All mutable Knolo state is scoped to a fresh temporary home.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { queries } from '../src/queries.mjs';
import { analyze } from '../src/analyze.mjs';

const root = resolve(import.meta.dirname, '..');
const home = mkdtempSync(join(tmpdir(), 'turnscope-'));
const artifact = join(root, 'proof');
const config = join(home, 'receiver.json');
const binary = (name) => join(root, 'node_modules/.bin', name);
const options = { cwd: home, env: { HOME: home, PATH: process.env.PATH }, encoding: 'utf8' };
const cli = (...args) => execFileSync(binary('knolo'), args, options);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const save = (file, obj) => writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
const pack = join(artifact, 'skills.v5');
const pin = join(artifact, 'pin.json');
const policy = join(artifact, 'policy.json');
const publish = process.argv.includes('--build');
const input = process.argv.find((s, i) => i >= 2 && !s.startsWith('--'));
const demo = join(artifact, 'late.receipt.json');

function build() {
  const box = (...args) =>
    execFileSync(binary('knolo-box'), [...args, '--config', join(home, 'box.json')], options);
  const managed = join(home, 'managed');
  mkdirSync(managed);
  box('init', '--skills', join(root, 'guides'), '--managed-skills', managed, '--agent', 'publisher');
  box('build');
  box('export', '--out', join(home, 'export'), '--license', 'Apache-2.0');
  const { sha256, stateRoot } = json(join(home, '.knolo/box/pins.json')).scopes.skills;
  mkdirSync(artifact, { recursive: true });
  copyFileSync(join(home, 'export/skills.v5'), pack);
  copyFileSync(join(home, '.knolo/box/policy.json'), policy);
  save(pin, { sha256, stateRoot });
}

async function usePack() {
  const { sha256, stateRoot } = json(pin);
  const audit = join(home, 'audit');
  mkdirSync(audit);
  cli(
    'mount',
    'add',
    'sha256:' + sha256,
    '--path',
    pack,
    '--policy',
    policy,
    '--config',
    config,
    '--id',
    'skills',
    '--agent',
    'receiver',
    '--audit-dir',
    audit,
  );
  const child = spawn(binary('knolo-mcp'), ['--config', config], {
    ...options,
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const closed = once(child, 'close');
  let seq = 0;
  function send(message) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  }
  async function rpc(method, params) {
    const id = ++seq;
    send({ id, method, params });
    for (;;) {
      const line = await lines.next();
      if (line.done) throw Error('MCP stopped');
      const msg = JSON.parse(line.value);
      if (msg.id !== id) continue;
      if (msg.error || msg.result.isError) throw Error(JSON.stringify(msg));
      return msg.result;
    }
  }
  const call = async (name, args) =>
    (await rpc('tools/call', { name, arguments: args })).structuredContent;
  try {
    await rpc('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'turnscope', version: '1.0' },
    });
    send({ method: 'notifications/initialized' });
    const checked = await call('knolo_verify', { imageId: 'skills' });
    assert.equal(checked.results[0].valid, true);
    assert.equal(checked.results[0].stateRoot, stateRoot);

    const keys = input ? analyze(json(input)).findings : Object.keys(queries);
    for (const key of keys) {
      const query = queries[key];
      const result = await call('knolo_search', { query, imageIds: ['skills'] });
      assert.ok(result.hits.length, 'No hits for ' + query);
      const { objectId, imageId } = result.hits[0];
      const row = await call('knolo_get', { imageId, objectId, stateRoot });
      const text = row.content.split('\n').slice(3).join('\n').trim();
      assert.equal(text, readFileSync(join(root, 'guides', key, 'SKILL.md'), 'utf8').trim(), query);
      console.log('✓', key, '→', text.split('\n')[0]);
      if (input) console.log(text.slice(text.indexOf('\n')));
      if (!input && key !== 'late') continue;

      const file = join(home, key + '.json');
      cli(
        'receipt',
        'export',
        result.receipts[0].receiptId,
        '--config',
        config,
        '--redact',
        '--out',
        file,
      );
      const verify = JSON.parse(cli('receipt', 'verify', file, '--pack', pack));
      const cite = JSON.parse(cli('receipt', 'cite', file, '--pack', pack));
      assert.equal(verify.ok, true);
      assert.equal(verify.decision, 'allow');
      assert.equal(cite.pack.stateRoot, stateRoot);
      assert.equal(cite.pack.byteSha256, sha256);
      if (publish && key === 'late') {
        copyFileSync(file, demo);
        save(join(artifact, 'verify.json'), verify);
        save(join(artifact, 'cite.json'), cite);
      }
      if (input) console.log({ verify, cite });
    }
  } finally {
    child.stdin.end();
    await closed;
  }
}

try {
  if (publish && input) throw Error('Build the public proof with the bundled example only.');
  if (publish) build();
  await usePack();
  assert.equal(json(demo).receipt.query, queries.late);
  for (const action of ['verify', 'cite']) {
    const replay = JSON.parse(cli('receipt', action, demo, '--pack', pack));
    assert.deepEqual(replay, json(join(artifact, action + '.json')));
    console.log('Bundled receipt', action, replay);
  }
} finally {
  rmSync(home, { recursive: true, force: true });
}
