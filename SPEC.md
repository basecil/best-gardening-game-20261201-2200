# SPEC — Senja Garden (best-gardening-game-20261201-2200)

## Bounty (verified live 2026-12-02 06:06 WITA)
- $100 pot, top 50 paid ($20 / $11 / $7 / $5 / $3 / $2×9 / $1×36). Fee $0.
- Deadline Thu 2026-12-03 06:00 WITA (2026-12-02T22:00:00Z). Opens 06:00 WITA.
- AI judge (z-ai/glm-5.3-flash, superbot high) compares entries pairwise by
  screenshots contact sheet + source outline. No dev score to chase — the
  screenshots ARE the entry. Blind rounds: round 1 cutoff 2026-12-02T04:00:00Z
  (12:00 WITA); submit before that to be judged in round 1.
- 1 submission at detection ("Sunrow Garden", bright-falcon-41-8223, 22:05Z).
  No leaderboard pattern exists yet — the benchmark is the kit starter, which
  is byte-for-byte house game #2. We must clearly beat the starter: a real
  gardening game, not a dodger reskin.
- Gate: main.ts writes game/ + screenshots/ + dossier.json to /output, run
  twice, same bytes. 3–4 screenshots ≤256 KiB, long side ≤1280, short ≥480.
  game/ ≤993 files / 48 MiB, no network refs. Transcripts required.

## Judge criteria (in order) → design answers
1. Complete gardening game, SHOWN in screenshots: beds with crops at several
   stages of growth, a watering can in hand, a seed and harvest inventory, and
   the season's calendar on screen.
   → Cover shot must show ALL FOUR at once: 12 plots across 3 beds at
   seed/sprout/growing/mature stages, gardener holding a tilted watering can
   with droplets, left panel with seed counts + harvest basket, top calendar
   strip with 4 seasons + day dots. Every screenshot keeps the full HUD.
2. Fun and depth: crops pay off on different schedules, water and soil carry
   between days, real choice what to plant now vs what the season rewards.
   → 4 crops: Radish 2d (cheap, fast), Carrot 3d, Tomato 5d, Pumpkin 7d
   (slow, most valuable). Each season favours one crop: Spring→Carrot,
   Summer→Tomato, Autumn→Pumpkin, Winter→Radish (hardy). Favoured crop grows
   an extra stage/day and sells +50%. Soil moisture 0–2 per plot, carries
   between days; crops only grow on watered soil; moisture −1/day. Water tank
   8/day, watering costs 1; rain days water everything free. 12 plots vs 8
   water = a real daily choice.
3. Feel and polish: planting/watering/harvesting answer at once, a day ends
   cleanly, growth visible between screenshots.
   → Instant feedback: click acts immediately + blip + floating "+5" text.
   End Day → night overlay, growth animation, morning summary panel
   (grew X, harvested Y, sold Z coins, weather tomorrow). 4 screenshot scenes
   show day 1 → day 3 → day 6 → day 8 progression.
4. Look and originality: own palette, plants recognisable at every stage,
   tidy interface, beds as hero.
   → Sunset palette (orange sky, warm soil, green beds), original name
   "Senja Garden", hand-drawn vector plants per stage (radish bulb, carrot
   tops, tomato vine + red fruit, pumpkin vine + orange fruit), gardener with
   straw hat + apron + watering can. No copied art/names. Tiny WebAudio
   synth blips (original).
5. Structure: source split into files with one clear job each, named for
   what they do.
   → config / random / world / render / input / audio / shots / main, each
   with one job; functions named for their job (plantSeed, waterPlot,
   harvestCrop, endDay, drawCropStage, …).

## Game rules (complete, playable with mouse + keyboard)
- 3 beds × 4 plots = 12 plots. Click a plot with the selected seed to plant
  (costs coins, needs empty plot); with the can to water (costs 1 tank);
  with harvest (or click a mature crop) to pick into the basket.
- Tools: 1–4 select seed, W can, H harvest, Space/Enter End Day, S sell
  basket, P pause, M mute. Mouse: click plots, buttons, pond.
- Day cycle: End Day advances day, grows watered crops one stage (+1 extra
  for season favourite), drops moisture, rolls weather (seeded: sunny 60%,
  rain 25%, cloudy 15%), advances season every 7 days, refills tank to 8.
- Economy: start 20 coins. Seeds: Radish 2, Carrot 3, Tomato 5, Pumpkin 8.
  Sell: Radish 5, Carrot 8, Tomato 14, Pumpkin 25 (+50% in favoured season).
  Score = coins earned + harvests; best in localStorage.
- Screens: title / play / paused / day summary. Gardener walks to the
  clicked plot (short walk anim) and acts — the can is visibly in hand.
- Sounds: WebAudio synth (plant pop, water splash, harvest chime, coin ding).

## Screenshots (1280×720 JPEG, real renders of the game's own code, ?shot= scenes)
- 1-cover.jpg — Day 6 Summer, full garden, all stages, can in hand, full HUD.
- 2-planting.jpg — Day 1 Spring, planting seeds, sprouts, seed panel.
- 3-watering.jpg — Day 3, watering a row, droplets, moist soil, tank gauge.
- 4-harvest.jpg — Day 8 Autumn, mature pumpkins/tomatoes, full basket, coins.

## Tech
- Static files only, no library, no network. Canvas 2D, fixed 1280×720 field
  scaled to window. Node 22 main.ts (stdlib only) copies game/ +
  screenshots/ and writes dossier.json via vendor/makefun-game.ts.
- Deterministic: seeded RNG everywhere in shots; shipped screenshots are
  static files, so the two grader runs write identical bytes.

## Risks
- Screenshots must be genuinely readable at contact-sheet size: big plants,
  big numbers, high contrast HUD. Verify by viewing each shot.
- Transcript gate: all game code written fresh in-session by the agent;
  starter code NOT copied (only LICENSE + vendor lib + serve.ts from kit).
