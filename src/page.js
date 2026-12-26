const $ = (selector) => document.querySelector(selector);
let zh = location.hash === '#zh' || (location.hash !== '#en' && navigator.language.startsWith('zh'));
const T = (en, cn) => (zh ? cn : en);
const byId = (id) => document.getElementById(id);
const put = (id, text) => {
  byId(id).textContent = text;
};
const num = (n) => String(n).padStart(2, '0');
const unit = (n) => (n === null ? '—' : n + ' ms');
let custom,
  index = 0,
  trace,
  result,
  at,
  lengthMs,
  animation;
const names = [
  ['Late transcript', '转写迟到'],
  ['Dropped from input', '请求遗漏'],
  ['Both included', '完整接收'],
  ['Voices overlap', '声音重叠'],
  ['Reply in a pause', '停顿中插话'],
  ['Nothing played', '没有播出'],
  ['Unknown playback', '播放未知'],
  ['Missing segment', '缺少片段'],
  ['Unaligned clocks', '时钟未对齐'],
  ['Cumulative final', '累积终稿'],
  ['Local trace', '本地样本'],
];
const texts = {
  late: ['The last part arrived too late', '后半句的转写来晚了'],
  omitted: ['The reply left out a final', '转写已到，回复却漏了一段'],
  complete: ['Every speech span made it in', '这次，所有语音片段都进了请求'],
  future: ['The reply was fixed mid-turn', '对方还没说完，回复输入就已锁定'],
  uncovered: ['A speech span has no final', '日志里缺了一段转写'],
  unknown: ['The request snapshot is missing', '没有记录请求用了哪些终稿'],
  overlap: ['The two voices overlapped', '两边的声音有重叠'],
  pause: ['The reply fit inside a pause', '回复落在停顿里'],
  silent: ['The response never played in this window', '观察期内没有播出'],
  unobserved: ['Playback was not recorded', '没有采集播放记录'],
  clocks: ['These clocks are not aligned', '这些时间戳尚未对齐'],
};
const captions = [
  [
    'The speaker finished at 2240 ms. The agent froze its input 160 ms later. It still missed 680 ms of speech. Select “Full coverage” to see why.',
    '说话人在 2240 毫秒说完，系统又等了 160 毫秒才锁定输入，仍漏掉 680 毫秒的语音。点击「完整覆盖」查看原因。',
  ],
  [
    'Only the second arrival changed from trace 01. Both finals were available by 2400 ms, yet the request still used just the first.',
    '与案例 01 相比，只把第二份终稿的抵达时间提前。到 2400 毫秒时，两份都已收到，请求却只带了第一份。',
  ],
  [
    'Keep the timing from trace 02. Include both IDs in the request. All 1480 ms of speech are now covered, without adding any wait.',
    '保持案例 02 的时间不变，将两份终稿都放进请求。1480 毫秒语音已全部覆盖，无需额外等待。',
  ],
  [
    'Playback began 890 ms before the speaker finished. Two bursts overlapped speech for 150 and 430 ms. The gap between them stays out of the total.',
    '回复比最后一个音节结束早 890 毫秒开始播放。两次实际重叠分别为 150 和 430 毫秒，中间的静音不计入。',
  ],
  [
    'The same start as trace 04, but playback stopped 40 ms before the speaker resumed. The start was early. The two voices never overlapped.',
    '与案例 04 同时起播，但对方继续说话前 40 毫秒就播完了。回复插进了停顿，两边的声音没有重叠。',
  ],
  [
    'The reply entered a queue. A complete observation window shows no rendered audio, so there is no playback start to time.',
    '回复已经入队。完整观察期内没有实际渲染的音频，无法计算起播间隔。',
  ],
  [
    'There is no list of included IDs and no playback log. A queue timestamp cannot answer either question.',
    '请求没有记录采用的片段，设备也没有提供播放日志。单靠入队时间，两者都无法推断。',
  ],
  [
    'The final for the second span never appears in this log. A longer capture could distinguish a delayed event from one that never arrived.',
    '直到日志结束也没看到后半段的终稿。延长采集窗口，才有机会区分晚到和一直缺失。',
  ],
  [
    'Ordering callbacks from different devices requires a shared time base. Timing comparisons are suspended until the clocks can be related.',
    '不同设备上的回调需要共同的时间基准。先校准时间原点和漂移，再比较先后。',
  ],
  [
    'One cumulative final covers both voice spans. The pause and the two overlapping partial records earn no extra milliseconds.',
    '一份累积终稿覆盖两段语音。中间的停顿和重复覆盖的区间都没有多算。',
  ],
];

function make(parent, tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}
function drawNav() {
  $('nav').replaceChildren();
  $('#picker').replaceChildren();
  for (let i = 0; i < examples.length + Number(!!custom); i++) {
    const id = i === 10 ? '+' : num(i + 1);
    const name = T(...names[i]);
    const btn = make($('nav'), 'button');
    make(btn, 'span', '', id);
    btn.append(name);
    btn.setAttribute('aria-current', String(index === i));
    btn.onclick = () => render(i);
    const opt = make($('#picker'), 'option', '', id + '  ·  ' + name);
    opt.value = i;
    opt.selected = i === index;
  }
}

function makeLabel(i) {
  return i < 26 ? String.fromCharCode(65 + i) : String(i + 1);
}
function graph() {
  const { voice, finals, commit, queued, playout } = trace;
  const plot = $('#plot');
  plot.replaceChildren();
  const max = Math.max(
    1,
    commit,
    queued ?? 0,
    ...voice.flat(),
    ...(playout ?? []).flat(),
    ...finals.map((f) => f.at),
  );
  const step = 10 ** Math.floor(Math.log10(max / 4));
  lengthMs = Math.ceil(max / 4 / step) * step * 4;
  const pct = (n) => (100 * n) / lengthMs + '%';
  const grid = make(plot, 'div', 'layer');
  for (let i = 0; i < 5; i++) {
    const tick = make(grid, 'div', 'tick');
    tick.style.left = pct((i * lengthMs) / 4);
    make(tick, 'em', '', Number(((i * lengthMs) / 4).toFixed(1)));
  }
  const row = (label) => {
    make(plot, 'div', 'rowName', label);
    return make(plot, 'div', 'graph');
  };
  make(plot, 'div', 'graph scale');
  const segment = (line, a, b, cls, text) => {
    const bar = make(line, 'div', 'segment ' + cls, (b - a) / lengthMs > 0.105 ? text : '');
    bar.style.left = pct(a);
    bar.style.width = pct(b - a);
    bar.title = a + '–' + b + ' ms · ' + (b - a) + ' ms';
  };
  const marker = (line, t, cls, text) => {
    const mark = make(line, 'div', 'label ' + cls);
    const name = make(mark, 'span', '', text);
    name.title = unit(t);
    mark.style.left = pct(t);
    mark.title = unit(t);
    if (t / lengthMs > 0.9) mark.classList.add('flip');
    if (t / lengthMs < 0.09) mark.classList.add('start');
  };
  let line = row(T('Voice', '人声'));
  voice.forEach(([a, b]) => segment(line, a, b, 'human', b - a + ' ms'));
  line = row(T('Finals', '终稿抵达'));
  finals.forEach((f, i) => {
    const label = makeLabel(i);
    marker(line, f.at, f.at > commit ? 'warn' : '', label + ' ' + f.at);
  });
  if (!finals.length) make(line, 'span', 'ghost', T('None in log', '无记录'));
  // The table below retains the exact times even when marks are too close to label.
  const labels = [...line.querySelectorAll('.label span')];
  const times = labels.map((el) => el.getBoundingClientRect());
  labels.forEach((el, i) => {
    if (times.some((r, j) => i !== j && r.left < times[i].right && times[i].left < r.right))
      el.textContent = makeLabel(i);
  });
  line = row(T('Input', '锁定输入'));
  for (const s of result.slices)
    segment(
      line,
      s.start,
      s.end,
      s.kind === 'included' ? 'human' : s.kind === 'unknown' ? 'faded' : 'stripe',
      s.kind === 'included' ? T('In', '已采用') : s.kind === 'unknown' ? '?' : T('Out', '未采用'),
    );
  line = row(T('Queued', '入队'));
  if (queued !== null) marker(line, queued, 'queue', queued);
  else make(line, 'span', 'ghost', T('Unknown', '未知'));
  line = row(T('Playback', '播放'));
  playout?.forEach(([a, b]) => segment(line, a, b, 'partner', b - a + ' ms'));
  if (!playout?.length)
    make(
      line,
      'span',
      'ghost',
      playout === null ? T('Not recorded', '未采集') : T('Observed silence', '已确认未播出'),
    );
  const overlay = make(plot, 'div', 'layer');
  const snap = make(overlay, 'div');
  snap.id = 'frozen';
  snap.style.left = pct(commit);
  const tag = make(snap, 'span', '', T('LOCK ', '锁定 ') + commit);
  if (commit < lengthMs * 0.15) tag.style.transform = 'translate(0,-100%)';
  if (commit > lengthMs * 0.85) tag.style.transform = 'translate(-100%,-100%)';
  make(overlay, 'div').id = 'cursor';
  $('#seek').max = lengthMs;
  $('#ready').hidden = result.ready === null;
  $('#snap').textContent = T('Input lock', '输入锁定');
  $('#ready').textContent = T('Full coverage', '完整覆盖');
  $('#seek').setAttribute('aria-label', T('Inspect time in milliseconds', '查看指定毫秒'));
  showTime(at);
}
function showTime(value) {
  at = Math.round(Math.max(0, Math.min(value, lengthMs)));
  $('#seek').value = at;
  $('#cursor').style.left = (100 * at) / lengthMs + '%';
  put('playtime', unit(at));
  for (const label of document.querySelectorAll('.label')) {
    label.classList.toggle('arrived', Number.parseFloat(label.title) <= at);
  }
  const amount = available(result.slices, at);
  put('point', T('Available ', '已抵达 ') + amount + ' / ' + result.total + ' ms');
}
function pause() {
  cancelAnimationFrame(animation);
  animation = null;
  $('#play').innerHTML = '<svg viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z"/></svg>';
  $('#play').setAttribute('aria-label', T('Play timing', '播放时间线'));
}
function seek(value) {
  pause();
  showTime(value);
}
$('#play').onclick = () => {
  if (animation) return pause();
  if (at >= lengthMs) showTime(0);
  const start = performance.now(),
    initial = at;
  $('#play').innerHTML = '<svg viewBox="0 0 16 16"><path d="M3 2h4v12H3zM10 2h4v12h-4z"/></svg>';
  $('#play').setAttribute('aria-label', T('Pause', '暂停'));
  function frame(t) {
    showTime(initial + (t - start) * Math.max(1, lengthMs / 12000));
    if (at >= lengthMs) pause();
    else animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
};
$('#plot').onclick = (e) => {
  const line = e.target.closest('.graph');
  if (line) seek(((e.clientX - line.getBoundingClientRect().left) / line.clientWidth) * lengthMs);
};
$('#seek').oninput = (e) => seek(+e.target.value);
$('#snap').onclick = () => seek(trace.commit);
$('#ready').onclick = () => seek(result.ready);
function measurements() {
  const stats = $('#stats');
  stats.replaceChildren();
  const display = (label, n) => {
    const div = make(stats, 'div', 'stat');
    make(div, 'span', '', label);
    make(div, 'b', '', n ?? '—');
    if (n !== null) make(div, 'small', '', 'ms');
  };
  display(T('Available at lock', '锁定时已收到'), result.available);
  display(T('In request', '实际放入请求'), trace.included === null ? null : result.ms.included);
  display(T('Voice overlap', '声音重叠'), result.overlap);
  display(T('Playback gap', '起播间隔'), result.gap);
}
function explain() {
  const div = $('#diagnosis');
  div.replaceChildren();
  for (const key of result.findings) {
    const article = make(div, 'article');
    const heading = make(article, 'h3', '', T(...texts[key]));
    if (result.ms?.[key]) make(heading, 'span', '', unit(result.ms[key]));
    const [title, short, ...paragraphs] = guides[key].trim().split('\n\n');
    const cn = paragraphs.pop();
    make(article, 'p', '', T(short, cn));
    const detail = make(article, 'details');
    make(detail, 'summary', '', T('Knolo guide', 'Knolo 指南') + '  /  ' + queries[key]);
    if (zh) make(detail, 'p', '', short);
    paragraphs.forEach((p) => make(detail, 'p', '', p));
    make(detail, 'pre', '', JSON.stringify({ query: queries[key], imageIds: ['skills'] }));
  }
}
function ledger() {
  const box = $('#timeline');
  box.replaceChildren();
  const table = make(box, 'table'),
    head = make(table, 'tr');
  const names = T(
    ['Final', 'Voice span', 'Arrived', 'In request'],
    ['终稿', '音频区间', '抵达', '已采用'],
  );
  names.forEach((n) => make(head, 'th', '', n));
  trace.finals.forEach((f, i) => {
    const line = make(table, 'tr');
    const included =
      trace.included === null ? '?' : trace.included.includes(f.id) ? T('Yes', '是') : T('No', '否');
    [makeLabel(i) + ' · ' + f.id, f.span.join('–'), f.at, included].forEach((s) =>
      make(line, 'td', '', s),
    );
  });
  make(
    box,
    'p',
    '',
    T(
      'Voice and playback use half-open intervals in ms. The playback gap is the first render time minus the last voice edge. A dash means unknown or inapplicable.',
      '人声与播放采用左闭右开区间，单位为毫秒。起播间隔等于第一次播放时间减去人声结束时间。横线代表未知或不适用。',
    ),
  );
  if (result.ms)
    make(
      box,
      'p',
      '',
      T('Earliest complete coverage', '最早覆盖全部人声') +
        '  ' +
        unit(result.ready) +
        '  ·  ' +
        T('Queue to render', '入队至起播') +
        '  ' +
        unit(result.queueDelay),
    );
}
function render(i = index, preserve = false) {
  pause();
  index = i;
  trace = examples[index] ?? custom;
  result = analyze(trace);
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  put('offline', T('Local only', '仅在本地'));
  put('language', T('中文', 'English'));
  $('#picker').setAttribute('aria-label', T('Examples', '案例'));
  $('#file').setAttribute('aria-label', T('Load a trace', '导入样本'));
  put('edit', T('Edit trace', '编辑样本'));
  put('library', T('Trace library', '案例库'));
  put(
    'note',
    T(
      'Compare 01 → 02 → 03. First change when a final arrives. Then change which IDs the agent uses.',
      '按 01 → 02 → 03 对比。先只改变终稿到达的时间，再只改变请求采用的片段。',
    ),
  );
  drawNav();
  put(
    'number',
    index === 10
      ? T('Local trace', '本地样本')
      : T('Synthetic trace ', '模拟样本 ') + num(index + 1) + ' / 10',
  );
  put(
    'title',
    index === 0 ? T('Where did 680 ms go?', '漏掉的 680 毫秒') : T(...texts[result.findings.at(-1)]),
  );
  put(
    'summary',
    captions[i]
      ? T(...captions[i])
      : T(
          'Your trace is in memory for this tab. The replay cursor changes availability only. The recorded request stays fixed.',
          '样本只在本页内存中。拖动时间线可看当时已抵达的终稿，实际请求保持不变。',
        ),
  );
  const aligned = trace.clock === 'shared';
  $('#scope').hidden = $('#stats').hidden = !aligned;
  if (!aligned) {
    $('#plot').replaceChildren();
    $('#stats').replaceChildren();
  }
  if (aligned) {
    if (!preserve) at = trace.commit;
    graph();
    measurements();
  }
  explain();
  ledger();
  put('elist', T('Finals and timing', '终稿明细与时间定义'));
  put('source', T('Pack and receipt', '知识包与查询凭据'));
  put(
    'explain',
    T(
      'This offline viewer embeds the guide sources. The bundled MCP receipt records the query “late final arrival” for trace 01. It checks retrieval integrity only. Run npm run prove in the repository to replay it.',
      '本页内嵌指南源文。随附的 MCP 凭据对应案例 01 的检索词 late final arrival，仅用于复核检索过程。可在仓库运行 npm run prove 复验。',
    ),
  );
  put(
    'receipt',
    JSON.stringify({ pin, receiptId: proof.receiptId, integrity: proof.integrity }, null, 2),
  );
  put('download', T('Download analysis ↓', '下载分析 ↓'));
}
$('#picker').onchange = (e) => render(+e.target.value);
$('#language').onclick = () => {
  zh = !zh;
  render(index, true);
};
$('#edit').onclick = () => {
  put('formTitle', T('Edit a trace', '编辑一轮对话的时间记录'));
  put(
    'privacy',
    T(
      'Use milliseconds from one clock. Try changing 2740 to 2300 in trace 01. Voice content is unnecessary. This page sends nothing.',
      '只填同一时钟下的毫秒数。试试把案例 01 的 2740 改成 2300。无需语音或转写原文，所有计算都在本地完成。',
    ),
  );
  put('error', '');
  put('apply', T('Analyze', '开始分析'));
  $('textarea').value = JSON.stringify(trace, null, 2);
  $('#file').value = '';
  $('dialog').showModal();
};
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  if (file) $('textarea').value = await file.text();
};
$('#apply').onclick = (e) => {
  e.preventDefault();
  try {
    const candidate = JSON.parse($('textarea').value);
    validate(candidate);
    custom = candidate;
    render(10);
    $('dialog').close();
  } catch (error) {
    put('error', T('Check the trace. ', '请检查样本。') + error.message);
  }
};
$('#download').onclick = () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(result, null, 2) + '\n'], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'turnscope-analysis.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
render();
