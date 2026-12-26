# Unverified clocks and incomparable timestamps
A device's media position, a server clock and the receipt time at a client can have different origins. Stop cross-stream arithmetic until their relationship is documented.

Choose a monotonic reference. For an event observed at local 3700 ms and reference 1200 ms, subtract 2500 ms from other local timestamps only after confirming a stable offset with another anchor. If offsets change, estimate drift or collect again.

If the measured uncertainty can reverse the order of two events, keep the clock unverified. A later file row or a visually similar time is insufficient. Never correct an apparent negative latency by clipping it to zero.

时钟未对齐。用共同事件校准时间原点，复查漂移。若误差足以改变先后顺序，保留未知。
