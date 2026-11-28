// Basin textures for the observation plate. Each large basin belongs to one faction:
//   0 · M  ink-blue watercolor current with bubbles, dot rain and stars
//   1 · C  pastel organic membranes with gilt rims and magenta mottling
//   2 · H  cyanotype double exposure: soft blue / peach blooms, twigs and a lab grid
//   3 · —  small cyanotype eddy
const TAU = Math.PI * 2;
const SIZE = 344;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
import { seasonalTheme } from './sectors.js';
export const BASIN_FACTIONS = ['M', 'C', 'H'];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function wave(x, y, s) {
  return (Math.sin(x * 1.7 + s) * Math.cos(y * 1.3 - s * 0.7) + Math.sin(x * 0.8 - y * 1.1 + s * 2.3) * 0.6 + Math.cos(x * 2.9 + y * 2.1 + s) * 0.3) / 1.9;
}
function fbm(x, y, s) {
  let v = 0;
  let a = 0.55;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    v += a * wave(x * f, y * f, s + i * 7.3);
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}
function ramp(stops, t) {
  t = clamp(t);
  const n = stops.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const f = t * n - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)];
}

function canvas() {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  return c;
}

let grainPattern = null;
function grain(ctx, alpha) {
  if (!grainPattern) {
    const g = document.createElement('canvas');
    g.width = 96;
    g.height = 96;
    const gx = g.getContext('2d');
    const img = gx.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 120;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gx.putImageData(img, 0, 0);
    grainPattern = g;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(grainPattern, 'repeat');
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.restore();
}

function pixels(ctx, fn) {
  const img = ctx.createImageData(SIZE, SIZE);
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = fn(x / SIZE * 2 - 1, y / SIZE * 2 - 1);
      const i = (y * SIZE + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const P = (u) => (u * 0.5 + 0.5) * SIZE;

function star(ctx, x, y, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i <= points * 2; i++) {
    const a = i / (points * 2) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.stroke();
}

// ───────── M · watercolor current (ref: ink-blue gouache with white flow) ─────────
function paintCurrent(seed, { heat, life, oxygen }) {
  const c = canvas();
  const ctx = c.getContext('2d');
  const random = seeded(seed);
  const s = seed % 97;
  const navy = [hex('#151d63'), hex('#22339a'), hex('#3a5fc0'), hex('#a9bde6'), hex('#f5f4fb')];
  const river = (v) => 0.16 * Math.sin(v * 2.6 + s) + 0.09 * Math.sin(v * 5.3 + s * 0.4);
  const spread = 0.04 + oxygen * 0.09;
  pixels(ctx, (u, v) => {
    const wx = u + 0.32 * fbm(u * 1.4, v * 1.4, s);
    const wy = v + 0.32 * fbm(u * 1.4 + 3, v * 1.4, s + 5);
    const d = wx - river(wy);
    const flow = Math.exp(-(d * d) / spread);
    const cloud = fbm(wx * 2.2, wy * 2.2, s + 11) * 0.5 + 0.5;
    const streak = Math.sin(d * 70 + fbm(wx * 4, wy * 4, s) * 5) > 0.82 ? 0.16 * flow : 0;
    const white = clamp(flow * 1.05 + cloud * cloud * 0.55 * oxygen - 0.18 + streak);
    let col = ramp(navy, clamp(cloud * 0.55 + white * 0.75));
    const warm = heat * white * 0.35;
    col = [mix(col[0], 246, warm), mix(col[1], 214, warm), mix(col[2], 232, warm)];
    return col;
  });
  ctx.lineCap = 'round';
  // the meandering river line, teal and pink
  for (const [off, tint, dash] of [[0, 'rgba(70,190,205,.9)', []], [0.012, 'rgba(255,170,220,.8)', [1, 3]]]) {
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const v = -1 + i / 40;
      const x = P(river(v) + off + 0.03 * Math.sin(v * 9));
      if (i) ctx.lineTo(x, P(v)); else ctx.moveTo(x, P(v));
    }
    ctx.setLineDash(dash);
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // scalloped cloud edges
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 4; k++) {
    let x = random() * SIZE;
    let y = random() * SIZE;
    const dir = random() * TAU;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const nx = x + Math.cos(dir + Math.sin(i) * 0.4) * 10;
      const ny = y + Math.sin(dir + Math.sin(i) * 0.4) * 10;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + nx) / 2 + Math.sin(dir) * 5, (y + ny) / 2 - Math.cos(dir) * 5, nx, ny);
      x = nx;
      y = ny;
    }
    ctx.stroke();
  }
  // dot rain columns
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let k = 0; k < 6; k++) {
    const x0 = random() * SIZE;
    const y0 = random() * SIZE * 0.6;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
      if (random() < 0.25) continue;
      ctx.fillRect(x0 + i * 4, y0 + j * 5, 1.4, 1.4);
    }
  }
  // bubble clusters: count follows local schooling abundance
  const bubbleTints = ['rgba(245,160,215,.9)', 'rgba(120,205,230,.9)', 'rgba(255,255,255,.85)', 'rgba(185,155,240,.9)'];
  const clusters = [[random() * SIZE, random() * SIZE], [random() * SIZE, random() * SIZE]];
  const count = Math.round(14 + life * 46);
  for (let i = 0; i < count; i++) {
    const [cx, cy] = clusters[i % 2];
    const a = random() * TAU;
    const rr = Math.pow(random(), 0.6) * 60;
    ctx.strokeStyle = bubbleTints[i % 4];
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.5 + random() * 6.5, 0, TAU);
    ctx.stroke();
  }
  // stars and chevrons
  ctx.strokeStyle = 'rgba(200,170,240,.9)';
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 4; i++) star(ctx, random() * SIZE, random() * SIZE * 0.5, 5 + random() * 7);
  ctx.strokeStyle = 'rgba(230,235,255,.7)';
  const cx = SIZE * (0.55 + random() * 0.3);
  const cy = SIZE * (0.6 + random() * 0.25);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
    const x = cx + j * 9 + (i % 2) * 4;
    const y = cy + i * 8;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 2);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x + 3, y - 2);
    ctx.stroke();
  }
  // pink dot clusters
  ctx.fillStyle = 'rgba(250,150,205,.9)';
  for (let i = 0; i < 26; i++) {
    const a = random() * TAU;
    const r = random() * 14;
    ctx.beginPath();
    ctx.arc(SIZE * 0.78 + Math.cos(a) * r, SIZE * 0.82 + Math.sin(a) * r, 1.3, 0, TAU);
    ctx.fill();
  }
  grain(ctx, 0.35);
  return c;
}

// ───────── C · organic membranes (ref: pastel holographic specimen collage) ─────────
function blobPath(cx, cy, R, lobes, phase, random) {
  const k = [random() * TAU, random() * TAU, random() * TAU];
  const path = new Path2D();
  for (let i = 0; i <= 90; i++) {
    const a = i / 90 * TAU;
    const r = R * (1 + 0.34 * Math.sin(lobes * a + phase) + 0.12 * Math.sin(7 * a + k[0]) + 0.06 * Math.sin(11 * a + k[1]));
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) path.lineTo(x, y); else path.moveTo(x, y);
  }
  path.closePath();
  return path;
}

function paintMembrane(seed, { heat, life, oxygen }) {
  const c = canvas();
  const ctx = c.getContext('2d');
  const random = seeded(seed);
  const s = seed % 89;
  const paper = [hex('#f7f3f8'), hex('#eef4e2'), hex('#f4e9f6'), hex('#fbf3da')];
  pixels(ctx, (u, v) => ramp(paper, fbm(u * 1.8, v * 1.8, s) * 0.5 + 0.5));
  // iridescent shell at the core
  const shell = blobPath(SIZE * 0.5, SIZE * 0.52, SIZE * 0.24, 3, random() * TAU, random);
  const g = ctx.createLinearGradient(SIZE * 0.3, SIZE * 0.3, SIZE * 0.7, SIZE * 0.75);
  g.addColorStop(0, '#cfe8c9');
  g.addColorStop(0.35, '#f3f0b8');
  g.addColorStop(0.65, '#f2c7da');
  g.addColorStop(1, '#bfe0d6');
  ctx.fillStyle = g;
  ctx.fill(shell);
  ctx.save();
  ctx.clip(shell);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(${random() < 0.5 ? '90,95,90' : '150,110,160'},${0.05 + random() * 0.12})`;
    ctx.beginPath();
    ctx.arc(random() * SIZE, random() * SIZE, 1 + random() * 5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 6; i++) {
    ctx.lineWidth = 1 + random() * 2;
    ctx.beginPath();
    ctx.arc(SIZE * 0.5, SIZE * 0.52, 20 + i * 12, random() * TAU, random() * TAU + 1.6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#9fcfae';
  ctx.stroke(shell);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#b8873a';
  ctx.stroke(shell);
  // petal membranes: count follows attached and drifting life
  const petals = Math.round(3 + life * 6);
  for (let p = 0; p < petals; p++) {
    const a = p / petals * TAU + random() * 0.6;
    const dist = SIZE * (0.26 + random() * 0.16);
    const cx = SIZE / 2 + Math.cos(a) * dist;
    const cy = SIZE / 2 + Math.sin(a) * dist;
    const R = SIZE * (0.07 + random() * 0.06);
    const path = blobPath(cx, cy, R, 4, random() * TAU, random);
    ctx.fillStyle = '#eadcee';
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
    core.addColorStop(0, `rgba(${Math.round(170 + heat * 60)},50,140,${0.55 + heat * 0.25})`);
    core.addColorStop(0.55, 'rgba(190,110,180,.25)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = `rgba(160,50,140,${0.06 + random() * 0.14})`;
      ctx.beginPath();
      ctx.arc(cx + (random() - 0.5) * R * 2.4, cy + (random() - 0.5) * R * 2.4, 0.8 + random() * 3.2, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + oxygen * 0.4})`;
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 1.5 + random() * 2.5;
      ctx.beginPath();
      const sx = cx + (random() - 0.6) * R;
      const sy = cy + (random() - 0.6) * R;
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + R * 0.3, sy - R * 0.4, sx + R * 0.6, sy + R * 0.1, sx + R * 0.7, sy - R * 0.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#a6d2b4';
    ctx.stroke(path);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#c08a3a';
    ctx.stroke(path);
    ctx.fillStyle = '#e48a3d';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, TAU);
    ctx.fill();
  }
  // red spore chain
  ctx.fillStyle = '#d6452f';
  const sx = SIZE * (0.3 + random() * 0.1);
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(sx + i * 6, SIZE * 0.4 + i * 9 + Math.sin(i) * 4, 1.8, 0, TAU);
    ctx.fill();
  }
  grain(ctx, 0.3);
  return c;
}

// ───────── H · cyanotype double exposure (ref: blue / peach photogram with grid) ─────────
function paintCyanotype(seed, { heat, life, oxygen, grid }) {
  const c = canvas();
  const ctx = c.getContext('2d');
  const random = seeded(seed);
  const s = seed % 83;
  const blues = [hex('#1e4fb8'), hex('#4c86d6'), hex('#a8c8ea'), hex('#efe6d8')];
  const peach = hex('#e6b29c');
  pixels(ctx, (u, v) => {
    const a = fbm(u * 1.3, v * 1.3, s) * 0.5 + 0.5;
    let col = ramp(blues, clamp(a * 0.8 + oxygen * 0.25));
    const blush = clamp(fbm(u * 2 + 4, v * 2, s + 3) * 0.9 + 0.1) * heat;
    col = [mix(col[0], peach[0], blush), mix(col[1], peach[1], blush), mix(col[2], peach[2], blush)];
    return col;
  });
  // orchid-like petals, layered and translucent
  const flowers = 2 + Math.round(life * 2);
  for (let f = 0; f < flowers; f++) {
    const cx = random() * SIZE;
    const cy = random() * SIZE;
    const R = 26 + random() * 30;
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * TAU + random() * 0.4;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 0.62, R * 0.42, 0, 0, TAU);
      ctx.fillStyle = 'rgba(70,130,215,.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(235,245,255,.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
    core.addColorStop(0, 'rgba(20,50,150,.75)');
    core.addColorStop(1, 'rgba(20,50,150,0)');
    ctx.fillStyle = core;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  // double exposure softness
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.globalAlpha = 0.65;
  ctx.drawImage(c, 6, -4);
  ctx.restore();
  // white twigs (photogram)
  const branch = (x, y, a, len, w, depth) => {
    if (depth < 0 || len < 4) return;
    const nx = x + Math.cos(a) * len;
    const ny = y + Math.sin(a) * len;
    ctx.strokeStyle = 'rgba(250,250,255,.85)';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + nx) / 2 + (random() - 0.5) * 8, (y + ny) / 2 + (random() - 0.5) * 8, nx, ny);
    ctx.stroke();
    branch(nx, ny, a + (random() - 0.5) * 0.7, len * 0.78, w * 0.72, depth - 1);
    if (random() < 0.55) branch(nx, ny, a + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.5), len * 0.55, w * 0.6, depth - 2);
  };
  branch(-4, SIZE * (0.55 + random() * 0.3), -0.6 - random() * 0.4, 46, 2.6, 6);
  branch(SIZE * 0.3, SIZE + 4, -1.2, 40, 2, 5);
  // lab grid in one corner: density follows compute load
  const step = Math.round(12 - grid * 6);
  const gx = SIZE * 0.55;
  const gy = 0;
  for (let x = gx; x < SIZE; x += step) {
    for (let y = gy; y < SIZE * 0.45; y += step) {
      const fade = clamp(1 - Math.hypot((x - SIZE) / (SIZE * 0.45), (y - gy) / (SIZE * 0.45)));
      if (fade <= 0) continue;
      ctx.strokeStyle = `rgba(255,255,255,${fade * 0.55})`;
      ctx.lineWidth = 0.6;
      ctx.strokeRect(x, y, step, step);
    }
  }
  grain(ctx, 0.5);
  return c;
}

// ───────── sector finish: per-basin colour → print treatment → stamps → pixel mosaic → grain ─────────
// Each faction basin takes its own hue ramp from the season's family (via seasonalTheme), and every
// sector/basin pair gets a different print treatment — five-band poster, bold three-band poster, soft
// tint, halftone screen — with an occasional accent (drip flower, coral cluster, leaves).
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const CANDY = ['#ff7fbf', '#7fe3d4', '#ffe066', '#ff9f68', '#9ec9ff', '#c8a6ff', '#b8f28c', '#ffb3d9'].map(hex);

function palette(theme, index) {
  const trio = theme.trio.map((r) => r.map(hex));
  const own = index < 3 ? index : (index + 1) % 3;
  const next = trio[(own + 1) % 3];
  const other = trio[(own + 2) % 3];
  return { ramp: trio[own], line: next[1], lineDark: next[0], fill: other[2], fillMid: other[1], pop: hex(theme.pop), paper: [255, 250, 242] };
}

// soft treatment: luminance → the basin's own ramp
function tint(ctx, stops, amount) {
  const img = ctx.getImageData(0, 0, SIZE, SIZE);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = ramp(stops, (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255);
    d[i] = mix(d[i], g[0], amount);
    d[i + 1] = mix(d[i + 1], g[1], amount);
    d[i + 2] = mix(d[i + 2], g[2], amount);
  }
  ctx.putImageData(img, 0, 0);
}

// flat treatment: blur, cut into five balanced tone bands, and trace every band edge with a fine light line
function poster(ctx, pal, bold = false) {
  const copy = canvas();
  copy.getContext('2d').drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.drawImage(copy, 0, 0);
  ctx.restore();
  const img = ctx.getImageData(0, 0, SIZE, SIZE);
  const d = img.data;
  const n = SIZE * SIZE;
  const lum = new Float32Array(n);
  for (let p = 0; p < n; p++) lum[p] = 0.3 * d[p * 4] + 0.59 * d[p * 4 + 1] + 0.11 * d[p * 4 + 2];
  const sorted = Float32Array.from(lum).sort();
  const cut = (bold ? [0.34, 0.7] : [0.22, 0.44, 0.64, 0.84]).map((q) => sorted[Math.floor(q * (n - 1))]);
  const [dark, mid, light] = pal.ramp;
  // lifted shadows and a pastel spot band: flat poster colour without muddy mixes
  const bands = bold
    ? [lerp3(dark, mid, 0.45), mid, lerp3(light, pal.pop, 0.35)]
    : [lerp3(dark, mid, 0.28), lerp3(dark, mid, 0.68), mid, lerp3(light, pal.pop, 0.5), light];
  const level = new Uint8Array(n);
  for (let p = 0; p < n; p++) level[p] = cut.filter((c) => lum[p] > c).length;
  for (let p = 0; p < n; p++) {
    const x = p % SIZE;
    const reach = bold ? 2 : 1;
    let edge = false;
    for (let k = 1; k <= reach && !edge; k++) {
      edge = (x < SIZE - k && level[p] !== level[p + k]) || (p + SIZE * k < n && level[p] !== level[p + SIZE * k]);
    }
    const c = edge ? lerp3(pal.paper, bands[level[p]], bold ? 0.05 : 0.18) : bands[level[p]];
    d[p * 4] = c[0];
    d[p * 4 + 1] = c[1];
    d[p * 4 + 2] = c[2];
  }
  ctx.putImageData(img, 0, 0);
}

function halftone(ctx, pal) {
  tint(ctx, pal.ramp, 0.92);
  const img = ctx.getImageData(0, 0, SIZE, SIZE).data;
  ctx.fillStyle = rgba(lerp3(pal.ramp[0], pal.ramp[1], 0.3), 0.55);
  for (let y = 4; y < SIZE; y += 8) {
    for (let x = 4 + ((y / 8) % 2) * 4; x < SIZE; x += 8) {
      const i = (y * SIZE + x) * 4;
      const L = (img[i] + img[i + 1] + img[i + 2]) / 765;
      ctx.beginPath();
      ctx.arc(x, y, (1 - L) * 3.8 + 0.3, 0, TAU);
      ctx.fill();
    }
  }
}

// a heavy line wrapped in a hairline halo — the inked-ironwork look of the references
function inked(ctx, path, w, main, halo = 'rgba(255,250,242,.85)') {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = w + 2.4;
  ctx.strokeStyle = halo;
  ctx.stroke(path);
  ctx.lineWidth = w;
  ctx.strokeStyle = main;
  ctx.stroke(path);
}

const STAMPS = {
  // drip flowers: spokes from a splashed core, each ending in a drop, with looping petals between
  drip(ctx, pal, random, k, life) {
    const line = rgba(pal.line, 0.95);
    const count = 1 + Math.round(life * 2);
    for (let f = 0; f < count; f++) {
      const cx = SIZE * (0.2 + random() * 0.6);
      const cy = SIZE * (0.3 + random() * 0.6);
      const spokes = 9 + Math.floor(random() * 5);
      const L = SIZE * (0.2 + random() * 0.14) * Math.min(1.4, k * 0.8);
      const path = new Path2D();
      const tips = [];
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * TAU + random() * 0.3;
        const len = L * (0.7 + random() * 0.45);
        const tx = cx + Math.cos(a) * len;
        const ty = cy + Math.sin(a) * len;
        path.moveTo(cx, cy);
        path.quadraticCurveTo(cx + Math.cos(a + 0.35) * len * 0.55, cy + Math.sin(a + 0.35) * len * 0.55, tx, ty);
        tips.push([tx, ty, a]);
      }
      for (let i = 0; i < tips.length; i += 2) {
        const [x1, y1] = tips[i];
        const [x2, y2] = tips[(i + 1) % tips.length];
        path.moveTo(x1, y1);
        path.bezierCurveTo(x1 + (x1 - cx) * 0.5, y1 + (y1 - cy) * 0.5, x2 + (x2 - cx) * 0.5, y2 + (y2 - cy) * 0.5, x2, y2);
      }
      inked(ctx, path, 1.8 * k, line);
      for (const [tx, ty, a] of tips) {
        ctx.fillStyle = line;
        ctx.beginPath();
        ctx.ellipse(tx + Math.cos(a) * 2 * k, ty + Math.sin(a) * 2 * k, 2.4 * k, 3.4 * k, a + Math.PI / 2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = rgba(pal.pop, 0.95);
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * TAU;
        const r = (5 + (i % 3) * 2.2) * k;
        if (i) ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.fill();
    }
  },

  // leaf silhouettes: flat-filled veined leaves with a fine light edge
  leaf(ctx, pal, random, k, life) {
    const edge = rgba(pal.paper, 0.9);
    ctx.lineWidth = 1.1 * Math.min(k, 2);
    for (let l = 0; l < 4 + Math.round(life * 3); l++) {
      const x = random() * SIZE;
      const y = random() * SIZE;
      const a = random() * TAU;
      const len = (26 + random() * 26) * Math.min(k, 2);
      const w = len * 0.36;
      const ex = x + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      const nx = -Math.sin(a) * w;
      const ny = Math.cos(a) * w;
      const leaf = new Path2D();
      leaf.moveTo(x, y);
      leaf.quadraticCurveTo((x + ex) / 2 + nx, (y + ey) / 2 + ny, ex, ey);
      leaf.quadraticCurveTo((x + ex) / 2 - nx, (y + ey) / 2 - ny, x, y);
      ctx.fillStyle = rgba(pal.fillMid, 0.5);
      ctx.fill(leaf);
      ctx.strokeStyle = edge;
      ctx.stroke(leaf);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      for (let v = 1; v < 5; v++) {
        const t = v / 5;
        const px = x + (ex - x) * t;
        const py = y + (ey - y) * t;
        ctx.moveTo(px, py);
        ctx.lineTo(px + (nx * 0.6 + Math.cos(a) * w * 0.4) * (1 - t), py + (ny * 0.6 + Math.sin(a) * w * 0.4) * (1 - t));
      }
      ctx.stroke();
    }
  },

  // coral cluster: candy-coloured blobs packed with dots, rings, scales and eyes, plus tentacles and a star
  coral(ctx, pal, random, k, life) {
    const ox = SIZE * (0.3 + random() * 0.4);
    const oy = SIZE * (0.3 + random() * 0.4);
    const ink = rgba(pal.ramp[0], 0.55);
    const swatch = () => CANDY[Math.floor(random() * CANDY.length)];
    for (let t = 0; t < 7; t++) {
      const a = random() * TAU;
      ctx.strokeStyle = rgba(swatch(), 0.9);
      ctx.lineWidth = (2 + random() * 2) * Math.min(k, 2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      let x = ox;
      let y = oy;
      ctx.moveTo(x, y);
      for (let i = 0; i < 6; i++) {
        x += Math.cos(a + Math.sin(i * 1.3) * 0.6) * 14 * Math.min(k, 2);
        y += Math.sin(a + Math.sin(i * 1.3) * 0.6) * 14 * Math.min(k, 2);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const blobs = Math.round(10 + life * 16);
    for (let b = 0; b < blobs; b++) {
      const a = random() * TAU;
      const dist = Math.sqrt(random()) * SIZE * 0.34;
      const cx = ox + Math.cos(a) * dist;
      const cy = oy + Math.sin(a) * dist;
      const r = (6 + random() * 18) * Math.min(k, 1.8);
      const col = swatch();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fillStyle = rgba(col, 0.92);
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.save();
      ctx.clip();
      const dark = rgba(lerp3(col, pal.ramp[0], 0.45), 0.75);
      const kind = Math.floor(random() * 3);
      if (kind === 0) {
        ctx.fillStyle = dark;
        for (let i = 0; i < r * 1.4; i++) { ctx.beginPath(); ctx.arc(cx + (random() - 0.5) * r * 2, cy + (random() - 0.5) * r * 2, 0.8 + random() * 1.4, 0, TAU); ctx.fill(); }
      } else if (kind === 1) {
        ctx.strokeStyle = dark;
        for (let rr = r * 0.25; rr < r; rr += 3) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke(); }
      } else {
        ctx.strokeStyle = dark;
        for (let yy = cy - r; yy < cy + r; yy += 4) for (let xx = cx - r + ((yy / 4) % 2) * 2.5; xx < cx + r; xx += 5) { ctx.beginPath(); ctx.arc(xx, yy, 2.5, 0, Math.PI); ctx.stroke(); }
      }
      ctx.restore();
    }
    ctx.fillStyle = rgba(pal.pop, 0.9);
    ctx.strokeStyle = ink;
    const sx = ox + (random() - 0.5) * SIZE * 0.5;
    const sy = oy + (random() - 0.5) * SIZE * 0.5;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const r = (i % 2 ? 6 : 16) * Math.min(k, 2);
      if (i) ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); else ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    ctx.fill();
    ctx.stroke();
  },
};

// treatment + stamps; sector z, basin i picks COMBOS[(2z + 3i) % n] so neighbours never repeat a recipe
const COMBOS = [
  ['poster'], ['tint'], ['poster3', 'drip'], ['halftone'], ['poster'], ['tint', 'coral'], ['poster3'], ['halftone', 'leaf'], ['tint'],
];
// texture → plate scale differs per basin; stamps grow on the small basins so they read at the same size
const STAMP_SCALE = [1, 1.45, 1.9, 2.6];

function mosaic(ctx, theme, random) {
  const block = 7;
  const img = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const ang = random() * TAU;
  const cx = SIZE / 2 + Math.cos(ang) * SIZE * 0.28;
  const cy = SIZE / 2 + Math.sin(ang) * SIZE * 0.28;
  const reach = SIZE * (0.2 + random() * 0.08);
  const q = (v) => Math.round(v / 255 * 6) / 6 * 255;
  for (let y = 0; y < SIZE; y += block) {
    for (let x = 0; x < SIZE; x += block) {
      const dist = Math.hypot(x - cx, y - cy) / reach;
      if (dist > 1 || random() < dist * dist) continue;
      const i = ((Math.min(SIZE - 1, y + (block >> 1))) * SIZE + Math.min(SIZE - 1, x + (block >> 1))) * 4;
      ctx.fillStyle = `rgb(${q(img[i])},${q(img[i + 1])},${q(img[i + 2])})`;
      ctx.fillRect(x, y, block, block);
    }
  }
  const accents = [hex(theme.accentA), hex(theme.accentB), hex(theme.pop)];
  for (let k = 0; k < 26; k++) {
    const a = random() * TAU;
    const r = Math.sqrt(random()) * reach * 1.15;
    ctx.fillStyle = rgba(accents[k % 3], 0.85);
    ctx.fillRect(Math.round((cx + Math.cos(a) * r) / 3) * 3, Math.round((cy + Math.sin(a) * r) / 3) * 3, 3, 3);
  }
}

function finish(c, theme, zoneIndex, index, life) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const random = seeded(zoneIndex * 977 + index * 131 + 17);
  const pal = palette(theme, index);
  const [treatment, ...stamps] = COMBOS[(zoneIndex * 2 + index * 3) % COMBOS.length];
  if (treatment === 'poster') poster(ctx, pal);
  else if (treatment === 'poster3') poster(ctx, pal, true);
  else if (treatment === 'halftone') halftone(ctx, pal);
  else tint(ctx, pal.ramp, 0.9);
  for (const stamp of stamps) STAMPS[stamp](ctx, pal, random, STAMP_SCALE[index], life);
  if (index === zoneIndex % 3) mosaic(ctx, theme, random);
  grain(ctx, 0.28);
  return c;
}

export function makeBasinTextures(zoneIndex, zone, season = 0) {
  const oxygen = clamp((zone?.oxygen ?? 75) / 100);
  const heat = clamp(((zone?.temperature ?? 18) - 13) / 14 + ((zone?.computePower ?? 60) - 60) / 160);
  const seed = 4158 + zoneIndex * 251;
  const theme = seasonalTheme(zoneIndex, season);
  const lives = [
    clamp((zone?.fish?.forageFish ?? 7) / 10),
    clamp(((zone?.biofilm ?? 25) + (zone?.jellyAdults ?? 25) + (zone?.sponges ?? 15)) / 130),
    clamp(((zone?.fleet?.trawler ?? 1) + (zone?.fleet?.small ?? 1)) / 4),
    0.3,
  ];
  return [
    paintCurrent(seed, { heat, oxygen, life: lives[0] }),
    paintMembrane(seed + 487, { heat, oxygen, life: lives[1] }),
    paintCyanotype(seed + 974, { heat, oxygen, life: lives[2], grid: clamp((zone?.computePower ?? 60) / 100) }),
    paintCyanotype(seed + 1461, { heat: heat * 0.6, oxygen, life: 0.2, grid: 0.2 }),
  ].map((c, i) => finish(c, theme, zoneIndex, i, lives[i]));
}
