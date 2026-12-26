# Late final arrival after the response snapshot
The recognizer eventually covered the missing speech. Its first covering final arrived after the agent froze the response input.

Join by audio span, then compare arrival with commit. In trace 01 the final arriving at 1720 ms covers only 240–1040 ms, even though the speaker has resumed. The remaining 680 ms first arrive at 2740 ms, 340 ms after commit. Waiting for the first callback after resumption would still miss them.

Replay with the second arrival moved to 2300 ms and the included IDs unchanged. The diagnosis switches to omission. Compare a coverage gate with a bounded wait and an explicit timeout path. Record added delay on short answers too.

转写晚到。先看每份终稿覆盖的声音区间，再比收到时间和回复输入锁定时间。不能把继续说话后收到的第一份终稿直接归给后半句。
