# Playback inside a pause without overlap
A negative gap means the response started before the last speech ended. There may still be zero concurrent sound.

Trace 05 renders 1350–1520 ms with the speaker silent from 1040–1560 ms. The reply starts 890 ms before the final speech edge and finishes 40 ms before speech resumes. Intersection is zero.

Inspect turn grouping and the decision time separately. Compare with trace 04 by changing the playback intervals alone. Do not use the signed gap as the duration of simultaneous sound.

停顿中插话。起播早于说完不等于两边声音重叠。查看实际播放区间，再判断这一轮是否被过早切断。
