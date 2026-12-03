// chase.js — pseudo-3D chase camera: the view from behind the player's car,
// looking down the road. Fix v4: the cover shot must read like racing, not
// like watching a race from above — europa's Saltcoast shot 0 is the model
// (chase cam, position tower, corner callout, brake board, speedometer).
//
// The projection is real: the road is the same spline the top-down view
// draws (track.js), sampled ahead of the player and projected through a
// pinhole camera (focal length 1000 px). Car positions, gaps, speeds and the
// corner callout are the race's own numbers. Three presentation choices are
// NOT sim data and are labelled as such here and in the README:
//   - HILLS: the sim is FLAT. The chase view adds a camera-only elevation
//     profile (a rise over the CLIFF HAIRPIN, a dip at DUNE DIP) so the road
//     reads as a coast road instead of a flat ribbon. It moves no car.
//   - ROAD WIDTH: the chase road is drawn 32 m wide; the top-down scale
//     is 1 px = 1 m with a 68 px road. Wide enough that rivals at ±14 m
//     lateral sit ON the road instead of on the grass. The spline, the
//     corners and every distance along it are the same.
//   - RIVAL SIZE: rivals are drawn at their true arc positions, but with a
//     size floor of 90 px (fix v9: was 70 — even at 70 the lowgt rear was a
//     65x9 slab, so the floor alone could not make VEX read as a car) and a
//     mild distance compression so a car 200 m ahead still reads as a car
//     instead of a pixel — the same readability choice the top-down view
//     makes with carScale 1.22.
//   - KERBS / WET ROAD / RIDGES (fix v8): the chase road is edged in
//     red-white kerb blocks with dashed lane lines at ±8 m and a faint
//     warm sheen plus puddles (a wet dusk road, like the new sample);
//     the horizon has three layered mountain ridges, dusk clouds, haze
//     and a distant tree line. Camera-only scenery — the sim is flat,
//     the spline and every number are the same.
//   - RIVAL SCREEN CLAMP (fix v8): a rival's screen x is clamped onto
//     the road ribbon at its distance, so a rival at the road edge can
//     never read as parked on the grass; trees whose canopy would overlap
//     a car are skipped. Presentation only — no position moves.
import { CANVAS_W, CANVAS_H } from './config.js';
import { trackLength, sampleAt } from './track.js';
import { drawCarRear } from './carshape.js';

const FOCAL = 1000; // pinhole focal length, px — wide enough that VEX, ~200 m up a bending road, stays in frame
const HORIZON_Y = 330; // sky/ground split
const CAM_H = 3.2; // camera height above the ground at the player, m
const ROAD_HALF = 16; // chase road half-width, m (see header note)
const VIEW_AHEAD = 260; // how far ahead the road is drawn, m
const STEP = 4; // spline sample step, m

// Camera-only elevation profile (the sim is flat — see header). A rise over
// the CLIFF HAIRPIN (frac 0.40), a dip at DUNE DIP (frac 0.82).
function elevAt(frac) {
  const g = (c, w) => {
    const d = (frac - c) / w;
    return Math.exp(-d * d);
  };
  return 7 * g(0.40, 0.05) - 4 * g(0.82, 0.04);
}

function hash(i) {
  return ((i * 2654435761) % 1000) / 1000;
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function post(ctx, q, latOff) {
  const x = q.x + latOff * q.scale;
  const h = 1.2 * q.scale;
  const w = Math.max(1.5, 0.5 * q.scale);
  ctx.fillStyle = '#ff3b30';
  ctx.fillRect(x - w / 2, q.y - h, w, h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - w / 2, q.y - h / 2, w, h / 2);
}

function tree(ctx, q, latOff, mul = 1) {
  const x = q.x + latOff * q.scale;
  // Height capped: a near verge tree at this focal length is hundreds of
  // pixels tall and reads as a green cloud, not a tree. mul varies the
  // size (fix v8: 0.7–1.4) so the verge is not one repeated tree.
  const h = Math.min(9 * q.scale * mul, 120 * mul);
  if (h < 4) return;
  ctx.strokeStyle = '#5d4a2f';
  ctx.lineWidth = Math.max(1, Math.min(3, 0.25 * q.scale));
  line(ctx, x, q.y, x, q.y - h * 0.7);
  ctx.fillStyle = '#3f7a34';
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath();
    ctx.ellipse(x + (k - 1) * h * 0.18, q.y - h * (0.72 + k * 0.08), h * 0.22, h * 0.09, (k - 1) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Drift smoke, drawn BEFORE the car it belongs to, low and wide of the
// bumper: the car covers the puffs' inner halves, so the smoke trails
// behind it instead of sitting on the body and covering the plate.
function smoke(ctx, sx, sy, w) {
  ctx.fillStyle = 'rgba(230, 230, 230, 0.22)';
  for (const [ox, oy, r] of [[-0.32, 2, 0.07], [0.32, 2, 0.07], [0, 10, 0.05]]) {
    ctx.beginPath();
    ctx.arc(sx + ox * w, sy + oy, r * w, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawChaseWorld(ctx, race, dusk) {
  const p = race.player;
  // Fix v6: the chase camera follows the CAR, not the race line. The
  // camera sits on the road centreline 6 m behind the player and looks
  // at the spline 30 m ahead — so the player car reads as driving IN the
  // middle of the road (europa's sample), not on its left edge. The old
  // camera sat 6 m behind the player along his heading, and the staged
  // player runs 14 m off the centreline, so the road centre projected
  // far right of the car. Pure camera framing: no car, gap, speed or
  // distance moves — measured with the probe (road centre at the car's
  // ground line at 48% across the road, was 27%; VEX still in frame).
  const behind = sampleAt((p.s - 6 + trackLength) % trackLength);
  const camX = behind.x;
  const camY = behind.y;
  const ahead30 = sampleAt((p.s + 30) % trackLength);
  const heading = Math.atan2(ahead30.y - camY, ahead30.x - camX);
  const elev0 = elevAt(p.s / trackLength);

  // Sky: dusk gradient + low sun.
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, dusk.sky);
  sky.addColorStop(0.7, '#e0785a');
  sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, HORIZON_Y);
  const sunX = CANVAS_W * 0.68;
  const sunY = HORIZON_Y - 52;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 110);
  glow.addColorStop(0, 'rgba(255, 243, 196, 0.9)');
  glow.addColorStop(0.25, 'rgba(255, 220, 130, 0.45)');
  glow.addColorStop(1, 'rgba(255, 220, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 110, sunY - 110, 220, 220);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3c4';
  ctx.fill();

  // Ground.
  const ground = ctx.createLinearGradient(0, HORIZON_Y, 0, CANVAS_H);
  ground.addColorStop(0, '#8fae5f');
  ground.addColorStop(1, '#5f7d3a');
  ctx.fillStyle = ground;
  ctx.fillRect(0, HORIZON_Y, CANVAS_W, CANVAS_H - HORIZON_Y);

  // Fix v8: layered mountain ridges instead of two flat hill ellipses —
  // the new sample's frame is full of layered mountains. Three ridges,
  // far (pale/hazy) to near (dark), jagged peaks from a deterministic
  // hash so the silhouette is stable across renders. Peaks stay below
  // the sun disc (sun centre 870, 278, r 26 — its bottom is y 304), so
  // the ridge in the sun's x-range is capped low.
  const ridge = (seed, amp, fill, stepX) => {
    ctx.beginPath();
    ctx.moveTo(0, HORIZON_Y + 4);
    for (let x = 0; x <= CANVAS_W; x += stepX) {
      const inSun = x > 780 && x < 960;
      const cap = inSun ? 18 : amp;
      const peak = HORIZON_Y + 4 - (6 + hash(Math.round(x / stepX) + seed) * (cap - 6));
      ctx.lineTo(x, peak);
    }
    ctx.lineTo(CANVAS_W, HORIZON_Y + 4);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ridge(11, 24, '#93b06d', 150);
  ridge(29, 36, '#6d8a4a', 170);
  ridge(47, 46, '#4a6b2f', 190);
  // Dusk clouds + haze — soft, high in the sky, clear of the HUD.
  ctx.fillStyle = 'rgba(255,220,190,0.15)';
  for (const [cx, cy, rx, ry] of [[220, 90, 150, 14], [520, 60, 180, 12], [1020, 110, 160, 14], [1150, 60, 120, 10]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const haze = ctx.createLinearGradient(0, HORIZON_Y - 46, 0, HORIZON_Y + 4);
  haze.addColorStop(0, 'rgba(255,217,160,0)');
  haze.addColorStop(1, 'rgba(255,217,160,0.13)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, HORIZON_Y - 46, CANVAS_W, 50);
  // Distant tree line on the horizon — small dark pines between the
  // ridges and the road, so the background is not just hills. Capped
  // short so none touches the sun disc.
  for (let k = 0; k < 26; k += 1) {
    const tx = 20 + hash(k * 3 + 1) * (CANVAS_W - 40);
    const th = 10 + hash(k * 3 + 2) * 14;
    ctx.fillStyle = k % 2 ? '#3a5c28' : '#46682e';
    ctx.beginPath();
    ctx.moveTo(tx, HORIZON_Y + 4);
    ctx.lineTo(tx - th * 0.28, HORIZON_Y + 4);
    ctx.lineTo(tx, HORIZON_Y + 4 - th);
    ctx.lineTo(tx + th * 0.28, HORIZON_Y + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Project the spline ahead, far to near.
  const proj = (s) => {
    const dx = s.x - camX;
    const dy = s.y - camY;
    const fwd = dx * Math.cos(heading) + dy * Math.sin(heading);
    if (fwd < 2) return null;
    const lat = -dx * Math.sin(heading) + dy * Math.cos(heading);
    const scale = FOCAL / fwd;
    const relElev = elevAt(s.s / trackLength) - elev0;
    return {
      x: CANVAS_W / 2 + lat * scale,
      y: HORIZON_Y + (CAM_H - relElev) * scale,
      d: fwd,
      scale,
      roadHalf: ROAD_HALF * scale,
    };
  };
  const pts = [];
  // Samples start 2 m BEHIND the player: the camera sits 6 m behind the
  // player, so the nearest sample ahead of the player projects to y≈650
  // and the player car (drawn at the bottom of the frame) would sit on
  // the grass below the road's edge. Starting behind the player makes the
  // ribbon run under the car, as it should — the player is on the road.
  for (let d = -2; d <= VIEW_AHEAD; d += STEP) {
    const s = sampleAt((p.s + d) % trackLength);
    const q = proj(s);
    if (q) pts.push(q);
  }
  // Road quads, far to near so near paint covers far.
  for (let i = pts.length - 2; i >= 0; i -= 1) {
    const far = pts[i + 1];
    const near = pts[i];
    // Fix v8: red/white kerb blocks on both edges (the new sample's road
    // is edged in red-white, not plain sand) with a sand strip outside
    // them. The kerb alternates per 4 m segment, so the blocks read as a
    // continuous kerb from the chase camera.
    const kerb = i % 2 === 0 ? '#d9382b' : '#f2f0e8';
    quad(ctx, far.x - far.roadHalf - 1.8 * far.scale, far.y, far.x - far.roadHalf, far.y,
      near.x - near.roadHalf, near.y, near.x - near.roadHalf - 1.8 * near.scale, near.y, kerb);
    quad(ctx, far.x + far.roadHalf, far.y, far.x + far.roadHalf + 1.8 * far.scale, far.y,
      near.x + near.roadHalf + 1.8 * near.scale, near.y, near.x + near.roadHalf, near.y, kerb);
    quad(ctx, far.x - far.roadHalf - 3.6 * far.scale, far.y, far.x - far.roadHalf - 1.8 * far.scale, far.y,
      near.x - near.roadHalf - 1.8 * near.scale, near.y, near.x - near.roadHalf - 3.6 * near.scale, near.y, '#c9b183');
    quad(ctx, far.x + far.roadHalf + 1.8 * far.scale, far.y, far.x + far.roadHalf + 3.6 * far.scale, far.y,
      near.x + near.roadHalf + 3.6 * near.scale, near.y, near.x + near.roadHalf + 1.8 * near.scale, near.y, '#c9b183');
    quad(ctx, far.x - far.roadHalf, far.y, far.x + far.roadHalf, far.y,
      near.x + near.roadHalf, near.y, near.x - near.roadHalf, near.y, i % 2 === 0 ? '#4a4f5a' : '#43484f');
    // Fix v8: wet road — a faint warm sheen on the near asphalt (the dusk
    // sky reflected), dashed lane lines at ±8 m flanking the hero car
    // instead of running under it (the centre dash was removed in v6b
    // for exactly that reason), and asphalt speckle up close.
    if (i < 20 && i % 2 === 1) {
      quad(ctx, far.x - far.roadHalf * 0.9, far.y, far.x + far.roadHalf * 0.9, far.y,
        near.x + near.roadHalf * 0.9, near.y, near.x - near.roadHalf * 0.9, near.y, 'rgba(255,240,210,0.08)');
    }
    if (i % 3 === 0) {
      for (const lat of [-8, 8]) {
        quad(ctx, far.x + (lat - 0.2) * far.scale, far.y, far.x + (lat + 0.2) * far.scale, far.y,
          near.x + (lat + 0.2) * near.scale, near.y, near.x + (lat - 0.2) * near.scale, near.y, 'rgba(255,255,255,0.75)');
      }
    }
    if (i < 16) {
      for (let k = 0; k < 2; k += 1) {
        const sx = near.x + (hash(i * 3 + k) - 0.5) * 1.6 * near.roadHalf;
        const sy = near.y - hash(i * 3 + k + 5) * 3;
        ctx.fillStyle = k === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(sx, sy, 2, 1.5);
      }
    }
    // Fix v6b: no centre dash in the chase view. The camera sits on the
    // road centreline now, so the yellow dash ran straight under the
    // player car and up the middle of the frame — it split the hero car
    // and is not how europa's sample road looks (plain asphalt, white
    // edge lines). The road keeps its white edges, posts and shoulders
    // for depth; the top-down view keeps its centre line. Presentation
    // only — the spline and every number are untouched.
    // White edge lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, Math.min(3, 0.25 * near.scale));
    line(ctx, far.x - far.roadHalf, far.y, near.x - near.roadHalf, near.y);
    line(ctx, far.x + far.roadHalf, far.y, near.x + near.roadHalf, near.y);
  }
  // Fix v8: puddles — warm dusk reflections on the wet road, a few
  // deterministic spots so the asphalt is not one flat grey.
  for (let i = 0; i < pts.length; i += 1) {
    const q = pts[i];
    if (i % 13 !== 5 || q.d > 180) continue;
    ctx.beginPath();
    ctx.ellipse(q.x + (hash(i) - 0.5) * q.roadHalf, q.y, Math.max(3, 0.22 * q.roadHalf), Math.max(1.5, 0.05 * q.scale), 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,238,200,0.10)';
    ctx.fill();
  }
  // Road edges at a given forward distance (nearest projected sample).
  const roadEdgesAt = (d) => {
    let best = null;
    let bestDd = Infinity;
    for (const q of pts) {
      const dd = Math.abs(q.d - d);
      if (dd < bestDd) { bestDd = dd; best = q; }
    }
    if (!best) return null;
    return { left: best.x - best.roadHalf, right: best.x + best.roadHalf };
  };
  // Fix v8: rival screen rects, computed BEFORE the trees are drawn, so
  // no tree can be painted through a rival car (fix 7's VEX bug: a tree
  // trunk ran straight through the red car, and the car sat on the
  // grass). Each rival's screen x is also clamped onto the road ribbon
  // at its distance, so a rival at the road edge (VEX runs 14 m off the
  // centreline) can never read as parked on the grass. Presentation
  // only — no car's true position, gap or speed moves.
  const rivalScreens = [];
  {
    const aheadCars = race.cars
      .filter((c) => !c.isPlayer && (c.raceDist || 0) > (p.raceDist || 0))
      .sort((a, b) => (b.raceDist || 0) - (a.raceDist || 0));
    for (const c of aheadCars) {
      const dx = c.x - camX;
      const dy = c.y - camY;
      const fwd = dx * Math.cos(heading) + dy * Math.sin(heading);
      if (fwd < 8 || fwd > VIEW_AHEAD) continue;
      const lat = -dx * Math.sin(heading) + dy * Math.cos(heading);
      const scale = FOCAL / fwd;
      const relElev = elevAt(c.s / trackLength) - elev0;
      let sx = CANVAS_W / 2 + lat * scale;
      const sy = HORIZON_Y + (CAM_H - relElev) * scale;
      const visualD = 12 + fwd * 0.55;
      const w = Math.max(90, Math.min(260, (2.4 * FOCAL) / visualD));
      const edges = roadEdgesAt(fwd);
      if (edges) {
        // Fix v9: margin 20% (was 14%) — rivals sit in the middle 60% of
        // the ribbon, clearly ON the road, never on the kerb/grass edge.
        const margin = (edges.right - edges.left) * 0.20;
        sx = Math.max(edges.left + margin, Math.min(edges.right - margin, sx));
      }
      rivalScreens.push({ car: c, sx, sy, w, fwd });
    }
  }
  // The hero car's screen rect, for the same tree test.
  const playerRect = { x0: 430, y0: 370, x1: 850, y1: 610 };
  const overlapsCar = (tx, ty, th) => {
    // Fix v9: the box is the trunk AND the canopy — the old ±0.28h box
    // only covered the trunk, so a canopy ellipse could still paint over
    // a rival car (fix 8's VEX had branches across its roof).
    const bx0 = tx - th * 0.45;
    const bx1 = tx + th * 0.45;
    const by0 = ty - th;
    const by1 = ty;
    for (const r of rivalScreens) {
      const rx0 = r.sx - r.w * 0.55;
      const rx1 = r.sx + r.w * 0.55;
      const ry0 = r.sy - r.w * 0.42;
      const ry1 = r.sy + 4;
      if (bx1 > rx0 && bx0 < rx1 && by1 > ry0 && by0 < ry1) return true;
    }
    return bx1 > playerRect.x0 && bx0 < playerRect.x1 && by1 > playerRect.y0 && by0 < playerRect.y1;
  };
  // Barrier posts (red/white) every 20 m, trees on the verges.
  // Fix v7: the old test used the along-track distance d (-2, 2, 6, ...),
  // and d % 20 / d % 16 can never be 0 for those values — so no post or
  // tree was ever drawn and the road looked bare. Index-based instead:
  // every 5th sample is 20 m, every 4th is 16 m (STEP is 4 m).
  // Fix v8: trees every 12 m, both verges when the hash says so, varied
  // sizes — and any tree whose canopy would overlap a car is skipped.
  for (let i = 0; i < pts.length; i += 1) {
    const q = pts[i];
    if (q.d > 200) continue;
    if (i % 5 === 0) {
      post(ctx, q, -(ROAD_HALF + 2.5));
      post(ctx, q, ROAD_HALF + 2.5);
    }
    // Near trees (d < 40 m) are skipped — one fills the frame at this
    // focal length — and trees stand outside the road.
    if (i % 3 === 0 && q.d >= 40) {
      const sides = hash(i + 3) < 0.55 ? [-1, 1] : [hash(i) < 0.5 ? -1 : 1];
      for (const side of sides) {
        const off = side * (ROAD_HALF + 7 + hash(i + 7) * 14);
        const tx = q.x + off * q.scale;
        const th = Math.min(9 * q.scale * (0.7 + hash(i + 11) * 0.7), 120);
        if (th >= 4 && !overlapsCar(tx, q.y, th)) tree(ctx, q, off, 0.7 + hash(i + 11) * 0.7);
      }
    }
  }
  // Fix v10 — grandstand (user 01:34, europa's shot-0 stand): a tiered
  // stand on the RIGHT verge ~140–185 m ahead, crowd dots in sunset
  // colours, behind a red/white fence line. Camera-only scenery — the sim
  // has no stands; it is drawn through the same projection as the road,
  // so it sits on the verge at the right distance, and rivals (closer)
  // paint over it where they pass in front.
  const projAt = (d, lat) => {
    const s = sampleAt((p.s + d) % trackLength);
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    return proj({ x: s.x + nx * lat, y: s.y + ny * lat, s: s.s });
  };
  {
    const a = projAt(140, 22);
    const b = projAt(140, 44);
    const c = projAt(185, 22);
    const d = projAt(185, 44);
    if (a && b && c && d) {
      const hN = 8 * a.scale;
      const hF = 8 * c.scale;
      const aT = { x: a.x, y: a.y - hN };
      const bT = { x: b.x, y: b.y - hN };
      const cT = { x: c.x, y: c.y - hF };
      const dT = { x: d.x, y: d.y - hF };
      // Seating face (the side facing the road) + maroon roof.
      quad(ctx, a.x, a.y, c.x, c.y, cT.x, cT.y, aT.x, aT.y, '#5a3a28');
      quad(ctx, aT.x, aT.y, cT.x, cT.y, dT.x, dT.y, bT.x, bT.y, '#7a1f38');
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      line(ctx, aT.x, aT.y, cT.x, cT.y);
      // Three tiers of crowd: dots in bright colours on warm tier lines.
      const crowd = ['#ff5a5a', '#ffd23e', '#ffffff', '#2ec4ff', '#7ddc3f', '#ff9ad5'];
      for (let t = 0; t < 3; t += 1) {
        const f = (t + 1) / 4;
        const x1 = a.x + (aT.x - a.x) * f;
        const y1 = a.y + (aT.y - a.y) * f;
        const x2 = c.x + (cT.x - c.x) * f;
        const y2 = c.y + (cT.y - c.y) * f;
        ctx.strokeStyle = '#8a6a4a';
        ctx.lineWidth = 1.5;
        line(ctx, x1, y1, x2, y2);
        const len = Math.hypot(x2 - x1, y2 - y1);
        const n = Math.max(4, Math.floor(len / 9));
        for (let k = 0; k < n; k += 1) {
          const u = (k + 0.5) / n;
          const px = x1 + (x2 - x1) * u;
          const py = y1 + (y2 - y1) * u + (hash(k * 3 + t * 11) - 0.5) * 3;
          ctx.fillStyle = crowd[Math.floor(hash(k * 7 + t * 5) * crowd.length) % crowd.length];
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Red/white fence blocks along the base.
      const blen = Math.hypot(c.x - a.x, c.y - a.y);
      const bn = Math.max(4, Math.floor(blen / 8));
      for (let k = 0; k < bn; k += 1) {
        const u = (k + 0.5) / bn;
        const px = a.x + (c.x - a.x) * u;
        const py = a.y + (c.y - a.y) * u;
        ctx.fillStyle = k % 2 === 0 ? '#d9382b' : '#f2f0e8';
        ctx.fillRect(px - 2, py - 2, 4, 5);
      }
    }
  }
  // Fix v10 — start gantry (user 01:35, europa's SALTCOAST board): our
  // own name, "SUNSET COAST GP", on a navy board with green lights, over
  // the distant road below the corner callout. Camera-only scenery, drawn
  // screen-space so the board reads at 1280×800 (a true 230 m gantry
  // would be 8 px tall); the posts stand on the road edges at the
  // horizon. Rivals paint over the posts where they pass in front.
  {
    const gx = 520;
    const gy = 256;
    const gw = 240;
    const gh = 32;
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 6;
    line(ctx, 560, gy + gh, 560, 362);
    line(ctx, 720, gy + gh, 720, 362);
    quad(ctx, gx, gy, gx + gw, gy, gx + gw, gy + gh, gx, gy + gh, 'rgba(16,24,38,0.95)');
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.fillStyle = '#2fd45c';
    for (const lx of [534, 546, 558, 722, 734, 746]) {
      ctx.beginPath();
      ctx.arc(lx, gy + gh / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET COAST GP', 640, gy + gh / 2 + 5);
    ctx.textAlign = 'left';
  }
  // Rival cars ahead, far to near (near paint covers far). Screen
  // positions were computed before the trees (rivalScreens above), with
  // the road-edge clamp applied, so this loop only draws.
  for (const r of rivalScreens) {
    if (r.car.drift) smoke(ctx, r.sx, r.sy, r.w);
    drawCarRear(ctx, r.car.def.shape, r.sx, r.sy, r.w, r.car.color, r.car.dark, r.car.position);
  }
  // The player car, big at the bottom centre, plate = its position.
  // Fix v6: ~1.35x bigger than fix v4/v5 (300 -> 405 px wide) — the user
  // said the car was too small, and europa's sample shows the hero car
  // filling the bottom centre of the frame. The camera is on the road
  // centreline now, so the bigger car sits mid-road, not on the verge.
  // Fix v7: ground line 782 -> 600, so the car sits in the lower half of
  // the frame INTACT (body top ~56%H, bottom ~75%H, road below it) like
  // europa's sample — at 782 the wheels were cut at the frame edge and
  // the flat body read as a pink bar. The rally rear roof is -0.68 now
  // (carshape.js), so the body is tall, not flat.
  if (p.drift) smoke(ctx, CANVAS_W / 2, 600, 405);
  drawCarRear(ctx, p.def.shape, CANVAS_W / 2, 600, 405, p.color, p.dark, p.position);
}
