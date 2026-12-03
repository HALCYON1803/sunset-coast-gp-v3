// race.js — the race itself: grid, countdown, laps, sectors, positions,
// gaps, overtakes, the race ledger (receipts), feats, dusk progression,
// the last-light countdown, and the snapshot reel for the decisive-overtake
// replay.
//
// V2 fixes: SUNSET WINNER and NIGHT WINNER are mutually exclusive by the
// dusk stage at the flag (V1 awarded SUNSET WINNER even for a night finish);
// the results receipt labels its sectors as the BEST LAP's sectors, with the
// lap number, so the four sector times add up to the best lap.
import { LAPS, CARS, RIVALS, DUSK_STAGES, FEATS, SECTORS, CORNERS, STEP, PX_PER_KMH } from './config.js';
import { trackLength, gridPosition, sectorAtFraction, cornerAtFraction, nearestOnTrack } from './track.js';
import { makeCar, stepCar, kmhOf, gapSeconds } from './physics.js';
import { aiInput, moodOf, intentOf } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_FINISH = 'finish';
export const PHASE_REPLAY = 'replay';
export const PHASE_GARAGE = 'garage';
export const PHASE_CIRCUITS = 'circuits';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRace(carIndex, seed) {
  const rng = mulberry32(seed);
  const playerDef = CARS[carIndex];
  const cars = [];
  // Grid order: player P6 (last) so the race is a climb; rivals shuffled by seed.
  const order = [...RIVALS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const grid = [playerDef, ...order.map((r) => ({
    ...r,
    topKmh: 174 + r.skill * 30, accel: 0.92 + r.skill * 0.1,
    grip: 0.97, handling: 0.96,
  }))];
  // Slot 0 is the front row; player starts last (slot 5), rivals in slots 0-4.
  grid.forEach((def, i) => {
    const slot = i === 0 ? 5 : i - 1;
    const pos = gridPosition(slot);
    const car = makeCar(def, pos.x, pos.y, pos.heading);
    car.isPlayer = i === 0;
    if (i === 0) car.name = 'SOL'; // the player is a driver, not a car model
    // Tie-break by slot so the grid order is exact before the first step.
    car.s = trackLength - (26 + Math.floor(slot / 2) * 44) - slot * 3;
    // Credited distance starts negative: the grid sits behind the line.
    car.raceDist = car.s - trackLength;
    car.prevIndex = nearestOnTrack(pos.x, pos.y).index;
    car._startS = car.s;
    cars.push(car);
  });
  const race = {
    cars, player: cars[0], seed, rng,
    phase: PHASE_TITLE, phaseTime: 0, raceTime: 0, countdown: 3.999,
    camera: 'top', // fix v4: 'top' (default) or 'chase' — V toggles while racing.
    lap: 1, positions: [], ledger: [], featsEarned: [], snapshots: [],
    snapTimer: 0, decisiveOvertake: null, driftTotal: 0, boostPadsHit: new Set(),
    slipTime: 0, offTrackCount: 0, startTime: 0, winner: null,
    bestLapOverall: null, raceLog: [], lastLightIn: null,
    // V3 corner report: per-corner braking + exit speed of the current lap.
    cornerLog: [], cornerReport: null, _brakeMetres: 0, _cornerOffStart: 0,
    _pendingExit: null, _prevFrac: 0,
  };
  // The grid sits behind the line (frac ~0.985): seed the previous fraction
  // from the player's real position, or the first step would "cross" every
  // corner at once and log a phantom lap of corner entries.
  race._prevFrac = race.player.s / trackLength;
  updatePositions(race);
  return race;
}

export function raceDistance(race) {
  // Distance the player has actually raced since the green light.
  return race.player.raceDist || 0;
}

export function duskStageOf(race) {
  // 9 shifts spread over 3 laps: stage = progress through the whole race.
  const f = Math.max(0, Math.min(0.999, raceDistance(race) / (LAPS * trackLength)));
  return DUSK_STAGES[Math.floor(f * DUSK_STAGES.length)];
}

export function raceProgress(race) {
  return Math.min(1, raceDistance(race) / (LAPS * trackLength));
}

/** Seconds until last light (dusk stage 7, sun gone): the sun dies at 2/3
 * of the race distance. Staged shots set race.lastLightIn directly. */
export function lastLightIn(race) {
  if (race.lastLightIn !== null && race.lastLightIn !== undefined) return race.lastLightIn;
  const distToGo = (2 / 3) * LAPS * trackLength - raceDistance(race);
  if (distToGo <= 0) return 0;
  return distToGo / Math.max(30, race.player.speed);
}

export function updatePositions(race) {
  const sorted = [...race.cars].sort((a, b) => (b.raceDist || 0) - (a.raceDist || 0));
  race.positions = sorted;
  sorted.forEach((car, i) => {
    const prev = car.position;
    car.position = i + 1;
    if (car.isPlayer && prev && i + 1 < prev) {
      // Debounce: positions flicker when two cars run side by side, so only
      // count a pass that holds for 2.5 s — a real overtake, not a flicker.
      const passed = sorted[i + 1];
      if (race.raceTime - (race._lastOverT || -99) > 2.5) {
        race._lastOverT = race.raceTime;
        car.overtakes += 1;
        if (passed) passed._passedByPlayer = true;
        const ev = { t: race.raceTime, type: 'OVERTAKE', text: `P${prev} → P${i + 1} — passed ${passed ? passed.name : ''}` };
        race.ledger.push(ev);
        race.raceLog.push(ev);
        if (!race.decisiveOvertake || i + 1 === 1) {
          race.decisiveOvertake = { t: race.raceTime, from: prev, to: i + 1, lap: car.lap };
        }
      }
    }
    car.mood = moodOf(car, i + 1, gapSeconds(race.player, car), race.raceTime);
    car.intent = intentOf(car);
  });
  // Gaps to the car ahead, in seconds.
  sorted.forEach((car, i) => {
    car.gapAhead = i === 0 ? 0 : gapSeconds(sorted[i - 1], car);
  });
}

function awardFeat(race, id) {
  if (race.featsEarned.includes(id)) return;
  const feat = FEATS.find((f) => f.id === id);
  if (!feat) return;
  race.featsEarned.push(id);
  race.ledger.push({ t: race.raceTime, type: 'FEAT', text: `FEAT — ${feat.name}: ${feat.desc}` });
}

export function startCountdown(race) {
  race.phase = PHASE_COUNTDOWN;
  race.phaseTime = 0;
  race.countdown = 4.999;
}

export function startRace(race) {
  race.phase = PHASE_RACE;
  race.phaseTime = 0;
  race.raceTime = 0;
  race.startTime = 0;
  // V3: a fresh race starts a fresh corner log (the grid frac seeds the
  // previous-fraction tracker, as in createRace).
  race.cornerLog = [];
  race.cornerReport = null;
  race._brakeMetres = 0;
  race._cornerOffStart = 0;
  race._pendingExit = null;
  race._prevFrac = race.player.s / trackLength;
  for (const car of race.cars) {
    car.lapStart = 0;
    car.sectorStart = 0;
    car._sector = 1;
    car.lap = 0;
    car.lapDist = 0;
    // raceDist keeps its grid offset (negative): the grid sits behind the line.
  }
  race.ledger.push({ t: 0, type: 'START', text: 'GREEN LIGHT — 6 cars away on Lap 1' });
}

/** One fixed step of the race. input: player {throttle, brake, steer}. */
export function stepRace(race, input, dt) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.phaseTime += dt;
    race.countdown -= dt;
    if (race.countdown <= 0) startRace(race);
    return;
  }
  if (race.phase !== PHASE_RACE) return;
  race.raceTime += dt;
  race.phaseTime += dt;
  const dusk = duskStageOf(race);
  const gripMul = dusk.grip;

  // Player.
  const p = race.player;
  const pEvents = stepCar(p, input, dt, gripMul);
  handleEvents(race, p, pEvents);
  // Slipstream: tucked behind a car ahead within 70 px.
  p.slipping = false;
  for (const other of race.cars) {
    if (other === p || other.finished) continue;
    const ds = (other.raceDist || 0) - (p.raceDist || 0);
    if (ds > 0 && ds < 70) {
      p.slipping = true;
      p.speed = Math.min(p.speed * (1 + 0.02 * dt * 60 * 0.016), p.topKmh * PX_PER_KMH * 1.18);
    }
  }
  if (p.slipping) {
    race.slipTime += dt;
    if (race.slipTime > 3) awardFeat(race, 'slipstream');
  } else race.slipTime = 0;

  // V3 — corner report, recorded live from the sim (europa pattern). For
  // the player only, each step: braking metres accumulate while the brake
  // is on (1 px = 1 m); crossing a corner's apex logs the entry with the
  // metres braked since the previous corner and whether the car went wide
  // there; exit speed is measured 0.03 of a lap past the apex. Fractions
  // are wrap-aware (the line is frac 0/1).
  {
    const pFrac = p.s / trackLength;
    const prevFrac = race._prevFrac ?? pFrac;
    let cf = pFrac;
    if (cf < prevFrac) cf += 1;
    for (const c of CORNERS) {
      const aa = c.at < prevFrac ? c.at + 1 : c.at;
      if (prevFrac < aa && aa <= cf) {
        race.cornerLog.push({
          n: c.n, name: c.name, braked: Math.round(race._brakeMetres),
          exit: null, clean: race.offTrackCount === race._cornerOffStart,
        });
        race._brakeMetres = 0;
        race._cornerOffStart = race.offTrackCount;
        race._pendingExit = { entry: race.cornerLog[race.cornerLog.length - 1], at: c.at };
      }
    }
    if (race._pendingExit) {
      const pe = race._pendingExit;
      const target = pe.at + 0.03;
      const tt = target < prevFrac ? target + 1 : target;
      if (prevFrac < tt && tt <= cf) {
        pe.entry.exit = Math.round(kmhOf(p));
        race._pendingExit = null;
      }
    }
    if (input.brake > 0) race._brakeMetres += Math.max(0, p.speed) * dt;
    race._prevFrac = pFrac;
  }

  // Rivals.
  for (const car of race.cars) {
    if (car.isPlayer || car.finished) continue;
    const ai = aiInput(car, race.cars, p, race.raceTime, gripMul, race.rng);
    const evs = stepCar(car, ai, dt, gripMul);
    handleEvents(race, car, evs);
  }

  // Lap / sector timing + finish. A lap completes when the credited race
  // distance crosses another whole lap — cutting the infield earns nothing.
  for (const car of race.cars) {
    if (car.finished) continue;
    const lapNow = Math.floor((car.raceDist || 0) / trackLength);
    if (lapNow > car.lap) {
      car.lap = lapNow;
      const lapTime = race.raceTime - car.lapStart;
      car.lapStart = race.raceTime;
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      if (!race.bestLapOverall || lapTime < race.bestLapOverall.time) {
        race.bestLapOverall = { time: lapTime, driver: car.name, lap: car.lap };
      }
      race.ledger.push({ t: race.raceTime, type: 'LAP', text: `${car.name} LAP ${car.lap} — ${fmtTime(lapTime)}${car.isPlayer ? ' (YOU)' : ''}` });
      if (car.isPlayer) {
        if (car.lap === LAPS) {
          car.finished = true;
          car.finishTime = race.raceTime;
          race.winner = race.positions[0];
          // V2: the two win feats are mutually exclusive by the light at
          // the flag — a night finish earns NIGHT WINNER, never SUNSET WINNER.
          const stageNow = duskStageOf(race);
          if (car.position === 1) {
            if (stageNow.n >= 7) awardFeat(race, 'win-night');
            else awardFeat(race, 'win');
          }
          if (car.position <= 3) awardFeat(race, 'p3');
          if (race.bestLapOverall && race.bestLapOverall.driver === car.name) awardFeat(race, 'best-lap');
          if (car.mistakes === 0) awardFeat(race, 'no-mistake');
          if (car.overtakes >= 5) awardFeat(race, 'overtake-5');
          race.phase = PHASE_FINISH;
          race.phaseTime = 0;
          race.ledger.push({ t: race.raceTime, type: 'FINISH', text: `CHEQUERED FLAG — ${car.name} P${car.position} in ${fmtTime(race.raceTime)}` });
        }
        if (car.lap === 1 && car.position === 1) awardFeat(race, 'pole');
        if (car.position === 1 && car.lap === 1) awardFeat(race, 'holeshot');
        // V3: snapshot this lap's corner log as the report — the results
        // screen shows the LAST lap. Any entry still missing its exit (the
        // final corner's measure point is past the line) takes the speed
        // at the line, so the report always has all 12 corners. Entries
        // are sorted by corner number: the lap's first crossing is T1 at
        // the line, but it is logged at the START of the lap into the
        // previous lap's log, so the raw log reads T2..T12,T1 — sorting
        // puts the report back in corner order.
        for (const e of race.cornerLog) {
          if (e.exit === null || e.exit === undefined) e.exit = Math.round(kmhOf(car));
        }
        const sortedLog = [...race.cornerLog].sort((a, b) => a.n - b.n);
        race.cornerReport = {
          lap: car.lap,
          entries: sortedLog,
          clean: sortedLog.filter((e) => e.clean).length,
          bestExit: Math.max(0, ...sortedLog.map((e) => e.exit || 0)),
        };
        race.cornerLog = [];
        race._pendingExit = null;
      }
    }
    // Sector timing for the player.
    if (car.isPlayer) {
      const frac = car.s / trackLength;
      const sec = sectorAtFraction(frac);
      if (sec.n !== car._sector) {
        const st = race.raceTime - car.sectorStart;
        car.sectorTimes.push({ sector: car._sector, time: st });
        car.sectorStart = race.raceTime;
        car._sector = sec.n;
      }
    }
  }

  // Feats from live totals.
  if (race.driftTotal >= 100) awardFeat(race, 'drift-100');
  if (race.driftTotal >= 300) awardFeat(race, 'drift-300');
  if (p.overtakes >= 1) awardFeat(race, 'first-overtake');
  if (p.overtakes >= 5) awardFeat(race, 'overtake-5');
  const passedAll = race.cars.filter((c) => !c.isPlayer).every((c) => (c._passedByPlayer === true));
  if (passedAll) awardFeat(race, 'full-house');

  updatePositions(race);

  // Snapshot reel (10 Hz) for the decisive-overtake replay.
  race.snapTimer += dt;
  if (race.snapTimer >= 0.1) {
    race.snapTimer = 0;
    race.snapshots.push({
      t: race.raceTime,
      cars: race.cars.map((c) => ({ x: c.x, y: c.y, heading: c.heading, speed: c.speed, drift: c.drift })),
      dusk: duskStageOf(race).n,
    });
    if (race.snapshots.length > 1800) race.snapshots.shift();
  }
}

function handleEvents(race, car, events) {
  for (const ev of events) {
    if (ev.type === 'drift') {
      if (car.isPlayer) {
        race.driftTotal += ev.metres;
        race.ledger.push({ t: race.raceTime, type: 'DRIFT', text: `YOU drifted ${Math.round(ev.metres)} m (${ev.seconds.toFixed(1)} s)` });
      }
    } else if (ev.type === 'offtrack') {
      if (car.isPlayer) {
        race.offTrackCount += 1;
        race.ledger.push({ t: race.raceTime, type: 'OFF TRACK', text: `YOU ran wide at ${Math.round(ev.at)} m` });
      }
    } else if (ev.type === 'boost') {
      if (car.isPlayer) {
        race.boostPadsHit.add(ev.pad);
        if (race.boostPadsHit.size >= 2) awardFeat(race, 'boost-pad');
      }
    }
  }
}

export function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

export function fmtGap(g) {
  if (!g || g <= 0) return '';
  return `+${g.toFixed(2)}s`;
}

/** Put the player back on the racing line after going off into the wilds.
 * No progress is credited for the reset — only the time already lost. */
export function resetPlayerToTrack(race) {
  const p = race.player;
  const near = nearestOnTrack(p.x, p.y);
  p.x = near.sample.x;
  p.y = near.sample.y;
  p.heading = near.sample.heading;
  p.speed = 0;
  p.drift = false;
  p.prevIndex = near.index;
  p.s = near.sample.s;
  race.ledger.push({ t: race.raceTime, type: 'RESET', text: 'YOU reset to the track — no progress credited' });
}

export function nextCorner(race) {
  const frac = race.player.s / trackLength;
  return cornerAtFraction(frac);
}

/** Results receipt: itemised, every number from the ledger. The sector
 * times are the BEST LAP's sectors (they add up to the best lap), labelled
 * with that lap's number. */
export function resultsReceipt(race) {
  const p = race.player;
  const rows = race.positions.map((car, i) => ({
    pos: i + 1, name: car.name, isPlayer: car.isPlayer,
    bestLap: car.bestLap === null ? '—' : fmtTime(car.bestLap),
    laps: car.lapTimes.length,
    gap: i === 0 ? '—' : fmtGap(car.gapAhead),
    tyre: Math.round(car.tyre), fuel: Math.round(car.fuel),
    overtakes: car.overtakes, mistakes: car.mistakes,
  }));
  return {
    title: 'SUNSET COAST GP — RESULTS RECEIPT',
    finishTime: fmtTime(p.finishTime || race.raceTime),
    position: p.position,
    laps: p.lapTimes.map((t, i) => ({ lap: i + 1, time: fmtTime(t) })),
    sectors: p.sectorTimes.slice(-4).map((s) => ({ sector: s.sector, time: fmtTime(s.time) })),
    // The sectors shown are YOUR best lap's sectors (they add up to your
    // best lap): the lap number is the player's own, not the overall best.
    bestLapLap: p.lapTimes.length ? p.lapTimes.indexOf(Math.min(...p.lapTimes)) + 1 : null,
    bestLap: race.bestLapOverall ? `${race.bestLapOverall.driver} ${fmtTime(race.bestLapOverall.time)} (LAP ${race.bestLapOverall.lap})` : '—',
    overtakes: p.overtakes,
    driftMetres: Math.round(race.driftTotal),
    offTrack: race.offTrackCount,
    feats: race.featsEarned.map((id) => FEATS.find((f) => f.id === id).name),
    featsCount: race.featsEarned.length,
    // V3: the last lap's corner report (braked metres + exit speed + CLEAN
    // per corner), recorded live in stepRace. Null before the first lap.
    cornerReport: race.cornerReport || null,
    rows,
    ledger: race.ledger.slice(-14),
    decisive: race.decisiveOvertake,
  };
}
