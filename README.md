[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/HALCYON1803/sunset-coast-gp-v3/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/HALCYON1803/sunset-coast-gp-v3/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# SUNSET COAST GP v3

**SUNSET COAST GP — 3 laps · 6 drivers · 12 corners · 4 sectors · 9 dusk shifts · 5 rivals · 8 cars · 20 feats · 1 boss · 6 circuits — race the sun down the coast before LAST LIGHT.**

A 2D canvas racing game for the make.fun "Make the best racing game" bounty. Top-down view by default, with a pseudo-3D chase camera on V — the game must feel like racing, not like watching a race from outside. Eight cars, three laps of the Sunset Coast Circuit at Marina del Sol Coast — and the sun sets as you race. Lap 1 is golden hour, lap 2 is dusk, lap 3 is headlights and night: grip falls and visibility shrinks as the light goes, so the race is a race against the dark.

## What v2 fixes and adds over v1

- **Garage & Almanac shot (new):** the 8 cars with 5 numbers each (TOP / ACCEL / BRAKES / GRIP / DRIFT) + a verdict. The full driver, feat and dusk-shift lists live in the ALMANAC section below and in the game — the shot itself stays one topic (see fix v3).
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

## What fix v3 changes (visual pass, no numbers changed)

- **One topic per shot** (the rivals' rule: kiencx's Almanac is cars + tracks only, europa's garage is cars + stats only — neither crams). Garage = 8 cars only (big 292×310 cards, 220px silhouettes, name 20px, TOP 22px, chips + verdict 13px). Finish = results + corner report only (16px table, 5-line ledger, 13px corner report). Circuits = 6 circuits only. Cover = race frame + HUD + boss card + LAST LIGHT.
- **The upside-down car is fixed:** the old side-view bodies were 0.20h slabs under 0.34h wheels, so the wheels towered over the roof and NIGHT TIDE read as flipped. Bodies are now 0.56–0.88h tall with 0.21–0.24h wheels sitting below the beltline; the open-wheeler gets a real engine hump and rear wing above the wheels.
- **Cover text un-stuck:** boss card and LAST LIGHT banner now clear each other by 18px (they overlapped by 12px); TIME block right-aligned with a 16px right margin; bottom bar is 116px tall (was 100px) so headers clear the gold rule and the last tower row clears the frame; "VEX LEADS BY 2.73 S" sits 24px below the boss card; corner pills are offset along the road normal (not radially), so none sits on an edge line or a centre dash.
- **No text under 13px** on garage/finish. Drivers, feats, dusk shifts and stat totals moved off the shots into the ALMANAC below — the game and this outline still carry every one of them.

## What fix v4 changes (all 4 shots reworked, no numbers changed)

- **Shot 1 is a real chase camera now (user 03/12: the game must feel like racing, not like watching a race from outside):** a pseudo-3D chase view (`game/src/chase.js`) projects the same spline the top-down view draws through a pinhole camera — dusk sky + low sun, curving road with red-white barriers and trees, VEX and MARA ahead on the road, your COASTAL GRIP big at the bottom centre. **V toggles TOP/CHASE while racing** (game default stays top-down). The HUD speaks europa's shot-0 language with our numbers only: P3/6 + a 6-row tower, the T3 callout ("T3 GULL SWEEP — braked 41 m · exit 126 km/h · CLEAN"), the dusk strip (DUSK 5/9 — ORANGE BAND · LAST LIGHT IN 0:13), the brake board (100 m — BRAKE GULL SWEEP), SLIPSTREAM / DRIFT / BOOST chips (DRIFT lit), an 80 km/h GEAR 2 speedometer and the Sunset Coast minimap. Two presentation choices are NOT sim data and are labelled in the code: the hills are a camera-only profile (the sim is flat), and rival cars get a size floor so a car 200 m ahead still reads as a car.
- **Shot 2 — the floating wings are attached:** NIGHT TIDE's rear wing had a stalk that never touched the body (the lump behind the car); it now has a rear deck plate + central pylon + endplates. COASTAL GRIP and CORAL REEF had stalks stopping 0.16–0.18h short of the wing plane; the stalks now overlap the wing above and the roofline below. The other five models were already attached (sedan/lowgt/longgt) or wingless (roadster/truck). The chase view draws every car from behind (`drawCarRear`, with a position plate) with the same attached-wing rule. Garage text is 15px now (chips, verdicts, footer) in navy, no grey.
- **Shot 3 — circuits, readable at a glance:** no text under 15px (track names 22px, place/info/descriptions 15px, corner numbers 44px yellow, totals 16px); the pale 13px descriptions are white now; the 12px "— ROUND 1 TONIGHT —" label is cut (it duplicated the subtitle — the selected row already reads gold). Same 6 tracks, 57 corners, 15.25 km.
- **Shot 4 — finish, readable at a glance:** no text under 15px (table 20px, ledger and corner report 15px); the faint grey top-bar labels are gone — the finish screen has its own navy receipt top bar (TIME 01:05.20, BEST LAP VEX 00:19.80 (LAP 2), LAP 3/3 · P1/6). The headline is NIGHT WINNER, 56px; PHOTO FINISH is a navy band; the P1 row highlight is deeper gold; TYRE blue / FUEL amber / OVERTAKES purple kept. Same laps (01:05.20), same corner report (11/12 CLEAN, best exit 192), same 9 feats.
- **The hard rule for this round (user 03/12):** any text unreadable at 100% (1280×800) is enlarged or cut from the image — never shrunk to fit. Content that does not fit at a readable size lives in the game + this outline, not on the image. Every shot passes a 3-second test: one dominant message per panel (P3/6 + 80 km/h; 8 cars + TOP speeds; 6 circuits + corner counts; NIGHT WINNER + photo finish), text white/yellow on dark navy or navy on cream, generous whitespace.

## What fix v5 changes (shot 1 only, no numbers changed)

- **The two unlit chips were still faint:** SLIPSTREAM and BOOST used a near-transparent white fill (`rgba(255,255,255,0.12)`) with pale text, so they sat on the busy road and read washed out at 100% — the one readability miss left after fix v4 (caught on a 2× zoom check, not by the builder's report). All three chips now sit on the same solid navy as the other chase panels (`#101826`, opaque) with bold white text; the lit DRIFT chip stays orange. Same position, size, labels, numbers. Shots 2/3/4 are byte-identical to fix v4.

## What fix v6 changes (shots 1 + 2, no numbers changed)

- **The player car is HOT PINK now (user 03/12: "xe màu hồng", red also fine):** COASTAL GRIP was light blue and read small and pale against the dusk sky and grey road. It is now vivid hot pink `#ff2e7e` with a deep-magenta dark `#8f0f45` — the colour flows from the one registry entry (`config.js`) to the tower chip, the minimap dot, the garage silhouette and the top-down car, so SOL is pink everywhere. Pink was chosen over the red fallback because it pops hardest on the dark asphalt; the dusk sky is pink-orange but the car sits on the road, not the sky.
- **The rear wing is BLACK:** like europa's sample car — a black wing on a vivid car reads at a glance. The rally shape's wing (bar + stalks, side view; plane + endplates + stalks, rear view) is `#1a1d22` now, still attached on both ends. The rally shape is only ever the player car, so no other car changes.
- **The chase camera follows the car now:** the camera sits on the road centreline 6 m behind the player and looks at the spline 30 m ahead, so the player car reads as driving IN the middle of the road — the old camera sat 6 m behind the player along his heading, and the staged player runs 14 m off the centreline, so the car sat on the road's left edge (road centre at 27% across the road at the car's ground line; now 48%, measured). Pure camera framing: no car, gap, speed or distance moves, and VEX (~200 m) and MARA (~100 m) stay visible ahead on the road.
- **The player car is ~1.35× bigger:** 300 → 405 px wide in the chase view, filling the bottom centre of the frame like the sample. **The centre dash is gone from the chase view (fix v6b):** with the camera on the road centreline the yellow dash ran straight under the hero car and up the middle of the frame — a race track has no centre line, and europa's sample road is plain asphalt with white edge lines, so the dash was cut from the chase render only (the top-down view keeps its centre line). Shots 3/4 are byte-identical to fix v5.

## What fix v7 changes (shot 1 only, no numbers changed)

- **The player car is big and intact now (user 03/12: "cái xe vẫn bé xíu", "bộ anh k thấy nó bé hả"):** measured by script, fix v6's pink body was 372×92 px — wide but flat, its top at 86% of the frame height and its wheels cut at the bottom edge, so the eye read a flat pink bar, not a big car. The chase ground line moved up (782 → 600), so the car sits in the lower half of the frame intact — body 372×150 px (29% wide × 19% tall), top ~56%H, bottom ~75%H, road below it — and the rally rear roof was raised (−0.42 → −0.68) so the body is tall, not flat, with the black wing still on stalks above it. Same pink `#ff2e7e`, same black wing, same plate "3".
- **The rivals read as cars now:** the size floor was 30 px, so VEX rendered 28 px wide — a red streak, not a car. The floor is 70 px now: VEX 65 px and MARA 65 px wide, both with a visible rear shape on the road, order and colours unchanged (VEX red ahead, MARA orange behind). Their position plates are not drawn at this size (a 13×4 plate with a 5 px digit would be a smear); only the hero car gets one.
- **The road has scenery now:** the barrier-post and verge-tree code never fired — its test (`d % 20`, `d % 16`) could never be 0 for the sample distances (−2, 2, 6, …), so the road looked bare. Red-white posts (every 20 m) and verge trees (every 16 m, past 40 m) draw now, plus low hills on the horizon (camera-only, like the elevation profile — the sim is flat). Shots 2/3/4 are byte-identical to fix v6.

## ALMANAC — the full lists (in the game, counted from the one registry)

- **6 drivers:** SOL (you — back-row charge); **VEX — BOSS, THE DESPERATE LEADER** (skill 98.5%, HUNTS THE INSIDE LINE, aura: +5% grip within 1 s behind you, counter: drop back, then draft past on the straight); MARA (96.5%, BRAKES LATE, EVERY TIME); JUNO (95%, SMOOTH, NEVER RATTLED); KAI (93%, WAITS, THEN POUNCES); ORIN (90.5%, DEFENDS THE LINE).
- **20 feats = 4 groups × 5:** RACE — FIRST BLOOD, HOLESHOT, PODIUM, FIVE ALIVE, FULL HOUSE; DRIFT — SMOKE SIGNAL, COASTAL DRIFTER, LATE BRAKER, SLIPSTREAM, PAD RUNNER; DUSK — SUNSET WINNER, NIGHT WINNER, DUSK MASTER, CLEAN LAP, FAULTLESS; SKILL — PURPLE SECTOR, HAT-TRICK, PHOTO FINISH, COMEBACK, POLE SITTER. The staged race earns 9: FIRST BLOOD, SMOKE SIGNAL, COASTAL DRIFTER, SLIPSTREAM, PAD RUNNER, FIVE ALIVE, NIGHT WINNER, COMEBACK, FULL HOUSE.
- **9 dusk shifts:** 1 GOLDEN HOUR grip ×1.00 vis 100% · 2 LOW SUN ×1.00 100% · 3 LONG SHADOWS ×0.99 98% · 4 FIRST DUSK ×0.98 95% · 5 ORANGE BAND ×0.97 90% · 6 PURPLE HOUR ×0.96 82% · 7 LAST LIGHT ×0.95 72% · 8 HEADLIGHTS ×0.94 60% · 9 NIGHT ×0.93 52%.
- **Totals:** 8 CARS · 6 CIRCUITS · 57 CORNERS · 15.25 KM · 20 FEATS · 1 BOSS · 12 CORNERS · 4 SECTORS · 2 BOOST PADS on the Sunset Coast Circuit (2.52 km, 12 corners, 3 laps).

## How to play

- **W / S** — throttle and brake · **A / D** — steer · **SPACE** — handbrake drift · **V** — camera TOP/CHASE (race) · **R** — reset to track (race) / watch the decisive-overtake replay (results)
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

One job per file under `game/src/`: `config.js` (the one registry — cars, rivals, boss, corners, sectors, dusk stages, feats), `track.js` (circuit spline), `physics.js` (car movement, drift, off-track, credited-distance progress), `ai.js` (rival drivers + boss aura), `render.js` (canvas world), `hud.js` (bars, tower, minimap, title, garage, countdown, results, chase HUD), `chase.js` (pseudo-3D chase camera), `audio.js` (WebAudio synth), `input.js`, `race.js` (laps, timing, ledger, feats, last-light clock, replay reel), `main.js`, `shots.js` (deterministic staging).

Original game — no commercial names, art, music or levels.
