// Record mode: each run gets a generated "operator photo" and a handle; on collapse the run is
// pinned to an in-memory scoreboard. Nothing is stored — reloading the page starts a fresh board.

const PALETTES = [
  { bg: ['#2f43ff', '#ff9ce0'], body: ['#14151c', '#2f43ff', '#ff5cb8'], eye: '#7ef0cc' },
  { bg: ['#7ef0cc', '#b4c3ee'], body: ['#14151c', '#0e9f8a', '#2f43ff'], eye: '#ffd84a' },
  { bg: ['#ffd84a', '#ff5cb8'], body: ['#14151c', '#ff5cb8', '#7d4cff'], eye: '#ffffff' },
  { bg: ['#b4c3ee', '#fae1ff'], body: ['#14151c', '#5a6dff', '#ff7fc6'], eye: '#ffd84a' },
  { bg: ['#ff9ce0', '#7ef0cc'], body: ['#14151c', '#2f43ff', '#0e9f8a'], eye: '#ffffff' },
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 31) + 1;

// A 14×14 mirrored pixel "specimen" over a dithered two-tone ground, with scanlines and a frame
// tick — an ID photo of something that lives in the sea.
export function portrait(seed, size = 168) {
  const r = rng(seed);
  const palette = PALETTES[Math.floor(r() * PALETTES.length)];
  const N = 14;
  const cell = size / N;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  // ground: diagonal two-tone split with a checker dither along the seam
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = (x + y) / (2 * N - 2);
      const seam = Math.abs(t - 0.5) < 0.12;
      const second = seam ? (x + y) % 2 === 0 : t > 0.5;
      ctx.fillStyle = palette.bg[second ? 1 : 0];
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // body: an oval mask filled with mirrored random pixels
  const half = Math.ceil(N / 2);
  const grid = Array.from({ length: N }, () => Array(N).fill(-1));
  const cx = (N - 1) / 2;
  const cy = 7.2;
  const rx = 4.2 + r() * 1.6;
  const ry = 4.6 + r() * 1.6;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < half; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d > 1.05) continue;
      if (d > 0.55 && r() < 0.35) continue;
      const tone = d > 0.7 ? 0 : r() < 0.62 ? 1 : 2;
      grid[y][x] = tone;
      grid[y][N - 1 - x] = tone;
    }
  }
  // feelers / fins
  const feelers = 1 + Math.floor(r() * 3);
  for (let k = 0; k < feelers; k++) {
    const fx = 1 + Math.floor(r() * 4);
    for (let y = Math.floor(cy + ry - 1); y < N; y++) {
      if (r() < 0.25) break;
      grid[y][fx] = 0;
      grid[y][N - 1 - fx] = 0;
    }
  }
  grid.forEach((row, y) => row.forEach((tone, x) => {
    if (tone < 0) return;
    ctx.fillStyle = palette.body[tone];
    ctx.fillRect(Math.round(x * cell), Math.round(y * cell), Math.ceil(cell), Math.ceil(cell));
  }));
  // eyes
  const ey = Math.round(cy - 1 + r() * 2);
  const ex = 2 + Math.floor(r() * 2);
  for (const x of [Math.floor(cx) - ex + 1, Math.ceil(cx) + ex - 1]) {
    ctx.fillStyle = palette.eye;
    ctx.fillRect(Math.round(x * cell), Math.round(ey * cell), Math.ceil(cell), Math.ceil(cell));
    ctx.fillStyle = '#14151c';
    ctx.fillRect(Math.round(x * cell + cell * 0.35), Math.round(ey * cell + cell * 0.35), Math.ceil(cell * 0.4), Math.ceil(cell * 0.4));
  }
  // scanlines + frame tick
  ctx.fillStyle = 'rgba(20,21,28,.12)';
  for (let y = 0; y < size; y += 3) ctx.fillRect(0, y, size, 1);
  ctx.fillStyle = '#14151c';
  ctx.fillRect(0, 0, size * 0.18, 3);
  ctx.fillRect(0, 0, 3, size * 0.18);
  ctx.fillRect(size - size * 0.18, size - 3, size * 0.18, 3);
  ctx.fillRect(size - 3, size - size * 0.18, 3, size * 0.18);
  return canvas.toDataURL('image/png');
}

export function createRecords() {
  const entries = [];
  let runs = 0;
  return {
    nextRun: () => ++runs,
    add(entry) {
      entries.push(entry);
      return entry;
    },
    // rank: cycles reached, then total trust left, then earlier run first
    ranked: () => entries.slice().sort((a, b) => b.cycles - a.cycles || b.trustTotal - a.trustTotal || a.run - b.run),
    get size() { return entries.length; },
  };
}
