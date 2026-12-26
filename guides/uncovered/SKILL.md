# Missing coverage in the final log
Some recorded speech before commit has no matching final anywhere in the supplied log. That differs from a final arriving too late.

Check the end of the capture, stream restarts, timestamp conversion and missing callbacks. A final spanning a silent gap only earns credit for its intersection with reference speech. In trace 08, 680 ms remain unaccounted for even at the last event.

Extend the log beyond the last callback or record the recognizer's completion signal. If the segment appears, reclassify by its arrival. Avoid attributing the missing interval to recognition accuracy without the separate evidence needed to assess words.

覆盖缺口。日志结束时仍没有匹配终稿。检查是否截断、重连或缺少回调，不能直接推断识别器漏听。
