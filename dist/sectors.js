// Per-sector visual identity for the observation plate.
// Each sector gets one restrained colorway (shadow / mid / light + two accents) and one print motif,
// so switching sectors reads as switching specimen plates rather than re-seeding the same picture.
// `trio` gives the three faction basins (M, C, H) their own hue ramps [shadow, mid, light] so they never
// collapse into one colour; `pop` is the sector's spot colour for stamps.
export const SECTOR_THEMES = [
  { name: 'Shelf Array', trio: [['#1f2a7a', '#6f7fe0', '#e9ecff'], ['#7a2c4f', '#e48bb4', '#fff0f6'], ['#6b4a0c', '#e6b93a', '#fff6d6']], pop: '#ff8a3d', motif: 'scan', ground: '#e9eef8', bloom: [36, 78, 210], board: '#d9e0f5', grid: '#5a66a8', accentA: '#ffc6ef', accentB: '#b4c3ee', grade: ['#14205e', '#4a6fd6', '#eef3ff'], amount: 0.35 },
  { name: 'Kelp Forest', trio: [['#24432e', '#88b48a', '#f0f6e4'], ['#3f2f6e', '#a99be8', '#f5f0ff'], ['#7a3418', '#f0a07a', '#fff0e4']], pop: '#e9d44a', motif: 'stripe', ground: '#e6eee3', bloom: [34, 112, 78], board: '#d4e2d2', grid: '#3f6f58', accentA: '#d9ef6c', accentB: '#8dbfa2', grade: ['#0e3529', '#3d8c66', '#eef7d6'], amount: 0.72 },
  { name: 'Glass Reef', trio: [['#0f4a55', '#5cc6cf', '#eafcff'], ['#7c2034', '#f37d8c', '#fff0ef'], ['#5e5a0a', '#e3dc4a', '#fffbe0']], pop: '#b28cff', motif: 'facet', ground: '#e8f3f5', bloom: [38, 166, 188], board: '#d6eaee', grid: '#3f8a98', accentA: '#cdb8ff', accentB: '#8fdde4', grade: ['#1a3a58', '#55b6c6', '#f6f0ff'], amount: 0.66 },
  { name: 'Midwater Channel', trio: [['#141a5c', '#4b54c9', '#e3e6ff'], ['#7a2e06', '#ff8a4c', '#ffeedd'], ['#13513f', '#6fd6ae', '#eafff6']], pop: '#ffd84a', motif: 'flow', ground: '#e5e7f4', bloom: [40, 46, 170], board: '#d3d6ef', grid: '#3a40a0', accentA: '#ff8a4c', accentB: '#8a90dc', grade: ['#0a0f4c', '#3940b4', '#ffe4d2'], amount: 0.74 },
  { name: 'Tidal Basin', trio: [['#16474a', '#4ca59e', '#e8f7f2'], ['#6d2a3c', '#d9849a', '#fbeef0'], ['#5c4420', '#d9b27a', '#fbf2e1']], pop: '#8f93e8', motif: 'ripple', ground: '#f3eee3', bloom: [28, 146, 146], board: '#ebe2cf', grid: '#4b8f88', accentA: '#8ad6cc', accentB: '#e3c38c', grade: ['#16474a', '#4ca59e', '#f9efdb'], amount: 0.7 },
  { name: 'Sponge Garden', trio: [['#1d3f78', '#78a6ea', '#eef5ff'], ['#6e0f43', '#f0609f', '#ffe9f3'], ['#6a3d00', '#f5a623', '#fff2d6']], pop: '#7fe3d4', motif: 'halftone', ground: '#f7ebe7', bloom: [214, 86, 92], board: '#f0dcd6', grid: '#b0505a', accentA: '#ffb43b', accentB: '#ee9292', grade: ['#561a2b', '#dc5e68', '#fff1d8'], amount: 0.72 },
  { name: 'Silt Plain', trio: [['#2c3240', '#8a93a8', '#f0f2f6'], ['#4c2c48', '#b58aae', '#f7eef5'], ['#4e3a12', '#c9a227', '#f8f0d6']], pop: '#e07b4f', motif: 'grain', ground: '#eeebe4', bloom: [118, 98, 70], board: '#e1dcd1', grid: '#7a7062', accentA: '#d9a441', accentB: '#b3ab9b', grade: ['#2c2824', '#8c8273', '#f4efe5'], amount: 0.8 },
  { name: 'Vent Ridge', trio: [['#2a1150', '#8a5ad6', '#f1eaff'], ['#5c120a', '#e0482a', '#ffe6dc'], ['#5a4400', '#f1cf3a', '#fff8d8']], pop: '#7fe3d4', motif: 'mosaic', ground: '#efe6e1', bloom: [196, 58, 30], board: '#e3d5cf', grid: '#8a3a2a', accentA: '#ff4a2a', accentB: '#f1cf3a', grade: ['#1b0f12', '#c0361f', '#ffe9a6'], amount: 0.76 },
  { name: 'Subsea Trench', trio: [['#05070f', '#2a3e7a', '#cfe0ff'], ['#3a0a3e', '#c23a9a', '#ffe6f6'], ['#073d2c', '#47eea2', '#eafff4']], pop: '#ffe066', motif: 'dither', ground: '#e1e4eb', bloom: [22, 32, 74], board: '#ccd2de', grid: '#26345e', accentA: '#47eea2', accentB: '#5a6888', grade: ['#05070f', '#1e2d58', '#86ffc6'], amount: 0.82 },
  { name: 'Outer Current', trio: [['#0b4458', '#46cfee', '#e6fbff'], ['#5d1a4a', '#ff9cd6', '#fff0f9'], ['#4a5200', '#d7ec4a', '#fbffdf']], pop: '#ff8a3d', motif: 'hatch', ground: '#f4e8f1', bloom: [196, 40, 148], board: '#ebdae8', grid: '#8a3a82', accentA: '#ff5cc0', accentB: '#46cfee', grade: ['#3a0a3e', '#c23a9a', '#e0f8ff'], amount: 0.7 },
];

export const themeFor = (zoneIndex) => SECTOR_THEMES[((zoneIndex % 10) + 10) % 10];

// ───────── seasons: 4 turns each, a 16-turn year ─────────
// Within a season every sector draws its three basin hues from one shared family, so the whole sea
// shifts together (fresh pastels → saturated brights → earthy warms → icy cools) while each sector
// still gets its own combination.
export const SEASON_TURNS = 4;
export const YEAR_TURNS = SEASON_TURNS * 4;
export const seasonOf = (turn = 1) => Math.floor((((turn - 1) % YEAR_TURNS) + YEAR_TURNS) % YEAR_TURNS / SEASON_TURNS);
export const SEASONS = [
  { name: 'SPRING', temp: 18, ground: '#eef4ee', bloom: [70, 150, 170], pops: ['#ff8fb0', '#9be58a', '#ffd35a'], ramps: [
    ['#7a2c4f', '#ec98bd', '#fff1f6'], ['#1f5a46', '#86d9b4', '#effcf5'], ['#6b5a0c', '#eedc5a', '#fffbe0'],
    ['#40306e', '#b3a2ee', '#f6f2ff'], ['#1d4a7a', '#8cc2f0', '#eef7ff']] },
  { name: 'SUMMER', temp: 21, ground: '#e8f1fb', bloom: [30, 90, 220], pops: ['#ff8a3d', '#38e0b0', '#ffe14d'], ramps: [
    ['#14206e', '#3d5cf0', '#e6ebff'], ['#0b4a55', '#2ec7d6', '#e4fdff'], ['#7a1c2a', '#ff6b6b', '#fff0ee'],
    ['#6a4600', '#ffc21a', '#fff6d2'], ['#3a1470', '#9b5cf0', '#f3eaff']] },
  { name: 'AUTUMN', temp: 18, ground: '#f4ece2', bloom: [170, 96, 52], pops: ['#ff8a3d', '#e8c25a', '#c96f9a'], ramps: [
    ['#5a1c0c', '#d0643a', '#fbe9dd'], ['#4e3a08', '#d4a232', '#fbf1d6'], ['#2f3a14', '#8f9a48', '#f2f4e2'],
    ['#45101f', '#a8405e', '#f8e6ec'], ['#103e40', '#3f8a86', '#e4f3f1']] },
  { name: 'WINTER', temp: 13, ground: '#e9edf3', bloom: [70, 90, 140], pops: ['#9fe8ff', '#ffffff', '#f2b6d0'], ramps: [
    ['#0c1636', '#3b4f8f', '#e6ebf6'], ['#1d4656', '#8fc6d8', '#f1fbff'], ['#34324e', '#a3a1c8', '#f3f2fa'],
    ['#2a3138', '#7d8a96', '#eef1f4'], ['#4a2c3c', '#c79aae', '#f8eef3']] },
];
// three distinct ramps per sector (z, z+2, z+4 mod 5), plus a sector spot colour from the season
export function seasonalTheme(zoneIndex, season) {
  const base = themeFor(zoneIndex);
  const s = SEASONS[season];
  const z = ((zoneIndex % 10) + 10) % 10;
  const blend = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const toHex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  return {
    ...base,
    trio: [s.ramps[z % 5], s.ramps[(z + 2) % 5], s.ramps[(z + 4) % 5]],
    pop: s.pops[z % 3],
    bloom: blend(base.bloom, s.bloom, 0.65),
    ground: toHex(blend(hex(base.ground), hex(s.ground), 0.6)),
  };
}
