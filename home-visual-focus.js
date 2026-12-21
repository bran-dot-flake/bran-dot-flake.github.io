/* Only the wheel or article deck nearest the viewport center owns playback. */
(() => {
  'use strict';
  const visuals = [...document.querySelectorAll('[data-project-stack], [data-blog-deck]')];
  if (!visuals.length) return;
  let active = null, frame = null;
  function select(next) {
    if (active === next) return;
    // Pause the previous visual before giving the next one permission to move.
    if (active) active.dispatchEvent(new CustomEvent('portfolio:visual-focus', { detail: false }));
    active = next;
    if (active) active.dispatchEvent(new CustomEvent('portfolio:visual-focus', { detail: true }));
  }
  function update() {
    frame = null;
    let next = null, distance = Infinity;
    if (!document.hidden) {
      for (const visual of visuals) {
        const box = visual.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0 || box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) continue;
        const offset = Math.abs((box.top + box.bottom) / 2 - innerHeight / 2);
        if (offset < distance) { next = visual; distance = offset; }
      }
    }
    select(next);
  }
  function schedule() {
    if (frame === null) frame = requestAnimationFrame(update);
  }
  function inspect(event) {
    const visual = event.target.closest?.('[data-project-stack], [data-blog-deck]');
    if (visual && visuals.includes(visual) && !document.hidden) select(visual);
  }
  document.addEventListener('scroll', schedule, { passive: true, capture: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('pointerdown', inspect, { capture: true, passive: true });
  document.addEventListener('focusin', inspect);
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame = null; select(null); });
  window.addEventListener('pageshow', schedule);
  function start() {
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(schedule);
      visuals.forEach(visual => observer.observe(visual));
    }
    schedule();
  }
  // Deferred scripts register their listeners before this first selection.
  if (document.readyState === 'complete') start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
