const TAU = Math.PI * 2;
const INK = '#16171b';
const SILVER = '#b8c9d4';
const WHITE = '#fbf9f6';
const STATES = {
  idle:    {accent: '#f3bce4', rim: '#a9c1ec', offset: [-2, 1], radius: 9, aperture: 0.32, travel: 4},
  scan:    {accent: '#c9f2df', rim: '#a4cae6', offset: [1, -3], radius: 11, aperture: 0.55, travel: 10},
  tune:    {accent: '#d7c4f4', rim: '#a6b8f3', offset: [6, 1], radius: 8, aperture: 0.40, travel: 14},
  clean:   {accent: '#cef0d6', rim: '#b4d4c5', offset: [-4, -2], radius: 12, aperture: 0.70, travel: 8},
  renew:   {accent: '#f7b8ea', rim: '#d0b8f0', offset: [-2, 4], radius: 12, aperture: 0.80, travel: 6},
  divert:  {accent: '#c1d5ff', rim: '#8aaeea', offset: [-7, 0], radius: 7, aperture: 0.61, travel: 16},
  uplink:  {accent: '#f7c9e8', rim: '#bac5ef', offset: [0, -5], radius: 8, aperture: 0.24, travel: 12},
  alert:   {accent: '#f382b7', rim: '#eab9d6', offset: [4, -5], radius: 7, aperture: 0.19, travel: 17},
  offline: {accent: '#c1c1c8', rim: '#8c8e9a', offset: [0, 0], radius: 5, aperture: 0.08, travel: 0}
};

export function createAvatar(canvas) {
  const ctx = canvas.getContext('2d', {alpha: true});
  if (!ctx) return {setMode() {}, dispose() {}};

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'idle';
  let changedAt = -10000;
  let previousFrame = -10000;
  let frame = 0;

  function trace(points, color, thickness = 0.75) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function rectangle(x, y, width, height, fill, border) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width, height);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 0.75;
      ctx.strokeRect(x, y, width, height);
    }
  }

  function disk(x, y, radius, fill, border) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function arc(x, y, radius, start, length, color, thickness = 0.75) {
    ctx.beginPath();
    ctx.arc(x, y, radius, start, start + length);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function draw(time) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
    const width = Math.round(bounds.width * ratio);
    const height = Math.round(bounds.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const scale = Math.min(width / 86, height / 76);
    ctx.setTransform(scale, 0, 0, scale, width / 2, height / 2);

    const state = STATES[mode];
    const animate = !preference.matches && mode !== 'offline';
    const seconds = animate ? time / 1000 : 0;
    const pulse = animate ? Math.exp(-Math.max(0, time - changedAt) / 260) : 0;
    const sweep = Math.sin(seconds * (mode === 'idle' ? 1.6 : 4));
    const angle = -Math.PI / 2 + (animate ? seconds * (mode === 'idle' ? 0.34 : 1.12) : -0.3);
    const [offsetX, offsetY] = state.offset;
    const x = -3 + offsetX + sweep * state.travel * 0.07;
    const y = offsetY - pulse * 2;
    const lens = state.radius + pulse * 1.5;

    trace([[-39, 20], [-28, 20], [-28, 30], [34, 30], [34, -23], [25, -23]], '#536172');
    trace([[-34, -8], [-34, -33], [15, -33], [15, -28]], '#536172');
    trace([[-38, -8], [-29, -8]], '#536172');
    trace([[29, 18], [40, 18]], '#536172');
    rectangle(-35.6, -34.6, 3.2, 3.2, WHITE, '#536172');
    rectangle(32.2, 28.2, 3.6, 3.6, state.accent, '#536172');
    rectangle(-39, 18.5, 3, 3, SILVER, '#536172');
    rectangle(31, 15.5, 6, 5, state.rim, '#536172');

    rectangle(-29, -25, 53, 50, state.rim, INK);
    rectangle(-25, -26, 50, 50, INK);
    for (const [pinX, pinY] of [[-21, -22], [17, -22], [-21, 17], [17, 17]]) {
      rectangle(pinX, pinY, 4, 4, '#747582');
    }

    disk(-2, 0, 18, SILVER);
    disk(-2, 0, 15, state.rim, INK);
    disk(x, y, lens, state.accent, INK);
    disk(x, y, Math.max(2.25, lens - 3.7), mode === 'offline' ? '#a0a0ab' : WHITE, INK);
    arc(-2, 0, 20, angle, TAU * state.aperture, state.accent, 1.24);
    arc(-2, 0, 19.4, angle + Math.PI, 0.76, '#f2edf8');

    const slide = (mode === 'divert' || mode === 'tune') ? 8 + sweep * 4 : -1 + sweep * 0.8;
    if (mode === 'divert') {
      trace([[-35, slide], [29, slide]], INK, 2.4);
      trace([[-35, slide], [29, slide]], state.accent, 1.2);
      rectangle(25, slide - 2.5, 5, 5, state.rim, INK);
    } else {
      trace([[slide, -34], [slide, 33]], INK, 2.4);
      trace([[slide, -34], [slide, 33]], state.accent, 1.2);
      rectangle(slide - 2.2, -29, 4.4, 4.4, state.rim, INK);
      rectangle(slide - 2.2, 22.2, 4.4, 4.4, SILVER, INK);
    }

    trace([[-12 + x, y], [-8 + x, y]], INK);
    trace([[8 + x, y], [12 + x, y]], INK);
    rectangle(x - 1.75, y - 1.75, 3.5, 3.5, INK);
    const receiverX = 32 + sweep * state.travel * 0.16;
    rectangle(receiverX - 2, -12, 4, 4, state.accent, INK);
    if (mode === 'alert' || mode === 'uplink') {
      rectangle(receiverX - 2, -5, 4, 4, state.accent, INK);
      trace([[receiverX, -8], [receiverX, -5]], INK);
    }
    previousFrame = time;
  }

  function animate(time) {
    if (time - previousFrame >= 30) draw(time);
    frame = window.requestAnimationFrame(animate);
  }

  function restart() {
    window.cancelAnimationFrame(frame);
    draw(performance.now());
    if (!preference.matches && mode !== 'offline') frame = window.requestAnimationFrame(animate);
  }

  const observer = new ResizeObserver(() => draw(performance.now()));
  observer.observe(canvas);
  preference.addEventListener('change', restart);
  restart();

  return {
    setMode(nextMode) {
      if (!Object.hasOwn(STATES, nextMode)) return;
      mode = nextMode;
      changedAt = performance.now();
      restart();
    },
    dispose() {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      preference.removeEventListener('change', restart);
    }
  };
}
