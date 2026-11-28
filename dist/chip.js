// ENV chip: the observation plate's environment readout, drawn as an IC package whose die
// carries six round instruments. Each dial is a picture of its variable, so it reads without labels:
//   thermometer bezel (temp) · compass (O₂) · plankton bloom + ration pie (food)
//   power ring (service) · fouled porthole (fouling) · sonar sweep (fishing)
// Thresholds are shared with the Telemetry strip.
import { GAUGES } from './telemetry.js';
import { themeFor } from './sectors.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const n2 = (v) => v.toFixed(2);
const pt = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return `${n2(50 + r * Math.sin(a))} ${n2(50 - r * Math.cos(a))}`;
};
const arc = (r, a0, a1) => `M${pt(r, a0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(r, a1)}`;
const ray = (r0, r1, deg) => `M${pt(r0, deg)} L${pt(r1, deg)}`;
const wedge = (r, sweep) => {
  if (sweep <= 0.1) return '';
  if (sweep >= 359.9) return `M50 ${50 - r} A${r} ${r} 0 1 1 49.99 ${50 - r} Z`;
  return `M50 50 L${pt(r, 0)} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${pt(r, sweep)} Z`;
};

// 3×5 bitmap font: every number on the chip is set in square pixels.
const FONT = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], '.': ['0', '0', '0', '0', '1'], '-': ['000', '000', '111', '000', '000'],
  E: ['111', '100', '110', '100', '111'], N: ['1001', '1101', '1011', '1001', '1001'], V: ['101', '101', '101', '101', '010'],
  Z: ['111', '001', '010', '100', '111'], ' ': ['0', '0', '0', '0', '0'],
};
function pixels(text) {
  let x = 0;
  let d = '';
  for (const ch of String(text)) {
    const glyph = FONT[ch] ?? FONT[' '];
    glyph.forEach((row, y) => [...row].forEach((bit, i) => { if (bit === '1') d += `M${x + i} ${y}h1v1h-1z`; }));
    x += glyph[0].length + 1;
  }
  return { d, w: Math.max(1, x - 1) };
}
const pixelSvg = (text) => {
  const { d, w } = pixels(text);
  return `<svg class="px" viewBox="0 0 ${w} 5" style="--w:${w}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
};
const NS = 'http://www.w3.org/2000/svg';

// Cold cobalt → pale → amber → hot magenta, along the thermometer scale.
const RAMP = [[10, [59, 91, 255]], [17, [159, 178, 255]], [21, [233, 236, 245]], [23, [255, 216, 74]], [30, [255, 92, 184]]];
function heat(t) {
  for (let i = 1; i < RAMP.length; i++) {
    const [t1, c1] = RAMP[i];
    const [t0, c0] = RAMP[i - 1];
    if (t <= t1) {
      const k = clamp((t - t0) / (t1 - t0));
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(',')})`;
    }
  }
  return 'rgb(255,92,184)';
}

const T_MIN = 10;
const T_MAX = 30;
const tAngle = (t) => -135 + (270 * (clamp(t, T_MIN, T_MAX) - T_MIN)) / (T_MAX - T_MIN);
const T_TICKS = Array.from({ length: 41 }, (_, i) => T_MIN + i * 0.5);
const S_SEGS = 20;
const S_SPAN = 280;
const BLIPS = [[-38, 31], [24, 20], [112, 36], [158, 15], [214, 33], [290, 24], [330, 38]];
const PETALS = [['phytoplankton', 0], ['zooplankton', 72], ['seagrass', 144], ['mussels', 216], ['jellyAdults', 288]];

const DIALS = {
  temperature: {
    title: 'Water temperature',
    svg: `<svg viewBox="-2 -2 108 108">
      <circle class="offset" cx="56" cy="56" r="46"/>
      <circle class="disc" cx="50" cy="50" r="46"/>
      <path class="hair" d="M-2 50 H104 M50 -2 V3 M50 97 V104"/>
      <path class="t-danger" d="${arc(47.6, tAngle(22.5), 135)}"/>
      <g class="t-ticks">${T_TICKS.map((t) => {
        const major = t % 5 === 0;
        const whole = Number.isInteger(t);
        return `<path class="tick" stroke-width="${major ? 1.5 : whole ? 0.9 : 0.55}" d="${ray(major ? 36.5 : whole ? 39.5 : 41.5, 44.6, tAngle(t))}"/>`;
      }).join('')}</g>
      ${[10, 20, 30].map((t) => `<text class="scale" x="${pt(30.5, tAngle(t)).split(' ')[0]}" y="${Number(pt(30.5, tAngle(t)).split(' ')[1]) + 2}">${t}</text>`).join('')}
      <g class="needle"><g class="wobble"><path class="needle-ink" d="M50 6.5 L51.4 50 L50 61 L48.6 50 Z"/></g></g>
      <circle class="cap" cx="50" cy="50" r="17.5"/>
      <path class="t-num" shape-rendering="crispEdges" d=""/>
      <text class="t-unit" x="50" y="62.4">°C</text>
      <rect class="dg" x="47.3" y="72.5" width="5.4" height="15" rx="2.7"/>
      <rect class="t-merc tone-fill" x="49.1" y="80" width="1.8" height="8"/>
      <circle class="tone-fill" cx="50" cy="90.2" r="4.1"/>
    </svg>`,
    init(el) {
      return { ticks: [...el.querySelectorAll('.t-ticks .tick')], needle: el.querySelector('.needle'), num: el.querySelector('.t-num'), merc: el.querySelector('.t-merc') };
    },
    draw(p, v) {
      p.ticks.forEach((tick, i) => { tick.style.stroke = T_TICKS[i] <= v ? heat(T_TICKS[i]) : ''; });
      p.needle.style.transform = `rotate(${tAngle(v).toFixed(2)}deg)`;
      const { d, w } = pixels(v.toFixed(1));
      p.num.setAttribute('d', d);
      p.num.setAttribute('transform', `translate(${n2(50 - w * 1.1)} 43.4) scale(2.2)`);
      const h = 2 + 12 * clamp((v - T_MIN) / (T_MAX - T_MIN));
      p.merc.setAttribute('y', n2(88 - h));
      p.merc.setAttribute('height', n2(h));
    },
    text: (v) => `${v.toFixed(1)}°`,
  },

  oxygen: {
    title: 'Dissolved oxygen',
    svg: `<svg viewBox="0 0 100 100">
      <path class="o-north" d="M50 1 L54 7 H46 Z"/>
      <circle class="disc" cx="50" cy="50" r="44"/>
      <path class="band band-bad" d="${arc(39.5, 0, 144)}"/>
      <path class="band band-warn" d="${arc(39.5, 144, 198)}"/>
      <path class="band band-ok" d="${arc(39.5, 198, 360)}"/>
      ${Array.from({ length: 36 }, (_, i) => `<path class="tick" stroke-width="${i % 9 === 0 ? 1.6 : 0.6}" d="${ray(i % 9 === 0 ? 34 : 41, 44, i * 10)}"/>`).join('')}
      <g class="needle"><g class="wobble">
        <path class="tone-fill" d="M50 12 L56.5 50 H43.5 Z"/><path class="o-tail" d="M43.5 50 H56.5 L50 86 Z"/>
      </g></g>
      <circle class="o-cap" cx="50" cy="50" r="10"/>
      <text class="o-sym" x="49" y="53.4">O<tspan dy="2" font-size="5.4">2</tspan></text>
    </svg>`,
    init: (el) => ({ needle: el.querySelector('.needle') }),
    draw(p, v) { p.needle.style.transform = `rotate(${(clamp(v / 100) * 360).toFixed(2)}deg)`; },
    text: (v) => v.toFixed(0),
  },

  food: {
    title: 'H · Yield needed (given / asked)',
    svg: `<svg viewBox="0 0 100 100">
      ${PETALS.map(([, a]) => `<path class="petal-ghost" d="${ray(27, 46, a)}"/>`).join('')}
      ${PETALS.map(([key, a]) => `<path class="petal" data-key="${key}" data-a="${a}" d="${ray(27, 36, a)}"/>`).join('')}
      <circle class="disc" cx="50" cy="50" r="21.5"/>
      <path class="f-pie tone-fill" d=""/>
      <path class="mark" d="${ray(13, 24.5, 180)}"/>
      <path class="fish" d="M37.5 50 Q45 41.5 55.5 50 Q45 58.5 37.5 50 Z M55 50 L62.5 44.2 V55.8 Z"/>
      <circle class="fish-eye" cx="42.3" cy="48.8" r="1.2"/>
    </svg>`,
    init: (el) => ({ petals: [...el.querySelectorAll('.petal')], pie: el.querySelector('.f-pie') }),
    draw(p, v, m, zone) {
      p.pie.setAttribute('d', wedge(19.5, 360 * clamp(v / (m.foodDemand * 2))));
      p.petals.forEach((petal) => {
        const level = clamp((zone[petal.dataset.key] ?? 0) / 60);
        petal.setAttribute('d', ray(27, 27.5 + 18.5 * level, Number(petal.dataset.a)));
      });
    },
    text: (v) => v.toFixed(2),
  },

  service: {
    title: 'H · Offering (given / asked)',
    svg: `<svg viewBox="0 0 100 100">
      <circle class="disc" cx="50" cy="50" r="44"/>
      ${Array.from({ length: S_SEGS }, (_, i) => {
        const a = -S_SPAN / 2 + (i * S_SPAN) / S_SEGS;
        return `<path class="seg" d="${arc(38, a + 1.6, a + S_SPAN / S_SEGS - 1.6)}"/>`;
      }).join('')}
      <path class="mark s-demand" d=""/>
      <path class="tone-fill" d="M54 26 L40 53 H50 L45.5 74 L61 45 H51 Z"/>
    </svg>`,
    init: (el) => ({ segs: [...el.querySelectorAll('.seg')], demand: el.querySelector('.s-demand') }),
    draw(p, v, m) {
      const lit = Math.round(clamp(v / 100) * S_SEGS);
      p.segs.forEach((s, i) => s.classList.toggle('on', i < lit));
      p.demand.setAttribute('d', ray(30, 47, -S_SPAN / 2 + S_SPAN * clamp(m.serviceDemand / 100)));
    },
    text: (v) => v.toFixed(0),
  },

  fouling: {
    title: 'Device fouling',
    svg: `<svg viewBox="0 0 100 100">
      <defs>
        <pattern id="chip-foul-dots" width="3.6" height="3.6" patternUnits="userSpaceOnUse"><circle class="tone-fill" cx="1.8" cy="1.8" r="1.15"/></pattern>
        <clipPath id="chip-foul-glass"><circle cx="50" cy="50" r="34.5"/></clipPath>
      </defs>
      <circle class="bezel" cx="50" cy="50" r="41"/>
      ${Array.from({ length: 8 }, (_, i) => `<circle class="bolt" cx="${pt(41, i * 45 + 22.5).split(' ')[0]}" cy="${pt(41, i * 45 + 22.5).split(' ')[1]}" r="1.9"/>`).join('')}
      <circle class="glass" cx="50" cy="50" r="34.5"/>
      <g clip-path="url(#chip-foul-glass)">
        <rect class="fl-growth" x="14" y="85" width="72" height="0" fill="url(#chip-foul-dots)"/>
        <g class="fl-crest">${[22, 31, 41, 52, 60, 70, 79].map((x, i) => `<path class="tone-fill" d="M${x - 3} 0 L${x} ${-4 - (i % 3) * 1.6} L${x + 3} 0 Z"/>`).join('')}</g>
        <path class="limit" d="M14 ${n2(85 - 70 * (25 / 60))} H86"/>
      </g>
      <path class="glint" d="${arc(28, -62, -22)}"/>
    </svg>`,
    init: (el) => ({ growth: el.querySelector('.fl-growth'), crest: el.querySelector('.fl-crest') }),
    draw(p, v) {
      const top = 85 - 70 * clamp(v / 60);
      p.growth.setAttribute('y', n2(top));
      p.growth.setAttribute('height', n2(85 - top + 2));
      p.crest.setAttribute('transform', `translate(0 ${n2(top + 0.4)})`);
      p.crest.style.opacity = v > 1 ? 1 : 0;
    },
    text: (v) => v.toFixed(0),
  },

  pressure: {
    title: 'M · Net shadow',
    svg: `<svg viewBox="0 0 100 100">
      <circle class="disc" cx="50" cy="50" r="44"/>
      <circle class="ring" cx="50" cy="50" r="14"/><circle class="ring" cx="50" cy="50" r="26"/><circle class="ring" cx="50" cy="50" r="38"/>
      <path class="hair" d="M6 50 H94 M50 6 V94"/>
      <path class="fs-sweep tone-fill" d=""/>
      <path class="fs-edge" d=""/>
      ${BLIPS.map(([a, r]) => `<circle class="blip" cx="${pt(r, a).split(' ')[0]}" cy="${pt(r, a).split(' ')[1]}" r="1.9"/>`).join('')}
      <path class="mark" d="${ray(39, 47, (12 / 30) * 360)}"/>
      <path class="dg hook" d="M53.5 31 V55.5 Q53.5 64.5 45.5 64.5 Q38.5 64.5 38.5 57.5 M38.5 57.5 L43 60"/>
      <circle class="dg" cx="53.5" cy="28.5" r="2.4"/>
    </svg>`,
    init: (el) => ({ sweep: el.querySelector('.fs-sweep'), edge: el.querySelector('.fs-edge'), blips: [...el.querySelectorAll('.blip')] }),
    draw(p, v) {
      const a = 360 * clamp(v / 30);
      p.sweep.setAttribute('d', wedge(42, a));
      p.edge.setAttribute('d', a > 0.1 ? ray(0, 44, a) : '');
      const shown = Math.round(clamp(v / 24) * BLIPS.length);
      p.blips.forEach((b, i) => b.classList.toggle('on', i < shown));
    },
    text: (v) => v.toFixed(0),
  },
};

// Mottled ground for the chip body: a dark posterised cloud with fine contour lines and a breath of the
// sector accent, echoing the posterised prints in the basins. Cached per accent colour.
const mottles = new Map();
function mottle(accent) {
  if (mottles.has(accent)) return mottles.get(accent);
  const S = 180;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const img = g.createImageData(S, S);
  const acc = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
  const tones = [[17, 18, 25], [22, 24, 34], [28, 30, 43], [36, 38, 54]];
  tones.push(tones[3].map((v, i) => v + (acc[i] - v) * 0.16));
  const field = (x, y) => Math.sin(x * 0.045 + Math.sin(y * 0.031) * 2.2) + Math.cos(y * 0.052 - x * 0.017) * 0.8
    + Math.sin((x + y) * 0.11 + Math.cos(x * 0.07) * 1.4) * 0.35 + Math.sin(x * 0.23 - y * 0.19) * 0.12;
  const level = new Uint8Array(S * S);
  for (let p = 0; p < S * S; p++) level[p] = Math.max(0, Math.min(4, Math.floor((field(p % S, (p / S) | 0) + 2.1) / 0.84)));
  for (let p = 0; p < S * S; p++) {
    const x = p % S;
    const edge = (x < S - 1 && level[p] !== level[p + 1]) || (p + S < S * S && level[p] !== level[p + S]);
    const t = tones[level[p]];
    const col = edge ? t.map((v, i) => v + (acc[i] - v) * 0.3) : t;
    img.data.set([col[0], col[1], col[2], 255], p * 4);
  }
  g.putImageData(img, 0, 0);
  const url = `url(${cv.toDataURL()})`;
  mottles.set(accent, url);
  return url;
}

const ORDER = ['temperature', 'oxygen', 'food', 'service', 'fouling', 'pressure'];

function barcode(seed) {
  let s = (seed + 1) * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  return Array.from({ length: 34 }, () => `<i style="flex:${(0.6 + rnd() * 2.4).toFixed(2)};opacity:${rnd() > 0.3 ? 1 : 0}"></i>`).join('');
}

export function createChip(host) {
  host.innerHTML = `
    <span class="chip-pins chip-pins-l" aria-hidden="true"></span><span class="chip-pins chip-pins-r" aria-hidden="true"></span>
    <div class="chip-body">
      <header class="chip-head"><i class="chip-pin1" aria-hidden="true"></i><b class="chip-part"></b><span class="chip-leds" aria-hidden="true">${ORDER.map(() => '<i></i>').join('')}</span></header>
      <div class="chip-die">
        ${ORDER.map((key) => `<div class="dial dial-${key}" data-key="${key}" title="${DIALS[key].title}">${DIALS[key].svg}<span class="dial-num"></span></div>`).join('')}
      </div>
      <footer class="chip-code" aria-hidden="true"></footer>
    </div>`;
  const part = host.querySelector('.chip-part');
  const code = host.querySelector('.chip-code');
  const leds = [...host.querySelectorAll('.chip-leds i')];
  const dials = ORDER.map((key) => {
    const el = host.querySelector(`[data-key="${key}"]`);
    return { key, el, num: el.querySelector('.dial-num'), parts: DIALS[key].init(el) };
  });
  let lastZone = -1;
  const wire = document.createElementNS(NS, 'svg');
  wire.setAttribute('class', 'chip-wire');
  wire.setAttribute('aria-hidden', 'true');
  wire.innerHTML = `<path class="w-shade"/><path class="w-tube"/><path class="w-gut"/><path class="w-flow"/>
    <rect class="w-pad" width="12" height="12"/><rect class="w-node" width="8" height="8"/>
    <circle class="w-ring" r="7"/><circle class="w-dot" r="2.6"/>`;
  host.before(wire);
  const [shade, tube, gut, flow] = wire.querySelectorAll('path');
  const pad = wire.querySelector('.w-pad');
  const node = wire.querySelector('.w-node');
  const ring = wire.querySelector('.w-ring');
  const dot = wire.querySelector('.w-dot');

  return {
    // Next turn: the chip reboots in step with the plate sweep: dials flicker, LEDs chase, the cable races.
    settle() {
      for (const el of [host, wire]) {
        el.classList.remove('settling');
        void el.getBoundingClientRect();
        el.classList.add('settling');
      }
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { host.classList.remove('settling'); wire.classList.remove('settling'); }, 1800);
    },
    // project(bx, by) maps an observation-plate point to viewport pixels (it follows the plate's float).
    link(project) {
      const box = { l: host.offsetLeft, t: host.offsetTop, w: host.offsetWidth, h: host.offsetHeight };
      box.r = box.l + box.w;
      box.b = box.t + box.h;
      const west = project(299, 421);
      const east = project(363, 421);
      let a; let c1; let c2; let z;
      if (west[0] >= box.r + 4) {
        // swoosh: drop out of the chip's underside, swing low, and run level into the socket's west pins
        a = [box.l + box.w * 0.68, box.b + 1];
        z = [west[0] - 1, west[1]];
        const span = z[0] - a[0];
        c1 = [a[0], Math.max(a[1], z[1]) + Math.max(46, span * 0.55)];
        c2 = [z[0] - Math.max(40, span * 0.5), z[1]];
      } else if (east[0] <= box.l - 30) {
        // the chip sits right of the socket (narrow screens): a level S into the east pins
        a = [box.l - 1, box.t + box.h * 0.66];
        z = [east[0] + 1, east[1]];
        const k = Math.max(30, (a[0] - z[0]) * 0.55);
        c1 = [a[0] - k, a[1]];
        c2 = [z[0] + k, z[1]];
      } else {
        wire.style.visibility = 'hidden';
        return;
      }
      wire.style.visibility = '';
      const d = `M${n2(a[0])} ${n2(a[1])} C${n2(c1[0])} ${n2(c1[1])} ${n2(c2[0])} ${n2(c2[1])} ${n2(z[0])} ${n2(z[1])}`;
      [shade, tube, gut, flow].forEach((p) => p.setAttribute('d', d));
      pad.setAttribute('x', n2(a[0] - 6));
      pad.setAttribute('y', n2(a[1] - 6));
      const mid = [0, 1].map((i) => (a[i] + 3 * c1[i] + 3 * c2[i] + z[i]) / 8);
      node.setAttribute('transform', `translate(${n2(mid[0])} ${n2(mid[1])}) rotate(45) translate(-4 -4)`);
      ring.setAttribute('cx', n2(z[0]));
      ring.setAttribute('cy', n2(z[1]));
      dot.setAttribute('cx', n2(z[0]));
      dot.setAttribute('cy', n2(z[1]));
    },
    update(zone, metrics, zoneIndex) {
      const theme = themeFor(zoneIndex);
      host.style.setProperty('--chip-accent', theme.accentA);
      host.style.setProperty('--chip-accent-2', theme.accentB);
      host.style.setProperty('--chip-mottle', mottle(theme.accentA));
      wire.style.setProperty('--chip-accent', theme.accentA);
      wire.style.setProperty('--chip-accent-2', theme.accentB);
      if (zoneIndex !== lastZone) {
        part.innerHTML = `${pixelSvg('ENV')}<i></i>${pixelSvg(`Z${String(zoneIndex + 1).padStart(2, '0')}`)}`;
        code.innerHTML = barcode(zoneIndex);
        lastZone = zoneIndex;
      }
      const summary = [];
      dials.forEach((d, index) => {
        const g = GAUGES[d.key];
        const spec = DIALS[d.key];
        const v = g.value(zone, metrics);
        const level = g.state(v, metrics);
        d.el.dataset.level = level;
        leds[index].dataset.level = level;
        spec.draw(d.parts, v, metrics, zone);
        const shown = spec.text(v).replace('°', '');
        if (d.num.dataset.v !== shown) { d.num.innerHTML = pixelSvg(shown); d.num.dataset.v = shown; }
        d.el.title = `${spec.title}: ${spec.text(v)}`;
        summary.push(`${spec.title} ${spec.text(v)} (${level})`);
      });
      host.setAttribute('aria-label', `Sector environment: ${summary.join(', ')}`);
    },
  };
}
