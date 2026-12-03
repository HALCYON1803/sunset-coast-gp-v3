// config.js — the ONE registry every screen reads from.
// Cars, rivals (plus the boss), corners, sectors, dusk stages, feats and the
// track shape. The title screen counts its own content from these tables,
// so every number in the title is verifiable here — nothing is hand-typed
// twice. V2 adds the boss (VEX) and feat groups for the garage almanac.
export const GAME_TITLE = 'SUNSET COAST GP';
export const TRACK_NAME = 'Sunset Coast Circuit';
export const TRACK_PLACE = 'Marina del Sol Coast';
export const DEADLINE_NAME = 'LAST LIGHT';
export const LAPS = 3;
export const PLAYER_NAME = 'SOL';
export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const STEP = 1 / 60;
export const PX_PER_KMH = 0.9; // px/s per km/h of displayed speed
export const ROAD_HALF = 34;
export const GRID_SPOTS = 6;

// --- The eight selectable cars: Grip / Balanced / Speed / Spray / Light /
// Tide / Reef / Jetty. Five numbers each: the garage table prints all five,
// with a verdict. V3 adds five cars (europa pattern: a real garage, not a
// three-car teaser) — all names are ours, none overlap the rivals' birds.
// shape: silhouette archetype — each car has its own drawn model in
// carshape.js, inspired by classic race-car archetypes (our own drawing,
// no commercial names). Registry lives here, in this one place.
// Fix v6: COASTAL GRIP (the player car, SOL) is HOT PINK #ff2e7e now —
// the user asked for pink ("màu đỏ cũng đc", so vivid red is the fallback
// if pink ever sinks into the dusk sky; it pops on the dark asphalt, so
// pink stays). The colour flows from this one entry to the tower chip, the
// minimap dot, the garage silhouette and the top-down car — nothing else
// hard-codes it. Numbers are untouched.
export const CARS = [
  { id: 'grip', name: 'COASTAL GRIP', tag: 'GRIP', color: '#ff2e7e', dark: '#8f0f45',
    topKmh: 178, accel: 1.18, brakes: 1.15, grip: 1.16, drift: 0.85, handling: 1.22,
    shape: 'rally',
    blurb: 'Sticks to the cliff line. Forgiving in the dark.' },
  { id: 'balanced', name: 'SUNSET BALANCED', tag: 'BALANCED', color: '#ffd23e', dark: '#a87e00',
    topKmh: 192, accel: 1.0, brakes: 1.0, grip: 1.0, drift: 1.0, handling: 1.0,
    shape: 'sedan',
    blurb: 'Even everywhere. The honest racing car.' },
  { id: 'speed', name: 'DUSK SPEED', tag: 'SPEED', color: '#ff5a7a', dark: '#a1122f',
    topKmh: 208, accel: 0.88, brakes: 0.92, grip: 0.9, drift: 1.12, handling: 0.88,
    shape: 'lowgt',
    blurb: 'Fastest on the straight. Loose when the light goes.' },
  { id: 'spray', name: 'SALT SPRAY', tag: 'SPRAY', color: '#7ddc3f', dark: '#2f6b12',
    topKmh: 182, accel: 1.05, brakes: 1.08, grip: 1.1, drift: 0.95, handling: 1.1,
    shape: 'roadster',
    blurb: 'Soft on the tyres. Quick out of slow corners.' },
  { id: 'light', name: 'HARBOUR LIGHT', tag: 'LIGHT', color: '#ff9a3c', dark: '#7a4a00',
    topKmh: 196, accel: 0.98, brakes: 1.12, grip: 0.98, drift: 0.9, handling: 1.05,
    shape: 'truck',
    blurb: 'Stops latest into the hairpin. Steady everywhere.' },
  { id: 'tide', name: 'NIGHT TIDE', tag: 'TIDE', color: '#b388ff', dark: '#4d2a99',
    topKmh: 211, accel: 0.86, brakes: 0.9, grip: 0.88, drift: 1.15, handling: 0.86,
    shape: 'openwheel',
    blurb: 'The fastest car here. A handful after dark.' },
  { id: 'reef', name: 'CORAL REEF', tag: 'REEF', color: '#ff7a9e', dark: '#7a1f38',
    topKmh: 188, accel: 1.02, brakes: 0.96, grip: 0.94, drift: 1.22, handling: 1.12,
    shape: 'groupb',
    blurb: 'Slides on demand. Drift metres come cheap.' },
  { id: 'jetty', name: 'JETTY RUNNER', tag: 'JETTY', color: '#5cd6d6', dark: '#0b5f55',
    topKmh: 190, accel: 1.08, brakes: 1.0, grip: 1.02, drift: 1.05, handling: 1.08,
    shape: 'longgt',
    blurb: 'Launches hard off the line. Loves the straights.' },
];

// --- The 6 circuits of the Coastal Championship. Round 1 of 6, tonight, is
// Sunset Coast Circuit — the other five are on the calendar with their own
// length, corner count and laps. Lengths share the main track's scale
// (1 px = 1 m: the home circuit measures 2.52 km on its own spline).
// Total: 57 corners across 6 circuits, 15.25 km. Shapes are schematics
// (normalised 0..1 polylines) drawn on the circuit-select screen.
export const TRACKS = [
  { n: 1, name: 'SUNSET COAST CIRCUIT', place: 'MARINA DEL SOL COAST', km: 2.52, corners: 12, laps: 3,
    desc: 'Race the sun down the coast. The home track — round 1 tonight.',
    shape: [[0.15, 0.8], [0.45, 0.85], [0.75, 0.82], [0.9, 0.7], [0.88, 0.45], [0.75, 0.3], [0.6, 0.35], [0.45, 0.25], [0.3, 0.3], [0.15, 0.45]] },
  { n: 2, name: 'CLIFF TOP LOOP', place: 'CLIFF TOP', km: 2.18, corners: 9, laps: 3,
    desc: 'Hairpins above the sea. Brake late, regret it.',
    shape: [[0.2, 0.3], [0.5, 0.2], [0.8, 0.3], [0.85, 0.6], [0.5, 0.8], [0.15, 0.6]] },
  { n: 3, name: 'HARBOUR HOOK', place: 'HARBOUR', km: 2.64, corners: 8, laps: 3,
    desc: 'Slow kink, fast exit. The hook bites back.',
    shape: [[0.2, 0.7], [0.2, 0.3], [0.5, 0.2], [0.8, 0.3], [0.8, 0.6], [0.55, 0.65], [0.5, 0.45]] },
  { n: 4, name: 'DUNE DIP RUN', place: 'DUNES', km: 2.91, corners: 10, laps: 3,
    desc: 'The car goes light over the dip. Hold on.',
    shape: [[0.15, 0.4], [0.4, 0.25], [0.6, 0.45], [0.8, 0.3], [0.85, 0.6], [0.5, 0.75], [0.2, 0.65]] },
  { n: 5, name: 'JETTY SPRINT', place: 'FRONT STRAIGHT', km: 1.95, corners: 7, laps: 3,
    desc: 'Short, flat, unforgiving. No place to hide.',
    shape: [[0.15, 0.5], [0.85, 0.5], [0.85, 0.65], [0.15, 0.65]] },
  { n: 6, name: 'SNAKE PASS', place: 'THE S-CURVES', km: 3.05, corners: 11, laps: 3,
    desc: 'The S-curves, twice. Rhythm wins here.',
    shape: [[0.15, 0.3], [0.4, 0.25], [0.55, 0.5], [0.75, 0.45], [0.85, 0.7], [0.5, 0.75], [0.2, 0.7]] },
];

// --- The five named rivals. Each has a readable style + a mood ladder. ---
// Rivals also drive their own silhouette model (same archetype registry as
// the garage cars — the track cars must match their garage silhouettes).
export const RIVALS = [
  { id: 'vex', name: 'VEX', color: '#ff3b30', dark: '#7a0d08', style: 'HUNTS THE INSIDE LINE',
    skill: 0.985, aggression: 0.92, lateBrake: 1.12, mistake: 0.010, shape: 'lowgt', blurb: 'Dives inside every hairpin.' },
  { id: 'mara', name: 'MARA', color: '#ff9500', dark: '#7a4a00', style: 'BRAKES LATE, EVERY TIME',
    skill: 0.965, aggression: 0.85, lateBrake: 1.22, mistake: 0.016, shape: 'groupb', blurb: 'Out-brakes herself into Turn 2.' },
  { id: 'juno', name: 'JUNO', color: '#34d1bf', dark: '#0b5f55', style: 'SMOOTH, NEVER RATTLED',
    skill: 0.95, aggression: 0.55, lateBrake: 0.98, mistake: 0.006, shape: 'sedan', blurb: 'Metronome pace, lap after lap.' },
  { id: 'kai', name: 'KAI', color: '#b388ff', dark: '#4d2a99', style: 'WAITS, THEN POUNCES',
    skill: 0.93, aggression: 0.7, lateBrake: 1.05, mistake: 0.012, shape: 'roadster', blurb: 'Sits in your slipstream, then goes.' },
  { id: 'orin', name: 'ORIN', color: '#7ddc3f', dark: '#2f6b12', style: 'DEFENDS THE LINE',
    skill: 0.905, aggression: 0.45, lateBrake: 0.94, mistake: 0.008, shape: 'truck', blurb: 'Hard to pass, easy to follow.' },
];

// Mood ladder every rival shows on the position tower: readable intent.
export const MOODS = ['CALM', 'PRESSING', 'HUNTING', 'DESPERATE'];
export const MOOD_COLORS = ['#7ddc3f', '#ffd23e', '#ff9500', '#ff3b30'];

// --- The boss: VEX is not just the fastest rival. He has a title, an aura
// with a number, a counter-play, and a line of dialogue — all visible on the
// race frame. One boss, counted in the title. ---
export const BOSS = {
  rivalId: 'vex', name: 'VEX', title: 'THE DESPERATE LEADER',
  aura: 'WITHIN 1 S BEHIND YOU: +5% GRIP',
  counter: 'DROP BACK, THEN DRAFT PAST ON THE STRAIGHT',
  quote: 'The inside is mine. Come and take it.',
  phase: 'PHASE 1 OF 1 · HUNTS THE INSIDE LINE',
};

// --- The 12 named corners of Sunset Coast Circuit (arc fraction 0..1). ---
export const CORNERS = [
  { n: 1, name: 'SUNSET STRAIGHT', at: 0.00, par: 208, note: 'Flat out. Boost pads live here.' },
  { n: 2, name: 'CLIFF HAIRPIN', at: 0.40, par: 62, note: 'Brake at the red boards. Inside line wins.' },
  { n: 3, name: 'GULL SWEEP', at: 0.48, par: 148, note: 'Long right-hander, hug the sea wall.' },
  { n: 4, name: 'SNAKE LEFT', at: 0.54, par: 118, note: 'First of the S. Early turn-in.' },
  { n: 5, name: 'SNAKE RIGHT', at: 0.59, par: 112, note: 'Second of the S. Do not lift twice.' },
  { n: 6, name: 'PALM ESS', at: 0.65, par: 126, note: 'Quick left-right past the palms.' },
  { n: 7, name: 'CORAL KINK', at: 0.71, par: 168, note: 'Flat if you trust it. Most do not.' },
  { n: 8, name: 'LIGHTHOUSE BEND', at: 0.765, par: 96, note: 'Blind entry. Brake before you see it.' },
  { n: 9, name: 'DUNE DIP', at: 0.82, par: 138, note: 'Dips downhill. Car goes light.' },
  { n: 10, name: 'HARBOUR KINK', at: 0.87, par: 158, note: 'Short lift, then back on the power.' },
  { n: 11, name: 'JETTY TURN', at: 0.91, par: 88, note: 'Slow left onto the front straight.' },
  { n: 12, name: 'HOME STRAIGHT', at: 0.96, par: 204, note: 'Draft the car ahead. Last light ahead.' },
];

// --- The 4 sectors (quarters of a lap), each timed separately. ---
export const SECTORS = [
  { n: 1, name: 'S1 SUNSET', from: 0.00, to: 0.25 },
  { n: 2, name: 'S2 CLIFF', from: 0.25, to: 0.50 },
  { n: 3, name: 'S3 SNAKES', from: 0.50, to: 0.75 },
  { n: 4, name: 'S4 LIGHTHOUSE', from: 0.75, to: 1.00 },
];

// --- The 9 DUSK shifts: the sun sets over the 3 laps. Light, grip and
// visibility change with it — the clock is the twist, not a widget. ---
// Last light (stage 7, sun gone) arrives at 2/3 of the race: the cover frame
// at 00:30.40 of a 01:05.20 race reads LAST LIGHT IN 0:13 (43.5 − 30.4).
export const DUSK_STAGES = [
  { n: 1, name: 'GOLDEN HOUR', sky: '#ff9a3c', sea: '#2a7fa8', light: 1.00, grip: 1.00, sun: 0.92, vis: 1.00 },
  { n: 2, name: 'LOW SUN', sky: '#ff7a2e', sea: '#256d94', light: 0.94, grip: 1.00, sun: 0.78, vis: 1.00 },
  { n: 3, name: 'LONG SHADOWS', sky: '#f25c3d', sea: '#1f5f86', light: 0.88, grip: 0.99, sun: 0.62, vis: 0.98 },
  { n: 4, name: 'FIRST DUSK', sky: '#d94a6e', sea: '#1c5278', light: 0.80, grip: 0.98, sun: 0.46, vis: 0.95 },
  { n: 5, name: 'ORANGE BAND', sky: '#b8447c', sea: '#1a4a6e', light: 0.72, grip: 0.97, sun: 0.30, vis: 0.90 },
  { n: 6, name: 'PURPLE HOUR', sky: '#8a4a8c', sea: '#183f63', light: 0.63, grip: 0.96, sun: 0.16, vis: 0.82 },
  { n: 7, name: 'LAST LIGHT', sky: '#5a3a7a', sea: '#143453', light: 0.54, grip: 0.95, sun: 0.05, vis: 0.72 },
  { n: 8, name: 'HEADLIGHTS', sky: '#332a5e', sea: '#102a46', light: 0.45, grip: 0.94, sun: 0.00, vis: 0.60 },
  { n: 9, name: 'NIGHT', sky: '#1d2142', sea: '#0c2138', light: 0.38, grip: 0.93, sun: 0.00, vis: 0.52 },
];

// --- 20 feats in 4 groups of 5, awarded live and listed on the results
// receipt. The garage almanac prints the groups; the math is 4 × 5 = 20.
// Two win feats are mutually exclusive by design: SUNSET WINNER only counts
// when the flag falls before last light (stage < 7); NIGHT WINNER only when
// the race ends in the dark (stage >= 7). A P6 start can never earn
// POLE SITTER in the same race it earns COMEBACK — the staged results list
// only feats the staged race actually earned. ---
export const FEAT_GROUPS = ['RACE', 'DRIFT', 'DUSK', 'SKILL'];
export const FEATS = [
  { id: 'first-overtake', name: 'FIRST BLOOD', desc: 'Make your first overtake', group: 'RACE' },
  { id: 'holeshot', name: 'HOLESHOT', desc: 'Lead into Turn 2 from the grid', group: 'RACE' },
  { id: 'p3', name: 'PODIUM', desc: 'Finish on the podium', group: 'RACE' },
  { id: 'overtake-5', name: 'FIVE ALIVE', desc: 'Make 5 overtakes in one race', group: 'RACE' },
  { id: 'full-house', name: 'FULL HOUSE', desc: 'Overtake all 5 rivals in one race', group: 'RACE' },
  { id: 'drift-100', name: 'SMOKE SIGNAL', desc: 'Drift 100 m in one lap', group: 'DRIFT' },
  { id: 'drift-300', name: 'COASTAL DRIFTER', desc: 'Drift 300 m in one race', group: 'DRIFT' },
  { id: 'late-brake', name: 'LATE BRAKER', desc: 'Out-brake a rival into the hairpin', group: 'DRIFT' },
  { id: 'slipstream', name: 'SLIPSTREAM', desc: 'Draft a rival for 3 s', group: 'DRIFT' },
  { id: 'boost-pad', name: 'PAD RUNNER', desc: 'Hit both boost pads in one lap', group: 'DRIFT' },
  { id: 'win', name: 'SUNSET WINNER', desc: 'Win before last light', group: 'DUSK' },
  { id: 'win-night', name: 'NIGHT WINNER', desc: 'Win the race in the dark', group: 'DUSK' },
  { id: 'dusk-master', name: 'DUSK MASTER', desc: 'Lead a lap after Last Light', group: 'DUSK' },
  { id: 'clean-lap', name: 'CLEAN LAP', desc: 'A lap with no off-track moment', group: 'DUSK' },
  { id: 'no-mistake', name: 'FAULTLESS', desc: 'Finish with zero off-track moments', group: 'DUSK' },
  { id: 'best-lap', name: 'PURPLE SECTOR', desc: 'Set the fastest lap of the race', group: 'SKILL' },
  { id: 'hat-trick', name: 'HAT-TRICK', desc: 'Fastest lap in all 3 sectors of a lap', group: 'SKILL' },
  { id: 'photo-finish', name: 'PHOTO FINISH', desc: 'Win by less than 0.3 s', group: 'SKILL' },
  { id: 'comeback', name: 'COMEBACK', desc: 'Climb from P6 to P3 in one lap', group: 'SKILL' },
  { id: 'pole', name: 'POLE SITTER', desc: 'Hold P1 at the end of lap 1', group: 'SKILL' },
];

// Track centreline control points (closed loop) in play-area pixels.
// Play area: x 16..1264, y 78..694. Bottom straight runs along the sea.
export const TRACK_POINTS = [
  [200, 636], [560, 648], [940, 640], [1090, 610], [1150, 540], [1140, 430],
  [1060, 350], [930, 318], [800, 360], [660, 300], [520, 340], [410, 262],
  [280, 268], [180, 340], [140, 450], [150, 560],
];
export const BOOST_PADS = [
  { at: 0.03, len: 0.018, name: 'BOOST A' },
  { at: 0.16, len: 0.018, name: 'BOOST B' },
];

// Title spec line, counted live from the tables above — every number real.
// V3: 8 cars, 6 circuits (57 corners across the championship).
export function specLine() {
  return `${LAPS} laps · ${RIVALS.length + 1} drivers · ${CORNERS.length} corners · ` +
    `${SECTORS.length} sectors · ${DUSK_STAGES.length} dusk shifts · ${RIVALS.length} rivals · ` +
    `${CARS.length} cars · ${FEATS.length} feats · 1 boss · ${TRACKS.length} circuits`;
}
export function titleLine() {
  return `${GAME_TITLE} — ${specLine()} — race the sun down the coast before ${DEADLINE_NAME}`;
}
