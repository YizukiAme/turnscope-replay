# Record one response

Choose one intended user turn and one response. Use opaque segment IDs, a common monotonic clock and integer milliseconds from a shared origin. Keep the original words and recording out of the trace. Start with [01-late.json](examples/01-late.json).

| Field | What to log |
| --- | --- |
| `clock` | `"shared"` only when all timestamps can be compared, otherwise `"unverified"`. Cross-stream calculations stop on unverified clocks. |
| `voice` | Ordered, disjoint reference speech intervals, excluding pauses. At least one. Annotate independently of the endpoint detector you are testing. |
| `finals` | For each final recognition result log a unique string `id`, the original audio `span` it covers and the time `at` the consumer received it. Out-of-order arrivals and cumulative results are allowed. |
| `commit` | When the response input became fixed. If a speculative reply is cancelled, give its replacement a separate trace. |
| `included` | Final IDs actually serialized into that input. Use `[]` for a known empty snapshot and `null` when it was never captured. |
| `queued` | First enqueue time for the response, or `null` if unknown. |
| `playout` | Ordered non-overlapping device render intervals for this response. Use `[]` only for observed silence over the full window, `null` for missing observation. |

## Reading the numbers

Intervals are half-open. Two intervals touching at one endpoint overlap for zero milliseconds. Arrival at the exact commit time counts as available. If timestamp uncertainty makes ordering ambiguous, use `unverified`.

For each slice of reference speech, first set aside anything at or after commit as **future**. Of the rest, record a slice as **uncovered** if no logged final spans it, or **late** if its first covering final arrived after commit. For the available slices use the captured IDs to distinguish **included** from **omitted**. Unobserved membership is **unknown**. These six buckets sum to voiced duration.

**Ready** is the earliest timestamp at which every reference slice has a final. A missing slice makes it unknown. This is a retrospective measurement and cannot tell a live system when a speaker will resume. **Gap** is signed time from last voice end to first rendered output. **Overlap** counts the intersection of the two sets of intervals. When output is unobserved, both are unknown.

## When to stop

One response per trace. Resolve clock offsets, duplicated streams and the boundaries of the intended turn before drawing conclusions. An ID only says which segment went into a request. A final that spans an interval can still omit words. Interim transcription, direct audio input, overlapping speakers and conversation meaning require separate checks.

## 中文速用

用浏览器打开 `index.html`，右上角切换中文。先比较 01、02、03，查看「完整覆盖」和「输入锁定」之间的差别。再比较 04、05，观察同样早起播的两次回复，实际重叠时长为何不同。

可以在「编辑样本」中粘贴或导入 JSON。一份文件只表示一轮说话和一次回复。用统一时钟的毫秒值记录有效人声、每份终稿的音频区间和抵达时间、请求输入锁定时间、实际放入的终稿编号、入队和播放区间。没有采集时填 `null`，确定没有片段时才填空数组。对不齐时钟就用 `"unverified"`。分析结果只涉及时间和片段覆盖，不能证明识别准确或听者理解。
