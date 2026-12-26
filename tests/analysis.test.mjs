import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { analyze, available } from '../src/analyze.mjs';

const example = (name) =>
  JSON.parse(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));

// The two reference spans last 800 and 680 ms. The 520 ms pause earns no credit.
const cases = [
  // Trace, findings, speech accounting, ready, available at commit, overlap, gap, queue delay
  ['01-late', ['late'], { included: 800, late: 680 }, 2740, 800, 0, 830, 190],
  ['02-omitted', ['omitted'], { included: 800, omitted: 680 }, 2300, 1480, 0, 830, 190],
  ['03-complete', ['complete'], { included: 1480 }, 2300, 1480, 0, 830, 190],
  ['04-overlap', ['future', 'overlap'], { included: 800, future: 680 }, 2740, 800, 580, -890, 120],
  ['05-pause', ['future', 'pause'], { included: 800, future: 680 }, 2740, 800, 0, -890, 120],
  ['06-silent', ['future', 'silent'], { included: 800, future: 680 }, 2740, 800, 0, null, null],
  ['07-unobserved', ['unknown', 'unobserved'], { unknown: 1480 }, 2300, 1480, null, null, null],
  ['08-uncovered', ['uncovered'], { included: 800, uncovered: 680 }, null, 800, 0, 830, 190],
  ['10-cumulative', ['complete'], { included: 1480 }, 2330, 1480, 0, 830, 190],
];

for (const [name, findings, ms, ready, atCommit, overlap, gap, queueDelay] of cases) {
  test(name, () => {
    const result = analyze(example(name));
    assert.deepEqual(result.findings, findings);
    assert.deepEqual(Object.fromEntries(Object.entries(result.ms).filter(([, n]) => n)), ms);
    assert.equal(result.total, 1480);
    assert.equal(result.ready, ready);
    assert.equal(result.available, atCommit);
    assert.equal(result.overlap, overlap);
    assert.equal(result.gap, gap);
    assert.equal(result.queueDelay, queueDelay);
  });
}

test('09-clocks skips comparisons even when timestamps appear reversed', () => {
  const trace = example('09-clocks');
  assert.deepEqual(analyze(trace), { findings: ['clocks'] });
  assert.deepEqual(analyze({ ...trace, commit: 0, playout: [[0, 1]] }), { findings: ['clocks'] });
});

test('a final may arrive exactly at commit and playback may touch the voice edge', () => {
  const trace = {
    clock: 'shared',
    voice: [[0, 10]],
    finals: [{ id: 'x', span: [0, 10], at: 10 }],
    included: ['x'],
    commit: 10,
    queued: 10,
    playout: [[10, 11]],
  };
  const r = analyze(trace);
  assert.deepEqual(r.findings, ['complete']);
  assert.deepEqual([r.overlap, r.gap, r.queueDelay], [0, 0, 0]);
  assert.equal(available(r.slices, 9), 0);
  assert.equal(available(r.slices, 10), 10);
  const early = analyze({ ...trace, commit: 9, queued: null, included: [], playout: [[9, 10]] });
  assert.deepEqual(early.findings, ['future', 'late', 'overlap']);
  assert.deepEqual([early.ms.late, early.ms.future, early.overlap, early.queueDelay], [9, 1, 1, null]);
});

test('partially overlapping finals use the first arrival and any captured covering ID', () => {
  const trace = {
    ...example('03-complete'),
    voice: [[0, 100]],
    commit: 120,
    included: ['b'],
    finals: [
      { id: 'a', span: [0, 60], at: 65 },
      { id: 'b', span: [40, 90], at: 110 },
    ],
  };
  const r = analyze(trace);
  assert.deepEqual([r.ms.omitted, r.ms.included, r.ms.uncovered], [40, 50, 10]);
  assert.equal(available(r.slices, 65), 60);
  assert.equal(available(r.slices, 110), 90);
  assert.equal(r.ready, null);
  assert.deepEqual(analyze({ ...trace, finals: trace.finals.toReversed() }), r);
});

test('an empty snapshot differs from missing evidence, while late speech stays late', () => {
  const trace = example('01-late');
  const empty = analyze({ ...trace, included: [] });
  const missing = analyze({ ...trace, included: null });
  assert.deepEqual([empty.ms.omitted, empty.ms.late], [800, 680]);
  assert.deepEqual([missing.ms.unknown, missing.ms.late], [800, 680]);
});

test('splitting playback preserves overlap and delaying playback preserves the snapshot', () => {
  const trace = example('04-overlap');
  const r = analyze(trace);
  assert.deepEqual(
    analyze({
      ...trace,
      playout: [
        [1350, 1600],
        [1600, 1710],
        [1810, 2370],
      ],
    }),
    r,
  );
  const delayed = analyze({ ...trace, playout: [[2240, 2500]] });
  assert.equal(delayed.overlap, 0);
  assert.deepEqual(delayed.findings, ['future']);
  assert.deepEqual(delayed.slices, r.slices);
});

test('only playback inside the turn can be in a pause', () => {
  const trace = {
    ...example('05-pause'),
    commit: 10,
    queued: 20,
    included: [],
    playout: [[30, 240]],
  };
  assert.deepEqual(analyze(trace).findings, ['future']);
  const inPause = analyze({
    ...trace,
    playout: [
      [30, 240],
      [1040, 1560],
    ],
  });
  assert.deepEqual(inPause.findings, ['future', 'pause']);
  assert.equal(inPause.overlap, 0);
});

test('invalid spans, IDs, clocks and impossible shared-clock order are rejected', () => {
  const trace = example('01-late');
  const [a] = trace.finals;
  for (const patch of [
    { clock: 'wall' },
    { voice: [] },
    { voice: [[0, 0]] },
    {
      voice: [
        [5, 9],
        [7, 10],
      ],
    },
    {
      voice: [
        [8, 9],
        [1, 3],
      ],
    },
    { commit: -1 },
    { commit: 1.5 },
    { queued: Number.MAX_SAFE_INTEGER + 1 },
    {
      playout: [
        [3000, 3050],
        [3040, 3100],
      ],
    },
    { finals: null },
    { finals: [a, a] },
    { finals: [{ ...a, id: '' }] },
    { finals: [{ ...a, span: [10, 5] }] },
    { finals: [{ ...a, at: 1039 }] },
    { included: ['missing'] },
    { included: ['b'] },
    { queued: 2399 },
    { playout: [[2879, 3000]] },
    { queued: null, playout: [[2399, 2401]] },
  ]) {
    assert.throws(() => analyze({ ...trace, ...patch }), Error, JSON.stringify(patch));
  }
});
