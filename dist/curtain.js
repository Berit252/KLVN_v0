// Scene curtain: a full-screen loading transition, like a game moving between worlds.
// Tiles close over the screen, a title and a short checklist report what is loading, then the tiles open
// again onto the next scene. It hides the heavy moments (camera start, face model, returning to the sea)
// so they read as a deliberate transition instead of a stutter.

// speckled print paper, the same ground as the avatar portraits: warm paper, magenta and cobalt pixels
let speckleUrl = '';
function speckle() {
  if (speckleUrl) return speckleUrl;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f2ee';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64 * 64; i++) {
    const v = Math.random();
    const x = i % 64; const y = (i / 64) | 0;
    if (v < 0.018) g.fillStyle = '#ff5cb8';
    else if (v < 0.024) g.fillStyle = '#2f43ff';
    else if (v < 0.026) g.fillStyle = '#ffe14d';
    else if (v < 0.25) g.fillStyle = 'rgba(20,21,28,.035)';
    else continue;
    g.fillRect(x, y, 1, 1);
  }
  speckleUrl = c.toDataURL();
  return speckleUrl;
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLS = 12;
const ROWS = 8;

/**
 * @param {Element} host  where to mount (an open modal dialog, so it sits in the top layer; else body)
 * @param {{ title: string, lines: string[] }} opts
 */
export function showCurtain(host, { title, lines }) {
  const root = document.createElement('div');
  root.className = 'curtain';
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');
  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      // tiles close from the centre outwards and open the same way
      const d = Math.hypot(c - (COLS - 1) / 2, (r - (ROWS - 1) / 2) * 1.4);
      // most tiles are speckled paper; a few carry a halftone plate in one ink, like the avatar print
      const h = (Math.imul((r * 31 + c * 17) ^ 0x5bd1e995, 2654435761) >>> 7) % 100;
      const kind = h < 9 ? 'tc' : h < 15 ? 'tm' : h < 18 ? 'ty' : '';
      tiles.push(`<i class="${kind}" style="--d:${(d * 0.028).toFixed(3)}s"></i>`);
    }
  }
  root.innerHTML = `
    <div class="curtain-tiles" aria-hidden="true">${tiles.join('')}</div>
    <div class="curtain-card">
      <header class="curtain-head"><span class="crosshair" aria-hidden="true">⊕</span><span>KLVN · TRANSIT</span></header>
      <div class="curtain-body">
        <strong class="curtain-title">${title}</strong>
        <ol class="curtain-lines">${lines.map((l) => `<li><b></b><span>${l}</span></li>`).join('')}</ol>
        <span class="curtain-bar">${'<i></i>'.repeat(24)}</span>
      </div>
    </div>`;
  root.style.setProperty('--speckle', `url(${speckle()})`);
  host.append(root);
  const items = [...root.querySelectorAll('.curtain-lines li')];
  const cells = [...root.querySelectorAll('.curtain-bar i')];
  const shownAt = performance.now();
  requestAnimationFrame(() => root.classList.add('is-in'));
  const setBar = () => {
    const n = Math.round((items.filter((li) => li.classList.contains('ok')).length / items.length) * cells.length);
    cells.forEach((cell, i) => cell.classList.toggle('on', i < n));
  };
  items[0]?.classList.add('now');
  return {
    // mark line i finished; the next one starts blinking
    step(i, ok = true) {
      items[i]?.classList.remove('now');
      items[i]?.classList.add(ok ? 'ok' : 'skip');
      items[i + 1]?.classList.add('now');
      setBar();
    },
    // open the tiles onto the next scene; keeps the curtain up for at least `min` ms so it never flickers
    async done(min = 650) {
      const wait = Math.max(0, min - (performance.now() - shownAt));
      await new Promise((r) => setTimeout(r, reduceMotion() ? 0 : wait));
      items.forEach((li) => { if (!li.classList.contains('skip')) li.classList.add('ok'); li.classList.remove('now'); });
      setBar();
      root.classList.add('is-out');
      await new Promise((r) => setTimeout(r, reduceMotion() ? 0 : 620));
      root.remove();
    },
  };
}

// wait for the browser to actually paint (two frames), so the curtain is on screen before heavy work starts
export const painted = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
