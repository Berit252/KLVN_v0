import { playFeedback } from './sound.js';
import { puzzledArt } from './signal-art.js';

let clearPrevious;

// Feedback lives on the observation plate, after the minigame has closed.
export function showInfluenceFeedback(viewport, mode, sector) {
  clearPrevious?.();
  const lure = mode === 'lure';
  const root = document.createElement('div');
  root.className = `influence-feedback ${lure ? 'is-lure' : 'is-spoof'}`;
  root.innerHTML = `<svg class="influence-wave" viewBox="0 0 400 400" aria-hidden="true">
    <g fill="none" stroke="currentColor"><circle cx="200" cy="200" r="74"/><circle cx="200" cy="200" r="115" stroke-dasharray="3 9"/><circle cx="200" cy="200" r="158" stroke-dasharray="28 8 3 8"/>
    <path d="M200 22v30m0 296v30M22 200h30m296 0h30M80 90l25 25m190 170 25 25M80 310l25-25m190-170 25-25"/></g>
    <path class="influence-route" d="${lure ? 'M355 70Q270 40 225 150L200 200m-4-27 4 27 27-9' : 'M200 200Q255 245 330 100m-25 10 25-10 0 27'}" fill="none" stroke="currentColor" stroke-width="3"/>
    <g fill="currentColor"><rect x="194" y="194" width="12" height="12"/><rect x="78" y="85" width="5" height="5"/><rect x="315" y="308" width="5" height="5"/></g>
    </svg><div class="influence-stamp" role="status"><small>${sector} / SIGNAL ACCEPTED</small><b>${lure ? 'SCHOOL RESPONDING' : 'VESSEL DIVERTED'}</b><span>${lure ? 'BEACON → INBOUND' : 'COURSE → OPEN SEA'}</span></div>`;
  viewport.append(root);
  const chip = viewport.querySelector('.env-chip');
  chip?.classList.add('influence-active');
  let stopped = false;
  let stopSound;
  let questionTimer;
  let removalTimer;
  let frame;
  const cleanup = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    clearTimeout(questionTimer);
    clearTimeout(removalTimer);
    stopSound?.();
    root.remove();
    chip?.classList.remove('influence-active');
    if (clearPrevious === cleanup) clearPrevious = undefined;
  };
  clearPrevious = cleanup;
  // Let the closed dialog and the new feedback reach the screen first.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (stopped) return;
      stopSound = playFeedback(lure ? 'lureSuccess' : 'spoofSuccess');
      if (!lure) questionTimer = setTimeout(() => {
        if (stopped) return;
        root.insertAdjacentHTML('beforeend', puzzledArt());
        stopSound = playFeedback('humanPuzzled');
      }, 650);
      removalTimer = setTimeout(cleanup, 3200);
    });
  });
  return cleanup;
}
