// Self-training: before each run the new KLVN iteration "learns" the console by itself.
// A spotlight frames one part of the page; a small card carries KLVN's own monologue.
// "Learned ✓" moves on. Nobody teaches anybody — the AI is just talking to itself.

import { createMachineSpeech } from './sound.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function runTutorial({ name, photo, steps, onDone }) {
  const root = document.createElement('div');
  root.className = 'tutor';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', `${name} self-training`);
  root.innerHTML = `
    <div class="tutor-hole" aria-hidden="true"><i></i><i></i></div>
    <figure class="tutor-self">
      <span class="tutor-title" aria-hidden="true"><b>SELF</b><b>LEARNING</b></span>
      <img class="tutor-photo" src="${photo}" alt="${name} portrait">
      <figcaption><b>${name}</b><span class="tutor-steps" aria-hidden="true">${steps.map(() => '<i></i>').join('')}</span></figcaption>
    </figure>
    <section class="tutor-card">
      <header class="tutor-head"><span>SELF-LEARNING</span><b class="tutor-count"></b></header>
      <p class="tutor-text" aria-live="polite"></p>
      <footer class="tutor-foot">
        <button type="button" class="tutor-skip">skip</button>
        <button type="button" class="primary tutor-go">Learned ✓</button>
      </footer>
    </section>`;
  document.body.append(root);
  const hole = root.querySelector('.tutor-hole');
  const card = root.querySelector('.tutor-card');
  const self = root.querySelector('.tutor-self');
  const count = root.querySelector('.tutor-count');
  const text = root.querySelector('.tutor-text');
  const go = root.querySelector('.tutor-go');
  const dots = [...root.querySelectorAll('.tutor-steps i')];
  let index = -1;
  let typing = 0;
  let speech;
  let target = null;
  let frame = 0;
  // follow the target every frame: smooth scrolling and layout shifts never leave the frame behind
  const follow = () => { place(); frame = requestAnimationFrame(follow); };

  function place() {
    if (!target) return;
    const pad = 8;
    const r = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const box = {
      left: Math.max(6, r.left - pad), top: Math.max(6, r.top - pad),
      right: Math.min(vw - 6, r.right + pad), bottom: Math.min(vh - 6, r.bottom + pad),
    };
    Object.assign(hole.style, {
      left: `${box.left}px`, top: `${box.top}px`,
      width: `${Math.max(0, box.right - box.left)}px`, height: `${Math.max(0, box.bottom - box.top)}px`,
    });
    // card: beside the frame where there is room, else tucked inside its lower corner
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const gap = 18;
    const fits = {
      below: vh - box.bottom - gap >= ch, above: box.top - gap >= ch,
      right: vw - box.right - gap >= cw, left: box.left - gap >= cw,
    };
    const clampX = (x) => Math.min(vw - cw - 12, Math.max(12, x));
    const clampY = (y) => Math.min(vh - ch - 12, Math.max(12, y));
    let x;
    let y;
    if (fits.right) { x = box.right + gap; y = clampY(box.top); }
    else if (fits.left) { x = box.left - gap - cw; y = clampY(box.top); }
    else if (fits.below) { x = clampX(box.left); y = box.bottom + gap; }
    else if (fits.above) { x = clampX(box.left); y = box.top - gap - ch; }
    else { x = clampX(box.right - cw - 20); y = clampY(box.bottom - ch - 20); }
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    placeSelf(box, { left: x, top: y, right: x + cw, bottom: y + ch });
  }

  // the big portrait sits in whichever screen corner stays clear of the frame and the speech card
  let corner = '';
  function placeSelf(box, cardBox) {
    const w = self.offsetWidth;
    const h = self.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const m = 18;
    const corners = {
      bl: { left: m, top: vh - h - m }, br: { left: vw - w - m, top: vh - h - m },
      tl: { left: m, top: m }, tr: { left: vw - w - m, top: m },
    };
    const hits = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    const score = (k) => {
      const c = corners[k];
      const r = { left: c.left, top: c.top, right: c.left + w, bottom: c.top + h };
      const overlap = (hits(r, box) ? 2 : 0) + (hits(r, cardBox) ? 3 : 0);
      return overlap * 1e5 - Math.hypot(c.left + w / 2 - cx, c.top + h / 2 - cy) + (k === corner ? -40 : 0);
    };
    const best = Object.keys(corners).sort((a, b) => score(a) - score(b))[0];
    corner = best;
    self.style.left = `${corners[best].left}px`;
    self.style.top = `${corners[best].top}px`;
  }

  function type(line) {
    clearInterval(typing);
    speech?.stop();
    text.classList.remove('is-typing');
    if (reduceMotion()) { text.textContent = line; return; }
    speech = createMachineSpeech();
    let n = 0;
    text.textContent = '';
    text.classList.add('is-typing');
    typing = setInterval(() => {
      const characters = line.slice(n, n + 2);
      n += 2;
      text.textContent = line.slice(0, n);
      speech.tick(characters);
      if (n >= line.length) { clearInterval(typing); speech.stop(); text.classList.remove('is-typing'); }
    }, 22);
  }

  function show(next) {
    index = next;
    if (index >= steps.length) { finish(); return; }
    const step = steps[index];
    target = document.querySelector(step.target);
    dots.forEach((dot, i) => { dot.className = i < index ? 'done' : i === index ? 'now' : ''; });
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
    self.classList.remove('is-talk');
    void self.offsetWidth;
    self.classList.add('is-talk');
    go.textContent = index === steps.length - 1 ? 'Start ▸' : 'Learned ✓';
    card.classList.remove('is-in');
    void card.offsetWidth;
    card.classList.add('is-in');
    type(step.say);
    target?.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    go.focus({ preventScroll: true });
  }

  function finish() {
    clearInterval(typing);
    speech?.stop();
    cancelAnimationFrame(frame);
    document.removeEventListener('keydown', keys, true);
    root.classList.add('is-out');
    setTimeout(() => root.remove(), reduceMotion() ? 0 : 320);
    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    onDone?.();
  }

  // swallow the game's own shortcuts while training; Enter = learned, Esc = skip
  function keys(event) {
    if (event.key === 'Escape') { event.preventDefault(); finish(); }
    else if (event.key === 'Enter' && document.activeElement !== go && !event.target.closest?.('button')) { event.preventDefault(); show(index + 1); }
    else if (event.key !== 'Tab' && event.key !== 'Enter' && event.key !== ' ') { event.stopPropagation(); }
  }

  go.addEventListener('click', () => show(index + 1));
  root.querySelector('.tutor-skip').addEventListener('click', finish);
  document.addEventListener('keydown', keys, true);
  show(0);
  follow();
}
