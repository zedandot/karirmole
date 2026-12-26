export const $ = id => document.getElementById(id);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function formatRich(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

// Jump-free pixel RPG typewriter text reveal with optional retro speech blip callback.
export function createReveal(el, rawText, speedMode, onComplete, onStep) {
  el.setAttribute('aria-label', String(rawText || '').replace(/\*+/g, ''));
  el.innerHTML = formatRich(rawText);
  if (speedMode === 'instant' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    onComplete?.();
    return { done: () => true, finish: () => {} };
  }
  const chars = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const str = node.nodeValue;
    if (!str) continue;
    const frag = document.createDocumentFragment();
    for (const ch of str) {
      const sp = document.createElement('span');
      sp.textContent = ch;
      sp.setAttribute('aria-hidden', 'true');
      sp.style.visibility = 'hidden';
      chars.push(sp);
      frag.appendChild(sp);
    }
    node.parentNode.replaceChild(frag, node);
  }
  const cps = speedMode === 'fast' ? 145 : 68;
  let shown = 0;
  let prevInt = 0;
  let finished = chars.length === 0;
  let last = performance.now();
  let raf = 0;

  function step(now) {
    if (finished) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
    last = now;
    shown = Math.min(chars.length, shown + dt * cps);
    const n = Math.max(0, Math.min(chars.length, Math.floor(shown)));
    for (let i = prevInt; i < n; i++) {
      const sp = chars[i];
      if (!sp) continue;
      sp.style.visibility = 'visible';
      if (onStep && i % 4 === 0 && sp.textContent.trim()) onStep(sp.textContent);
    }
    prevInt = Math.max(prevInt, n);
    if (n >= chars.length) {
      finished = true;
      onComplete?.();
    } else {
      raf = requestAnimationFrame(step);
    }
  }
  if (!finished) raf = requestAnimationFrame(step);
  else onComplete?.();

  return {
    done: () => finished,
    finish: () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      for (const sp of chars) sp.style.visibility = 'visible';
      onComplete?.();
    },
  };
}

// Authentic 16x16 Pixel-Art Icons (pure crispEdges pixel blocks, always aria-hidden).
const PIXEL_ICONS = {
  shirt: '<rect x="5" y="2" width="6" height="2"/><rect x="3" y="3" width="2" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="1" y="4" width="3" height="4"/><rect x="12" y="4" width="3" height="4"/><rect x="4" y="4" width="8" height="10"/><rect x="6" y="4" width="4" height="2" fill="#0d0f15"/>',
  table: '<rect x="2" y="10" width="3" height="4"/><rect x="6" y="6" width="4" height="8"/><rect x="11" y="8" width="3" height="6"/><rect x="1" y="14" width="14" height="1"/><rect x="7" y="3" width="2" height="2"/>',
  book: '<rect x="2" y="2" width="10" height="12"/><rect x="12" y="4" width="2" height="10"/><rect x="4" y="4" width="6" height="2" fill="#0d0f15"/><rect x="4" y="8" width="6" height="1" fill="#0d0f15"/><rect x="4" y="10" width="4" height="1" fill="#0d0f15"/>',
  log: '<rect x="3" y="2" width="10" height="12"/><rect x="5" y="4" width="6" height="2" fill="#0d0f15"/><rect x="5" y="7" width="6" height="1" fill="#0d0f15"/><rect x="5" y="9" width="5" height="1" fill="#0d0f15"/><rect x="5" y="11" width="3" height="1" fill="#0d0f15"/>',
  cam: '<rect x="1" y="5" width="9" height="7"/><rect x="3" y="3" width="5" height="2"/><rect x="10" y="7" width="2" height="3"/><rect x="12" y="6" width="3" height="5"/><rect x="4" y="7" width="3" height="3" fill="#0d0f15"/>',
  pause: '<rect x="3" y="3" width="3" height="10"/><rect x="10" y="3" width="3" height="10"/>',
  play: '<rect x="4" y="3" width="2" height="10"/><rect x="6" y="4" width="2" height="8"/><rect x="8" y="5" width="2" height="6"/><rect x="10" y="6" width="2" height="4"/><rect x="12" y="7" width="1" height="2"/>',
  gear: '<rect x="7" y="1" width="2" height="3"/><rect x="7" y="12" width="2" height="3"/><rect x="1" y="7" width="3" height="2"/><rect x="12" y="7" width="3" height="2"/><rect x="3" y="3" width="2" height="2"/><rect x="11" y="3" width="2" height="2"/><rect x="3" y="11" width="2" height="2"/><rect x="11" y="11" width="2" height="2"/><rect x="4" y="4" width="8" height="8"/><rect x="6" y="6" width="4" height="4" fill="#0d0f15"/>',
  quest: '<rect x="2" y="2" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"/><rect x="5" y="5" width="6" height="2"/><rect x="5" y="8" width="4" height="2"/><rect x="10" y="9" width="2" height="2"/>',
  coin: '<rect x="5" y="2" width="6" height="2"/><rect x="3" y="4" width="10" height="8"/><rect x="5" y="12" width="6" height="2"/><rect x="7" y="5" width="2" height="6" fill="#0d0f15"/>',
  save: '<rect x="2" y="2" width="10" height="12"/><rect x="12" y="4" width="2" height="10"/><rect x="4" y="3" width="6" height="4" fill="#0d0f15"/><rect x="4" y="9" width="8" height="4" fill="#0d0f15"/>',
  door: '<rect x="3" y="2" width="10" height="12"/><rect x="5" y="4" width="6" height="10" fill="#0d0f15"/><rect x="9" y="8" width="2" height="2"/>',
  menu: '<rect x="2" y="3" width="12" height="2"/><rect x="2" y="7" width="12" height="2"/><rect x="2" y="11" width="12" height="2"/>',
  phone: '<rect x="4" y="1" width="8" height="14"/><rect x="5" y="3" width="6" height="9" fill="#0d0f15"/><rect x="7" y="13" width="2" height="1" fill="#0d0f15"/>',
  heart: '<rect x="3" y="3" width="4" height="3"/><rect x="9" y="3" width="4" height="3"/><rect x="2" y="5" width="12" height="4"/><rect x="4" y="9" width="8" height="2"/><rect x="6" y="11" width="4" height="2"/><rect x="7" y="13" width="2" height="1"/>',
  trophy: '<rect x="4" y="2" width="8" height="6"/><rect x="2" y="3" width="2" height="3"/><rect x="12" y="3" width="2" height="3"/><rect x="6" y="8" width="4" height="3"/><rect x="4" y="11" width="8" height="2"/><rect x="3" y="13" width="10" height="1"/>',
  ojol: '<rect x="5" y="2" width="6" height="2"/><rect x="3" y="4" width="10" height="4"/><rect x="2" y="8" width="12" height="3"/><rect x="4" y="11" width="3" height="3"/><rect x="9" y="11" width="3" height="3"/>',
};

export function iconSvg(name) {
  const p = PIXEL_ICONS[name] || '';
  return `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${p}</svg>`;
}
