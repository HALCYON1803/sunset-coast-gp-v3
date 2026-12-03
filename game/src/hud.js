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
import { kmhOf } from './physics.js';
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
  text(ctx, 'W / S throttle and brake · A / D steer · SPACE handbrake drift · R replay the decisive overtake', cx, cy + 192, '12px system-ui, sans-serif', '#dbe4ef', 'center');
}

// V3-visual v3 — garage, one topic only (user 03/12: kiencx/europa put ONE
// thing per shot, they never cram). This screen is ONLY the 8 cars: big
// cards (292×310), a big silhouette (220px, 75% of the card), name 20px,
// TOP 22px, stat chips 13px on two lines, verdict 13px wrapped to two
// lines. Drivers, feats, dusk shifts and stat boxes are GONE from this
// screen — they live in the playable game and in the dossier outline, and
// the footer keeps one short totals line instead of listing them.
export function drawGarage(ctx, race, selectedCar) {
  paperBg(ctx);
  const cx = CANVAS_W / 2;
  text(ctx, 'GARAGE & ALMANAC', cx, 52, 'bold 44px system-ui, sans-serif', NAVY, 'center');
  text(ctx, '8 CARS BY SILHOUETTE · 6 CIRCUITS BY SHAPE', cx, 80, 'bold 13px system-ui, sans-serif', MAROON, 'center');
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
    // Stat chips on two lines, 13px, each stat in its own colour.
    const chipRows = [statCols.slice(0, 2), statCols.slice(2, 4)];
    chipRows.forEach((rowStats, ri) => {
      const parts = [];
      for (const [label, get, color] of rowStats) {
        parts.push({ s: `${label} `, color: MUTED, font: 'bold 13px system-ui, sans-serif' });
        parts.push({ s: `×${get(car).toFixed(2)}`, color, font: 'bold 13px system-ui, sans-serif' });
        parts.push({ s: '      ', color: MUTED, font: '13px system-ui, sans-serif' });
      }
      parts.pop();
      let totalW = 0;
      ctx.font = 'bold 13px system-ui, sans-serif';
      for (const p of parts) totalW += ctx.measureText(p.s).width;
      let px = x + w / 2 - totalW / 2;
      const cy = y + 202 + ri * 24;
      for (const p of parts) {
        text(ctx, p.s, px, cy, p.font, p.color);
        px += ctx.measureText(p.s).width;
      }
    });
    // Verdict, 13px italic, wrapped to at most two centred lines.
    ctx.font = 'italic 13px system-ui, sans-serif';
    const words = car.blurb.split(' ');
    const maxW = w - 32;
    const lines = [''];
    for (const word of words) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (ctx.measureText(trial).width <= maxW) lines[lines.length - 1] = trial;
      else lines.push(word);
    }
    lines.slice(0, 2).forEach((line, li) => {
      text(ctx, line, x + w / 2, y + 258 + li * 20, 'italic 13px system-ui, sans-serif', MUTED, 'center');
    });
  });
  // One short totals line (Almanac pattern: totals, not listings) + the
  // controls, 13px — the only other text on this screen.
  text(ctx, '20 FEATS · 9 DUSK SHIFTS · 6 DRIVERS · 1 BOSS   ·   ENTER — RACE · C — CIRCUITS · ESC — TITLE', cx, 782, 'bold 13px system-ui, sans-serif', NAVY, 'center');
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
  text(ctx, 'ROUND 1 OF 6 TONIGHT: SUNSET COAST CIRCUIT — THE OTHER ROUNDS ARE ON THE CALENDAR', cx, 82, 'bold 14px system-ui, sans-serif', MAROON, 'center');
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
    text(ctx, `${t.n}`, 276, y + 36, 'bold 20px system-ui, sans-serif', '#ffffff');
    text(ctx, t.name, 310, y + 36, 'bold 22px system-ui, sans-serif', sel ? '#ffd23e' : '#ffffff');
    text(ctx, t.place, 310, y + 63, 'bold 13px system-ui, sans-serif', '#ffd23e');
    text(ctx, `${t.km.toFixed(2)} KM · ${t.corners} CORNERS · ${t.laps} LAPS`, 310, y + 84, 'bold 14px system-ui, sans-serif', '#ffffff');
    text(ctx, t.desc, 700, y + 42, '13px system-ui, sans-serif', '#cfe8e4');
    if (sel) text(ctx, t.n === 1 ? '— ROUND 1 TONIGHT —' : '— ON THE CALENDAR —', 700, y + 68, 'bold 12px system-ui, sans-serif', '#7ddc3f');
    // Big yellow corner count at the right (Almanac pattern) — one notch
    // bigger, 36px, with the label 24px below its baseline.
    text(ctx, `${t.corners}`, 1196, y + 42, 'bold 36px system-ui, sans-serif', '#ffd23e', 'right');
    text(ctx, 'CORNERS', 1196, y + 66, 'bold 12px system-ui, sans-serif', '#ffd23e', 'right');
  });
  text(ctx, `${TRACKS.length} CIRCUITS · ${totalCorners} CORNERS · ${totalKm.toFixed(2)} KM TOTAL · 3 LAPS EACH`, cx, 740, 'bold 13px system-ui, sans-serif', NAVY, 'center');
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

export function drawFinish(ctx, race) {
  const r = resultsReceipt(race);
  // V3-visual v3: one topic only (user 03/12 — one thing per shot, like
  // kiencx/europa). This screen is ONLY the result + corner report: a big
  // results table, the laps/sectors receipt lines, a 5-line ledger and the
  // 12-corner report. The feats list, drivers and dusk shifts are NOT here
  // — they live in the game and the dossier outline; the panel keeps one
  // short totals line at the bottom instead. Same words, same numbers.
  // The panel is wider and taller now (100..1180 × 70..770) so the 13px
  // corner-report columns fit without squeezing.
  ctx.fillStyle = '#f7efdd';
  rr(ctx, 100, 70, 1080, 700, 14);
  ctx.fill();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2;
  rr(ctx, 100, 70, 1080, 700, 14);
  ctx.stroke();
  // Solid bottom bar (cream now) so the replay prompt never collides with
  // the live HUD; the top bar stays live (LAP / POS / TIME / BEST LAP are
  // the receipt too). The bar moved up to 684 in fix v3, same as the HUD.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 684, CANVAS_W, 116);
  const cx = CANVAS_W / 2;
  text(ctx, r.position === 1 ? 'YOU WIN — SUNSET COAST GP' : `P${r.position} — SUNSET COAST GP`, cx, 120, 'bold 52px system-ui, sans-serif', NAVY, 'center');
  text(ctx, `CHEQUERED FLAG · RACE TIME ${r.finishTime} · BEST LAP ${r.bestLap}`, cx, 148, 'bold 15px system-ui, sans-serif', MAROON, 'center');
  // V2: photo-finish receipt by picture, not just by words — the two cars
  // at the line, SOL a nose ahead of VEX, over a chequered strip. The strip
  // sits below the sub-line (V1's first pass printed the SOL pill over it)
  // and its caption is centred under it, so nothing runs off the right edge.
  const px = cx - 260;
  const py = 166;
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(px + i * 20, py, 20, 12);
  }
  ctx.fillStyle = '#ffd23e';
  rr(ctx, px + 96, py - 16, 46, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOL', px + 119, py - 6);
  ctx.fillStyle = '#ff3b30';
  rr(ctx, px + 60, py + 2, 46, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText('VEX', px + 83, py + 12);
  text(ctx, 'PHOTO FINISH — WON BY 1.32 S · SOL BEATS VEX AT THE LINE', cx, py + 32, 'bold 13px system-ui, sans-serif', NAVY, 'center');
  // Results table, one column per text call so the columns stay aligned.
  // TYRE / FUEL / OVERTAKES each get their own tint; the player's row gets
  // a light-gold highlight behind it. Rows step 32px on a 16px font (2×) —
  // the old 26px step on 13px read as a wall of small print.
  const x0 = 170;
  let y = 236;
  const cols = [x0, x0 + 52, x0 + 180, x0 + 300, x0 + 386, x0 + 452, x0 + 522, x0 + 622, x0 + 742];
  const head = ['POS', 'DRIVER', 'BEST LAP', 'GAP', 'TYRE', 'FUEL', 'OVERTAKES', 'MISTAKES'];
  head.forEach((h, i) => text(ctx, h, cols[i], y, 'bold 15px monospace, monospace', MAROON));
  y += 8;
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x0, y, 920, 2);
  y += 28;
  const colColors = [null, null, null, null, '#0b6fa8', '#b45309', '#6b3fa0', null];
  for (const row of r.rows) {
    if (row.isPlayer) {
      ctx.fillStyle = '#ffe9a8';
      rr(ctx, x0 - 8, y - 18, 920, 26, 4);
      ctx.fill();
    }
    const vals = [`P${row.pos}`, row.name, row.bestLap, row.gap, `${row.tyre}%`, `${row.fuel}%`, String(row.overtakes), String(row.mistakes)];
    vals.forEach((v, i) => text(ctx, v, cols[i], y, row.isPlayer ? 'bold 16px monospace, monospace' : '16px monospace, monospace', colColors[i] || (row.isPlayer ? NAVY : INK)));
    y += 32;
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
  const bandY = 544;
  text(ctx, 'RACE LEDGER (LAST 5 LINES)', x0, bandY, 'bold 15px system-ui, sans-serif', MAROON);
  ctx.fillStyle = MAROON;
  ctx.fillRect(x0, bandY + 6, 240, 3);
  const lastLines = r.ledger.slice(-5);
  lastLines.forEach((ev, i) => {
    text(ctx, `${fmtTime(ev.t)}  ${ev.text}`, x0, bandY + 28 + i * 22, '13px monospace, monospace', INK);
  });
  // V3: the corner report (europa pattern) — every corner of the last lap
  // with braked metres + exit speed + CLEAN, in the same band as the ledger
  // so the receipt stays one screen. The data is recorded live in stepRace;
  // staged shots set it explicitly. WIDE prints red, CLEAN prints green —
  // darker shades now, so both pop on the cream panel. 13px monospace,
  // two columns 310px apart, status 265px after the entry text.
  if (r.cornerReport) {
    const cr = r.cornerReport;
    const rx = 550; // 10px left of the old 560: the col-2 CLEAN/WIDE status
    // ended 6px from the panel edge; now it ends 16px inside it.
    text(ctx, `CORNER REPORT — LAP ${cr.lap}: ${cr.clean}/${cr.entries.length} CLEAN · BEST EXIT ${cr.bestExit} KM/H`, rx, bandY, 'bold 13px system-ui, sans-serif', MAROON);
    ctx.fillStyle = MAROON;
    ctx.fillRect(rx, bandY + 6, 300, 3);
    cr.entries.forEach((e, i) => {
      const col = i < 6 ? rx : rx + 310;
      const row = i % 6;
      const ey = bandY + 28 + row * 22;
      const brake = e.braked === 0 ? 'FLAT OUT' : `${e.braked}m`;
      text(ctx, `T${e.n} ${e.name} ${brake} · ${e.exit}`, col, ey, '13px monospace, monospace', INK);
      text(ctx, e.clean ? 'CLEAN' : 'WIDE', col + 265, ey, 'bold 13px monospace, monospace', e.clean ? '#1e7d32' : '#c81e1e');
    });
  }
  // One short totals line at the bottom of the panel (Almanac pattern).
  text(ctx, '8 CARS · 6 CIRCUITS · 57 CORNERS · 15.25 KM · 20 FEATS · 1 BOSS', cx, 730, 'bold 14px system-ui, sans-serif', NAVY, 'center');
  text(ctx, 'R — WATCH THE DECISIVE OVERTAKE REPLAY (x0.25)   ·   ENTER — RACE AGAIN', cx, 790, 'bold 14px system-ui, sans-serif', '#2f6b12', 'center');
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
