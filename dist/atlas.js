import { iconFor, createHologram, PALETTES } from './holo.js';
import { playClick } from './sound.js';

const INITIAL_FISH = { forageFish: 70, reefFish: 45, midSizeFish: 25, largeSizeFish: 10 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fx = (v, d = 2) => (Number.isFinite(v) ? Number(v).toFixed(d) : '–');
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const FACTIONS = {
  H: { name: 'Human systems', short: 'HUMAN', tag: 'STRUCTURE / DEMAND' },
  M: { name: 'Mobile life', short: 'MOBILE', tag: 'MIGRATION / SHOAL' },
  C: { name: 'Ecological community', short: 'COMMUNITY', tag: 'MEMBRANE / CYCLE' },
};

const abundance = (key) => (zone) => ({ value: zone[key], text: fx(zone[key]), ratio: zone[key] / 100 });
const fish = (key) => (zone, state) => ({
  value: zone.fish[key], text: fx(zone.fish[key]), sub: `GLOBAL ${fx(state.fish[key], 1)}`,
  ratio: state.fish[key] / INITIAL_FISH[key],
});

const ITEMS = {
  C: [
    { key: 'phytoplankton', code: 'C-PHY', name: 'Phytoplankton', klass: 'AUTOTROPH · DIATOM CHAIN', feeds: 'Light · sun ≥ 4 · 14–24 °C · O₂ ≥ 40 → +12', by: 'Zooplankton · sponges · mussels', rule: 'Sun ≤ 2 for two cycles → −5', get: abundance('phytoplankton') },
    { key: 'zooplankton', code: 'C-ZOO', name: 'Zooplankton', klass: 'GRAZER · COPEPOD', feeds: 'Phytoplankton 0.20 / unit', by: 'Schooling & reef fish · sponges · all jelly stages', rule: 'Food ratio < 0.5 for two cycles → −3', get: abundance('zooplankton') },
    { key: 'decomposers', code: 'C-DEC', name: 'Decomposers', klass: 'REMINERALISER · BACILLUS FIELD', feeds: 'Organic matter 0.20 / unit', by: 'None — natural loss 10 % / cycle', rule: 'Organic < 10 for two cycles → −2', get: abundance('decomposers') },
    { key: 'biofilm', code: 'C-BIO', name: 'Biofilm', klass: 'EPS MATRIX · SURFACE FILM', feeds: 'Organic matter 0.06 / unit', by: 'Reef fish · shell cleaning', rule: 'Substrate ≥ 50 with free space → +2', get: abundance('biofilm') },
    { key: 'sponges', code: 'C-SPONGE', name: 'Sea sponges', klass: 'FILTER COLONY · PORIFERA', feeds: 'Phytoplankton 0.04 · zooplankton 0.03', by: 'Shell cleaning −3', rule: '≥ 27 °C for two cycles → −3', get: abundance('sponges') },
    { key: 'seagrass', code: 'C-SEA-GRASS', name: 'Seagrass', klass: 'MEADOW · MACROPHYTE', feeds: 'Light · sun ≥ 5 → +2 (cap 75)', by: 'Sea urchins', rule: '≥ 27 °C for two cycles → −3', get: abundance('seagrass') },
    { key: 'seaUrchins', code: 'C-URCHIN', name: 'Sea urchins', klass: 'GRAZER · ECHINOID', feeds: 'Seagrass 0.025 / unit', by: 'None', rule: 'Three fed cycles → +1', get: abundance('seaUrchins') },
    { key: 'mussels', code: 'C-MUSSEL', name: 'Mussels', klass: 'FILTER · BIVALVE', feeds: 'Phytoplankton 0.035 · organic 0.015', by: 'Shell cleaning −4', rule: '12–25 °C, three fed cycles → +2', get: abundance('mussels') },
    { key: 'jellyPolyps', code: 'C-J-POLYP', name: 'Jelly polyps', klass: 'SESSILE STAGE · SCYPHISTOMA', feeds: 'Zooplankton 0.05 / unit', by: 'Shell cleaning −2', rule: 'Cold ≤ 14 °C ×2, then warm ×2 → release', get: abundance('jellyPolyps') },
    { key: 'jellyEphyrae', code: 'C-J-EPH', name: 'Jelly ephyrae', klass: 'LARVAL STAGE · EPHYRA', feeds: 'Zooplankton 0.07 / unit', by: 'Natural loss 15 %', rule: 'Age three → 60 % mature into adults', get: abundance('jellyEphyrae') },
    { key: 'jellyAdults', code: 'C-J-ADULT', name: 'Adult medusae', klass: 'PELAGIC BELL · MEDUSA', feeds: 'Zooplankton 0.10 / unit', by: 'Sea turtles', rule: 'Bloom ≥ 25 above 22.5 °C → cooling derate', get: abundance('jellyAdults') },
  ],
  M: [
    { key: 'forageFish', code: 'M-F-SAR', name: 'Schooling fish', klass: 'SHOAL · SARDINE ANALOG', feeds: 'Zooplankton 0.10 / unit', by: 'Mid & large fish · seabirds · catch', rule: 'O₂ ≥ 55 · zoo ≥ 20 · two fed cycles → +12 %', get: fish('forageFish') },
    { key: 'reefFish', code: 'M-F-REEF', name: 'Reef fish', klass: 'SITE-BOUND · PERCIFORM', feeds: 'Zooplankton 0.04 · biofilm 0.04', by: 'Mid-size fish · catch', rule: 'Seagrass ≥ 35 or substrate ≥ 50 → +8 %', get: fish('reefFish') },
    { key: 'midSizeFish', code: 'M-F-MID', name: 'Mid-size fish', klass: 'PREDATOR · FUSIFORM', feeds: 'Schooling 0.10 · reef 0.05', by: 'Large fish · catch', rule: 'Three fed cycles → +7 %', get: fish('midSizeFish') },
    { key: 'largeSizeFish', code: 'M-F-LARGE', name: 'Large fish', klass: 'APEX · THUNNIFORM', feeds: 'Mid-size 0.25 · schooling 0.10', by: 'Catch', rule: 'Five eligible cycles → +1 global', get: fish('largeSizeFish') },
    { key: 'turtleVisits', code: 'M-TURTLE', name: 'Turtle visits', klass: 'VISITOR INDEX · CHELONIID', feeds: 'Adult medusae 0.04 / visit', by: 'Traffic ≥ 25 or noise ≥ 6 → −2', rule: 'Jelly ≥ 25 in quiet water → +2', get: abundance('turtleVisits') },
    { key: 'birdVisits', code: 'M-BIRD', name: 'Bird visits', klass: 'VISITOR INDEX · LARID', feeds: 'Schooling fish 0.01 / visit', by: 'Traffic ≥ 25 or noise ≥ 6 → −2', rule: 'Local schooling ≥ 4.5 → +3', get: abundance('birdVisits') },
  ],
  H: [
    { key: 'H-NODE', code: 'H-NODE', name: 'Compute node', klass: 'THERMAL ARRAY · LATTICE', feeds: 'Setpoint → service index', by: 'Fouling lowers efficiency η', rule: '+0.04 °C target per unit above 60', get: (z) => ({ value: z.computePower, text: fx(z.computePower, 0), sub: `EFF ${fx(z.effectiveCompute, 1)}`, ratio: z.computePower / 100 }) },
    { key: 'H-COOL', code: 'H-COOL', name: 'Cooling unit', klass: 'HEAT SINK · DERATE GATE', feeds: 'Sector water temperature', by: 'Fouling > 25 or jelly bloom', rule: '≥ 22.5 °C → −10 compute next cycle', get: (z) => ({ value: z.temperature, text: `${fx(z.temperature, 1)}°`, sub: z.thermalPending ? 'DERATE QUEUED' : `η ${fx(z.eta, 2)}`, ratio: clamp((z.temperature - 10) / 20) }) },
    { key: 'H-LINK', code: 'H-LINK', name: 'Network link', klass: 'SERVICE CARRIER · HELIX', feeds: 'Sum of effective compute', by: 'Demand curve, 12-cycle wave', rule: 'Below demand three cycles → H −1', get: (z, s, m) => ({ value: m.serviceIndex, text: fx(m.serviceIndex, 1), sub: `REQ ${fx(m.serviceDemand, 1)}`, ratio: m.serviceIndex / 100 }) },
    { key: 'H-TRAWLER', code: 'H-TRAWLER', name: 'Trawlers', klass: 'NET HULL · PRESSURE ×4', feeds: 'Catch from all fish pools', by: 'Diversion · advisory', rule: '4 fishing pressure per hull', get: (z) => ({ value: z.fleet.trawler, text: String(z.fleet.trawler), sub: `PRESSURE +${z.fleet.trawler * 4}`, ratio: z.fleet.trawler / 3 }) },
    { key: 'H-SHIP', code: 'H-SHIP', name: 'Fishing vessels', klass: 'SMALL HULL · PRESSURE ×1', feeds: 'Catch from all fish pools', by: 'Diversion · advisory', rule: '1 fishing pressure per hull', get: (z) => ({ value: z.fleet.small, text: String(z.fleet.small), sub: `PRESSURE +${z.fleet.small}`, ratio: z.fleet.small / 5 }) },
    { key: 'H-SERVICE', code: 'H-SERVICE', name: 'Service vessels', klass: 'CARGO HULL · NO CATCH', feeds: 'Traffic & noise only', by: 'Diversion', rule: 'Traffic ≥ 25 disturbs visitors', get: (z) => ({ value: z.fleet.cargo, text: String(z.fleet.cargo), sub: `NOISE ${fx(z.noise, 1)}`, ratio: z.fleet.cargo / 6 }) },
  ],
};

function vitals(faction, zone, state, m) {
  const pct = (v) => `${Math.round(v * 100)}%`;
  const level = (good, bad) => (good ? 'ok' : bad ? 'bad' : 'warn');
  if (faction === 'C') return [
    { label: 'DETRITUS', value: fx(m.avgOrganic, 1), need: '≥ 15', level: level(m.avgOrganic >= 15, m.avgOrganic < 10) },
    { label: 'PRODUCERS', value: fx(m.avgPhyto, 1), need: '≥ 25', level: level(m.avgPhyto >= 25, m.avgPhyto < 20) },
    { label: 'LOW-O₂ SECTORS', value: `${m.lowOxygenZones}/10`, need: '= 0', level: level(m.lowOxygenZones === 0, m.lowOxygenZones >= 4) },
  ];
  if (faction === 'M') return [
    { label: 'POPULATION', value: pct(m.mPopulation), need: '≥ 80%', level: level(m.mPopulation >= 0.8, m.mPopulation < 0.65) },
    { label: 'HABITAT', value: pct(m.mHabitat), need: '≥ 70%', level: level(m.mHabitat >= 0.7, m.mHabitat < 0.5) },
    { label: 'FORAGE FEED', value: fx(zone.foodRatios?.forageFish ?? 1, 2), need: '≥ 0.80', level: level((zone.foodRatios?.forageFish ?? 1) >= 0.8, (zone.foodRatios?.forageFish ?? 1) < 0.5) },
  ];
  return [
    { label: 'FOOD RATIO', value: fx(m.hFoodRatio, 2), need: '≥ 1.00', level: level(m.hFoodRatio >= 1, m.hFoodRatio < 0.8) },
    { label: 'SERVICE', value: fx(m.serviceIndex, 1), need: `≥ ${fx(m.serviceDemand, 1)}`, level: level(m.serviceIndex >= m.serviceDemand, false) },
    { label: 'LOCAL CATCH', value: fx(zone.zoneCatch, 2), need: `P ${fx(zone.fishingPressure, 0)}`, level: 'ok' },
  ];
}

function environment(faction, zone) {
  if (faction === 'C') return [['O₂', fx(zone.oxygen, 0)], ['T', `${fx(zone.temperature, 1)}°`], ['ORG', fx(zone.organicMatter, 1)], ['SUN', fx(zone.sunlight, 1)], ['FREE', fx(zone.availableSubstrate, 1)]];
  if (faction === 'M') return [['O₂', fx(zone.oxygen, 0)], ['T', `${fx(zone.temperature, 1)}°`], ['TRAFFIC', fx(zone.shipTraffic, 0)], ['NOISE', fx(zone.noise, 1)], ['PRESS.', fx(zone.fishingPressure, 0)]];
  return [['FOUL', fx(zone.foulingLoad, 1)], ['η', fx(zone.eta, 2)], ['NOISE', fx(zone.noise, 1)], ['TRAFFIC', fx(zone.shipTraffic, 0)], ['O₂', fx(zone.oxygen, 0)]];
}

function influences(faction, zone) {
  const forage = zone.foodRatios?.forageFish ?? 1;
  if (faction === 'C') return [
    ['C', 'M', `zooplankton → shoals · forage ratio ${fx(forage, 2)}`],
    ['H', 'C', `heat ${fx(zone.temperature, 1)} °C · fouling ${fx(zone.foulingLoad, 1)}`],
  ];
  if (faction === 'M') return [
    ['C', 'M', `prey field · O₂ ${fx(zone.oxygen, 0)} · forage ${fx(forage, 2)}`],
    ['M', 'H', `sector catch ${fx(zone.zoneCatch, 2)} units`],
  ];
  return [
    ['H', 'M', `fishing pressure ${fx(zone.fishingPressure, 0)} · noise ${fx(zone.noise, 1)}`],
    ['C', 'H', `attached growth → η ${fx(zone.eta, 2)}`],
  ];
}

// ───────────────────────── nexus (three-circle diagram) ─────────────────────────
const CENTRES = { H: [112, 76], M: [188, 76], C: [150, 140] };
const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent?.append(node);
  return node;
}

function buildNexus(host) {
  const svg = el('svg', { viewBox: '0 0 300 214', class: 'nexus-svg', role: 'group', 'aria-label': 'Faction influence diagram. Hover or focus a circle for its variable index.' }, host);
  const defs = el('defs', {}, svg);
  const hatch = el('pattern', { id: 'nexus-hatch', width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('line', { x1: 0, y1: 0, x2: 0, y2: 4, stroke: '#14151c', 'stroke-width': 0.5, 'stroke-opacity': 0.35 }, hatch);
  el('circle', { cx: 150, cy: 106, r: 102, class: 'nexus-orbit' }, svg);
  el('circle', { cx: 150, cy: 106, r: 94, class: 'nexus-orbit dashed' }, svg);
  const links = {};
  for (const [a, b] of [['H', 'M'], ['M', 'C'], ['C', 'H']]) {
    links[a + b] = el('line', { x1: CENTRES[a][0], y1: CENTRES[a][1], x2: CENTRES[b][0], y2: CENTRES[b][1], class: `nexus-link link-${a}${b}` }, svg);
  }
  const nodes = {};
  for (const f of ['C', 'H', 'M']) {
    const [x, y] = CENTRES[f];
    const g = el('g', { class: 'nexus-node', 'data-faction': f, tabindex: 0, role: 'button', 'aria-label': `${FACTIONS[f].name} variable index` }, svg);
    const halo = el('circle', { cx: x, cy: y, r: 56, class: 'nexus-halo' }, g);
    const body = el('circle', { cx: x, cy: y, r: 48, class: 'nexus-body' }, g);
    const hatchFill = el('circle', { cx: x, cy: y, r: 48, class: 'nexus-hatch', fill: 'url(#nexus-hatch)' }, g);
    const dx = f === 'H' ? -22 : f === 'M' ? 22 : 0;
    const dy = f === 'C' ? 24 : -18;
    const letter = el('text', { x: x + dx, y: y + dy, class: 'nexus-letter', 'text-anchor': 'middle' }, g);
    letter.textContent = f;
    const trust = el('text', { x: x + dx, y: y + dy + 11, class: 'nexus-trust', 'text-anchor': 'middle' }, g);
    nodes[f] = { g, halo, body, hatchFill, trust };
  }
  const label = (x, y, cls, anchor = 'middle', lead = null) => {
    if (lead) el('polyline', { points: lead, class: 'nexus-lead' }, svg);
    return el('text', { x, y, class: `nexus-label ${cls}`, 'text-anchor': anchor }, svg);
  };
  const labels = {
    HM: label(150, 13, 'pair', 'middle', '150,17 150,50'),
    MC: label(222, 166, 'pair', 'start', '172,112 206,162 220,162'),
    CH: label(78, 166, 'pair', 'end', '128,112 94,162 80,162'),
    core: label(150, 100, 'core'),
  };
  el('text', { x: 6, y: 10, class: 'nexus-caption' }, svg).textContent = 'FIG. 02 — INFLUENCE';
  el('text', { x: 294, y: 10, class: 'nexus-caption', 'text-anchor': 'end' }, svg).textContent = 'r ∝ TRUST';
  return { svg, nodes, links, labels };
}

// ───────────────────────── controller ─────────────────────────
export function createAtlas({ host, rowsRoot, getState, getZone, getReports, sectorName, getMetrics, onSpecimen, onFocus }) {
  const nexus = buildNexus(host);
  const pop = document.createElement('div');
  pop.className = 'atlas-pop';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  document.body.append(pop);

  const holo = document.createElement('section');
  holo.className = 'holo-win';
  holo.hidden = true;
  holo.setAttribute('role', 'dialog');
  holo.innerHTML = `
    <header class="holo-bar"><span class="holo-dot" aria-hidden="true"></span><span class="holo-title">SPECIMEN HOLOGRAM</span><b class="holo-code"></b><button type="button" class="holo-close" aria-label="Close hologram">×</button></header>
    <div class="holo-stage"><canvas aria-hidden="true"></canvas><span class="holo-hint">DRAG · ROTATE&nbsp;&nbsp;/&nbsp;&nbsp;SCROLL · FOCUS</span></div>
    <div class="holo-data"></div>`;
  document.body.append(holo);
  const renderer = createHologram(holo.querySelector('canvas'));

  let shown = null;
  let pinned = false;
  let anchor = null;
  let hideTimer = 0;
  let specimen = null;

  const context = () => {
    const state = getState();
    const zoneIndex = getZone();
    return { state, zoneIndex, zone: state.zones[zoneIndex], metrics: getMetrics() };
  };

  function render() {
    if (!shown) return;
    const { state, zoneIndex, zone, metrics } = context();
    const f = shown;
    const cells = ITEMS[f].map((item) => {
      const v = item.get(zone, state, metrics);
      const active = specimen?.key === item.key ? ' is-active' : '';
      return `<button type="button" class="atlas-cell${active}" data-key="${item.key}" title="Open hologram · ${esc(item.name)}">
        <img src="${iconFor(item.key, f)}" alt="" width="32" height="32">
        <span class="atlas-cell-text"><b>${esc(item.name)}</b><small>${esc(item.code)}</small>
        <span class="atlas-cell-value">${v.text}${v.sub ? `<em>${v.sub}</em>` : ''}</span></span>
        <i class="atlas-bar" style="--fill:${clamp(v.ratio ?? 0) * 100}%"></i>
      </button>`;
    }).join('');
    const vit = vitals(f, zone, state, metrics).map((v) => `<div class="atlas-vital" data-level="${v.level}"><span>${v.label}</span><strong>${v.value}</strong><small>${v.need}</small></div>`).join('');
    const env = environment(f, zone).map(([k, v]) => `<span><i>${k}</i>${v}</span>`).join('');
    const links = influences(f, zone).map(([a, b, text]) => `<li><span class="atlas-arrow"><b data-f="${a}">${a}</b>→<b data-f="${b}">${b}</b></span>${esc(text)}</li>`).join('');
    pop.dataset.faction = f;
    pop.dataset.count = ITEMS[f].length;
    pop.classList.toggle('is-pinned', pinned);
    pop.setAttribute('aria-label', `${FACTIONS[f].name} variable index`);
    pop.innerHTML = `
      <header class="atlas-head">
        <span class="atlas-sigil">${f}</span>
        <div class="atlas-title"><b>${FACTIONS[f].name}</b><small>VARIABLE INDEX / Z${pad(zoneIndex + 1)} · ${esc(sectorName(zoneIndex))}</small></div>
        <div class="atlas-trust"><strong>${state.trust[f]}</strong><small>/10</small></div>
        <button type="button" class="atlas-pin" aria-pressed="${pinned}" title="${pinned ? 'Release window' : 'Pin window'}">${pinned ? 'PINNED' : 'PIN'}</button>
        ${pinned ? '<button type="button" class="atlas-close" aria-label="Close index">×</button>' : ''}
      </header>
      <div class="atlas-vitals">${vit}</div>
      <div class="atlas-env">${env}</div>
      <div class="atlas-grid">${cells}</div>
      <ul class="atlas-links">${links}</ul>
      <p class="atlas-foot"><span>${FACTIONS[f].tag}</span><span>${pinned ? 'SELECT A SPECIMEN → HOLOGRAM' : 'CLICK TO PIN · SELECT A SPECIMEN'}</span></p>`;
    place();
  }

  function place() {
    if (!shown || !anchor) return;
    const ar = anchor.getBoundingClientRect();
    const panel = host.closest('.operations') ?? host;
    const pr = panel.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const width = Math.min(424, vw - 16);
    pop.style.width = `${width}px`;
    const h = pop.offsetHeight;
    let left = pr.left - width - 18;
    let top = ar.top + ar.height / 2 - 70;
    let side = 'right';
    if (anchor.beside) {
      const right = ar.right + 16;
      if (right + width <= vw - 8) {
        left = right;
        side = 'left';
      } else {
        left = Math.max(8, ar.left - width - 16);
      }
      top = clamp(ar.top + ar.height / 2 - h / 2, 8, Math.max(8, window.innerHeight - h - 8));
      if (vw < 720) {
        side = 'top';
        left = 8;
        top = clamp(ar.bottom + 10, 8, Math.max(8, window.innerHeight - h - 8));
      }
    } else if (left < 8) {
      side = 'top';
      left = clamp(ar.left + ar.width / 2 - width / 2, 8, vw - width - 8);
      top = ar.bottom + 10;
    } else {
      top = clamp(top, 8, Math.max(8, window.innerHeight - h - 8));
    }
    pop.dataset.side = side;
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${top + window.scrollY}px`;
    const arrow = side === 'right' || side === 'left' ? clamp(ar.top + ar.height / 2 - top, 18, h - 18) : clamp(ar.left + ar.width / 2 - left, 18, width - 18);
    pop.style.setProperty('--arrow', `${arrow}px`);
  }

  function highlight() {
    for (const [f, node] of Object.entries(nexus.nodes)) {
      node.g.classList.toggle('is-open', f === shown);
      node.g.setAttribute('aria-expanded', String(f === shown));
    }
    rowsRoot?.querySelectorAll('.trust-row').forEach((row) => row.classList.toggle('is-open', row.dataset.faction === shown));
    onFocus?.(shown);
  }

  function open(f, from, pin = false) {
    clearTimeout(hideTimer);
    if (pinned && !pin && shown && shown !== f) return;
    shown = f;
    anchor = from;
    if (pin) pinned = true;
    pop.hidden = false;
    render();
    highlight();
    requestAnimationFrame(() => pop.classList.add('is-visible'));
  }

  function hide(force = false) {
    if (pinned && !force) return;
    pinned = false;
    shown = null;
    pop.classList.remove('is-visible', 'is-pinned');
    pop.hidden = true;
    highlight();
  }

  const scheduleHide = () => {
    if (pinned) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => hide(), 240);
  };

  function togglePin(f, from) {
    if (pinned && shown === f) {
      hide(true);
      return;
    }
    pinned = true;
    open(f, from, true);
  }

  // nexus pointer logic: inside overlaps, the nearest centre wins
  const pick = (event) => {
    const pt = nexus.svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const local = pt.matrixTransform(nexus.svg.getScreenCTM().inverse());
    let best = null;
    let bestD = Infinity;
    for (const [f, node] of Object.entries(nexus.nodes)) {
      const [x, y] = CENTRES[f];
      const d = Math.hypot(local.x - x, local.y - y);
      if (d <= Number(node.body.getAttribute('r')) + 4 && d < bestD) {
        best = f;
        bestD = d;
      }
    }
    return best;
  };
  let hoverFaction = null;
  nexus.svg.addEventListener('pointermove', (event) => {
    const f = pick(event);
    for (const [k, node] of Object.entries(nexus.nodes)) node.g.classList.toggle('is-hover', k === f);
    nexus.svg.style.cursor = f ? 'pointer' : 'default';
    if (f && f !== hoverFaction) open(f, nexus.nodes[f].body);
    if (!f) scheduleHide();
    else clearTimeout(hideTimer);
    hoverFaction = f;
  });
  nexus.svg.addEventListener('pointerleave', () => {
    hoverFaction = null;
    for (const node of Object.values(nexus.nodes)) node.g.classList.remove('is-hover');
    scheduleHide();
  });
  nexus.svg.addEventListener('click', (event) => {
    const f = pick(event);
    if (f) {
      playClick('select', { M: -.45, C: 0, H: .45 }[f]);
      togglePin(f, nexus.nodes[f].body);
    }
  });
  for (const [f, node] of Object.entries(nexus.nodes)) {
    node.g.addEventListener('focus', () => open(f, node.body));
    node.g.addEventListener('blur', scheduleHide);
    node.g.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        togglePin(f, node.body);
      }
    });
  }
  // the H / M / C letters on the trust gauges are labels only; the popover opens from the Venn circles and the plate

  pop.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  pop.addEventListener('pointerleave', scheduleHide);
  pop.addEventListener('click', (event) => {
    if (!event.target.closest('button, [role="button"], a[href]')) playClick('select');
    if (event.target.closest('.atlas-close')) {
      hide(true);
      return;
    }
    if (event.target.closest('.atlas-pin')) {
      if (pinned) hide(true);
      else { pinned = true; render(); }
      return;
    }
    const cell = event.target.closest('.atlas-cell');
    if (!pinned) pinned = true;
    if (cell) {
      openSpecimen(shown, cell.dataset.key);
      return;
    }
    render();
  });

  // ───────── hologram window ─────────
  function history(item) {
    const { zoneIndex } = context();
    const reports = getReports().slice(0, 15).reverse();
    const points = reports.map((r) => {
      const z = r.zones[zoneIndex];
      return item.get(z, { ...r, fish: r.fish }, r.metrics).value;
    });
    const now = context();
    points.push(item.get(now.zone, now.state, now.metrics).value);
    return points;
  }

  function spark(points) {
    if (points.length < 2) return '<svg class="holo-spark" viewBox="0 0 160 34" aria-hidden="true"><line x1="0" y1="17" x2="160" y2="17"/></svg>';
    const lo = Math.min(...points);
    const hi = Math.max(...points);
    const span = hi - lo || 1;
    const xy = points.map((v, i) => [i / (points.length - 1) * 156 + 2, 30 - (v - lo) / span * 26]);
    const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const [lx, ly] = xy.at(-1);
    return `<svg class="holo-spark" viewBox="0 0 160 34" aria-hidden="true"><path d="${d}"/><rect x="${lx - 2}" y="${ly - 2}" width="4" height="4"/></svg>`;
  }

  function renderSpecimen() {
    if (!specimen) return;
    const { state, zoneIndex, zone, metrics } = context();
    const item = ITEMS[specimen.faction].find((i) => i.key === specimen.key);
    const v = item.get(zone, state, metrics);
    const pts = history(item);
    const delta = pts.length > 1 ? pts.at(-1) - pts.at(-2) : 0;
    holo.querySelector('.holo-code').textContent = item.code;
    holo.dataset.faction = specimen.faction;
    holo.setAttribute('aria-label', `${item.name} hologram`);
    holo.querySelector('.holo-data').innerHTML = `
      <div class="holo-id"><strong>${esc(item.name)}</strong><small>${item.key} · Z${pad(zoneIndex + 1)} · ${esc(item.klass)}</small></div>
      <div class="holo-readout">
        <div class="holo-value"><strong>${v.text}</strong>${v.sub ? `<small>${v.sub}</small>` : ''}</div>
        <div class="holo-trend"><span>Δ CYCLE <b data-sign="${Math.sign(delta)}">${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fx(Math.abs(delta), 2)}</b></span>${spark(pts)}</div>
      </div>
      <dl class="holo-facts">
        <div><dt>INTAKE</dt><dd>${esc(item.feeds)}</dd></div>
        <div><dt>PRESSURE</dt><dd>${esc(item.by)}</dd></div>
        <div><dt>RULE</dt><dd>${esc(item.rule)}</dd></div>
      </dl>`;
  }

  function placeHolo() {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const w = holo.offsetWidth;
    const h = holo.offsetHeight;
    const pr = pop.hidden ? null : pop.getBoundingClientRect();
    let left = pr ? pr.left - w - 14 : (vw - w) / 2;
    let top = pr ? pr.top : (vh - h) / 2;
    if (left < 8) {
      left = (vw - w) / 2;
      top = Math.max(8, (vh - h) / 2);
    }
    holo.style.left = `${clamp(left, 8, Math.max(8, vw - w - 8))}px`;
    holo.style.top = `${clamp(top, 8, Math.max(8, vh - h - 8))}px`;
  }

  function openSpecimen(faction, key) {
    const item = ITEMS[faction].find((i) => i.key === key);
    if (!item) return;
    const wasOpen = !holo.hidden;
    specimen = { faction, key };
    holo.hidden = false;
    renderSpecimen();
    if (!wasOpen) placeHolo();
    holo.classList.remove('is-booting');
    void holo.offsetWidth;
    holo.classList.add('is-booting');
    renderer.show(item.key, faction, item.code);
    render();
    onSpecimen?.(item);
  }

  function closeSpecimen() {
    specimen = null;
    holo.hidden = true;
    renderer.dispose();
    render();
  }

  holo.querySelector('.holo-close').addEventListener('click', closeSpecimen);
  const bar = holo.querySelector('.holo-bar');
  bar.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    const start = { x: event.clientX, y: event.clientY, left: holo.offsetLeft, top: holo.offsetTop };
    bar.setPointerCapture(event.pointerId);
    const move = (e) => {
      holo.style.left = `${clamp(start.left + e.clientX - start.x, 0, document.documentElement.clientWidth - 60)}px`;
      holo.style.top = `${clamp(start.top + e.clientY - start.y, 0, window.innerHeight - 40)}px`;
    };
    const up = () => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', up);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!holo.hidden) closeSpecimen();
    else if (shown) hide(true);
  });
  window.addEventListener('resize', () => place());

  function refresh() {
    const { state, zone, metrics } = context();
    for (const [f, node] of Object.entries(nexus.nodes)) {
      const trust = state.trust[f];
      if (node.g.dataset.trust === String(trust)) continue;
      node.g.dataset.trust = String(trust);
      const r = 38 + trust * 1.6;
      node.body.setAttribute('r', r);
      node.hatchFill.setAttribute('r', r);
      node.halo.setAttribute('r', r + 7);
      node.trust.textContent = `${trust}/10`;
      node.g.dataset.level = trust <= 2 ? 'bad' : trust <= 4 ? 'warn' : 'ok';
    }
    const strain = (v) => String(clamp(v));
    nexus.labels.HM.textContent = `CATCH ${fx(metrics.hFoodRatio, 2)}`;
    nexus.labels.MC.textContent = `FORAGE ${fx(zone.foodRatios?.forageFish ?? 1, 2)}`;
    nexus.labels.CH.textContent = `FOUL ${fx(zone.foulingLoad, 0)}`;
    nexus.labels.core.textContent = `O₂ ${fx(zone.oxygen, 0)}`;
    nexus.links.HM.style.setProperty('--strain', strain(zone.fishingPressure / 12));
    nexus.links.MC.style.setProperty('--strain', strain(1 - (zone.foodRatios?.forageFish ?? 1)));
    nexus.links.CH.style.setProperty('--strain', strain((zone.foulingLoad - 10) / 25));
    if (shown) render();
    if (specimen) renderSpecimen();
  }

  function external(kind, faction, from) {
    if (kind === 'hover') open(faction, from);
    else if (kind === 'leave') scheduleHide();
    else if (kind === 'select') togglePin(faction, from);
  }

  return { refresh, external, close: () => { closeSpecimen(); hide(true); } };
}

export { PALETTES };
