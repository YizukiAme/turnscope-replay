# Unobserved rendering after enqueue
A queue timestamp records a handoff. It cannot establish playback, silence or the output gap. A packet may be delayed, muted or discarded.

Capture a device-side render interval for this response and map it to the same clock as the input. Include any output still draining after cancellation. If that observation is unavailable, keep playout null.

In trace 07 the queue time is 2880 ms. Subtracting the 2240 ms voice edge would give 640 ms to enqueue. Reporting that number as time to audible reply would be unjustified.

缺少播放记录。有入队时间也无法推断是否播出。需记录同一时钟下的实际渲染区间。
