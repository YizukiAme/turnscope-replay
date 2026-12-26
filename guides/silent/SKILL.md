# Observed silence in the render window
The entire output observation window was captured and no buffer for this response rendered. Use an empty playout list only under that condition.

In trace 06 a response entered the queue at 1230 ms and no output followed in the observed window. The overlap is zero. There is no output start, so the signed gap and queue-to-render delay are undefined.

Check cancellation, mute and routing. Confirm the window extended beyond the last pending buffer. If observation stopped too soon, use null instead. Report the input decision separately even when the response was never played.

观察期内未播出。只有完整监测并确认没有渲染时才用空数组。没有起播事件就没有起播延迟。
