# Omitted context despite timely delivery
A final covering the interval was already available, but the captured response input contains no ID covering it.

Compare the IDs at the recognizer boundary with the IDs actually serialized for this response. In trace 02, segment b arrived at 2300 ms. At 2400 ms the frozen list contains only a. Keeping that list unchanged and waiting longer cannot add b.

Inspect grouping, filtering and cancellation between callbacks and request assembly. Replay using both IDs, holding the audio, arrivals and playback constant. A cumulative final may already cover several IDs. Compare time spans before reporting loss. If no request snapshot exists, leave inclusion unknown.

上下文遗漏。先核对这次请求实际使用的片段，再查拼接、过滤和取消流程。多等一会儿未必能补回已经抵达的终稿。
