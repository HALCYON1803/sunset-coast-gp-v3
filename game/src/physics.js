// physics.js — car movement: throttle, braking, steering, drift, off-track
// slowdown, boost pads, slipstream. One step per car per frame.
import { PX_PER_KMH, ROAD_HALF } from './config.js';
import { nearestOnTrack, sampleAt, boostPadAt, trackLength, trackSamples, indexAt } from './track.js';

export function makeCar(def, x, y, heading) {
  return {
    id: def.id, name: def.name, color: def.color, dark: def.dark, def,
    x, y, heading, speed: 0, // speed in px/s, forward along heading
    steer: 0, drift: false, driftTime: 0, driftDist: 0, offTrack: false,
    offTrackTime: 0, braking: false, boosting: false, slipping: false,
    s: 0, lap: 0, lapDist: 0, raceDist: 0, prevIndex: 0, finished: false, finishTime: 0,
    topKmh: def.topKmh, accel: def.accel, grip: def.grip, handling: def.handling,
    skill: def.skill ?? 0.95, lateBrake: def.lateBrake ?? 1, mistake: def.mistake ?? 0.012,
    tyre: 100, fuel: 100, sectorStart: 0, lapStart: 0, bestLap: null,
    lapTimes: [], sectorTimes: [], overtakes: 0, mistakes: 0,
  };
}

export function kmhOf(car) {
  return Math.round((car.speed / PX_PER_KMH) * 10) / 10;
}

/**
 * Advance one car. input: {throttle 0..1, brake 0..1, steer -1..1}.
 * gripMul: dusk grip factor. dt seconds. Returns events for the ledger.
 */
export function stepCar(car, input, dt, gripMul) {
  const events = [];
  const topSpeed = car.topKmh * PX_PER_KMH;
  const onRoad = !car.offTrack;
  const grip = car.grip * gripMul * (onRoad ? 1 : 0.55);

  // Throttle / brake.
  const accelRate = 115 * car.accel * (car.boosting ? 1.6 : 1);
  if (input.throttle > 0) car.speed += accelRate * input.throttle * dt * (1 - Math.max(0, car.speed) / (topSpeed * 1.12));
  if (input.brake > 0) {
    car.speed -= 230 * input.brake * dt;
    car.braking = true;
  } else car.braking = false;
  // Rolling drag + off-track drag.
  car.speed -= car.speed * (onRoad ? 0.12 : 0.85) * dt;
  if (car.speed < 0) car.speed = 0;
  if (car.speed > topSpeed * 1.18) car.speed = topSpeed * 1.18;

  // Steering: sharper at low speed, drift when hard steering at speed.
  const steerAuthority = 2.2 * car.handling * grip * Math.min(1, 0.35 + (car.speed / topSpeed) * 0.9);
  const targetSteer = input.steer;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 9);
  const wasDrift = car.drift;
  car.drift = Math.abs(car.steer) > 0.72 && car.speed > topSpeed * 0.55 && onRoad;
  if (car.drift) {
    car.driftTime += dt;
    car.driftDist += car.speed * dt;
    // Drift scrubs a little speed but holds the line.
    car.speed -= car.speed * 0.05 * dt;
    car.tyre = Math.max(0, car.tyre - dt * 1.1);
  } else if (!wasDrift && car.driftTime > 0.4) {
    events.push({ type: 'drift', seconds: car.driftTime, metres: car.driftDist });
    car.driftTime = 0;
    car.driftDist = 0;
  }
  if (!car.drift) { car.driftTime = 0; car.driftDist = 0; }

  car.heading += car.steer * steerAuthority * (car.speed / Math.max(60, topSpeed)) * dt * (car.speed > 2 ? 1 : 0);
  // Drift slides the car sideways a touch: heading leads velocity.
  const slide = car.drift ? car.steer * 0.35 : 0;
  const moveAngle = car.heading + slide;
  car.x += Math.cos(moveAngle) * car.speed * dt;
  car.y += Math.sin(moveAngle) * car.speed * dt;

  // Track position, off-track check, boost pads.
  // PROGRESS IS CREDITED DISTANCE, NOT NEAREST SAMPLE: a car that cuts
  // across the infield gets no credit for the arc it skipped. The nearest
  // sample only counts when the car is near the road and the jump is small;
  // otherwise only forward motion along the current tangent is credited.
  const near = nearestOnTrack(car.x, car.y);
  car.offTrack = near.dist > ROAD_HALF + 4;
  if (car.offTrack) {
    car.offTrackTime += dt;
    if (car.offTrackTime > 0.5 && !car._offLogged) {
      car._offLogged = true;
      car.mistakes += 1;
      events.push({ type: 'offtrack', at: near.sample.s });
    }
  } else {
    car.offTrackTime = 0;
    car._offLogged = false;
  }
  let delta = near.index - car.prevIndex;
  if (delta > 360) delta -= 720;
  if (delta < -360) delta += 720;
  if (near.dist <= ROAD_HALF + 40 && Math.abs(delta) <= 40) {
    // Normal running: credit the EXACT arc distance between samples
    // (samples are not uniformly spaced along the spline).
    const prevS = trackSamples[car.prevIndex].s;
    let adv = near.sample.s - prevS;
    if (adv < 0) adv += trackLength;
    if (adv > trackLength / 2) adv = 0; // wrapped the wrong way: no credit
    car.prevIndex = near.index;
    car.s = near.sample.s;
    car.raceDist = (car.raceDist || 0) + Math.max(0, adv);
  } else if (near.dist <= ROAD_HALF + 4) {
    // Rejoined the road far from where it left it: re-sync the DISPLAY
    // position, but credit only this frame's forward motion — no jump.
    const tangent = trackSamples[car.prevIndex].heading;
    const adv = Math.max(0, Math.cos(moveAngle - tangent) * car.speed * dt);
    car.raceDist = (car.raceDist || 0) + adv;
    car.prevIndex = near.index;
    car.s = near.sample.s;
  } else {
    const tangent = trackSamples[car.prevIndex].heading;
    const adv = Math.max(0, Math.cos(moveAngle - tangent) * car.speed * dt);
    car.raceDist = (car.raceDist || 0) + adv;
    car.s = (car.s + adv) % trackLength;
    car.prevIndex = indexAt(car.s);
  }
  car.lapDist = ((car.raceDist % trackLength) + trackLength) % trackLength;
  const frac = car.s / trackLength;
  const pad = boostPadAt(frac);
  if (pad && !car.boosting) events.push({ type: 'boost', pad: pad.name });
  car.boosting = !!pad;
  if (car.boosting) car.speed = Math.min(car.speed + 60 * dt, topSpeed * 1.18);
  // Fuel burns slowly; tyre wears with drift and off-track.
  car.fuel = Math.max(0, car.fuel - dt * 0.55);
  if (car.offTrack) car.tyre = Math.max(0, car.tyre - dt * 2.2);
  return events;
}

/** Signed gap in seconds between two cars, from credited race distance. */
export function gapSeconds(ahead, behind) {
  const ds = (ahead.raceDist || 0) - (behind.raceDist || 0);
  const v = Math.max(60, behind.speed);
  return Math.max(0, ds / v);
}

/** Display gear from speed — the chase HUD reads it, the sim has no gears. */
export function gearForKmh(kmh) {
  if (kmh < 45) return 1;
  if (kmh < 85) return 2;
  if (kmh < 125) return 3;
  if (kmh < 165) return 4;
  return 5;
}
