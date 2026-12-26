import {
  ACCESSORY_ITEMS,
  BOTTOM_ITEMS,
  FACE_STYLES,
  GLASSES_ITEMS,
  HAIR_COLORS,
  HAIR_STYLES,
  SKIN_TONES,
  STARTER_OWNED_IDS,
  TOP_COLORS,
  TOP_ITEMS,
} from '../data/wardrobe.js';
import { rupiah } from '../engine/state.js';
import { esc } from './dom.js';

// Reusable 3D Avatar customization controls used in both Character Creator Studio and Wardrobe Modal.
export function renderAvatarControls(container, { avatar, ownedIds, onChange, onBuy, audio, starterOnly = false }) {
  const owned = new Set(ownedIds || STARTER_OWNED_IDS);

  const swatchRow = (title, field, list) => `
    <div class="av-group">
      <span class="av-label">${esc(title)}</span>
      <div class="av-swatches" role="group" aria-label="${esc(title)}">
        ${list.map(c => {
          const on = avatar[field] === c.id;
          return `<button type="button" class="av-swatch ${on ? 'active' : ''}" data-field="${field}" data-val="${c.id}" aria-pressed="${on}" aria-label="${esc(c.label)}" title="${esc(c.label)}">
            <i style="background:${c.hex}" aria-hidden="true"></i>
          </button>`;
        }).join('')}
      </div>
    </div>`;

  const chipRow = (title, field, list, shoppable = false) => {
    const visibleList = (starterOnly && shoppable) ? list.filter(it => it.starter || owned.has(it.id)) : list;
    return `
    <div class="av-group">
      <span class="av-label">${esc(title)}</span>
      <div class="av-chips" role="group" aria-label="${esc(title)}">
        ${visibleList.map(it => {
          const isOwned = !(shoppable && onBuy) || it.starter || owned.has(it.id);
          const on = avatar[field] === it.id;
          const modText = it.mods?.length
            ? it.mods.map(m => `+${m.value} ${m.stat.slice(0, 3).toUpperCase()}`).join(' ')
            : '';
          if (!isOwned) {
            return `<button type="button" class="av-chip locked" data-buy="${it.id}" aria-label="Beli ${esc(it.label)} seharga ${rupiah(it.price)}">
              <span>${esc(it.label)}</span>
              <small>${rupiah(it.price)}${modText ? ` | ${modText}` : ''}</small>
            </button>`;
          }
          return `<button type="button" class="av-chip ${on ? 'active' : ''}" data-field="${field}" data-val="${it.id}" aria-pressed="${on}">
            <span>${esc(it.label)}</span>
            ${modText ? `<small>${modText}</small>` : ''}
          </button>`;
        }).join('')}
      </div>
    </div>`;
  };

  container.innerHTML = `
    <div class="av-controls">
      ${swatchRow('Tone Kulit', 'skin', SKIN_TONES)}
      ${chipRow('Ekspresi Wajah', 'face', FACE_STYLES, false)}
      ${chipRow('Gaya Rambut', 'hair', HAIR_STYLES, false)}
      ${swatchRow('Warna Rambut', 'hairColor', HAIR_COLORS)}
      ${chipRow('Atasan / Jersey', 'top', TOP_ITEMS, true)}
      ${avatar.top !== 'jersey_pro' ? swatchRow('Warna Atasan', 'topColor', TOP_COLORS) : ''}
      <div class="av-group av-jersey-row">
        <label class="av-label" for="av-jersey-num">Nomor Punggung Jersey (1-99)</label>
        <input id="av-jersey-num" class="av-num-input" type="number" min="1" max="99" value="${avatar.jerseyNo ?? 7}" />
      </div>
      ${chipRow('Bawahan & Sepatu', 'bottom', BOTTOM_ITEMS, true)}
      ${chipRow('Kacamata', 'glasses', GLASSES_ITEMS, true)}
      ${chipRow('Aksesoris', 'accessory', ACCESSORY_ITEMS, true)}
      ${starterOnly ? '<p class="modal-note">Outfit premium & aksesoris bonus stat (+POP/+MNT/+MEK) bisa dibeli di Distro & Toko Gadget Roxy setelah masuk game.</p>' : ''}
    </div>`;

  container.querySelectorAll('[data-field]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio?.play('click');
      onChange({ [btn.dataset.field]: btn.dataset.val });
    });
  });

  container.querySelectorAll('[data-buy]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio?.play('click');
      onBuy?.(btn.dataset.buy);
    });
  });

  const numIn = container.querySelector('#av-jersey-num');
  if (numIn) {
    numIn.addEventListener('input', () => {
      const v = parseInt(numIn.value, 10);
      if (Number.isFinite(v) && v >= 1 && v <= 99) onChange({ jerseyNo: v });
    });
  }
}
