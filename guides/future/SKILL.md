# Early endpoint before the speaker finished
Part of the reference turn occurred after the input was frozen. Trace 04 commits at 1190 ms in a quiet gap. The next 680 ms of speech have yet to happen.

Check whether a human reviewer grouped both spans into one intended turn. If they are separate turns, split the trace. A detected pause alone does not establish intent. Compare a continuous version with an inserted silence and preserve the same words.

Measure both missing speech and the added wait for genuinely short replies. Delaying playback alone leaves the frozen input unchanged. If a speculative response was discarded, attach its own cancellation and use a separate trace for the replacement.

提前结束。先确认两段声音属于同一轮表达，再比较停顿长短。仅延后播放不会改变已经锁定的输入。
