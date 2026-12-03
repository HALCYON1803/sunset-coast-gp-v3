// hud.js — every number on screen: top bar (lap/pos/speed/clock), bottom bar
// (position tower, next corner, sectors, ledger, minimap), title screen,
// countdown lights, finish receipt, replay and self-test overlays, plus the
// V2 additions: the boss card + last-light banner on race frames and the
// garage / almanac screen. The HUD never covers the road: bars top and bottom
// only; the boss card and the banner sit on the grass above the circuit.
import {
  CANVAS_W, CANVAS_H, GAME_TITLE, TRACK_NAME, TRACK_PLACE, DEADLINE_NAME,
  LAPS, CARS, TRACKS, RIVALS, CORNERS, SECTORS, DUSK_STAGES, FEATS, FEAT_GROUPS,
  MOOD_COLORS, BOSS, specLine,
} from './config.js';
import { trackSamples, trackLength } from './track.js';
import { kmhOf, gearForKmh } from './physics.js';
import { fmtTime, fmtGap, raceProgress, nextCorner, resultsReceipt, lastLightIn } from './race.js';
import { drawCarSide } from './carshape.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

// --- V3-visual: kiencx-Almanac poster language. Cream ruled paper, navy
// titles, maroon subtitles, car cards with drawn silhouettes, teal circuit
// cards with big yellow corner counts, navy stat boxes with giant yellow
// numbers. Style only: every number still comes from config.js. ---
const PAPER = '#f3ead3';
const PAPER_RULE = 'rgba(120,100,60,0.16)';
const NAVY = '#14224a';
const MAROON = '#7a1f38';
const TEAL_CARD = '#0e4f4c';
const INK = '#33302a';
const MUTED = '#5a5348';

function paperBg(ctx) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = PAPER_RULE;
  for (let y = 28; y < CANVAS_H; y += 28) ctx.fillRect(0, y, CANVAS_W, 1);
}

// Section header: a bigger coloured square + bold navy text on paper, with
// a 4px colour bar under the text (poster rule). 16px, +23% over the V3
// 13px — the headers must read as headers, not as body text.
function sectionHead(ctx, x, y, color, s) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y - 13, 14, 14);
  text(ctx, s, x + 20, y, 'bold 16px system-ui, sans-serif', NAVY);
  const w = ctx.measureText(s).width;
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 6, w + 20, 4);
}

// Circuit accent colour per region (presentation only): coast yellow, cliff
// grey-blue, harbour blue, dunes orange, jetty white, snake green.
const TRACK_ACCENT = { 1: '#ffd23e', 2: '#9fb2c8', 3: '#2ec4ff', 4: '#ff9a3c', 5: '#ffffff', 6: '#7ddc3f' };

export function drawTopBar(ctx, race, dusk) {
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, CANVAS_W, 66);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(0, 66, CANVAS_W, 3);
  // Left: title + track.
  text(ctx, GAME_TITLE, 16, 26, 'bold 24px system-ui, sans-serif', '#ffd23e');
  text(ctx, `${TRACK_NAME} · ${TRACK_PLACE}`, 16, 48, '12px system-ui, sans-serif', '#9fb2c8');
  text(ctx, `3 LAPS · 6 DRIVERS · 12 CORNERS`, 16, 62, '10px system-ui, sans-serif', '#6b7d94');
  // Dusk clock: the ticking clock with a consequence.
  const stage = dusk;
  const prog = raceProgress(race);
  const cx = 430;
  text(ctx, `DUSK ${stage.n}/9`, cx, 24, 'bold 15px system-ui, sans-serif', '#ff9a3c');
  text(ctx, stage.name, cx + 92, 24, 'bold 15px system-ui, sans-serif', '#ffffff');
  text(ctx, `RACE TO ${DEADLINE_NAME} — GRIP ×${stage.grip.toFixed(2)} · VIS ${Math.round(stage.vis * 100)}%`, cx, 47, '11px system-ui, sans-serif', '#ffb27a');
  // Sun bar: 9 segments, filled as the sun sets.
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = i < stage.n ? (i < 5 ? '#ff9a3c' : i < 7 ? '#b8447c' : '#5a3a7a') : '#2a3648';
    ctx.fillRect(cx + i * 24, 54, 20, 8);
  }
  // Centre-right: LAP / POS / SPEED. V3 (kiencx-v4 pattern): the numbers are
  // bigger — the top bar is the first thing the eye reads.
  text(ctx, `LAP ${Math.min(LAPS, Math.max(1, race.player.lap + (race.phase === 'race' || race.phase === 'finish' ? 1 : 0)))}/${LAPS}`, 760, 32, 'bold 24px system-ui, sans-serif', '#ffffff');
  const pos = race.player.position || 6;
  text(ctx, `POS ${pos}/6`, 880, 32, 'bold 24px system-ui, sans-serif', pos === 1 ? '#ffd23e' : '#ffffff');
  const kmh = kmhOf(race.player);
  text(ctx, `${Math.round(kmh)}`, 1000, 38, 'bold 40px system-ui, sans-serif', kmh > 180 ? '#ff5a7a' : '#ffffff');
  text(ctx, 'km/h', 1080, 30, '12px system-ui, sans-serif', '#9fb2c8');
  // Speed bar under the number.
  ctx.fillStyle = '#2a3648';
  ctx.fillRect(1000, 48, 120, 7);
  ctx.fillStyle = kmh > 180 ? '#ff5a7a' : '#2ec4ff';
  ctx.fillRect(1000, 48, 120 * Math.min(1, kmh / 208), 7);
  // Right: race time + best lap. Right-aligned at x 1264 (fix v3: the old
  // left-aligned block at 1150 ran to the frame edge and YOUR BEST looked
  // clipped). Baselines 22 / 44 / 62 — each line gets 1.5×+ its font size,
  // so no line touches the one above it.
  const timeRx = 1264;
  text(ctx, `TIME ${fmtTime(race.raceTime)}`, timeRx, 22, 'bold 14px system-ui, sans-serif', '#ffffff', 'right');
  const best = race.bestLapOverall;
  text(ctx, `BEST ${best ? `${best.driver} ${fmtTime(best.time)}` : '--:--.--'}`, timeRx, 44, '12px system-ui, sans-serif', '#9fb2c8', 'right');
  text(ctx, `YOUR BEST ${race.player.bestLap ? fmtTime(race.player.bestLap) : '--:--.--'}`, timeRx, 62, '11px system-ui, sans-serif', '#6b7d94', 'right');
}

// --- V2: the boss card. VEX's portrait (helmet + visor), title, aura rule
// with its number, counter-play, quote, and the live gap. Drawn on the grass
// above the circuit's top straight, never over the road. ---
export function drawBossCard(ctx, race) {
  const boss = race.cars.find((c) => c.id === BOSS.rivalId);
  if (!boss) return;
  // Fix v3: x 140 (was 150) so the card ends at 432 and clears the
  // LAST LIGHT banner, which now starts at 450 — an 18px gap, not a touch.
  const x = 140;
  const y = 82;
  const w = 292;
  const h = 118;
  ctx.fillStyle = 'rgba(16,24,38,0.92)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ff3b30';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  // Portrait: a helmeted driver face, not a blank disc (V2's dark circle
  // read as an empty avatar). Red helmet, dark visor, two eyes, chin bar.
  const px = x + 34;
  const py = y + 36;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(px, py, 24, 0, Math.PI * 2);
  ctx.fill();
  // Visor: dark band with two eyes.
  ctx.fillStyle = '#10202e';
  rr(ctx, px - 17, py - 9, 34, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px - 8, py - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(px + 8, py - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10202e';
  ctx.beginPath();
  ctx.arc(px - 8, py - 2, 1.2, 0, Math.PI * 2);
  ctx.arc(px + 8, py - 2, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Chin bar + shoulders.
  ctx.fillStyle = '#ff3b30';
  ctx.fillRect(px - 24, py + 20, 48, 10);
  text(ctx, 'BOSS', x + 66, y + 20, 'bold 11px system-ui, sans-serif', '#ff3b30');
  text(ctx, `${BOSS.name} — ${BOSS.title}`, x + 66, y + 38, 'bold 14px system-ui, sans-serif', '#ffffff');
  text(ctx, BOSS.phase, x + 66, y + 59, '10px system-ui, sans-serif', '#9fb2c8');
  text(ctx, `AURA: ${BOSS.aura}`, x + 14, y + 76, 'bold 11px system-ui, sans-serif', '#ffd23e');
  text(ctx, `BEAT HIM: ${BOSS.counter}`, x + 14, y + 93, '10px system-ui, sans-serif', '#dbe4ef');
  text(ctx, `"${BOSS.quote}"`, x + 14, y + 110, 'italic 10px system-ui, sans-serif', '#9fb2c8');
  // Live gap line, under the card: VEX's lead over you is the sum of the
  // tower gaps from P1 down to you, so the card agrees with the tower.
  // Gaps are summed ROUNDED, as printed, so 0.83 + 0.87 reads 1.70, not 1.71.
  // Fix v3: +24 below the card (was +16) — the old gap glued the line to
  // the card's bottom border.
  let leadText;
  if (race.positions[0] === boss) {
    let total = 0;
    for (let i = 1; i < race.positions.length; i += 1) {
      total += Math.round((race.positions[i].gapAhead || 0) * 100) / 100;
      if (race.positions[i].isPlayer) break;
    }
    leadText = `VEX LEADS BY ${total.toFixed(2)} S`;
  } else {
    leadText = `VEX P${boss.position} · GAP ${fmtGap(boss.gapAhead)}`;
  }
  text(ctx, leadText, x + 4, y + h + 24, 'bold 11px system-ui, sans-serif', '#ff9a3c');
}

// --- V2: the last-light countdown banner. The dusk clock as one big number,
// centred on the grass above the circuit. ---
export function drawLastLightBanner(ctx, race, dusk) {
  if (dusk.n >= 7) return; // the sun is already gone
  const secs = lastLightIn(race);
  // Fix v3: cx 660 (was 640) — the banner now spans 450..870 and clears
  // the boss card (ends 432) by 18px instead of overlapping it by 12px.
  const cx = 660;
  const cy = 100;
  ctx.fillStyle = 'rgba(16,24,38,0.88)';
  rr(ctx, cx - 210, cy - 26, 420, 52, 12);
  ctx.fill();
  ctx.strokeStyle = '#ff9a3c';
  ctx.lineWidth = 2;
  rr(ctx, cx - 210, cy - 26, 420, 52, 12);
  ctx.stroke();
  const mm = Math.floor(secs / 60);
  const ss = Math.floor(secs % 60);
  text(ctx, `LAST LIGHT IN ${mm}:${String(ss).padStart(2, '0')}`, cx, cy - 2, 'bold 22px system-ui, sans-serif', '#ff9a3c', 'center');
  text(ctx, 'SUN SETS IN LAP 3 — AFTER THAT, HEADLIGHTS ONLY', cx, cy + 16, '11px system-ui, sans-serif', '#9fb2c8', 'center');
}

export function drawBottomBar(ctx, race, dusk) {
  // Fix v3: the bar is 116px tall now (684..800, was 700..800). The old
  // 100px bar squeezed 6 tower rows + a header into 90px: the header
  // touched the gold rule above it and the last row touched the frame
  // bottom. Headers now sit at 706 (9px clear of the rule), the tower
  // starts at 724, and the last row ends at 791 — 8px clear of the edge.
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 684, CANVAS_W, 116);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(0, 684, CANVAS_W, 3);
  // Position tower: P, colour chip, name, mood, gap, tyre. 9px rows on a
  // 13.5px step (= 1.5× the font) — the old 10px/11px stack glued the rows
  // together. Header sits at 706 so it clears the rule by 9px.
  text(ctx, 'POSITION TOWER — LIVE', 16, 706, 'bold 10px system-ui, sans-serif', '#ffd23e');
  race.positions.forEach((car, i) => {
    const y = 724 + i * 13.5;
    if (y > 796) return;
    ctx.fillStyle = car.color;
    ctx.fillRect(16, y - 7, 10, 8);
    text(ctx, `P${i + 1}`, 30, y, 'bold 9px system-ui, sans-serif', car.isPlayer ? '#ffd23e' : '#fff');
    text(ctx, car.name, 56, y, 'bold 9px system-ui, sans-serif', car.isPlayer ? '#ffd23e' : '#dbe4ef');
    const mood = car.mood || 'CALM';
    const mi = ['CALM', 'PRESSING', 'HUNTING', 'DESPERATE'].indexOf(mood);
    text(ctx, mood, 110, y, '9px system-ui, sans-serif', MOOD_COLORS[Math.max(0, mi)]);
    text(ctx, i === 0 ? 'LEADER' : fmtGap(car.gapAhead), 190, y, '9px system-ui, sans-serif', '#9fb2c8');
    // Tyre bar. The % is tyre remaining: it only ever falls during a race,
    // so the tower agrees between shots of the same lap.
    ctx.fillStyle = '#2a3648';
    ctx.fillRect(250, y - 7, 40, 6);
    ctx.fillStyle = car.tyre > 50 ? '#7ddc3f' : car.tyre > 25 ? '#ffd23e' : '#ff3b30';
    ctx.fillRect(250, y - 7, 40 * (car.tyre / 100), 6);
    text(ctx, `${Math.round(car.tyre)}%`, 294, y, '9px system-ui, sans-serif', '#9fb2c8');
    text(ctx, car.isPlayer ? 'YOU' : (car.intent || ''), 330, y, '9px system-ui, sans-serif', '#6b7d94');
  });
  // Next corner + sector.
  const nc = nextCorner(race);
  const cx = 470;
  text(ctx, 'NEXT CORNER', cx, 706, 'bold 10px system-ui, sans-serif', '#ffd23e');
  text(ctx, `${nc.next.n} · ${nc.next.name}`, cx, 732, 'bold 16px system-ui, sans-serif', '#ffffff');
  text(ctx, `PAR ${nc.next.par} km/h — ${nc.next.note}`, cx, 752, '11px system-ui, sans-serif', '#9fb2c8');
  const sec = race.player._sector || 1;
  text(ctx, `SECTOR S${sec} · ${SECTORS[sec - 1].name}`, cx, 772, '11px system-ui, sans-serif', '#9fb2c8');
  const lastSec = race.player.sectorTimes[race.player.sectorTimes.length - 1];
  text(ctx, lastSec ? `LAST SECTOR ${fmtTime(lastSec.time)}` : 'SECTOR —', cx, 792, '11px system-ui, sans-serif', '#6b7d94');
  // Race ledger ticker (receipts, not claims).
  const lx = 760;
  text(ctx, 'RACE LEDGER — LIVE', lx, 706, 'bold 10px system-ui, sans-serif', '#ffd23e');
  const lines = race.ledger.slice(-4);
  lines.forEach((ev, i) => {
    text(ctx, `${fmtTime(ev.t)}  ${ev.text}`, lx, 732 + i * 15, '10px system-ui, sans-serif', '#dbe4ef');
  });
  if (lines.length === 0) text(ctx, 'Green light starts the ledger.', lx, 732, '10px system-ui, sans-serif', '#6b7d94');
  // Minimap: the whole circuit, all six cars as dots.
  const mx = 1050;
  const my = 712;
  const mw = 214;
  const mh = 84;
  text(ctx, 'COURSE MAP', mx, 706, 'bold 10px system-ui, sans-serif', '#ffd23e');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < trackSamples.length; i += 1) {
    const s = trackSamples[i];
    const x = mx + 8 + ((s.x - 140) / 1020) * (mw - 16);
    const y = my + 14 + ((s.y - 260) / 400) * (mh - 22);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    const x = mx + 8 + ((car.x - 140) / 1020) * (mw - 16);
    const y = my + 14 + ((car.y - 260) / 400) * (mh - 22);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x, y, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Fix v4 — chase HUD in europa's shot-0 language, our names and numbers
// only: P3/6 + a 6-row tower top-left, the T3 callout top-centre, the dusk
// strip, the brake board, the chips, the speedometer and the minimap. Every
// panel is solid dark navy so no text ever sits on the busy road behind it.
// Numbers come from the race: positions/gaps from updatePositions, the T3
// callout from the race's corner report, the brake board from the next
// corner's apex distance, speed/gear from the player's speed.
export function drawChaseHud(ctx, race, dusk) {
  const p = race.player;
  const panel = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(16,24,38,0.92)';
    rr(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    rr(ctx, x, y, w, h, 10);
    ctx.stroke();
  };
  // --- Position panel, top-left: one big message, P3/6. ---
  panel(16, 16, 170, 88);
  text(ctx, 'P', 32, 58, 'bold 44px system-ui, sans-serif', '#ff3b30');
  text(ctx, `${p.position}/6`, 62, 58, 'bold 44px system-ui, sans-serif', '#ffffff');
  text(ctx, 'POSITION', 32, 82, 'bold 13px system-ui, sans-serif', '#ffd23e');
  // --- Position tower, below: every car, gap to the car ahead. ---
  panel(16, 112, 250, 208);
  race.positions.forEach((car, i) => {
    const y = 140 + i * 28;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255, 210, 62, 0.16)';
      rr(ctx, 22, y - 18, 238, 26, 6);
      ctx.fill();
    }
    ctx.fillStyle = car.color;
    ctx.fillRect(28, y - 11, 10, 10);
    text(ctx, `P${i + 1}`, 46, y, 'bold 13px system-ui, sans-serif', '#ffffff');
    text(ctx, car.name, 78, y, 'bold 13px system-ui, sans-serif', car.isPlayer ? '#ffd23e' : '#ffffff');
    text(ctx, i === 0 ? 'LEADER' : fmtGap(car.gapAhead), 252, y, 'bold 13px system-ui, sans-serif', car.isPlayer ? '#ffd23e' : '#dbe4ef', 'right');
  });
  // "VEX LEADS BY 2.73 S" — the same sum the boss card prints.
  const lead = race.positions.slice(1, p.position).reduce((sum, c) => sum + c.gapAhead, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(28, 292, 226, 1);
  text(ctx, `${race.positions[0].name} LEADS BY ${lead.toFixed(2)} S`, 28, 310, 'bold 13px system-ui, sans-serif', '#ff9a3c');
  // --- Battle panel, right column under the LAP panel (europa's
  // AHEAD/BEHIND): the cars either side of you, each with the gap to the
  // car ahead — the same gapAhead values the tower prints, so the two
  // panels agree. The third line is the whole field's spread (sum of the
  // gaps P1..P6). It does NOT go under the tower: the lead car VEX sits
  // at x ~150-210, y ~345-375 on this shot, and a panel there hides it.
  const pi = race.positions.findIndex((c) => c.isPlayer);
  const ahead = pi > 0 ? race.positions[pi - 1] : null;
  const behind = pi >= 0 && pi < race.positions.length - 1 ? race.positions[pi + 1] : null;
  const spread = race.positions.slice(1).reduce((s, c) => s + (c.gapAhead || 0), 0);
  panel(976, 204, 280, 88);
  text(ctx, 'AHEAD', 988, 228, 'bold 11px system-ui, sans-serif', '#9fb2c8');
  text(ctx, ahead ? ahead.name : '—', 1052, 228, 'bold 13px system-ui, sans-serif', '#ffffff');
  text(ctx, ahead ? fmtGap(p.gapAhead) : '', 1244, 228, 'bold 13px system-ui, sans-serif', '#ffd23e', 'right');
  text(ctx, 'BEHIND', 988, 252, 'bold 11px system-ui, sans-serif', '#9fb2c8');
  text(ctx, behind ? behind.name : '—', 1052, 252, 'bold 13px system-ui, sans-serif', '#ffffff');
  text(ctx, behind ? fmtGap(behind.gapAhead) : '', 1244, 252, 'bold 13px system-ui, sans-serif', '#ffd23e', 'right');
  text(ctx, `BATTLE — 6 CARS WITHIN ${spread.toFixed(2)} S`, 988, 278, 'bold 11px system-ui, sans-serif', '#ff9a3c');
  // --- Lap panel, top-right (europa's LAP 3/3): lap, race time, last and
  // best laps, then the last completed lap's sectors (they add up to the
  // lap time — staged in shots.js). No FINAL LAP band: this is lap 2/3.
  panel(1008, 16, 256, 168);
  text(ctx, `LAP ${Math.min(LAPS, p.lap + 1)}/${LAPS}`, 1024, 52, 'bold 30px system-ui, sans-serif', '#ffffff');
  text(ctx, `TIME ${fmtTime(race.raceTime)}`, 1024, 80, 'bold 14px system-ui, sans-serif', '#ffffff');
  text(ctx, `LAST ${p.lapTimes.length ? fmtTime(p.lapTimes[p.lapTimes.length - 1]) : '--:--.--'}`, 1024, 102, '13px system-ui, sans-serif', '#9fb2c8');
  const bestOverall = race.bestLapOverall;
  text(ctx, `BEST ${bestOverall ? `${bestOverall.driver} ${fmtTime(bestOverall.time)}` : '--:--.--'}`, 1024, 124, '13px system-ui, sans-serif', '#9fb2c8');
  const secs = p.sectorTimes.slice(-4);
  if (secs.length === 4) {
    text(ctx, `S1 ${secs[0].time.toFixed(2)} · S2 ${secs[1].time.toFixed(2)}`, 1024, 150, 'bold 13px system-ui, sans-serif', '#ffd23e');
    text(ctx, `S3 ${secs[2].time.toFixed(2)} · S4 ${secs[3].time.toFixed(2)}`, 1024, 172, 'bold 13px system-ui, sans-serif', '#ffd23e');
  } else {
    text(ctx, 'SECTORS —', 1024, 150, 'bold 13px system-ui, sans-serif', '#ffd23e');
  }
  // --- Corner callout, giant across the sky: the T3 report, like the new
  // sample's huge green "BRAKED 134 M · EXIT 107 KM/H — CLEAN". Same data
  // as the old top-centre pill (which this replaces — one callout, not
  // two), same numbers: braked 41 m, exit 126 km/h, CLEAN. Green when
  // clean, red when wide; the corner name rides below on a small pill.
  const t3 = race.cornerReport?.entries?.find((e) => e.n === 3);
  const verdict = t3 ? (t3.clean ? 'CLEAN' : 'WIDE') : 'PAR';
  const lineColor = t3 ? (t3.clean ? '#2fd45c' : '#ff5a4e') : '#ffd23e';
  const bigLine = t3
    ? `BRAKED ${t3.braked} M · EXIT ${t3.exit} KM/H — ${verdict}`
    : `T3 ${CORNERS[2].name} — PAR ${CORNERS[2].par} KM/H`;
  let bigSize = 38;
  ctx.font = `bold ${bigSize}px system-ui, sans-serif`;
  // Fit cap 700, not 1000: the line must fit between the tower's right
  // edge (266) and the LAP panel's left edge (1008); at 38 px it ran to
  // x ~1044 and its final N painted over the panel's sector line. The
  // centre is the screen centre (640), the middle of that gap.
  while (ctx.measureText(bigLine).width > 700 && bigSize > 24) {
    bigSize -= 2;
    ctx.font = `bold ${bigSize}px system-ui, sans-serif`;
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0b1f14';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.strokeText(bigLine, CANVAS_W / 2, 192);
  ctx.fillStyle = lineColor;
  ctx.fillText(bigLine, CANVAS_W / 2, 192);
  ctx.restore();
  const sub = t3 ? `T${t3.n} ${t3.name}` : `T3 ${CORNERS[2].name}`;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const subW = ctx.measureText(sub).width + 32;
  panel(CANVAS_W / 2 - subW / 2, 206, subW, 34);
  text(ctx, sub, CANVAS_W / 2, 229, 'bold 16px system-ui, sans-serif', '#ffffff', 'center');
  // --- Dusk strip under the callout: one line, the whole clock. ---
  const ll = lastLightIn(race);
  const llText = `${Math.floor(ll / 60)}:${String(Math.floor(ll % 60)).padStart(2, '0')}`;
  const strip = `DUSK ${dusk.n}/9 — ${dusk.name} · LAST LIGHT IN ${llText} · GRIP ×${dusk.grip.toFixed(2)} · VIS ${Math.round(dusk.vis * 100)}%`;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const sw = ctx.measureText(strip).width;
  panel(CANVAS_W / 2 - (sw + 32) / 2, 86, sw + 32, 34);
  text(ctx, strip, CANVAS_W / 2, 108, 'bold 13px system-ui, sans-serif', '#ffffff', 'center');
  // --- Brake board, mid-right: metres to the next corner, big. ---
  const frac = (p.s / trackLength) % 1;
  const next = CORNERS.find((c) => c.at > frac + 0.005) ?? CORNERS[0];
  let distM = (next.at - frac) * trackLength;
  if (distM < 0) distM += trackLength;
  const brakeM = Math.round(distM / 5) * 5;
  panel(976, 300, 280, 92);
  ctx.font = 'bold 44px system-ui, sans-serif';
  const bw = ctx.measureText(String(brakeM)).width;
  text(ctx, String(brakeM), 996, 360, 'bold 44px system-ui, sans-serif', '#ffffff');
  text(ctx, 'm', 996 + bw + 6, 360, 'bold 18px system-ui, sans-serif', '#ffffff');
  text(ctx, 'BRAKE', 1108, 338, 'bold 15px system-ui, sans-serif', '#ff6b5e');
  text(ctx, next.name, 1108, 364, 'bold 15px system-ui, sans-serif', '#ffffff');
  // --- Chips under the brake board: SLIPSTREAM / DRIFT / BOOST. ---
  // Fix v5: unlit chips were rgba(255,255,255,0.12) — nearly transparent, so
  // the pale text sat on the busy road and read faint. Every chip now sits
  // on the same solid navy as the other chase panels (#101826, opaque), lit
  // chip stays orange. Same position, size, labels, numbers.
  const chips = [
    { label: 'SLIPSTREAM', on: p.slipping },
    { label: 'DRIFT', on: p.drift },
    { label: 'BOOST', on: p.boosting },
  ];
  chips.forEach((chip, i) => {
    const cx = 976 + i * 95;
    ctx.fillStyle = chip.on ? '#b45309' : '#101826';
    rr(ctx, cx, 410, 90, 30, 7);
    ctx.fill();
    ctx.strokeStyle = chip.on ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    rr(ctx, cx, 410, 90, 30, 7);
    ctx.stroke();
    text(ctx, chip.label, cx + 45, 430, 'bold 13px system-ui, sans-serif', '#ffffff', 'center');
  });
  // --- Circuit cards, one per side (user: "thêm đường đua 2 bên"): the
  // next rounds of the championship, each with its own schematic shape
  // from config.js — the same shapes the circuit-select screen draws, in
  // the circuit's own region colour. Numbers come from TRACKS, not typed.
  const drawCircuitCard = (x, y, w, h, track, head) => {
    panel(x, y, w, h);
    text(ctx, head, x + 14, y + 20, 'bold 11px system-ui, sans-serif', '#ffd23e');
    text(ctx, track.name, x + 14, y + 44, 'bold 16px system-ui, sans-serif', '#ffffff');
    const accent = TRACK_ACCENT[track.n] || '#ffffff';
    const bx = x + 14;
    const by = y + 54;
    const bw = 118;
    const bh = 58;
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    track.shape.forEach(([fx, fy], k) => {
      const sx = bx + fx * bw;
      const sy = by + fy * bh;
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(bx + track.shape[0][0] * bw, by + track.shape[0][1] * bh, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(ctx, `${track.km.toFixed(2)} KM`, x + 146, y + 74, 'bold 15px system-ui, sans-serif', '#ffd23e');
    text(ctx, `${track.corners} CORNERS`, x + 146, y + 96, 'bold 13px system-ui, sans-serif', '#ffffff');
    text(ctx, `${track.laps} LAPS`, x + 146, y + 116, '13px system-ui, sans-serif', '#9fb2c8');
  };
  drawCircuitCard(16, 428, 250, 128, TRACKS[1], 'NEXT ROUND — ROUND 2 OF 6');
  drawCircuitCard(976, 452, 280, 128, TRACKS[2], 'ROUND 3 OF 6');
  // --- Tyres + grip strip (europa's TYRES row, our numbers only): tyre
  // remaining is the game's own tyre %, grip the dusk stage's factor,
  // drift the race's own drift total. Our game has no momentum resource,
  // so no momentum % is invented — these are the real equivalents.
  panel(16, 564, 250, 48);
  text(ctx, `TYRES ${Math.round(p.tyre)}% · `, 28, 584, 'bold 13px system-ui, sans-serif', '#ffffff');
  const tyreW = ctx.measureText(`TYRES ${Math.round(p.tyre)}% · `).width;
  text(ctx, 'IN WINDOW', 28 + tyreW, 584, 'bold 13px system-ui, sans-serif', '#7ddc3f');
  text(ctx, `GRIP ×${dusk.grip.toFixed(2)} · DRIFT ${Math.round(race.driftTotal)} M`, 28, 604, '12px system-ui, sans-serif', '#9fb2c8');
  // --- Speedometer, bottom-right: big speed + gear. ---
  const scx = 1120, scy = 688, sr = 92;
  ctx.beginPath();
  ctx.arc(scx, scy, sr, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,24,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const kmh = kmhOf(p);
  const fracTop = Math.min(1, kmh / p.topKmh);
  ctx.beginPath();
  ctx.arc(scx, scy, sr - 10, Math.PI * 0.75, Math.PI * 2.25);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(scx, scy, sr - 10, Math.PI * 0.75, Math.PI * 0.75 + fracTop * Math.PI * 1.5);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 6;
  ctx.stroke();
  text(ctx, String(kmh), scx, scy + 8, 'bold 56px system-ui, sans-serif', '#ffffff', 'center');
  text(ctx, 'KM/H', scx, scy + 32, 'bold 13px system-ui, sans-serif', '#ffd23e', 'center');
  ctx.fillStyle = '#c81e1e';
  rr(ctx, scx - 42, scy + 42, 84, 28, 6);
  ctx.fill();
  text(ctx, `GEAR ${gearForKmh(kmh)}`, scx, scy + 62, 'bold 15px system-ui, sans-serif', '#ffffff', 'center');
  // --- Minimap, bottom-left: the whole circuit, all six cars. ---
  panel(24, 620, 244, 156);
  text(ctx, 'SUNSET COAST', 36, 644, 'bold 13px system-ui, sans-serif', '#ffd23e');
  const mx = 36, my = 652, mw = 220, mh = 112;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < trackSamples.length; i += 1) {
    const s = trackSamples[i];
    const x = mx + 8 + ((s.x - 140) / 1020) * (mw - 16);
    const y = my + 14 + ((s.y - 260) / 400) * (mh - 22);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    const x = mx + 8 + ((car.x - 140) / 1020) * (mw - 16);
    const y = my + 14 + ((car.y - 260) / 400) * (mh - 22);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x, y, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // --- Footer totals strip (europa's bottom count-line, our numbers):
  // one line across the very bottom, over the road — the speedo and the
  // minimap both end above it. Counted live from the registries.
  ctx.fillStyle = 'rgba(16,24,38,0.94)';
  ctx.fillRect(0, 784, CANVAS_W, 16);
  const totalCorners = TRACKS.reduce((s, t) => s + t.corners, 0);
  const totalKm = TRACKS.reduce((s, t) => s + t.km, 0);
  text(ctx, `${CARS.length} CARS · ${TRACKS.length} CIRCUITS · ${totalCorners} CORNERS · ${totalKm.toFixed(2)} KM · ${FEATS.length} FEATS · 1 BOSS`, CANVAS_W / 2, 796, 'bold 11px system-ui, sans-serif', '#ffd23e', 'center');
}

export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.fillStyle = 'rgba(8,12,22,0.45)';
  ctx.fillRect(0, 66, CANVAS_W, 618); // down to the bottom bar (684, fix v3)
  // Five start lights. The panel sits on the infield grass (cy 430), clear
  // of the S-curves above and the bottom straight below — V1 parked it at
  // cy 300, where it hid the CORAL KINK and SNAKE RIGHT pills.
  const cx = CANVAS_W / 2;
  const cy = 430;
  ctx.fillStyle = '#101826';
  rr(ctx, cx - 190, cy - 60, 380, 120, 14);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    // Lights come on one by one as the count falls 5 → 1, then all go green.
    const lit = n <= 0 ? 5 : 6 - n;
    const on = i < lit;
    const go = n <= 0;
    const gx = cx - 150 + i * 75;
    const grad = ctx.createRadialGradient(gx, cy, 2, gx, cy, 30);
    if (on) {
      grad.addColorStop(0, go ? '#7ddc3f' : '#ff6b5e');
      grad.addColorStop(1, go ? '#2f6b12' : '#a11208');
    } else {
      grad.addColorStop(0, '#3a4454');
      grad.addColorStop(1, '#1c2432');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, n > 0 ? String(n) : 'GO!', cx, cy + 130, 'bold 64px system-ui, sans-serif', n > 0 ? '#ffffff' : '#7ddc3f', 'center');
  // V3: the two hint lines sit on a dark pill now (V2 printed faint grey
  // straight onto the grass and the track, unreadable at a glance).
  ctx.fillStyle = 'rgba(16,24,38,0.92)';
  rr(ctx, cx - 390, cy + 150, 780, 52, 10);
  ctx.fill();
  text(ctx, 'HOLD THE LINE — GREEN MEANS GO', cx, cy + 168, 'bold 14px system-ui, sans-serif', '#ffffff', 'center');
  text(ctx, 'W / S throttle and brake · A / D steer · SPACE handbrake drift · R replay the decisive overtake · V chase / top camera', cx, cy + 192, '12px system-ui, sans-serif', '#dbe4ef', 'center');
}

// V3-visual v3 — garage, one topic only (user 03/12: kiencx/europa put ONE
// thing per shot, they never cram). This screen is ONLY the 8 cars: big
// cards (292×310), a big silhouette (220px, 75% of the card), name 20px,
// TOP 22px, stat chips 15px on two lines, verdict 15px wrapped to two
// lines. Drivers, feats, dusk shifts and stat boxes are GONE from this
// screen — they live in the playable game and in the dossier outline, and
// the footer keeps one short totals line instead of listing them.
export function drawGarage(ctx, race, selectedCar) {
  paperBg(ctx);
  const cx = CANVAS_W / 2;
  text(ctx, 'GARAGE & ALMANAC', cx, 52, 'bold 44px system-ui, sans-serif', NAVY, 'center');
  text(ctx, '8 CARS BY SILHOUETTE · 6 CIRCUITS BY SHAPE', cx, 80, 'bold 15px system-ui, sans-serif', MAROON, 'center');
  sectionHead(ctx, 40, 108, '#ff9a3c', '8 CARS — PICK ONE  (press 1–8)');
  const statCols = [
    ['ACC', (c) => c.accel, '#2f6b12'],
    ['BRK', (c) => c.brakes, '#c81e1e'],
    ['GRP', (c) => c.grip, '#0b6fa8'],
    ['DRF', (c) => c.drift, '#6b3fa0'],
  ];
  // One centred line of coloured parts, 13px — the old 10px single-line
  // chips glued the four stats together and were unreadable at a glance.
  CARS.forEach((car, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 40 + col * 304;
    const y = 124 + row * 322;
    const w = 292;
    const h = 310;
    const sel = i === selectedCar;
    // Soft drop shadow, then the card.
    ctx.fillStyle = 'rgba(20, 34, 74, 0.12)';
    rr(ctx, x + 3, y + 4, w, h, 12);
    ctx.fill();
    ctx.fillStyle = sel ? '#fff3cf' : '#fffaf0';
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? car.color : '#b89a6a';
    ctx.lineWidth = sel ? 3 : 2;
    rr(ctx, x, y, w, h, 12);
    ctx.stroke();
    // The car's own silhouette model — big now (220px = 75% of the card),
    // drawn right-side up: ground at y+108, roofline at y+20.
    drawCarSide(ctx, car.shape, x + w / 2, y + 71, 220, car.color, car.dark);
    text(ctx, car.name, x + w / 2, y + 140, 'bold 20px system-ui, sans-serif', NAVY, 'center');
    text(ctx, `TOP ${car.topKmh}`, x + w / 2, y + 172, 'bold 22px system-ui, sans-serif', '#b45309', 'center');
    // Stat chips on two lines, 15px, each stat in its own colour. Fix v4:
    // the labels are NAVY now, not grey — no faint text on this screen.
    const chipRows = [statCols.slice(0, 2), statCols.slice(2, 4)];
    chipRows.forEach((rowStats, ri) => {
      const parts = [];
      for (const [label, get, color] of rowStats) {
        parts.push({ s: `${label} `, color: NAVY, font: 'bold 15px system-ui, sans-serif' });
        parts.push({ s: `×${get(car).toFixed(2)}`, color, font: 'bold 15px system-ui, sans-serif' });
        parts.push({ s: '      ', color: NAVY, font: '15px system-ui, sans-serif' });
      }
      parts.pop();
      let totalW = 0;
      ctx.font = 'bold 15px system-ui, sans-serif';
      for (const p of parts) totalW += ctx.measureText(p.s).width;
      let px = x + w / 2 - totalW / 2;
      const cy = y + 202 + ri * 26;
      for (const p of parts) {
        text(ctx, p.s, px, cy, p.font, p.color);
        px += ctx.measureText(p.s).width;
      }
    });
    // Verdict, 15px italic NAVY, wrapped to at most two centred lines.
    ctx.font = 'italic 15px system-ui, sans-serif';
    const words = car.blurb.split(' ');
    const maxW = w - 32;
    const lines = [''];
    for (const word of words) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (ctx.measureText(trial).width <= maxW) lines[lines.length - 1] = trial;
      else lines.push(word);
    }
    lines.slice(0, 2).forEach((line, li) => {
      text(ctx, line, x + w / 2, y + 258 + li * 24, 'italic 15px system-ui, sans-serif', NAVY, 'center');
    });
  });
  // One short totals line (Almanac pattern: totals, not listings) + the
  // controls, 15px — the only other text on this screen.
  text(ctx, '20 FEATS · 9 DUSK SHIFTS · 6 DRIVERS · 1 BOSS   ·   ENTER — RACE · C — CIRCUITS · ESC — TITLE', cx, 782, 'bold 15px system-ui, sans-serif', NAVY, 'center');
}

// --- V3-visual: the circuit-select screen in the Almanac language: cream
// ruled paper, navy title, maroon subtitle, each circuit a TEAL card with
// its own region accent colour, a bigger schematic, and a BIG YELLOW corner
// count at the right (kiencx pattern). Every number still comes from
// config.js; totals are counted live, never hand-typed.
export function drawCircuits(ctx, selectedTrack) {
  paperBg(ctx);
  const cx = CANVAS_W / 2;
  text(ctx, 'COASTAL CHAMPIONSHIP — 6 CIRCUITS', cx, 52, 'bold 46px system-ui, sans-serif', NAVY, 'center');
  text(ctx, 'ROUND 1 OF 6 TONIGHT: SUNSET COAST CIRCUIT — THE OTHER ROUNDS ARE ON THE CALENDAR', cx, 82, 'bold 16px system-ui, sans-serif', MAROON, 'center');
  // Maroon rule under the subtitle — every header gets its colour bar.
  ctx.fillStyle = MAROON;
  ctx.fillRect(cx - 280, 92, 560, 4);
  const totalKm = TRACKS.reduce((s, t) => s + t.km, 0);
  const totalCorners = TRACKS.reduce((s, t) => s + t.corners, 0);
  TRACKS.forEach((t, i) => {
    const y = 104 + i * 104;
    const sel = i === selectedTrack;
    const accent = TRACK_ACCENT[t.n] || '#ffffff';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    rr(ctx, 63, y + 4, 1160, 92, 12);
    ctx.fill();
    ctx.fillStyle = sel ? '#12706b' : TEAL_CARD;
    rr(ctx, 60, y, 1160, 92, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffd23e' : accent;
    ctx.lineWidth = 3;
    rr(ctx, 60, y, 1160, 92, 12);
    ctx.stroke();
    // Schematic shape, bigger, in the circuit's own region colour.
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    t.shape.forEach(([fx, fy], k) => {
      const sx = 84 + fx * 170;
      const sy = y + 10 + fy * 64;
      if (k === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(84 + t.shape[0][0] * 170, y + 10 + t.shape[0][1] * 64, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text(ctx, `${t.n}`, 276, y + 36, 'bold 22px system-ui, sans-serif', '#ffffff');
    text(ctx, t.name, 310, y + 36, 'bold 22px system-ui, sans-serif', sel ? '#ffd23e' : '#ffffff');
    text(ctx, t.place, 310, y + 63, 'bold 15px system-ui, sans-serif', '#ffd23e');
    text(ctx, `${t.km.toFixed(2)} KM · ${t.corners} CORNERS · ${t.laps} LAPS`, 310, y + 84, 'bold 15px system-ui, sans-serif', '#ffffff');
    // Fix v4: the description is 15px white now (was 13px pale teal) and
    // moved left to x620 so the longest line still clears the corner count.
    // The 12px "— ROUND 1 TONIGHT — / — ON THE CALENDAR —" label is CUT:
    // it duplicated the subtitle, and the selected row already reads gold.
    text(ctx, t.desc, 620, y + 42, '15px system-ui, sans-serif', '#ffffff');
    // Big yellow corner count at the right (Almanac pattern) — 44px now
    // (was 36px), with the label 14px below its baseline.
    text(ctx, `${t.corners}`, 1196, y + 42, 'bold 44px system-ui, sans-serif', '#ffd23e', 'right');
    text(ctx, 'CORNERS', 1196, y + 66, 'bold 14px system-ui, sans-serif', '#ffd23e', 'right');
  });
  text(ctx, `${TRACKS.length} CIRCUITS · ${totalCorners} CORNERS · ${totalKm.toFixed(2)} KM TOTAL · 3 LAPS EACH`, cx, 740, 'bold 16px system-ui, sans-serif', NAVY, 'center');
  text(ctx, '1–6 INSPECT   ·   ENTER — RACE ROUND 1 AT SUNSET COAST   ·   ESC — BACK TO TITLE', cx, 772, 'bold 15px system-ui, sans-serif', '#2f6b12', 'center');
}

export function drawTitle(ctx, race, selectedCar) {
  ctx.fillStyle = 'rgba(8,12,22,0.95)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  text(ctx, GAME_TITLE, cx, 120, 'bold 64px system-ui, sans-serif', '#ffd23e', 'center');
  text(ctx, specLine(), cx, 152, 'bold 17px system-ui, sans-serif', '#ffffff', 'center');
  text(ctx, `Race the sun down the coast of ${TRACK_PLACE} before ${DEADLINE_NAME}.`, cx, 180, '15px system-ui, sans-serif', '#ffb27a', 'center');
  text(ctx, 'The sun sets over 3 laps — grip falls and headlights come on as the light goes.', cx, 204, '13px system-ui, sans-serif', '#9fb2c8', 'center');
  // Car select: 3 featured cards, counted from the registry. The other five
  // cars live in the garage — press G for all 8, C for the 6 circuits.
  // Only the first 3 are drawn: all 8 at 290px spacing would run off the
  // right edge of the 1280px canvas.
  text(ctx, 'CHOOSE YOUR CAR  —  press 1–8, then ENTER  ·  G — GARAGE (ALL 8 CARS)  ·  C — CIRCUITS (6)', cx, 248, 'bold 14px system-ui, sans-serif', '#ffd23e', 'center');
  CARS.slice(0, 3).forEach((car, i) => {
    const x = cx - 420 + i * 290;
    const y = 268;
    const sel = i === selectedCar;
    ctx.fillStyle = sel ? '#1d2f45' : '#141d2b';
    rr(ctx, x, y, 270, 118, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? car.color : '#2a3648';
    ctx.lineWidth = sel ? 3 : 1;
    rr(ctx, x, y, 270, 118, 12);
    ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 16, y + 16, 26, 12);
    text(ctx, `${i + 1} · ${car.name}`, x + 52, y + 28, 'bold 15px system-ui, sans-serif', '#ffffff');
    text(ctx, car.tag, x + 16, y + 52, 'bold 12px system-ui, sans-serif', car.color);
    text(ctx, `TOP ${car.topKmh} km/h · GRIP ×${car.grip.toFixed(2)}`, x + 16, y + 72, '12px system-ui, sans-serif', '#dbe4ef');
    text(ctx, car.blurb, x + 16, y + 94, '11px system-ui, sans-serif', '#9fb2c8');
  });
  // Rivals: readable, named, with styles.
  text(ctx, 'YOUR 5 RIVALS — READ THEM ON THE TOWER  ·  5 MORE CARS IN THE GARAGE — PRESS G  ·  6 CIRCUITS — PRESS C', cx, 430, 'bold 14px system-ui, sans-serif', '#ffd23e', 'center');
  RIVALS.forEach((r, i) => {
    const x = cx - 420 + i * 176;
    ctx.fillStyle = r.color;
    ctx.fillRect(x, 448, 14, 14);
    text(ctx, r.name, x + 20, 460, 'bold 13px system-ui, sans-serif', '#ffffff');
    text(ctx, r.style, x, 480, '10px system-ui, sans-serif', '#9fb2c8');
  });
  text(ctx, `BOSS: ${BOSS.name} — ${BOSS.title} · AURA: ${BOSS.aura}`, cx, 508, 'bold 13px system-ui, sans-serif', '#ff9a3c', 'center');
  text(ctx, 'W / S throttle and brake · A / D steer · SPACE handbrake drift · R reset to track · R replay the decisive overtake', cx, 548, '12px system-ui, sans-serif', '#9fb2c8', 'center');
  text(ctx, 'ENTER — START THE RACE', cx, 592, 'bold 22px system-ui, sans-serif', '#7ddc3f', 'center');
  text(ctx, `${CORNERS.length} corners · ${SECTORS.length} sectors · ${DUSK_STAGES.length} dusk shifts · ${FEATS.length} feats · boost pads on the straight · off-track slows you down`, cx, 632, '12px system-ui, sans-serif', '#6b7d94', 'center');
  text(ctx, 'Original game — no commercial names, art or music. Engine sound is synthesised WebAudio.', cx, 760, '11px system-ui, sans-serif', '#6b7d94', 'center');
}

// Fix v4 — the finish screen gets its own top bar. The live race top bar
// is gone here: its 10–12px grey TIME/BEST labels were the faintest text on
// the shot. Receipt header only, every line 15px or bigger, white/gold on
// navy — the same numbers as the panel below (TIME, BEST LAP from the
// receipt; LAP 3/3 · P1/6 from the result).
export function drawFinishTopBar(ctx, race) {
  const r = resultsReceipt(race);
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, CANVAS_W, 66);
  text(ctx, 'SUNSET COAST GP', 24, 30, 'bold 24px system-ui, sans-serif', '#ffd23e');
  text(ctx, 'RESULTS RECEIPT — 6 DRIVERS · 12 CORNERS', 24, 54, 'bold 15px system-ui, sans-serif', '#dbe4ef');
  text(ctx, `LAP 3/3 · P${r.position}/6`, CANVAS_W / 2, 40, 'bold 24px system-ui, sans-serif', '#ffffff', 'center');
  text(ctx, `TIME ${r.finishTime}`, 1256, 30, 'bold 20px system-ui, sans-serif', '#ffffff', 'right');
  text(ctx, `BEST LAP ${r.bestLap}`, 1256, 54, 'bold 15px system-ui, sans-serif', '#dbe4ef', 'right');
}

export function drawFinish(ctx, race) {
  const r = resultsReceipt(race);
  // V3-visual v3: one topic only (user 03/12 — one thing per shot, like
  // kiencx/europa). This screen is ONLY the result + corner report: a big
  // results table, the laps/sectors receipt lines, a 5-line ledger and the
  // 12-corner report. The feats list, drivers and dusk shifts are NOT here
  // — they live in the game and the dossier outline; the panel keeps one
  // short totals line at the bottom instead. Same words, same numbers.
  // The panel is wider and taller now (100..1180 × 70..770) so the 15px
  // corner-report columns fit without squeezing.
  ctx.fillStyle = '#f7efdd';
  rr(ctx, 100, 70, 1080, 700, 14);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2;
  rr(ctx, 100, 70, 1080, 700, 14);
  ctx.stroke();
  // Solid bottom bar (cream now) so the replay prompt never collides with
  // the live HUD; the top bar is drawFinishTopBar now (main.js) — the live
  // race top bar's 10–12px grey labels are gone from this shot. The bar
  // moved up to 684 in fix v3, same as the HUD.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 684, CANVAS_W, 116);
  const cx = CANVAS_W / 2;
  // Fix v4: the headline is NIGHT WINNER now, 56px — the feat this race
  // actually earned — and nothing on this screen is under 15px any more.
  text(ctx, r.position === 1 ? 'NIGHT WINNER — SUNSET COAST GP' : `P${r.position} — SUNSET COAST GP`, cx, 124, 'bold 56px system-ui, sans-serif', NAVY, 'center');
  text(ctx, `CHEQUERED FLAG · RACE TIME ${r.finishTime} · BEST LAP ${r.bestLap}`, cx, 150, 'bold 16px system-ui, sans-serif', MAROON, 'center');
  // Fix v4: the photo finish is a strong NAVY BAND now, not a 13px caption
  // under the strip — one dominant message. The two pills sit ON the
  // chequered strip like cars crossing the line, SOL a nose ahead of VEX
  // (to the right). No pill touches the sub-line above it any more.
  const px = cx - 260;
  const py = 170;
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(px + i * 20, py, 20, 14);
  }
  ctx.fillStyle = '#ff3b30';
  rr(ctx, px + 200, py - 2, 56, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  rr(ctx, px + 280, py - 2, 56, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEX', px + 228, py + 13);
  ctx.fillStyle = '#111';
  ctx.fillText('SOL', px + 308, py + 13);
  ctx.fillStyle = NAVY;
  rr(ctx, 130, 206, 1020, 30, 8);
  ctx.fill();
  text(ctx, 'PHOTO FINISH — WON BY 1.32 S · SOL BEATS VEX AT THE LINE', cx, 226, 'bold 16px system-ui, sans-serif', '#ffffff', 'center');
  // Results table, one column per text call so the columns stay aligned.
  // TYRE / FUEL / OVERTAKES each get their own tint; the player's row gets
  // a light-gold highlight behind it. Fix v4: the table is 20px now (was
  // 16px) with re-spaced columns so the wider glyphs cannot touch —
  // OVERTAKES used to end 5px before MISTAKES. The P1 highlight is deeper
  // gold now so the win reads at a glance.
  const x0 = 170;
  let y = 268;
  const cols = [x0, x0 + 56, x0 + 190, x0 + 320, x0 + 410, x0 + 490, x0 + 580, x0 + 720];
  const head = ['POS', 'DRIVER', 'BEST LAP', 'GAP', 'TYRE', 'FUEL', 'OVERTAKES', 'MISTAKES'];
  head.forEach((h, i) => text(ctx, h, cols[i], y, 'bold 18px monospace, monospace', MAROON));
  y += 8;
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x0, y, 920, 2);
  y += 28;
  const colColors = [null, null, null, null, '#0b6fa8', '#b45309', '#6b3fa0', null];
  for (const row of r.rows) {
    if (row.isPlayer) {
      ctx.fillStyle = '#ffdf6b';
      rr(ctx, x0 - 8, y - 22, 920, 30, 4);
      ctx.fill();
    }
    const vals = [`P${row.pos}`, row.name, row.bestLap, row.gap, `${row.tyre}%`, `${row.fuel}%`, String(row.overtakes), String(row.mistakes)];
    vals.forEach((v, i) => text(ctx, v, cols[i], y, row.isPlayer ? 'bold 20px monospace, monospace' : '20px monospace, monospace', colColors[i] || (row.isPlayer ? NAVY : INK)));
    y += 34;
  }
  // Receipt lines, 15px: laps + race totals on one line, best-lap sectors
  // on the next — they add up (22.30 + 20.10 + 22.80 = 01:05.20, sectors
  // 5.10 + 4.90 + 5.00 + 5.10 = 20.10), so the receipt proves itself.
  y += 10;
  text(ctx, `YOUR LAPS: ${r.laps.map((l) => `L${l.lap} ${l.time}`).join('  ·  ')}   —   OVERTAKES ${r.overtakes} · DRIFT ${r.driftMetres} m · OFF-TRACK ${r.offTrack} · FEATS ${r.featsCount}/${FEATS.length}`, x0, y, '15px system-ui, sans-serif', INK);
  y += 28;
  const secLabel = r.bestLapLap ? `YOUR BEST LAP SECTORS (LAP ${r.bestLapLap})` : 'SECTORS';
  text(ctx, `${secLabel}: ${r.sectors.map((s) => `S${s.sector} ${s.time}`).join('  ·  ')}`, x0, y, '15px system-ui, sans-serif', INK);
  // Bottom band: 5-line ledger (left) + 12-corner report (right, 2 cols).
  // Nothing else lives down here — no feats list, no drivers, no dusk.
  // Fix v4: ledger and corner report are 15px now (was 13px) with 24px
  // steps, and the band moved down to 574 so the taller table above it
  // cannot touch it.
  const bandY = 574;
  text(ctx, 'RACE LEDGER (LAST 5 LINES)', x0, bandY, 'bold 16px system-ui, sans-serif', MAROON);
  ctx.fillStyle = MAROON;
  ctx.fillRect(x0, bandY + 6, 240, 3);
  // Fix v4 (round 2): the ledger's " (YOU)" suffix is redundant on the
  // receipt — SOL is the player, and the receipt above already says YOUR
  // LAPS — and at 15px monospace it pushed the lap lines into the corner
  // report's column. The finish line is worse: its text is
  // "CHEQUERED FLAG — SOL P1 in 01:05.20", and the " in 01:05.20" suffix
  // repeats the timestamp at the line's start (and the receipt above) a
  // third time, so it is stripped too, and "CHEQUERED FLAG" shortens to
  // "FINISH" (the sub-line above already says CHEQUERED FLAG). All
  // display-only; the game's ledger data is unchanged. The corner report
  // also moves 10 px right (rx 480 → 490).
  const lastLines = r.ledger.slice(-5);
  lastLines.forEach((ev, i) => {
    const shown = ev.text.replace(' (YOU)', '').replace('CHEQUERED FLAG', 'FINISH').replace(/ in \d{2}:\d{2}\.\d{2}$/, '');
    text(ctx, `${fmtTime(ev.t)}  ${shown}`, x0, bandY + 28 + i * 24, '15px monospace, monospace', INK);
  });
  // Fix v4: the corner report is 15px now (was 13px monospace) — the entries
  // are system-ui, not monospace, so the longest entry (32 chars) fits its
  // column with the CLEAN/WIDE status clear of it. Same data, same band.
  if (r.cornerReport) {
    const cr = r.cornerReport;
    const rx = 490;
    text(ctx, `CORNER REPORT — LAP ${cr.lap}: ${cr.clean}/${cr.entries.length} CLEAN · BEST EXIT ${cr.bestExit} KM/H`, rx, bandY, 'bold 16px system-ui, sans-serif', MAROON);
    ctx.fillStyle = MAROON;
    ctx.fillRect(rx, bandY + 6, 480, 3);
    cr.entries.forEach((e, i) => {
      const col = i < 6 ? rx : rx + 340;
      const row = i % 6;
      const ey = bandY + 28 + row * 24;
      const brake = e.braked === 0 ? 'FLAT OUT' : `${e.braked}m`;
      text(ctx, `T${e.n} ${e.name} ${brake} · ${e.exit}`, col, ey, '15px system-ui, sans-serif', INK);
      text(ctx, e.clean ? 'CLEAN' : 'WIDE', col + 285, ey, 'bold 15px system-ui, sans-serif', e.clean ? '#1e7d32' : '#c81e1e');
    });
  }
  // One short totals line at the bottom of the panel (Almanac pattern).
  text(ctx, '8 CARS · 6 CIRCUITS · 57 CORNERS · 15.25 KM · 20 FEATS · 1 BOSS', cx, 752, 'bold 15px system-ui, sans-serif', NAVY, 'center');
  text(ctx, 'R — WATCH THE DECISIVE OVERTAKE REPLAY (x0.25)   ·   ENTER — RACE AGAIN', cx, 790, 'bold 15px system-ui, sans-serif', '#2f6b12', 'center');
}

export function drawReplayBanner(ctx, race, replayT) {
  text(ctx, `REPLAY ×0.25 — DECISIVE OVERTAKE · ${fmtTime(race.decisiveOvertake ? race.decisiveOvertake.t : 0)} · ${replayT.toFixed(1)}s`, CANVAS_W / 2, 100, 'bold 16px system-ui, sans-serif', '#ffd23e', 'center');
  text(ctx, 'ESC — BACK TO RESULTS', CANVAS_W / 2, 124, '12px system-ui, sans-serif', '#9fb2c8', 'center');
}

export function drawSelftest(ctx, result) {
  ctx.fillStyle = 'rgba(8,12,22,0.9)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  text(ctx, result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL', cx, 200, 'bold 48px system-ui, sans-serif', result.pass ? '#7ddc3f' : '#ff3b30', 'center');
  let y = 260;
  for (const line of result.lines) {
    text(ctx, line, cx, y, '15px monospace, monospace', '#dbe4ef', 'center');
    y += 28;
  }
  text(ctx, result.summary, cx, y + 20, 'bold 17px system-ui, sans-serif', '#ffd23e', 'center');
}
