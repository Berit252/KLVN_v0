// Quiet looping background music alongside synthesized interaction sounds.
let backgroundMusic;

export function installBackgroundMusic() {
  if (backgroundMusic) return;
  backgroundMusic = new Audio(new URL('./assets/bgm.wav?v=2', import.meta.url).href);
  backgroundMusic.loop = true;
  backgroundMusic.volume = .2;
  backgroundMusic.preload = 'metadata';

  // Start on user interaction to respect browser autoplay restrictions.
  const start = () => {
    if (document.hidden || !backgroundMusic.paused) return;
    backgroundMusic.play().catch(() => {});
  };
  document.addEventListener('click', start, true);
  document.addEventListener('keydown', start, true);
  let resumeWhenVisible = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resumeWhenVisible = !backgroundMusic.paused;
      backgroundMusic.pause();
    } else if (resumeWhenVisible) {
      start();
    }
  });
}

const tones = {
  tap: [[660, .045]], select: [[784, .035], [1047, .055]],
  open: [[392, .04], [587, .04], [784, .06]], close: [[587, .04], [294, .055]],
  up: [[523, .035], [784, .055]], down: [[784, .035], [523, .055]],
  clean: [[1568, .025], [1175, .025], [784, .045]],
  shell: [[330, .045], [494, .045], [659, .06]],
  signal: [[880, .025], [440, .025], [880, .05]],
  roll: [[262, .025], [392, .025], [330, .025], [523, .045]],
  confirm: [[523, .04], [659, .04], [1047, .075]],
  turn: [[262, .045], [392, .045], [523, .045], [784, .08]],
};
let context, master;
let installed = false;
const voices = new Set();

export function playClick(kind = 'tap', pan = 0, pitch = 1) {
  return playTones(tones[kind] || tones.tap, pan, pitch);
}

const feedback = {
  diceSuccess: [[523, .07], [659, .07], [784, .09], [1047, .18]],
  diceFailure: [[392, .11], [311, .12], [196, .22]],
  spoofSuccess: [[740, .035], [988, .035], [740, .035], [1175, .08], [1480, .15]],
  spoofFailure: [[185, .07], [196, .07], [185, .07], [131, .2]],
  lureSuccess: [[587, .05], [880, .07], [1175, .12]],
  lureFailure: [[440, .07], [330, .09], [220, .15]],
  // A hesitant double syllable, then an upward question inflection.
  humanPuzzled: [[174, .09], [155, .065], [0, .13], [196, .055], [220, .06], [277, .08], [349, .16]],
};

export function playFeedback(kind) {
  if (!feedback[kind]) return;
  return playTones(feedback[kind], 0, 1, .65, kind === 'humanPuzzled' ? 'triangle' : 'square');
}

function playTones(notes, pan = 0, pitch = 1, volume = .7, waveform = 'square') {
  try {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = .28;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    if (context.state === 'closed') return;
    // Limit overlap during rapid input.
    while (voices.size >= 4) {
      const oldest = voices.values().next().value;
      voices.delete(oldest);
      oldest.stop();
    }
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const panner = context.createStereoPanner?.();
    oscillator.type = waveform;
    oscillator.connect(envelope);
    if (panner) {
      panner.pan.value = Math.max(-.65, Math.min(.65, pan));
      envelope.connect(panner);
      panner.connect(master);
    } else envelope.connect(master);
    voices.add(oscillator);
    oscillator.onended = () => {
      voices.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
      panner?.disconnect();
    };
    let at = context.currentTime + .005;
    envelope.gain.setValueAtTime(0, context.currentTime);
    for (const [frequency, duration] of notes) {
      if (frequency === 0) {
        envelope.gain.setValueAtTime(0, at);
        at += duration;
        continue;
      }
      oscillator.frequency.setValueAtTime(frequency * pitch, at);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(volume, at + .003);
      envelope.gain.exponentialRampToValueAtTime(.001, at + duration);
      at += duration + .009;
    }
    oscillator.start(context.currentTime);
    oscillator.stop(at);
    return () => {
      if (!voices.delete(oscillator)) return;
      oscillator.stop();
    };
  } catch { /* Audio failure must not interrupt controls. */ }
}

// One voice profile per utterance, with small pitch and rhythm variations.
// The typewriter drives this directly so there is no independent audio timer.
export function createMachineSpeech() {
  const base = 190 + Math.random() * 65;
  const contour = [.0, .12, -.08, .2, .04, -.14];
  const offset = Math.floor(Math.random() * contour.length);
  let syllable = 0;
  let last = -Infinity;
  let stopTone;
  return {
    tick(characters) {
      const now = performance.now();
      if (!/[\p{L}\p{N}]/u.test(characters) || now - last < 60) return;
      last = now;
      stopTone?.();
      const pitch = 1 + contour[(syllable++ + offset) % contour.length] + (Math.random() - .5) * .08;
      const duration = .022 + Math.random() * .012;
      stopTone = playTones([[base * pitch, duration], [base * pitch * 1.48, .018]], 0, 1, .38);
    },
    stop() { stopTone?.(); stopTone = undefined; },
  };
}

const byId = {
  'previous-zone': 'down', 'next-zone': 'up',
  'compute-minus': 'down', 'compute-plus': 'up', undo: 'close',
  clean: 'clean', replace: 'shell', redirect: 'signal', suggest: 'signal',
  'signal-spoof': 'signal', 'signal-lure': 'signal', 'spoof-send': 'confirm',
  'shell-confirm': 'confirm', settle: 'turn', 'dice-roll': 'roll',
  'reg-go': 'confirm', 'fresh-start': 'confirm', 'reg-shuffle': 'roll',
  'fx-snap': 'select', 'fx-camera': 'open', 'modal-close': 'close',
  'help-open': 'open', 'records-open': 'open', 'report-open': 'open', 'final-log': 'open',
};

export function installClickSounds() {
  if (installed) return;
  installed = true;
  // Capture before handlers remove a button or change its disabled state.
  document.addEventListener('click', (event) => {
    const target = event.target.closest?.('button, [role="button"], a[href]');
    if (!target || target.matches(':disabled, [aria-disabled="true"]') || target.closest('[inert]')) return;
    // The overlapping faction diagram performs its own geometric hit test.
    if (target.matches('.nexus-node, .tutor-go')) return;
    let kind = byId[target.id] || 'tap';
    if (target.matches('.holo-close, .atlas-close, .tutor-skip')) kind = 'close';
    else if (target.matches('.shell-choice')) kind = 'shell';
    else if (target.matches('.atlas-cell, .atlas-pin, .nexus-node, [data-style]')) kind = 'select';
    if (target.hasAttribute('aria-expanded')) kind = target.getAttribute('aria-expanded') === 'true' ? 'close' : 'open';
    if (target.id === 'dice-roll' && target.textContent.trim() === 'OK') kind = 'close';
    const rect = target.getBoundingClientRect();
    let pan = ((rect.left + rect.width / 2) / Math.max(1, window.innerWidth) - .5) * .9;
    if (target.id === 'previous-zone') pan = -.6;
    if (target.id === 'next-zone') pan = .6;
    let pitch = 1;
    if (target.closest('#map-grid')) {
      kind = 'select';
      const sector = Number(target.textContent.trim());
      if (Number.isFinite(sector)) pitch = 2 ** ((sector - 1) / 24);
    }
    playClick(kind, pan, pitch);
  }, true);
}
