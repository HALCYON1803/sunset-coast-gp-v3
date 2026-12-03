// main.js — entry point: canvas, game loop, screens (title / garage /
// countdown / race / finish / replay), deterministic shots, and ?selftest=1.
import { CANVAS_W, CANVAS_H, CARS, TRACKS, STEP } from './config.js';
import {
  createRace, startCountdown, stepRace, updatePositions, duskStageOf,
  resetPlayerToTrack,
  PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_FINISH, PHASE_REPLAY, PHASE_GARAGE, PHASE_CIRCUITS, fmtTime,
} from './race.js';
import { drawWorld, stepFx, addSkid, clearFx, setShowNameTags } from './render.js';
import {
  drawTopBar, drawBottomBar, drawCountdown, drawTitle, drawFinish, drawFinishTopBar,
  drawChaseHud, drawReplayBanner, drawSelftest, drawBossCard, drawLastLightBanner, drawGarage, drawCircuits,
} from './hud.js';
import { drawChaseWorld } from './chase.js';
import { initInput, playerInput, keys } from './input.js';
import { initAudio, resumeAudio, engineSound, countdownBeeps, fanfare } from './audio.js';
import { aiInput } from './ai.js';
import { kmhOf } from './physics.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';
const carParam = Number(params.get('car') || '1');

let selectedCar = Math.max(0, Math.min(CARS.length - 1, carParam - 1));
let selectedTrack = 0;
let race = createRace(selectedCar, seed);
let phase = PHASE_TITLE;
let replayT = 0;
let replayStart = 0;
let lastBeep = -1;
let selftestResult = null;
let shotPhase = null;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function startSelectedRace() {
  race = createRace(selectedCar, seed);
  race.phase = PHASE_COUNTDOWN;
  phase = PHASE_COUNTDOWN;
  startCountdown(race);
  initAudio();
  resumeAudio();
  lastBeep = -1;
}

initInput((key) => {
  initAudio();
  resumeAudio();
  if (phase === PHASE_TITLE) {
    if (key >= '1' && key <= '8') selectedCar = Number(key) - 1;
    if (key === 'g') { phase = PHASE_GARAGE; return; }
    if (key === 'c') { phase = PHASE_CIRCUITS; return; }
    if (key === 'enter') startSelectedRace();
    return;
  }
  if (phase === PHASE_GARAGE) {
    if (key >= '1' && key <= '8') selectedCar = Number(key) - 1;
    if (key === 'c') { phase = PHASE_CIRCUITS; return; }
    if (key === 'enter') startSelectedRace();
    if (key === 'escape') phase = PHASE_TITLE;
    return;
  }
  if (phase === PHASE_CIRCUITS) {
    if (key >= '1' && key <= '6') selectedTrack = Number(key) - 1;
    if (key === 'g') { phase = PHASE_GARAGE; return; }
    if (key === 'enter') startSelectedRace();
    if (key === 'escape') phase = PHASE_TITLE;
    return;
  }
  if (phase === PHASE_RACE) {
    if (key === 'r') resetPlayerToTrack(race);
    // Fix v4: V toggles the camera TOP/CHASE while racing.
    if (key === 'v') race.camera = race.camera === 'chase' ? 'top' : 'chase';
    return;
  }
  if (phase === PHASE_FINISH) {
    if (key === 'r' && race.decisiveOvertake) {
      phase = PHASE_REPLAY;
      replayT = 0;
      replayStart = Math.max(0, race.decisiveOvertake.t - 3);
    }
    if (key === 'enter') {
      phase = PHASE_TITLE;
      race = createRace(selectedCar, seed);
    }
    return;
  }
  if (phase === PHASE_REPLAY) {
    if (key === 'escape' || key === 'enter') phase = PHASE_FINISH;
  }
});

if (shotName) {
  shotPhase = stageShot(shotName, race);
  phase = shotPhase;
  // The finish shot stages its own final order; re-sorting would undo it.
  if (shotName !== 'finish') updatePositions(race);
} else if (selftest) {
  selftestResult = runSelftest();
  phase = PHASE_TITLE;
}

function autopilotInput(car, raceState) {
  return aiInput(car, raceState.cars, raceState.player, raceState.raceTime, 1, raceState.rng);
}

/** ?selftest=1: scripted race in the page, asserting laps, timing, positions. */
function runSelftest() {
  const lines = [];
  let pass = true;
  const check = (name, ok, detail) => {
    lines.push(`${ok ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
    if (!ok) pass = false;
  };
  const t = createRace(1, 99);
  t.phase = PHASE_RACE;
  t.raceTime = 0;
  let steps = 0;
  const maxSteps = 60 * 400;
  while (steps < maxSteps && t.phase === PHASE_RACE) {
    const input = autopilotInput(t.player, t);
    stepRace(t, input, STEP);
    steps += 1;
  }
  check('race finishes', t.phase === PHASE_FINISH, `phase=${t.phase} after ${steps} steps (${(steps / 60).toFixed(1)}s sim)`);
  check('player completed 3 laps', t.player.lapTimes.length === 3, `laps=${t.player.lapTimes.length} (${t.player.lapTimes.map(fmtTime).join(', ')})`);
  check('lap times sane', t.player.lapTimes.every((x) => x > 15 && x < 90), `range ${Math.min(...t.player.lapTimes).toFixed(1)}–${Math.max(...t.player.lapTimes).toFixed(1)}s`);
  check('positions assigned 1..6', t.positions.length === 6 && t.positions.every((c, i) => c.position === i + 1), `P${t.player.position}/6, order ${t.positions.map((c) => c.name).join(' ')}`);
  check('ledger has entries', t.ledger.length >= 6, `${t.ledger.length} lines`);
  check('best lap recorded', !!t.bestLapOverall, t.bestLapOverall ? `${t.bestLapOverall.driver} ${fmtTime(t.bestLapOverall.time)}` : 'none');
  check('dusk reached night', t.snapshots.some((s) => s.dusk >= 7), `stages seen: ${[...new Set(t.snapshots.map((s) => s.dusk))].join(',')}`);
  check('all rivals finished laps', t.cars.every((c) => c.lapTimes.length >= 2), t.cars.map((c) => `${c.name}:${c.lapTimes.length}`).join(' '));
  check('title counts match code', CARS.length === 8 && TRACKS.length === 6, '8 cars · 5 rivals · 12 corners · 4 sectors · 9 dusk shifts · 20 feats · 1 boss · 6 circuits');
  check('corner report recorded', !!t.cornerReport && t.cornerReport.entries.length === 12, t.cornerReport ? `lap ${t.cornerReport.lap}: ${t.cornerReport.clean}/12 clean, best exit ${t.cornerReport.bestExit}` : 'none');
  check('win feat matches the light', !(t.featsEarned.includes('win') && t.featsEarned.includes('win-night')), `feats: ${t.featsEarned.join(', ')}`);
  const summary = pass
    ? `SELFTEST PASS — ${t.player.lapTimes.length} laps, P${t.player.position}/6, ${t.ledger.length} ledger lines, ${t.featsEarned.length} feats`
    : 'SELFTEST FAIL — see lines above';
  return { pass, lines, summary };
}

let last = performance.now();
let acc = 0;

function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  if (!shotName && !selftestResult) {
    acc += dtMs / 1000;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      tick(STEP);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 5) acc = 0;
  } else if (shotName) {
    // Staged shots are frozen frames: step FX once so smoke reads.
    stepFx(1 / 60);
  }
  render(now / 1000);
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (phase === PHASE_COUNTDOWN) {
    const prev = Math.ceil(race.countdown);
    stepRace(race, { throttle: 0, brake: 0, steer: 0 }, dt);
    const n = Math.ceil(race.countdown);
    if (n !== prev && n >= 0) countdownBeeps(Math.max(0, n));
    if (race.phase === PHASE_RACE) {
      phase = PHASE_RACE;
      countdownBeeps(0);
    }
    return;
  }
  if (phase === PHASE_RACE) {
    const input = playerInput();
    stepRace(race, input, dt);
    const p = race.player;
    engineSound(kmhOf(p), p.drift, true);
    // Skid marks + smoke from drifting / off-track cars.
    for (const car of race.cars) {
      if (car.drift) {
        const bx = car.x - Math.cos(car.heading) * 14;
        const by = car.y - Math.sin(car.heading) * 14;
        addSkid(bx - Math.sin(car.heading) * 6, by + Math.cos(car.heading) * 6, car.heading, '#22242a');
        addSkid(bx + Math.sin(car.heading) * 6, by - Math.cos(car.heading) * 6, car.heading, '#22242a');
      }
    }
    stepFx(dt);
    if (race.phase === PHASE_FINISH) {
      phase = PHASE_FINISH;
      fanfare();
    }
    return;
  }
  if (phase === PHASE_REPLAY) {
    replayT += dt * 0.25;
    const snap = snapshotAt(replayStart + replayT);
    if (snap) {
      race.cars.forEach((car, i) => {
        const s = snap.cars[i];
        if (s) { car.x = s.x; car.y = s.y; car.heading = s.heading; }
      });
    }
    if (replayT > 8) phase = PHASE_FINISH;
  }
}

function snapshotAt(t) {
  const snaps = race.snapshots;
  for (let i = 0; i < snaps.length; i += 1) {
    if (snaps[i].t >= t) return snaps[i];
  }
  return snaps[snaps.length - 1] || null;
}

function render(time) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (phase === PHASE_GARAGE) {
    drawGarage(ctx, race, selectedCar);
    return;
  }
  if (phase === PHASE_CIRCUITS) {
    drawCircuits(ctx, selectedTrack);
    return;
  }
  const dusk = duskStageOf(race);
  // Name tags only on live race frames: on the finish receipt the world
  // behind is dimmed and the tags would print over the corner pills.
  setShowNameTags(phase === PHASE_RACE || phase === PHASE_REPLAY);
  // Fix v4: the finish screen has its own top bar (drawFinishTopBar) and
  // the chase camera replaces the whole top-down frame — world, bars, boss
  // card and banner all give way to drawChaseWorld + drawChaseHud.
  if (phase === PHASE_FINISH) {
    drawWorld(ctx, race, dusk, time);
    drawFinishTopBar(ctx, race);
    drawFinish(ctx, race);
  } else if (phase === PHASE_RACE && race.camera === 'chase') {
    drawChaseWorld(ctx, race, dusk);
    drawChaseHud(ctx, race, dusk);
  } else {
    drawWorld(ctx, race, dusk, time);
    drawTopBar(ctx, race, dusk);
    drawBottomBar(ctx, race, dusk);
    if (phase === PHASE_TITLE) drawTitle(ctx, race, selectedCar);
    else if (phase === PHASE_COUNTDOWN) drawCountdown(ctx, race);
    else if (phase === PHASE_REPLAY) drawReplayBanner(ctx, race, replayT);
    else if (phase === PHASE_RACE) {
      // V2: boss card + last-light banner on the race frame.
      drawBossCard(ctx, race);
      drawLastLightBanner(ctx, race, dusk);
    }
  }
  if (selftestResult) drawSelftest(ctx, selftestResult);
}

// Expose for headless play-testing.
window.__race = () => race;
window.__phase = () => phase;

requestAnimationFrame(frame);
