# Unknown request membership
Delivery timestamps establish what was available. Only a snapshot of the final IDs in the request establishes which spans were supplied through that channel.

Record the list when serializing the request. A null list means missing instrumentation. An empty list means a captured request with zero final IDs. In trace 07 every speech interval has an available final, yet membership is unknown.

If the agent reads interim text, direct audio or another channel, this final-only analysis cannot say what it knew. Log that path separately. Do not infer inclusion from a plausible answer.

请求内容未知。空数组表示明确未放入任何终稿，null 表示没有采集这项信息。若系统还直接读音频或中间稿，应单独记录。
