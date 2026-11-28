// AP tank liquid: an oil-slick film. Domain-warped noise mapped onto a thin-film rainbow (lavender, ice
// blue, mint, butter, pink), pooled with dark graphite marbling that prints as a halftone screen, and a
// few black four-point stars drifting in it. Small canvas, ~12 fps, paused when the page is hidden.

const TAU = Math.PI * 2;
function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, s) {
  const xi = Math.floor(x); const yi = Math.floor(y); const xf = x - xi; const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf); const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s); const b = hash(xi + 1, yi, s); const c = hash(xi, yi + 1, s); const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s) {
  let v = 0; let a = 0.5; let f = 1;
  for (let i = 0; i < 4; i++) { v += a * noise(x * f, y * f, s + i * 17); f *= 2.02; a *= 0.5; }
  return v / 0.9375;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// a vivid ramp in the plate's language: cobalt blues, sky, paper, candy pink, rose
const RAMP = ['#3550d2', '#6d92ee', '#a8c4f7', '#e9eefb', '#f3b6d4'].map(hexRgb);
const CYCLE = [0, 1, 2, 3, 4, 3, 2, 1];
const DEEP = hexRgb('#25307e');
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// thin-film interference, pastel: a cosine palette pushed toward pearl white
function film(v) {
  const r = 0.5 + 0.5 * Math.cos(TAU * (v * 1.6 + 0.0));
  const g = 0.5 + 0.5 * Math.cos(TAU * (v * 1.6 + 0.3));
  const b = 0.5 + 0.5 * Math.cos(TAU * (v * 1.6 + 0.62));
  // lean the whole film toward lavender/ice so it sits with the cobalt UI
  const c = [0.42 + r * 0.5, 0.46 + g * 0.46, 0.6 + b * 0.4];
  // muted to the console's pearl greys: half the saturation, then a third of the way to pale lavender-grey
  const L = (c[0] + c[1] + c[2]) / 3;
  const pearl = [0.86, 0.87, 0.92];
  return c.map((v, i) => Math.min(1, (L + (v - L) * 0.62) * 0.78 + pearl[i] * 0.22 + 0.06));
}

function star(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU; const b = a + TAU / 8; const c = a + TAU / 4;
    if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.quadraticCurveTo(Math.cos(b) * r * 0.16, Math.sin(b) * r * 0.16, Math.cos(c) * r, Math.sin(c) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#1a1d3a';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(170, 176, 196, .7)';
  ctx.stroke();
  ctx.restore();
}

let mask = null;
function screen(ctx, W, H, t) {
  if (!mask || mask.width !== 3) {
    mask = document.createElement('canvas');
    mask.width = 3; mask.height = 3;
    const m = mask.getContext('2d');
    ['rgba(255,80,120,.10)', 'rgba(80,255,170,.08)', 'rgba(90,130,255,.12)'].forEach((c, i) => { m.fillStyle = c; m.fillRect(i, 0, 1, 2); });
    m.fillStyle = 'rgba(20,22,40,.14)';
    m.fillRect(0, 2, 3, 1);
  }
  ctx.save();
  ctx.fillStyle = ctx.createPattern(mask, 'repeat');
  ctx.fillRect(0, 0, W, H);
  // refresh band rolling down the panel
  const y = ((t * 0.35) % 1.3 - 0.15) * H;
  const band = ctx.createLinearGradient(0, y - 18, 0, y + 18);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.5, 'rgba(255,255,255,.16)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, y - 18, W, 36);
  // panel falloff: brighter centre, slightly dimmer edges
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(255,255,255,.04)');
  v.addColorStop(1, 'rgba(30,34,60,.08)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function createApFilm(canvas) {
  const ctx = canvas.getContext('2d');
  const N = 46;
  const low = document.createElement('canvas');
  low.width = N; low.height = N;
  const lctx = low.getContext('2d');
  const img = lctx.createImageData(N, N);
  const dark = new Float32Array(N * N);
  const stars = [
    { x: 0.72, y: 0.62, r: 0.2, s: 0.05, p: 0 },
    { x: 0.26, y: 0.78, r: 0.11, s: -0.08, p: 2 },
    { x: 0.5, y: 0.36, r: 0.07, s: 0.12, p: 4 },
  ];
  let raf = 0;
  let last = 0;
  let alive = true;

  function draw(now) {
    if (!alive) return;
    raf = requestAnimationFrame(draw);
    if (document.hidden || document.body.classList.contains('scene-paused') || now - last < 80) return;
    last = now;
    const t = now / 1000;
    // the film is as tall as the whole tank and anchored to its floor, so it does not squash as the level drops
    const tank = canvas.closest(".ap-tank");
    const W = tank.clientWidth; const H = tank.clientHeight;
    if (canvas.style.height !== H + "px") canvas.style.height = H + "px";
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    // 1 · the film as a posterised pixel map, like the basins on the observation plate: flat bands of a
    //     vivid ramp (cycling, so the marbling reads as contour bands), dithered where bands meet
    const d = img.data;
    const band = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const px = x / N * 1.25; const py = y / N * 1.25;
        const qx = fbm(px + t * 0.03, py, 1); const qy = fbm(px, py - t * 0.025, 2);
        const rx = fbm(px + 1.8 * qx + 1.7, py + 1.8 * qy + 9.2 + t * 0.02, 3);
        const ry = fbm(px + 1.8 * qx + 8.3 - t * 0.02, py + 1.8 * qy + 2.8, 4);
        const v = fbm(px + 2.2 * rx, py + 2.2 * ry, 5);
        const k = smooth(0.6, 0.72, ry * 0.8 + (1 - qx) * 0.5 - 0.1);
        dark[y * N + x] = k;
        const bayer = BAYER[(x & 3) + ((y & 3) << 2)] - 0.5;
        const level = ((v - 0.5) * 5 + (qx - 0.5) * 1.6 + t * 0.012) * 2.6 + 6 + bayer * 0.3;
        let idx = ((Math.floor(level) % CYCLE.length) + CYCLE.length) % CYCLE.length;
        if (k > 0.5) idx = -1;
        band[y * N + x] = idx + 1;
        const c = idx < 0 ? DEEP : RAMP[CYCLE[idx]];
        const i = (y * N + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    // contour lines: a pale pixel where the band changes, as on the plate's posterised basins
    for (let y = 0; y < N - 1; y++) {
      for (let x = 0; x < N - 1; x++) {
        const p = y * N + x;
        if (band[p] !== band[p + 1] || band[p] !== band[p + N]) {
          const i = p * 4;
          d[i] = (d[i] + 255 * 2) / 3; d[i + 1] = (d[i + 1] + 250 * 2) / 3; d[i + 2] = (d[i + 2] + 255 * 2) / 3;
        }
      }
    }
    lctx.putImageData(img, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, W, H);
    // 2 · square halftone in the deep pools: pale pixel dots on navy
    const cw = W / N; const ch = H / N;
    ctx.fillStyle = 'rgba(203, 220, 255, .55)';
    for (let y = 0; y < N; y += 2) {
      for (let x = (y / 2) % 2; x < N; x += 2) {
        const k = dark[y * N + x];
        if (k < 0.5) continue;
        const sz = Math.max(1, cw * (0.35 + (1 - k) * 0.5));
        ctx.fillRect(x * cw + (cw - sz) / 2, y * ch + (ch - sz) / 2, sz, sz);
      }
    }
    // 4 · black four-point stars drifting (drawn before the screen pass so they sit under the glass)
    const S = Math.min(W, H);
    for (const s of stars) {
      const x = (s.x + Math.sin(t * 0.25 + s.p) * 0.04) * W;
      const y = (s.y + Math.cos(t * 0.2 + s.p) * 0.03) * H;
      star(ctx, x, y, s.r * S, t * s.s + s.p);
    }
    // 5 · display glass: RGB sub-pixel columns, scanlines, a rolling refresh band and a soft edge falloff
    screen(ctx, W, H, t);
  }
  raf = requestAnimationFrame(draw);
  return { destroy() { alive = false; cancelAnimationFrame(raf); } };
}
