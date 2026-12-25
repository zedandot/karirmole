import { DEVICES } from '../data/db.js';
import { CONSUMABLE_ITEMS, STARTER_OWNED_IDS, gearModifiers } from '../data/wardrobe.js';
import { buyConsumable, buyNextDevice, buyWardrobeItem, equipAvatar, rupiah, saveGame } from '../engine/state.js';
import { renderAvatarControls } from './avatarControls.js';
import { esc } from './dom.js';

// In-game Wardrobe & Distro Shop modal:
// Tab 1: Live 3D Avatar Customization & Distro Outfits
// Tab 2: Kantin Warkop / GH Snacks & Smartphone Upgrades
export function renderWardrobeModal(box, { state, audio, onStateChanged, initialTab = 'gaya' }) {
  let tab = initialTab;
  let notice = '';

  function draw() {
    const mods = gearModifiers(state.player.avatar);
    const activeBonuses = Object.entries(mods).filter(([, v]) => v > 0);
    const nextDev = DEVICES[state.device + 1];

    box.innerHTML = `
      <div class="wd-topbar">
        <div class="tab-bar" role="tablist" aria-label="Kategori Lemari dan Toko">
          <button type="button" class="rail-btn ${tab === 'gaya' ? 'active' : ''}" role="tab" aria-selected="${tab === 'gaya'}" data-wd-tab="gaya">Gaya & Distro</button>
          <button type="button" class="rail-btn ${tab === 'kantin' ? 'active' : ''}" role="tab" aria-selected="${tab === 'kantin'}" data-wd-tab="kantin">Kantin & Device</button>
        </div>
        <div class="wd-wallet">
          <span>Saldo: <strong>${rupiah(state.uang)}</strong></span>
          <span>Energi: <strong>${state.energi}/100</strong></span>
        </div>
      </div>
      ${notice ? `<div class="wd-notice" role="status">${esc(notice)}</div>` : ''}
      <div class="wd-bonus-strip">
        <span class="wd-bonus-lbl">BONUS GAYA AKTIF:</span>
        ${activeBonuses.length
          ? activeBonuses.map(([k, v]) => `<span class="status-tag ok">+${v} ${k.slice(0, 3).toUpperCase()}</span>`).join('')
          : '<span class="muted">Belum ada bonus gear. Beli item Distro untuk bonus stat permanen saat dipakai.</span>'}
      </div>
      <div id="wd-content"></div>`;

    box.querySelectorAll('[data-wd-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('click');
        tab = btn.dataset.wdTab;
        notice = '';
        draw();
      });
    });

    const content = box.querySelector('#wd-content');
    if (tab === 'gaya') {
      renderAvatarControls(content, {
        avatar: state.player.avatar,
        ownedIds: state.wardrobe?.owned || STARTER_OWNED_IDS,
        audio,
        onChange: patch => {
          equipAvatar(state, patch);
          saveGame(state);
          notice = 'Tampilan karakter 3D diperbarui.';
          onStateChanged({ pop: true });
          draw();
        },
        onBuy: itemId => {
          const res = buyWardrobeItem(state, itemId);
          if (!res.ok) {
            audio.play('bad');
            notice = res.reason;
            draw();
            return;
          }
          audio.play('good');
          saveGame(state);
          notice = `Berhasil membeli dan memakai ${res.item.label}!`;
          onStateChanged({ changes: res.changes, pop: true });
          draw();
        },
      });
    } else {
      content.innerHTML = `
        <h3 class="modal-subhead">Kantin Warkop & Suplemen GH</h3>
        <div class="db-grid">
          ${CONSUMABLE_ITEMS.map(c => `
            <div class="db-card">
              <div class="db-card-head">${esc(c.label)}</div>
              <div class="db-meta">Efek: <strong>${esc(c.desc)}</strong></div>
              <button type="button" class="btn btn-secondary" data-eat="${c.id}" ${state.uang < c.price ? 'disabled' : ''}>
                Beli (${rupiah(c.price)})
              </button>
            </div>`).join('')}
        </div>
        <h3 class="modal-subhead">Upgrade Device Latihan</h3>
        <div class="db-card">
          <div class="db-card-head">Device Sekarang: ${esc(DEVICES[state.device].name)}</div>
          <div class="db-meta">Multiplier latihan: <strong>${DEVICES[state.device].mult}x</strong></div>
          ${nextDev
            ? `<button type="button" class="btn btn-accent" data-buy-dev="1" ${state.uang < nextDev.price ? 'disabled' : ''}>
                 Upgrade ke ${esc(nextDev.name)} (${rupiah(nextDev.price)})
               </button>`
            : '<div class="status-tag ok">Device sudah level tertinggi</div>'}
        </div>`;

      content.querySelectorAll('[data-eat]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = buyConsumable(state, btn.dataset.eat);
          if (!res.ok) {
            audio.play('bad');
            notice = res.reason;
            draw();
            return;
          }
          audio.play('good');
          saveGame(state);
          notice = `Mantap! ${res.item.label} dikonsumsi (${res.item.desc}).`;
          onStateChanged({ changes: res.changes, pop: false });
          draw();
        });
      });

      content.querySelector('[data-buy-dev]')?.addEventListener('click', () => {
        const res = buyNextDevice(state);
        if (!res.ok) {
          audio.play('bad');
          notice = res.reason;
          draw();
          return;
        }
        audio.play('good');
        saveGame(state);
        notice = `Device di-upgrade ke ${res.device.name}! Gain latihan meningkat.`;
        onStateChanged({ changes: res.changes, pop: false });
        draw();
      });
    }
  }

  draw();
}
