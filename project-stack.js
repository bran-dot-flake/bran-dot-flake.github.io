/* The project cycle turns beneath upright labels and a fixed, connected callout. */
(() => {
  'use strict';
  const visual = document.querySelector('[data-project-stack]');
  if (!visual) return;
  const scene = visual.querySelector('.cycle-scene');
  const rotor = visual.querySelector('.cycle-rotor');
  const stage = visual.querySelector('.cycle-stage');
  const callout = visual.querySelector('[data-cycle-callout]');
  const leader = visual.querySelector('.cycle-leader');
  const steps = [...visual.querySelectorAll('[data-cycle-step]')];
  const heads = [...visual.querySelectorAll('[data-cycle-head]')];
  const selectors = [...visual.querySelectorAll('[data-cycle-select]')];
  const pause = visual.querySelector('[data-stack-pause]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const details = ['Problem · tools · approach', 'Code · connect · automate', 'Validate · inspect · verify', 'Document · improve · repeat'];
  let angle = 0, previous = null, frame = null, turn = null, pointer = null;
  let paused = reduced.matches, held = false, visible = false, counted = false, activeStep = null, currentStage = -1;
  let layout = null;
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  function draw() {
    rotor.setAttribute('transform', `translate(350 255) rotate(${angle.toFixed(3)})`);
    steps.forEach((step, i) => {
      step.querySelector('.cycle-label').setAttribute('transform', `translate(0 -150) rotate(${(-angle - i * 90).toFixed(3)})`);
    });
    const selected = activeStep ? Number(activeStep.dataset.cycleStep) : turn ? turn.stage : ((Math.round(-angle / 90) % 4) + 4) % 4;
    if (selected !== currentStage) {
      selectors.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
      steps.forEach((step, i) => step.classList.toggle('is-active', i === selected));
      heads.forEach((head, i) => head.classList.toggle('is-active', i === selected));
      visual.style.setProperty('--skill-color', ['var(--cyan)', 'var(--accent)', 'var(--amber)', 'var(--pink)'][selected]);
      callout.querySelector('[data-cycle-title]').textContent = steps[selected].dataset.layerTitle;
      callout.querySelector('[data-cycle-detail]').textContent = details[selected];
      currentStage = selected;
    }
    drawLeader();
  }
  function drawLeader() {
    if (!layout || currentStage < 0) return;
    const scale = Math.min(layout.width / 600, layout.height / 470);
    const theta = (-112 + currentStage * 90 + angle) * Math.PI / 180;
    const x = (layout.width - 600 * scale) / 2 + (350 + 155 * Math.cos(theta)) * scale;
    const y = (layout.height - 470 * scale) / 2 + (255 + 155 * Math.sin(theta)) * scale;
    leader.querySelector('path').setAttribute('d', `M${layout.x} ${layout.y}L${layout.x + 17} ${layout.y + 17}L${x.toFixed(2)} ${y.toFixed(2)}`);
    leader.querySelector('circle').setAttribute('cx', x.toFixed(2));
    leader.querySelector('circle').setAttribute('cy', y.toFixed(2));
  }
  function updateLayout() {
    const box = stage.getBoundingClientRect(), label = callout.getBoundingClientRect();
    layout = { width: box.width, height: box.height, x: label.right - box.left - 10, y: label.bottom - box.top - 2 };
    leader.setAttribute('viewBox', `0 0 ${Math.max(1, box.width)} ${Math.max(1, box.height)}`);
    drawLeader();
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
  function hitTest() {
    const hit = pointer && document.elementFromPoint(pointer.x, pointer.y);
    const focused = focusedStep();
    const nextHeld = !!(hit && scene.contains(hit)) || !!focused;
    if (nextHeld !== held) { held = nextHeld; sync(); }
    const surface = hit?.closest('[data-cycle-step],[data-cycle-head]');
    const step = surface && visual.contains(surface) ? steps[Number(surface.dataset.cycleStep ?? surface.dataset.cycleHead)] : focused;
    if (activeStep !== step) { activeStep = step; draw(); }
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
    if (event.target.closest('[data-cycle-step],[data-cycle-head]')) event.preventDefault();
  });
  visual.addEventListener('keydown', event => { if (event.key === 'Escape') { activeStep = null; draw(); } });
  selectors.forEach((button, i) => button.addEventListener('click', () => {
    const delta = ((-i * 90 - angle) % 360 + 540) % 360 - 180;
    if (reduced.matches) { angle += delta; draw(); }
    else turn = { from: angle, to: angle + delta, time: 0, stage: i };
    draw();
    sync();
  }));
  pause.hidden = false;
  visual.querySelector('.skills-selectors').hidden = false;
  pause.addEventListener('click', () => { paused = !paused; turn = null; sync(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; turn = null; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame = null; });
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
  updateLayout();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(updateLayout);
    observer.observe(stage); observer.observe(callout);
  } else window.addEventListener('resize', updateLayout);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) countProjects();
      sync();
    }).observe(visual);
  } else { visible = true; countProjects(); sync(); }
})();
