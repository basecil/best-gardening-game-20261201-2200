[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/basecil/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/basecil/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# Senja Garden

A complete gardening game for the [make.fun best-gardening-game bounty](https://make.fun/bounty/best-gardening-game-20261201-2200): grow a garden through four seasons at sunset.

Plant seeds, water the soil, harvest when ripe, and sell the basket. Four crops on four schedules — Radish (2 days), Carrot (3), Tomato (5), Pumpkin (7) — and each season loves one crop: it grows twice as fast and sells for +50%. Soil moisture carries between days, rain soaks the beds for free, and the water tank refills every morning — 12 plots against 8 water a day, so every morning is a choice.

Play it: serve `game/` with any static server (`node serve.ts`, then http://localhost:8080) and open `game/index.html` in a desktop browser. Mouse and keyboard: click a plot to plant, water or pick; keys 1-4 pick a seed, W water, H harvest, S sell the basket, Space end the day, P pause, M mute.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
