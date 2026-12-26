// All spans are half-open [start, end) in integer ms, relative to one turn.
function check(ok, message) {
  if (!ok) throw new Error(message);
}
function time(n) {
  return Number.isSafeInteger(n) && n >= 0;
}
function span(v) {
  return Array.isArray(v) && v.length === 2 && v.every(time) && v[0] < v[1];
}
function ordered(v) {
  return Array.isArray(v) && v.every((s, i) => span(s) && (!i || v[i - 1][1] <= s[0]));
}

export function validate(t) {
  check(t && ['shared', 'unverified'].includes(t.clock), 'clock must be shared or unverified');
  check(ordered(t.voice) && t.voice.length, 'voice needs ordered, disjoint [start, end) intervals');
  check(time(t.commit), 'commit must be an integer in ms');
  check(t.playout === null || ordered(t.playout), 'playout needs ordered intervals or null');
  check(t.queued === null || time(t.queued), 'queued needs a time or null');
  check(Array.isArray(t.finals), 'finals must be an array');
  const ids = new Map();
  for (const f of t.finals) {
    check(
      typeof f?.id === 'string' && f.id.length && !ids.has(f.id),
      'final IDs must be unique nonempty strings',
    );
    check(span(f.span) && time(f.at), 'each final needs a span and an arrival time');
    ids.set(f.id, f.at);
  }
  check(
    t.included === null || (Array.isArray(t.included) && t.included.every((id) => ids.has(id))),
    'included must be null or an array of recorded final IDs',
  );
  if (t.clock === 'shared') {
    check(
      t.finals.every((f) => f.at >= f.span[1]),
      'a final cannot arrive before its audio ends',
    );
    check(!t.included?.some((id) => ids.get(id) > t.commit), 'snapshot includes a future final');
    check(t.queued === null || t.queued >= t.commit, 'queue precedes this response snapshot');
    check(
      !t.playout?.length || t.playout[0][0] >= (t.queued ?? t.commit),
      'playout precedes commit or queue',
    );
  }
}

// Split only at observed edges. A cumulative final and its prefix may cover the
// same milliseconds. Attribute each slice once, to its earliest usable evidence.
export function partition(t) {
  const edges = new Set([t.commit, ...t.voice.flat(), ...t.finals.flatMap((f) => f.span)]);
  const points = [...edges].sort((a, b) => a - b);
  const slices = [];
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1],
      end = points[i];
    if (!t.voice.some(([a, b]) => a <= start && end <= b)) continue;
    const covering = t.finals.filter((f) => f.span[0] <= start && end <= f.span[1]);
    const first = covering.reduce((v, f) => Math.min(v, f.at), Infinity);
    let kind;
    if (start >= t.commit) kind = 'future';
    else if (first === Infinity) kind = 'uncovered';
    else if (first > t.commit) kind = 'late';
    else if (t.included === null) kind = 'unknown';
    else if (covering.some((f) => t.included.includes(f.id))) kind = 'included';
    else kind = 'omitted';
    slices.push({ start, end, first: Number.isFinite(first) ? first : null, kind });
  }
  return slices;
}

export function available(slices, at) {
  return slices.reduce((n, s) => n + (s.first !== null && s.first <= at ? s.end - s.start : 0), 0);
}

export function analyze(t) {
  validate(t);
  if (t.clock !== 'shared') return { findings: ['clocks'] };
  const slices = partition(t);
  const ms = { included: 0, omitted: 0, late: 0, future: 0, uncovered: 0, unknown: 0 };
  let ready = 0;
  for (const s of slices) {
    ms[s.kind] += s.end - s.start;
    if (s.first === null) ready = null;
    else if (ready !== null) ready = Math.max(ready, s.first);
  }
  const total = Object.values(ms).reduce((a, b) => a + b, 0);
  const start = t.playout?.[0]?.[0];
  const gap = start === undefined ? null : start - t.voice.at(-1)[1];
  let overlap = t.playout === null ? null : 0;
  for (const [a, b] of t.playout ?? []) {
    for (const [c, d] of t.voice) overlap += Math.max(0, Math.min(b, d) - Math.max(a, c));
  }
  const findings = [];
  for (const key of ['future', 'late', 'omitted', 'uncovered']) if (ms[key]) findings.push(key);
  if (t.included === null) findings.push('unknown');
  if (overlap > 0) findings.push('overlap');
  else if (t.playout?.some(([a, b]) => b > t.voice[0][0] && a < t.voice.at(-1)[1]))
    findings.push('pause');
  if (t.playout === null) findings.push('unobserved');
  else if (!t.playout.length) findings.push('silent');
  if (!findings.length) findings.push('complete');
  return {
    findings,
    total,
    ms,
    ready,
    available: available(slices, t.commit),
    overlap,
    gap,
    queueDelay: start === undefined || t.queued === null ? null : start - t.queued,
    slices,
  };
}
