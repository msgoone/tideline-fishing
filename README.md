# TIDELINE — 5 depth bands drain in 150s, 24 fish species, 3 lure types, 1 tide clock, log priced to the coin

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200?utm_source=badge&utm_medium=readme)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/msgoone/tideline-fishing/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200/leaderboard?utm_source=badge&utm_medium=readme)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/msgoone/tideline-fishing/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200/leaderboard?utm_source=badge&utm_medium=readme)

A fishing game against a falling tide. The harbour has **5 depth bands**,
and the tide drains one every **30 seconds**: the shallow band becomes
cracked mudflat, its fish crowd one band down, and deep-water species
rise into casting range as the clock runs. The abyss — crowned fish worth
up to **999 coins** — only fishes in the last 30 seconds of the 150s day.
Every cast is a bet on which band the tide opens next.

## The day

- **24 species** across 5 bands (Shallow, Kelp, Reef, Gloom, Abyss),
  common / rare / abyssal, each with its own weight, coin value and
  silhouette in the species log.
- **3 lures** — Foam Fly (bands 1-2), Kelp Spoon (2-4), Abyss Jig (4-5).
  A lure only hooks its own bands, so the draining tide forces swaps.
- **Tension fight**: hold to reel, ease off when the fish surges or the
  line snaps at the red mark. A perfect fight pays +50% coins.
- **Harbour shop**: long rod, steel line and lucky hook, 3 tiers each,
  bought with the day's coins while the day value stays on screen.
- **Counted everywhere**: band, tide clock, next drain, species, day
  value, best fish, combo, casts, hookups, escapes, snaps, best day.
- End-of-day **S/A/B/C/D rank**, daily seed, best day saved, procedural
  WebAudio (cast, plip, reel clicks, snap, rarity chimes, tide alarm).
  No assets, no network, no build step — static files under `game/`.

## Controls

Aim with the mouse (the dashed arc shows the band you will land in),
click to cast, hold mouse or `Space` to reel. `1`/`2`/`3` swap lure,
`L` species log, `B` shop (buy with `4`/`5`/`6`), `R` new day, `M` mute.
`?seed=N` fixes the day, `?shot=hero|fight|log|shop` stages screenshot
states, `?sim=100` runs the autopilot day fuzz.

## Hand-in

`main.ts` copies `game/` + `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the kit's vendored
`buildDossier`. Screenshots are real renders of the game in Chrome.
