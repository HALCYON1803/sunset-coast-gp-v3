// track.js — Sunset Coast Circuit: centreline spline, arc-length table,
// nearest-point lookup, corner/sector/boost lookups. Everything about the
// track shape lives here and nowhere else.
import { TRACK_POINTS, ROAD_HALF, CORNERS, SECTORS, BOOST_PADS } from './config.js';

const SAMPLES = 720;

function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense centreline samples + cumulative arc length.
export const trackSamples = [];
export const trackLength = (() => {
  const pts = TRACK_POINTS;
  const n = pts.length;
  let total = 0;
  for (let i = 0; i < SAMPLES; i += 1) {
    const u = (i / SAMPLES) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p = splinePoint(pts[(seg - 1 + n) % n], pts[seg], pts[(seg + 1) % n], pts[(seg + 2) % n], t);
    trackSamples.push({ x: p[0], y: p[1], s: 0, heading: 0 });
  }
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = trackSamples[i];
    const b = trackSamples[(i + 1) % SAMPLES];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
    a.s = total;
    total += d;
  }
  return total;
})();

export const SAMPLE_DS = trackLength / SAMPLES;

// Samples are uniform in spline parameter, NOT in arc length (spacing runs
// 1.8–9.3 px), so arc lookup must binary-search the cumulative arc table.
export function indexAt(dist) {
  const d = ((dist % trackLength) + trackLength) % trackLength;
  let lo = 0;
  let hi = SAMPLES - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (trackSamples[mid].s <= d) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function sampleAt(dist) {
  return trackSamples[indexAt(dist)];
}

export function pointAtFraction(frac) {
  return sampleAt(frac * trackLength);
}

/** Nearest centreline sample to (x, y): index, distance, and signed lateral offset. */
export function nearestOnTrack(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < SAMPLES; i += 1) {
    const s = trackSamples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = trackSamples[best];
  // Signed lateral offset: positive = left of travel direction.
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  const lat = (x - s.x) * nx + (y - s.y) * ny;
  return { index: best, dist: Math.sqrt(bestD), lateral: lat, sample: s };
}

/** The corner you are in now and the next one after it. */
export function cornerAtFraction(frac) {
  let current = CORNERS[0];
  let next = CORNERS[1];
  for (let i = 0; i < CORNERS.length; i += 1) {
    const c = CORNERS[i];
    const nx = CORNERS[(i + 1) % CORNERS.length];
    const a = c.at;
    const b = nx.at <= a ? nx.at + 1 : nx.at;
    const f = frac < a ? frac + 1 : frac;
    if (f >= a && f < b) { current = c; next = nx; break; }
  }
  return { current, next };
}

export function sectorAtFraction(frac) {
  for (const s of SECTORS) {
    if (frac >= s.from && frac < s.to) return s;
  }
  return SECTORS[0];
}

export function boostPadAt(frac) {
  for (const pad of BOOST_PADS) {
    const end = pad.at + pad.len;
    if (frac >= pad.at && frac <= end) return pad;
  }
  return null;
}

/** Braking zone for a corner: the 110 px of track before its apex. */
export function brakingZoneFor(corner) {
  const apex = corner.at * trackLength;
  return { from: apex - 110, to: apex - 8, corner };
}

export function roadHalf() {
  return ROAD_HALF;
}

/** Grid slot positions: 3 rows of 2, just behind the start line. */
export function gridPosition(slot) {
  const start = trackSamples[0];
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 26 + row * 44;
  const x = start.x - Math.cos(start.heading) * back + -Math.sin(start.heading) * side * 20;
  const y = start.y - Math.sin(start.heading) * back + Math.cos(start.heading) * side * 20;
  return { x, y, heading: start.heading };
}
