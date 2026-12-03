// carshape.js — one drawn model per car, in two views.
//   drawCarSide(ctx, shape, cx, cy, w, color, dark) — side view for the garage.
//   drawCarTop(ctx, shape, L, Wd, color, dark)     — top view for the track.
//
// Each silhouette is inspired by a classic race-car archetype — our own
// canvas drawing, no commercial names anywhere. The 8 models must stay
// distinguishable even in monochrome: different body line, roof (closed /
// open / none), wheels (hidden / big / exposed), bed / wing / long hood.
//
// Side view: front is +x. Origin (cx, ground) — ground is the wheel contact
// line, cy is the vertical centre of the car zone (ground = cy + h * 0.42).
// Body polygons are [x, y] in fractions of w (x) and h (y), y negative up.

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function wheelSide(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1d22';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#dfe6ee';
  ctx.fill();
}

const SIDE = {
  // Side-view rule (fix v3): the body must read ABOVE the wheels. Every
  // roofline sits at -0.56h or higher, every wheel top at -0.42h (r 0.21h)
  // or -0.48h (r 0.24h) — so no wheel ever pokes above the roof, and no car
  // reads upside-down. The old table had 0.20h slabs with 0.34h wheels:
  // the wheels towered over the body and NIGHT TIDE looked flipped.
  // Rally hatch: boxy, flat roof, big rear wing on stalks, roof vent.
  rally: {
    body: [[-0.50, 0], [-0.50, -0.68], [-0.22, -0.78], [0.26, -0.78], [0.50, -0.40], [0.50, 0]],
    glass: [[-0.18, -0.72], [0.22, -0.72], [0.18, -0.46], [-0.14, -0.46]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      // Fix v4: the wing stalks stopped 0.16h short of the wing plane, so
      // the wing read as a lump floating behind the car. The stalks now run
      // from the wing bar down THROUGH the roofline, touching both.
      // Fix v6: the wing is BLACK (europa's sample: a black rear wing on a
      // vivid car reads at a glance) — stalks and wing bar in #1a1d22, the
      // same black as the rear view. The roof vent stays the car's dark.
      rect(ctx, -0.47 * w, -0.96 * h, 0.03 * w, 0.24 * h, '#1a1d22');
      rect(ctx, -0.39 * w, -0.96 * h, 0.03 * w, 0.24 * h, '#1a1d22');
      rect(ctx, -0.54 * w, -1.00 * h, 0.20 * w, 0.06 * h, '#1a1d22');
      rect(ctx, -0.06 * w, -0.84 * h, 0.12 * w, 0.06 * h, dark);
    },
  },
  // Touring sedan: three boxes, small lip spoiler on the boot.
  sedan: {
    body: [[-0.50, 0], [-0.50, -0.55], [-0.30, -0.72], [0.26, -0.72], [0.50, -0.45], [0.50, 0]],
    glass: [[-0.22, -0.66], [0.20, -0.66], [0.16, -0.42], [-0.18, -0.42]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      rect(ctx, -0.50 * w, -0.60 * h, 0.07 * w, 0.05 * h, dark);
      rect(ctx, -0.35 * w, -0.55 * h, 0.015 * w, 0.42 * h, dark);
    },
  },
  // Low GT: very low, long nose, fastback roof sloping to the tail.
  lowgt: {
    body: [[-0.52, 0], [-0.52, -0.42], [-0.14, -0.58], [0.24, -0.62], [0.56, -0.38], [0.56, 0]],
    glass: [[-0.10, -0.54], [0.20, -0.58], [0.16, -0.34], [-0.06, -0.34]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      poly(ctx, [[-0.52 * w, -0.42 * h], [-0.44 * w, -0.50 * h], [-0.44 * w, -0.42 * h]], color);
    },
  },
  // Roadster: open top — no roof, slanted windshield, helmet in the cockpit.
  roadster: {
    body: [[-0.50, 0], [-0.50, -0.48], [-0.30, -0.58], [0.08, -0.58], [0.50, -0.32], [0.50, 0]],
    glass: null,
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      rect(ctx, -0.28 * w, -0.56 * h, 0.32 * w, 0.14 * h, dark);
      poly(ctx, [[0.04 * w, -0.58 * h], [0.07 * w, -0.58 * h], [0.19 * w, -0.16 * h], [0.16 * w, -0.16 * h]], dark);
      ctx.beginPath();
      ctx.ellipse(-0.12 * w, -0.62 * h, 0.07 * w, 0.07 * w, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark;
      ctx.fill();
    },
  },
  // Trophy truck: tall cab, open bed behind it, big wheels, high stance.
  truck: {
    body: [[-0.50, 0], [-0.50, -0.55], [0.00, -0.55], [0.02, -0.88], [0.32, -0.88], [0.36, -0.55], [0.50, -0.55], [0.50, 0]],
    glass: [[0.06, -0.82], [0.28, -0.82], [0.26, -0.60], [0.08, -0.60]],
    wheelR: 0.24,
    wheelX: 0.32,
    extras(ctx, w, h, color, dark) {
      ctx.globalAlpha = 0.55;
      rect(ctx, -0.46 * w, -0.53 * h, 0.42 * w, 0.10 * h, dark);
      ctx.globalAlpha = 1;
    },
  },
  // Open-wheel single-seater: narrow spine, exposed wheels, wings both ends.
  // The old spine was a 0.20h slab under 0.34h wheels — it read as an
  // upside-down car. Now the engine hump (-0.52h) and rear wing (-0.64h)
  // rise ABOVE the wheel tops (-0.48h), so the car reads the right way up.
  openwheel: {
    body: [[-0.40, 0], [-0.40, -0.34], [0.30, -0.34], [0.48, -0.18], [0.52, 0], [0.52, 0.02]],
    glass: null,
    wheelR: 0.24,
    wheelX: 0.33,
    extras(ctx, w, h, color, dark) {
      poly(ctx, [[-0.08 * w, -0.34 * h], [0.14 * w, -0.34 * h], [0.10 * w, -0.52 * h], [-0.04 * w, -0.52 * h]], dark);
      ctx.beginPath();
      ctx.ellipse(0.03 * w, -0.56 * h, 0.06 * w, 0.06 * w, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark;
      ctx.fill();
      rect(ctx, 0.50 * w, -0.18 * h, 0.06 * w, 0.20 * h, dark);
      // Fix v4: the rear stalk (x -0.52..-0.46w) never touched the body
      // (rear edge -0.40w), so the wing read as a lump floating off the
      // back. Now a rear deck plate bridges into the body, a central pylon
      // joins the deck to the wing plane, and endplates cap the wing.
      rect(ctx, -0.54 * w, -0.38 * h, 0.16 * w, 0.08 * h, color); // rear deck plate
      rect(ctx, -0.50 * w, -0.64 * h, 0.06 * w, 0.32 * h, dark); // central pylon
      rect(ctx, -0.58 * w, -0.68 * h, 0.22 * w, 0.06 * h, color); // wing plane
      rect(ctx, -0.58 * w, -0.70 * h, 0.02 * w, 0.12 * h, dark); // endplate L
      rect(ctx, -0.38 * w, -0.70 * h, 0.02 * w, 0.12 * h, dark); // endplate R
    },
  },
  // Group B box: flat slab sides, tall square cabin, big rear wing, skirts.
  groupb: {
    body: [[-0.50, 0], [-0.50, -0.72], [0.50, -0.72], [0.50, 0]],
    glass: [[-0.30, -0.64], [0.34, -0.64], [0.30, -0.38], [-0.26, -0.38]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      // Fix v4: same floating-wing gap as the rally car (stalks stopped
      // 0.18h short of the wing plane). The stalks now overlap the wing bar
      // above and the roofline below.
      rect(ctx, -0.47 * w, -0.92 * h, 0.03 * w, 0.22 * h, dark);
      rect(ctx, -0.39 * w, -0.92 * h, 0.03 * w, 0.22 * h, dark);
      rect(ctx, -0.54 * w, -0.96 * h, 0.24 * w, 0.06 * h, color);
      rect(ctx, -0.20 * w, -0.06 * h, 0.40 * w, 0.06 * h, dark);
      rect(ctx, 0.44 * w, -0.10 * h, 0.06 * w, 0.10 * h, dark);
    },
  },
  // Long-hood GT: cabin set back, very long front deck, short tail.
  longgt: {
    body: [[-0.50, 0], [-0.50, -0.42], [-0.08, -0.50], [0.30, -0.56], [0.56, -0.38], [0.56, 0]],
    glass: [[-0.30, -0.48], [0.02, -0.52], [-0.02, -0.30], [-0.26, -0.30]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      rect(ctx, 0.52 * w, -0.20 * h, 0.04 * w, 0.14 * h, dark);
    },
  },
};

export function drawCarSide(ctx, shape, cx, cy, w, color, dark) {
  const s = SIDE[shape] ?? SIDE.sedan;
  const h = w * 0.40; // taller car zone (fix v3): the body needs room to sit
  // above the wheels — at 0.30 the roofline and the wheel tops collided.
  const ground = cy + h * 0.42;
  const px = (fx) => cx + fx * w;
  const py = (fy) => ground + fy * h;
  // Ground shadow.
  ctx.beginPath();
  ctx.ellipse(cx, ground + 2, w * 0.44, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 34, 74, 0.18)';
  ctx.fill();
  // Body + glass.
  poly(ctx, s.body.map(([fx, fy]) => [px(fx), py(fy)]), color);
  if (s.glass) poly(ctx, s.glass.map(([fx, fy]) => [px(fx), py(fy)]), dark);
  // Shape extras (wing / bed / helmet / skirts), in pixel coords relative
  // to the ground line under the car.
  ctx.save();
  ctx.translate(cx, ground);
  s.extras(ctx, w, h, color, dark);
  ctx.restore();
  // Wheels.
  const r = s.wheelR * h;
  const wx = s.wheelX ?? 0.30;
  wheelSide(ctx, cx - wx * w, ground - r, r);
  wheelSide(ctx, cx + wx * w, ground - r, r);
}

// Top view for the track: front is +x, centred at the origin.
// L = body length, Wd = body width (before the renderer's scale).
export function drawCarTop(ctx, shape, L, Wd, color, dark) {
  const hw = Wd / 2;
  const hl = L / 2;
  const rr = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const darkRect = (x, y, w, h, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
  };
  const wheels = (big, outside) => {
    const ww = big ? 8 : 7;
    const wh = big ? 4 : 3.5;
    const y = outside ? hw + 0.5 : hw - 1;
    ctx.fillStyle = '#1a1d22';
    ctx.fillRect(-hl + 6, -y - wh, ww, wh);
    ctx.fillRect(-hl + 6, y, ww, wh);
    ctx.fillRect(hl - 6 - ww, -y - wh, ww, wh);
    ctx.fillRect(hl - 6 - ww, y, ww, wh);
  };
  const stripe = () => {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = dark;
    ctx.fillRect(-hl + 3, -1.5, L - 6, 3);
    ctx.globalAlpha = 1;
  };
  switch (shape) {
    case 'rally':
      wheels(false, false);
      rr(-hl, -hw - 1, L, Wd + 2, 6);
      stripe();
      darkRect(0, -hw - 1, 3, Wd + 2, 0.5);
      darkRect(-hl - 2, -hw - 2, 3, Wd + 4);
      break;
    case 'lowgt': {
      wheels(false, false);
      ctx.beginPath();
      ctx.moveTo(-hl, -hw);
      ctx.lineTo(hl - 8, -hw + 3);
      ctx.lineTo(hl, -2);
      ctx.lineTo(hl, 2);
      ctx.lineTo(hl - 8, hw - 3);
      ctx.lineTo(-hl, hw);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      darkRect(-9, -hw + 4, 10, Wd - 8);
      break;
    }
    case 'roadster':
      wheels(false, false);
      rr(-hl, -hw, L, Wd, 7);
      darkRect(-7, -hw + 3, 13, Wd - 6);
      ctx.fillStyle = '#dfe6ee';
      ctx.fillRect(7, -hw + 2, 1.5, Wd - 4);
      break;
    case 'truck':
      wheels(true, false);
      rr(-hl, -hw - 1, L, Wd + 2, 5);
      darkRect(-hl + 2, -hw + 1, 11, Wd, 0.55);
      darkRect(2, -hw + 3, 11, Wd - 6);
      break;
    case 'openwheel': {
      wheels(true, true);
      ctx.beginPath();
      ctx.moveTo(-hl + 3, -hw + 5);
      ctx.lineTo(hl - 8, -hw + 5);
      ctx.lineTo(hl, -2);
      ctx.lineTo(hl, 2);
      ctx.lineTo(hl - 8, hw - 5);
      ctx.lineTo(-hl + 3, hw - 5);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      darkRect(-4, -hw + 6, 8, Wd - 12);
      darkRect(hl - 2, -hw - 3, 3, Wd + 6);
      darkRect(-hl - 1, -hw - 3, 3, Wd + 6);
      break;
    }
    case 'groupb':
      wheels(false, false);
      rr(-hl, -hw - 1, L, Wd + 2, 3);
      stripe();
      ctx.fillStyle = color;
      ctx.fillRect(-hl + 6, -hw - 3, 6, 2);
      ctx.fillRect(-hl + 6, hw + 1, 6, 2);
      ctx.fillRect(hl - 12, -hw - 3, 6, 2);
      ctx.fillRect(hl - 12, hw + 1, 6, 2);
      darkRect(-hl - 2, -hw - 2, 3, Wd + 4);
      break;
    case 'longgt':
      wheels(false, false);
      rr(-hl - 2, -hw, L + 4, Wd, 7);
      stripe();
      darkRect(-11, -hw + 4, 9, Wd - 8);
      break;
    case 'sedan':
    default:
      wheels(false, false);
      rr(-hl, -hw, L, Wd, 6);
      stripe();
      darkRect(-4, -hw + 4, 11, Wd - 8);
      darkRect(hl - 8, -hw + 2, 1.5, Wd - 4, 0.6);
      break;
  }
}

// Rear view for the chase camera: the car as seen from behind, with a
// position plate. Every wing is drawn ATTACHED — wing plane, endplates and
// stalks/pylon all overlap the body or each other, so no wing can read as
// a lump floating off the back (the bug fix v4 fixes in the side view too).
const REAR = {
  // Fix v6: rally's rear wing is BLACK (wingBlack) — europa's sample shows
  // a black wing on a vivid car, and the rally shape is only ever the
  // player car (COASTAL GRIP), so the black wing marks the hero car in
  // both the garage side view and the chase rear view.
  rally: { bodyW: 0.92, roof: -0.68, wing: 'bar', wingY: 0.78, window: true, wingBlack: true },
  sedan: { bodyW: 0.90, roof: -0.40, wing: 'lip', window: true },
  // Fix v9: lowgt had a 'lip' wing + a -0.34 roof, so at 70 px its rear
  // rendered as a 65x9 red slab with no wing above the body — VEX read as
  // a bar on the grass, not a car. Now a 'bar' wing (like groupb) + a
  // -0.46 roof, so the rear has a wing plane, endplates, stalks and a
  // taller body. Only VEX uses lowgt in the chase view (DUSK SPEED is a
  // player-selectable car; its garage side view is untouched).
  lowgt: { bodyW: 0.94, roof: -0.46, wing: 'bar', wingY: 0.58, window: true },
  roadster: { bodyW: 0.88, roof: -0.30, wing: 'none', window: false, helmet: true },
  truck: { bodyW: 0.92, roof: -0.58, wing: 'none', window: true },
  openwheel: { bodyW: 0.55, roof: -0.30, wing: 'wide', window: false, helmet: true, bigWheels: true },
  groupb: { bodyW: 0.94, roof: -0.46, wing: 'bar', window: true },
  longgt: { bodyW: 0.90, roof: -0.36, wing: 'lip', window: true },
};

export function drawCarRear(ctx, shape, cx, groundY, w, color, dark, plate) {
  const r = REAR[shape] ?? REAR.sedan;
  const h = w * 0.55;
  const bw = r.bodyW * w;
  const top = groundY + r.roof * h;
  // Ground shadow.
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 2, w * 0.44, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 34, 74, 0.25)';
  ctx.fill();
  // Rear tyres (exposed on the open-wheeler, tucked behind the body else).
  ctx.fillStyle = '#1a1d22';
  const tw = r.bigWheels ? 0.13 * w : 0.10 * w;
  const th = r.bigWheels ? 0.18 * h : 0.10 * h;
  const tx = r.bigWheels ? 0.40 * w : 0.42 * w;
  ctx.fillRect(cx - tx - tw / 2, groundY - th, tw, th);
  ctx.fillRect(cx + tx - tw / 2, groundY - th, tw, th);
  // Body.
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, top, bw, groundY - top, Math.min(10, w * 0.03));
  ctx.fillStyle = color;
  ctx.fill();
  // Fix v8: the body is not a flat slab — a roof highlight across the top
  // and darker side edges give it depth, so the rear reads as a car body
  // with a roof and flanks instead of a coloured board.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(cx - bw / 2 + 4, top + 2, bw - 8, Math.max(2, 0.035 * h));
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(cx - bw / 2, top + 4, Math.max(2, 0.03 * w), groundY - top - 4);
  ctx.fillRect(cx + bw / 2 - Math.max(2, 0.03 * w), top + 4, Math.max(2, 0.03 * w), groundY - top - 4);
  // Rear window (closed cars) or helmet (open cars).
  // Fix v8: the old window was one flat dark rectangle — the "plain
  // board" the user called out. Now a framed trapezoid (wider at the
  // base, like a real rear glass) with a centre divider and a top
  // highlight, so the glass has a shape of its own.
  if (r.window) {
    const wy0 = top + 0.03 * h;
    const wy1 = top + 0.17 * h;
    poly(ctx, [
      [cx - bw * 0.26, wy0], [cx + bw * 0.26, wy0],
      [cx + bw * 0.34, wy1], [cx - bw * 0.34, wy1],
    ], '#2e3748');
    poly(ctx, [
      [cx - bw * 0.23, wy0 + 2], [cx + bw * 0.23, wy0 + 2],
      [cx + bw * 0.31, wy1 - 2], [cx - bw * 0.31, wy1 - 2],
    ], dark);
    poly(ctx, [
      [cx - bw * 0.23, wy0 + 2], [cx - bw * 0.10, wy0 + 2],
      [cx - bw * 0.16, wy1 - 2], [cx - bw * 0.31, wy1 - 2],
    ], 'rgba(255,255,255,0.18)');
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(cx - Math.max(1, 0.003 * w), wy0 + 3, Math.max(2, 0.006 * w), wy1 - wy0 - 6);
  }
  if (r.helmet) {
    ctx.beginPath();
    ctx.arc(cx, top - 0.04 * h, 0.075 * w, 0, Math.PI * 2);
    ctx.fillStyle = dark;
    ctx.fill();
  }
  // Rear wing — always attached: plane + endplates + stalks/pylon overlap
  // the body, so the wing is visibly part of the car. The wing colour is
  // the body colour, except the rally shape (fix v6, wingBlack): its wing
  // is black, plane + endplates + stalks alike.
  if (r.wing === 'bar' || r.wing === 'wide') {
    const wingC = r.wingBlack ? '#1a1d22' : color;
    const wingD = r.wingBlack ? '#1a1d22' : dark;
    // Fix v7: the wing plane sits at wingY (0.78 for the rally shape, so
    // it stays on stalks above the taller -0.68 roof); the default 0.58
    // keeps every other shape exactly as it was.
    // Fix v8: the plane has a thickness — a darker lower edge under the
    // top face — and the endplates get feet, so the wing reads as a solid
    // aerofoil, not a flat bar.
    const wingY = r.wingY ?? 0.58;
    const wy = groundY - wingY * h;
    ctx.fillStyle = wingC;
    ctx.fillRect(cx - 0.50 * w, wy, w, 0.05 * h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(cx - 0.50 * w, wy + 0.05 * h, w, 0.018 * h);
    ctx.fillStyle = wingD;
    ctx.fillRect(cx - 0.50 * w, wy - 0.04 * h, 0.02 * w, 0.12 * h);
    ctx.fillRect(cx + 0.48 * w, wy - 0.04 * h, 0.02 * w, 0.12 * h);
    ctx.fillRect(cx - 0.50 * w, wy + 0.06 * h, 0.05 * w, 0.02 * h);
    ctx.fillRect(cx + 0.45 * w, wy + 0.06 * h, 0.05 * w, 0.02 * h);
    const stalkH = (wingY + r.roof) * h;
    if (r.wing === 'bar') {
      ctx.fillRect(cx - 0.30 * w, wy, 0.03 * w, stalkH);
      ctx.fillRect(cx + 0.27 * w, wy, 0.03 * w, stalkH);
    } else {
      ctx.fillRect(cx - 0.03 * w, wy, 0.06 * w, stalkH);
    }
  } else if (r.wing === 'lip') {
    ctx.fillStyle = dark;
    ctx.fillRect(cx - bw * 0.35, top - 0.02 * h, bw * 0.70, 0.035 * h);
  }
  // Segmented tail lights — fix v8: the old single red bar was another
  // flat stripe. Now four red segments with body-coloured gaps between
  // them, plus white reverse-light segments at the inner ends, so the
  // rear reads as two light clusters, like the new sample's car.
  ctx.fillStyle = '#ff3b30';
  ctx.fillRect(cx - bw * 0.46, groundY - 0.22 * h, bw * 0.92, 0.05 * h);
  ctx.fillStyle = color;
  const gapW = Math.max(1.5, 0.012 * w);
  for (const gx of [-0.23, 0, 0.23]) {
    ctx.fillRect(cx + gx * bw - gapW / 2, groundY - 0.22 * h, gapW, 0.05 * h);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(cx - bw * 0.40, groundY - 0.21 * h, bw * 0.10, 0.015 * h);
  ctx.fillRect(cx + bw * 0.30, groundY - 0.21 * h, bw * 0.10, 0.015 * h);
  // Bumper + diffuser + exhausts — fix v8: the flat dark bumper gets
  // diffuser fins and a lower lip, and the exhausts get a ring, so the
  // lower rear has depth instead of one dark slab.
  ctx.fillStyle = 'rgba(26, 29, 34, 0.9)';
  ctx.fillRect(cx - bw * 0.48, groundY - 0.09 * h, bw * 0.96, 0.09 * h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (const fx of [-0.30, -0.10, 0.10, 0.30]) {
    ctx.fillRect(cx + fx * bw, groundY - 0.085 * h, Math.max(1.5, 0.012 * w), 0.07 * h);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(cx - bw * 0.48, groundY - 0.02 * h, bw * 0.96, 0.02 * h);
  for (const ex of [-0.12, 0.12]) {
    ctx.beginPath();
    ctx.arc(cx + ex * w, groundY - 0.045 * h, 0.026 * w, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1117';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + ex * w, groundY - 0.045 * h, 0.013 * w, 0, Math.PI * 2);
    ctx.fillStyle = '#7d8ca3';
    ctx.fill();
  }
  // Big race number on the rear glass (hero car only) — fix v8: the new
  // sample's car carries a huge white "1" on its rear, and our small
  // plate "3" was the one visible gap in the side-by-side. The number
  // is painted on the glass, like the sample; the plate below stays.
  if (w >= 120 && r.window) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(0.11 * w)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(plate), cx, top + 0.10 * h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  if (w >= 120 && r.window) {
    ctx.fillStyle = dark;
    ctx.fillRect(cx + 0.18 * w, top - 0.07 * h, Math.max(1.5, 0.006 * w), 0.07 * h);
    ctx.beginPath();
    ctx.arc(cx + 0.18 * w + Math.max(1.5, 0.006 * w) / 2, top - 0.07 * h, Math.max(2, 0.008 * w), 0, Math.PI * 2);
    ctx.fill();
  }
  // Position plate (only when the car is big enough to read it — at 70 px
  // wide a rival's plate would be a 13x4 smear with a 5 px digit, so the
  // floor is 120; only the hero car gets one).
  if (w >= 120) {
    ctx.beginPath();
    ctx.roundRect(cx - 0.09 * w, groundY - 0.155 * h, 0.18 * w, 0.095 * h, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = '#101826';
    ctx.font = `bold ${Math.round(0.07 * w)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(plate), cx, groundY - 0.085 * h);
  }
}
