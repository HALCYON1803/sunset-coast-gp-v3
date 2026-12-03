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
      rect(ctx, -0.47 * w, -0.78 * h, 0.03 * w, 0.20 * h, dark);
      rect(ctx, -0.39 * w, -0.78 * h, 0.03 * w, 0.20 * h, dark);
      rect(ctx, -0.54 * w, -1.00 * h, 0.20 * w, 0.06 * h, color);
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
      rect(ctx, -0.52 * w, -0.62 * h, 0.06 * w, 0.30 * h, dark);
      rect(ctx, -0.54 * w, -0.64 * h, 0.14 * w, 0.06 * h, color);
    },
  },
  // Group B box: flat slab sides, tall square cabin, big rear wing, skirts.
  groupb: {
    body: [[-0.50, 0], [-0.50, -0.72], [0.50, -0.72], [0.50, 0]],
    glass: [[-0.30, -0.64], [0.34, -0.64], [0.30, -0.38], [-0.26, -0.38]],
    wheelR: 0.21,
    extras(ctx, w, h, color, dark) {
      rect(ctx, -0.47 * w, -0.72 * h, 0.03 * w, 0.22 * h, dark);
      rect(ctx, -0.39 * w, -0.72 * h, 0.03 * w, 0.22 * h, dark);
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
