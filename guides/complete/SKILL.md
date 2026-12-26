# Complete span accounting at commit
All reference speech intervals have arrived and are covered by IDs in the captured input. Actual output begins at or after the final speech edge. These checks concern timing only.

Trace 03 has 1480 ms of speech. Both finals arrive by 2300 ms and both are included at 2400 ms. The queue-to-render delay is 190 ms. Trace 10 reaches the same coverage using one cumulative final that spans the pause.

If a qualification was still lost, inspect transcript accuracy and downstream interpretation separately. A span can be fully accounted for while its words are wrong. Test the response against the intended constraint with an independent reference.

时序覆盖完整。片段到齐且已放入请求，仍需另查文字是否准确、回答是否理解了限制条件。
