// render.js — draws the world: dusk sky and sea, the coastal circuit with
// named corners, braking zones, boost pads, the start gantry, skid marks,
// smoke, headlight cones, and the six cars. HUD bars are hud.js.
//
// V2 fix (visible bug in V1's drift shot): a car name tag could sit on top of
// a corner-name pill around SNAKE RIGHT. Corner pills now sit further out on
// the S-curves, and a name tag lifts +18 px when a corner pill is near it.
import { CANVAS_W, CANVAS_H, ROAD_HALF, CORNERS, DUSK_STAGES, BOOST_PADS } from './config.js';
import { trackSamples, trackLength, sampleAt, brakingZoneFor, SAMPLE_DS } from './track.js';
import { kmhOf } from './physics.js';
import { drawCarTop } from './carshape.js';

// --- FX state: skid marks + smoke/dust, kept in module scope. ---
const skids = [];
const puffs = [];
export function clearFx() {
  skids.length = 0;
  puffs.length = 0;
}
export function addSkid(x, y, heading, color) {
  skids.push({ x, y, heading, color, life: 1 });
  if (skids.length > 500) skids.splice(0, skids.length - 500);
}
export function addPuff(x, y, color, size) {
  puffs.push({ x, y, color, size, life: 1 });
  if (puffs.length > 240) puffs.splice(0, puffs.length - 240);
}
export function stepFx(dt) {
  for (const p of puffs) { p.life -= dt * 1.4; p.size += dt * 22; }
  for (let i = puffs.length - 1; i >= 0; i -= 1) if (puffs[i].life <= 0) puffs.splice(i, 1);
  for (const s of skids) s.life -= dt * 0.02;
}
export function skidCount() { return skids.length; }

// Name tags are hidden on the title / countdown screens, where the grid
// cluster would turn them into a jumble.
let showNameTags = true;
export function setShowNameTags(v) { showNameTags = v; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Corner-label anchor: offset from the corner apex along the ROAD NORMAL,
// never radially from the circuit centre. The old radial offset ran nearly
// parallel to the road on the arcs (LIGHTHOUSE BEND: radial ~164° from the
// road direction), so the pill slid ALONG the track and sat on the edge
// line and the white centre dashes. The normal is perpendicular to the
// heading, so the pill always lands laterally clear of the asphalt +
// gravel: offset = ROAD_HALF + margin + the pill's own half-extent along
// the normal (half-width when the road runs vertically, half-height when
// it runs horizontally). Shared by the pill drawer and the name-tag lift
// check below.
export function cornerLabelPos(c) {
  const cx = 640;
  const cy = 380;
  const s = sampleAt(c.at * trackLength);
  // SUNSET STRAIGHT (n 1) is the loop's closing corner: north of the
  // bottom straight is also east of the left-hand road, so the flipped
  // pill landed on the left road's inner edge. Park it east along the
  // straight instead — above the straight, clear of both roads.
  if (c.n === 1) return { x: s.x + 120, y: s.y - 56 };
  let nx = -Math.sin(s.heading);
  let ny = Math.cos(s.heading);
  if (nx * (s.x - cx) + ny * (s.y - cy) < 0) { nx = -nx; ny = -ny; }
  // Pill half-width estimated from the label (bold 11px ≈ 6.6px/char).
  const halfW = ((c.name.length + 4) * 6.6 + 12) / 2;
  const halfH = 8.5;
  const extra = (c.n === 4 || c.n === 5) ? 8 : 0; // S-curves: cars run wide
  const out = ROAD_HALF + 18 + (Math.abs(nx) * halfW + Math.abs(ny) * halfH) + extra;
  let lx = s.x + nx * out;
  let ly = s.y + ny * out;
  // LIGHTHOUSE BEND's outward side is the boss card (ends y 200, x 432):
  // its pill would print on the card's bottom-right corner. DUNE DIP's
  // outward side is the same card's bottom edge (its pill topped at y 190
  // against the card's y 200). Infield both, DUNE DIP further out so it
  // clears LIGHTHOUSE BEND's infield pill by 21px. Bottom-straight pills
  // whose outward side is the sea / bottom bar, and any pill pushed
  // off-frame, flip to the infield grass instead of being clamped back
  // onto the road (the old ly clamp did exactly that).
  const outOfBand = lx < 70 || lx > 1210 || ly < 84 || ly > 676;
  if (c.n === 8 || c.n === 9 || outOfBand) {
    const flipOut = out + 12 + (c.n === 9 ? 30 : 0);
    lx = s.x - nx * flipOut;
    ly = s.y - ny * flipOut;
  }
  lx = Math.max(70, Math.min(1210, lx));
  ly = Math.max(84, Math.min(676, ly));
  return { x: lx, y: ly };
}

export function drawWorld(ctx, race, dusk, time) {
  const W = CANVAS_W;
  const H = CANVAS_H;
  const top = 66;
  const bottom = 700;
  // Land first: sandy coast, then grass.
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, top, W, bottom - top);
  ctx.fillStyle = '#8fae5f';
  ctx.fillRect(24, top + 8, W - 48, bottom - top - 16);
  // Sea along the bottom straight: waves + sun glitter path.
  ctx.fillStyle = dusk.sea;
  ctx.fillRect(0, 652, W, bottom - 652);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = 660 + i * 7;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.02 + time * 1.4 + i * 2) * 2);
    ctx.stroke();
  }
  // Sun: sinks as the dusk stage advances; gone by stage 7. The path stays
  // left of the top-right corner pills (V2 parked the glow over PALM ESS).
  if (dusk.sun > 0) {
    const sunX = 1020 - dusk.sun * 160;
    const sunY = 100 + (1 - dusk.sun) * 240;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,170,60,0.55)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 95, sunY - 95, 190, 190);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26 * dusk.sun + 8, 0, Math.PI * 2);
    ctx.fill();
    // Glitter path on the sea.
    ctx.fillStyle = 'rgba(255,220,140,0.35)';
    ctx.fillRect(sunX - 26, 652, 52, 44);
  }
  // Palm clusters (static decoration, drawn from a fixed table).
  drawPalms(ctx);

  // --- The track ribbon. ---
  drawTrackSurface(ctx, dusk, time);
  drawBoostPads(ctx);
  drawStartGantry(ctx);
  // No corner pills on the countdown screen: the grid cluster sits on the
  // bottom straight and the lights panel sits mid-track — both would print
  // over the pills (V1's start shot hid two of them). The pills are drawn
  // AFTER the dusk tint below (V3), so the falling light never dulls them.

  // Dusk tint: the falling light colours the whole world, cars excluded.
  if (dusk.light < 0.95) {
    ctx.fillStyle = dusk.sky;
    ctx.globalAlpha = (0.95 - dusk.light) * 0.35;
    ctx.fillRect(0, top, W, bottom - top);
    ctx.globalAlpha = 1;
  }

  // Corner pills after the tint, on an almost-opaque pill (V3): readable
  // over the sun glow as well as the grass.
  if (race.phase !== 'countdown') drawCornerNames(ctx, dusk);

  // Skid marks under the cars, smoke above the road.
  for (const s of skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading);
    ctx.globalAlpha = Math.max(0, s.life) * 0.7;
    ctx.fillStyle = s.color;
    ctx.fillRect(-7, -2.5, 14, 5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const p of puffs) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.5;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cars, player last so it draws on top.
  const cars = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of cars) drawCar(ctx, car, dusk, time);

  // Night: headlight cones + darkness vignette.
  if (dusk.vis < 0.9) drawNight(ctx, race, dusk);
  // Speed vignette at high speed.
  const kmh = kmhOf(race.player);
  if (kmh > 150) {
    const v = ctx.createRadialGradient(640, 380, 300, 640, 380, 700);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(10,10,30,${Math.min(0.35, (kmh - 150) / 400)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, top, W, bottom - top);
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

const PALMS = [
  [90, 120], [1180, 140], [620, 120], [330, 620], [900, 110], [60, 560],
  [1210, 300], [70, 250], [1080, 620], [420, 620], [760, 620], [1140, 200],
];
function drawPalms(ctx) {
  for (const [x, y] of PALMS) {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3, y - 16);
    ctx.stroke();
    ctx.fillStyle = '#3f7d3a';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + 3 + Math.cos(a) * 9, y - 18 + Math.sin(a) * 6, 10, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function traceCentre(ctx) {
  ctx.beginPath();
  ctx.moveTo(trackSamples[0].x, trackSamples[0].y);
  for (let i = 1; i < trackSamples.length; i += 1) ctx.lineTo(trackSamples[i].x, trackSamples[i].y);
  ctx.closePath();
}

function drawTrackSurface(ctx, dusk, time) {
  // Gravel shoulder, then asphalt, then edge lines + centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentre(ctx);
  ctx.strokeStyle = '#b98d4f';
  ctx.lineWidth = ROAD_HALF * 2 + 16;
  ctx.stroke();
  traceCentre(ctx);
  ctx.strokeStyle = dusk.light < 0.6 ? '#3a3f4a' : '#4a4f5a';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Edge lines.
  traceCentre(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  ctx.stroke();
  traceCentre(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = ROAD_HALF * 2 - 10;
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([18, 22]);
  traceCentre(ctx);
  ctx.strokeStyle = 'rgba(255,210,62,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Braking zones: red chevrons before each corner.
  for (const c of CORNERS) {
    if (c.par > 150) continue;
    const zone = brakingZoneFor(c);
    ctx.strokeStyle = 'rgba(255,59,48,0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    const a = sampleAt(zone.from);
    const b = sampleAt(zone.to);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Sector tint: subtle alternating shade per quarter lap.
  ctx.globalAlpha = 0.05;
  for (let q = 0; q < 4; q += 1) {
    if (q % 2 === 0) continue;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const start = Math.floor((q * trackSamples.length) / 4);
    const end = Math.floor(((q + 1) * trackSamples.length) / 4);
    for (let i = start; i <= end; i += 1) {
      const s = trackSamples[i % trackSamples.length];
      if (i === start) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.lineWidth = ROAD_HALF * 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawBoostPads(ctx) {
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pad of BOOST_PADS) {
    const s = sampleAt(pad.at * trackLength);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading);
    ctx.fillStyle = 'rgba(46,196,255,0.85)';
    rr(ctx, -26, -ROAD_HALF + 4, 52, ROAD_HALF * 2 - 8, 6);
    ctx.fill();
    ctx.fillStyle = '#04263a';
    ctx.fillText('BOOST', 0, 4);
    ctx.rotate(-s.heading);
    ctx.translate(-s.x, -s.y);
  }
  ctx.restore();
}

function drawStartGantry(ctx) {
  const s = trackSamples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.heading);
  // Chequered line across the road.
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-6 + j * 6, -ROAD_HALF + i * 8.5, 6, 8.5);
    }
  }
  // Gantry posts + banner.
  ctx.fillStyle = '#1c2733';
  ctx.fillRect(-4, -ROAD_HALF - 12, 8, 12);
  ctx.fillRect(-4, ROAD_HALF, 8, 12);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-4, -ROAD_HALF - 26, 8, 14);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', 0, -ROAD_HALF - 14);
  ctx.restore();
}

function drawCornerNames(ctx, dusk) {
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const c of CORNERS) {
    const { x: lx, y: ly } = cornerLabelPos(c);
    ctx.fillStyle = 'rgba(10,16,28,0.93)';
    const w = ctx.measureText(c.name).width + 12;
    rr(ctx, lx - w / 2, ly - 9, w, 17, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    rr(ctx, lx - w / 2, ly - 9, w, 17, 8);
    ctx.stroke();
    ctx.fillStyle = dusk.light < 0.6 ? '#ffe9a8' : '#ffffff';
    ctx.fillText(`${c.n} · ${c.name}`, lx, ly + 3);
  }
  ctx.restore();
}

function drawCar(ctx, car, dusk, time) {
  const carScale = 1.22; // bigger, more readable cars (blind-compare winner)
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.scale(carScale, carScale);
  const L = 32;
  const Wd = 17;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  rr(ctx, -L / 2 + 2, -Wd / 2 + 3, L, Wd, 6);
  ctx.fill();
  // Body: the car's OWN top-view model (carshape.js) — the same archetype
  // as its garage silhouette, so garage and track agree. The old shared
  // body (one shape, SPEED wing / GRIP stripe only) is gone.
  drawCarTop(ctx, (car.def && car.def.shape) || 'sedan', L, Wd, car.color, car.dark);
  // Number + name tag.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(car.position || '?'), -L / 2 + 9, 4);
  ctx.restore();
  // Name tag above the car (readable rivals) — hidden on title/countdown.
  if (!showNameTags) return;
  // V2: lift the tag when a corner-name pill sits near it, so the two
  // labels can never print on top of each other (V1's SNAKE RIGHT bug).
  let lift = 0;
  for (const c of CORNERS) {
    const p = cornerLabelPos(c);
    if (Math.abs(p.x - car.x) < 90 && Math.abs(p.y - (car.y - 34)) < 26) { lift = 34; break; }
  }
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,12,22,0.75)';
  const w = ctx.measureText(car.name).width + 10;
  rr(ctx, car.x - w / 2, car.y - 34 - lift, w, 15, 7);
  ctx.fill();
  ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#fff';
  ctx.fillText(car.name, car.x, car.y - 23 - lift);
  ctx.restore();
  // Brake lights.
  if (car.braking) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    ctx.fillStyle = '#ff2d20';
    ctx.fillRect(-17, -8, 3, 4);
    ctx.fillRect(-17, 4, 3, 4);
    ctx.restore();
  }
  // Drift smoke from the rear wheels.
  if (car.drift) {
    const bx = car.x - Math.cos(car.heading) * 14;
    const by = car.y - Math.sin(car.heading) * 14;
    addPuff(bx, by, '#dfe6ee', 5);
  }
  if (car.offTrack) {
    addPuff(car.x, car.y, '#c9a86a', 6);
  }
}

function drawNight(ctx, race, dusk) {
  // Darkness over the world, cut by each car's headlight cone.
  ctx.save();
  ctx.fillStyle = `rgba(6,8,26,${(0.9 - dusk.vis) * 0.55})`;
  ctx.fillRect(0, 66, CANVAS_W, 634);
  ctx.globalCompositeOperation = 'destination-out';
  for (const car of race.cars) {
    const fx = car.x + Math.cos(car.heading) * 70;
    const fy = car.y + Math.sin(car.heading) * 70;
    const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 95);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, 95, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Headlight beams (additive glow).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const car of race.cars) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    const beam = ctx.createLinearGradient(14, 0, 120, 0);
    beam.addColorStop(0, 'rgba(255,240,180,0.30)');
    beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(14, -6);
    ctx.lineTo(120, -34);
    ctx.lineTo(120, 34);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export { DUSK_STAGES };
