# Emberline Tactics — 12 battlefields, 9 classes, 24 skills, terrain that burns and floods, the fallen return as ghosts

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/chenzui9577/emberline-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/chenzui9577/emberline-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics campaign in the browser: **12 hand-built
battlefields, 9 unit classes, 24 named skills, 16 feats**, an initiative
turn order, damage forecasts before every blow — and a battlefield that
fights back. Wildfire spreads through pinewood, the tide floods low
ground, and **allies who fall return as ghost archers in the next battle**.

## The campaign

- **12 maps, 4 objective kinds**: rout the enemy, seize the tide shrine ✦,
  survive the defence, or bring down the boss ★ (Morvain the Ashfang,
  then Kestrel, Queen of Cinders). Maps unlock in order; every win is
  graded S/A/B/C against par rounds and losses.
- **9 classes** — Warden, Lancer, Archer, Pyromancer, Frostcaller, Cleric,
  Rogue, Ember Rider, Skyrider — each with its own weapon, range band
  (archers 2–3, lancers 1–2, riders move 7, skyrider flies) and silhouette.
  Six of your nine named company march each battle, rotating by map.
- **24 skills** with cooldowns: Rain of Arrows, Wildfire, Deep Freeze,
  Shield Bash (stun), Backstab, Ember Charge, Dawn Mend, Kindle Ghost…
- **Initiative turn order**: units act one by one in SPD order, shown in
  the strip above the board with live HP. Rogues strike first; frost
  slows feet and turn order alike.
- **Forecasts & counters**: hover any enemy to price the blow — damage,
  hit %, crit %, and the counter you will eat — before you commit.
  Misses explain themselves ("dodged — Pinewood cover").
- **Terrain that matters**: pinewood +2 DEF/+15 avoid, hills +2 ATK and
  +1 range, forts +3/+20, shrines heal and are seized, rivers/lava block,
  bridges funnel. Movement is Dijkstra over terrain costs; blue tiles
  are reachable, red tiles are in weapon range.
- **🔥 Wildfire**: pyromancer skills ignite tiles; fire burns units for 3,
  spreads through pinewood every round, then leaves scorched earth.
  Frostcallers douse it. **🌊 Tide**: on tide maps, low ground beside
  water floods every 3rd round and recedes — flyers ignore it.
- **👻 The fallen return**: a company member who dies fights beside you
  as a translucent ghost archer next battle. The cleric can Kindle a
  Ghost mid-battle.
- **Enemy AI** that focus-fires the wounded, takes kills, weighs counter
  risk and terrain, heals its own, drops AoE skills into clusters,
  finishes the wounded with named skills, sends reinforcement waves on
  defence maps, and bosses hold their ground. A **threat-range overlay**
  (⚠ button) paints every tile the enemy can reach and strike.
- **Bonds**: allies standing adjacent steady each other's aim (+4 hit)
  and brace the line (+1 DEF). **Bosses enrage** below half HP
  (+3 ATK, +2 SPD). **Weather**: ember rain ignites a random tile each
  round on the steppe and the Emberline; fog swallows long shots
  (−1 range) in the cinder rocks and the Night of Ghosts.
- XP and level-ups, potions, 16 feats, campaign progress/grades/feats
  saved in the browser, synthesised WebAudio (sword, bow, fire, frost,
  ghost chimes, ember-drum loop) — no libraries, no assets, no network.

## Controls

| Input | Action |
|---|---|
| Click blue tile | Move (path preview on hover, undo is free) |
| Click red enemy | Attack — forecast shown first |
| Buttons / `1`–`3` | Skills with cooldowns |
| `A` / `W` | Attack mode / Wait |
| Arrow keys + `Enter` | Keyboard cursor and select |
| `Tab` | Inspect next unit |
| `Esc` | Cancel mode |
| `M` | Mute |

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser — static files only.
Hand-in check (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/data.js` — 9 classes, 24 skills, 12 maps, 16 feats
- `game/src/engine.js` — movement, forecasts, combat, enemy AI, fire & tide
- `game/src/render.js` — battlefield, turn-order strip, panels, codex
- `game/src/main.js` — turn flow, input, campaign save, screenshot staging
- `game/src/audio.js` — synthesised sound and music

## Screenshots

Deterministic staging states (`game/index.html?shot=battle|campaign|codex|victory&seed=7`)
render a mid-battle boss map with move overlay and forecast, the
12-map campaign, the class codex, and an S-grade victory — the four
frames in `screenshots/`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
