/* A slow project cycle; labels stay upright as the arrows turn. */
(() => {
  'use strict';
  const visual = document.querySelector('[data-project-stack]');
  if (!visual) return;
  const scene = visual.querySelector('.cycle-scene');
  const rotor = visual.querySelector('.cycle-rotor');
  const steps = [...visual.querySelectorAll('[data-cycle-step]')];
  const selectors = [...visual.querySelectorAll('[data-cycle-select]')];
  const pause = visual.querySelector('[data-stack-pause]');
  const tooltip = visual.querySelector('.stack-tooltip');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.body.append(tooltip);
  let angle = 0, previous = null, frame = null, turn = null, pointer = null;
  let paused = reduced.matches, held = false, visible = false, counted = false, activeStep = null, currentStage = -1;
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  function draw() {
    rotor.setAttribute('transform', `translate(300 235) rotate(${angle.toFixed(3)})`);
    steps.forEach((step, i) => {
      step.querySelector('.cycle-label').setAttribute('transform', `translate(0 -126) rotate(${(-angle - i * 90).toFixed(3)})`);
    });
    const stage = ((Math.round(-angle / 90) % 4) + 4) % 4;
    if (stage !== currentStage) {
      selectors.forEach((button, i) => button.setAttribute('aria-pressed', String(i === stage)));
      visual.style.setProperty('--skill-color', ['var(--cyan)', 'var(--accent)', 'var(--amber)', 'var(--pink)'][stage]);
      currentStage = stage;
    }
  }
  function tick(now) {
    frame = null;
    const dt = previous === null ? 0 : Math.min(64, now - previous);
    previous = now;
    if (turn) {
      turn.time = Math.min(650, turn.time + dt);
      angle = turn.from + (turn.to - turn.from) * ease(turn.time / 650);
      if (turn.time === 650) turn = null;
    } else if (!paused && !held) angle = (angle + dt * 360 / 48000) % 360;
    draw();
    if (visible && !document.hidden && ((!paused && !held) || turn)) frame = requestAnimationFrame(tick);
    else previous = null;
  }
  function sync() {
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Resume project cycle rotation' : 'Pause project cycle rotation');
    pause.title = pause.getAttribute('aria-label');
    pause.classList.toggle('is-paused', paused);
    cancelAnimationFrame(frame); frame = null; previous = null;
    if (visible && !document.hidden && ((!paused && !held) || turn)) frame = requestAnimationFrame(tick);
  }
  function focusedStep() {
    const focused = document.activeElement;
    return focused?.matches('[data-cycle-step]:focus-visible') && visual.contains(focused) ? focused : null;
  }
  function highlight(step) {
    if (step !== activeStep) {
      steps.forEach(item => item.classList.toggle('is-active', item === step));
      activeStep = step;
      if (step) {
        tooltip.querySelector('strong').textContent = step.dataset.layerTitle;
        tooltip.querySelector('span').textContent = step.dataset.layerDetail;
        tooltip.style.setProperty('--layer-color', getComputedStyle(step).getPropertyValue('--layer-color'));
      }
    }
    tooltip.hidden = !step;
    if (!step) return;
    const rect = step.getBoundingClientRect(), box = tooltip.getBoundingClientRect();
    const atPointer = pointer && step.contains(document.elementFromPoint(pointer.x, pointer.y));
    const x = atPointer ? pointer.x : rect.left + rect.width / 2;
    const y = atPointer ? pointer.y : rect.top + rect.height / 2;
    tooltip.style.left = `${Math.max(8, Math.min(x + 18, innerWidth - box.width - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(y + 18, innerHeight - box.height - 8))}px`;
  }
  function hitTest() {
    const hit = pointer && document.elementFromPoint(pointer.x, pointer.y);
    const focused = focusedStep();
    const nextHeld = !!(hit && scene.contains(hit)) || !!focused;
    if (nextHeld !== held) { held = nextHeld; sync(); }
    const step = hit?.closest('[data-cycle-step]') || focused;
    highlight(step && visual.contains(step) ? step : null);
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
  scene.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-cycle-step]')) event.preventDefault();
  });
  visual.addEventListener('keydown', event => { if (event.key === 'Escape') highlight(null); });
  selectors.forEach((button, i) => button.addEventListener('click', () => {
    const delta = ((-i * 90 - angle) % 360 + 540) % 360 - 180;
    if (reduced.matches) { angle += delta; draw(); }
    else turn = { from: angle, to: angle + delta, time: 0 };
    sync();
  }));
  pause.hidden = false;
  visual.querySelector('.skills-selectors').hidden = false;
  pause.addEventListener('click', () => { paused = !paused; turn = null; sync(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; turn = null; sync(); });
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
    } catch (_) { /* Keep the published count when offline. */ }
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
