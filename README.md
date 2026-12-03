[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/HALCYON1803/sunset-coast-gp-v3/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/HALCYON1803/sunset-coast-gp-v3/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# SUNSET COAST GP v3

**SUNSET COAST GP — 3 laps · 6 drivers · 12 corners · 4 sectors · 9 dusk shifts · 5 rivals · 8 cars · 20 feats · 1 boss · 6 circuits — race the sun down the coast before LAST LIGHT.**

A top-down 2D canvas racing game for the make.fun "Make the best racing game" bounty. Eight cars, three laps of the Sunset Coast Circuit at Marina del Sol Coast — and the sun sets as you race. Lap 1 is golden hour, lap 2 is dusk, lap 3 is headlights and night: grip falls and visibility shrinks as the light goes, so the race is a race against the dark.

## What v2 fixes and adds over v1

- **Garage & Almanac shot (new):** 3 cars × 4 stats, 6 drivers, 20 feats in 4 groups of 5, all 9 dusk shifts with grip/visibility — every number counted from the same registry as the game.
- **Boss VEX — THE DESPERATE LEADER:** portrait card on the race frame with a real aura rule (within 1 s behind you: +5% grip, live in the code), counter-play, and a line of dialogue.
- **Last-light countdown banner:** the dusk clock as one big number on the race frame — LAST LIGHT IN 0:13.
- **All 4 visible v1 bugs fixed:** car name tags can no longer print over corner-name pills (SNAKE RIGHT); the results receipt lists only feats the staged race actually earned — NIGHT WINNER, never SUNSET WINNER for a night finish, never POLE SITTER from a P6 start; the tyre % column only ever falls during a race; the best-lap sectors are labelled as your best lap's and add up to it (5.10 + 4.90 + 5.00 + 5.10 = 20.10).
- **Photo-finish receipt by picture:** the two cars at the line, SOL a nose ahead of VEX.

## What v3 adds over v2 — the rivals' structure, built our way

- **CORNER REPORT on the results receipt:** every corner of the last lap with braked metres + exit speed + CLEAN — 11 of 12 CLEAN, best exit 192 km/h, DUNE DIP WIDE (the race's one off-track moment). Recorded live from the sim, not typed in.
- **Garage rebuilt for 8 cars:** SALT SPRAY, HARBOUR LIGHT, NIGHT TIDE, CORAL REEF and JETTY RUNNER join the three originals; every car shows 5 numbers (TOP / ACCEL / BRAKES / GRIP / DRIFT) + a verdict, as one countable table.
- **Circuit-select screen (new shot):** the Coastal Championship — 6 circuits, 57 corners, 15.25 km total, each with length, corners, laps, a description and a schematic shape. Round 1 tonight is Sunset Coast Circuit.
- **HUD restyle:** bigger LAP / POS / speed numbers on the top bar, corner pills now opaque and drawn after the dusk tint (readable over the sun glow), boss VEX finally has a face (helmet + visor + eyes), and the countdown hints sit on a dark pill instead of faint grey on grass.
- **Dossier is 4 different shots now:** race + garage + circuits + finish — the countdown shot is gone (the countdown still plays in the game).

## How to play

- **W / S** — throttle and brake · **A / D** — steer · **SPACE** — handbrake drift · **R** — reset to track (race) / watch the decisive-overtake replay (results)
- **1–8** — pick your car on the title screen or in the garage, **G** — garage & almanac, **C** — circuits, **ENTER** to start
- Serve with `node serve.ts` and open http://localhost:8080 — no build step, no network, no external assets. Engine sound is synthesised WebAudio.

## The game

- **DUSK clock (the twist):** 9 dusk shifts over 3 laps. Each shift changes grip (×1.00 → ×0.93), visibility (100% → 52%), the sky, and the sun's position. Lap 3 runs on headlights. Last light falls at 2/3 of the race — the banner counts it down live.
- **5 readable rivals + 1 boss:** VEX hunts the inside line, MARA brakes late, JUNO never rattles, KAI waits then pounces, ORIN defends the line. Each shows a mood on the position tower — CALM → PRESSING → HUNTING → DESPERATE — plus a live intent line and gap times. VEX's boss aura is real: within 1 s behind you he gains 5% grip.
- **8 cars:** COASTAL GRIP (top 178 km/h, grip ×1.16), SUNSET BALANCED (192 km/h), DUSK SPEED (208 km/h, loose in the dark), SALT SPRAY (182), HARBOUR LIGHT (196), NIGHT TIDE (211), CORAL REEF (188, drift), JETTY RUNNER (190).
- **6 circuits, one championship:** Sunset Coast Circuit is round 1 tonight; Cliff Top Loop, Harbour Hook, Dune Dip Run, Jetty Sprint and Snake Pass are on the calendar — 57 corners, 15.25 km total.
- **12 named corners** (Cliff Hairpin, Snake Left/Right, Lighthouse Bend…) with par speeds and braking zones, **4 timed sectors**, **2 boost pads** on the straight, off-track slowdown, drift with skid marks and smoke, slipstreaming, and rubber-banding that keeps the field close all race.
- **Receipts, not claims:** a live race ledger (overtakes, drifts, laps, feats), a results receipt with per-lap and best-lap sector times, tyre/fuel, a photo-finish strip, and a ×0.25 replay of the decisive overtake. `?selftest=1` runs a scripted race and asserts laps, timing, positions and the ledger.
- **Screenshots** are deterministic stagings: `?shot=title|start|race|garage|finish&seed=7`.

## Structure

One job per file under `game/src/`: `config.js` (the one registry — cars, rivals, boss, corners, sectors, dusk stages, feats), `track.js` (circuit spline), `physics.js` (car movement, drift, off-track, credited-distance progress), `ai.js` (rival drivers + boss aura), `render.js` (canvas world), `hud.js` (bars, tower, minimap, title, garage, countdown, results), `audio.js` (WebAudio synth), `input.js`, `race.js` (laps, timing, ledger, feats, last-light clock, replay reel), `main.js`, `shots.js` (deterministic staging).

Original game — no commercial names, art, music or levels.
