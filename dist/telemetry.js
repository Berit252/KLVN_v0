// Telemetry capsules: contour-mapped fills on grid paper. One tileable texture per state.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function texture(base, deep, contour, seed) {
  const w = 360;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const px = img.data;
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [a, b, c] = [hex(base), hex(deep), hex(contour)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w * TAU;
      const v = y / h * TAU;
      const f = Math.sin(u * 3 + Math.sin(v + seed) * 1.6) * .5 + Math.cos(u * 5 - v * 1 + seed) * .3
        + Math.sin(u * 9 + v * 2 + seed * 2) * .14 + Math.cos(v * 1 + u * 2) * .25;
      const t = clamp(f * .5 + .5);
      const band = Math.abs(((f * 3.4) % 1 + 1) % 1 - .5);
      const line = band > .43 ? 1 : 0;
      const pore = ((x * 7 + y * 13) % 97 === 0) ? 1 : 0;
      const i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) {
        const fill = a[k] + (b[k] - a[k]) * t;
        px[i + k] = line ? c[k] : pore ? 255 : fill;
      }
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

export const GAUGES = {
  temperature: { min: 10, max: 30, value: (z) => z.temperature, ticks: () => [14, 22.5, 24], state: (v) => (v >= 22.5 ? 'bad' : v < 14 || v > 24 ? 'warn' : 'ok') },
  oxygen: { min: 0, max: 100, value: (z) => z.oxygen, ticks: () => [40, 55], state: (v) => (v < 40 ? 'bad' : v < 55 ? 'warn' : 'ok') },
  fouling: { min: 0, max: 60, value: (z) => z.foulingLoad, ticks: () => [25], state: (v) => (v > 25 ? 'bad' : v > 20 ? 'warn' : 'ok') },
  pressure: { min: 0, max: 30, value: (z) => z.fishingPressure, ticks: () => [12], state: (v) => (v > 16 ? 'warn' : 'ok') },
  service: { min: 0, max: 100, value: (z, m) => m.serviceIndex, ticks: (m) => [m.serviceDemand], state: (v, m) => (v < m.serviceDemand ? 'bad' : 'ok') },
  food: { min: 0, max: (m) => m.foodDemand * 2, value: (z, m) => m.foodSupply, ticks: (m) => [m.foodDemand * 0.8, m.foodDemand], state: (v, m) => (m.foodWaived ? 'ok' : v < m.foodDemand * 0.8 ? 'bad' : v < m.foodDemand ? 'warn' : 'ok') },
};

export function createTelemetry(root) {
  const normal = texture('#9cc6f4', '#2a5fcf', '#f3ea47', 1.3);
  const alarm = texture('#f6b9e2', '#b1287c', '#fff26a', 2.1);
  root.style.setProperty('--tex-ok', normal);
  root.style.setProperty('--tex-bad', alarm);
  const cells = [];
  for (const [key, gauge] of Object.entries(GAUGES)) {
    const value = root.querySelector(`#${key}`);
    const metric = value?.closest('.metric');
    if (!metric) continue;
    const pill = document.createElement('figure');
    pill.className = 'gauge';
    pill.setAttribute('aria-hidden', 'true');
    pill.innerHTML = '<i class="gauge-fill"></i><span class="gauge-ticks"></span>';
    pill.style.setProperty('--drift', `${-Math.random() * 30}s`);
    metric.append(pill);
    cells.push({ key, gauge, metric, pill, ticks: pill.querySelector('.gauge-ticks') });
  }
  return {
    update(zone, metrics) {
      for (const { gauge, metric, pill, ticks } of cells) {
        const max = typeof gauge.max === 'function' ? gauge.max(metrics) : gauge.max;
        const v = gauge.value(zone, metrics);
        const ratio = clamp((v - gauge.min) / (max - gauge.min));
        pill.style.setProperty('--fill', `${(ratio * 100).toFixed(2)}%`);
        metric.dataset.level = gauge.state(v, metrics);
        const marks = gauge.ticks(metrics).map((t) => `<b style="--at:${(clamp((t - gauge.min) / (max - gauge.min)) * 100).toFixed(2)}%"></b>`).join('');
        if (ticks.dataset.marks !== marks) {
          ticks.innerHTML = marks;
          ticks.dataset.marks = marks;
        }
      }
    },
  };
}
