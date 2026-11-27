# Launch Ledger — Token Radar (token-radar-01)

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/iwan0494/token-radar-r7b/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/iwan0494/token-radar-r7b/reward.svg)](https://make.fun/bounty/token-radar-01)

A token launch radar for [make.fun](https://make.fun/bounty/token-radar-01): it reads the sealed
snapshot of every protocol DefiLlama tracks, prices the ones that record no token yet, and hands in a
web dashboard — the board, a detail view for each protocol, and the steps to farm it.

## Model

Every protocol that already trades is one comparable: its market cap against its TVL. A straight
line in log space, fitted on the 52 comparables at or above the $50M floor and blended 9:1 with the
median market-cap-per-TVL-dollar, prices every protocol with no token yet. Small stated terms move
the price for 7-day growth, for how long the protocol has run without a token, and for its category
and chain. The band around each price is 0.7× to 1.5×.

Measured on the comparables (computed by `main.ts` on every run):

- **LOO within 3×: 55.8% (29/52)** — leave-one-out, refit each fold
- **Blind within 3×: 50.3% (161/320)** — 16-of-52 holdout, twenty fixed splits
- **Walk-forward within 3×: 53.3% (16/30)** — newest cohort held out at 70 / 75 / 80%

## Till — a farmer's ledger

One qualifying deposit of $10,000. The airdrop pool is 12% of the launch value at the low end of
the band, split among the 500 most active farmers, so one farmer's gross is 0.024% of the low-band
value. Costs are gas $35, forgone yield $125, exit $15 and 8.0 hours at $20 — $335 in all. A row
is Worth when the launch pays for its hours and the odds (8–25%, always printed beside the
break-even) clear the break-even by 20%.

Board: 200 rows (40 watchlist + 160 below the floor), **Worth 23 / Marginal 47 / Skip 130**,
top-10 all Worth. Top row: Steakhouse Financial, $101.53M implied, 14.5% odds vs 2.0% break-even,
net $16,722, $2,090/hour.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
```

Node 22, standard library only, no network. The program writes `board.json`, `dashboard/` (with
`data.js` beside the page, so the dossier text carries every row) and `dossier.json` to the
output directory, and copies `dashboard/` and `screenshots/` there. Two runs write identical bytes.
