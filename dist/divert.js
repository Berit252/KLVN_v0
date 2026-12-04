// "Spoof" mini-game for Divert vessel. The AI fakes the vessel's navigation signal to bend its route
// from waypoint A (its own course) to waypoint B (open water). No reflexes needed: the player tunes
// frequency + phase until the spoof wave matches the vessel's signal, then transmits. A crew can still
// notice the spoof — a small chance that shrinks as the lock improves.
const TAU = Math.PI * 2;
const W = 480;
const H = 260;
const CHART_H = 160;
const INK = '#14151c';
const MIN_LOCK = 0.55;
// screen-print inks, as in the rest of the console
const PAPER = '#f4f2ee';
const COBALT = '#2f43ff';
const MAGENTA = '#e0359a';
const PINK = '#f6c2dc';
const SKY = '#a9c6f7';

// The static print: warm paper, two flat colour plates (sky, pink) and a cobalt halftone screen for the
// sea that darkens toward the bottom, pink speckle, and the signal strip on the same paper. Rendered once.
function seed(n) { let a = n; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function blob(ctx, cx, cy, r, rnd) {
  ctx.beginPath();
  const n = 9;
  const pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; const k = r * (0.7 + rnd() * 0.5); return [cx + Math.cos(a) * k * 1.5, cy + Math.sin(a) * k]; });
  pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % n]; const mx = (x + nx) / 2; const my = (y + ny) / 2; if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(x, y, mx, my); });
  const [x0, y0] = pts[0]; const [x1, y1] = pts[1];
  ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  ctx.fill();
}
function printBackground(dpr) {
  const c = document.createElement('canvas');
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = seed(4211);
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath(); g.rect(0, 0, W, CHART_H); g.clip();
  g.globalCompositeOperation = 'multiply';
  // flat plates, slightly off register
  g.fillStyle = SKY; blob(g, 150, 110, 70, rnd); blob(g, 380, 60, 55, rnd);
  g.fillStyle = PINK; blob(g, 300, 128, 46, rnd); blob(g, 60, 30, 34, rnd);
  // cobalt halftone: dot size grows with depth and with a soft swell
  const step = 6; const ang = 0.26; const ca = Math.cos(ang); const sa = Math.sin(ang);
  g.fillStyle = COBALT;
  for (let gy = -40; gy < CHART_H + 40; gy += step) {
    for (let gx = -40; gx < W + 40; gx += step) {
      const x = gx * ca - gy * sa; const y = gx * sa + gy * ca;
      if (x < -4 || x > W + 4 || y < -4 || y > CHART_H + 4) continue;
      const depth = y / CHART_H;
      const swell = 0.5 + 0.5 * Math.sin(x / 70 + Math.cos(y / 40) * 1.4);
      const cov = Math.max(0, depth * 0.55 + swell * 0.22 - 0.12);
      if (cov < 0.03) continue;
      g.beginPath(); g.arc(x, y, Math.sqrt(cov) * step * 0.5, 0, TAU); g.fill();
    }
  }
  g.restore();
  // speckle: pink and cobalt pixels, a little grain over everything
  for (let i = 0; i < 1400; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? 'rgba(255,92,184,.55)' : v < 0.7 ? 'rgba(47,67,255,.45)' : 'rgba(20,21,28,.12)';
    g.fillRect((rnd() * W) | 0, (rnd() * H) | 0, 1.4, 1.4);
  }
  // signal strip: a printed scope — ruled lines, a cobalt band, an ink frame line on top
  g.fillStyle = 'rgba(47,67,255,.08)';
  g.fillRect(0, CHART_H, W, H - CHART_H);
  g.fillStyle = 'rgba(20,21,28,.16)';
  for (let x = 0; x < W; x += 24) g.fillRect(x, CHART_H + 22, 1, H - CHART_H - 30);
  for (let y = CHART_H + 30; y < H - 6; y += 16) g.fillRect(0, y, W, 0.6);
  g.fillStyle = INK;
  g.fillRect(0, CHART_H, W, 1.5);
  return c;
}

// drift = how much the vessel's own signal wanders (harder to hold a lock); base = its signal frequency.
const VESSELS = {
  trawler: { drift: 0.12, base: 3.1, speed: 9 },
  cargo: { drift: 0.06, base: 2.4, speed: 7 },
  small: { drift: 0.22, base: 4.6, speed: 12 },
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const successChance = (lock) => clamp(0.62 + 0.35 * lock, 0, 0.97);

function poly(ctx, pts, fill, stroke = INK, width = 1.3) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

// Top-down vessel glyphs, bow pointing along +x.
function drawVessel(ctx, type, theme) {
  const hull = PAPER;
  ctx.save();
  ctx.translate(2.5, 2);
  ctx.globalAlpha = 0.8;
  const shadow = type === 'cargo' ? [[-22, -6], [16, -6], [24, 0], [16, 6], [-22, 6]] : type === 'trawler' ? [[-16, -6], [10, -6], [18, 0], [10, 6], [-16, 6]] : [[-10, -4], [6, -4], [12, 0], [6, 4], [-10, 4]];
  poly(ctx, shadow, MAGENTA, null);
  ctx.restore();
  theme = { ...theme, accentA: COBALT, accentB: '#ffe14d', grade: [SKY, SKY] };
  if (type === 'cargo') {
    poly(ctx, [[-22, -6], [16, -6], [24, 0], [16, 6], [-22, 6]], hull);
    [theme.accentA, theme.accentB, theme.grade[1], theme.accentA].forEach((c, i) => poly(ctx, [[-14 + i * 7, -4], [-8.5 + i * 7, -4], [-8.5 + i * 7, 4], [-14 + i * 7, 4]], c, INK, .7));
    ctx.fillStyle = INK; ctx.fillRect(-21, -4, 4, 8);
  } else if (type === 'trawler') {
    poly(ctx, [[-16, -6], [10, -6], [18, 0], [10, 6], [-16, 6]], hull);
    poly(ctx, [[-4, -4], [6, -4], [6, 4], [-4, 4]], theme.accentB, INK, .8);
    ctx.strokeStyle = 'rgba(20,21,28,.55)'; ctx.setLineDash([2, 2]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-34, -9); ctx.moveTo(-16, 4); ctx.lineTo(-34, 9); ctx.lineTo(-34, -9); ctx.stroke();
    ctx.setLineDash([]);
  } else {
    poly(ctx, [[-10, -4], [6, -4], [12, 0], [6, 4], [-10, 4]], hull);
    poly(ctx, [[-4, -2.5], [2, -2.5], [2, 2.5], [-4, 2.5]], theme.accentA, INK, .7);
  }
}

function label(ctx, text, x, y, fill, color = PAPER) {
  ctx.font = '600 10px "Futura Local Light", Jost, sans-serif';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = fill;
  ctx.fillRect(x - w / 2, y - 9, w, 15);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2, y - 9, w, 15);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 2); ctx.textAlign = 'left';
}

export function playDivert(host, { ship, theme, from, to, reduceMotion, onDone, mode = 'spoof' }) {
  const isLure = mode === 'lure';
  const spec = VESSELS[ship];
  host.innerHTML = `
    <canvas class="divert-scope" aria-hidden="true"></canvas>
    <div class="spoof-controls">
      <label class="spoof-dial"><span>Frequency</span><input type="range" id="spoof-freq" min="1.5" max="6.5" step="0.01" value="${(spec.base > 4 ? 2.2 : 5.6).toFixed(2)}"></label>
      <label class="spoof-dial"><span>Phase</span><input type="range" id="spoof-phase" min="0" max="${TAU.toFixed(3)}" step="0.01" value="3.6"></label>
      <div class="spoof-status" aria-live="polite"><span>Lock <b id="spoof-lock">0%</b></span><span>Success <b id="spoof-odds">–</b></span></div>
      <button type="button" class="primary" id="spoof-send" disabled>Transmit</button>
    </div>`;
  const canvas = host.querySelector('canvas');
  const freq = host.querySelector('#spoof-freq');
  const phaseInput = host.querySelector('#spoof-phase');
  const lockOut = host.querySelector('#spoof-lock');
  const oddsOut = host.querySelector('#spoof-odds');
  const send = host.querySelector('#spoof-send');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  const paper = printBackground(dpr);

  const A = [420, 42];
  const B = [420, 122];
  const start = [46, 92];
  const targetPhase = 0.8 + Math.random() * 4.6;
  let clock = 0;
  let last = performance.now();
  let frame = 0;
  let completionTimer = null;
  let stopped = false;
  let lock = 0;
  let stage = 'tune'; // tune → transmit → (success | caught)
  let stageAt = 0;
  let success = false;
  let progress = 0; // 0..1 along the original route; the vessel never reaches A while you tune
  let pos = [...start];
  let heading = Math.atan2(A[1] - start[1], A[0] - start[0]);
  let finished = false;

  const shipFreq = () => spec.base + Math.sin(clock * 0.35) * spec.drift + Math.sin(clock * 0.13 + 1) * spec.drift * 0.6;

  function measure() {
    const df = (Number(freq.value) - shipFreq()) / 0.45;
    const dp = Number(phaseInput.value) - targetPhase;
    lock = Math.exp(-df * df) * ((1 + Math.cos(dp)) / 2) ** 1.1;
    lockOut.textContent = `${Math.round(lock * 100)}%`;
    const ok = lock >= MIN_LOCK;
    oddsOut.textContent = ok ? `${Math.round(successChance(lock) * 100)}%` : 'need 55% lock';
    send.disabled = !ok || stage !== 'tune';
    host.dataset.locked = ok ? 'yes' : 'no';
  }

  function wave(f, p, tint, width, y0, amp) {
    ctx.strokeStyle = tint;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 3) ctx.lineTo(x, y0 + Math.sin(x / W * f * TAU + p - clock * 1.4) * amp);
    ctx.stroke();
  }

  function route(from, toPt, tint, dash, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = tint; ctx.lineWidth = 1.6; ctx.setLineDash(dash);
    ctx.lineDashOffset = -clock * 12;
    ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...toPt); ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.drawImage(paper, 0, 0, W, H);
    // waypoints
    const routeA = stage === 'tune' || (stage === 'caught' && clock - stageAt > 1.2);
    route(pos, A, INK, [5, 5], routeA ? 1 : 0.25);
    if (stage !== 'tune') {
      const k = clamp((clock - stageAt) / 1.1);
      route(pos, [pos[0] + (B[0] - pos[0]) * k, pos[1] + (B[1] - pos[1]) * k], MAGENTA, [7, 4], stage === 'caught' && clock - stageAt > 1.2 ? 0.25 : 1);
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.arc(...A, 7, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(...A, 2.4, 0, TAU); ctx.fill();
    label(ctx, `${from}`, A[0] - 10, A[1] - 16, INK);
    ctx.strokeStyle = MAGENTA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(...B, 7, 0, TAU); ctx.moveTo(B[0] - 11, B[1]); ctx.lineTo(B[0] + 11, B[1]); ctx.moveTo(B[0], B[1] - 11); ctx.lineTo(B[0], B[1] + 11); ctx.stroke();
    label(ctx, `↗ ${to}`, B[0] - 6, B[1] + 24, MAGENTA);
    // vessel + wake
    ctx.save();
    ctx.translate(...pos);
    ctx.rotate(heading + Math.sin(clock * 2) * 0.04);
    ctx.strokeStyle = 'rgba(20,21,28,.4)'; ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(-14 - k * 8, -3 - k * 2); ctx.lineTo(-20 - k * 8, 0); ctx.lineTo(-14 - k * 8, 3 + k * 2); ctx.stroke(); }
    if (isLure) {
      for (const [x,y,size,tint] of [[0,0,1,COBALT],[-20,-13,.7,MAGENTA],[-28,13,.6,COBALT]]) {
        ctx.save();ctx.translate(x,y);ctx.scale(size,size);
        ctx.translate(0,Math.sin(clock*3+x)*1.5);
        ctx.fillStyle=tint;ctx.strokeStyle=INK;ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(13,0);ctx.quadraticCurveTo(0,-11,-12,0);ctx.quadraticCurveTo(0,11,13,0);ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(-20,-7);ctx.lineTo(-20,7);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle=PAPER;ctx.beginPath();ctx.arc(7,-1,1.4,0,TAU);ctx.fill();ctx.restore();
      }
    } else drawVessel(ctx, ship, theme);
    ctx.restore();
    if (stage === 'caught' && clock - stageAt > 0.9) label(ctx, isLure ? 'NO RESPONSE' : 'CREW SWITCHED TO MANUAL HELM', W / 2, 20, INK);
    if (stage === 'success' && clock - stageAt > 0.9) label(ctx, `↗ ${to}`, W / 2, 20, MAGENTA);
    // signal panel (printed in the background); live parts only
    const mid = CHART_H + (H - CHART_H) / 2 + 6;
    const noise = stage === 'caught' && clock - stageAt > 0.6 && clock - stageAt < 1.4 ? 1 : (1 - lock) * 0.35;
    for (let k = 0; k < noise * 160; k++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,92,184,.6)' : 'rgba(47,67,255,.45)';
      ctx.fillRect((Math.random() * W) | 0, (CHART_H + 4 + Math.random() * (H - CHART_H - 8)) | 0, 2, 2);
    }
    // the vessel's signal in ink; KLVN's spoof printed in magenta with a cobalt plate a hair off register
    wave(shipFreq(), targetPhase, INK, 2, mid, 26);
    const sf = Number(freq.value); const sp = Number(phaseInput.value);
    ctx.save(); ctx.translate(2, 1.5); ctx.globalAlpha = 0.55; wave(sf, sp, COBALT, 2.2, mid, 26); ctx.restore();
    wave(sf, sp, MAGENTA, lock > 0.85 ? 3.4 : 2.2, mid, 26);
    ctx.font = '600 10px "Futura Local Light", Jost, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(isLure ? 'SCHOOL RESPONSE' : `${from} NAV SIGNAL`, 10, CHART_H + 15);
    ctx.fillStyle = MAGENTA;
    ctx.textAlign = 'right';
    ctx.fillText(isLure ? 'KLVN BEACON' : 'KLVN SPOOF', W - 10, CHART_H + 15);
    ctx.textAlign = 'left';
    // lock meter along the panel edge
    // lock meter: printed pixel blocks
    const cells = 40; const cw = W / cells;
    for (let i = 0; i < cells; i++) {
      const on = i / cells < lock;
      ctx.fillStyle = on ? (lock >= MIN_LOCK ? (i % 5 === 4 ? MAGENTA : COBALT) : '#8d92a8') : 'rgba(20,21,28,.1)';
      ctx.fillRect(i * cw + 0.5, H - 5, cw - 1.5, 5);
    }
    ctx.fillStyle = INK; ctx.fillRect(W * MIN_LOCK - 1, H - 10, 2, 10);
  }

  function tick(now) {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.25, (now - last) / 1000) * (reduceMotion ? 0.6 : 1);
    last = now;
    clock += dt;
    if (stage === 'tune') {
      measure();
      progress = Math.min(0.42, progress + dt * spec.speed / 600);
      pos = [start[0] + (A[0] - start[0]) * progress, start[1] + (A[1] - start[1]) * progress];
    } else {
      const t = clock - stageAt;
      const goingB = stage === 'success' || t < 1.2;
      const aim = goingB ? B : A;
      const want = Math.atan2(aim[1] - pos[1], aim[0] - pos[0]);
      heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 3);
      const v = spec.speed * (stage === 'success' ? 5 : 3.5) * dt;
      pos = [pos[0] + Math.cos(heading) * v, pos[1] + Math.sin(heading) * v];
      if (t > 2.6 && !finished) {
        finished = true;
        completionTimer = setTimeout(() => { if (!stopped) onDone(success); }, 200);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // Recompute on every dial move so feedback never waits on the frame rate (slow devices).
  freq.addEventListener('input', measure);
  phaseInput.addEventListener('input', measure);
  send.addEventListener('click', () => {
    measure();
    if (stage !== 'tune' || lock < MIN_LOCK) return;
    success = Math.random() < successChance(lock);
    stage = success ? 'success' : 'caught';
    stageAt = clock;
    freq.disabled = true;
    phaseInput.disabled = true;
    send.disabled = true;
    send.textContent = 'Transmitting…';
  });

  measure();
  frame = requestAnimationFrame(tick);
  freq.focus();
  return { stop: () => { stopped = true; cancelAnimationFrame(frame); clearTimeout(completionTimer); } };
}
