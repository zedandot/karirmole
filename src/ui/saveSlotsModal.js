import { ROLES } from '../data/db.js';
import { deleteSlot, getActiveSlot, listSlots, loadSlot, saveGame, setActiveSlot } from '../engine/state.js';
import { esc, iconSvg } from './dom.js';
import { resolveDialoguePortrait } from './pixelPortrait.js';

function formatTime(ts) {
  if (!ts) return 'Baru disimpan';
  try {
    return new Date(ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return 'Tersimpan'; }
}

// 3-Slot Hand-Crafted Pixel RPG Career Save Drawer (Stardew / Chef RPG carved wood & parchment craft)
export function renderSaveSlots(container, { audio, mode = 'load', currentState = null, onLoadSlot, onNewInSlot, onSaved }) {
  let confirmDeleteSlot = null;
  let notice = '';

  function draw() {
    const slots = listSlots();
    const active = getActiveSlot();

    container.innerHTML = `
      <p class="slot-intro">
        ${mode === 'manage'
          ? 'Kelola 3 slot penyimpanan karir. Kamu bisa menyimpan progres sekarang, pindah ke karir lain, atau mengosongkan slot.'
          : 'Pilih satu dari 3 buku catatan karir. Setiap slot menyimpan profil, gaya piksel, liga, dan trofi secara terpisah.'}
      </p>
      ${notice ? `<div class="wd-notice" role="status">${esc(notice)}</div>` : ''}
      <div class="slot-list">
        ${slots.map(item => {
          const isActive = item.slot === active && !item.empty;
          if (item.empty) {
            return `
              <article class="slot-card slot-empty" data-slot="${item.slot}">
                <div class="slot-badge-col">
                  <span class="slot-num">SLOT ${item.slot}</span>
                  <div class="slot-empty-icon" aria-hidden="true">+</div>
                </div>
                <div class="slot-info">
                  <strong class="slot-title-empty">Slot ${item.slot} Tersedia</strong>
                  <div class="slot-empty-desc">Belum ada karir tersimpan. Mulai perjalanan baru dari Warkop Barokah.</div>
                </div>
                <div class="slot-actions">
                  ${mode === 'manage' && currentState
                    ? `<button type="button" class="btn btn-accent" data-save-slot="${item.slot}">Simpan di Slot ${item.slot}</button>`
                    : `<button type="button" class="btn btn-paper" data-new-slot="${item.slot}">Mulai Baru</button>`}
                </div>
              </article>`;
          }
          const sum = item.summary;
          const portrait = resolveDialoguePortrait({ state: item.state, tag: 'AGENDA' });
          const confirming = confirmDeleteSlot === item.slot;
          return `
            <article class="slot-card slot-filled ${isActive ? 'slot-active' : ''}" data-slot="${item.slot}">
              <div class="slot-badge-col">
                <span class="slot-num">SLOT ${item.slot}</span>
                <img class="slot-portrait" src="${portrait.src}" alt="" aria-hidden="true" />
              </div>
              <div class="slot-info">
                <div class="slot-head">
                  <span class="role-tag role-tag-sm">${esc(ROLES[sum.role]?.short || sum.role)}</span>
                  <strong class="slot-title">${esc(sum.ign)}</strong>
                  <span class="slot-sub">${esc(sum.nama)}</span>
                  ${isActive ? '<span class="slot-active-pill">AKTIF</span>' : ''}
                </div>
                <div class="slot-chips">
                  <span class="slot-chip slot-chip-tier">${esc(sum.tier)}</span>
                  <span class="slot-chip">OVR <strong>${sum.ovr}</strong></span>
                  <span class="slot-chip">${esc(sum.rank)}</span>
                </div>
                <div class="slot-chips slot-chips-sub">
                  <span class="slot-chip-plain">${esc(sum.date)} (Minggu ${sum.week})</span>
                  <span class="slot-chip-plain">${iconSvg('coin')} ${esc(sum.uang)}</span>
                  <span class="slot-chip-plain">${sum.trophies} Trofi</span>
                  <span class="slot-chip-time">${esc(formatTime(sum.savedAt))}</span>
                </div>
              </div>
              <div class="slot-actions">
                <button type="button" class="btn btn-accent" data-load-slot="${item.slot}">Lanjutkan</button>
                ${mode === 'manage' && currentState
                  ? `<button type="button" class="btn btn-wood-sub" data-save-slot="${item.slot}">Timpa Save</button>`
                  : ''}
                ${confirming
                  ? `<div class="slot-del-confirm">
                       <button type="button" class="btn btn-danger" data-confirm-del="${item.slot}">Hapus</button>
                       <button type="button" class="btn btn-wood-sub" data-cancel-del="1">Batal</button>
                     </div>`
                  : `<button type="button" class="btn btn-wood-sub" data-del-slot="${item.slot}">Hapus</button>`}
              </div>
            </article>`;
        }).join('')}
      </div>`;

    container.querySelectorAll('[data-load-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.loadSlot, 10);
        const s = loadSlot(n);
        if (!s || s.error) { audio.play('bad'); notice = `Slot ${n} rusak atau tidak bisa dimuat.`; draw(); return; }
        audio.play('click');
        setActiveSlot(n);
        onLoadSlot?.(s, n);
      });
    });

    container.querySelectorAll('[data-new-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.newSlot, 10);
        audio.play('click');
        setActiveSlot(n);
        onNewInSlot?.(n);
      });
    });

    container.querySelectorAll('[data-save-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.saveSlot, 10);
        if (!currentState) return;
        saveGame(currentState, n);
        audio.play('good');
        confirmDeleteSlot = null;
        notice = `Progres karir berhasil disimpan ke Slot ${n}.`;
        onSaved?.(n);
        draw();
      });
    });

    container.querySelectorAll('[data-del-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('click');
        confirmDeleteSlot = parseInt(btn.dataset.delSlot, 10);
        draw();
      });
    });

    container.querySelector('[data-cancel-del]')?.addEventListener('click', () => {
      audio.play('click');
      confirmDeleteSlot = null;
      draw();
    });

    container.querySelectorAll('[data-confirm-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = parseInt(btn.dataset.confirmDel, 10);
        audio.play('bad');
        deleteSlot(n);
        confirmDeleteSlot = null;
        notice = `Slot ${n} berhasil dikosongkan.`;
        onSaved?.(n);
        draw();
      });
    });
  }

  draw();
}
