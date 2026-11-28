// Fixed background: ASCII density fields and a bilateral "specimen" line drawing.
const RAMP = ' .:~^!?7J5YPGB&#@';
const SPARSE = 'JPY5?G7^!:';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createAtmosphere(canvas) {
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let fields = [];
  let specimen = null;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let timer = 0;

  function noise(x, y, seed) {
    return Math.sin(x * 0.13 + seed) * Math.cos(y * 0.11 - seed * 0.7) + Math.sin((x + y) * 0.07 + seed * 2) * 0.6;
  }

  function buildFields() {
    const random = rng(4096);
    const cell = 13;
    fields = [];
    // left spine of single characters
    const left = { x: 14, y: 70, cols: 1, rows: Math.floor((h - 90) / 17), step: 17, chars: [], color: '#1d8f93', alpha: 0.7 };
    for (let i = 0; i < left.rows; i++) left.chars.push(random() < 0.7 ? SPARSE[Math.floor(random() * SPARSE.length)] : ' ');
    fields.push(left);
    // right edge dense block
    const cols = Math.max(2, Math.floor(Math.min(110, w * 0.06) / 10));
    const right = { x: w - cols * 10 - 6, y: 40, cols, rows: Math.floor((h - 40) / 15), step: 15, colStep: 10, chars: [], color: '#1d9a96', alpha: 0.55 };
    for (let r = 0; r < right.rows; r++) for (let c = 0; c < cols; c++) {
      const d = 0.55 + 0.45 * Math.sin(r * 0.21 + c);
      right.chars.push(d > 0.25 ? (random() < 0.7 ? '@' : '&') : ' ');
    }
    fields.push(right);
    // drifting clouds
    for (const [cx, cy, rw, rh, seed, color] of [[0.08, 0.36, 0.2, 0.26, 1.7, '#1a8f9a'], [0.82, 0.62, 0.22, 0.3, 3.1, '#6a5bd6'], [0.42, 0.9, 0.36, 0.12, 5.3, '#1a8f9a']]) {
      const f = { x: (cx - rw / 2) * w, y: (cy - rh / 2) * h, cols: Math.floor(rw * w / 8), rows: Math.floor(rh * h / cell), step: cell, colStep: 8, chars: [], color, alpha: 0.42, seed };
      for (let r = 0; r < f.rows; r++) for (let c = 0; c < f.cols; c++) {
        const nx = c / f.cols - 0.5;
        const ny = r / f.rows - 0.5;
        const fall = 1 - Math.min(1, Math.hypot(nx * 1.6, ny * 1.6));
        const v = (noise(c, r, seed) * 0.5 + 0.5) * fall;
        f.chars.push(v > 0.18 ? RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length * 1.2))] : ' ');
      }
      fields.push(f);
    }
  }

  function buildSpecimen() {
    const off = document.createElement('canvas');
    off.width = Math.round(w * dpr);
    off.height = Math.round(h * dpr);
    const g = off.getContext('2d');
    g.scale(dpr, dpr);
    const random = rng(77);
    const cx = w * 0.64;
    const top = h * 0.04;
    const bottom = h * 0.96;
    const grad = g.createLinearGradient(0, top, 0, bottom);
    grad.addColorStop(0, '#7b5cff');
    grad.addColorStop(0.35, '#3a49e6');
    grad.addColorStop(0.6, '#d057c4');
    grad.addColorStop(1, '#4b7bff');
    g.strokeStyle = grad;
    g.lineCap = 'round';
    g.globalAlpha = 0.22;
    const span = Math.min(w * 0.34, 520);
    const segments = 26;
    for (let i = 0; i < segments; i++) {
      const y = top + (bottom - top) * i / segments;
      const t = i / segments;
      const reach = span * (0.25 + 0.75 * Math.sin(Math.PI * (0.12 + t * 0.85)) ** 1.4) * (0.5 + random() * 0.5);
      g.lineWidth = 1 + random() * 2.2;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + s * 8, y);
        const curl = (random() - 0.4) * 80;
        g.bezierCurveTo(cx + s * reach * 0.35, y - 30 - curl, cx + s * reach * 0.75, y + curl, cx + s * reach, y - 40 + random() * 70);
        g.stroke();
        if (random() < 0.55) {
          g.beginPath();
          g.moveTo(cx + s * reach * 0.55, y + curl * 0.3);
          g.quadraticCurveTo(cx + s * reach * 0.7, y + 40, cx + s * reach * 0.62, y + 60 + random() * 30);
          g.stroke();
        }
      }
      g.lineWidth = 2.4;
      g.strokeRect(cx - 9, y - 5, 18, 10);
    }
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, top);
    g.lineTo(cx, bottom);
    g.stroke();
    // splatter
    g.globalAlpha = 0.18;
    for (let i = 0; i < 260; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.pow(random(), 2) * span * 0.9;
      g.fillStyle = random() < 0.5 ? '#6f5cff' : '#e25bc9';
      g.fillRect(cx + Math.cos(a) * r, top + random() * (bottom - top), 1.5, 1.5);
    }
    drawCreatures(g);
    specimen = off;
  }

  // Hand-drawn specimen plates: scratchy multi-pass ink lines, stippled
  // (noise-dot) surfaces, hatching and thin construction geometry.
  function drawCreatures(g) {
    const R = rng(311);
    const u = Math.max(0.75, Math.min(1.45, Math.min(w, h) / 820));
    const INK = '#121319';
    const TAU = Math.PI * 2;
    g.save();
    g.strokeStyle = INK;
    g.fillStyle = INK;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // sample a parametric curve at roughly 4px spacing
    function curve(fn, approxLen) {
      const n = Math.max(8, Math.round(approxLen / 4));
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(fn(i / n));
      return pts;
    }
    function bez(p0, p1, p2, p3) {
      return (t) => {
        const m = 1 - t;
        return [
          m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
          m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1],
        ];
      };
    }
    // scratchy ink: several wandering passes, uneven weight, small pen lifts
    function sketch(pts, o = {}) {
      const passes = o.passes ?? 3;
      const amp = (o.amp ?? 2.2) * u;
      const width = o.width ?? 1;
      const alpha = o.alpha ?? 0.62;
      const gaps = o.gaps ?? 0.025;
      for (let p = 0; p < passes; p++) {
        const ph = R() * 10;
        const ph2 = R() * 10;
        const f = 0.04 + R() * 0.09;
        const a = amp * (0.5 + R() * 0.8);
        g.globalAlpha = alpha * (0.4 + R() * 0.6);
        g.lineWidth = width * (0.45 + R() * 0.9);
        g.beginPath();
        let pen = false;
        // overshoot / undershoot the ends like a quick hand
        const s = Math.floor(R() * 3);
        const e = pts.length - Math.floor(R() * 3);
        for (let i = s; i < e; i++) {
          if (R() < gaps) { pen = false; continue; }
          const x = pts[i][0] + Math.sin(i * f + ph) * a + (R() - 0.5) * a * 0.4;
          const y = pts[i][1] + Math.cos(i * f * 1.3 + ph2) * a + (R() - 0.5) * a * 0.4;
          pen ? g.lineTo(x, y) : g.moveTo(x, y);
          pen = true;
        }
        g.stroke();
      }
    }
    function toPath(pts, close = true) {
      const p = new Path2D();
      pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      if (close) p.closePath();
      return p;
    }
    // noise-dot surface; dens(x, y) in 0..1
    function stipple(path, [bx, by, bw, bh], n, dens, rule = 'nonzero') {
      for (let i = 0; i < n; i++) {
        const x = bx + R() * bw;
        const y = by + R() * bh;
        if (R() > dens(x, y)) continue;
        if (!g.isPointInPath(path, x * dpr, y * dpr, rule)) continue;
        g.globalAlpha = 0.25 + R() * 0.55;
        const s = (0.5 + R() * 1.1) * Math.min(1.2, u);
        g.fillRect(x, y, s, s);
      }
    }
    function grain(x, y, k = 0.018) {
      return 0.5 + 0.5 * Math.sin(x * k + Math.cos(y * k * 1.7) * 2.1) * Math.cos(y * k * 0.9 - x * k * 0.4);
    }
    // loose parallel hatching clipped to a shape
    function hatch(path, [bx, by, bw, bh], angle, gap, alpha = 0.4) {
      g.save();
      g.clip(path);
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      const L = Math.hypot(bw, bh);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      for (let d = -L / 2; d < L / 2; d += gap * u * (0.7 + R() * 0.6)) {
        const x0 = cx - sa * d - ca * L / 2;
        const y0 = cy + ca * d - sa * L / 2;
        sketch(curve((t) => [x0 + ca * L * t, y0 + sa * L * t], L), { passes: 1, amp: 0.8, width: 0.7, alpha, gaps: 0.06 });
      }
      g.restore();
    }
    // thin drafting geometry
    function guide(x1, y1, x2, y2, tick = 0) {
      g.globalAlpha = 0.38;
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      if (tick) {
        const L = Math.hypot(x2 - x1, y2 - y1);
        const nx = -(y2 - y1) / L;
        const ny = (x2 - x1) / L;
        g.beginPath();
        for (let d = 0, k = 0; d <= L; d += tick, k++) {
          const px = x1 + (x2 - x1) * d / L;
          const py = y1 + (y2 - y1) * d / L;
          const t = k % 5 === 0 ? 6 : 3;
          g.moveTo(px - nx * t, py - ny * t);
          g.lineTo(px + nx * t, py + ny * t);
        }
        g.stroke();
      }
    }
    function ring(x, y, r, a0 = 0, a1 = TAU, dash = [2, 5]) {
      g.globalAlpha = 0.36;
      g.lineWidth = 0.5;
      g.setLineDash(dash);
      g.beginPath();
      g.arc(x, y, r, a0, a1);
      g.stroke();
      g.setLineDash([]);
    }
    function cross(x, y, s = 7) {
      guide(x - s, y, x + s, y);
      guide(x, y - s, x, y + s);
    }

    // ── 3. ammonite, lower right ─────────────────────────────
    {
      const cx = w * 0.9;
      const cy = h * 0.76;
      const k = 0.18;
      const a0 = 4.2 * u;
      const turns = 3.4 * TAU;
      const r = (a) => a0 * Math.exp(k * a);
      const P = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
      const spiral = curve((t) => P(t * turns, r(t * turns)), r(turns) * 14);
      // stippled alternate chambers on the outer whorls
      const step = 0.42;
      for (let a = turns - TAU * 1.6, n = 0; a < turns - step; a += step, n++) {
        if (n % 2) continue;
        const outer = curve((t) => P(a + t * step, r(a + t * step)), 40);
        const inner = curve((t) => P(a + step - t * step, r(a + step - t * step - TAU)), 30);
        const ch = toPath([...outer, ...inner]);
        const ro = r(a + step);
        stipple(ch, [cx - ro, cy - ro, ro * 2, ro * 2], 7000 * u, (x, y) => 0.25 + 0.6 * grain(x, y, 0.04));
      }
      sketch(spiral, { passes: 4, width: 1.3, amp: 2 });
      for (let a = TAU; a <= turns; a += step) {
        const r0 = r(a - TAU);
        const r1 = r(a);
        sketch(curve((t) => P(a + Math.sin(t * Math.PI) * 0.06, r0 + (r1 - r0) * t), r1 - r0), { passes: 2, amp: 1, width: 0.8, alpha: 0.55 });
      }
      const ro = r(turns);
      ring(cx, cy, ro * 1.1);
      ring(cx, cy, ro * 0.62, 0, TAU, [1, 4]);
      guide(cx - ro * 1.35, cy, cx + ro * 0.4, cy, 10 * u);
      guide(cx, cy - ro * 1.35, cx, cy + ro * 0.4, 10 * u);
      g.globalAlpha = 0.34;
      g.lineWidth = 0.5;
      g.strokeRect(cx - ro * 1.1, cy - ro * 1.1, ro * 1.1 * 1.618, ro * 1.1 * 1.618);
      cross(cx, cy, 10 * u);
    }

    // ── siphonophore chain, standing along the left edge ─────
    {
      const x0 = Math.max(58, w * 0.04);
      const y0 = h * 0.07;
      const y1 = h * 0.95;
      const sway = (t) => Math.sin(t * 5.2) * 24 * u;
      const spine = curve((t) => [x0 + sway(t), y0 + (y1 - y0) * t], y1 - y0);
      sketch(spine, { passes: 3, amp: 1.6, width: 0.9 });
      for (let i = 0; i < 16; i++) {
        const t = i / 15;
        const px = x0 + sway(t);
        const py = y0 + (y1 - y0) * t;
        const rr = (5 + Math.sin(t * Math.PI) * 9 + R() * 3) * u;
        if (i % 3 === 0) {
          const b = new Path2D();
          b.arc(px, py, rr, 0, TAU);
          stipple(b, [px - rr, py - rr, rr * 2, rr * 2], 260, () => 0.85);
        }
        sketch(curve((s) => [px + Math.cos(s * TAU) * rr, py + Math.sin(s * TAU) * rr], rr * 7), { passes: 2, amp: 0.9, width: 0.8 });
        if (i % 2) sketch(curve((s) => [px + rr + s * 40 * u, py + Math.sin(s * 9) * 3 * u], 40 * u), { passes: 1, amp: 0.6, width: 0.6, alpha: 0.45 });
      }
      guide(x0 + 40 * u, y0 - 30 * u, x0 + 40 * u, y1 + 30 * u, 16 * u);
    }

    g.restore();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (specimen) ctx.drawImage(specimen, 0, 0, w, h);
    ctx.textBaseline = 'top';
    for (const f of fields) {
      ctx.fillStyle = f.color;
      ctx.globalAlpha = f.alpha;
      ctx.font = `500 ${f.cols === 1 ? 12 : 11}px "Futura Local Light", Jost, sans-serif`;
      for (let r = 0; r < f.rows; r++) {
        for (let c = 0; c < f.cols; c++) {
          const ch = f.chars[r * f.cols + c];
          if (ch && ch !== ' ') ctx.fillText(ch, f.x + c * (f.colStep ?? 0), f.y + r * f.step);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function mutate() {
    for (const f of fields) {
      const n = Math.max(1, Math.floor(f.chars.length * 0.03));
      for (let i = 0; i < n; i++) {
        const k = Math.floor(Math.random() * f.chars.length);
        if (f.chars[k] === ' ') continue;
        const pool = f.cols === 1 ? SPARSE : f === fields[1] ? '@&@#' : RAMP.slice(4);
        f.chars[k] = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    draw();
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    buildFields();
    buildSpecimen();
    draw();
  }

  function schedule() {
    clearInterval(timer);
    if (!reduce.matches) timer = setInterval(() => { if (!document.hidden) mutate(); }, 220);
  }

  window.addEventListener('resize', resize);
  reduce.addEventListener('change', schedule);
  resize();
  schedule();
}
