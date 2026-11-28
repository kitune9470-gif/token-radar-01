# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kitune9470-gif/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kitune9470-gif/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar built for [make.fun](https://make.fun)'s
[token-radar-01](https://make.fun/bounty/token-radar-01) bounty. It reads a sealed snapshot of
every protocol DefiLlama tracks, finds the ones that still record no token of their own, and
ranks them by what their launch would be worth — with a concrete farm plan for each.

## How it works

- **Input**: the sealed DefiLlama snapshot (`snapshot.json`, 758 protocols at $5M+ TVL) that the
  grader places at `/input`.
- **Screen**: a protocol is a candidate when it records no token, its name carries no version
  marker, and it is not a wrapped, staked, bridged or exchange product of one that trades. The
  official $50M watchlist (40 protocols) is covered in full; the same screen is then applied at
  every size, giving a 198-row board.
- **Implied value**: `TVL × category multiple × momentum × maturity × breadth`. The category
  multiple is the median market-cap/TVL of that category's token-bearing protocols in the same
  snapshot, winsorized and shrunk toward the global median — no external data, no hardcoded
  names, fully reproducible. Every row also carries a 0–100 confidence score (a data-quality
  signal) and shows its arithmetic in the dashboard's detail view.
- **Output**: `board.json`, a static offline dashboard (board, per-protocol detail, live
  comparables, methodology), three screenshots, and `dossier.json` built with the kit's
  `vendor/makefun-board.ts`.

## Run it

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

Node.js 22.18 or later, standard library only. The run is deterministic: the same snapshot
produces byte-identical output.

## License

MIT — see `LICENSE`.
