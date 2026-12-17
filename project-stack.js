/* Quick, eased moves between two long rests; hover opens the project layers. */
(() => {
  'use strict';
  const visual = document.querySelector('[data-project-stack]');
  if (!visual) return;
  const layers = [...visual.querySelectorAll('[data-stack-layer]')];
  const pause = visual.querySelector('[data-stack-pause]');
  const scene = visual.querySelector('.stack-scene');
  const selectors = [...visual.querySelectorAll('[data-stack-select]')];
  const tooltip = visual.querySelector('.stack-tooltip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.body.append(tooltip);
  let paused = reduced.matches, visible = false, held = false, pointer = null;
  const CLOSED = 22, OPEN = 100, CYCLE = 8000, OPEN_REST = 3200;
  let elapsed = reduced.matches ? OPEN_REST : 0, previous = null, frame = null;
  let gap = reduced.matches ? OPEN : CLOSED, move = null, counted = false, activeLayer = null;
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  function openness(t) {
    if (t < .3 || t >= .9) return 0;
    if (t < .4) return ease((t - .3) / .1);
    if (t < .8) return 1;
    return 1 - ease((t - .8) / .1);
  }
  function moveTo(target) {
    move = reduced.matches || Math.abs(target - gap) < .03 ? null : { from: gap, to: target, time: 0 };
    if (!move) gap = target;
  }
  function focusedLayer() {
    const focused = document.activeElement;
    return focused?.matches('[data-stack-layer]:focus-visible') && visual.contains(focused) ? focused : null;
  }
  function draw() {
    layers.forEach(layer => {
      const i = Number(layer.dataset.stackLayer);
      layer.setAttribute('transform', `translate(0 ${(232 + (i - 1.5) * gap - 82).toFixed(2)})`);
      const wave = (elapsed % CYCLE - (3300 + (3 - i) * 530)) / 850;
      const glow = wave > 0 && wave < 1 ? Math.sin(wave * Math.PI) : 0;
      layer.style.setProperty('--stack-glow', glow.toFixed(3));
    });
    const stage = gap >= (OPEN + CLOSED) / 2 ? 1 : 0;
    visual.dataset.stackState = stage ? 'open' : 'closed';
    selectors.forEach((button, i) => button.setAttribute('aria-pressed', String(i === stage)));
  }
  function tick(now) {
    frame = null;
    const dt = previous === null ? 0 : Math.min(64, now - previous);
    previous = now;
    if (move) {
      move.time = Math.min(550, move.time + dt);
      gap = move.from + (move.to - move.from) * ease(move.time / 550);
      if (move.time === 550) move = null;
    } else if (!paused && !held) {
      elapsed += dt;
      gap = CLOSED + openness(elapsed % CYCLE / CYCLE) * (OPEN - CLOSED);
    }
    draw();
    if (held) {
      const hit = pointer && document.elementFromPoint(pointer.x, pointer.y);
      const layer = hit?.closest('[data-stack-layer]') || focusedLayer();
      highlight(layer && visual.contains(layer) ? layer : null);
    }
    if (visible && !document.hidden && ((!paused && !held) || move)) frame = requestAnimationFrame(tick);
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
    if (layer !== activeLayer) {
      layers.forEach(item => item.classList.toggle('is-active', item === layer));
      activeLayer = layer;
      if (layer) {
        tooltip.querySelector('strong').textContent = layer.dataset.layerTitle;
        tooltip.querySelector('span').textContent = layer.dataset.layerDetail;
        tooltip.style.setProperty('--layer-color', getComputedStyle(layer).getPropertyValue('--layer-color'));
      }
    }
    tooltip.hidden = !layer;
    if (!layer) return;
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
    const focused = focusedLayer();
    const nextHeld = !!(hit && scene.contains(hit)) || !!focused;
    if (held !== nextHeld) {
      held = nextHeld;
      if (held) moveTo(OPEN);
      else elapsed = OPEN_REST;
      sync();
    }
    const layer = hit?.closest('[data-stack-layer]') || focused;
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
  // Mouse inspection must not move keyboard focus to SVG layers or flash a focus ring.
  scene.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-stack-layer]')) event.preventDefault();
  });
  visual.addEventListener('keydown', event => { if (event.key === 'Escape') highlight(null); });
  pause.hidden = false;
  visual.querySelector('.skills-selectors').hidden = false;
  selectors.forEach((button, i) => button.addEventListener('click', () => {
    elapsed = i ? OPEN_REST : 0;
    moveTo(i ? OPEN : CLOSED);
    sync();
  }));
  pause.addEventListener('click', () => {
    paused = !paused;
    move = null;
    if (!paused && !held) moveTo(CLOSED + openness(elapsed % CYCLE / CYCLE) * (OPEN - CLOSED));
    sync();
  });
  reduced.addEventListener('change', () => {
    paused = reduced.matches; elapsed = OPEN_REST; gap = OPEN; move = null; draw(); sync();
  });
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
