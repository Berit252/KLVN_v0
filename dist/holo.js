// Particle holograms and pixel specimen icons.
// Every specimen is a procedural point cloud (x, y, z, group, param) in a unit-ish volume.
// group: 0 body · 1 structure lines · 2 accent sparks · 3 dim matter
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - (1 - t) ** 3;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function kit(add, r) {
  const line = (a, b, n, g = 1, p = 0, bend = null) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      let x = a[0] + (b[0] - a[0]) * t;
      let y = a[1] + (b[1] - a[1]) * t;
      let z = a[2] + (b[2] - a[2]) * t;
      if (bend) [x, y, z] = bend(x, y, z, t);
      add(x, y, z, g, typeof p === 'function' ? p(t) : p);
    }
  };
  const ring = (cx, cy, cz, rad, n, g = 1, p = 0, axis = 'y') => {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const c = Math.cos(a) * rad;
      const s = Math.sin(a) * rad;
      if (axis === 'y') add(cx + c, cy, cz + s, g, p);
      else if (axis === 'x') add(cx, cy + c, cz + s, g, p);
      else add(cx + c, cy + s, cz, g, p);
    }
  };
  const box = (cx, cy, cz, sx, sy, sz, g = 1, n = 8, p = 0) => {
    const c = [];
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) c.push([cx + dx * sx, cy + dy * sy, cz + dz * sz]);
    for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) line(c[i], c[j], n, g, p);
  };
  return { add, line, ring, box, r };
}

function cloud(seed, build) {
  const data = [];
  const add = (x, y, z, g = 0, p = 0) => data.push(x, y, z, g, p);
  const meta = build(kit(add, rng(seed))) || {};
  return { data: new Float32Array(data), spin: 0.32, pitch: -0.28, zoom: 1, move: null, ...meta };
}

// A laterally symmetric fish body along x (head at +x). Point param p = 0 (snout) … 1 (peduncle), >1 on the tail.
function fishBody(k, o) {
  const { add, line, r } = k;
  const { L, H, W, n = 700, rings = 7, x0 = 0, y0 = 0, z0 = 0, tail = 0.35, span = 0.3, fork = 0.45, idx = 0, lateral = 40, tailQ = 1 } = o;
  const env = (u) => Math.max(u > 0.55 ? 0.09 : 0, Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.78)) ** 0.85);
  const at = (u, th, s = 1) => [x0 + L / 2 - u * L, y0 + H * env(u) * Math.cos(th) * s, z0 + W * env(u) * Math.sin(th) * s];
  const tag = (u) => idx + Math.min(u, 1.49) / 1.5;
  for (let i = 0; i < n; i++) {
    const u = r();
    const p = at(u, r() * TAU);
    add(p[0], p[1], p[2], 0, tag(u));
  }
  for (let k2 = 1; k2 < rings; k2++) {
    const u = k2 / rings;
    const rn = Math.max(8, Math.round(26 * tailQ));
    for (let i = 0; i < rn; i++) {
      const p = at(u, i / rn * TAU);
      add(p[0], p[1], p[2], 1, tag(u));
    }
  }
  for (let i = 0; i < lateral; i++) {
    const u = 0.08 + i / lateral * 0.85;
    for (const s of [-1, 1]) {
      const p = at(u, s * Math.PI / 2 * 0.86);
      add(p[0], p[1], p[2], 1, tag(u));
    }
  }
  for (const s of [-1, 1]) {
    const p = at(0.09, s * 1.1, 0.92);
    for (let i = 0; i < Math.max(1, Math.round(5 * tailQ)); i++) add(p[0] + (r() - 0.5) * 0.02, p[1] + 0.02 + (r() - 0.5) * 0.02, p[2], 2, tag(0.09));
  }
  const tx = x0 - L / 2;
  for (const s of [-1, 1]) {
    line([tx, y0, z0], [tx - tail, y0 + s * span, z0], Math.max(3, Math.round(16 * tailQ)), 1, (t) => tag(1 + t * 0.45));
    line([tx - tail, y0 + s * span, z0], [tx - tail * fork, y0, z0], Math.max(2, Math.round(12 * tailQ)), 1, (t) => tag(1.45 - t * 0.2));
    for (let i = 0; i < Math.round(26 * tailQ); i++) {
      const a = r();
      const b = r() * (1 - a);
      const px = tx * (1 - a - b) + (tx - tail) * a + (tx - tail * fork) * b;
      const py = y0 + s * span * a;
      add(px, py, z0, 0, tag(1 + (tx - px) / tail * 0.45));
    }
  }
  return { at, env, tag };
}

function fin(k, body, { from, to, height, sweep = 0.12, side = 1, rays = 9, z = 0 }) {
  const { add, line } = k;
  const tips = [];
  for (let i = 0; i <= rays; i++) {
    const u = from + (to - from) * i / rays;
    const base = body.at(u, side > 0 ? 0 : Math.PI);
    const h = height * Math.sin(Math.PI * (0.15 + 0.85 * i / rays)) ** 0.7;
    const tip = [base[0] - sweep * (0.4 + i / rays), base[1] + side * h, base[2] + z];
    tips.push(tip);
    line(base, tip, 7, 0, body.tag(u));
  }
  for (let i = 0; i < tips.length - 1; i++) line(tips[i], tips[i + 1], 3, 1, body.tag(from + (to - from) * i / rays));
}

function hull(k, { x0, x1, beam, depth, deck, n = 520, g = 0 }) {
  const { add, line, r } = k;
  const taper = (u) => (u > 0.68 ? Math.sqrt(Math.max(0, 1 - ((u - 0.68) / 0.32) ** 2)) : 0.86 + 0.14 * Math.min(1, u / 0.25));
  for (let i = 0; i < n; i++) {
    const u = r();
    const v = r() * 2 - 1;
    const t = taper(u);
    add(x0 + (x1 - x0) * u, deck - depth * Math.min(1, t * 1.2) * Math.sqrt(1 - v * v), beam * t * v, g);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 50; i++) {
      const u = i / 50;
      add(x0 + (x1 - x0) * u, deck, s * beam * taper(u), 1);
    }
  }
  line([x0, deck - depth, 0], [x1, deck - depth * 0.15, 0], 40, 1);
}

function water(k, y, ext = 1.4, n = 260) {
  for (let i = 0; i < n; i++) k.add((k.r() - 0.5) * 2 * ext, y, (k.r() - 0.5) * 2 * ext * 0.7, 3, 7);
}

const SHAPES = {
  phytoplankton: () => cloud(11, ({ add, ring, r }) => {
    for (let k = 0; k < 3; k++) {
      const cy = (k - 1) * 0.64;
      for (const dy of [-0.19, 0.19]) ring(0, cy + dy, 0, 0.55, 80, 1, k);
      for (let i = 0; i < 170; i++) {
        const a = r() * TAU;
        add(Math.cos(a) * 0.55, cy + (r() - 0.5) * 0.38, Math.sin(a) * 0.55, 0, k);
      }
      for (const dy of [-0.19, 0.19]) {
        for (let s = 0; s < 22; s++) {
          const a = s / 22 * TAU;
          for (let j = 1; j <= 7; j++) {
            const rr = j / 7 * 0.52;
            add(Math.cos(a) * rr, cy + dy + Math.sign(dy) * 0.06 * (1 - rr / 0.55), Math.sin(a) * rr, 0, k);
          }
        }
      }
      for (let i = 0; i < 22; i++) {
        const a = r() * TAU;
        const rr = r() * 0.38;
        add(Math.cos(a) * rr, cy + (r() - 0.5) * 0.22, Math.sin(a) * rr, 2, k);
      }
    }
    for (let i = 0; i < 46; i++) add(0, -1.02 + i / 45 * 2.04, 0, 1, 1);
    return {
      spin: 0.4,
      move(o, x, y, z, g, p, t) {
        o[0] = x + Math.sin(t * 0.8 + p * 1.4) * 0.05 * y;
        o[1] = y + Math.sin(t * 0.6) * 0.04;
        o[2] = z + Math.cos(t * 0.7 + p) * 0.04 * y;
      },
    };
  }),

  zooplankton: () => cloud(23, ({ add, line, ring, r }) => {
    for (let i = 0; i < 560; i++) {
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      add(0.27 * Math.sin(ph) * Math.cos(th), 0.25 + 0.5 * Math.cos(ph), 0.23 * Math.sin(ph) * Math.sin(th), 0, 0);
    }
    for (let k = 0; k < 5; k++) {
      const yy = 0.62 - k * 0.17;
      ring(0, yy, 0, 0.27 * Math.sqrt(Math.max(0, 1 - ((yy - 0.25) / 0.5) ** 2)), 40, 1, 0);
    }
    for (let k = 0; k < 5; k++) {
      const yy = -0.3 - k * 0.12;
      ring(0, yy, 0, 0.085 - k * 0.008, 22, 1, 0);
      for (let i = 0; i < 18; i++) {
        const a = r() * TAU;
        add(Math.cos(a) * 0.08, yy - r() * 0.1, Math.sin(a) * 0.08, 0, 0);
      }
    }
    for (const s of [-1, 1]) {
      line([s * 0.03, -0.86, 0], [s * 0.13, -1.04, 0], 10, 1, 0);
      line([s * 0.13, -1.04, 0], [s * 0.3, -1.32, 0.02], 16, 2, 0);
      line([s * 0.1, 0.66, 0.04], [s * 1.2, -0.22, 0.1], 70, 1, 1, (x, y, z, t) => [x, y + Math.sin(t * Math.PI) * 0.36, z]);
      for (let l = 0; l < 4; l++) line([s * 0.14, 0.1 - l * 0.12, 0.08], [s * 0.38, -0.08 - l * 0.12, 0.16], 9, 1, 2);
    }
    for (let i = 0; i < 10; i++) add((r() - 0.5) * 0.06, 0.7 + (r() - 0.5) * 0.04, 0.2, 2, 0);
    return {
      spin: 0.45,
      move(o, x, y, z, g, p, t) {
        const hop = Math.max(0, Math.sin(t * 1.7)) ** 6 * 0.12;
        o[0] = x;
        o[1] = y + hop + (p === 1 ? Math.sin(t * 3.4) * 0.09 * Math.abs(x) : 0) + (p === 2 ? Math.sin(t * 11 + x * 6) * 0.03 : 0);
        o[2] = z;
      },
    };
  }),

  decomposers: () => cloud(37, ({ add, r }) => {
    for (let b = 0; b < 48; b++) {
      const rad = Math.cbrt(r()) * 0.9;
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      const c = [rad * Math.sin(ph) * Math.cos(th), rad * Math.cos(ph), rad * Math.sin(ph) * Math.sin(th)];
      let d = [r() - 0.5, r() - 0.5, r() - 0.5];
      const dl = Math.hypot(...d) || 1;
      d = d.map((v) => v / dl);
      let u = [d[1], -d[0], 0];
      const ul = Math.hypot(...u) || 1;
      u = u.map((v) => v / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const len = 0.12 + r() * 0.12;
      const g = b % 7 === 0 ? 2 : 0;
      for (let i = 0; i < 24; i++) {
        const s = (r() - 0.5) * len;
        const a = r() * TAU;
        const th2 = 0.035 * Math.sqrt(1 - (2 * s / len) ** 2 * 0.6);
        add(c[0] + d[0] * s + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * th2,
          c[1] + d[1] * s + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * th2,
          c[2] + d[2] * s + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * th2, g, b);
      }
      if (b % 3 === 0) {
        for (let i = 0; i < 14; i++) {
          const s = len / 2 + i * 0.018;
          add(c[0] - d[0] * s + u[0] * Math.sin(i * 0.9) * 0.02, c[1] - d[1] * s + u[1] * Math.sin(i * 0.9) * 0.02, c[2] - d[2] * s, 1, b);
        }
      }
    }
    for (let i = 0; i < 180; i++) add((r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2, 3, 100 + i);
    return {
      spin: 0.18,
      move(o, x, y, z, g, p, t) {
        o[0] = x + Math.sin(t * 0.7 + p * 1.7) * 0.05;
        o[1] = y + Math.cos(t * 0.5 + p * 2.3) * 0.05;
        o[2] = z + Math.sin(t * 0.6 + p * 0.9) * 0.05;
      },
    };
  }),

  biofilm: () => cloud(41, ({ add, line, r }) => {
    const h = (x, z) => 0.1 * (Math.sin(3 * x) + Math.cos(2.4 * z)) + 0.05 * Math.sin(4 * x + 3 * z);
    for (let i = -4; i <= 4; i++) {
      line([-1, -0.72, i / 4 * 0.8], [1, -0.72, i / 4 * 0.8], 40, 3, 0);
      line([i / 4, -0.72, -0.8], [i / 4, -0.72, 0.8], 32, 3, 0);
    }
    for (let i = 0; i < 900; i++) {
      const x = (r() - 0.5) * 2;
      const z = (r() - 0.5) * 1.6;
      add(x, -0.5 + h(x, z), z, 0, 0);
    }
    for (let k = 0; k < 7; k++) {
      const x = (r() - 0.5) * 1.5;
      const z = (r() - 0.5) * 1.1;
      const base = -0.5 + h(x, z);
      const tall = 0.25 + r() * 0.35;
      const cap = 0.11 + r() * 0.08;
      for (let i = 0; i < 40; i++) {
        const a = r() * TAU;
        add(x + Math.cos(a) * 0.045, base + r() * tall, z + Math.sin(a) * 0.045, 1, 1);
      }
      for (let i = 0; i < 110; i++) {
        const th = r() * TAU;
        const ph = Math.acos(2 * r() - 1);
        add(x + cap * Math.sin(ph) * Math.cos(th), base + tall + cap * 0.7 * Math.cos(ph), z + cap * Math.sin(ph) * Math.sin(th), 0, 1);
      }
    }
    for (let i = 0; i < 120; i++) add((r() - 0.5) * 1.8, 0, (r() - 0.5) * 1.4, 2, 2 + r());
    return {
      spin: 0.22,
      pitch: -0.5,
      move(o, x, y, z, g, p, t) {
        o[0] = x;
        o[2] = z;
        if (p >= 2) {
          const f = (p - 2 + t * 0.07) % 1;
          o[1] = -0.45 + f * 1.4;
          o[0] = x + Math.sin(t + p * 9) * 0.05 * f;
          return;
        }
        o[1] = y + (g === 0 && p === 0 ? Math.sin(t * 1.3 + x * 4 + z * 3) * 0.025 : 0);
      },
    };
  }),

  sponges: () => cloud(53, ({ add, ring, line, r }) => {
    const rad = (y) => 0.2 + 0.32 * Math.sin((y + 0.95) / 1.8 * Math.PI * 0.82) + 0.08 * (y + 0.95) / 1.8;
    for (let i = 0; i < 1500; i++) {
      const y = -0.95 + r() * 1.8;
      const a = r() * TAU;
      if (Math.sin(a * 13) * Math.sin(y * 21) > 0.78) continue;
      add(Math.cos(a) * rad(y), y, Math.sin(a) * rad(y), 0, 0);
    }
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU;
      line([0, -0.95, 0], [0, 0.85, 0], 46, 1, 0, (x, y) => [Math.cos(a) * (rad(y) + 0.025), y, Math.sin(a) * (rad(y) + 0.025)]);
    }
    for (const dy of [0, -0.04]) ring(0, 0.85 + dy, 0, rad(0.85) + dy, 90, 1, 0);
    for (let i = 0; i < 160; i++) {
      const y = -0.8 + r() * 1.6;
      const a = r() * TAU;
      add(Math.cos(a) * rad(y) * 0.72, y, Math.sin(a) * rad(y) * 0.72, 3, 0);
    }
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU;
      const rr = r() * 0.3;
      add(Math.cos(a) * rr, 0, Math.sin(a) * rr, 2, 1 + r());
    }
    return {
      spin: 0.3,
      move(o, x, y, z, g, p, t) {
        if (p >= 1) {
          const f = (p - 1 + t * 0.16) % 1;
          o[0] = x * (1 + f * 1.6);
          o[1] = 0.86 + f * 0.62;
          o[2] = z * (1 + f * 1.6);
          return;
        }
        const breathe = 1 + Math.sin(t * 0.9 + y * 2) * 0.015;
        o[0] = x * breathe;
        o[1] = y;
        o[2] = z * breathe;
      },
    };
  }),

  seagrass: () => cloud(67, ({ add, line, r }) => {
    for (let b = 0; b < 8; b++) {
      const a0 = b / 8 * TAU + r() * 0.4;
      const bx = Math.cos(a0) * (0.12 + r() * 0.26);
      const bz = Math.sin(a0) * (0.12 + r() * 0.2);
      const H = 1.15 + r() * 0.65;
      const dir = r() * TAU;
      const bend = 0.3 + r() * 0.3;
      const centre = (s) => [bx + bend * s * s * Math.cos(dir), -1 + H * s, bz + bend * s * s * Math.sin(dir)];
      const px = -Math.sin(dir);
      const pz = Math.cos(dir);
      const w = (s) => 0.075 * (1 - s * 0.55);
      for (const e of [-1, 1]) {
        for (let i = 0; i <= 64; i++) {
          const s = i / 64;
          const c = centre(s);
          add(c[0] + px * w(s) * e, c[1], c[2] + pz * w(s) * e, 1, b + s * 0.99);
        }
      }
      for (let i = 0; i < 150; i++) {
        const s = r();
        const c = centre(s);
        const e = r() * 2 - 1;
        add(c[0] + px * w(s) * e, c[1], c[2] + pz * w(s) * e, i % 23 === 0 ? 2 : 0, b + s * 0.99);
      }
    }
    line([-0.7, -1, 0.1], [0.7, -1, -0.1], 50, 1, 0);
    for (let i = 0; i < 70; i++) add((r() - 0.5) * 1.6, -1 + r() * 2, (r() - 0.5) * 1.2, 3, 20 + r());
    return {
      spin: 0.25,
      move(o, x, y, z, g, p, t) {
        if (p >= 20) {
          o[0] = x + Math.sin(t * 0.4 + p * 30) * 0.06;
          o[1] = y + Math.sin(t * 0.3 + p * 11) * 0.05;
          o[2] = z;
          return;
        }
        const b = Math.floor(p);
        const s = p - b;
        const sway = Math.sin(t * 1.1 + b * 0.9 + s * 2.2) * 0.2 * s * s;
        o[0] = x + sway;
        o[1] = y;
        o[2] = z + sway * 0.45;
      },
    };
  }),

  seaUrchins: () => cloud(71, ({ add, r }) => {
    for (let i = 0; i < 760; i++) {
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      add(0.38 * Math.sin(ph) * Math.cos(th), 0.3 * Math.cos(ph), 0.38 * Math.sin(ph) * Math.sin(th), 0, -1);
    }
    for (let k = 0; k < 5; k++) {
      for (const off of [-0.09, 0.09]) {
        const th = k / 5 * TAU + off;
        for (let i = 0; i < 26; i++) {
          const ph = 0.1 + i / 26 * (Math.PI - 0.2);
          add(0.395 * Math.sin(ph) * Math.cos(th), 0.31 * Math.cos(ph), 0.395 * Math.sin(ph) * Math.sin(th), 1, -1);
        }
      }
    }
    for (let s = 0; s < 120; s++) {
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      const d = [Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.8, Math.sin(ph) * Math.sin(th)];
      const len = (Math.cos(ph) < -0.6 ? 0.22 : 0.45) + r() * 0.3;
      for (let i = 0; i < 14; i++) {
        const f = i / 13;
        const rr = 0.38 + f * len;
        add(d[0] * rr, d[1] * rr, d[2] * rr, f > 0.85 ? 2 : 1, s + f * 0.99);
      }
    }
    return {
      spin: 0.3,
      move(o, x, y, z, g, p, t) {
        if (p < 0) {
          o[0] = x;
          o[1] = y;
          o[2] = z;
          return;
        }
        const s = Math.floor(p);
        const f = p - s;
        o[0] = x + Math.sin(t * 1.2 + s) * 0.07 * f;
        o[1] = y;
        o[2] = z + Math.cos(t * 1.05 + s * 1.7) * 0.07 * f;
      },
    };
  }),

  mussels: () => cloud(83, ({ add, line, r }) => {
    const prof = (u) => Math.sin(Math.PI * Math.pow(u, 0.62));
    const at = (u, v, side) => [-0.95 + 1.9 * u, 0.42 * prof(u) * v + 0.08 * u, side * (0.02 + 0.24 * Math.sqrt(Math.max(0, 1 - v * v)) * prof(u))];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 620; i++) {
        const p = at(r(), r() * 2 - 1, side);
        add(p[0], p[1], p[2], 0, side);
      }
      for (let k = 1; k <= 7; k++) {
        const u = k / 7.6;
        for (let i = 0; i <= 26; i++) {
          const p = at(u, -1 + i / 13, side);
          add(p[0], p[1], p[2], 1, side);
        }
      }
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        for (const v of [-1, 1]) {
          const p = at(u, v, side);
          add(p[0], p[1], p[2], 1, side);
        }
      }
    }
    for (let k = 0; k < 9; k++) {
      const sx = -0.3 + r() * 0.2;
      line([sx, -0.25, 0], [sx + (r() - 0.5) * 0.6, -0.95, (r() - 0.5) * 0.4], 16, 2, 0);
    }
    return {
      spin: 0.28,
      move(o, x, y, z, g, p, t) {
        const open = p ? (0.03 + 0.05 * (Math.sin(t * 0.9) + 1)) * clamp((0.5 - y) / 0.9, 0, 1) : 0;
        o[0] = x;
        o[1] = y;
        o[2] = z + p * open;
      },
    };
  }),

  jellyPolyps: () => cloud(97, ({ add, line, ring, r }) => {
    for (const rad of [0.35, 0.65, 0.95]) ring(0, -0.95, 0, rad, 70, 3, 0);
    const spots = [[-0.45, 0.15, 1.0], [0.1, -0.35, 1.25], [0.5, 0.2, 0.9], [-0.05, 0.45, 0.75], [0.6, -0.4, 0.62]];
    spots.forEach(([bx, bz, H], idx) => {
      const top = -0.95 + H;
      line([bx, -0.95, bz], [bx, top - 0.14, bz], 36, 1, idx);
      for (let i = 0; i < 70; i++) {
        const f = r();
        const a = r() * TAU;
        const rr = 0.035 + f * 0.11;
        add(bx + Math.cos(a) * rr, top - 0.14 + f * 0.14, bz + Math.sin(a) * rr, 0, idx);
      }
      ring(bx, top, bz, 0.15, 30, 1, idx);
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU;
        for (let i = 1; i <= 9; i++) {
          const f = i / 9;
          add(bx + Math.cos(a) * (0.15 + f * 0.22), top + Math.sin(f * 1.6) * 0.17, bz + Math.sin(a) * (0.15 + f * 0.22), 0, idx + f * 0.98);
        }
      }
      for (let i = 0; i < 6; i++) add(bx + (r() - 0.5) * 0.04, top + 0.01, bz + (r() - 0.5) * 0.04, 2, idx);
      if (idx === 1) {
        for (let d = 0; d < 4; d++) {
          for (let i = 0; i < 32; i++) {
            const a = i / 32 * TAU;
            const lobe = 0.12 + 0.03 * Math.cos(a * 8);
            add(bx + Math.cos(a) * lobe, top - 0.3 - d * 0.1, bz + Math.sin(a) * lobe, 2, idx);
          }
        }
      }
    });
    return {
      spin: 0.27,
      pitch: -0.32,
      move(o, x, y, z, g, p, t) {
        const idx = Math.floor(p);
        const f = p - idx;
        const lift = clamp(y + 0.95, 0, 2);
        o[0] = x + Math.sin(t * 0.9 + idx * 1.3) * 0.05 * lift + (f ? Math.sin(t * 3 + idx * 5 + f * 7) * 0.025 * f : 0);
        o[1] = y + (f ? Math.sin(t * 2.4 + idx) * 0.03 * f : 0);
        o[2] = z + Math.cos(t * 0.8 + idx) * 0.035 * lift;
      },
    };
  }),

  jellyEphyrae: () => cloud(101, ({ add, line, r }) => {
    for (let i = 0; i < 260; i++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 0.3;
      add(Math.cos(a) * rr, 0.08 * (1 - (rr / 0.85) ** 2), Math.sin(a) * rr, 0, rr);
    }
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let i = 0; i < 120; i++) {
        const f = r();
        const rr = 0.28 + f * 0.47;
        const half = 0.11 * (1 - f * 0.45);
        const o2 = (r() * 2 - 1) * half;
        add(ca * rr - sa * o2, 0.08 * (1 - (rr / 0.9) ** 2), sa * rr + ca * o2, 0, rr);
      }
      line([0, 0.08, 0], [ca * 0.74, 0.02, sa * 0.74], 26, 1, 0.4);
      for (const s of [-1, 1]) {
        const ex = ca * 0.75 - sa * s * 0.06;
        const ez = sa * 0.75 + ca * s * 0.06;
        line([ex, 0.02, ez], [ca * 0.92 - sa * s * 0.1, -0.02, sa * 0.92 + ca * s * 0.1], 10, 1, 0.9);
      }
      for (let i = 0; i < 5; i++) add(ca * 0.8 + (r() - 0.5) * 0.02, 0.01, sa * 0.8 + (r() - 0.5) * 0.02, 2, 0.8);
    }
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU;
      add(Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3, 1, 0.3);
    }
    return {
      spin: 0.35,
      pitch: -0.72,
      move(o, x, y, z, g, p, t) {
        const c = Math.max(0, Math.sin(t * 2.2)) ** 2;
        const s = 1 - 0.2 * c;
        o[0] = x * s;
        o[2] = z * s;
        o[1] = y + (p > 0.45 ? c * 0.5 * (p - 0.45) : 0) + Math.sin(t * 2.2 - 0.8) * 0.03;
      },
    };
  }),

  jellyAdults: () => cloud(113, ({ add, r }) => {
    const bell = (ph, th, R = 0.74) => [R * Math.sin(ph) * Math.cos(th), 0.3 + 0.52 * Math.cos(ph), R * Math.sin(ph) * Math.sin(th)];
    for (let i = 0; i < 950; i++) {
      const ph = Math.acos(1 - r() * 1.0) * 1.12;
      const p = bell(Math.min(ph, Math.PI * 0.56), r() * TAU);
      add(p[0], p[1], p[2], 0, -1 - Math.min(ph, 1.76) / 1.76);
    }
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < 30; i++) {
        const ph = i / 30 * Math.PI * 0.56;
        const p = bell(ph, k / 8 * TAU, 0.75);
        add(p[0], p[1], p[2], 1, -1 - ph / 1.76);
      }
    }
    for (let i = 0; i < 140; i++) {
      const p = bell(Math.PI * 0.56, i / 140 * TAU, 0.75);
      add(p[0], p[1], p[2], 1, -2);
    }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 40; i++) {
        const a = k / 4 * TAU + 0.6 + Math.cos(i / 40 * TAU) * 0.35;
        const rr = 0.22 + Math.sin(i / 40 * TAU) * 0.07;
        add(Math.cos(a) * rr, 0.66, Math.sin(a) * rr, 2, -1.2);
      }
    }
    for (let k = 0; k < 24; k++) {
      const th = k / 24 * TAU;
      const base = bell(Math.PI * 0.56, th, 0.74);
      for (let i = 0; i < 30; i++) {
        const s = i / 29;
        add(base[0] * (1 - s * 0.25), base[1] - s * 1.25, base[2] * (1 - s * 0.25), i % 6 === 5 ? 2 : 1, s);
      }
    }
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 90; i++) {
        const s = i / 89;
        const a = k / 4 * TAU + s * 3.2;
        const rr = 0.07 + 0.08 * Math.abs(Math.sin(s * 22)) * (1 - s * 0.4);
        add(Math.cos(a) * rr + Math.cos(k / 4 * TAU) * 0.08, 0.32 - s * 1.0, Math.sin(a) * rr + Math.sin(k / 4 * TAU) * 0.08, 0, 2 + s * 0.99);
      }
    }
    return {
      spin: 0.22,
      pitch: -0.18,
      move(o, x, y, z, g, p, t) {
        const c = Math.max(0, Math.sin(t * 1.8));
        const k = 0.09 * c;
        const bob = Math.sin(t * 1.8 - 0.7) * 0.05;
        if (p < 0) {
          const rim = clamp(-1 - p, 0, 1);
          const s = 1 - k * rim;
          o[0] = x * s;
          o[1] = y + k * 0.18 * rim + bob;
          o[2] = z * s;
          return;
        }
        if (p >= 2) {
          const s = p - 2;
          o[0] = x + Math.sin(t * 0.9 + s * 3) * 0.05 * s;
          o[1] = y + bob;
          o[2] = z + Math.cos(t * 0.8 + s * 3) * 0.05 * s;
          return;
        }
        const th = Math.atan2(z, x);
        const s = 1 - k * (1 - p);
        o[0] = x * s + Math.sin(t * 1.3 + p * 4 + th * 2) * 0.1 * p;
        o[1] = y + bob + k * 0.1;
        o[2] = z * s + Math.cos(t * 1.1 + p * 3.5 + th) * 0.1 * p;
      },
    };
  }),

  forageFish: () => cloud(127, (k) => {
    for (let f = 0; f < 38; f++) {
      const a = f / 38 * TAU + k.r() * 0.2;
      const rad = 0.55 + k.r() * 0.35;
      const y = (k.r() - 0.5) * 0.9;
      const cx = Math.cos(a) * rad;
      const cz = Math.sin(a) * rad;
      const before = [];
      const local = kit((x, yy, z, g, p) => before.push([x, yy, z, g, p]), k.r);
      fishBody(local, { L: 0.26, H: 0.05, W: 0.035, n: 46, rings: 3, tail: 0.07, span: 0.06, idx: 0, lateral: 6, tailQ: 0.2 });
      const ha = a + Math.PI / 2;
      for (const [x, yy, z, g, p] of before) {
        const rx = x * Math.cos(ha) - z * Math.sin(ha);
        const rz = x * Math.sin(ha) + z * Math.cos(ha);
        k.add(cx - rx, y + yy, cz - rz, g === 0 && f % 9 === 0 ? 2 : g, f + p * 0.99);
      }
    }
    return {
      spin: 0.08,
      move(o, x, y, z, g, p, t) {
        const f = Math.floor(p);
        const ang = -t * 0.55;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        o[0] = x * c - z * s;
        o[2] = x * s + z * c;
        o[1] = y + Math.sin(t * 1.4 + f * 0.7) * 0.05;
      },
    };
  }),

  reefFish: () => cloud(131, (k) => {
    const body = fishBody(k, { L: 1.25, H: 0.5, W: 0.11, n: 800, rings: 8, tail: 0.3, span: 0.3, fork: 0.95 });
    fin(k, body, { from: 0.32, to: 0.9, height: 0.5, sweep: 0.42, side: 1, rays: 10 });
    fin(k, body, { from: 0.42, to: 0.9, height: 0.42, sweep: 0.38, side: -1, rays: 9 });
    for (const u of [0.28, 0.5, 0.72]) {
      for (let i = 0; i < 60; i++) {
        const p = body.at(u + (k.r() - 0.5) * 0.04, k.r() * TAU, 1.02);
        k.add(p[0], p[1], p[2], 2, body.tag(u));
      }
    }
    return { spin: 0, move: swim(0.9, 0.16, 2.1) };
  }),

  midSizeFish: () => cloud(137, (k) => {
    const body = fishBody(k, { L: 1.7, H: 0.25, W: 0.18, n: 900, rings: 9, tail: 0.34, span: 0.32, fork: 0.42 });
    fin(k, body, { from: 0.3, to: 0.52, height: 0.2, sweep: 0.12, side: 1, rays: 7 });
    fin(k, body, { from: 0.6, to: 0.72, height: 0.1, sweep: 0.08, side: -1, rays: 4 });
    for (const s of [-1, 1]) k.line(body.at(0.22, s * 1.9), [0.25, -0.2, s * 0.35], 10, 1, 0.2);
    return { spin: 0, move: swim(0.85, 0.18, 2.6) };
  }),

  largeSizeFish: () => cloud(149, (k) => {
    const body = fishBody(k, { L: 1.85, H: 0.36, W: 0.3, n: 1150, rings: 10, tail: 0.32, span: 0.55, fork: 0.25 });
    fin(k, body, { from: 0.24, to: 0.38, height: 0.24, sweep: 0.14, side: 1, rays: 6 });
    fin(k, body, { from: 0.5, to: 0.6, height: 0.24, sweep: 0.2, side: 1, rays: 4 });
    fin(k, body, { from: 0.52, to: 0.62, height: 0.22, sweep: 0.2, side: -1, rays: 4 });
    for (let i = 0; i < 7; i++) {
      const u = 0.68 + i * 0.04;
      for (const s of [1, -1]) {
        const p = body.at(u, s > 0 ? 0 : Math.PI, 1.05);
        for (let j = 0; j < 4; j++) k.add(p[0] - j * 0.012, p[1] + s * j * 0.012, p[2], 2, body.tag(u));
      }
    }
    for (const s of [-1, 1]) k.line(body.at(0.25, s * 1.8), [0.05, -0.15, s * 0.55], 14, 1, 0.25);
    return { spin: 0, move: swim(0.55, 0.13, 1.6) };
  }),

  turtleVisits: () => cloud(151, ({ add, line, r }) => {
    const dome = (x, z) => 0.3 * Math.sqrt(Math.max(0, 1 - (x / 0.75) ** 2 - (z / 0.56) ** 2));
    for (let i = 0; i < 900; i++) {
      const x = (r() - 0.5) * 1.5;
      const z = (r() - 0.5) * 1.12;
      if ((x / 0.75) ** 2 + (z / 0.56) ** 2 > 1) continue;
      add(x, dome(x, z), z, 0, 0);
    }
    for (const xs of [-0.45, -0.15, 0.15, 0.45]) line([xs, 0, -0.5], [xs, 0, 0.5], 28, 1, 0, (x, y, z) => [x, dome(x, z) + 0.01, z]);
    for (const zs of [-0.17, 0.17, -0.4, 0.4]) line([-0.72, 0, zs], [0.72, 0, zs], 34, 1, 0, (x, y, z) => [x, dome(x, z) + 0.01, z]);
    for (let i = 0; i < 120; i++) {
      const a = i / 120 * TAU;
      add(Math.cos(a) * 0.76, 0, Math.sin(a) * 0.57, 1, 0);
    }
    for (let i = 0; i < 200; i++) {
      const x = (r() - 0.5) * 1.3;
      const z = (r() - 0.5) * 0.9;
      add(x, -0.08, z, 3, 0);
    }
    for (let i = 0; i < 160; i++) {
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      add(0.92 + 0.17 * Math.sin(ph) * Math.cos(th), 0.02 + 0.1 * Math.cos(ph), 0.12 * Math.sin(ph) * Math.sin(th), 0, 0);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) add(1.0, 0.07, s * 0.07, 2, 0);
      const flipper = (x0, len, back, wid, tag) => {
        for (let i = 0; i < 180; i++) {
          const f = r();
          const w = (r() * 2 - 1) * wid * Math.sin(Math.PI * Math.pow(f, 0.6));
          add(x0 - f * back + w * 0.3, -0.03, s * (0.48 + f * len) + w * 0.2, 0, tag * s);
        }
        line([x0, -0.03, s * 0.48], [x0 - back, -0.03, s * (0.48 + len)], 20, 1, tag * s);
      };
      flipper(0.45, 0.78, 0.38, 0.13, 1);
      flipper(-0.5, 0.3, 0.22, 0.08, 2);
    }
    return {
      spin: 0.25,
      pitch: -0.62,
      move(o, x, y, z, g, p, t) {
        const a = Math.abs(p) === 1 ? Math.sin(t * 1.5) * 0.65 : Math.abs(p) === 2 ? Math.sin(t * 1.5 + 1) * 0.25 : 0;
        if (a) {
          const s = Math.sign(p);
          const zr = z - s * 0.48;
          o[0] = x;
          o[1] = y + Math.abs(zr) * Math.sin(a);
          o[2] = s * 0.48 + zr * Math.cos(a);
        } else {
          o[0] = x;
          o[1] = y;
          o[2] = z;
        }
        o[1] += Math.sin(t * 1.5 + 1.4) * 0.03;
      },
    };
  }),

  birdVisits: () => cloud(163, (k) => {
    const { add, line, r } = k;
    fishBody(k, { L: 0.9, H: 0.16, W: 0.16, n: 420, rings: 6, tail: 0.0001, span: 0.0001 });
    for (let i = 0; i < 120; i++) {
      const th = r() * TAU;
      const ph = Math.acos(2 * r() - 1);
      add(0.5 + 0.11 * Math.sin(ph) * Math.cos(th), 0.07 + 0.1 * Math.cos(ph), 0.1 * Math.sin(ph) * Math.sin(th), 0, 0);
    }
    line([0.6, 0.06, 0], [0.8, 0.03, 0], 14, 2, 0);
    for (const s of [-1, 1]) {
      const lead = (f) => [0.14 - f * 0.4 - (f > 0.55 ? (f - 0.55) * 0.55 : 0), 0, s * (0.12 + f * 1.15)];
      const trail = (f) => [-0.18 - f * 0.22 - (f > 0.55 ? (f - 0.55) * 0.3 : 0), 0, s * (0.12 + f * 1.05)];
      for (let i = 0; i < 420; i++) {
        const f = r();
        const c = r();
        const a = lead(f);
        const b = trail(f);
        add(a[0] + (b[0] - a[0]) * c, 0, a[2] + (b[2] - a[2]) * c, 0, s * (1 + f));
      }
      for (let i = 0; i <= 40; i++) {
        const f = i / 40;
        const a = lead(f);
        add(a[0], 0, a[2], 1, s * (1 + f));
      }
      for (let q = 0; q < 6; q++) {
        const f = 0.7 + q * 0.06;
        const a = lead(f);
        const b = trail(f);
        line(a, [b[0] - 0.08, 0, b[2]], 8, 1, s * (1 + f));
      }
    }
    for (let i = 0; i < 70; i++) {
      const f = r();
      add(-0.42 - f * 0.28, 0.02, (r() - 0.5) * (0.1 + f * 0.3), 0, 0);
    }
    return {
      spin: 0.2,
      pitch: -0.78,
      move(o, x, y, z, g, p, t) {
        const a = Math.sin(t * 2.4);
        if (Math.abs(p) >= 1) {
          const f = Math.abs(p) - 1;
          const lift = a * 0.55 + Math.sin(t * 2.4 - 0.9) * 0.35 * f * f;
          o[0] = x;
          o[1] = y + Math.abs(z) * Math.sin(lift) * 0.9;
          o[2] = z * Math.cos(lift * 0.7);
        } else {
          o[0] = x;
          o[1] = y - a * 0.04;
          o[2] = z;
        }
      },
    };
  }),

  'H-NODE': () => cloud(173, ({ add, line, box, r }) => {
    const s = [-0.6, -0.2, 0.2, 0.6];
    for (const x of s) for (const y of s) for (const z of s) {
      const outer = [x, y, z].some((v) => Math.abs(v) > 0.5);
      for (let i = 0; i < (outer ? 5 : 3); i++) add(x + (r() - 0.5) * 0.04, y + (r() - 0.5) * 0.04, z + (r() - 0.5) * 0.04, 2, 0);
    }
    for (const a of s) for (const b of [-0.6, 0.6]) {
      line([-0.6, a, b], [0.6, a, b], 24, 1, 0);
      line([a, -0.6, b], [a, 0.6, b], 24, 1, 0);
      line([b, a, -0.6], [b, a, 0.6], 24, 1, 0);
    }
    box(0, 0, 0, 0.86, 0.86, 0.86, 3, 30, 0);
    for (let i = 0; i < 220; i++) add((r() - 0.5) * 1.1, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1, 0, 0);
    for (let i = 0; i < 30; i++) add(0, s[i % 4], s[(i >> 2) % 4], 2, 1 + r());
    return {
      spin: 0.35,
      move(o, x, y, z, g, p, t) {
        const b = 1 + Math.sin(t * 1.4) * 0.02;
        if (p >= 1) {
          o[0] = -0.6 + ((p - 1 + t * 0.35) % 1) * 1.2;
          o[1] = y;
          o[2] = z;
          return;
        }
        o[0] = x * b;
        o[1] = y * b;
        o[2] = z * b;
      },
    };
  }),

  'H-COOL': () => cloud(181, ({ add, ring, line, r }) => {
    for (let i = 0; i < 380; i++) {
      const a = r() * TAU;
      add(Math.cos(a) * 0.24, -0.8 + r() * 1.3, Math.sin(a) * 0.24, 0, 0);
    }
    for (let f = 0; f < 18; f++) {
      const a = f / 18 * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      line([c * 0.25, -0.8, s * 0.25], [c * 0.55, -0.8, s * 0.55], 10, 1, 0);
      line([c * 0.55, -0.8, s * 0.55], [c * 0.55, 0.5, s * 0.55], 34, 1, 0);
      for (let i = 0; i < 26; i++) {
        const rr = 0.25 + r() * 0.3;
        add(c * rr, -0.8 + r() * 1.3, s * rr, 3, 0);
      }
    }
    for (const y of [-0.8, 0.5]) ring(0, y, 0, 0.58, 72, 1, 0);
    ring(0, 0.62, 0, 0.52, 72, 1, 0);
    for (let b = 0; b < 6; b++) {
      for (let i = 0; i < 28; i++) {
        const f = i / 27;
        const a = b / 6 * TAU + f * 0.9;
        add(Math.cos(a) * f * 0.5, 0.62, Math.sin(a) * f * 0.5, 0, 1);
      }
    }
    for (let i = 0; i < 140; i++) {
      const a = r() * TAU;
      const rr = r() * 0.45;
      add(Math.cos(a) * rr, 0, Math.sin(a) * rr, 2, 2 + r());
    }
    return {
      spin: 0.22,
      move(o, x, y, z, g, p, t) {
        if (p === 1) {
          const a = t * 3.4;
          o[0] = x * Math.cos(a) - z * Math.sin(a);
          o[1] = y;
          o[2] = x * Math.sin(a) + z * Math.cos(a);
          return;
        }
        if (p >= 2) {
          const f = (p - 2 + t * 0.22) % 1;
          o[0] = x * (1 + f) + Math.sin(t * 2 + p * 20) * 0.04;
          o[1] = 0.68 + f * 0.75;
          o[2] = z * (1 + f);
          return;
        }
        o[0] = x;
        o[1] = y;
        o[2] = z;
      },
    };
  }),

  'H-LINK': () => cloud(191, ({ add, line, ring, r }) => {
    for (const s of [-1, 1]) {
      const c = [s * 0.88, 0, 0];
      const v = [[0.22, 0, 0], [-0.22, 0, 0], [0, 0.3, 0], [0, -0.3, 0], [0, 0, 0.22], [0, 0, -0.22]];
      for (const [i, j] of [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]]) {
        line(v[i].map((q, n) => q + c[n]), v[j].map((q, n) => q + c[n]), 12, 1, 0);
      }
      for (let i = 0; i < 12; i++) add(c[0] + (r() - 0.5) * 0.05, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05, 2, 0);
      for (const rad of [0.36, 0.48]) ring(c[0], 0, 0, rad, 50, 3, 0, 'x');
    }
    for (let i = 0; i <= 260; i++) {
      const f = i / 260;
      const x = -0.66 + f * 1.32;
      const a = f * TAU * 4;
      for (const ph of [0, Math.PI]) add(x, Math.cos(a + ph) * 0.17, Math.sin(a + ph) * 0.17, 0, 1);
      if (i % 10 === 0) line([x, Math.cos(a) * 0.17, Math.sin(a) * 0.17], [x, -Math.cos(a) * 0.17, -Math.sin(a) * 0.17], 6, 1, 1);
    }
    for (let i = 0; i < 26; i++) add(0, 0, 0, 2, 2 + i / 26);
    return {
      spin: 0.2,
      pitch: -0.2,
      move(o, x, y, z, g, p, t) {
        if (p >= 2) {
          const f = (p - 2 + t * 0.3) % 1;
          o[0] = -0.66 + f * 1.32;
          o[1] = Math.cos(f * TAU * 4 + t * 1.2) * 0.17;
          o[2] = Math.sin(f * TAU * 4 + t * 1.2) * 0.17;
          return;
        }
        if (p === 1) {
          const a = t * 1.2;
          o[0] = x;
          o[1] = y * Math.cos(a) - z * Math.sin(a);
          o[2] = y * Math.sin(a) + z * Math.cos(a);
          return;
        }
        o[0] = x;
        o[1] = y;
        o[2] = z;
      },
    };
  }),

  'H-TRAWLER': () => cloud(193, (k) => {
    const { add, line, box, r } = k;
    hull(k, { x0: 0.05, x1: 1.0, beam: 0.17, depth: 0.2, deck: 0.38, n: 460 });
    box(0.66, 0.5, 0, 0.11, 0.11, 0.11, 1, 8);
    line([0.08, 0.38, -0.15], [0.08, 0.7, -0.08], 14, 1);
    line([0.08, 0.38, 0.15], [0.08, 0.7, 0.08], 14, 1);
    line([0.08, 0.7, -0.08], [0.08, 0.7, 0.08], 6, 1);
    const mouth = { x: -0.25, y: -0.42, r: 0.36 };
    for (const s of [-1, 1]) line([0.08, 0.66, s * 0.08], [mouth.x, mouth.y + 0.25 * 0.0, s * mouth.r], 40, 2, 2, (x, y, z, t) => [x, y - Math.sin(t * Math.PI) * 0.1, z]);
    const net = (f, a) => {
      const rr = mouth.r * (1 - f * 0.84);
      return [mouth.x - f * 0.85, mouth.y + Math.cos(a) * rr * 0.7, Math.sin(a) * rr];
    };
    for (let m = 0; m < 14; m++) line([0, 0, 0], [0, 0, 0], 26, 1, 2, (x, y, z, t) => net(t, m / 14 * TAU));
    for (let q = 0; q <= 7; q++) for (let i = 0; i < 40; i++) {
      const p = net(q / 7, i / 40 * TAU);
      add(p[0], p[1], p[2], 1, 2);
    }
    for (let i = 0; i < 300; i++) {
      const p = net(r(), r() * TAU);
      add(p[0], p[1], p[2], 0, 2);
    }
    water(k, 0.24, 1.3);
    return {
      spin: 0.18,
      move(o, x, y, z, g, p, t) {
        if (p === 7) {
          o[0] = x;
          o[1] = y + Math.sin(t * 1.2 + x * 4 + z * 3) * 0.02;
          o[2] = z;
          return;
        }
        if (p === 2) {
          const f = clamp((-0.25 - x) / 0.85, 0, 1);
          o[0] = x;
          o[1] = y + Math.sin(t * 1.5 + x * 3) * 0.04 * (0.4 + f);
          o[2] = z * (1 + Math.sin(t * 1.3) * 0.08 * f);
          return;
        }
        o[0] = x;
        o[1] = y + Math.sin(t * 1.2 + x * 1.5) * 0.025;
        o[2] = z;
      },
    };
  }),

  'H-SHIP': () => cloud(197, (k) => {
    const { line, box } = k;
    hull(k, { x0: -0.6, x1: 0.6, beam: 0.2, depth: 0.22, deck: 0.1, n: 480 });
    box(0.15, 0.24, 0, 0.13, 0.13, 0.13, 1, 8);
    line([-0.1, 0.1, 0], [-0.1, 0.95, 0], 30, 1);
    for (const s of [-1, 1]) {
      line([-0.1, 0.8, 0], [-0.1, 0.4, s * 0.95], 30, 1);
      line([-0.1, 0.4, s * 0.95], [-0.1 + 0.1 * s, -0.9, s * 1.05], 40, 2, 2);
    }
    line([-0.1, 0.95, 0], [0.6, 0.1, 0], 30, 3);
    line([-0.1, 0.95, 0], [-0.6, 0.1, 0], 30, 3);
    water(k, 0.02, 1.3);
    return {
      spin: 0.22,
      pitch: -0.24,
      move(o, x, y, z, g, p, t) {
        const roll = Math.sin(t * 1.1) * 0.06;
        o[0] = x;
        if (p === 7) {
          o[1] = y + Math.sin(t * 1.2 + x * 4 + z * 3) * 0.02;
          o[2] = z;
          return;
        }
        o[1] = y + z * roll + (p === 2 ? Math.sin(t * 2 + y * 6) * 0.02 : 0);
        o[2] = z - y * roll;
      },
    };
  }),

  'H-SERVICE': () => cloud(199, (k) => {
    const { add, box, r } = k;
    hull(k, { x0: -0.95, x1: 0.95, beam: 0.22, depth: 0.2, deck: 0, n: 560 });
    for (let c = 0; c < 6; c++) {
      for (let l = 0; l < 2; l++) {
        for (const s of [-1, 1]) {
          const cx = -0.3 + c * 0.2;
          const cy = 0.07 + l * 0.12;
          box(cx, cy, s * 0.09, 0.09, 0.055, 0.075, (c + l) % 3 === 0 ? 2 : 1, 6);
          for (let i = 0; i < 14; i++) add(cx + (r() - 0.5) * 0.17, cy + (r() - 0.5) * 0.1, s * 0.09 + (r() - 0.5) * 0.14, 0);
        }
      }
    }
    box(-0.72, 0.2, 0, 0.1, 0.2, 0.18, 1, 10);
    box(-0.72, 0.43, 0, 0.13, 0.03, 0.22, 1, 8);
    water(k, 0.02, 1.4);
    return {
      spin: 0.18,
      pitch: -0.3,
      move(o, x, y, z, g, p, t) {
        o[0] = x;
        o[1] = y + (p === 7 ? Math.sin(t * 1.2 + x * 4 + z * 3) * 0.02 : Math.sin(t * 0.9 + x * 1.2) * 0.02);
        o[2] = z;
      },
    };
  }),
};

function swim(freq, amp, k) {
  return (o, x, y, z, g, p, t) => {
    const u = p;
    const wave = Math.sin(t * freq * 3 - u * k);
    o[0] = x;
    o[1] = y + Math.sin(t * 0.8) * 0.04;
    o[2] = z + wave * amp * u * u + Math.sin(t * freq * 3) * 0.02;
  };
}

const cache = new Map();
export function shapeFor(key) {
  if (!cache.has(key)) cache.set(key, (SHAPES[key] ?? SHAPES.decomposers)());
  return cache.get(key);
}

export const PALETTES = {
  H: { main: '#7d8fff', line: '#e6eaff', accent: '#a6fff2', dim: '#3a4aa8', ink: '#14151c', icon: '#3346ff', iconAccent: '#ffcf4d' },
  M: { main: '#ff6fca', line: '#ffe3f6', accent: '#8ff0ff', dim: '#8a3c8e', ink: '#14151c', icon: '#e0359a', iconAccent: '#59d5ff' },
  C: { main: '#4ff2cf', line: '#e0fff6', accent: '#ff8ad9', dim: '#2a7d8c', ink: '#14151c', icon: '#0ea58c', iconAccent: '#ff5fc4' },
};

// Pixel icon: the same particle cloud quantised onto a 16 × 16 grid.
const iconCache = new Map();
export function iconFor(key, faction) {
  const id = `${key}/${faction}`;
  if (iconCache.has(id)) return iconCache.get(id);
  const shape = shapeFor(key);
  const { data, move } = shape;
  const n = data.length / 5;
  const yaw = 0.62;
  const pitch = Math.min(-0.25, shape.pitch);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const out = [0, 0, 0];
  const pts = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    const j = i * 5;
    if (data[j + 3] === 3) continue;
    if (move) move(out, data[j], data[j + 1], data[j + 2], data[j + 3], data[j + 4], 0.4);
    else { out[0] = data[j]; out[1] = data[j + 1]; out[2] = data[j + 2]; }
    const x1 = out[0] * cy - out[2] * sy;
    const z1 = out[0] * sy + out[2] * cy;
    const y2 = out[1] * cp - z1 * sp;
    pts.push([x1, y2, data[j + 3]]);
    minX = Math.min(minX, x1); maxX = Math.max(maxX, x1); minY = Math.min(minY, y2); maxY = Math.max(maxY, y2);
  }
  const G = 16;
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const ox = (G - 2) * (1 - (maxX - minX) / span) / 2 + 1;
  const oy = (G - 2) * (1 - (maxY - minY) / span) / 2 + 1;
  const count = new Array(G * G).fill(0);
  const accent = new Array(G * G).fill(0);
  for (const [x, y, g] of pts) {
    const gx = Math.min(G - 2, Math.floor(ox + (x - minX) / span * (G - 2.001)));
    const gy = Math.min(G - 2, Math.floor(oy + (maxY - y) / span * (G - 2.001)));
    const c = gy * G + gx;
    count[c]++;
    if (g === 2) accent[c]++;
  }
  const sorted = count.filter(Boolean).sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? 1;
  const high = sorted[Math.floor(sorted.length * 0.86)] ?? 99;
  const on = count.map((c) => c >= Math.max(1, Math.min(3, floor)));
  const canvas = document.createElement('canvas');
  canvas.width = G;
  canvas.height = G;
  const ctx = canvas.getContext('2d');
  const pal = PALETTES[faction];
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const c = y * G + x;
    if (!on[c]) continue;
    const edge = !on[c - 1] || !on[c + 1] || !on[c - G] || !on[c + G] || x === 0 || x === G - 1;
    ctx.fillStyle = accent[c] ? pal.iconAccent : edge ? pal.ink : count[c] >= high ? '#ffffff' : pal.icon;
    ctx.fillRect(x, y, 1, 1);
  }
  const url = canvas.toDataURL();
  iconCache.set(id, url);
  return url;
}

// ───────────────────────── hologram renderer ─────────────────────────
export function createHologram(canvas, { onFrame } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const view = { yaw: 0.6, pitch: -0.28, zoom: 1 };
  const out = [0, 0, 0];
  const motes = Array.from({ length: 110 }, (_, i) => [Math.random() * TAU, Math.sqrt(Math.random()) * 1.5, Math.random(), i]);
  let shape = null;
  let pal = PALETTES.C;
  let label = '';
  let opened = 0;
  let last = 0;
  let frame = 0;
  let glitch = 0;
  let dragging = null;
  let starts = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let scan = null;

  function show(key, faction, code) {
    shape = shapeFor(key);
    pal = PALETTES[faction];
    label = code;
    view.pitch = shape.pitch;
    view.zoom = shape.zoom;
    view.yaw = 0.6;
    const n = shape.data.length / 5;
    starts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const rr = Math.random() * 0.06;
      starts[i * 3] = Math.cos(a) * rr;
      starts[i * 3 + 1] = -1.32;
      starts[i * 3 + 2] = Math.sin(a) * rr;
    }
    opened = performance.now();
    glitch = 7;
    if (reduce.matches) opened -= 5000;
    request();
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
      scan = null;
    }
    width = w;
    height = h;
  }

  function scanPattern() {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = Math.max(3, Math.round(3 * dpr));
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.34)';
    g.fillRect(0, 0, 4, Math.max(1, Math.round(dpr)));
    return ctx.createPattern(c, 'repeat');
  }

  function render(now) {
    if (!shape || !width) return;
    const t = reduce.matches ? 2 : (now - opened) / 1000;
    const e = (now - opened) / 1000;
    const cx = width / 2;
    const cy = height * 0.53;
    const scale = Math.min(width, height) * 0.37 * view.zoom;
    const camera = 3.4;
    const cyaw = Math.cos(view.yaw), syaw = Math.sin(view.yaw);
    const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const project = (x, y, z, res) => {
      const x1 = x * cyaw - z * syaw;
      const z1 = x * syaw + z * cyaw;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const s = camera / (camera - z2);
      res[0] = cx + x1 * s * scale;
      res[1] = cy - y2 * s * scale;
      res[2] = z2;
      res[3] = s;
      return res;
    };
    const pr = [0, 0, 0, 0];

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05060c';
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(cx, cy + scale * 0.9, 0, cx, cy + scale * 0.9, scale * 2.1);
    glow.addColorStop(0, `${pal.dim}88`);
    glow.addColorStop(0.5, `${pal.dim}22`);
    glow.addColorStop(1, '#05060c00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // projection floor and beam
    ctx.globalCompositeOperation = 'lighter';
    const floorY = -1.32;
    project(0, floorY, 0, pr);
    const ex = pr[0], ey = pr[1];
    const beam = ctx.createLinearGradient(0, ey, 0, cy - scale * 1.1);
    beam.addColorStop(0, `${pal.main}55`);
    beam.addColorStop(1, `${pal.main}00`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(ex - 6 * dpr, ey);
    ctx.lineTo(cx - scale * 0.95, cy - scale * 1.05);
    ctx.lineTo(cx + scale * 0.95, cy - scale * 1.05);
    ctx.lineTo(ex + 6 * dpr, ey);
    ctx.closePath();
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = dpr;
    for (const [rad, alpha] of [[0.32, 0.8], [0.7, 0.5], [1.08, 0.35], [1.4, 0.18]]) {
      ctx.strokeStyle = pal.main;
      ctx.globalAlpha = alpha * 0.55;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = i / 72 * TAU;
        project(Math.cos(a) * rad, floorY, Math.sin(a) * rad, pr);
        if (i) ctx.lineTo(pr[0], pr[1]); else ctx.moveTo(pr[0], pr[1]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * TAU + t * 0.2;
      const r2 = i % 3 ? 1.12 : 1.2;
      project(Math.cos(a) * 1.08, floorY, Math.sin(a) * 1.08, pr);
      const ax = pr[0], ay = pr[1];
      project(Math.cos(a) * r2, floorY, Math.sin(a) * r2, pr);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(pr[0], pr[1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // ambient motes
    ctx.fillStyle = pal.dim;
    for (const m of motes) {
      const y = ((m[2] + t * 0.04) % 1) * 2.8 - 1.3;
      project(Math.cos(m[0] + t * 0.05) * m[1], y, Math.sin(m[0] + t * 0.05) * m[1], pr);
      ctx.globalAlpha = 0.25 + 0.4 * Math.sin((m[2] + t * 0.04) % 1 * Math.PI);
      ctx.fillRect(pr[0], pr[1], dpr, dpr);
    }
    ctx.globalAlpha = 1;

    // particle body, bucketed by group and depth
    const { data, move } = shape;
    const n = data.length / 5;
    const paths = Array.from({ length: 16 }, () => new Path2D());
    const sizes = [1.0, 1.35, 1.75, 2.3].map((s) => s * dpr);
    let front = -Infinity;
    for (let i = 0; i < n; i++) {
      const j = i * 5;
      const g = data[j + 3];
      if (move) move(out, data[j], data[j + 1], data[j + 2], g, data[j + 4], t);
      else { out[0] = data[j]; out[1] = data[j + 1]; out[2] = data[j + 2]; }
      let local = clamp((e - 0.12 - (data[j + 1] + 1.3) * 0.32) / 0.75, 0, 1);
      if (local < 1) {
        local = ease(local);
        out[0] = starts[i * 3] + (out[0] - starts[i * 3]) * local;
        out[1] = starts[i * 3 + 1] + (out[1] - starts[i * 3 + 1]) * local;
        out[2] = starts[i * 3 + 2] + (out[2] - starts[i * 3 + 2]) * local;
        front = Math.max(front, data[j + 1]);
      }
      if (g === 2 && Math.random() < 0.22) continue;
      project(out[0], out[1], out[2], pr);
      const depth = clamp(Math.floor((pr[2] + 1.25) / 2.5 * 4), 0, 3);
      const size = sizes[depth] * (g === 1 ? 0.9 : g === 3 ? 0.75 : 1);
      paths[g * 4 + depth].rect(pr[0] - size / 2, pr[1] - size / 2, size, size);
    }
    const colors = [pal.main, pal.line, pal.accent, pal.dim];
    const alphas = [0.22, 0.42, 0.66, 0.92];
    const split = 1.4 * dpr;
    for (let g = 0; g < 4; g++) {
      for (let d = 0; d < 4; d++) {
        const path = paths[g * 4 + d];
        const a = alphas[d] * (g === 3 ? 0.55 : 1);
        ctx.globalAlpha = a * 0.32;
        ctx.fillStyle = '#ff2fb4';
        ctx.translate(-split, 0);
        ctx.fill(path);
        ctx.fillStyle = '#21e6ff';
        ctx.translate(split * 2, 0);
        ctx.fill(path);
        ctx.translate(-split, 0);
        ctx.globalAlpha = a;
        ctx.fillStyle = colors[g];
        ctx.fill(path);
      }
    }
    ctx.globalAlpha = 1;

    // assembly scan ring
    const ringY = (e - 0.5) / 0.32 - 1.3;
    if (ringY > -1.3 && ringY < 1.35 && front > -Infinity) {
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1.2 * dpr;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = i / 64 * TAU;
        project(Math.cos(a) * 1.05, ringY, Math.sin(a) * 1.05, pr);
        if (i) ctx.lineTo(pr[0], pr[1]); else ctx.moveTo(pr[0], pr[1]);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // scanlines, sweep band and flicker
    ctx.globalCompositeOperation = 'source-over';
    scan ??= scanPattern();
    ctx.fillStyle = scan;
    ctx.fillRect(0, 0, width, height);
    if (!reduce.matches) {
      const band = ((now / 2600) % 1) * (height + 80 * dpr) - 40 * dpr;
      const sweep = ctx.createLinearGradient(0, band - 30 * dpr, 0, band + 30 * dpr);
      sweep.addColorStop(0, '#ffffff00');
      sweep.addColorStop(0.5, `${pal.line}1c`);
      sweep.addColorStop(1, '#ffffff00');
      ctx.fillStyle = sweep;
      ctx.fillRect(0, band - 30 * dpr, width, 60 * dpr);
      if (glitch <= 0 && Math.random() < 0.012) glitch = 3 + Math.floor(Math.random() * 5);
      if (glitch > 0) {
        glitch--;
        for (let s = 0; s < 3; s++) {
          const y = Math.random() * height;
          const h = (2 + Math.random() * 16) * dpr;
          const dx = (Math.random() - 0.5) * 22 * dpr;
          ctx.drawImage(canvas, 0, y, width, h, dx, y, width, h);
        }
        ctx.fillStyle = `${pal.accent}22`;
        ctx.fillRect(0, Math.random() * height, width, 2 * dpr);
      }
    }

    // HUD
    const font = (s, w = 500) => `${w} ${s * dpr}px "Futura Local Light", Jost, sans-serif`;
    ctx.fillStyle = pal.line;
    ctx.strokeStyle = pal.line;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = dpr;
    const m = 10 * dpr;
    const L = 12 * dpr;
    ctx.beginPath();
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [width - m, m, -1, 1], [m, height - m, 1, -1], [width - m, height - m, -1, -1]]) {
      ctx.moveTo(x, y + sy * L);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * L, y);
    }
    ctx.stroke();
    ctx.font = font(9);
    ctx.textBaseline = 'top';
    ctx.fillText(`HOLO//${label}`, m + 6 * dpr, m + 5 * dpr);
    const deg = Math.round(((view.yaw * 180 / Math.PI) % 360 + 360) % 360);
    ctx.textAlign = 'right';
    ctx.fillText(`θ ${String(deg).padStart(3, '0')}°  φ ${Math.round(view.pitch * 57)}°`, width - m - 6 * dpr, m + 5 * dpr);
    ctx.textBaseline = 'alphabetic';
    const pct = clamp(Math.round(e / 1.45 * 100), 0, 100);
    ctx.fillText(pct < 100 ? `RECONSTRUCT ${pct}%` : `LOCK · ${n} PTS`, width - m - 6 * dpr, height - m - 5 * dpr);
    ctx.textAlign = 'left';
    ctx.fillText(`RES ${(0.18 + view.zoom * 0.07).toFixed(2)}µ · ×${view.zoom.toFixed(2)}`, m + 6 * dpr, height - m - 5 * dpr);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 26; i++) {
      const y = m + 26 * dpr + i * 7 * dpr;
      if (y > height - m - 24 * dpr) break;
      const w = (i + Math.floor(t * 4)) % 5 === 0 ? 7 : 3;
      ctx.fillRect(m, y, w * dpr, dpr);
    }
    ctx.globalAlpha = 1;
    onFrame?.(pct);
  }

  function loop(now) {
    frame = 0;
    if (!canvas.isConnected) return;
    resize();
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!dragging && shape && !reduce.matches) view.yaw += dt * (shape.spin || 0.12) + dt * 0.04;
    if (!document.hidden) render(now);
    if (!reduce.matches) frame = requestAnimationFrame(loop);
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(loop);
  }

  canvas.addEventListener('pointerdown', (event) => {
    dragging = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    view.yaw += (event.clientX - dragging.x) * 0.011;
    view.pitch = clamp(view.pitch + (event.clientY - dragging.y) * 0.006, -1.2, 0.5);
    dragging = { x: event.clientX, y: event.clientY };
    request();
  });
  const release = () => { dragging = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    view.zoom = clamp(view.zoom - event.deltaY * 0.0012, 0.7, 1.6);
    request();
  }, { passive: false });

  return {
    show,
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      shape = null;
    },
  };
}
