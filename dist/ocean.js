import { makeBasinTextures, BASIN_FACTIONS } from './basins.js';
import { themeFor, seasonOf, seasonalTheme } from './sectors.js';

export const OCEAN_SECTORS = [
  'Shelf Array', 'Kelp Forest', 'Glass Reef', 'Midwater Channel', 'Tidal Basin',
  'Sponge Garden', 'Silt Plain', 'Vent Ridge', 'Subsea Trench', 'Outer Current',
];
export const OBSERVATION_BASES = ['Survey Perch', 'Transect Point', 'Relay Dock'];

const BOARD_PATH = 'M257 525 L257 474 L167 474 Q153 474 153 460 L153 429 H177 V340 H147 Q130 340 130 326 V246 Q130 232 144 232 H218 V141 H253 V68 Q253 51 270 51 H664 V36 H867 Q888 36 888 57 V154 H873 V289 H896 V385 Q896 403 878 403 H866 V479 H819 V499 H866 V524 Q866 537 852 537 H271 Q257 537 257 525 Z';
const boardWidth = 960;
const boardHeight = 560;
const tau = Math.PI * 2;
const ink = '#30313e';
const graphite = '#454651';
const keyBlack = '#1d1c26';
const steel = '#dde2ec';
const enamel = '#d9ddf7';
const iris = '#cdb9ff';
const pink = '#ffc6ef';
const ivory = '#fbfaff';

const hues = [
  ['#f4c8ef', '#9bb9eb', '#c0cfd6'], ['#d7d8ec', '#9bc0ad', '#c1d7cd'],
  ['#f3c6e8', '#a0c4ec', '#d0d9d4'], ['#d4c2ed', '#91b9e0', '#b8ceda'],
  ['#f2c8e5', '#9bbde9', '#c4d4c6'], ['#e6c1ed', '#b0abc7', '#c1d5ce'],
  ['#e7d6e2', '#b6c6d7', '#dddbce'], ['#f0bfdf', '#a9a9e2', '#c7bfd6'],
  ['#d1b4e8', '#8ba8d2', '#b4c2cb'], ['#e1c7ed', '#8bb9dc', '#c4d6cc'],
];
const reservoirs = [
  { x: 392, y: 247, r: 134 }, { x: 590, y: 213, r: 88 },
  { x: 514, y: 409, r: 67 }, { x: 357, y: 424, r: 39 },
];
const homeView = [
  { angle: 0, pan: 0, zoom: 1 }, { angle: 0.42, pan: 16, zoom: 1.13 }, { angle: -0.52, pan: -13, zoom: 1.06 },
];
const operations = {
  compute: { tank: 0, tint: '#fae1ff' }, clean: { tank: 2, tint: '#e2f2ee' },
  replace: { tank: 2, tint: '#e4d6fb' }, redirect: { tank: 1, tint: '#fce9ff' },
  suggest: { tank: 3, tint: '#f8d1ff' }, settle: { tank: 0, tint: '#e0d7fc' },
};
const defaultZones = Array.from({ length: 10 }, (_, index) => ({
  cargo: 3, small: index < 2 ? 2 : 1, trawler: index < 8 ? 1 : 0,
}));
const fleetLimits = { cargo: 12, small: 5, trawler: 3 };
const clamp = (value, min, max) => Math.min(max, Math.max(value, min));
const mix = (a, b, t) => a + (b - a) * t;

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function smooth(first, last, value) {
  const t = clamp((value - first) / (last - first), 0, 1);
  return t * t * (3 - 2 * t);
}

function color(hex) {
  return [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function circle(ctx, x, y, r, fill, stroke = ink, size = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = size;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function strokePath(ctx, path, stroke = ink, size = 1) {
  ctx.lineWidth = size;
  ctx.strokeStyle = stroke;
  ctx.stroke(new Path2D(path));
}

function filledPath(ctx, path, fill, stroke = ink, size = 1) {
  const shape = new Path2D(path);
  ctx.fillStyle = fill;
  ctx.fill(shape);
  if (stroke) {
    ctx.lineWidth = size;
    ctx.strokeStyle = stroke;
    ctx.stroke(shape);
  }
}

function trace(ctx, points, stroke = ink, size = 1) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = size;
  ctx.stroke();
}

function chip(ctx, x, y, size = 8, fill = steel, stroke = ink) {
  ctx.fillStyle = fill;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = .8;
  ctx.strokeRect(x - size / 2, y - size / 2, size, size);
}

function arc(ctx, x, y, r, start, end, stroke, size = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = size;
  ctx.stroke();
}

function word(ctx, text, x, y, size = 9, tint = ink) {
  ctx.fillStyle = tint;
  ctx.font = `400 ${size}px "Futura Local Light", Jost, sans-serif`;
  ctx.fillText(text, x, y);
}

// Package leads: groups of fine metal pins along the straight edges of the plate's outline,
// [x, y, length, direction] where direction is the outward normal.
const LEAD_RUNS = [
  [492, 51, 150, 'up'], [690, 36, 150, 'up'],
  [300, 537, 120, 'down'], [520, 537, 110, 'down'], [700, 537, 110, 'down'],
  [888, 72, 70, 'right'], [896, 300, 76, 'right'], [866, 412, 56, 'right'],
  [130, 252, 64, 'left'], [218, 152, 66, 'left'], [253, 78, 52, 'left'], [257, 482, 34, 'left'],
];
function metal(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  [[0, '#f6f7fb'], [.22, '#a7aec0'], [.45, '#eef0f6'], [.62, '#8a92a6'], [.8, '#dfe3ec'], [1, '#9aa2b5']].forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function paintLeads(ctx) {
  const pitch = 7.5;
  const len = 8.5;
  const w = 2.6;
  for (const [x, y, span, dir] of LEAD_RUNS) {
    const count = Math.floor(span / pitch);
    for (let i = 0; i < count; i++) {
      const along = i * pitch;
      const vertical = dir === 'up' || dir === 'down';
      const px = vertical ? x + along : dir === 'right' ? x - 1 : x - len + 1;
      const py = vertical ? (dir === 'up' ? y - len + 1 : y - 1) : y + along;
      const rw = vertical ? w : len;
      const rh = vertical ? len : w;
      ctx.fillStyle = vertical ? metal(ctx, px, 0, px + w, 0) : metal(ctx, 0, py, 0, py + w);
      ctx.fillRect(px, py, rw, rh);
      ctx.lineWidth = .45;
      ctx.strokeStyle = '#3b4252';
      ctx.strokeRect(px, py, rw, rh);
      // solder foot: a darker tip
      ctx.fillStyle = 'rgba(40,46,62,.55)';
      if (dir === 'up') ctx.fillRect(px, py, rw, 1.6);
      if (dir === 'down') ctx.fillRect(px, py + rh - 1.6, rw, 1.6);
      if (dir === 'left') ctx.fillRect(px, py, 1.6, rh);
      if (dir === 'right') ctx.fillRect(px + rw - 1.6, py, 1.6, rh);
    }
  }
}

function paintChassis(ctx, t) {
  paintLeads(ctx);
  const outline = new Path2D(BOARD_PATH);
  ctx.fillStyle = t.board;
  ctx.fill(outline);
  ctx.save();
  ctx.clip(outline);
  // engraved inset: a hairline of brushed metal 6px inside the edge
  ctx.lineJoin = 'round';
  ctx.lineWidth = 13.5;
  ctx.strokeStyle = metal(ctx, 130, 36, 896, 537);
  ctx.stroke(outline);
  ctx.lineWidth = 11.2;
  ctx.strokeStyle = t.board;
  ctx.stroke(outline);
  ctx.restore();
  // package edge: dark hairline under a thin polished-metal rim
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2b3142';
  ctx.stroke(outline);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = metal(ctx, 130, 36, 896, 537);
  ctx.stroke(outline);
  ctx.save();
  ctx.clip(outline);
  const random = seeded(6328);
  for (let dot = 0; dot < 9000; dot++) {
    const opacity = random() * .07;
    ctx.fillStyle = dot % 3 ? `rgba(30,40,110,${opacity})` : `rgba(255,250,255,${opacity * 2})`;
    ctx.fillRect(random() * boardWidth, random() * boardHeight, random() * 1.8 + .2, .3 + random() * .8);
  }
  ctx.globalAlpha = .42;
  for (let x = 28; x <= 932; x += 21) {
    for (let y = 15; y <= 555; y += 21) {
      ctx.fillStyle = t.grid;
      ctx.fillRect(x, y, .95, .95);
    }
  }
  // Pixel fields: two corners of the enamel dissolve into a quantised dot-matrix in the sector accents.
  ctx.globalAlpha = 1;
  for (const [x0, y0, w, h, fromRight] of [[664, 40, 210, 112, true], [262, 478, 190, 46, false]]) {
    for (let y = y0; y < y0 + h; y += 6) {
      for (let x = x0; x < x0 + w; x += 6) {
        const t0 = fromRight ? (x - x0) / w : 1 - (x - x0) / w;
        const v = random();
        if (v > t0 * t0 * .9) continue;
        ctx.fillStyle = v < t0 * .25 ? t.accentA : v < t0 * .5 ? t.grid : t.accentB;
        ctx.globalAlpha = .18 + t0 * .5;
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  filledPath(ctx, 'M265 524 L265 489 H278 V515 H786 L795 524 Z', t.accentB, '#526071', .77);
  strokePath(ctx, 'M269 67 H652 M680 51 H858 Q875 51 875 67 V137 M879 342 V384 H854 V467 M835 483 H803 V512 H439 M267 144 H275 M145 244 V318 Q145 329 153 329 H188', '#e5e9f1', 1.0);
  strokePath(ctx, 'M168 462 H239 V480 M277 530 H436 M870 186 V285 H884 V318 M763 69 H805 V152 Q805 162 818 162 H847', '#74849e', .8);
  filledPath(ctx, 'M234 442 H217 Q175 382 180 301 Q188 139 348 71 H385 Q221 116 207 298 Q204 386 245 448 Z', t.accentB, '#495165', 1.2);
  filledPath(ctx, 'M226 441 H216 Q172 374 180 295 Q192 143 345 73 L370 74 Q219 138 202 296 Q196 374 226 441 Z', t.accentA, '#63617a', .8);
  arc(ctx, 450, 297, 244, Math.PI * .65, Math.PI * 1.72, '#505867', 1);
  arc(ctx, 450, 297, 249, Math.PI * .72, Math.PI * 1.47, '#8997a0', 1);
  circle(ctx, 450, 297, 221, graphite, '#323341', 1.3);
  circle(ctx, 484, 279, 133, '#232530', '#383444', .85);
  arc(ctx, 450, 297, 213, Math.PI * .04, Math.PI * 1.22, '#60616c', .8);
  arc(ctx, 450, 297, 189, Math.PI * .33, Math.PI * 1.34, '#5c5d67', .7);
  arc(ctx, 450, 297, 208, Math.PI * 1.36, Math.PI * 1.87, '#747181', .85);
  arc(ctx, 450, 297, 172, Math.PI * 1.37, Math.PI * 2.29, '#343443', .9);
  arc(ctx, 450, 297, 161, Math.PI * 1.24, Math.PI * 2.42, '#333442', .9);
  arc(ctx, 450, 297, 148, Math.PI * .24, Math.PI * 1.28, '#5b5c67', .58);
  for (let tick = 0; tick < 54; tick++) {
    const angle = tick / 54 * tau;
    const r = tick % 3 ? 3 : 8;
    const a = Math.cos(angle);
    const b = Math.sin(angle);
    trace(ctx, [[450 + a * 213, 297 + b * 213], [450 + a * (213 - r), 297 + b * (213 - r)]], tick % 3 ? '#63646f' : '#88818e', .65);
  }
  for (const [x, y] of [[159, 249], [159, 322], [267, 65], [265, 521], [853, 519], [869, 56], [880, 384]]) {
    circle(ctx, x, y, 4.6, t.accentB, '#4e5e74', .8);
    circle(ctx, x, y, 1.4, '#586581', null);
  }

  strokePath(ctx, 'M24 122 H95 V108 H140 M36 118 V126 M57 118 V126 M78 118 V126 M24 462 H123 V453 H184 M75 470 H135 V474 H185', '#667886', .9);
  for (const [x, y] of [[24, 122], [140, 108], [24, 462], [184, 453], [185, 474]]) {
    chip(ctx, x, y, 5, '#dce7e7', '#63717e');
  }
  strokePath(ctx, 'M23 121 H30 V136 M24 472 H33 M24 472 V527 H36 M761 80 H746 V112 H761 M742 90 H767 M868 509 H901 M901 509 V491', '#526271', .9);
  for (const [index, x] of [74, 104, 134, 164, 194].entries()) {
    const y = 140 + 5 * (index % 2);
    trace(ctx, [[x, y], [x, y + 28]], '#475361', .9);
    chip(ctx, x, y, 5.5, index === 2 ? pink : steel, '#475361');
    circle(ctx, x, y + 28, 2.55, index === 2 ? iris : enamel, '#475361', .9);
  }
  strokePath(ctx, 'M74 173 V183 Q74 195 89 195 H178 Q194 195 194 183 V175', '#526271', 1.1);
  filledPath(ctx, 'M46 346 H90 V338 H122 V383 H74 V374 H46 Z', '#eef1f6', '#2a3046', 1);
  strokePath(ctx, 'M66 353 H113 M66 372 H113 M85 383 V407 H177 M120 343 H153 M46 360 H28 V396 H44', '#63717f', .8);
  for (const x of [70, 97, 109]) chip(ctx, x, 407, 4.5, enamel, '#5e6877');
  paintHairlines(ctx);
  // pin-1 index: a filled triangle in the first corner, like an IC package
  filledPath(ctx, 'M262 60 H276 L262 74 Z', '#2b3142', null);
  circle(ctx, 286, 62, 2.2, null, '#2b3142', .7);
  ctx.save();
  ctx.font = '500 6.4px "Futura Local Light", Jost, sans-serif';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2.2px';
  ctx.fillStyle = 'rgba(43,49,66,.62)';
  ctx.fillText('KLVN · PELAGIC CORTEX · PKG QFP-212 · REV 3.0', 470, 510);
  ctx.restore();
}


// Engraved metal: every line drawn twice — a dark cut and a polished lip half a pixel above.
function etch(ctx, draw, width = .55, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = 'rgba(44,52,72,.55)';
  ctx.translate(0, .45);
  ctx.beginPath(); draw(); ctx.stroke();
  ctx.translate(0, -.9);
  ctx.strokeStyle = metal(ctx, 0, 0, boardWidth, boardHeight);
  ctx.beginPath(); draw(); ctx.stroke();
  ctx.restore();
}
function paintHairlines(ctx) {
  const outline = new Path2D(BOARD_PATH);
  ctx.save();
  ctx.clip(outline);
  // orbit: concentric guilloché hairlines around the cortex disc
  for (const [r, a0, a1] of [[226, -.12, .58], [230, .9, 1.62], [234, -.08, .44], [238, 1.02, 1.5], [254, .1, .36], [258, 1.12, 1.4]]) {
    etch(ctx, () => ctx.arc(450, 297, r, Math.PI * a0, Math.PI * a1), .5);
  }
  // die texture: fields of fine parallel rules, like the metal layer of a real die
  const field = (x, y, w, h, pitch, vertical) => etch(ctx, () => {
    if (vertical) for (let p = x; p <= x + w; p += pitch) { ctx.moveTo(p, y); ctx.lineTo(p, y + h); }
    else for (let p = y; p <= y + h; p += pitch) { ctx.moveTo(x, p); ctx.lineTo(x + w, p); }
  }, .42, .85);
  field(34, 212, 92, 96, 3, true);
  field(812, 404, 92, 60, 3, false);
  field(300, 40, 120, 12, 2.4, false);
  field(864, 162, 30, 120, 2.6, true);
  // bus: eight hairlines running together, turning 45° corners
  for (let k = 0; k < 8; k++) {
    const d = k * 3.2;
    etch(ctx, () => {
      ctx.moveTo(140, 520 - d); ctx.lineTo(206 - d, 520 - d); ctx.lineTo(236 - d, 490 - d); ctx.lineTo(236 - d, 470);
    }, .45);
    etch(ctx, () => {
      ctx.moveTo(706 + d, 30); ctx.lineTo(706 + d, 44); ctx.lineTo(728 + d, 66); ctx.lineTo(760, 66 + 0 * d);
    }, .45, .8);
    etch(ctx, () => {
      ctx.moveTo(930, 330 + d); ctx.lineTo(902, 330 + d); ctx.lineTo(884 - d * .4, 348 + d * .6);
    }, .45, .8);
  }
  // registration crosses and a fine frame inset along the package edge
  for (const [x, y] of [[300, 90], [620, 520], [880, 120], [60, 420]]) {
    etch(ctx, () => { ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.moveTo(x + 4, y); ctx.arc(x, y, 4, 0, tau); }, .5);
  }
  ctx.restore();
  ctx.save();
  ctx.lineWidth = .5;
  ctx.strokeStyle = metal(ctx, 0, 0, boardWidth, boardHeight);
  ctx.globalAlpha = .9;
  ctx.setLineDash([22, 3, 2, 3]);
  ctx.translate(boardWidth / 2, boardHeight / 2);
  ctx.scale(.982, .97);
  ctx.translate(-boardWidth / 2, -boardHeight / 2);
  ctx.stroke(outline);
  ctx.restore();
}

function periodic(x, y, s) {
  const u = x / s * tau;
  const v = y / s * tau;
  return Math.sin(u * 2 + Math.cos(v) * 1.3) * Math.cos(v * 3) + .6 * Math.sin(u * 3 + v) + .4 * Math.cos(u - v * 2);
}

// Cyanotype water: blurred blue blooms and halftone "chain" rings on paper, tileable.
function paintWaterTile(t) {
  const [br, bg, bb] = t.bloom;
  const s = 420;
  const canvas = canvasOf(s, s);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = t.ground;
  ctx.fillRect(0, 0, s, s);
  const random = seeded(9091);
  for (let i = 0; i < 16; i++) {
    const x = random() * s;
    const y = random() * s;
    const r = 40 + random() * 120;
    const a = .26 + random() * .34;
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, `rgba(${br},${bg},${bb},${a})`);
      g.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  for (let y = 0; y < s; y += 7) {
    for (let x = 0; x < s; x += 7) {
      const v = periodic(x, y, s);
      const band = Math.abs(((v * 2.2) % 1 + 1) % 1 - .5);
      if (v > .15) {
        ctx.fillStyle = `rgba(${br},${bg},${bb},${.12 + v * .18})`;
        ctx.beginPath();
        ctx.arc(x + 3.5, y + 3.5, Math.min(3.2, v * 2.4), 0, tau);
        ctx.fill();
      }
      if (band < .06) {
        ctx.strokeStyle = `rgba(${br},${bg},${bb},.38)`;
        ctx.lineWidth = .9;
        ctx.beginPath();
        ctx.arc(x + 3.5, y + 3.5, 3.4, 0, tau);
        ctx.stroke();
      }
    }
  }
  // silver contour hairlines: three isolines of the same field, dark cut + light lip
  const levels = [-0.55, 0.05, 0.85];
  for (let y = 0; y < s; y += 1.5) {
    for (let x = 0; x < s; x += 1.5) {
      const v = periodic(x, y, s);
      for (const level of levels) {
        const d = Math.abs(v - level);
        if (d < .028) {
          ctx.fillStyle = 'rgba(70,82,110,.42)';
          ctx.fillRect(x, y + .6, 1.1, .8);
          ctx.fillStyle = 'rgba(250,252,255,.85)';
          ctx.fillRect(x, y - .2, 1.1, .7);
        }
      }
    }
  }
  // a sparse engraved rule grid with tiny registration crosses (period 70 divides the tile)
  ctx.lineWidth = .5;
  for (let p = 0; p < s; p += 70) {
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.moveTo(p + .5, 0); ctx.lineTo(p + .5, s); ctx.moveTo(0, p + .5); ctx.lineTo(s, p + .5); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,92,120,.22)';
    ctx.beginPath(); ctx.moveTo(p + 1.2, 0); ctx.lineTo(p + 1.2, s); ctx.moveTo(0, p + 1.2); ctx.lineTo(s, p + 1.2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(60,70,96,.6)';
  ctx.lineWidth = .7;
  for (let y = 35; y < s; y += 70) for (let x = 35; x < s; x += 140) {
    const ox = (y / 70) % 2 ? 70 : 0;
    ctx.beginPath(); ctx.moveTo(x + ox - 4, y); ctx.lineTo(x + ox + 4, y); ctx.moveTo(x + ox, y - 4); ctx.lineTo(x + ox, y + 4); ctx.stroke();
  }
  return canvas;
}

function paintShadow(chassis) {
  const pad = 40;
  const canvas = canvasOf(boardWidth + pad * 2, boardHeight + pad * 2);
  const ctx = canvas.getContext('2d');
  const flat = canvasOf(boardWidth, boardHeight);
  const fctx = flat.getContext('2d');
  fctx.drawImage(chassis, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#16288a';
  fctx.fillRect(0, 0, boardWidth, boardHeight);
  ctx.filter = 'blur(14px)';
  ctx.drawImage(flat, pad, pad);
  ctx.filter = 'none';
  return canvas;
}

function paintVeil(text) {
  const canvas = canvasOf(1400, 300);
  const ctx = canvas.getContext('2d');
  ctx.font = '600 210px "Futura Local Light", Jost, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.filter = 'blur(9px)';
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.fillText(text.toLowerCase(), 20, 230);
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillText(text.toLowerCase(), 24, 226);
  ctx.filter = 'none';
  return canvas;
}

function makeTextures(zoneIndex, zone, turn) {
  // Compute is drawn live by the circuit/instruments. Decorative basin ink
  // responds to the resulting environment, not every +/- button press.
  return makeBasinTextures(zoneIndex, { ...zone, computePower: 60 }, seasonOf(turn));
}

const FACTION_STYLE = {
  M: { tint: '#e0359a', name: 'MOBILE LIFE' },
  C: { tint: '#0e9f8a', name: 'ECO COMMUNITY' },
  H: { tint: '#2f43ff', name: 'HUMAN SYSTEMS' },
};

function paintBasin(ctx, texture, index, angle, seconds, highlight, state) {
  const { x, y, r } = reservoirs[index];
  const frames = [
    { outer: '#242631', between: '#93ace0', stroke: 1.2, margin: 3 },
    { outer: '#232631', between: pink, stroke: 1.8, margin: 9 },
    { outer: '#272934', between: '#b4c9d5', stroke: 1, margin: 8 },
    { outer: '#2c2d37', between: '#b5c3d5', stroke: 1, margin: 4 },
  ];
  const { outer, between, stroke, margin } = frames[index];
  circle(ctx, x, y, r + margin, between, outer, stroke);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate((index % 2 ? -.55 : .75) * angle + index * .65 + Math.sin(seconds * .15 + index) * .045);
  const size = r * 2 + 1;
  ctx.drawImage(texture, -size / 2, -size / 2, size, size);
  ctx.restore();
  circle(ctx, x, y, r, null, '#2a2c3a', .9);
  if (!index) {
    arc(ctx, x, y, r + 5.25, Math.PI * 1.04, Math.PI * 1.46, '#c7bae7', 1.1);
    arc(ctx, x, y, r + 5.25, Math.PI * .05, Math.PI * .36, '#8a90af', 1.0);
  }
  if (index === 2) {
    arc(ctx, x, y, r + 12, Math.PI * .84, Math.PI * 1.75, '#252835', 7.7);
    arc(ctx, x, y, r + 12, Math.PI * .84, Math.PI * 1.75, '#a0b7eb', 6.0);
  }
  if (index === 3) arc(ctx, x, y, r + 4, Math.PI * -.42, Math.PI * .95, '#bcb6e2', 1.0);
  const faction = BASIN_FACTIONS[index];
  if (!faction) return;
  const value=state?.trust?.[faction]??6;
  const stress=faction==='C' ? state?.zone?.cleaningStress??0 : 0;
  const danger=Math.max((10-value)/10,stress);
  ctx.save();
  circle(ctx,x,y,r,`rgba(159,54,76,${danger*0.28})`,null,0);
  circle(ctx,x,y,r+3,null,value<=2?'#bd405b':value<=4?'#d59a54':'#78baa7',2.5);
  if(faction==='M' && state?.zone?.protected) circle(ctx,x,y,r+8,null,`rgba(67,187,162,${0.55+0.2*Math.sin(seconds*2)})`,3);
  ctx.restore();
  const { tint, name } = FACTION_STYLE[faction];
  const on = highlight === faction;
  if (on) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -seconds * 14;
    circle(ctx, x, y, r + 15, null, tint, 2);
    ctx.restore();
    circle(ctx, x, y, r + 1.5, null, tint, 2.2);
  }
  const a = [-2.35, -0.75, 2.5][index];
  const tx = x + Math.cos(a) * (r + 10);
  const ty = y + Math.sin(a) * (r + 10);
  circle(ctx, tx, ty, 8.5, tint, '#14151c', 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 9px "Futura Local Light", Jost, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(faction, tx, ty + 3.2);
  ctx.textAlign = 'left';
  if (on) {
    ctx.font = '600 8px "Futura Local Light", Jost, sans-serif';
    const left = Math.cos(a) < 0;
    const w = ctx.measureText(name).width;
    const lx = left ? tx - 12 - w : tx + 12;
    ctx.fillStyle = '#14151c';
    ctx.fillRect(lx - 3, ty - 7, w + 6, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, lx, ty + 1.5);
  }
}

function paintOrganisms(ctx, zone, zoneIndex, seconds, view) {
  const energy = clamp((zone?.jellyAdults ?? 25) / 66, .05, 1);
  const abundance = clamp((zone?.fish?.forageFish ?? 7) / 8, 0, 1);
  const muted = '#f4f1ff';
  for (let index = 0; index < 3; index++) {
    const { x, y, r } = reservoirs[index];
    const random = seeded(5580 + index * 238 + zoneIndex * 678);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, tau);
    ctx.clip();
    if (index === 0) {
      // Coordinated trace fragments form a shoal. The marks share a current without depicting bodies.
      const count = Math.round(7 + abundance * 14);
      for (let fragment = 0; fragment < count; fragment++) {
        const seedX = (random() - .5) * 105;
        const seedY = (random() - .5) * 53;
        const offset = seconds * .38 + fragment * .11 + view.angle;
        const driftX = Math.sin(offset) * 19;
        const driftY = Math.cos(offset * .8) * 10;
        const px = x - 22 + seedX + driftX;
        const py = y + 27 + seedY + driftY;
        const length = 2 + random() * 8;
        ctx.globalAlpha = .49 + random() * .40;
        trace(ctx, [[px - length, py + length * .32], [px, py], [px + length * .42, py + length * .08]], muted, .9);
        if (fragment % 5 === 0) chip(ctx, px + length * .4, py, 2.4, '#ffb3e4', null);
      }
    } else if (index === 1) {
      // Radial pulse suggests a colony of polyps while retaining an instrument mark.
      const blobX = x + Math.cos(seconds * .37 + view.angle) * 12;
      const blobY = y + Math.sin(seconds * .32 + view.angle) * 7;
      const orbit = 17 + energy * 15;
      for (let lobe = 0; lobe < 7; lobe++) {
        const theta = lobe / 7 * tau + seconds * .09;
        ctx.save();
        ctx.translate(blobX, blobY);
        ctx.rotate(theta);
        ctx.globalAlpha = .68;
        ctx.beginPath();
        ctx.ellipse(orbit * .73, 0, orbit * .54, 3.1 + lobe % 2, .2, -.65, 2.53);
        ctx.strokeStyle = '#82597a';
        ctx.lineWidth = .86;
        ctx.stroke();
        ctx.restore();
      }
      circle(ctx, blobX, blobY, 10 + energy * 6, '#efc7e8', '#6b5474', .95);
      circle(ctx, blobX, blobY, 1.45, '#654769', null);
    } else {
      // Human signals: vessel marks on lanes and a sonar ping from the node.
      const fleet = zone?.fleet ?? { cargo: 3, small: 1, trawler: 1 };
      const lanes = [['cargo', -18, '#14151c'], ['small', 2, '#ffffff'], ['trawler', 20, '#2f43ff']];
      for (const [type, dy, tint] of lanes) {
        trace(ctx, [[x - r, y + dy], [x + r, y + dy]], 'rgba(255,255,255,.45)', .5);
        for (let v = 0; v < fleet[type]; v++) {
          const px = x - r + ((seconds * (.05 + v * .012) + v * .37 + dy * .01) % 1) * r * 2;
          chip(ctx, px, y + dy, type === 'trawler' ? 5 : 3.6, tint, type === 'small' ? '#14151c' : null);
          if (type === 'trawler') trace(ctx, [[px - 3, y + dy], [px - 14, y + dy + 5]], 'rgba(20,21,28,.5)', .6);
        }
      }
      const ping = (seconds * .5) % 1;
      ctx.globalAlpha = 1 - ping;
      circle(ctx, x + 14, y - 26, 3 + ping * 26, null, '#ffffff', .8);
      ctx.globalAlpha = 1;
      chip(ctx, x + 14, y - 26, 4, '#ffffff', '#14151c');
    }
    ctx.restore();
  }
}

function paintCircuit(ctx, zoneIndex, baseIndex, view, fleet, seconds, zone, data = {}) {
  const metrics = data.metrics;
  const trust = data.trust ?? { H: 6, M: 6, C: 6 };
  const alarmTint = '#e0359a';
  const tag = (text, x, y) => {
    ctx.font = '600 7.4px "Futura Local Light", Jost, sans-serif';
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(251,251,254,.86)';
    ctx.fillRect(x - 2, y - 7.5, w + 4, 9.5);
    ctx.fillStyle = '#b81a7e';
    ctx.fillText(text, x, y);
  };
  const line = '#3b3e50';
  const dark = '#272937';
  const paleLine = '#afbbc8';
  const pale = '#d3e0e3';
  const mount = (x, y, tint = steel, size = 9) => chip(ctx, x, y, size, tint, '#495467');
  const thin = (data, tint = line, width = .9) => strokePath(ctx, data, tint, width);

  // A fixed drafting network joins the reservoirs across otherwise independent pigment surfaces.
  thin('M228 263 H257 C278 263 291 241 316 231 S363 225 389 226 M230 282 H276 Q284 282 284 294 V343 Q284 355 302 355 H321', '#61687e');
  thin('M301 50 V78 Q301 111 349 129 T461 152 Q471 161 472 181 M335 50 V70 Q335 96 380 105 L540 127 Q561 132 567 149', dark);
  thin('M371 50 V133 Q371 144 382 144 H413 Q435 144 435 162 V206', '#323644');
  thin('M309 518 V505 Q309 470 344 455 L400 413 Q427 392 427 371 M340 518 V486 Q340 466 376 451 L449 432 Q463 416 464 399', '#252b3d');
  thin('M371 525 C371 501 400 478 438 457 C470 439 489 434 498 415', '#303744');
  thin('M580 213 C645 219 657 282 703 307 Q726 322 769 324 H856 M592 230 C644 272 667 321 702 342 Q737 366 768 366 H857 M581 251 C630 294 658 361 707 394 Q740 418 766 418 H857', '#323647', .85);
  thin('M723 48 V134 Q723 153 741 153 H774 M754 55 V109 Q754 122 766 122 H812 M801 209 H844 Q855 209 855 221 V257', '#566382');
  thin('M822 38 V128 Q822 151 797 173 V300 Q797 360 741 385 C701 409 645 418 589 421 H548', '#536479', 5.4);
  thin('M822 38 V128 Q822 151 797 173 V300 Q797 360 741 385 C701 409 645 418 589 421 H548', data.theme?.accentA ?? '#e5b5e6', 3.45);
  for (const [x, y] of [[822, 125], [799, 170], [797, 239], [797, 293], [780, 347], [742, 384], [660, 411]]) mount(x, y, pale, 6.5);
  thin('M544 421 V510 Q544 523 558 523 H736 M552 423 V502 Q552 514 566 514 H622', '#363b52');
  thin('M204 326 H303 M204 342 H298 M649 325 H760 M627 342 H708', '#272935', 1.5);
  [326, 342].forEach(y => {
    circle(ctx, 204, y, 3.8, keyBlack, null);
    circle(ctx, 303 - (y - 326) * .3, y, 2.6, '#aabece', '#444350', .8);
  });

  for (const [index, x] of [301, 335, 371, 407].entries()) {
    mount(x, 51, index === 3 ? '#ebc9ef' : steel, 12);
    if (!index) mount(x, 51, '#bac8cb', 5);
    word(ctx, ['01n', '02n', '03m', '04s'][index], x - 7, 37, 8);
    mount(x + 5, 526, index === baseIndex ? '#ecc2ec' : steel, 11);
  }
  thin('M290 28 V24 H312 V29 M325 28 V24 H345 V29 M360 28 V24 H380 V29 M395 28 V24 H417 V29', '#575c6a');
  for (const [x, y, size] of [[315,231,5],[389,226,5],[427,371,7],[464,399,7],[548,421,12],[567,149,6],[435,162,6],[472,181,6],[741,153,8],[774,153,6],[857,324,13],[857,366,13],[857,418,13]]) {
    mount(x, y, y > 303 ? '#bdcbd1' : '#e8c5ec', size);
  }
  [['H', '#2f43ff'], ['M', '#e0359a'], ['C', '#0e9f8a']].forEach(([faction, tint], index) => {
    const y = [324, 366, 418][index];
    const value = trust[faction];
    mount(857, y, value <= 2 ? alarmTint : tint, 13);
    word(ctx, `${faction} ${String(value).padStart(2, '0')}`, 870, y + 1, 8, '#14151c');
    for (let seg = 0; seg < 10; seg++) {
      ctx.fillStyle = seg < value ? tint : 'rgba(20,21,28,.15)';
      ctx.fillRect(870 + seg * 3, y + 5, 2.2, 3);
    }
  });
  tag('TRUST', 864, 309);

  // Cut-outs in the chassis use repeating linework and registration sockets.
  circle(ctx, 236, 277, 48.8, null, '#424957', 7.1);
  circle(ctx, 236, 277, 48.8, null, '#bbc9ce', 5.0);
  circle(ctx, 236, 277, 52.2, null, '#526175', .9);
  thin('M224 262 H218 V291 H224 M246 262 H252 V291 H246', '#53657a', 1.15);
  mount(236, 278, '#d2dadd', 5);
  filledPath(ctx, 'M769 235 L777 227 H813 L824 238 V267 L813 278 H780 L769 267 Z', '#20222e', '#444857', .9);
  thin('M777 240 H816 M777 265 H816', '#596175', .75);
  const computeLevel = Math.round(clamp((zone?.computePower ?? 60) / 20, 0, 5));
  for (let index = 0; index < 5; index++) {
    const y = 248 + index % 2 * 4;
    chip(ctx, 780 + index * 8, y, index < computeLevel ? 5 : 3.5, index < computeLevel ? pink : '#6a7287', null);
  }
  thin('M797 228 V237 M797 259 V280', '#e6b7e5', 1.65);
  word(ctx, String(Math.round(zone?.computePower ?? 60)), 780, 263, 6.5, '#ffd0f1');
  if (zone?.thermalPending && Math.sin(seconds * 6) > -0.2) {
    strokePath(ctx, 'M769 235 L777 227 H813 L824 238 V267 L813 278 H780 L769 267 Z', alarmTint, 2.2);
  }
  {
    const service = metrics?.serviceIndex ?? 60;
    const demand = metrics?.serviceDemand ?? 55;
    filledPath(ctx, 'M832 232 h6 v46 h-6 Z', '#f6f7fb', '#14151c', .6);
    const h = 46 * clamp(service / 100, 0, 1);
    ctx.fillStyle = service < demand ? alarmTint : '#2f43ff';
    ctx.fillRect(832.5, 278 - h, 5, h);
    const ty = 278 - 46 * demand / 100;
    trace(ctx, [[829, ty], [841, ty]], '#14151c', .9);
    tag('T.05 SVC', 768, 222);
  }
  mount(797, 228, '#ccdae0', 5.5);
  mount(797, 281, '#ccdae0', 5.5);
  {
    const fish = data.fish ?? { forageFish: 70, reefFish: 45, midSizeFish: 25, largeSizeFish: 10 };
    const levels = [fish.forageFish / 70, fish.reefFish / 45, fish.midSizeFish / 25, fish.largeSizeFish / 10,
      ((zone?.turtleVisits ?? 8) + (zone?.birdVisits ?? 12)) / 40];
    for (const [index, x] of [701, 724, 747, 770, 847].entries()) {
      const top = 173 + index % 2 * 9;
      const level = clamp(levels[index], 0, 1);
      thin(`M${x} ${top} v29`, '#51637f', .75);
      thin(`M${x} ${top} v${(29 * level).toFixed(1)}`, level < .65 ? alarmTint : '#e0359a', 2.6);
      mount(x, top, pale, 4.5);
      circle(ctx, x, top + 29, 1.6 + level * 2.4, level < .3 ? alarmTint : '#f6f7fb', '#14151c', .74);
    }
    tag('M-F ×4 · VISITS', 699, 164);
  }

  // Socket for the off-plate ENV chip: an empty QFP footprint with traces running out to the left.
  filledPath(ctx, 'M306 392 H356 V450 H306 Z', 'rgba(20,21,28,.82)', '#14151c', .9);
  filledPath(ctx, 'M312 398 H350 V444 H312 Z', null, data.theme?.accentA ?? pink, .8);
  for (let k = 0; k < 6; k++) {
    const y = 399 + k * 8.4;
    ctx.fillStyle = data.theme?.accentB ?? steel;
    ctx.fillRect(299, y, 7, 3.2);
    ctx.fillRect(356, y, 7, 3.2);
  }
  for (let k = 0; k < 4; k++) {
    const x = 314 + k * 10;
    ctx.fillStyle = data.theme?.accentB ?? steel;
    ctx.fillRect(x, 385, 3.2, 7);
    ctx.fillRect(x, 450, 3.2, 7);
  }
  circle(ctx, 317, 403, 2, data.theme?.accentA ?? pink, null);
  tag('ENV ▸ CHIP', 304, 380);
  for (const [index, x] of [373, 394, 415, 436, 457].entries()) {
    mount(x, 298 - index % 2 * 3, index % 2 ? '#c8d0d5' : '#a5b6d4', 4);
  }
  for (let tick = -13; tick <= 13; tick++) {
    const y = 246 + tick * 5.6;
    const width = tick % 4 === 0 ? 7 : 3;
    thin(`M393 ${y} h${width}`, '#463e5f', .63);
  }
  word(ctx, '0.0', 402, 246, 8, '#4f425f');
  word(ctx, '0.6', 402, 279, 8, '#4f425f');
  word(ctx, '1.2', 402, 312, 8, '#4f425f');
  {
    const ratio = metrics ? metrics.foodSupply / metrics.foodDemand : 1.27;
    const py = Math.min(320, 246 + ratio * 55 + Math.sin(seconds * 1.7) * .6);
    trace(ctx, [[386, 301], [400, 301]], '#14151c', .7);
    filledPath(ctx, `M392 ${py} l-8 -4 v8 Z`, ratio < .8 ? alarmTint : '#2f43ff', '#14151c', .6);
    tag('H·FOOD', 362, 242);
  }
  thin('M661 467 H690 Q704 467 704 480 V504 H757 V517 H797', '#4e607c');
  thin('M658 477 H680 Q687 477 687 485 V527 H758', '#4e607c');
  {
    const values = metrics ? [metrics.mPopulation, metrics.mHabitat, metrics.avgOrganic / 25, metrics.avgPhyto / 50] : [1, 1, 1, .8];
    const limits = [.65, .5, .4, .4];
    const names = ['POP', 'HAB', 'ORG', 'PHY'];
    for (const [index, y] of [460, 476, 493, 509].entries()) {
      thin(`M746 ${y} h28`, '#51607a', .76);
      circle(ctx, 776, y, 1.6, '#c7d2da', '#5a6c86', .65);
      const w = 3 + 37 * clamp(values[index], 0, 1);
      filledPath(ctx, `M786 ${y - 3} h40 v6 h-40 Z`, 'rgba(255,255,255,.7)', '#63748e', .5);
      filledPath(ctx, `M786 ${y - 3} h${w.toFixed(1)} v6 h-${w.toFixed(1)} Z`, values[index] < limits[index] ? alarmTint : index < 2 ? '#e0359a' : '#0e9f8a', null);
      word(ctx, names[index], 748, y - 2, 5.6, '#14151c');
    }
    tag('M · C INDEX', 746, 450);
  }

  // Small vessel glyphs represent the conserved display fleet as moving signals.
  let port = 0;
  for (const [type, count] of Object.entries(fleet)) {
    for (let vessel = 0; vessel < count; vessel++) {
      const theta = seconds * (.11 + port * .025) + vessel * .41 + zoneIndex * .50 + port;
      const where = (Math.sin(theta) + 1) * .5;
      const x = 665 + 85 * where;
      const y = 275 + port * 12 + vessel * 6;
      const tint = type === 'trawler' ? '#ddbae8' : type === 'small' ? '#cfdbdf' : '#a6b8e9';
      mount(x, y, tint, type === 'trawler' ? 6 : 4.5);
      thin(`M${x + 4} ${y} h7`, '#7c88a3', .7);
    }
    port++;
  }

  const plotX = 735;
  const plotY = 445;
  const plot = [];
  for (let i = 0; i <= 20; i++) {
    const n = i % 3 ? .55 : 1.9;
    const beat = Math.sin(i * (1.1 + (zone?.shipTraffic ?? 6) * .06) + seconds * 1.16 + view.angle) * n * (4.2 - i * .13) * (.45 + (zone?.noise ?? 1) * .55);
    plot.push([plotX + i * 4.4, plotY + beat]);
  }
  trace(ctx, plot, '#536481', .93);
  thin('M717 434 H713 V456 H718 M832 434 H836 V456 H832', '#667795', .8);
  tag(`NOISE ${(zone?.noise ?? 1).toFixed(1)}`, 795, 430);

  const rotated = view.angle - Math.PI * .6;
  const scale = 214;
  const px = 450 + Math.cos(rotated) * scale;
  const py = 297 + Math.sin(rotated) * scale;
  mount(px, py, '#f5cdec', 8.6);
  circle(ctx, px, py, 1.1, dark, null);
  thin('M468 481 V491 Q468 508 485 508 H532', paleLine);
  mount(531, 508, ivory, 6);
  circle(ctx, 706, 395, 2.8, '#e5d7e9', '#68738a', .8);
}

// Turn settlement: a scan bar sweeps the whole plate left → right. Behind it the plate takes an
// iridescent wash, pixel blocks crackle at the bar, the chassis outline runs with a travelling dash,
// each basin rings out as the bar crosses it, and the ENV socket blinks.
const TURN_MS = 2300;
const TURN_RANDOM = Array.from({ length: 64 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { y: 36 + r(1) * 500, back: r(2), size: 3 + Math.floor(r(3) * 4) * 2.5, hue: Math.floor(r(4) * 3), rate: 8 + r(5) * 14 };
});
const boardClip = new Path2D(BOARD_PATH);
function paintTurn(ctx, fx, time, reduceMotion) {
  if (!fx) return;
  const p = clamp((time - fx.created) / TURN_MS, 0, 1);
  const fade = p < .78 ? 1 : 1 - (p - .78) / .22;
  const sweep = reduceMotion ? 1 : clamp(p / .62, 0, 1);
  const ease = sweep < .5 ? 2 * sweep * sweep : 1 - (-2 * sweep + 2) ** 2 / 2;
  const sx = 110 + (920 - 110) * ease;
  const seconds = time / 1000;
  ctx.save();
  ctx.clip(boardClip);
  // wash behind the bar
  const wash = ctx.createLinearGradient(130, 0, 900, 0);
  wash.addColorStop(0, 'rgba(47,67,255,.20)');
  wash.addColorStop(.5, 'rgba(255,92,184,.16)');
  wash.addColorStop(1, 'rgba(126,240,204,.20)');
  ctx.globalAlpha = fade;
  ctx.fillStyle = wash;
  ctx.fillRect(110, 30, sx - 110, 520);
  // scanlines over the swept part
  ctx.fillStyle = 'rgba(20,21,28,.07)';
  for (let y = 36; y < 540; y += 4) ctx.fillRect(110, y, sx - 110, 1);
  if (!reduceMotion && sweep < 1) {
    const trail = ctx.createLinearGradient(sx - 70, 0, sx, 0);
    trail.addColorStop(0, 'rgba(255,255,255,0)');
    trail.addColorStop(1, 'rgba(255,255,255,.75)');
    ctx.fillStyle = trail;
    ctx.fillRect(sx - 70, 30, 70, 520);
    ctx.fillStyle = '#2f43ff';
    ctx.fillRect(sx - 1.5, 30, 3, 520);
    ctx.fillStyle = '#ff5cb8';
    ctx.fillRect(sx + 3, 30, 1, 520);
    for (const block of TURN_RANDOM) {
      if (Math.floor(seconds * block.rate) % 3 === 0) continue;
      ctx.fillStyle = ['#2f43ff', '#ff5cb8', '#14151c'][block.hue];
      ctx.fillRect(Math.round(sx - block.back * 64), Math.round(block.y), block.size, block.size);
    }
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = fade;
  // chassis outline with a running dash
  ctx.setLineDash([22, 12]);
  ctx.lineDashOffset = -p * 520;
  ctx.strokeStyle = '#2f43ff';
  ctx.lineWidth = 3;
  ctx.stroke(boardClip);
  ctx.setLineDash([]);
  // each basin rings as the bar crosses it
  reservoirs.forEach(({ x, y, r }) => {
    const hit = reduceMotion ? 0 : clamp((sx - (x - r)) / (2 * r), 0, 1);
    if (hit <= 0) return;
    const grow = 1 - (1 - hit) ** 2;
    ctx.globalAlpha = fade * (1 - grow * .7);
    arc(ctx, x, y, r + 6 + grow * 22, 0, tau, '#ff5cb8', 3.2 - grow * 2);
    arc(ctx, x, y, r + 2, 0, tau, '#2f43ff', 2.4);
    ctx.globalAlpha = fade * .22 * (1 - grow);
    circle(ctx, x, y, r, '#ffffff', null);
  });
  // ENV socket blinks when the bar passes it
  if (sx > 300) {
    ctx.globalAlpha = fade * (Math.floor(seconds * 9) % 2 ? .85 : .25);
    ctx.fillStyle = '#ff5cb8';
    ctx.fillRect(312, 398, 38, 46);
  }
  ctx.restore();
}

function paintPulse(ctx, pulse, time, reduceMotion) {
  if (!pulse) return;
  const { tank, tint, created } = pulse;
  const progress = clamp((time - created) / 1450, .03, 1);
  const { x, y, r } = reservoirs[tank];
  const spread = reduceMotion ? .34 : 1 - (1 - progress) ** 2;
  ctx.save();
  ctx.globalAlpha = .76 * (1 - progress);
  ctx.globalCompositeOperation = 'screen';
  arc(ctx, x, y, r + spread * 30, 0, tau, tint, 4 - spread * 2.6);
  arc(ctx, x, y, Math.max(5, r * spread), 0, tau, tint, 3.5 - spread * 1.3);
  strokePath(ctx, `M${x} ${y} C${x + 65} ${y} 727 319 787 328 L857 328`, tint, 1.2);
  const targetX = x + (855 - x) * spread;
  circle(ctx, targetX, y + (328 - y) * spread, 5, tint, null);
  ctx.restore();
}

function allocateDisplayFleet(zones) {
  const selection = defaultZones.map(() => ({ cargo: 0, small: 0, trawler: 0 }));
  for (const [type, limit] of Object.entries(fleetLimits)) {
    const regular = [];
    const rerouted = [];
    defaultZones.forEach((baseline, index) => {
      const actual = Math.max(0, zones?.[index]?.fleet?.[type] ?? baseline[type]);
      for (let member = 0; member < actual; member++) {
        const list = member < baseline[type] ? regular : rerouted;
        list.push(index);
      }
    });
    const prioritized = rerouted.slice(0, limit);
    const remaining = Math.min(limit - prioritized.length, regular.length);
    prioritized.forEach(index => { selection[index][type]++; });
    for (let berth = 0; berth < remaining; berth++) {
      selection[regular[Math.floor(berth * regular.length / remaining)]][type]++;
    }
  }
  return selection;
}

function keyForZone(index, zone, turn) {
  return [
    index, seasonOf(turn), Math.round((zone?.temperature ?? 18) * 5),
    Math.round(zone?.biofilm ?? 25), Math.round(zone?.jellyAdults ?? 25), Math.round(zone?.oxygen ?? 75),
    Math.round(zone?.sponges ?? 15), Math.round(zone?.fish?.forageFish ?? 7), zone?.fleet?.trawler ?? 1, zone?.fleet?.small ?? 1,
  ].join('/');
}

function specimenCodes(baseIndex, zone, fleet) {
  const sequences = [
    ['M-F-SAR', 'C-J-ADULT', 'H-NODE', 'C-SEA-GRASS'],
    ['C-BIO', 'C-J-ADULT', 'C-J-POLYP', 'M-F-SAR'],
    ['C-SEA-GRASS', 'C-MUSSEL', 'H-NODE', 'C-BIO'],
  ];
  const codes = [...new Set(sequences.flat())].filter(code => {
    if (code === 'M-F-SAR') return (zone?.fish?.forageFish ?? 7) > .01;
    if (code === 'C-J-ADULT') return (zone?.jellyAdults ?? 25) > .01;
    return true;
  });
  if (fleet.trawler || fleet.cargo || fleet.small) {
    codes.push(fleet.trawler ? 'H-TRAWLER' : fleet.small ? 'H-SHIP' : 'H-SERVICE');
  }
  return codes;
}

export function createOcean(container, { onLook, onSpecies, onFaction, onFrame } = {}) {
  const canvas = canvasOf(1, 1);
  canvas.className = 'ocean-plate';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' });
  container.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });
  const looks = new Map();
  const lookFor = (index) => {
    if (!looks.has(index)) {
      const theme = themeFor(index);
      const chassis = canvasOf(boardWidth, boardHeight);
      paintChassis(chassis.getContext('2d'), theme);
      looks.set(index, { theme, chassis, shadow: paintShadow(chassis), waters: new Map() });
    }
    // the water around the plate follows the season; cached per sector × season
    const look = looks.get(index);
    const season = seasonOf(state.turn);
    if (!look.waters.has(season)) look.waters.set(season, ctx.createPattern(paintWaterTile(seasonalTheme(index, season)), 'repeat'));
    look.water = look.waters.get(season);
    return look;
  };
  const veils = new Map();
  const snow = Array.from({ length: 90 }, (_, i) => {
    const random = seeded(311 + i * 17);
    return { x: random(), y: random(), z: random(), s: random() };
  });
  // Separate oxygen bubbles from decorative specks. Low-discrepancy positions
  // spread even a small subset across the viewport rather than in one cluster.
  const oxygenBubbles = Array.from({ length: 24 }, (_, i) => {
    const random = seeded(817 + i * 31);
    const heading = random() * tau;
    const speed = 2 + random() * 3;
    return {
      x: (.13 + i * .61803398875) % 1,
      y: (.29 + i * .41421356237) % 1,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      radius: 6 + random() * 16,
      phase: random() * tau,
    };
  });
  // Reflect at the viewport edges so bubbles wander without jumping or clipping.
  const reflect = (position, span) => {
    const wrapped = ((position % (span * 2)) + span * 2) % (span * 2);
    return span - Math.abs(wrapped - span);
  };

  const state = { zoneIndex: 0, baseIndex: 0, zone: null, turn: 1 };
  const view = { ...homeView[0] };
  const pointers = new Map();
  const memory = new Map();
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  let shownFleet = allocateDisplayFleet();
  let textures;
  let pulse;
  let turnFx = null;
  let width = 0;
  let height = 0;
  let resolution = 1;
  let lastFrame = -Infinity;
  let dirty = true;
  let frame = 0;
  let lastSpecies = '';
  let highlight = null;
  let hovered = null;
  let downAt = null;
  const geom = { scale: 1, focusX: boardWidth / 2, bob: 0 };

  function reportLook() {
    const heading = (Math.round(view.angle * 180 / Math.PI) % 360 + 360) % 360;
    onLook?.({ heading, elevation: Math.round(view.pan), zoom: view.zoom });
  }

  function resize() {
    const bounds = container.getBoundingClientRect();
    width = Math.round(bounds.width);
    height = Math.round(bounds.height);
    if (!width || !height) return;
    resolution = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    dirty = true;
  }

  function update(input) {
    const zoneIndex = clamp(Math.trunc(input.zoneIndex ?? state.zoneIndex), 0, 9);
    const baseIndex = clamp(Math.trunc(input.baseIndex ?? state.baseIndex), 0, 2);
    const move = input.resetView || !textures || zoneIndex !== state.zoneIndex || baseIndex !== state.baseIndex;
    Object.assign(state, input, { zoneIndex, baseIndex });
    if (input.resetView) {
      pulse = null;
      turnFx?.onProgress?.(TURN_MS, true);
      turnFx = null;
    }
    if (move) {
      Object.assign(view, homeView[baseIndex]);
      reportLook();
    }
    const key = keyForZone(zoneIndex, state.zone, state.turn);
    if (!memory.has(key)) {
      if (memory.size >= 10) memory.delete(memory.keys().next().value);
      memory.set(key, makeTextures(zoneIndex, state.zone, state.turn));
    }
    textures = memory.get(key);
    // Keep the ten most recently used sector/environment textures.
    memory.delete(key);
    memory.set(key, textures);
    shownFleet = allocateDisplayFleet(state.zones);
    const codes = specimenCodes(baseIndex, state.zone, shownFleet[zoneIndex]);
    const listKey = codes.join('/');
    if (listKey !== lastSpecies) {
      lastSpecies = listKey;
      onSpecies?.(codes);
    }
    dirty = true;
  }

  function signal(type, zoneIndex = state.zoneIndex, onProgress) {
    if (type === 'settle') {
      // Start the clock on the first drawable frame, never during texture work.
      turnFx?.onProgress?.(TURN_MS, true);
      turnFx = { created: null, elapsed: 0, previous: null, onProgress };
      dirty = true;
      return;
    }
    if (!operations[type] || zoneIndex !== state.zoneIndex) return;
    pulse = { ...operations[type], created: performance.now() };
    dirty = true;
  }

  let paused = false;
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (!width || !height || document.hidden || paused) return;
    if (!textures) update(state);
    if (turnFx) {
      // A slow rendering frame must not skip the opening of the sweep.
      turnFx.elapsed += turnFx.previous === null ? 0 : Math.min(40, Math.max(0, now - turnFx.previous));
      turnFx.previous = now;
      turnFx.created = now - turnFx.elapsed;
    }
    const hadPulse = !!pulse;
    if (pulse && now - pulse.created >= 1450) pulse = null;
    if (turnFx && turnFx.elapsed >= TURN_MS) {
      turnFx.onProgress?.(TURN_MS, true);
      turnFx = null;
    }
    if (!dirty && (now - lastFrame < 38 || (preference.matches && !hadPulse && !turnFx))) return;
    lastFrame = now;
    const seconds = preference.matches ? 0 : Math.max(0, now - start) / 1000;
    ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
    const ox = (seconds * 7) % 420;
    const oy = (seconds * 3) % 420;
    ctx.save();
    ctx.translate(-ox, -oy);
    const look = lookFor(state.zoneIndex);
    ctx.fillStyle = look.water;
    ctx.fillRect(ox, oy, width + 420, height + 420);
    ctx.restore();
    const sector = OCEAN_SECTORS[state.zoneIndex];
    if (!veils.has(sector)) veils.set(sector, paintVeil(sector));
    const veil = veils.get(sector);
    const veilW = Math.max(width * .95, 520);
    ctx.globalAlpha = .9;
    ctx.drawImage(veil, -veilW * .03 + Math.sin(seconds * .1) * 10, height - veilW * 300 / 1400 * .92, veilW, veilW * 300 / 1400);
    ctx.globalAlpha = 1;
    const defaultScale = Math.min(Math.max(width / boardWidth, height / boardHeight), width / 600) * (width / height > 1.25 ? .88 : .97);
    const scale = defaultScale * view.zoom;
    // wide screens: sit the plate a little right of centre, clear of the ENV panel on the left
    const focusX = width / height < 1.0 ? 462 : boardWidth / 2 - 34;
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-focusX, -boardHeight / 2 + view.pan);
    // Floating plate: a slow vertical heave with a lazy sideways drift and roll. The shadow stays on the
    // "sea floor", so it falls further away and fades as the plate lifts.
    // a settle kicks the plate up and lets it settle back with a small overshoot
    const kickT = turnFx && !preference.matches ? (now - turnFx.created) / 1100 : 1;
    const kick = kickT < 1 ? Math.sin(kickT * Math.PI * 1.5) * Math.exp(-kickT * 2.2) * 18 : 0;
    const bobY = Math.sin(seconds * .85) * 10 + Math.sin(seconds * 2.1) * 1.6 - kick;
    const bobX = Math.sin(seconds * .47 + 1.3) * 7;
    const lift = (10 - bobY) / 20;
    Object.assign(geom, { scale, focusX, bob: bobY, bobX });
    const tilt = Math.sin(seconds * .6 + .4) * .016 + kick * .0012;
    ctx.globalAlpha = .5 - lift * .2;
    ctx.drawImage(look.shadow, -40 + 14 + bobX * .4 + lift * 14, -40 + 22 + lift * 22);
    ctx.globalAlpha = 1;
    ctx.translate(boardWidth / 2 + bobX, boardHeight / 2 + bobY);
    ctx.rotate(tilt);
    ctx.translate(-boardWidth / 2, -boardHeight / 2);
    ctx.drawImage(look.chassis, 0, 0);
    [3, 0, 1, 2].forEach(index => paintBasin(ctx, textures[index], index, view.angle, seconds, highlight ?? hovered, state));
    paintOrganisms(ctx, state.zone, state.zoneIndex, seconds, view);
    paintCircuit(ctx, state.zoneIndex, state.baseIndex, view, shownFleet[state.zoneIndex], seconds, state.zone, { ...state, theme: look.theme });
    paintPulse(ctx, pulse, now, preference.matches);
    paintTurn(ctx, turnFx, now, preference.matches);
    if (onFrame) {
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt);
      onFrame((bx, by) => {
        const dx = bx - boardWidth / 2;
        const dy = by - boardHeight / 2;
        return [
          width / 2 + scale * (dx * cos - dy * sin + boardWidth / 2 + bobX - focusX),
          height / 2 + scale * (dx * sin + dy * cos + bobY + view.pan),
        ];
      });
    }
    ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
    for (const flake of snow) {
      if (flake.z > .86) continue;
      const x = ((flake.x + seconds * (.004 + flake.z * .01)) % 1) * width;
      const y = ((flake.y + seconds * (.008 + flake.z * .018)) % 1) * height;
      ctx.fillStyle = `rgba(${look.theme.bloom.map((c) => c * .6 | 0).join(',')},${.18 + flake.z * .35})`;
      ctx.fillRect(x, y, .8 + flake.z * 1.6, .8 + flake.z * 1.6);
    }
    // Exaggerate small changes around the usual oxygen baseline (75).
    // This visual scale saturates at 70/80, keeping the field within 6–24 bubbles.
    const oxygenLevel = clamp(((state.zone?.oxygen ?? 75) - 70) / 10, 0, 1);
    const bubbleCount = Math.round(6 + oxygenLevel * (oxygenBubbles.length - 6));
    for (const bubble of oxygenBubbles.slice(0, bubbleCount)) {
      const r = Math.min(bubble.radius, width / 4, height / 4);
      const spanX = Math.max(1, width - r * 2);
      const spanY = Math.max(1, height - r * 2);
      const x = r + reflect(bubble.x * spanX + seconds * bubble.vx
        + Math.sin(seconds * .13 + bubble.phase) * 12, spanX);
      const y = r + reflect(bubble.y * spanY + seconds * bubble.vy
        + Math.cos(seconds * .11 + bubble.phase) * 12, spanY);
      circle(ctx, x, y, r, 'rgba(48, 100, 178, .14)', 'rgba(48, 90, 160, .18)', .7);
    }
    dirty = false;
    turnFx?.onProgress?.(turnFx.elapsed, false);
  }

  function zoomTo(next) {
    view.zoom = clamp(next, .89, 1.35);
    dirty = true;
    reportLook();
  }

  function toBoard(clientX, clientY) {
    const box = container.getBoundingClientRect();
    return [
      (clientX - box.left - width / 2) / geom.scale + geom.focusX - (geom.bobX ?? 0),
      (clientY - box.top - height / 2) / geom.scale + boardHeight / 2 - view.pan - geom.bob,
    ];
  }

  function hitFaction(clientX, clientY) {
    const [bx, by] = toBoard(clientX, clientY);
    for (const [index, faction] of BASIN_FACTIONS.entries()) {
      const { x, y, r } = reservoirs[index];
      if (Math.hypot(bx - x, by - y) <= r + 4) return faction;
    }
    return null;
  }

  function anchorFor(faction) {
    const { x, y, r } = reservoirs[BASIN_FACTIONS.indexOf(faction)];
    return {
      beside: true,
      getBoundingClientRect() {
        const box = container.getBoundingClientRect();
        const cx = box.left + width / 2 + (x - geom.focusX + (geom.bobX ?? 0)) * geom.scale;
        const cy = box.top + height / 2 + (y - boardHeight / 2 + view.pan + geom.bob) * geom.scale;
        const rr = r * geom.scale;
        return { left: cx - rr, right: cx + rr, top: cy - rr, bottom: cy + rr, width: rr * 2, height: rr * 2 };
      },
    };
  }

  function hover(event) {
    if (event.pointerType === 'touch') return;
    const faction = hitFaction(event.clientX, event.clientY);
    canvas.style.cursor = faction ? 'pointer' : 'grab';
    if (faction === hovered) return;
    hovered = faction;
    dirty = true;
    onFaction?.(faction ? 'hover' : 'leave', faction, faction ? anchorFor(faction) : null);
  }

  function down(event) {
    if (event.button !== 0 || pointers.size >= 2) return;
    downAt = { x: event.clientX, y: event.clientY };
    const { clientX: x, clientY: y, pointerId } = event;
    pointers.set(pointerId, { x, y });
    canvas.setPointerCapture(pointerId);
    canvas.style.cursor = 'grabbing';
    container.focus({ preventScroll: true });
  }

  function move(event) {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      hover(event);
      return;
    }
    const { clientX: x, clientY: y } = event;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(pointer => pointer !== previous);
      const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
      const newDistance = Math.hypot(x - other.x, y - other.y);
      if (oldDistance >= 4 && newDistance >= 4) zoomTo(view.zoom * newDistance / oldDistance);
    } else {
      view.angle = (view.angle + (x - previous.x) * .0088) % tau;
      view.pan = clamp(view.pan + (y - previous.y) * .40, -65, 65);
      dirty = true;
      reportLook();
    }
    previous.x = x;
    previous.y = y;
  }

  function up(event) {
    if (downAt && event.type === 'pointerup' && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) < 5) {
      const faction = hitFaction(event.clientX, event.clientY);
      if (faction) onFaction?.('select', faction, anchorFor(faction));
    }
    downAt = null;
    pointers.delete(event.pointerId);
    if (!pointers.size) canvas.style.cursor = 'grab';
  }

  function wheel(event) {
    event.preventDefault();
    const step = event.deltaMode === 1 ? event.deltaY * .026 : event.deltaY * .0013;
    zoomTo(view.zoom - step);
  }

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('pointerleave', () => {
    if (pointers.size || !hovered) return;
    hovered = null;
    dirty = true;
    canvas.style.cursor = 'grab';
    onFaction?.('leave', null, null);
  });
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  frame = requestAnimationFrame(paint);

  return {
    update, resize, signal, mode: 'planar',
    setHighlight(faction) { highlight = faction; dirty = true; },
    // stop painting while another scene (the avatar studio) is in front
    pause(on) { paused = !!on; dirty = true; },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      memory.clear();
      canvas.remove();
    },
  };
}
