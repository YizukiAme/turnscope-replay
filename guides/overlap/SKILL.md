# Concurrent playout and reference speech
Use actual device render intervals on a shared time base. Intersect each with the reference voice spans. Add the lengths of the intersections, keeping pauses out.

In trace 04 the first burst intersects speech from 1560 to 1710 ms, the second from 1810 to 2240 ms. The total is 580 ms. Counting continuously from the first output to the final voice edge would give 890 ms.

Check the first render, the cancellation request and the last rendered buffer separately. A rendered buffer cannot prove perception or who intended to interrupt. If you have only queued packets, keep overlap unknown.

实际播放重叠。逐段求交集，不把间隙算进去。设备渲染不能证明对方听见了，也不能判定谁有意抢话。
