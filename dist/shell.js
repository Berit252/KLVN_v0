import { materialDiagram } from './shell-art.js';
import { equipmentEfficiency as efficiency } from './equipment.js';
import { SHELL_MATERIALS, SELECTABLE_SHELLS } from './engine.js';

const species = ['biofilm', 'sponges', 'mussels', 'jellyPolyps'];
const labels = ['Biofilm', 'Sponges', 'Mussels', 'Polyps'];
const notes = {
  standard: 'Faster regrowth',
  ceramic: 'Slower fouling',
  textured: 'Targets sponges & polyps',
};
const n = (value) => Number(value.toFixed(1));
const fouling = (amounts) => amounts.reduce((total, value, i) => total + value * [0.35, 0.30, 0.25, 0.10][i], 0);
const occupied = (amounts) => amounts.reduce((total, value, i) => total + value * [0.4, 0.5, 0.7, 0.25][i], 0);


// Include earlier queued maintenance so repeated exchanges do not overpromise removal.
export function shellPreview(zone, pending, material) {
  const before = species.map((key) => zone[key]);
  for (const job of pending.filter((job) => job.zoneIndex === zone.index)) {
    before.forEach((value, i) => { before[i] = Math.max(0, value - job.removal[i]); });
  }
  const removed = before.map((value, i) => Math.min(value, SHELL_MATERIALS[material].removal[i]));
  const after = before.map((value, i) => value - removed[i]);
  const f0 = fouling(before), f1 = fouling(after);
  return { before, after, removed, f0, f1,
    space0: Math.max(0, zone.substrate - occupied(before)),
    space1: Math.max(0, zone.substrate - occupied(after)),
    eta0: efficiency(f0) * 100, eta1: efficiency(f1) * 100 };
}

export function shellChoices(zone, pending) {
  const selected = SELECTABLE_SHELLS.includes(zone.shellMaterial) ? zone.shellMaterial : SELECTABLE_SHELLS[0];
  return `<div class="shell-choices" role="group" aria-label="Shell material">
    ${SELECTABLE_SHELLS.map((key) => {
      const material = SHELL_MATERIALS[key];
      const p = shellPreview(zone, pending, key);
      return `<button type="button" class="shell-choice" data-material="${key}" aria-pressed="${key === selected}">
        <span class="shell-choice-top"><span>${key === zone.shellMaterial ? (pending.some(j => j.zoneIndex === zone.index && 'substrateDelta' in j) ? 'Queued' : 'Installed') : ''}</span><span class="shell-check" aria-hidden="true">✓</span></span>
        ${materialDiagram(key)}<strong>${material.name}</strong><span class="shell-note">${notes[key]}</span>

      </button>`;
    }).join('')}</div>`;
}

export function shellDetails(zone, pending, material) {
  const p = shellPreview(zone, pending, material);
  return `<div class="shell-metrics shell-compact">
    <span>Fouling<strong>${n(p.f0)} → ${n(p.f1)}</strong></span>
    <span>Efficiency<strong>${n(p.eta0)}% → ${n(p.eta1)}%</strong></span>
  </div>`;
}
