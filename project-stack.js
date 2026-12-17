/* The stack breathes in place; its caption counts the published project cards. */
(() => {
  'use strict';
  const visual = document.querySelector('[data-project-stack]');
  if (!visual) return;
  const layers = [...visual.querySelectorAll('[data-stack-layer]')];
  const pause = visual.querySelector('[data-stack-pause]');
  const tooltip = visual.querySelector('.stack-tooltip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.body.append(tooltip);
  let paused = reduced.matches, visible = false, held = false, pointer = null;
  let elapsed = 0, previous = null, frame = null, gap = reduced.matches ? 100 : 22, lastPaint = 0, counted = false;
  let frozenGap = gap;
  const ease = t => t * t * (3 - 2 * t);
  function openness(t) {
    if (t < .1 || t > .9) return 0;
    if (t < .38) return ease((t - .1) / .28);
    if (t < .62) return 1;
    return 1 - ease((t - .62) / .28);
  }
  function draw() {
    const phase = elapsed % 8000 / 8000;
    layers.forEach(layer => {
      const i = Number(layer.dataset.stackLayer);
      layer.setAttribute('transform', `translate(0 ${(232 + (i - 1.5) * gap - 82).toFixed(2)})`);
      const wave = (phase - (.2 + (3 - i) * .095)) / .19;
      const glow = wave > 0 && wave < 1 ? Math.sin(wave * Math.PI) : 0;
      layer.style.setProperty('--stack-glow', glow.toFixed(3));
    });
  }
  function tick(now) {
    frame = null;
    const dt = previous === null ? 0 : Math.min(64, now - previous);
    previous = now;
    if (!paused && !held) elapsed += dt;
    const target = held ? 100 : paused ? frozenGap : 22 + openness(elapsed % 8000 / 8000) * 78;
    gap += (target - gap) * (1 - Math.exp(-dt / 130));
    if (Math.abs(target - gap) < .03) gap = target;
    if (now - lastPaint > 1000 / 30) {
      draw(); lastPaint = now;
      if (pointer && held) {
        const hit = document.elementFromPoint(pointer.x, pointer.y);
        const focused = document.activeElement?.closest('[data-stack-layer]');
        const layer = hit?.closest('[data-stack-layer]') || (focused && visual.contains(focused) ? focused : null);
        highlight(layer && visual.contains(layer) ? layer : null);
      }
    }
    if (visible && !document.hidden && (!paused || Math.abs(target - gap) > .03)) frame = requestAnimationFrame(tick);
    else previous = null;
  }
  function sync() {
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Resume project stack animation' : 'Pause project stack animation');
    pause.title = pause.getAttribute('aria-label');
    pause.classList.toggle('is-paused', paused);
    cancelAnimationFrame(frame); frame = null; previous = null;
    if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function highlight(layer) {
    layers.forEach(item => item.classList.toggle('is-active', item === layer));
    tooltip.hidden = !layer;
    if (!layer) return;
    tooltip.querySelector('strong').textContent = layer.dataset.layerTitle;
    tooltip.querySelector('span').textContent = layer.dataset.layerDetail;
    const rect = layer.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    const atPointer = pointer && layer.contains(document.elementFromPoint(pointer.x, pointer.y));
    const x = atPointer ? pointer.x : rect.left + rect.width / 2;
    const y = atPointer ? pointer.y : rect.top + rect.height / 2;
    tooltip.style.left = `${Math.max(8, Math.min(x + 18, innerWidth - box.width - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(y + 18, innerHeight - box.height - 8))}px`;
  }
  function hitTest() {
    const hit = pointer ? document.elementFromPoint(pointer.x, pointer.y) : null;
    const focusedLayer = document.activeElement?.closest('[data-stack-layer]');
    const focus = !!(focusedLayer && visual.contains(focusedLayer));
    const nextHeld = !!(hit && visual.contains(hit)) || focus;
    if (held !== nextHeld) { held = nextHeld; sync(); }
    const layer = hit?.closest('[data-stack-layer]') || (focus ? focusedLayer : null);
    highlight(layer && visual.contains(layer) ? layer : null);
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY }; hitTest();
  }, { passive: true });
  document.addEventListener('scroll', hitTest, { passive: true, capture: true });
  window.addEventListener('resize', hitTest);
  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) { pointer = null; hitTest(); }
  });
  visual.addEventListener('focusin', hitTest);
  visual.addEventListener('focusout', () => requestAnimationFrame(hitTest));
  visual.addEventListener('keydown', event => { if (event.key === 'Escape') highlight(null); });
  pause.hidden = false;
  pause.addEventListener('click', () => {
    if (!paused) frozenGap = gap;
    paused = !paused; sync();
  });
  reduced.addEventListener('change', () => { paused = reduced.matches; frozenGap = gap = 100; draw(); sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame = null; tooltip.hidden = true; });
  window.addEventListener('pageshow', sync);
  async function countProjects() {
    if (counted) return;
    counted = true;
    try {
      const response = await fetch(new URL('projects.html', document.baseURI), { cache: 'no-cache' });
      if (!response.ok) return;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const count = page.querySelectorAll('.work-grid > .work-card:not([hidden])').length;
      if (!count) return;
      visual.querySelector('[data-project-count]').textContent = count;
      visual.querySelector('[data-project-count-label]').textContent = count === 1 ? 'project' : 'projects';
    } catch (_) { /* Keep the published HTML count when offline. */ }
  }
  draw();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) countProjects();
      sync();
    }).observe(visual);
  } else { visible = true; countProjects(); sync(); }
})();
