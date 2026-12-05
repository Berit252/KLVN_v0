// CSS effects follow the plate's rendered-frame clock, not wall time.
export function prepareTurnAnimation(elements, className) {
  for (const el of elements) el.classList.remove(className);
  for (const el of elements) void el.offsetWidth;
  const previous = new Set(elements.flatMap(el => el.getAnimations({ subtree: true })));
  for (const el of elements) el.classList.add(className);
  const animations = elements.flatMap(el => el.getAnimations({ subtree: true }))
    .filter(animation => !previous.has(animation));
  for (const animation of animations) { animation.pause(); animation.currentTime = 0; }
  return {
    seek(milliseconds) { for (const animation of animations) animation.currentTime = milliseconds; },
    finish() {
      for (const animation of animations) animation.cancel();
      for (const el of elements) el.classList.remove(className);
    },
  };
}
