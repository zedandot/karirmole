import { DEVICES, ROLES, mplTeamByName } from '../data/db.js';
import { CG_GALLERY, ESPORTS_GEAR, PASSIVES_META, RELATIONS_META, activeAyangName, relationHearts } from '../data/lifesim.js';
import { ACCESSORY_ITEMS, BOTTOM_ITEMS, CONSUMABLE_ITEMS, GLASSES_ITEMS, STARTER_OWNED_IDS, TOP_ITEMS, gearModifiers } from '../data/wardrobe.js';
import { buyConsumable, buyEsportsGear, buyNextDevice, buyWardrobeItem, contractLabel, effectiveStats, equipAvatar, getActiveSlot, rankLabel, rating, rupiah, saveGame, tierLabel } from '../engine/state.js';
import { avgChem, chemOf, teammatesOf } from '../engine/teamplay.js';
import { renderPixelFullBodyDataUrl } from '../scene/pixelSprites.js';
import { renderAvatarControls } from './avatarControls.js';
import { esc, iconSvg } from './dom.js';
import { renderDatabase, renderHistory, renderSettings, renderStandings } from './modals.js';
import { renderPixelCgDataUrl } from './pixelCg.js';
import { NPC_AVATARS, renderPixelPortraitDataUrl } from './pixelPortrait.js';
import { renderSaveSlots } from './saveSlotsModal.js';

function findLabel(list, id) {
  return list.find(x => x.id === id)?.label || '-';
}

function teamVisualFor(s) {
  const t = s?.team;
  if (!t) return null;
  const mt = t.mplId ? mplTeamByName(t.mplId) : (t.parent ? mplTeamByName(t.parent) : null);
  return {
    short: mt?.short || t.name.slice(0, 4).toUpperCase(),
    color: mt?.color || '#1b3f8f',
    accent: mt?.accent || '#f0c438',
  };
}

// Unified Cozy Tabbed Pixel RPG Menu (inspired by Image 3: warm notebook frame, top pixel icon tabs,
// left full-body standing pixel character medallion + equip slots + dark stat slate, right inventory/grid)
export function renderRpgMenuModal(container, {
  state,
  settings,
  audio,
  initialTab = 'gaya',
  onStateChanged,
  onSettingsChanged,
  onLoadSlot,
  onResetSave,
  onBackTitle,
  onShowCg,
  onClose,
}) {
  let tab = initialTab;
  let notice = '';
  let previewDir = 'down';

  const leftTabs = [
    { id: 'gaya', ico: 'shirt', label: 'Gaya' },
    { id: 'kantin', ico: 'coin', label: 'Toko' },
    { id: 'relasi', ico: 'heart', label: 'Relasi' },
    { id: 'liga', ico: 'table', label: 'Liga' },
    { id: 'data', ico: 'book', label: 'Roster' },
    { id: 'log', ico: 'log', label: 'Log' },
    { id: 'slots', ico: 'save', label: 'Slot' },
  ];

  function renderCharacterLeftColumn() {
    const eff = effectiveStats(state);
    const mods = gearModifiers(state.player.avatar);
    const activeBonuses = Object.entries(mods).filter(([, v]) => v > 0);
    const bodySrc = renderPixelFullBodyDataUrl(state.player.avatar, teamVisualFor(state), previewDir);
    const av = state.player.avatar;

    return `
      <aside class="cozy-char-col">
        <div class="cozy-char-top">
          <div class="cozy-medallion">
            <img class="cozy-fullbody" src="${bodySrc}" alt="Karakter piksel ${esc(state.player.ign)}" />
            <button type="button" class="cozy-spin-btn" data-cozy-spin="1" aria-label="Putar pratinjau karakter">${previewDir === 'down' ? 'Punggung' : 'Depan'}</button>
          </div>
          <div class="cozy-equip-col" aria-label="Perlengkapan terpasang">
            <div class="cozy-slot-pill" title="Aksesori"><span>AKS</span><strong>${esc(findLabel(ACCESSORY_ITEMS, av.accessory).split(' ')[0])}</strong></div>
            <div class="cozy-slot-pill" title="Kacamata"><span>KCM</span><strong>${esc(findLabel(GLASSES_ITEMS, av.glasses).split(' ')[0])}</strong></div>
            <div class="cozy-slot-pill" title="Atasan"><span>BJU</span><strong>${esc(findLabel(TOP_ITEMS, av.top).split(' ')[0])}</strong></div>
            <div class="cozy-slot-pill" title="Bawahan"><span>CLN</span><strong>${esc(findLabel(BOTTOM_ITEMS, av.bottom).split(' ')[0])}</strong></div>
          </div>
        </div>

        <div class="cozy-id-ribbon">
          <span class="role-tag role-tag-sm">${esc(ROLES[state.player.role].short)}</span>
          <div>
            <strong>${esc(state.player.ign)}</strong>
            <small>${esc(tierLabel(state))} | OVR ${rating(state)}</small>
          </div>
        </div>

        <div class="cozy-stat-slate">
          <div class="cozy-stat-col">
            <div class="cs-row"><span>MEK</span><b>${eff.mekanik}</b></div>
            <div class="cs-row"><span>MAK</span><b>${eff.makro}</b></div>
            <div class="cs-row"><span>POOL</span><b>${eff.heroPool}</b></div>
            <div class="cs-row"><span>MNT</span><b>${eff.mental}</b></div>
            <div class="cs-row"><span>POP</span><b>${eff.popularitas}</b></div>
          </div>
          <div class="cozy-stat-col cozy-stat-meta">
            <div class="cs-row"><span>FORM</span><b>${state.form >= 0 ? '+' : ''}${state.form}</b></div>
            <div class="cs-row"><span>DEV</span><b>${DEVICES[state.device].mult}x</b></div>
            <div class="cs-row"><span>SLOT</span><b>#${getActiveSlot()}</b></div>
            <div class="cs-row"><span>GAYA</span><b>${activeBonuses.length ? activeBonuses.map(([k, v]) => `+${v}${k.slice(0, 1).toUpperCase()}`).join(' ') : '+0'}</b></div>
          </div>
        </div>
      </aside>`;
  }

  function draw() {
    const isCharLayout = tab === 'gaya' || tab === 'kantin';
    container.innerHTML = `
      <div class="cozy-shell">
        <nav class="cozy-tabbar" role="tablist" aria-label="Menu Karir Piksel">
          <div class="cozy-tab-group">
            ${leftTabs.map(t => `
              <button type="button" class="cozy-tab ${tab === t.id ? 'active' : ''}" role="tab" aria-selected="${tab === t.id}" data-menu-tab="${t.id}" ${t.id === 'gaya' || t.id === 'kantin' ? `data-wd-tab="${t.id}"` : ''} title="${esc(t.label)}">
                ${iconSvg(t.ico)}
                <span>${esc(t.label)}</span>
              </button>`).join('')}
          </div>
          <div class="cozy-tab-group cozy-tab-right">
            <button type="button" class="cozy-tab cozy-tab-icon" data-menu-tab="settings" role="tab" aria-selected="${tab === 'settings'}" aria-label="Pengaturan" title="Pengaturan">
              ${iconSvg('gear')}
            </button>
            <button type="button" class="cozy-tab cozy-tab-icon cozy-tab-close" data-menu-close="1" aria-label="Tutup menu karir" title="Tutup [Esc]">
              ${iconSvg('door')}
            </button>
          </div>
        </nav>

        <div class="cozy-panel ${isCharLayout ? 'cozy-panel-split' : 'cozy-panel-full'}">
          ${isCharLayout ? renderCharacterLeftColumn() : ''}
          <div class="cozy-main-col">
            ${isCharLayout ? `
              <div class="cozy-wallet-strip">
                <div class="cozy-wallet-pill">${iconSvg('coin')}<span>Saldo: <strong>${rupiah(state.uang)}</strong></span></div>
                <div class="cozy-wallet-pill"><span>Energi: <strong>${state.energi}/100</strong></span></div>
                <div class="cozy-wallet-pill"><span>${esc(rankLabel(state))}</span></div>
                <div class="cozy-wallet-pill cozy-wallet-contract"><span>${esc(contractLabel(state))}</span></div>
              </div>` : ''}
            ${notice ? `<div class="wd-notice" role="status">${esc(notice)}</div>` : ''}
            <div id="cozy-body" class="cozy-body"></div>
          </div>
        </div>
      </div>`;

    container.querySelectorAll('[data-menu-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('click');
        tab = btn.dataset.menuTab;
        notice = '';
        draw();
      });
    });
    container.querySelector('[data-menu-close]')?.addEventListener('click', () => {
      audio.play('click');
      onClose?.();
    });
    container.querySelector('[data-cozy-spin]')?.addEventListener('click', () => {
      audio.play('click');
      previewDir = previewDir === 'down' ? 'up' : 'down';
      draw();
    });

    const body = container.querySelector('#cozy-body');
    if (tab === 'gaya') {
      renderAvatarControls(body, {
        avatar: state.player.avatar,
        ownedIds: state.wardrobe?.owned || STARTER_OWNED_IDS,
        audio,
        onChange: patch => {
          equipAvatar(state, patch);
          saveGame(state);
          notice = 'Gaya karakter piksel diperbarui.';
          onStateChanged?.({ pop: true });
          draw();
        },
        onBuy: itemId => {
          const res = buyWardrobeItem(state, itemId);
          if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
          audio.play('good');
          saveGame(state);
          notice = `Berhasil membeli & memakai ${res.item.label}!`;
          onStateChanged?.({ changes: res.changes, pop: true });
          draw();
        },
      });
    } else if (tab === 'kantin') {
      const nextDev = DEVICES[state.device + 1];
      const ownedGear = new Set(state.accessories || []);
      body.innerHTML = `
        <h3 class="cozy-subhead">Kantin Warkop & Suplemen GH</h3>
        <div class="cozy-item-grid">
          ${CONSUMABLE_ITEMS.map(c => `
            <div class="cozy-item-card">
              <strong>${esc(c.label)}</strong>
              <small>${esc(c.desc)}</small>
              <button type="button" class="btn btn-secondary" data-eat="${c.id}" ${state.uang < c.price ? 'disabled' : ''}>
                Beli (${rupiah(c.price)})
              </button>
            </div>`).join('')}
        </div>
        <h3 class="cozy-subhead">Toko Gadget & Aksesoris Esports</h3>
        <div class="cozy-item-grid">
          ${ESPORTS_GEAR.map(g => {
            const has = ownedGear.has(g.id);
            return `
              <div class="cozy-item-card">
                <div class="cozy-item-head">
                  <strong>${esc(g.name)}</strong>
                  <span class="status-tag">${esc(g.tag)}</span>
                </div>
                <small>${esc(g.desc)}</small>
                ${has
                  ? '<span class="status-tag ok">Terpasang</span>'
                  : `<button type="button" class="btn btn-accent" data-buy-gear="${g.id}" ${state.uang < g.price ? 'disabled' : ''}>Beli (${rupiah(g.price)})</button>`}
              </div>`;
          }).join('')}
        </div>
        <h3 class="cozy-subhead">Upgrade Device Latihan</h3>
        <div class="cozy-item-card cozy-dev-card">
          <div>
            <strong>Device Sekarang: ${esc(DEVICES[state.device].name)}</strong>
            <small>Multiplier latihan: ${DEVICES[state.device].mult}x</small>
          </div>
          ${nextDev
            ? `<button type="button" class="btn btn-accent" data-buy-dev="1" ${state.uang < nextDev.price ? 'disabled' : ''}>
                 Upgrade ke ${esc(nextDev.name)} (${rupiah(nextDev.price)})
               </button>`
            : '<span class="status-tag ok">Level Maksimal</span>'}
        </div>`;

      body.querySelectorAll('[data-eat]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = buyConsumable(state, btn.dataset.eat);
          if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
          audio.play('good');
          saveGame(state);
          notice = `Mantap! ${res.item.label} dikonsumsi (${res.item.desc}).`;
          onStateChanged?.({ changes: res.changes, pop: false });
          draw();
        });
      });
      body.querySelectorAll('[data-buy-gear]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = buyEsportsGear(state, btn.dataset.buyGear);
          if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
          audio.play('good');
          saveGame(state);
          notice = `${res.gear.name} terpasang permanen (${res.gear.tag})!`;
          onStateChanged?.({ changes: res.changes, pop: false });
          draw();
        });
      });
      body.querySelector('[data-buy-dev]')?.addEventListener('click', () => {
        const res = buyNextDevice(state);
        if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
        audio.play('good');
        saveGame(state);
        notice = `Device naik ke ${res.device.name}! Gain latihan meningkat.`;
        onStateChanged?.({ changes: res.changes, pop: false });
        draw();
      });
    } else if (tab === 'relasi') {
      const rel = state.relations || {};
      const ayang = activeAyangName(state);
      const unlockedCgs = state.cgUnlocked || [];
      const passives = state.passives || [];
      const mates = teammatesOf(state);
      const squadAvg = Math.round(avgChem(state));
      const tv = teamVisualFor(state) || { color: '#1e429f', accent: '#f0c438' };
      const rivalries = Object.entries(state.rivalry || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      body.innerHTML = `
        <div class="db-card db-card-highlight">
          <div class="db-card-head">STATUS BUFF RELASI & PASIF RAHASIA</div>
          <div class="hero-tag-row">
            <span class="status-tag ${ayang ? 'ok' : ''}">${ayang ? `Buff Dilihat Ayang (${ayang}): +4 MEK +4 MNT` : 'Buff Dilihat Ayang: Belum Aktif (Naikkan Nadia/Rhea ke 50)'}</span>
            <span class="status-tag ${(rel.ibu || 0) >= 60 ? 'ok' : ''}">Restu Ibu: ${(rel.ibu || 0) >= 60 ? 'Aktif (+2 MNT)' : `${rel.ibu || 0}/60`}</span>
            <span class="status-tag ${(rel.teammate || 0) >= 60 || squadAvg >= 60 ? 'ok' : ''}">Chemistry Tim: ${state.team ? `${squadAvg}/100` : `${rel.teammate || 0}/60`}</span>
            ${passives.map(pid => `<span class="status-tag ok">Pasif: ${esc(PASSIVES_META[pid]?.name || pid)}</span>`).join('')}
          </div>
        </div>

        ${state.team && mates.length ? `
        <h3 class="modal-subhead">Chemistry Roster Tim (${esc(state.team.name)} | Rata-rata ${squadAvg}/100)</h3>
        <div class="db-grid">
          ${mates.map((m, idx) => {
            const val = chemOf(state, m.name);
            const hearts = relationHearts(val);
            const pSrc = renderPixelPortraitDataUrl(idx % 2 === 0 ? NPC_AVATARS.mate : NPC_AVATARS.mate2, { teamColor: tv.color, teamAccent: tv.accent, mood: val >= 60 ? 'senyum' : 'fokus' });
            return `
              <div class="db-card">
                <div class="phone-chat-head">
                  <img class="phone-mini-ava" src="${pSrc}" alt="" aria-hidden="true" />
                  <div>
                    <strong>${esc(m.name)}</strong>
                    <small>${esc(ROLES[m.role]?.label || m.role)} | ${val}/100</small>
                  </div>
                </div>
                <div class="rel-hearts" aria-label="${hearts} dari 5 hati">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</div>
                <div class="db-coach">${val >= 65 ? 'Kompak! Bonus momentum saat Huddle & Voice Comms.' : 'Ajak Duo Scrim atau Traktir Makan Squad di GH!'}</div>
              </div>`;
          }).join('')}
        </div>` : ''}

        <h3 class="modal-subhead">Rivalitas Antar Tim (${rivalries.length} Aktif)</h3>
        <div class="db-card">
          ${rivalries.length
            ? `<div class="hero-tag-row">${rivalries.map(([teamName, lvl]) => `<span class="status-tag danger">${esc(teamName)} | Panas Lv.${lvl} (+${Math.min(0.3, lvl * 0.1).toFixed(1)} Momentum)</span>`).join('')}</div>`
            : '<div class="db-meta">Belum ada rivalitas panas. Panasin psywar saat salaman panggung, wawancara, atau di Backstage XO Hall!</div>'}
        </div>

        <h3 class="modal-subhead">Relasi & Affinity Skena</h3>
        <div class="db-grid">
          ${RELATIONS_META.map(rm => {
            const val = rel[rm.id] || 0;
            const hearts = relationHearts(val);
            const pSrc = renderPixelPortraitDataUrl(NPC_AVATARS[rm.portraitId] || NPC_AVATARS.scout, { mood: 'senyum' });
            return `
              <div class="db-card">
                <div class="phone-chat-head">
                  <img class="phone-mini-ava" src="${pSrc}" alt="" aria-hidden="true" />
                  <div>
                    <strong>${esc(rm.name)}</strong>
                    <small>${esc(rm.role)} | ${val}/100</small>
                  </div>
                </div>
                <div class="rel-hearts" aria-label="${hearts} dari 5 hati">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</div>
                <div class="db-meta">${esc(rm.desc)}</div>
                <div class="db-coach">${esc(rm.perk)}</div>
              </div>`;
          }).join('')}
        </div>

        <h3 class="modal-subhead">Trophy Room & Galeri CG Piksel (${state.trophies.length} Trofi | ${unlockedCgs.length}/5 CG)</h3>
        <div class="db-grid">
          <div class="db-card">
            <div class="db-card-head">${iconSvg('trophy')} KOLEKSI PIALA & JERSEY</div>
            <div class="db-meta">Jersey Tim: <strong>${state.jerseysEarned?.length ? esc(state.jerseysEarned.join(', ')) : 'Belum ada jersey pro'}</strong></div>
            <div class="db-meta">MVP Match: <strong>${state.counters?.mvp || 0}x</strong> | Total Live Stream: <strong>${state.streamCount || 0}x</strong></div>
            <div class="hero-tag-row">
              ${state.trophies.length
                ? state.trophies.map(t => `<span class="status-tag ok">${esc(t)}</span>`).join('')
                : '<span class="db-meta">Belum ada piala. Menangin Tarkam atau Liga buat pajang di Kamar Kosan!</span>'}
            </div>
          </div>
          ${Object.values(CG_GALLERY).map(cg => {
            const open = unlockedCgs.includes(cg.id);
            const thumb = open ? renderPixelCgDataUrl(cg.id, state.player.ign) : '';
            return `
              <div class="db-card">
                <div class="db-card-head">${esc(cg.title)}</div>
                ${open
                  ? `<img class="cg-thumb" src="${thumb}" alt="${esc(cg.title)}" />
                     <div class="db-meta">${esc(cg.caption)}</div>
                     <button type="button" class="btn btn-paper btn-compact" data-view-cg="${cg.id}">Lihat CG Penuh</button>`
                  : '<div class="db-meta">Terkunci. Tingkatkan relasi, kolab stream, podcast, atau temui Legenda Warkop malam hari!</div>'}
              </div>`;
          }).join('')}
        </div>`;

      body.querySelectorAll('[data-view-cg]').forEach(btn => {
        btn.addEventListener('click', () => {
          audio.play('click');
          onShowCg?.(btn.dataset.viewCg);
        });
      });
    } else if (tab === 'liga') {
      renderStandings(body, state);
    } else if (tab === 'data') {
      renderDatabase(body, state);
    } else if (tab === 'log') {
      renderHistory(body, state);
    } else if (tab === 'slots') {
      renderSaveSlots(body, {
        audio,
        mode: 'manage',
        currentState: state,
        onLoadSlot: (loaded, n) => onLoadSlot?.(loaded, n),
        onSaved: () => onStateChanged?.({}),
      });
    } else if (tab === 'settings') {
      renderSettings(body, settings, onSettingsChanged, onResetSave, onBackTitle, true);
    }
  }

  draw();
}
