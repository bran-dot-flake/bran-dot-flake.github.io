/* Published field notes, shuffled one card at a time inside a fixed-size stage. */
(() => {
  'use strict';
  const visual = document.querySelector('[data-blog-deck]');
  if (!visual) return;
  const pile = visual.querySelector('.deck-pile');
  const pause = visual.querySelector('[data-deck-pause]');
  const selectorBar = visual.querySelector('[data-deck-selectors]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let cards = [...pile.querySelectorAll('.deck-sheet')];
  if (!cards.length) return;
  const template = cards[0].cloneNode(true);
  let selectors = [], index = 0, timer = null, pointer = null, animations = [], token = 0;
  let paused = reduced.matches, held = false, visible = false, inFocus = false, animating = false, manualTransfer = false;
  let fetched = false, pendingRecords = null, transferTarget = 0;
  const poses = ['none', 'translate(10px,8px) rotate(4.5deg) scale(.97)', 'translate(-10px,10px) rotate(-5deg) scale(.94)'];
  function orderFrom(start) { return cards.map((_, offset) => (start + offset) % cards.length); }
  function selectDot(selected) {
    selectors.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === selected));
      button.disabled = animating;
    });
  }
  function paintHover() {
    const hit = pointer && document.elementFromPoint(pointer.x, pointer.y);
    cards.forEach(card => card.classList.toggle('is-inspected', card === hit?.closest('.deck-sheet') && card.dataset.depth === '0'));
  }
  function render(order = orderFrom(index)) {
    order.forEach((cardIndex, depth) => {
      const card = cards[cardIndex];
      card.dataset.depth = String(depth);
      card.classList.toggle('is-away', depth > 2);
      card.inert = depth !== 0;
      card.tabIndex = depth === 0 ? 0 : -1;
      if (depth === 0) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden', 'true');
      const img = card.querySelector('img');
      if (depth <= 3 && !img.getAttribute('src')) img.src = img.dataset.src;
      card.querySelector('[data-sheet-index]').textContent = `${String(cardIndex + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    });
    visual.querySelector('[data-article-count]').textContent = cards.length;
    visual.querySelector('[data-article-count-label]').textContent = cards.length === 1 ? 'article' : 'articles';
    selectDot(index); paintHover();
  }
  function sync() {
    clearTimeout(timer); timer = null;
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Resume article deck' : 'Pause article deck');
    pause.title = pause.getAttribute('aria-label');
    pause.classList.toggle('is-paused', paused);
    const canMove = visible && inFocus && !document.hidden && (!paused || manualTransfer);
    animations.forEach(animation => canMove ? animation.play() : animation.pause());
    if (canMove && !paused && !held && !animating && cards.length > 1) timer = setTimeout(() => advance((index + 1) % cards.length), 5800);
  }
  function finish(target, expectedToken) {
    if (expectedToken !== token) return;
    token++;
    index = target; animating = false; manualTransfer = false;
    render();
    animations.forEach(animation => animation.cancel()); animations = [];
    pile.classList.remove('is-turning'); pile.removeAttribute('aria-busy');
    paintHover();
    if (pendingRecords && !held) { const records = pendingRecords; pendingRecords = null; replaceArticles(records); }
    sync();
  }
  function advance(target, manual = false) {
    clearTimeout(timer); timer = null;
    if (animating || target < 0 || target >= cards.length) return;
    if (target === index) { sync(); return; }
    if (reduced.matches || typeof cards[0].animate !== 'function') { index = target; render(); sync(); return; }
    const order = [index, target, ...orderFrom((target + 1) % cards.length).filter(i => i !== index && i !== target)];
    render(order);
    animating = true; manualTransfer = manual; transferTarget = target;
    const thisToken = ++token;
    pile.classList.add('is-turning'); pile.setAttribute('aria-busy', 'true');
    selectDot(target);
    const timing = { duration: 950, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' };
    animations = [cards[order[0]].animate([
      { transform: poses[0], opacity: 1, zIndex: '5', offset: 0 },
      { transform: 'translate(70px,-12px) rotate(9deg) scale(1.015)', opacity: 1, zIndex: '5', offset: .43 },
      { transform: 'translate(72px,7px) rotate(9deg) scale(.97)', opacity: 1, zIndex: '1', offset: .58 },
      { transform: poses[2], opacity: .65, zIndex: '1', offset: 1 },
    ], timing)];
    if (order[1] !== undefined) animations.push(cards[order[1]].animate([
      { transform: poses[1], opacity: .8, zIndex: '4' },
      { transform: poses[0], opacity: 1, zIndex: '4' },
    ], timing));
    if (order[2] !== undefined) animations.push(cards[order[2]].animate([
      { transform: poses[2], opacity: .65, zIndex: '3' },
      { transform: poses[1], opacity: .8, zIndex: '3' },
    ], timing));
    if (order[3] !== undefined) animations.push(cards[order[3]].animate([
      { transform: poses[2], opacity: 0, visibility: 'visible', zIndex: '2' },
      { transform: poses[2], opacity: .65, visibility: 'visible', zIndex: '2' },
    ], timing));
    Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(() => finish(target, thisToken));
    sync();
  }
  function buildSelectors() {
    selectorBar.replaceChildren();
    selectors = cards.map((card, i) => {
      const button = document.createElement('button');
      const title = card.querySelector('h3').textContent;
      button.type = 'button'; button.className = 'skills-dot';
      button.dataset.articleSelect = String(i);
      button.setAttribute('aria-label', `Show ${title}`); button.title = title;
      button.addEventListener('click', () => advance(i, true));
      selectorBar.append(button); return button;
    });
  }
  function hitTest() {
    const hit = pointer && document.elementFromPoint(pointer.x, pointer.y);
    const focused = document.activeElement;
    const nextHeld = !!(hit && visual.contains(hit)) || !!(focused && visual.contains(focused) && focused.matches('.deck-sheet:focus-visible'));
    paintHover();
    if (nextHeld !== held) {
      held = nextHeld;
      if (!held && pendingRecords && !animating) { const records = pendingRecords; pendingRecords = null; replaceArticles(records); }
      sync();
    }
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY }; hitTest();
  }, { passive: true });
  document.addEventListener('scroll', hitTest, { passive: true, capture: true });
  document.addEventListener('pointerout', event => { if (!event.relatedTarget) { pointer = null; hitTest(); } });
  window.addEventListener('resize', hitTest);
  visual.addEventListener('focusin', hitTest);
  visual.addEventListener('focusout', () => requestAnimationFrame(hitTest));
  pause.addEventListener('click', () => { paused = !paused; if (paused) manualTransfer = false; sync(); });
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    if (reduced.matches && animating) finish(transferTarget, token);
    sync();
  });
  visual.addEventListener('portfolio:visual-focus', event => { inFocus = event.detail; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { clearTimeout(timer); if (animating) finish(transferTarget, token); clearTimeout(timer); });
  window.addEventListener('pageshow', sync);
  function replaceArticles(records) {
    const oldId = cards[index]?.dataset.articleId;
    cards = records.map(record => {
      const card = template.cloneNode(true);
      card.dataset.articleId = record.id;
      card.href = record.url;
      card.setAttribute('aria-label', `Read ${record.title} (opens in a new tab)`);
      card.querySelector('h3').textContent = record.title;
      card.querySelector('.deck-sheet-category').textContent = record.category;
      const img = card.querySelector('img'); img.removeAttribute('src'); img.dataset.src = record.image;
      return card;
    });
    index = Math.max(0, records.findIndex(record => record.id === oldId));
    pile.replaceChildren(...cards); buildSelectors(); render();
  }
  async function refreshArticles() {
    if (fetched) return;
    fetched = true;
    try {
      const response = await fetch(new URL('blogs.html', document.baseURI), { cache: 'no-cache' });
      if (!response.ok) return;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const records = [...page.querySelectorAll('.work-grid > .work-card:not([hidden])')].map(card => {
        const link = card.querySelector('h2 a'), img = card.querySelector('.card-image img');
        if (!link || !img) return null;
        const url = new URL(link.getAttribute('href'), response.url), image = new URL(img.getAttribute('src'), response.url);
        if (!['http:', 'https:'].includes(url.protocol) || !['http:', 'https:'].includes(image.protocol)) return null;
        return { id: card.id, title: link.textContent.trim(), category: card.dataset.topicGroup || card.querySelector('.card-category')?.textContent.trim() || 'Field notes', url: url.href, image: image.href };
      }).filter(Boolean);
      if (!records.length) return;
      const same = records.length === cards.length && records.every((record, i) => record.id === cards[i].dataset.articleId && record.title === cards[i].querySelector('h3').textContent && record.url === cards[i].href && record.image === new URL(cards[i].querySelector('img').dataset.src, document.baseURI).href);
      if (same) return;
      if (held || animating) pendingRecords = records;
      else { replaceArticles(records); sync(); }
    } catch (_) { /* The published HTML remains a complete, clickable fallback. */ }
  }
  buildSelectors(); render();
  pause.hidden = false; selectorBar.hidden = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) refreshArticles();
      sync();
    }).observe(visual);
  } else { visible = true; refreshArticles(); sync(); }
})();
