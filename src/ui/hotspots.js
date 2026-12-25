import { $, esc } from './dom.js';

// Interactive 3D diegetic pins projected directly over clickable objects in Warkop & Gaming House.
export function createHotspotLayer({ world, audio }) {
  const layer = $('world-pins');
  let activePins = [];

  function clear() {
    activePins = [];
    layer.innerHTML = '';
    layer.classList.add('hidden');
    world.setFocusOverride(null);
  }

  function show(choices, onPick) {
    clear();
    const defs = world.getHotspots?.() || [];
    if (!defs.length || !choices?.length) return;

    const matched = [];
    choices.forEach((choice, idx) => {
      const def = defs.find(d => d.match.test(choice.label));
      if (!def) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'world-pin';
      btn.dataset.pinIndex = String(idx);
      const short = choice.label.length > 26 ? choice.label.slice(0, 24) + '...' : choice.label;
      btn.innerHTML = `<span class="pin-key" aria-hidden="true">${idx + 1}</span><span class="pin-text"><strong>${esc(short)}</strong>${choice.hint ? `<small>${esc(choice.hint)}</small>` : ''}</span>`;
      btn.addEventListener('mouseenter', () => { world.setFocusOverride(def.focus); });
      btn.addEventListener('focus', () => { world.setFocusOverride(def.focus); });
      btn.addEventListener('mouseleave', () => { world.setFocusOverride(null); });
      btn.addEventListener('blur', () => { world.setFocusOverride(null); });
      btn.addEventListener('click', () => {
        audio.play('click');
        clear();
        onPick(idx);
      });
      layer.appendChild(btn);
      matched.push({ btn, pos: def.pos });
    });

    if (matched.length) {
      activePins = matched;
      layer.classList.remove('hidden');
      sync();
    }
  }

  function sync() {
    if (!activePins.length) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const placed = [];
    for (let i = 0; i < activePins.length; i++) {
      const item = activePins[i];
      const pt = world.project(item.pos);
      if (!pt || pt.x < 96 || pt.x > w - 96 || pt.y < 100 || pt.y > h - 60) {
        item.btn.style.opacity = '0';
        item.btn.style.pointerEvents = 'none';
        continue;
      }
      let x = pt.x;
      let y = pt.y;
      // Nudge vertically if two projected 3D pins get close during camera sway
      for (const prev of placed) {
        if (Math.abs(x - prev.x) < 208 && Math.abs(y - prev.y) < 56) {
          y = y >= prev.y ? prev.y + 58 : prev.y - 58;
        }
      }
      y = Math.max(106, Math.min(h - 68, y));
      placed.push({ x, y });
      item.btn.style.opacity = '1';
      item.btn.style.pointerEvents = 'auto';
      item.btn.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -100%)`;
    }
  }

  world.onProject(sync);
  return { show, clear };
}
