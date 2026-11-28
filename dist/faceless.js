// FACELESS: the operator portrait generator on the run start screen.
// Turns the player's face (camera, processed only in this browser) into a paper collage that is not a face:
// a flat backdrop, a conduit (wires, coil, hose, braid, bus, U-pipe) or a gauge / thermometer / screw, a second object, a small
// fan, a few marks — and one rectangular mouth, the only facial thing left, so you can read where it faces. The face only
// chooses the collage (face hash) and moves it. Two finishes: "print" (halftone plates, misregistered)
// and "noise" (dithered cut-outs with static).
// Without a camera it runs a demo face. Ported from faceless_HTML; KLVN palette.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function hashInts(...n) { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); } return h >>> 0; }
function vnoise(x, y, s) {
  const xi = Math.floor(x); const yi = Math.floor(y); const xf = x - xi; const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf); const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s); const b = hash2(xi + 1, yi, s); const c = hash2(xi, yi + 1, s); const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o = 4) { let v = 0; let a = 0.5; let f = 1; let n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x * f, y * f, s + i * 101); n += a; f *= 2.03; a *= 0.5; } return v / n; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const put = (d, i, c) => { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };

// KLVN inks: magenta / cobalt / print-yellow on warm paper for print; mint instead of yellow for noise.
// Layer 3 is always solid ink black.
const PALETTES = {
  print: { bg: hex('#f4f2ee'), c1: hex('#ff5cb8'), c2: hex('#2f43ff'), c3: hex('#ffe14d'), ink: hex('#14151c') },
  noise: { bg: hex('#f4f2ee'), c1: hex('#ff9ce0'), c2: hex('#2f43ff'), c3: hex('#7ef0cc'), ink: hex('#14151c') },
};

/* ---- collage pieces: signed-distance silhouettes in a unit box (y down) ---- */
const TAU = Math.PI * 2;
const seg = (x, y, ax, ay, bx, by, r) => {
  const px = x - ax; const py = y - ay; const dx = bx - ax; const dy = by - ay;
  const h = clamp((px * dx + py * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - dx * h, py - dy * h) - r;
};
const ell = (x, y, cx, cy, rx, ry) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
const box = (x, y, cx, cy, hw, hh, rr = 0) => {
  const qx = Math.abs(x - cx) - hw + rr; const qy = Math.abs(y - cy) - hh + rr;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr;
};
const tri = (t) => Math.abs(((t % 2) + 2) % 2 - 1);

// conduits are polylines: sampled once per (kind, animation step), then measured per pixel
const curves = new Map();
function curve(key, a, make) {
  const k = key + Math.round(a * 48);
  let pts = curves.get(k);
  if (!pts) { if (curves.size > 400) curves.clear(); pts = make(a); curves.set(k, pts); }
  return pts;
}
function polyD(x, y, pts) {
  let best = 9; let bt = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i]; const [bx, by] = pts[i + 1];
    // segments are short: skip any whose start is already farther than the best hit + one segment
    if (Math.abs(x - ax) > best + 0.35 || Math.abs(y - ay) > best + 0.35) continue;
    const px = x - ax; const py = y - ay; const dx = bx - ax; const dy = by - ay;
    const h = clamp((px * dx + py * dy) / (dx * dx + dy * dy || 1));
    const d = Math.hypot(px - dx * h, py - dy * h);
    if (d < best) { best = d; bt = (i + h) / (pts.length - 1); }
  }
  return [best, bt];
}
const sample = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const ends = (x, y, pts, r) => Math.min(ell(x, y, pts[0][0], pts[0][1], r, r), ell(x, y, pts.at(-1)[0], pts.at(-1)[1], r, r));
const CONDUITS = ['wires', 'coil', 'hose', 'braid', 'bus', 'uloop'];

// `a` animates each silhouette: the needle swings, the fan spins, the column rises, the screw turns
const SHAPES = {
  // thermometer: bulb, tube with a cut-out column above the liquid level, side scale
  thermo(x, y, a) {
    let d = Math.min(ell(x, y, 0, 0.66, 0.25, 0.25), box(x, y, 0, -0.12, 0.12, 0.74, 0.12));
    const level = 0.42 - a * 0.95;
    d = Math.max(d, -box(x, y, 0, (-0.8 + level) / 2, 0.05, Math.max(0.001, (level + 0.8) / 2)));
    for (let k = 0; k < 7; k++) d = Math.min(d, box(x, y, 0.24, -0.72 + k * 0.18, k % 3 ? 0.05 : 0.09, 0.022));
    return d;
  },
  // pressure gauge: a filled face with the needle and ticks cut out, a hub, a mounting stem
  gauge(x0, y0, a) {
    const k = 0.78; const x = x0 / k; const y = y0 / k;
    let d = ell(x, y, 0, 0, 0.88, 0.88);
    d = Math.max(d, -(Math.abs(Math.hypot(x, y) - 0.74) - 0.025));
    for (let k = 0; k < 9; k++) {
      const t = -2.3 + k * 0.575; const r0 = k % 2 ? 0.56 : 0.5;
      d = Math.max(d, -seg(x, y, Math.sin(t) * r0, -Math.cos(t) * r0, Math.sin(t) * 0.68, -Math.cos(t) * 0.68, 0.03));
    }
    const n = -2.3 + a * 4.6;
    d = Math.max(d, -seg(x, y, 0, 0, Math.sin(n) * 0.6, -Math.cos(n) * 0.6, 0.045));
    d = Math.min(d, ell(x, y, 0, 0, 0.1, 0.1));
    return Math.min(d, box(x, y, 0, 0.98, 0.12, 0.12, 0.02)) * k;
  },
  // fan / thruster: four twisted blades around a hub, a thin guard ring
  fan(x, y, a) {
    let d = Math.abs(Math.hypot(x, y) - 0.94) - 0.035;
    d = Math.min(d, ell(x, y, 0, 0, 0.17, 0.17));
    for (let k = 0; k < 4; k++) {
      const t = k * TAU / 4 + a * TAU; const c = Math.cos(t); const s = Math.sin(t);
      const bx = x * c + y * s; const by = -x * s + y * c;
      d = Math.min(d, ell(bx - 0.08 * (bx - 0.5), by, 0.5, 0.06 - (bx - 0.5) * 0.12, 0.36, 0.16));
    }
    return d;
  },
  screw(x, y, a) {
    const notch = 0.22 * Math.sin(a * TAU);
    const head = Math.max(box(x, y, 0, -0.68, 0.36, 0.13, 0.06), -box(x, y, notch, -0.78, 0.05, 0.1));
    const w = 0.12 + 0.065 * tri(y * 8 - a * 4);
    const shank = Math.max(Math.abs(x) - w, -0.56 - y, y - 0.66);
    const tip = Math.max(Math.abs(x) - 0.15 * (1 - (y - 0.66) / 0.34), 0.66 - y, y - 1);
    return Math.min(head, shank, tip);
  },
  wires(x, y, a) {
    let d = 9;
    for (let k = 0; k < 3; k++) {
      const xo = (k - 1) * 0.24 + 0.15 * Math.sin(y * 2.6 + k * 1.3 + a * TAU);
      d = Math.min(d, Math.max(Math.abs(x - xo) - 0.045, Math.abs(y + 0.06) - 0.8));
      const ex = (k - 1) * 0.24 + 0.15 * Math.sin(0.86 * 2.6 + k * 1.3 + a * TAU);
      d = Math.min(d, box(x, y, ex, 0.86, 0.085, 0.09, 0.02));
      const sx = (k - 1) * 0.24 + 0.15 * Math.sin(-0.86 * 2.6 + k * 1.3 + a * TAU);
      d = Math.min(d, ell(x, y, sx, -0.88, 0.075, 0.075));
    }
    return d;
  },
  // coiled cable: a helix seen from the side, with round plugs
  coil(x, y, a) {
    const pts = curve('coil', a % 1, (a) => sample(40, (t) => [-0.82 + 1.64 * t + 0.17 * Math.cos(TAU * (4 * t + a)), 0.36 * Math.sin(TAU * (4 * t + a))]));
    return Math.min(polyD(x, y, pts)[0] - 0.038, ends(x, y, pts, 0.1));
  },
  // corrugated hose: one thick ribbed arc with collar fittings
  hose(x, y, a) {
    const pts = curve('hose', a % 1, (a) => sample(24, (t) => { const th = -2.7 + t * 2.3 + Math.sin(a * TAU) * 0.08; return [0.95 * Math.cos(th), 0.62 + 0.95 * Math.sin(th)]; }));
    const [d, t] = polyD(x, y, pts);
    const rib = 0.115 + 0.035 * tri(t * 26 + a * 2);
    let k = d - rib;
    for (const p of [pts[0], pts.at(-1)]) k = Math.min(k, box(x, y, p[0], p[1], 0.17, 0.17, 0.04));
    return k;
  },
  // braid: two strands twisting around each other
  braid(x, y, a) {
    const A = curve('braidA', a % 1, (a) => sample(26, (t) => [0.22 * Math.sin(TAU * (2.2 * t + a)), -0.88 + 1.76 * t]));
    const B = curve('braidB', a % 1, (a) => sample(26, (t) => [-0.22 * Math.sin(TAU * (2.2 * t + a)), -0.88 + 1.76 * t]));
    return Math.min(polyD(x, y, A)[0] - 0.065, polyD(x, y, B)[0] - 0.065, box(x, y, 0, 0.92, 0.2, 0.07, 0.02), box(x, y, 0, -0.92, 0.2, 0.07, 0.02));
  },
  // bus: five parallel tubes turning one rounded corner, square terminals
  bus(x, y, a) {
    let d = 9;
    for (let k = 0; k < 5; k++) {
      const r = 0.2 + k * 0.13;
      const pts = curve('bus' + k, a % 1, (a) => {
        const cx = 0.25 + Math.sin(a * TAU + k * 0.7) * 0.025; const cy = -0.25;
        return [...sample(4, (t) => [cx - r, 0.9 - t * (0.9 - cy)]),
          ...sample(10, (t) => [cx - r * Math.cos(t * Math.PI / 2), cy - r * Math.sin(t * Math.PI / 2)]).slice(1),
          ...sample(4, (t) => [cx + t * (0.95 - cx), cy - r]).slice(1)];
      });
      d = Math.min(d, polyD(x, y, pts)[0] - 0.042, box(x, y, pts[0][0], pts[0][1], 0.06, 0.06), box(x, y, pts.at(-1)[0], pts.at(-1)[1], 0.06, 0.06));
    }
    return d;
  },
  // U-pipe with flanged ends
  uloop(x, y, a) {
    const pts = curve('uloop', a % 1, (a) => {
      const w = 0.42 + Math.sin(a * TAU) * 0.03;
      return [...sample(8, (t) => [-w, -0.78 + t * 1.08]), ...sample(20, (t) => [-w * Math.cos(t * Math.PI), 0.3 + w * Math.sin(t * Math.PI)]).slice(1), ...sample(8, (t) => [w, 0.3 - t * 1.08]).slice(1)];
    });
    let d = polyD(x, y, pts)[0] - 0.12;
    for (const p of [pts[0], pts.at(-1)]) d = Math.min(d, box(x, y, p[0], p[1] - 0.04, 0.22, 0.05, 0.015));
    return d;
  },
  disc: (x, y) => ell(x, y, 0, 0, 1, 1),
  rect: (x, y) => box(x, y, 0, 0, 0.8, 0.8),
  half: (x, y) => Math.max(ell(x, y, 0, 0.3, 1, 1), y - 0.3),
  arch: (x, y) => Math.max(Math.abs(Math.hypot(x, y - 0.3) - 0.72) - 0.22, y - 0.3),
  tri: (x, y) => Math.max(Math.abs(x) * 0.866 + y * 0.5, -y) - 0.45,
  ring: (x, y) => Math.abs(Math.hypot(x, y) - 0.72) - 0.16,
  bar: (x, y) => box(x, y, 0, 0, 1, 0.16),
};

// one seed = one collage: a big flat backdrop, a hero object, a smaller second object, a few marks
function compose(seed) {
  const r = mulberry32(seed);
  const pick = (a) => a[(r() * a.length) | 0];
  const rnd = (a, b) => a + (b - a) * r();
  const inks = [0, 1, 2].sort(() => r() - 0.5);
  const pieces = [];
  pieces.push({ k: pick(['disc', 'rect', 'half', 'arch', 'tri', 'disc']), x: rnd(-0.22, 0.22), y: rnd(-0.22, 0.22), s: rnd(0.62, 0.86),
    rot: pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + rnd(-0.25, 0.25), ink: inks[0], fill: pick(['solid', 'solid', 'stripes', 'dots']), depth: 0.3, role: 'back' });
  if (r() < 0.65) {
    pieces.push({ k: pick(['rect', 'disc', 'bar', 'ring', 'tri']), x: rnd(-0.5, 0.5), y: rnd(-0.5, 0.5), s: rnd(0.26, 0.46), rot: rnd(-1, 1),
      ink: inks[1], fill: pick(['solid', 'stripes', 'grid']), depth: 0.55, role: 'back' });
  }
  const hero = pick([...CONDUITS, ...CONDUITS, 'gauge', 'thermo', 'screw']);
  pieces.push({ k: hero, x: rnd(-0.12, 0.12), y: rnd(-0.06, 0.12), s: rnd(0.6, 0.78), rot: rnd(-0.7, 0.7) + (r() < 0.2 ? Math.PI : 0), flip: r() < 0.5,
    ink: r() < 0.45 ? 3 : inks[1], fill: 'solid', depth: 1, role: 'hero', outline: r() < 0.5 });
  const second = pick([...CONDUITS, 'screw', 'thermo', 'gauge'].filter((k) => k !== hero));
  pieces.push({ k: second, x: pick([-1, 1]) * rnd(0.3, 0.52), y: pick([-1, 1]) * rnd(0.28, 0.5), s: rnd(0.3, 0.46), rot: rnd(-1.4, 1.4), flip: r() < 0.5,
    ink: inks[2], fill: pick(['solid', 'solid', 'stripes']), depth: 1.3, role: 'side' });
  if (r() < 0.7) {
    pieces.push({ k: 'fan', x: pick([-1, 1]) * rnd(0.5, 0.72), y: pick([-1, 1]) * rnd(0.5, 0.72), s: rnd(0.14, 0.2), rot: 0, flip: false,
      ink: pick([3, inks[1], inks[2]]), fill: 'solid', depth: 1.5, role: 'side' });
  }
  const marks = 1 + ((r() * 2) | 0);
  for (let i = 0; i < marks; i++) {
    pieces.push({ k: pick(['disc', 'bar', 'ring', 'disc']), x: rnd(-0.78, 0.78), y: rnd(-0.78, 0.78), s: rnd(0.05, 0.13), rot: rnd(0, 3),
      ink: pick([3, inks[0], inks[2]]), fill: 'solid', depth: 1.7, role: 'mark' });
  }
  pieces.forEach((p, i) => { p.phase = r() * TAU; p.i = i; });
  // where the mouth sits is part of the collage: anywhere from top to bottom
  pieces.mouth = { x: rnd(-0.38, 0.38), y: rnd(-0.58, 0.52) };
  return pieces;
}
const compositions = new Map();
function piecesFor(seed) {
  if (!compositions.has(seed)) {
    if (compositions.size > 24) compositions.clear();
    compositions.set(seed, compose(seed));
  }
  return compositions.get(seed);
}

// The face never appears: it only moves the paper. Head turn = parallax, open mouth = the collage
// spreads apart, spins the fan and stretches the mouth tall, smile = needle swings / mouth widens, brows = thermometer rises,
// blink = the small marks drop out.
function pose(pieces, F, t) {
  const spread = 1 + F.jaw * 0.55;
  const blink = (F.blinkL + F.blinkR) / 2 > 0.5;
  const g = 0.9 + F.size * 0.25;
  const cr = Math.cos(F.roll * 0.8); const sr = Math.sin(F.roll * 0.8);
  const posed = pieces.filter((p) => !(blink && p.role === 'mark')).map((p) => {
    const drift = Math.sin(t * 0.5 + p.phase) * 0.025;
    const x0 = p.x * spread + (F.fx - 0.5) * 0.3 * p.depth + F.yaw * 0.14 * p.depth + drift;
    const y0 = p.y * spread + (F.fy - 0.5) * 0.24 * p.depth + F.pitch * 0.12 * p.depth + Math.cos(t * 0.4 + p.phase) * 0.02;
    const R = p.rot + F.roll * 0.4 * p.depth + Math.sin(t * 0.3 + p.phase) * 0.06 + (p.role === 'hero' ? F.yaw * 0.25 : 0);
    const S = p.s * g * (p.role === 'hero' ? 1 + F.brow * 0.12 : 1);
    const A = p.k === 'screw' ? (t * 0.25 + F.smile * 0.5) % 1
      : p.k === 'fan' ? (t * (0.12 + F.jaw * 0.6) + F.yaw * 0.2) % 1
      : CONDUITS.includes(p.k) ? (t * 0.12 + F.yaw * 0.2 + F.jaw * 0.15 + 8) % 1
      : p.k === 'gauge' ? clamp(0.2 + F.smile * 0.6 + Math.sin(t * 0.9 + p.phase) * 0.06)
      : p.k === 'thermo' ? clamp(0.35 + F.brow * 0.4 + F.jaw * 0.25 + Math.sin(t * 0.4 + p.phase) * 0.05)
      : F.smile;
    return { ...p, X: x0 * cr - y0 * sr, Y: x0 * sr + y0 * cr, S, c: Math.cos(-R), s_: Math.sin(-R), A };
  });
  // the mouth: a plain rectangle that follows the head (turn, nod, tilt) and opens with the jaw, instantly
  const home = pieces.mouth ?? { x: 0, y: 0.34 };
  const mx0 = home.x + F.yaw * 0.34 + (F.fx - 0.5) * 0.3;
  const my0 = home.y + F.pitch * 0.24 + (F.fy - 0.5) * 0.2;
  const h = 0.06 + F.jaw * 0.32;
  const used = new Set(pieces.filter((p) => p.role !== 'mark').map((p) => p.ink));
  const mouthInk = [2, 0, 1].find((k) => !used.has(k)) ?? [2, 0, 1].find((k) => k !== pieces[0].ink);
  posed.push({ k: 'slot', role: 'mouth', ink: mouthInk, fill: 'solid', outline: true, line: 0.026, i: 99, depth: 1,
    X: mx0 * cr - my0 * sr, Y: mx0 * sr + my0 * cr, S: 1, c: Math.cos(-F.roll), s_: Math.sin(-F.roll),
    w: 0.2 + F.smile * 0.1 - F.jaw * 0.04, h });
  return posed;
}
function dist(p, u, v) {
  const dx = (u - p.X) / p.S; const dy = (v - p.Y) / p.S;
  // fast reject: every silhouette fits inside radius 1.5 of its own box, so far pixels skip the shape maths
  if (p.k !== 'slot') { const far = Math.hypot(dx, dy) - 1.5; if (far > 0) return (far + 0.05) * p.S; }
  let x = dx * p.c - dy * p.s_; const y = dx * p.s_ + dy * p.c;
  if (p.k === 'slot') return box(x, y, 0, 0, p.w, p.h);
  if (p.flip) x = -x;
  return SHAPES[p.k](x, y, p.A) * p.S;
}
function fillAt(fill, u, v) {
  if (fill === 'stripes') return Math.floor((u * 0.5 + v) * 9) & 1 ? 1 : 0.12;
  if (fill === 'grid') return (Math.floor(u * 10) + Math.floor(v * 10)) & 1 ? 1 : 0.2;
  if (fill === 'dots') { const fx = u * 8 - Math.round(u * 8); const fy = v * 8 - Math.round(v * 8); return Math.hypot(fx, fy) < 0.32 ? 1 : 0.18; }
  return 1;
}

/* ---- noise field: flat paper cut-outs, dithered grain, static around the edges ---- */
function renderNoise(d, R, F, seed, P, t, glitch) {
  const pieces = pose(piecesFor(seed), F, t);
  const hero = pieces.find((p) => p.role === 'hero');
  const cols = [P.c1, P.c2, P.c3, P.ink];
  const energy = F.motion + glitch;
  const tick = Math.floor(t * 18);
  for (let py = 0; py < R; py++) {
    const shift = hash2(py >> 2, tick, 5) < energy * 0.35 ? ((hash2(py, tick, 9) - 0.5) * R * 0.3) | 0 : 0;
    for (let px = 0; px < R; px++) {
      const u = ((px + shift + 0.5) / R) * 2 - 1; const v = ((py + 0.5) / R) * 2 - 1;
      const b = BAYER[(px & 3) + ((py & 3) << 2)];
      const torn = (vnoise(u * 9, v * 9, seed) - 0.5) * 0.045;
      let col = Math.random() < 0.02 + energy * 0.12 ? P.c2 : P.bg;
      if (hero && dist(hero, u - 0.05, v - 0.06) < 0 && b < 0.4) col = P.ink;
      for (const p of pieces) {
        const dd = dist(p, u, v) + torn;
        if (dd >= 0) continue;
        const f = fillAt(p.fill, u, v);
        const grain = fbm(u * 3 + t * 0.05, v * 3 - t * 0.04, seed + p.i, 2);
        col = f < 0.5 ? (b < 0.25 ? cols[p.ink] : P.bg) : grain + (b - 0.5) * 0.5 > 0.78 && p.ink !== 3 ? P.ink : cols[p.ink];
        if (p.outline && dd > -(p.line ?? 0.03)) col = P.ink;
      }
      if (Math.random() < 0.012 + energy * 0.2) col = Math.random() < 0.5 ? P.c3 : P.bg;
      put(d, (py * R + px) * 4, col);
    }
  }
}

/* ---- two-colour print: each ink is its own halftone plate, slightly misregistered ---- */
function renderPrint(d, R, F, seed, P, t, glitch) {
  const pieces = pose(piecesFor(seed), F, t);
  const heroI = pieces.findIndex((p) => p.role === 'hero');
  const mouthI = pieces.findIndex((p) => p.role === 'mouth');
  const rs = mulberry32(seed ^ 0x9e37);
  // plate misregistration, in whole pixels (the distance fields are computed once and read shifted)
  const unit = R / 2;
  const reg = [0, 1, 2].map(() => [Math.round(((rs() - 0.5) * 0.06 + F.yaw * 0.025) * unit), Math.round(((rs() - 0.5) * 0.06 + F.pitch * 0.02) * unit)]);
  const shadow = [Math.round(0.045 * unit), Math.round(0.055 * unit)];
  const cs = Math.max(4, R / 16);
  const ang = [0.26, 1.31, 0.79];
  const cosA = ang.map(Math.cos); const sinA = ang.map(Math.sin);
  const energy = F.motion + glitch;
  const tick = Math.floor(t * 18);
  const paper = P.bg.map((v) => v / 255);
  const inks = [P.c1, P.c2, P.c3].map((c) => c.map((v) => v / 255));
  const black = P.ink.map((v) => v / 255);
  // one distance field per piece per frame
  const N = R * R;
  const fields = pieces.map((p) => {
    const f = new Float32Array(N);
    for (let py = 0; py < R; py++) {
      const v = ((py + 0.5) / R) * 2 - 1;
      for (let px = 0; px < R; px++) f[py * R + px] = dist(p, ((px + 0.5) / R) * 2 - 1, v);
    }
    return f;
  });
  const at = (f, x, y) => (x < 0 || y < 0 || x >= R || y >= R ? 1 : f[y * R + x]);
  const fills = pieces.map((p) => p.fill);
  const dot = (L, px, py, cov) => {
    if (cov <= 0.01) return false;
    const xr = (px * cosA[L] - py * sinA[L]) / cs; const yr = (px * sinA[L] + py * cosA[L]) / cs;
    const fx = xr - Math.floor(xr) - 0.5; const fy = yr - Math.floor(yr) - 0.5;
    return Math.hypot(fx, fy) < Math.sqrt(cov) * 0.74;
  };
  const cov = [0, 0, 0];
  const out = [0, 0, 0];
  for (let py = 0; py < R; py++) {
    const shift = hash2(py >> 2, tick, 5) < energy * 0.3 ? ((hash2(py, tick, 9) - 0.5) * R * 0.25) | 0 : 0;
    const v = ((py + 0.5) / R) * 2 - 1;
    for (let px = 0; px < R; px++) {
      const sx = px + shift;
      const u = ((sx + 0.5) / R) * 2 - 1;
      cov[0] = cov[1] = cov[2] = 0;
      for (let L = 0; L < 3; L++) {
        const qx = sx - reg[L][0]; const qy = py - reg[L][1];
        for (let k = 0; k < pieces.length; k++) {
          if (pieces[k].ink !== L || at(fields[k], qx, qy) >= 0) continue;
          const c = 0.93 * fillAt(fills[k], u, v);
          if (c > cov[L]) cov[L] = c;
        }
      }
      const inMouth = mouthI >= 0 ? at(fields[mouthI], sx, py) : 1;
      // the mouth is opaque: only its own ink prints inside it
      if (inMouth < 0) { for (let L = 0; L < 3; L++) if (L !== pieces[mouthI].ink) cov[L] = 0; }
      // cut-paper shadow under the hero, printed in the cobalt plate
      else if (heroI >= 0 && at(fields[heroI], sx - shadow[0], py - shadow[1]) < 0 && at(fields[heroI], sx, py) >= 0) cov[1] = Math.max(cov[1], 0.32);
      let solid = false;
      for (let k = 0; k < pieces.length && !solid; k++) {
        const p = pieces[k];
        if (p.ink !== 3 && !p.outline) continue;
        if (inMouth < 0 && k !== mouthI) continue;
        const dd = at(fields[k], sx, py);
        if ((p.ink === 3 && dd < 0) || (p.outline && (p.line ? dd < 0 && dd > -p.line : Math.abs(dd) < 0.014))) solid = true;
      }
      out[0] = paper[0]; out[1] = paper[1]; out[2] = paper[2];
      for (let L = 0; L < 3; L++) {
        let on = dot(L, px, py, cov[L]);
        if (L === 0 && energy > 0.02 && Math.random() < energy * 0.12) on = !on;
        if (on) { out[0] *= inks[L][0]; out[1] *= inks[L][1]; out[2] *= inks[L][2]; }
      }
      if (solid) for (let k = 0; k < 3; k++) out[k] = out[k] * 0.12 + black[k] * 0.88;
      const gr = (hash2(px, py, 7) - 0.5) * 0.05;
      const i = (py * R + px) * 4;
      d[i] = clamp(out[0] + gr) * 255; d[i + 1] = clamp(out[1] + gr) * 255; d[i + 2] = clamp(out[2] + gr) * 255; d[i + 3] = 255;
    }
  }
}

import { showCurtain, painted } from './curtain.js';

export const FACELESS_STYLES = [
  { key: 'print', name: 'Print', fn: renderPrint, k: 2.4 },
  { key: 'noise', name: 'Noise', fn: renderNoise, k: 1.6 },
];

// The face model is loaded once per page and shared by every iteration.
let landmarkerPromise = null;
function loadLandmarker() {
  landmarkerPromise ??= (async () => {
    const V = '0.10.14';
    const vision = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/vision_bundle.mjs`);
    const fileset = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}/wasm`);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate },
      outputFaceBlendshapes: true, runningMode: 'VIDEO', numFaces: 1,
    });
    try { return await vision.FaceLandmarker.createFromOptions(fileset, opts('GPU')); }
    catch { return await vision.FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
  })();
  landmarkerPromise.catch(() => { landmarkerPromise = null; });
  return landmarkerPromise;
}

/**
 * Mount the generator. `ui` holds the elements the start screen created:
 * avatar canvas, cam box + canvas, lock label, flash, status, gesture chips, style buttons with thumbs.
 */
export function createFaceless(ui) {
  const S = {
    style: 'print', res: 40, variant: 0, seedBase: (Math.random() * 2 ** 31) | 0, seedLocked: false,
    mode: 'idle', frozen: false, glitch: 0,
    F: { jaw: 0, blinkL: 0, blinkR: 0, smile: 0, brow: 0, yaw: 0, pitch: 0, roll: 0, fx: 0.5, fy: 0.5, size: 0.5, motion: 0, present: 0 },
  };
  const seedNow = () => hashInts(S.seedBase, S.variant * 7919 + 13);
  const actx = ui.avatar.getContext('2d');
  const buf = document.createElement('canvas');
  const bctx = buf.getContext('2d');
  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  const cctx = ui.camView.getContext('2d');
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 48;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  let prevGray = null;
  let landmarker = null;
  let lastLm = null;
  let lockFrames = [];
  let neutralPitch = 0;
  let lostSince = 0;
  let stream = null;
  let raf = 0;
  let alive = true;
  const G = { mouthHold: 0, eyesHold: 0, yawHist: [], cool: 0, waveHold: 0 };
  const status = (msg, err = false) => { ui.status.textContent = msg; ui.status.classList.toggle('err', err); };

  function renderTo(ctx, canvas, R, style, F, seed, t) {
    const st = FACELESS_STYLES.find((s) => s.key === style);
    R = Math.min(192, Math.round(R * (st.k || 1)));
    if (buf.width !== R) { buf.width = R; buf.height = R; }
    const img = bctx.createImageData(R, R);
    st.fn(img.data, R, F, seed, PALETTES[style], t, S.glitch);
    bctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  function setStyle(key) {
    S.style = key;
    ui.styleButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === key)));
  }
  function reroll() { S.variant++; flash(); }
  function flash() { ui.flash.classList.remove('go'); void ui.flash.offsetWidth; ui.flash.classList.add('go'); }
  function toggleFreeze(force) {
    S.frozen = force ?? !S.frozen;
    flash();
    ui.root.classList.toggle('is-frozen', S.frozen);
    ui.snap.textContent = S.frozen ? 'Live' : 'Snap';
    ui.snap.setAttribute('aria-pressed', String(S.frozen));
  }
  function hit(k) { const chip = ui.gestures[k]; chip.classList.add('hit'); setTimeout(() => chip.classList.remove('hit'), 700); }

  async function startCamera() {
    ui.camButton.disabled = true;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      status('Camera needs https or localhost.', true);
      ui.camButton.disabled = false;
      return;
    }
    status('Asking for the camera…');
    // the camera start, model download and first inference are the heavy part: do them behind a curtain
    S.busy = true;
    const curtain = showCurtain(ui.curtainHost || document.body, { title: 'Syncing sensors', lines: ['Camera', 'Face model', 'Calibrating'] });
    await painted();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      if (!alive) { stream.getTracks().forEach((t) => t.stop()); curtain.done(0); return; }
      video.srcObject = stream;
      await video.play();
    } catch (e) {
      const msg = e.name === 'NotAllowedError' ? 'Camera blocked. Allow it in the site settings, then try again.'
        : e.name === 'NotFoundError' ? 'No camera found.'
          : e.name === 'NotReadableError' ? 'Camera is busy in another app.'
            : `Camera failed: ${e.message}`;
      status(msg, true);
      ui.camButton.disabled = false;
      curtain.step(0, false);
      S.busy = false;
      curtain.done(300);
      return;
    }
    curtain.step(0);
    ui.root.classList.add('has-cam');
    ui.camButton.textContent = 'Camera on';
    S.mode = 'simple';
    S.seedLocked = false;
    lockFrames = [];
    ui.lock.textContent = 'SIMPLE';
    status('Camera on. Loading the face model…');
    toggleFreeze(false);
    // the model download can be slow: the curtain waits at most 12 s, then the model keeps loading behind
    let model = null;
    let failed = false;
    const modelP = loadLandmarker().then((m) => { model = m; }, (e) => { failed = true; console.warn(e); });
    await Promise.race([modelP, new Promise((r) => setTimeout(r, 12000))]);
    if (!alive) { curtain.done(0); return; }
    if (model) {
      curtain.step(1);
      await painted();
      // first inference compiles the GPU shaders — pay that cost now, while the curtain is still up
      try { model.detectForVideo(video, performance.now()); } catch { /* warm-up only */ }
      curtain.step(2);
    } else curtain.step(1, false);
    S.busy = false;
    await curtain.done();
    if (!model && !failed) {
      status('Still fetching the face model — simple tracking for now.');
      await modelP;
      if (!alive) return;
    }
    if (model) {
      landmarker = model;
      S.mode = 'mesh';
      ui.lock.textContent = 'READING FACE';
      status('Face model ready. Hold still a second.');
    } else status('Face model unavailable — using simple motion tracking.', true);

  }

  function analyzeSmall() {
    sctx.drawImage(video, 0, 0, 64, 48);
    const d = sctx.getImageData(0, 0, 64, 48).data;
    const gray = new Float32Array(64 * 48);
    let diff = 0; let skx = 0; let sky = 0; let skn = 0; let skMinX = 64; let skMaxX = 0;
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 64; x++) {
        const i = y * 64 + x; const r = d[i * 4]; const g = d[i * 4 + 1]; const b = d[i * 4 + 2];
        const L = r * 0.299 + g * 0.587 + b * 0.114;
        gray[i] = L;
        if (prevGray) diff += Math.abs(L - prevGray[i]);
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b; const crr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (cb > 77 && cb < 127 && crr > 133 && crr < 173 && y < 38) { skx += x; sky += y; skn++; if (x < skMinX) skMinX = x; if (x > skMaxX) skMaxX = x; }
      }
    }
    prevGray = gray;
    const out = { motion: clamp((diff / (64 * 48)) / 18) };
    if (skn > 40) { out.fx = 1 - skx / skn / 64; out.fy = sky / skn / 48; out.size = clamp((skMaxX - skMinX) / 40); }
    return out;
  }

  const P2 = (a, b, w, h) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
  function featuresFromMesh(res) {
    if (!res.faceLandmarks?.length) return null;
    const L = res.faceLandmarks[0]; const w = video.videoWidth; const h = video.videoHeight;
    const bs = {};
    (res.faceBlendshapes?.[0]?.categories || []).forEach((c) => { bs[c.categoryName] = c.score; });
    const nose = L[1]; const lc = L[234]; const rc = L[454]; const top = L[10]; const chin = L[152]; const le = L[33]; const re = L[263];
    const faceW = P2(lc, rc, w, h); const faceH = P2(top, chin, w, h);
    const yaw = ((nose.x - lc.x) / (rc.x - lc.x) - 0.5) * -2.4;
    let pitch = ((nose.y - top.y) / (chin.y - top.y) - 0.5) * 3;
    const roll = -Math.atan2((re.y - le.y) * h, (re.x - le.x) * w);
    let minX = 1; let maxX = 0; let minY = 1; let maxY = 0;
    for (const p of L) { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; }
    if (!S.seedLocked) {
      lockFrames.push([faceH / faceW, P2(le, re, w, h) / faceW, P2(L[168], nose, w, h) / faceH, P2(L[61], L[291], w, h) / faceW, pitch]);
      ui.lock.textContent = `READING ${Math.round(lockFrames.length / 30 * 100)}%`;
      if (lockFrames.length >= 30) {
        const avg = lockFrames[0].map((_, k) => lockFrames.reduce((s, f) => s + f[k], 0) / lockFrames.length);
        S.seedBase = hashInts(...avg.slice(0, 4).map((v) => Math.round(v * 28)));
        neutralPitch = avg[4];
        S.seedLocked = true;
        S.variant = 0;
        ui.lock.textContent = `FACE #${(S.seedBase % 65536).toString(16).toUpperCase().padStart(4, '0')}`;
        status('Face read. This one grew from you.');
        flash();
      }
    }
    pitch -= neutralPitch;
    lastLm = L;
    return {
      jaw: clamp((bs.jawOpen || 0) * 1.4), blinkL: clamp(((bs.eyeBlinkLeft || 0) - 0.15) * 1.6), blinkR: clamp(((bs.eyeBlinkRight || 0) - 0.15) * 1.6),
      smile: clamp(((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) * 0.7), brow: clamp((bs.browInnerUp || 0) * 1.3),
      yaw: clamp(yaw, -1, 1), pitch: clamp(pitch, -1, 1), roll: clamp(roll, -1, 1),
      fx: 1 - (minX + maxX) / 2, fy: (minY + maxY) / 2, size: clamp(((maxX - minX) - 0.2) / 0.4), present: 1,
    };
  }

  // gestures: open mouth (hold) = snap · shake head = another · close eyes (hold) = style · wave = static burst
  function gestures(F, dt, T) {
    if (S.mode === 'idle') return;
    const bar = (k, v) => ui.gestures[k].style.setProperty('--p', clamp(v).toFixed(3));
    if (T < G.cool) { Object.keys(ui.gestures).forEach((k) => bar(k, 0)); return; }
    G.mouthHold = F.jaw > 0.55 ? G.mouthHold + dt : Math.max(0, G.mouthHold - dt * 2);
    bar('mouth', G.mouthHold);
    if (G.mouthHold >= 1) { G.mouthHold = 0; toggleFreeze(true); hit('mouth'); G.cool = T + 1.6; }
    const both = Math.min(F.blinkL, F.blinkR);
    G.eyesHold = both > 0.6 ? G.eyesHold + dt : Math.max(0, G.eyesHold - dt * 2);
    bar('eyes', G.eyesHold);
    if (G.eyesHold >= 1) {
      G.eyesHold = 0;
      const i = FACELESS_STYLES.findIndex((s) => s.key === S.style);
      setStyle(FACELESS_STYLES[(i + 1) % FACELESS_STYLES.length].key);
      hit('eyes');
      G.cool = T + 1.2;
    }
    const side = F.yaw > 0.22 ? 1 : F.yaw < -0.22 ? -1 : 0;
    if (side) { const last = G.yawHist[G.yawHist.length - 1]; if (!last || last.s !== side) G.yawHist.push({ s: side, t: T }); }
    G.yawHist = G.yawHist.filter((e) => T - e.t < 1.6);
    bar('shake', G.yawHist.length / 4);
    if (G.yawHist.length >= 4) { G.yawHist = []; reroll(); hit('shake'); G.cool = T + 1.2; }
    G.waveHold = F.motion > 0.35 ? G.waveHold + dt : Math.max(0, G.waveHold - dt);
    bar('wave', G.waveHold / 0.5);
    if (G.waveHold > 0.5) { S.glitch = 1; hit('wave'); G.waveHold = 0; }
  }

  // Tracked points only — no camera image. Mirrored, scaled to cover the whole screen, one big square each.
  // Tracked points only — no camera image. Over the card they are white on a mix-blend-mode: difference canvas,
  // so they invert what is under them (dark on paper, white on black buttons); outside the card, solid ink.
  // A thin constellation links eyes · nose · mouth · jaw; each point is a reticle with a slow sonar ping.
  const LINKS = [[33, 168], [168, 263], [168, 1], [61, 13], [13, 291], [291, 14], [14, 61], [234, 152], [152, 454], [70, 10], [10, 300], [159, 145], [386, 374]];
  function paintDots() {
    const c = ui.dots;
    if (!c) return;
    const dpr = 1;
    const W = window.innerWidth; const H = window.innerHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!lastLm) return;
    const vw = video.videoWidth || 4; const vh = video.videoHeight || 3;
    const k = Math.max(W / vw, H / vh);
    const ox = (W - vw * k) / 2; const oy = (H - vh * k) / 2;
    const raw = (n) => [ox + (1 - lastLm[n].x) * vw * k, oy + lastLm[n].y * vh * k];
    // zoom the whole face map around its own centre (marks keep their size)
    const ZOOM = 1.8;
    const cen = MESH_DOTS.reduce((acc, n) => { const [x, y] = raw(n); return [acc[0] + x / MESH_DOTS.length, acc[1] + y / MESH_DOTS.length]; }, [0, 0]);
    const at = (n) => { const [x, y] = raw(n); return [cen[0] + (x - cen[0]) * ZOOM, cen[1] + (y - cen[1]) * ZOOM]; };
    const s = Math.max(12, Math.min(W, H) * 0.024);
    const card = c.parentElement?.getBoundingClientRect();
    const over = (x, y) => card && x > card.left && x < card.right && y > card.top && y < card.bottom;
    const T = performance.now() / 1000;
    // over the card: white (inverted by the blend); out on the pale backdrop: near-black ink
    const ink = (x, y) => (over(x, y) ? '#ffffff' : '#0b0d24');
    g.lineWidth = 1.2;
    g.setLineDash([3, 4]);
    for (const [p, q] of LINKS) {
      const [x0, y0] = at(p); const [x1, y1] = at(q);
      g.strokeStyle = ink((x0 + x1) / 2, (y0 + y1) / 2);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.setLineDash([]);
    MESH_DOTS.forEach((n, i) => {
      const [x, y] = at(n);
      const inside = over(x, y);
      g.strokeStyle = g.fillStyle = ink(x, y);
      g.lineWidth = 2;
      if (inside) g.strokeRect(x - s / 2, y - s / 2, s, s);
      else g.fillRect(x - s / 2, y - s / 2, s, s);
      g.fillRect(x - 2, y - 2, 4, 4);
      // reticle arms
      g.lineWidth = 1.5;
      g.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * s * 0.8, y + dy * s * 0.8); g.lineTo(x + dx * s * 1.4, y + dy * s * 1.4); }
      g.stroke();
      // sonar ping, staggered per point
      const ph = (T * 0.7 + i * 0.137) % 1;
      g.globalAlpha = (1 - ph) * 0.8;
      g.lineWidth = 1.2;
      const r = s * (0.7 + ph * 1.6);
      g.strokeRect(x - r, y - r, r * 2, r * 2);
      g.globalAlpha = 1;
    });
  }
  let lastT = performance.now();
  let lastDetect = 0;
  let lastRender = 0;
  let thumbTick = 0;
  const MESH_DOTS = [1, 33, 263, 61, 291, 13, 14, 10, 152, 234, 454, 168, 159, 145, 386, 374, 70, 300];
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const T = now / 1000; const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    const F = S.F;
    if (S.busy) return;
    let target = null;
    const detectDue = now - lastDetect >= 33;
    if (S.mode !== 'idle' && !detectDue) { /* reuse the last reading this frame */ }
    else if (S.mode === 'idle') {
      target = {
        jaw: Math.pow(Math.max(0, Math.sin(T * 1.1)), 6), blinkL: (T % 3.2) < 0.15 ? 1 : 0, blinkR: (T % 3.2) < 0.15 ? 1 : 0,
        smile: 0.5 + 0.5 * Math.sin(T * 0.5), brow: 0.5 + 0.5 * Math.sin(T * 0.8 + 1), yaw: Math.sin(T * 0.6) * 0.55, pitch: Math.sin(T * 0.45) * 0.3,
        roll: Math.sin(T * 0.35) * 0.2, fx: 0.5, fy: 0.5, size: 0.5, motion: 0,
      };
    } else if (video.readyState >= 2) {
      lastDetect = now;
      const a = analyzeSmall();
      target = { motion: a.motion };
      if (S.mode === 'mesh' && landmarker) {
        let res = null;
        try { res = landmarker.detectForVideo(video, now); } catch { /* frame skipped */ }
        const m = res && featuresFromMesh(res);
        if (m) { Object.assign(target, m); lostSince = 0; }
        else {
          lastLm = null;
          Object.assign(target, { jaw: 0, blinkL: 0, blinkR: 0, smile: 0, brow: 0, yaw: 0, pitch: 0, roll: 0, present: 0 });
          if (!lostSince) lostSince = T;
          if (T - lostSince > 2.5 && S.seedLocked) { S.seedLocked = false; lockFrames = []; ui.lock.textContent = 'NO FACE'; }
        }
      } else if (a.fx !== undefined) {
        Object.assign(target, { fx: a.fx, fy: a.fy, size: a.size, yaw: (a.fx - 0.5) * 1.6, pitch: (a.fy - 0.45) * 1.2, jaw: clamp(a.motion * 1.5), smile: 0.3 });
      }
      paintDots();
    }
    if (target && !S.frozen) {
      const fast = ['blinkL', 'blinkR', 'jaw'];
      for (const k in target) F[k] = lerp(F[k], target[k], fast.includes(k) ? 0.55 : 0.25);
    }
    S.glitch = Math.max(0, S.glitch - dt * 1.2);
    if (!S.frozen) gestures(F, dt, T);
    if (!S.frozen && now - lastRender >= 40) { lastRender = now; renderTo(actx, ui.avatar, S.res, S.style, F, seedNow(), T); }
    if (++thumbTick % 40 === 0) for (const b of ui.styleButtons) { const c = b.querySelector('canvas'); renderTo(c.getContext('2d'), c, 22, b.dataset.style, F, seedNow(), T); }
  }

  ui.styleButtons.forEach((b) => b.addEventListener('click', () => { setStyle(b.dataset.style); if (S.frozen) toggleFreeze(false); }));
  ui.camButton.addEventListener('click', startCamera);
  ui.snap.addEventListener('click', () => toggleFreeze());
  ui.reroll.addEventListener('click', () => { reroll(); if (S.frozen) toggleFreeze(false); });
  const keys = (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'n' || e.key === 'N') { reroll(); if (S.frozen) toggleFreeze(false); }
    else if (e.key === '1' || e.key === '2') setStyle(FACELESS_STYLES[+e.key - 1].key);
    else if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); toggleFreeze(); }
  };
  ui.root.addEventListener('keydown', keys);
  setStyle(S.style);
  status('');
  raf = requestAnimationFrame(frame);

  return {
    // the portrait handed to the run: the current (or snapped) frame, square
    snapshot(size = 168) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      c.getContext('2d').drawImage(ui.avatar, 0, 0, size, size);
      return c.toDataURL('image/png');
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      ui.dots?.getContext('2d').clearRect(0, 0, ui.dots.width, ui.dots.height);
      ui.root.removeEventListener('keydown', keys);
    },
  };
}
