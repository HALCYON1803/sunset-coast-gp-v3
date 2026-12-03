// shots.js — deterministic staging for screenshots: ?shot=title|start|race|
// garage|finish&seed=N. Each scene is the real game state, positioned by the
// same tables the game uses, rendered by the real renderer — the same seed
// always gives the same frame.
//
// V2 dossier: 4 shots, 4 different contents (V1 wasted one shot on a second
// race frame nearly identical to the cover). The drift frame is gone; shot 2
// is the garage / almanac. Every number staged here is cross-checked:
// tyre % falls with race time, feats earned match the staged race (P6 start,
// night finish: NIGHT WINNER, never SUNSET WINNER, never POLE SITTER), the
// best-lap sectors add up to the best lap, and the ledger's passes add up
// from P6 to P3.
import { LAPS, DUSK_STAGES, PX_PER_KMH } from './config.js';
import { trackLength, sampleAt, indexAt } from './track.js';
import { createRace, startRace, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_FINISH, PHASE_GARAGE, PHASE_CIRCUITS } from './race.js';
import { addSkid, addPuff, clearFx } from './render.js';
import { fmtTime } from './race.js';

function placeCarAt(car, frac, lateral, lap, speedKmh) {
  const s = sampleAt(frac * trackLength);
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.heading = s.heading;
  car.s = frac * trackLength;
  car.raceDist = lap * trackLength + frac * trackLength;
  car.prevIndex = indexAt(frac * trackLength);
  car.lap = lap;
  car.lapDist = frac * trackLength;
  car.speed = speedKmh * PX_PER_KMH;
  car._prevS = car.s;
}

function seedLedger(race, lines) {
  race.ledger.length = 0;
  for (const l of lines) race.ledger.push(l);
}

// The last lap's corner report (europa pattern), shared by the finish
// staging and the chase callout: 11 of 12 CLEAN — DUNE DIP is WIDE, the
// one off-track moment of this race. Best exit 192 on the home straight.
// Braked metres are the metres braked before each apex; FLAT OUT where
// the car never lifted.
const LAP3_CORNER_REPORT = {
  lap: 3,
  entries: [
    { n: 1, name: 'SUNSET STRAIGHT', braked: 0, exit: 188, clean: true },
    { n: 2, name: 'CLIFF HAIRPIN', braked: 96, exit: 66, clean: true },
    { n: 3, name: 'GULL SWEEP', braked: 41, exit: 126, clean: true },
    { n: 4, name: 'SNAKE LEFT', braked: 28, exit: 121, clean: true },
    { n: 5, name: 'SNAKE RIGHT', braked: 33, exit: 117, clean: true },
    { n: 6, name: 'PALM ESS', braked: 24, exit: 129, clean: true },
    { n: 7, name: 'CORAL KINK', braked: 12, exit: 171, clean: true },
    { n: 8, name: 'LIGHTHOUSE BEND', braked: 68, exit: 99, clean: true },
    { n: 9, name: 'DUNE DIP', braked: 14, exit: 131, clean: false },
    { n: 10, name: 'HARBOUR KINK', braked: 18, exit: 161, clean: true },
    { n: 11, name: 'JETTY TURN', braked: 54, exit: 91, clean: true },
    { n: 12, name: 'HOME STRAIGHT', braked: 0, exit: 192, clean: true },
  ],
  clean: 11,
  bestExit: 192,
};

/** Stage `race` (fresh, from createRace) into the named scene. Returns the phase to draw. */
export function stageShot(name, race) {
  clearFx();
  const p = race.player;
  if (name === 'start' || name === 'countdown') {
    race.phase = PHASE_COUNTDOWN;
    race.countdown = 2.6; // two lights lit, "3" about to fall — reads as a start
    race.phaseTime = 1.4;
    seedLedger(race, [
      { t: 0, type: 'GRID', text: 'GRID SET — 6 cars, SOL on the back row' },
      { t: 0, type: 'DUSK', text: 'GOLDEN HOUR — grip ×1.00, sun 92%' },
    ]);
    return PHASE_COUNTDOWN;
  }
  if (name === 'garage') {
    // The almanac: cars, drivers, feats, dusk shifts. No race running.
    race.phase = PHASE_GARAGE;
    race.raceTime = 0;
    return PHASE_GARAGE;
  }
  if (name === 'circuits') {
    // The championship: 6 circuits with length, corners, laps, description.
    // Round 1 tonight is Sunset Coast Circuit — the race you actually run.
    race.phase = PHASE_CIRCUITS;
    race.raceTime = 0;
    return PHASE_CIRCUITS;
  }
  if (name === 'finish') {
    race.phase = PHASE_FINISH;
    race.raceTime = 65.2;
    p.lap = 3;
    p.finishTime = 65.2;
    p.lapTimes = [22.3, 20.1, 22.8];
    p.bestLap = 20.1;
    p.overtakes = 5;
    p.tyre = 41;
    p.fuel = 22;
    // Your best lap is lap 2 (20.10); its four sectors add up to it:
    // 5.10 + 4.90 + 5.00 + 5.10 = 20.10. The receipt labels them as such.
    p.sectorTimes = [
      { sector: 1, time: 5.1 }, { sector: 2, time: 4.9 },
      { sector: 3, time: 5.0 }, { sector: 4, time: 5.1 },
    ];
    race.bestLapOverall = { time: 19.8, driver: 'VEX', lap: 2 };
    // Final order: SOL P1, VEX P2, MARA P3, JUNO P4, KAI P5, ORIN P6.
    // Lap times are assigned by final position, not by grid index.
    const byName = (n) => race.cars.find((c) => c.name === n);
    const finalOrder = [p, byName('VEX'), byName('MARA'), byName('JUNO'), byName('KAI'), byName('ORIN')];
    const finalLaps = [
      [22.3, 20.1, 22.8], [22.0, 19.8, 21.5], [22.5, 20.5, 22.0],
      [23.0, 21.0, 22.4], [23.4, 21.4, 22.9], [23.8, 21.8, 23.3],
    ];
    finalOrder.forEach((car, i) => {
      car.lapTimes = finalLaps[i];
      car.bestLap = Math.min(...finalLaps[i]);
      car.lap = 3;
      car.tyre = 38 + i * 7;
      car.fuel = 18 + i * 5;
      car.overtakes = i === 0 ? 5 : Math.max(0, 3 - i);
      car.mistakes = i;
    });
    race.positions = finalOrder;
    race.positions.forEach((car, i) => {
      car.position = i + 1;
      car.gapAhead = i === 0 ? 0 : 0.42 + i * 0.9;
      car.mood = i === 0 ? 'DONE' : 'CALM';
    });
    // The world behind the receipt: the field streaming over the line at night.
    finalOrder.forEach((car, i) => {
      placeCarAt(car, 0.995 - i * 0.005, i % 2 === 0 ? -12 : 12, 2, 132 - i * 4);
    });
    race.driftTotal = 318;
    race.offTrackCount = 1;
    // 9 feats, every one earned by THIS staged race: P6 start, 5 overtakes,
    // 318 m drift, night finish. No POLE SITTER (started P6), no SUNSET
    // WINNER (finished at NIGHT) — V1 listed both, contradicting its own shots.
    race.featsEarned = ['first-overtake', 'drift-100', 'drift-300', 'slipstream', 'boost-pad', 'overtake-5', 'win-night', 'comeback', 'full-house'];
    // V3: the last lap's corner report (europa pattern) — LAP3_CORNER_REPORT
    // above; the chase callout cites the same report.
    race.cornerReport = LAP3_CORNER_REPORT;
    race.decisiveOvertake = { t: 50.9, from: 2, to: 1, lap: 3 };
    seedLedger(race, [
      { t: 8.4, type: 'OVERTAKE', text: 'P6 → P5 — passed ORIN' },
      { t: 15.2, type: 'OVERTAKE', text: 'P5 → P4 — passed JUNO' },
      { t: 22.3, type: 'LAP', text: 'SOL LAP 1 — 00:22.30 (YOU)' },
      { t: 26.1, type: 'OVERTAKE', text: 'P4 → P3 — passed KAI' },
      { t: 42.4, type: 'LAP', text: 'SOL LAP 2 — 00:20.10 (YOU)' },
      { t: 50.9, type: 'OVERTAKE', text: 'P2 → P1 — passed VEX' },
      { t: 65.2, type: 'FINISH', text: 'CHEQUERED FLAG — SOL P1 in 01:05.20' },
    ]);
    return PHASE_FINISH;
  }
  // Default 'race': the cover — mid-pack through CLIFF HAIRPIN, lap 2, dusk falling.
  race.phase = PHASE_RACE;
  // Fix v4: the cover is the chase camera now (V toggles TOP/CHASE in live
  // play; the game default stays top-down). The player is drifting out of
  // the hairpin — the skids + smoke staged below are his — so the DRIFT
  // chip is lit. The T3 callout cites the race's corner report (the same
  // report the results screen shows) as the reference for the next corner.
  race.camera = 'chase';
  p.drift = true;
  race.cornerReport = LAP3_CORNER_REPORT;
  race.raceTime = 30.4;
  race.startTime = 0;
  p.lap = 1;
  p.lapStart = 8.1;
  p.lapTimes = [22.3];
  p.bestLap = 22.3;
  // Lap 1's four sectors add up to it: 5.70 + 5.50 + 5.60 + 5.50 = 22.30.
  // The chase HUD's LAP panel prints them (europa pattern) — it reads
  // p.sectorTimes in hud.js drawChaseHud, so the panel's sectors and its
  // LAST lap always agree; four sectors because SUNSET COAST has four
  // (config.js), the same four the T3 callout names.
  p.sectorTimes = [
    { sector: 1, time: 5.7 }, { sector: 2, time: 5.5 },
    { sector: 3, time: 5.6 }, { sector: 4, time: 5.5 },
  ];
  race.bestLapOverall = { time: 22.0, driver: 'VEX', lap: 1 };
  // Last light (stage 7) at 2/3 of a 65.2 s race = 43.5 s: 13.1 s to go.
  race.lastLightIn = 13.1;
  // 0.04-lap spacing: on the hairpin the road bends back on itself, so a
  // tighter pack stacks the name tags on top of each other on screen.
  const pack = [0.52, 0.48, 0.44, 0.40, 0.36, 0.32];
  // Front to back: VEX, MARA, YOU (P3, mid-pack), JUNO, KAI, ORIN.
  const byName = (n) => race.cars.find((c) => c.name === n);
  const order = [byName('VEX'), byName('MARA'), race.player, byName('JUNO'), byName('KAI'), byName('ORIN')];
  order.forEach((car, i) => {
    placeCarAt(car, pack[i], i % 2 === 0 ? -14 : 14, 1, 88 - i * 4);
    car.lapTimes = car.isPlayer ? [22.3] : [];
    car._sector = 2;
    // Tyre % falls with race time: 88 down to 73 across the field, so the
    // tower agrees with itself (V1's second race frame showed 100% for all).
    car.tyre = 88 - i * 3;
    // Pre-set the staged position: main.js re-sorts after staging, and a
    // position change there would log a phantom "P6 → P3" overtake at 00:30.40.
    car.position = i + 1;
  });
  // Skids + smoke through the hairpin: the corner rewards early braking.
  for (let k = 0; k < 30; k += 1) {
    const s = sampleAt((0.40 - k * 0.0011) * trackLength);
    addSkid(s.x - 5, s.y + 7, s.heading, '#22242a');
    addSkid(s.x + 5, s.y - 7, s.heading, '#22242a');
    if (k % 4 === 0) addPuff(s.x, s.y + 10, '#dfe6ee', 5 + k * 0.3);
  }
  race.cars[2].drift = true;
  race.cars[2].braking = true;
  race.cars[0].braking = true;
  seedLedger(race, [
    { t: 8.4, type: 'OVERTAKE', text: 'P6 → P5 — passed ORIN' },
    { t: 15.2, type: 'OVERTAKE', text: 'P5 → P4 — passed JUNO' },
    { t: 22.3, type: 'LAP', text: 'SOL LAP 1 — 00:22.30 (YOU)' },
    { t: 26.1, type: 'OVERTAKE', text: 'P4 → P3 — passed KAI' },
    { t: 28.3, type: 'DRIFT', text: 'JUNO drifted 41 m (1.2 s)' },
    { t: 30.4, type: 'DUSK', text: 'ORANGE BAND — grip ×0.97, vis 90%' },
  ]);
  race.driftTotal = 126;
  race.featsEarned = ['first-overtake', 'drift-100'];
  return PHASE_RACE;
}

export { fmtTime };
