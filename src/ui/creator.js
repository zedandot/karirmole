import { BACKGROUNDS, CITIES, DEVICES, HEROES, ROLES } from '../data/db.js';
import { DEFAULT_AVATAR, STARTER_OWNED_IDS, normalizeAvatar, randomAvatar } from '../data/wardrobe.js';
import { newGame, rupiah, saveGame } from '../engine/state.js';
import { renderAvatarControls } from './avatarControls.js';
import { $, esc } from './dom.js';

const SAMPLE_NAMES = [
  ['Raka Pratama', 'Kairo'], ['Bima Saputra', 'Vexx'], ['Dimas Nugroho', 'Zynx'],
  ['Bagas Ramadhan', 'Raze'], ['Fajar Hidayat', 'Noxx'], ['Reza Mahendra', 'Aether'],
];

function bindRadioArrows(container, selector, onSelect) {
  container.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const items = [...container.querySelectorAll(selector)];
    const cur = items.indexOf(document.activeElement);
    if (cur < 0) return;
    e.preventDefault();
    const step = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
    const next = items[(cur + step + items.length) % items.length];
    onSelect(next);
    next.focus();
  });
}

export function createCharacterCreator({ audio, world, onCancel, onSubmit }) {
  const draft = {
    role: 'MID',
    heroes: ['Valentina', 'Kagura', 'Pharsa'],
    background: 'warkop',
    avatar: { ...DEFAULT_AVATAR },
    tab: 'bio',
    pose: 'idle',
  };

  const kotaSel = $('in-kota');
  kotaSel.innerHTML = CITIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

  const roleBox = $('role-picker');
  roleBox.innerHTML = Object.entries(ROLES).map(([k, r]) => `
    <button type="button" class="role-opt" data-role="${k}" role="radio" aria-checked="false">
      <span>${r.short}</span><small>${r.label}</small>
    </button>`).join('');

  const bgBox = $('bg-picker');
  bgBox.innerHTML = Object.entries(BACKGROUNDS).map(([k, bg]) => `
    <button type="button" class="bg-card" data-bg="${k}" role="radio" aria-checked="false">
      <strong>${esc(bg.label)}</strong>
      <small>${esc(bg.desc)}</small>
    </button>`).join('');

  function syncStudio(pop = false) {
    const ign = $('in-ign').value.trim() || 'KAIRO';
    world?.setStudioAvatar?.(draft.avatar, null, ign, pop);
    const badge = $('studio-ign-plate');
    if (badge) badge.textContent = `${ign.toUpperCase()} | ${ROLES[draft.role].short} | #${draft.avatar.jerseyNo}`;
  }

  function setTab(nextTab) {
    draft.tab = nextTab;
    $('tab-create-bio').classList.toggle('active', nextTab === 'bio');
    $('tab-create-bio').setAttribute('aria-selected', String(nextTab === 'bio'));
    $('tab-create-look').classList.toggle('active', nextTab === 'look');
    $('tab-create-look').setAttribute('aria-selected', String(nextTab === 'look'));
    $('panel-create-bio').classList.toggle('hidden', nextTab !== 'bio');
    $('panel-create-look').classList.toggle('hidden', nextTab !== 'look');
    if (nextTab === 'look') renderLook();
  }

  $('tab-create-bio').addEventListener('click', () => { audio.play('click'); setTab('bio'); });
  $('tab-create-look').addEventListener('click', () => { audio.play('click'); setTab('look'); });

  // Live 360-degree studio turntable drag + quick view/pose buttons
  const dragZone = $('studio-drag-zone');
  let dragging = false;
  let lastX = 0;
  if (dragZone) {
    dragZone.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      dragging = true;
      lastX = e.clientX;
      dragZone.setPointerCapture?.(e.pointerId);
    });
    dragZone.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      world?.spinStudio?.(dx * 0.012);
    });
    const endDrag = () => { dragging = false; };
    dragZone.addEventListener('pointerup', endDrag);
    dragZone.addEventListener('pointercancel', endDrag);
  }

  document.querySelectorAll('[data-studio-yaw]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.play('click');
      world?.setStudioYaw?.(parseFloat(btn.dataset.studioYaw));
    });
  });
  document.querySelectorAll('[data-studio-pose]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.play('click');
      draft.pose = btn.dataset.studioPose;
      world?.setStudioPose?.(draft.pose);
      document.querySelectorAll('[data-studio-pose]').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });
  $('btn-random-look')?.addEventListener('click', () => {
    audio.play('click');
    draft.avatar = randomAvatar(STARTER_OWNED_IDS);
    renderLook();
    syncStudio(true);
  });

  function selectRole(roleKey) {
    audio.play('click');
    draft.role = roleKey;
    draft.heroes = HEROES[draft.role].slice(0, 3);
    renderBio();
    syncStudio(false);
  }

  function selectBg(bgKey) {
    audio.play('click');
    draft.background = bgKey;
    renderBio();
  }

  roleBox.querySelectorAll('[data-role]').forEach(btn => btn.addEventListener('click', () => selectRole(btn.dataset.role)));
  bgBox.querySelectorAll('[data-bg]').forEach(btn => btn.addEventListener('click', () => selectBg(btn.dataset.bg)));
  bindRadioArrows(roleBox, '[data-role]', btn => selectRole(btn.dataset.role));
  bindRadioArrows(bgBox, '[data-bg]', btn => selectBg(btn.dataset.bg));

  function renderLook() {
    renderAvatarControls($('avatar-customizer'), {
      avatar: draft.avatar,
      ownedIds: STARTER_OWNED_IDS,
      starterOnly: true,
      audio,
      onChange: patch => {
        draft.avatar = normalizeAvatar({ ...draft.avatar, ...patch });
        renderLook();
        syncStudio(true);
      },
    });
  }

  function renderBio() {
    roleBox.querySelectorAll('[data-role]').forEach(b => {
      const on = b.dataset.role === draft.role;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    bgBox.querySelectorAll('[data-bg]').forEach(b => {
      const on = b.dataset.bg === draft.background;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });

    const hp = $('hero-picker');
    hp.innerHTML = HEROES[draft.role].map(h => {
      const on = draft.heroes.includes(h);
      return `<button type="button" class="hero-chip ${on ? 'active' : ''}" data-hero="${esc(h)}" aria-pressed="${on}">${esc(h)}</button>`;
    }).join('');
    hp.querySelectorAll('[data-hero]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('click');
        const h = btn.dataset.hero;
        const idx = draft.heroes.indexOf(h);
        if (idx >= 0) draft.heroes.splice(idx, 1);
        else if (draft.heroes.length < 3) draft.heroes.push(h);
        else { draft.heroes.shift(); draft.heroes.push(h); }
        renderBio();
      });
    });

    const hc = $('hero-counter');
    hc.textContent = `${draft.heroes.length}/3`;
    hc.classList.toggle('ok', draft.heroes.length === 3);

    const bg = BACKGROUNDS[draft.background];
    const st = bg.stats;
    $('bg-preview').innerHTML = `
      <div class="preview-stats">
        <div class="pstat"><span>MEK</span><b>${st.mekanik}</b></div>
        <div class="pstat"><span>MAK</span><b>${st.makro}</b></div>
        <div class="pstat"><span>POOL</span><b>${st.heroPool}</b></div>
        <div class="pstat"><span>MNT</span><b>${st.mental}</b></div>
        <div class="pstat"><span>POP</span><b>${st.popularitas}</b></div>
      </div>
      <div class="preview-meta">
        <span>Modal: <strong>${rupiah(bg.uang)}</strong></span>
        <span>Device: <strong>${esc(DEVICES[bg.device].name)}</strong></span>
        <span>Rank: <strong>${esc(bg.rank)}</strong></span>
      </div>`;
  }

  $('btn-random-bio').addEventListener('click', () => {
    audio.play('click');
    $('create-error').classList.add('hidden');
    const [nama, ign] = SAMPLE_NAMES[Math.floor(Math.random() * SAMPLE_NAMES.length)];
    $('in-nama').value = nama;
    $('in-ign').value = ign;
    $('in-umur').value = 16 + Math.floor(Math.random() * 3);
    $('in-kota').value = CITIES[Math.floor(Math.random() * CITIES.length)];
    const roleKeys = Object.keys(ROLES);
    draft.role = roleKeys[Math.floor(Math.random() * roleKeys.length)];
    draft.heroes = HEROES[draft.role].slice().sort(() => Math.random() - 0.5).slice(0, 3);
    const bgKeys = Object.keys(BACKGROUNDS);
    draft.background = bgKeys[Math.floor(Math.random() * bgKeys.length)];
    draft.avatar = randomAvatar(STARTER_OWNED_IDS);
    renderBio();
    renderLook();
    syncStudio(true);
  });

  $('btn-cancel-create').addEventListener('click', () => { audio.play('click'); onCancel(); });
  ['in-nama', 'in-ign', 'in-umur'].forEach(id => {
    $(id).addEventListener('input', () => {
      $('create-error').classList.add('hidden');
      if (id === 'in-ign') syncStudio(false);
    });
  });

  $('create-form').addEventListener('submit', e => {
    e.preventDefault();
    const nama = $('in-nama').value.trim();
    const ign = $('in-ign').value.trim();
    const umur = parseInt($('in-umur').value, 10);
    const kota = $('in-kota').value;
    const err = $('create-error');

    if (nama.length < 2 || ign.length < 2) {
      setTab('bio');
      err.textContent = 'Isi Nama Asli dan IGN (minimal 2 karakter).';
      err.classList.remove('hidden');
      $('in-nama').focus();
      return;
    }
    if (!Number.isFinite(umur) || umur < 15 || umur > 22) {
      setTab('bio');
      err.textContent = 'Umur awal harus di antara 15 sampai 22 tahun.';
      err.classList.remove('hidden');
      $('in-umur').focus();
      return;
    }
    if (draft.heroes.length !== 3) {
      setTab('bio');
      err.textContent = 'Pilih tepat 3 Hero Signature terlebih dahulu.';
      err.classList.remove('hidden');
      return;
    }
    err.classList.add('hidden');
    audio.play('good');
    const fresh = newGame({
      nama, ign, umur, kota,
      role: draft.role,
      heroes: draft.heroes.slice(),
      background: draft.background,
      avatar: normalizeAvatar(draft.avatar),
    });
    saveGame(fresh);
    onSubmit(fresh);
  });

  return {
    open() {
      $('create-error').classList.add('hidden');
      world?.setScene('studio', { avatar: draft.avatar, ign: $('in-ign').value.trim() || 'KAIRO', yaw: 0.28, immediate: true, pose: 'idle' });
      renderBio();
      renderLook();
      setTab('bio');
      syncStudio(false);
      $('in-nama').focus();
    },
  };
}
