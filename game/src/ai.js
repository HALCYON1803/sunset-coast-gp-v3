// ai.js — the five readable rivals. Each follows the racing line with its own
// skill, aggression and late-braking habit, telegraphs its mood on the tower,
// and makes visible mistakes. Rubber-banding keeps the field close all race.
// VEX, the boss, has a real aura: within 1 s behind the player he gains 5%
// grip — the rule printed on his card is the rule in the code.
import { trackLength } from './track.js';
import { sampleAt } from './track.js';
import { CORNERS, MOODS, BOSS } from './config.js';
import { kmhOf } from './physics.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Target speed at a point ahead, from the corner par speeds. */
export function targetSpeedAt(frac, skill) {
  let target = 208;
  for (const c of CORNERS) {
    let d = c.at - frac;
    if (d < 0) d += 1;
    // Corners within the next 12% of the lap cap the speed.
    if (d < 0.12) {
      const approach = 1 - d / 0.12;
      const cap = c.par + (208 - c.par) * (1 - approach) * 0.9;
      target = Math.min(target, cap);
    }
  }
  return target * (0.92 + skill * 0.1);
}

/**
 * One rival's input for this frame. state: {raceTime, player, cars, duskGrip}.
 * Returns {throttle, brake, steer} plus a readable intent string.
 */
export function aiInput(car, rivals, player, raceTime, duskGrip, rng) {
  const frac = car.s / trackLength;
  // Look ahead: aim at a point ~55 px ahead on the line, offset by style.
  const ahead = sampleAt(car.s + 55);
  const latOffset = car.id === 'vex' ? -8 : car.id === 'mara' ? 6 : car.id === 'kai' ? -4 : 0;
  const tx = ahead.x + -Math.sin(ahead.heading) * latOffset;
  const ty = ahead.y + Math.cos(ahead.heading) * latOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(angleDiff(want, car.heading) * 1.6, -1, 1);

  // Speed: corner par ahead, late-brakers brake later (higher target longer).
  const lookFrac = ((car.s + 150 * car.lateBrake) % trackLength) / trackLength;
  let target = targetSpeedAt(lookFrac, car.skill);
  // Rubber-band: rivals behind the player get a small lift, ahead get a trim.
  const playerAhead = (player.raceDist || 0) - (car.raceDist || 0);
  if (playerAhead > 0 && playerAhead < 600) target *= 1.03;
  if (playerAhead < 0 && playerAhead > -600) target *= 0.985;
  // Boss aura (BOSS.aura, printed on the card): VEX within 1 s behind the
  // player gains 5% grip — he hunts you down the straight.
  if (car.id === BOSS.rivalId && playerAhead > 0) {
    const gapS = playerAhead / Math.max(60, car.speed);
    if (gapS < 1) { target *= 1.05; car._auraOn = true; }
    else car._auraOn = false;
  }
  // Dusk costs everyone grip: target falls a touch as light goes.
  target *= 0.96 + duskGrip * 0.04;

  const kmh = kmhOf(car);
  let throttle = 0;
  let brake = 0;
  if (kmh < target - 4) throttle = 1;
  else if (kmh > target + 6) brake = clamp((kmh - target) / 40, 0.2, 1);
  else throttle = 0.35;

  // Mistakes: a rival occasionally misses a braking point and runs wide.
  if (rng() < car.mistake * 0.016) {
    car._mistakeUntil = raceTime + 1.1;
    car.mistakes += 1;
  }
  if (car._mistakeUntil && raceTime < car._mistakeUntil) {
    brake = 0;
    throttle = 0.4;
  }

  // Draft: tucked behind a car ahead, a rival gains a little.
  car.slipping = false;
  for (const other of rivals) {
    if (other === car || other.finished) continue;
    const ds = (other.raceDist || 0) - (car.raceDist || 0);
    if (ds > 0 && ds < 70) { car.slipping = true; target *= 1.02; }
  }
  return { throttle, brake, steer };
}

/** Readable mood from race situation: shown on the tower and in the ledger. */
export function moodOf(car, position, gapToPlayer, raceTime) {
  if (car.finished) return 'DONE';
  if (raceTime < 2) return MOODS[0]; // the lights have not gone out yet: calm
  if (position <= 2 && gapToPlayer < 1.5) return MOODS[3]; // DESPERATE
  if (position <= 3) return MOODS[2]; // HUNTING
  if (gapToPlayer < 4) return MOODS[1]; // PRESSING
  return MOODS[0]; // CALM
}

/** One-line readable intent for the tower tooltip / ledger. */
export function intentOf(car) {
  const def = car.def;
  if (car._mistakeUntil) return 'RAN WIDE — LOST TIME';
  if (car._auraOn) return 'BOSS AURA +5% GRIP';
  if (car.slipping) return 'IN THE SLIPSTREAM';
  if (car.offTrack) return 'OFF TRACK — SLOW';
  if (car.boosting) return 'ON THE BOOST PAD';
  if (car.drift) return 'DRIFTING';
  return def.style;
}
