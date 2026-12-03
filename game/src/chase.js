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
//     size floor of 70 px (fix v7: was 30 — VEX read as a 28 px red streak,
//     not a car) and a mild distance compression so a car 200 m ahead
//     still reads as a car instead of a pixel — the same readability choice
//     the top-down view makes with carScale 1.22.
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

function tree(ctx, q, latOff) {
  const x = q.x + latOff * q.scale;
  // Height capped: a near verge tree at this focal length is hundreds of
  // pixels tall and reads as a green cloud, not a tree.
  const h = Math.min(9 * q.scale, 120);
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

  // Fix v7: low hills on the horizon (camera-only scenery, like the
  // elevation profile — the sim is flat). They frame the road and give
  // the car something to sit against; the road paints over them where it
  // crosses. Kept clear of the sun disc (870, 278).
  ctx.fillStyle = '#7d9a52';
  ctx.beginPath();
  ctx.ellipse(180, HORIZON_Y + 6, 330, 42, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d8a4a';
  ctx.beginPath();
  ctx.ellipse(1150, HORIZON_Y + 6, 290, 36, 0, Math.PI, Math.PI * 2);
  ctx.fill();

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
    // Sand shoulder, then asphalt.
    quad(ctx, far.x - far.roadHalf - 2 * far.scale, far.y, far.x + far.roadHalf + 2 * far.scale, far.y,
      near.x + near.roadHalf + 2 * near.scale, near.y, near.x - near.roadHalf - 2 * near.scale, near.y, '#c9b183');
    quad(ctx, far.x - far.roadHalf, far.y, far.x + far.roadHalf, far.y,
      near.x + near.roadHalf, near.y, near.x - near.roadHalf, near.y, i % 2 === 0 ? '#4a4f5a' : '#43484f');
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
  // Barrier posts (red/white) every 20 m, trees on the verges.
  // Fix v7: the old test used the along-track distance d (-2, 2, 6, ...),
  // and d % 20 / d % 16 can never be 0 for those values — so no post or
  // tree was ever drawn and the road looked bare. Index-based instead:
  // every 5th sample is 20 m, every 4th is 16 m (STEP is 4 m).
  for (let i = 0; i < pts.length; i += 1) {
    const q = pts[i];
    if (q.d > 200) continue;
    if (i % 5 === 0) {
      post(ctx, q, -(ROAD_HALF + 2.5));
      post(ctx, q, ROAD_HALF + 2.5);
    }
    // Near trees (d < 40 m) are skipped — one fills the frame at this
    // focal length — and trees stand outside the road.
    if (i % 4 === 0 && q.d >= 40) {
      const side = hash(i) < 0.5 ? -1 : 1;
      const off = side * (ROAD_HALF + 7 + hash(i + 7) * 14);
      tree(ctx, q, off);
    }
  }
  // Rival cars ahead, far to near (near paint covers far).
  const ahead = race.cars
    .filter((c) => !c.isPlayer && (c.raceDist || 0) > (p.raceDist || 0))
    .sort((a, b) => (b.raceDist || 0) - (a.raceDist || 0));
  for (const c of ahead) {
    const dx = c.x - camX;
    const dy = c.y - camY;
    const fwd = dx * Math.cos(heading) + dy * Math.sin(heading);
    if (fwd < 8 || fwd > VIEW_AHEAD) continue;
    const lat = -dx * Math.sin(heading) + dy * Math.cos(heading);
    const scale = FOCAL / fwd;
    const relElev = elevAt(c.s / trackLength) - elev0;
    const sx = CANVAS_W / 2 + lat * scale;
    const sy = HORIZON_Y + (CAM_H - relElev) * scale;
    const visualD = 12 + fwd * 0.55;
    const w = Math.max(70, Math.min(260, (2.4 * FOCAL) / visualD));
    if (c.drift) smoke(ctx, sx, sy, w);
    drawCarRear(ctx, c.def.shape, sx, sy, w, c.color, c.dark, c.position);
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
