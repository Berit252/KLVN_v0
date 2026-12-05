import { equipmentEfficiency as eta } from './equipment.js';
// Compact "ripple" forecasts for interventions: T / T + 1 / T + 2.
// Each step is a list of effects, shown game-style: "<Stat> ▲" (small) or "<Stat> ▲▲" (large).
import { getMetrics } from './engine.js';

const PRESSURE = { trawler: 4, small: 1, cargo: 0 };
const SHIP = { trawler: 'trawler', small: 'fishing boat', cargo: 'service ship' };
const code = (i) => `Z${String(i + 1).padStart(2, '0')}`;
const sign = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(d)}`;


// Change of one variable. `big` = |delta| at or above which it counts as a large change (two arrows).
// `goodWhen` = +1 if rising is good for the player, -1 if falling is good, 0 if neither.
function fx(stat, delta, { big, goodWhen = 0, digits = 1, unit = '' }) {
  if (!delta || Math.abs(delta) < 10 ** -digits / 2) return { note: `${stat} unchanged` };
  const dir = delta > 0 ? 1 : -1;
  return {
    stat, dir, big: Math.abs(delta) >= big,
    tone: goodWhen === 0 ? 'neutral' : dir === goodWhen ? 'good' : 'bad',
    value: `${sign(delta, digits)}${unit}`,
  };
}
const note = (text, warn = false) => ({ note: text, warn });
const ap = (cost) => (cost ? fx('AP', -cost, { big: 40, digits: 0 }) : note('Free'));

function projectTemp(zone, computePower, baseTemperature, steps) {
  let t = zone.temperature;
  const target = baseTemperature + 0.04 * (computePower - 60) + 0.03 * Math.max(0, zone.foulingLoad - 25);
  for (let i = 0; i < steps; i++) t += 0.25 * (target - t);
  return t;
}

export function describeAction(type, before, after, zoneIndex, options = {}) {
  const b = before.zones[zoneIndex];
  const a = after.zones[zoneIndex];
  const z = code(zoneIndex);
  const cost = before.ap - after.ap;

  if (type === 'compute') {
    const base = getMetrics(after).baseTemperature;
    const svc = (a.effectiveCompute - b.effectiveCompute) / 10;
    const t1 = projectTemp(b, a.computePower, base, 1) - projectTemp(b, b.computePower, base, 1);
    const t2 = projectTemp(b, a.computePower, base, 2) - projectTemp(b, b.computePower, base, 2);
    const hot = projectTemp(b, a.computePower, base, 2) >= 22.5 && (b.foulingLoad > 25 || b.jellyAdults >= 25);
    const noise = 0.01 * (a.computePower - b.computePower);
    return {
      zone: z, kind: 'compute', title: `Offering ${b.computePower} → ${a.computePower}`,
      now: [fx('H Offering', svc, { big: 2, goodWhen: 1 }), ap(cost)],
      t1: [fx('Water temp', t1, { big: 0.3, goodWhen: -1, digits: 2, unit: '°' })],
      t2: [fx('Water temp', t2, { big: 0.3, goodWhen: -1, digits: 2, unit: '°' }),
        hot ? note('Overheat risk!', true) : fx('Noise', noise, { big: 0.3, goodWhen: -1, digits: 2 })],
    };
  }

  if (type === 'clean' || type === 'replace') {
    const job = after.pendingMaintenance.at(-1);
    const [rb, rs, rm, rp] = ['biofilm', 'sponges', 'mussels', 'jellyPolyps'].map((key, i) => Math.min(b[key], job.removal[i]));
    const dF = -(0.35 * rb + 0.3 * rs + 0.25 * rm + 0.1 * rp);
    const svc = b.computePower * (eta(b.foulingLoad + dF) - eta(b.foulingLoad)) / 10;
    const space = 0.4 * rb + 0.5 * rs + 0.7 * rm + 0.25 * rp;
    return {
      zone: z, kind: type, title: type === 'clean' ? 'Clean casing' : 'Replace shell',
      now: [note('Crew dispatched'), ap(cost)],
      t1: [fx('Fouling', dF, { big: 8, goodWhen: -1 }),
        svc > 0.05 ? fx('H Offering', svc, { big: 2, goodWhen: 1 }) : fx('Biofilm', -rb, { big: 5 })],
      t2: [fx('Free space', space, { big: 6, goodWhen: 1 }),
        rb > 0 ? { stat: 'Reef-fish food', dir: -1, big: false, tone: 'bad' } : { stat: 'Regrowth', dir: 1, big: false, tone: 'bad' }],
    };
  }

  if(type==='lure') return {zone:z,kind:type,title:options.miss?'No response':'Lure fish',now:[ap(cost)],t1:[note(options.miss?'—':'Fish arrive')],t2:[]};
  if(type==='redirect') return {zone:z,kind:type,title:options.miss?'Spoof detected':'Vessel fooled',now:[ap(cost)],t1:[note(options.miss?'—':'Vessel leaves')],t2:[note(options.miss?'—':'Vessel returns')]};

  const probability = after.suggestion?.probability ?? 0;
  const outcome = after.suggestion?.outcome;
  return {
    zone: 'ALL', kind: 'suggest', title: 'Global restriction',
    now: [note(outcome === false ? 'H declined' : outcome ? 'H accepted' : 'Advisory sent', outcome === false), ap(cost)],
    t1: outcome === false
      ? [note('No change')]
      : [{ ...fx('Fishing pressure', -before.zones.reduce((sum, zone) => sum + zone.fishingPressure, 0), { big: 3, goodWhen: -1, digits: 0 }), ...(outcome ? {} : { chance: `${probability}%` }) }],
    t2: [note('All sectors protected')],
  };
}
