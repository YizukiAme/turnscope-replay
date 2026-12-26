# Turnscope Replay

[Open the interactive demo](https://yizukiame.github.io/turnscope-replay/#en) · [中文演示](https://yizukiame.github.io/turnscope-replay/#zh) · [Replay checks on Linux and macOS](https://github.com/YizukiAme/turnscope-replay/actions/workflows/replay.yml)

**A voice agent can wait until you finish and still miss your last words.** Turnscope separates the audio a recognizer covered, when the final result arrived, which spans reached a response, and what actually played. It works with timestamps and opaque IDs. No recording, transcript or model key is needed.

[Download the standalone viewer](https://raw.githubusercontent.com/YizukiAme/turnscope-replay/main/index.html) with **Save link as**, then open the saved HTML. Or clone and open `index.html` directly. English / 中文. All ten examples are synthetic.

![The aligned tracks show that 680 ms of speech were absent when the request was frozen, although playback came later.](preview.png)

## A three-trace experiment

In the viewer, jump between **Input lock** and **Full coverage**. The cursor moves through the evidence. The recorded request stays fixed. The two speech spans total 1480 ms, excluding the pause.

| Example | Second final arrives | Request frozen | Available | Included | Next check |
| --- | ---: | ---: | ---: | ---: | --- |
| [01](examples/01-late.json) | 2740 | 2400 | 800 | 800 | Finalization lag. All spans first become available 340 ms after lock. |
| [02](examples/02-omitted.json) | 2300 | 2400 | 1480 | 800 | Inspect request assembly. Waiting longer alone cannot restore a dropped ID. |
| [03](examples/03-complete.json) | 2300 | 2400 | 1480 | 1480 | Same timing as 02. Both IDs are included. |

All times are ms. The reply begins **830 ms after speech ends** in all three. That single latency measurement would miss the distinction. In 04 and 05 the reply starts 890 ms early in both cases, yet concurrent playback lasts 580 ms in one and zero in the other.

## Run locally

The viewer, CLI and tests have no runtime dependencies beyond a browser or Node. For the pinned Knolo CLI and MCP demo use Node 22.13+ on macOS or Linux.

```sh
git clone https://github.com/YizukiAme/turnscope-replay.git
cd turnscope-replay
node --test
node cli.mjs examples/01-late.json
npm ci --ignore-scripts --no-audit --no-fund
npm run prove
npm run prove -- examples/04-overlap.json
```

The analyzer [partitions reference speech](src/analyze.mjs) on observed interval boundaries. A span can be future speech, uncovered, late, omitted, included, or unknown. Cumulative and overlapping finals count once. Playback overlap is computed independently. See [trace format and instrumentation](TRACE.md) to try a local trace.

## How the pack is used

The [11 field guides](guides/) contain a diagnostic distinction, a concrete check, and a Chinese summary. Only guide text enters the [V5 pack](proof/skills.v5). The browser embeds the same sources. The Node demo uses the actual MCP server.

- `npm run prove` mounts the shipped image in an isolated temporary home, verifies the pin, queries all 11 guides over stdio MCP and checks each top result against its full source. It also exports, verifies and cites a new receipt, then replays the shipped example.
- With a trace argument the local analyzer chooses [fixed queries](src/queries.mjs). Only these phrases reach MCP. Each finding gets a fresh verified citation. A trace is never used as the query. The temporary audit directory is removed on exit.
- To repack the guide sources in a working copy, run `npm run pack:build`, then `npm run build` to refresh the viewer. This replaces the local proof. Fresh receipts have their own IDs and timestamps.

The shipped proof covers **late final arrival**. [Pin](proof/pin.json) · [Receipt](proof/late.receipt.json) · [Verify output](proof/verify.json) · [Cite output](proof/cite.json)

```sh
./node_modules/.bin/knolo receipt verify proof/late.receipt.json --pack proof/skills.v5
./node_modules/.bin/knolo receipt cite proof/late.receipt.json --pack proof/skills.v5
```

A receipt establishes the retrieval record. It cannot validate timestamps, word accuracy, perception, speaker intent or a proposed fix.

## Provenance

Original synthetic cases, guides and tooling produced and tested with an OpenAI Codex agent for the [Knolo Open-Source Challenge, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). [Apache-2.0](LICENSE). The integration follows Knolo’s [pack sharing](https://github.com/HiveForensics-AI/knolo-core/tree/main/examples/pack-share) and [receipt workflow](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md). A [public Pipecat discussion](https://github.com/pipecat-ai/pipecat/issues/7593) illustrates the timing problem. These examples do not benchmark a vendor.
