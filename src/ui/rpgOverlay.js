import { chemOf, coachNameOf, teammatesOf } from '../engine/teamplay.js';
import { $, createReveal, esc } from './dom.js';
import { resolveDialoguePortrait } from './pixelPortrait.js';

// Diegetic Pixel RPG overlay:
// - Floating NPC name & rotating contextual barks
// - Proximity [E] interact prompt anchored over the nearest station or NPC
// - Classic 16-bit Pixel RPG Dialogue Box with popping portrait bust, nameplate & typewriter
// - Compact touch D-pad for narrow/touch screens
export function createRpgOverlay({
  world,
  audio,
  getState,
  getSettings,
  onOpenWardrobe,
  onOpenAgenda,
  onOpenPhone,
  onSleep,
  onStartStream,
  onHangout,
  onCoachTalk,
  onTeamHangout,
  onLegend,
  onRival,
  onFanMeet,
}) {
  const layer = $('rpg-layer');
  const promptBtn = $('rpg-e-prompt');
  const dialogBox = $('rpg-dialog');
  const dpad = $('rpg-dpad');

  let activeChoices = null;
  let activeOnPick = null;
  let exploreOn = false;
  let worldUiPaused = false;
  let dialogOpen = false;
  let activeReveal = null;
  let barkNodes = new Map();
  let lastNearbyId = null;

  function syncChromeVisibility() {
    const showHints = exploreOn && !dialogOpen && !worldUiPaused;
    $('rpg-hint-bar')?.classList.toggle('hidden', !showHints);
    dpad?.classList.toggle('hidden', !showHints);
    if (!showHints) promptBtn.classList.add('hidden');
  }

  function clearBarks() {
    for (const el of barkNodes.values()) el.remove();
    barkNodes.clear();
  }

  function closeDialog() {
    activeReveal?.finish?.();
    activeReveal = null;
    dialogOpen = false;
    dialogBox.classList.add('hidden');
    dialogBox.classList.remove('rpg-frame');
    dialogBox.innerHTML = '';
    $('story-deck')?.classList.remove('dialog-muted');
    $('netizen-panel')?.classList.remove('dialog-muted');
    syncChromeVisibility();
    world.setFocusOverride(null);
  }

  function openStationDialog(it) {
    if (!it) return;
    audio.play('click');
    world.facePlayerToward?.(it.pos);

    if (it.kind === 'wardrobe') {
      world.setFocusOverride?.(null);
      onOpenWardrobe?.('gaya');
      return;
    }
    if (it.kind === 'shop_gadget') {
      world.setFocusOverride?.(null);
      onOpenWardrobe?.('kantin');
      return;
    }
    if (it.kind === 'trophy') {
      world.setFocusOverride?.(null);
      onOpenWardrobe?.('relasi');
      return;
    }
    if (it.kind === 'ojol') {
      world.setFocusOverride?.(null);
      onOpenPhone?.('ojol');
      return;
    }
    world.setFocusOverride?.(it.focus || it.pos);

    const st = getState?.();
    const npc = it.npcId ? world.getNpcs?.().find(n => n.id === it.npcId) : null;
    const matched = [];
    if (activeChoices?.length && it.match) {
      activeChoices.forEach((c, idx) => {
        if (it.match.test(c.label)) matched.push({ c, idx });
      });
    }

    // Build bespoke interactive Open-World Life-Sim actions by station kind!
    const lifeButtons = [];
    let customLine = null;
    if (it.kind === 'sleep') {
      customLine = 'Kasur empuk siap dipakai istirahat. Tidur sekarang buat ganti hari ke Pagi, pulihkan Energi 100%, dan hapus efek begadang?';
      lifeButtons.push({ act: 'sleep', cls: 'btn-accent', label: 'Tidur & Bangun Pagi (Energi 100%, Hapus Ngantuk)' });
    } else if (it.kind === 'stream') {
      const hasRhea = (st?.relations?.rhea || 0) >= 25;
      customLine = 'Setup kamera & ring light udah nyala! Mau mulai Live Streaming baca komen & cari donasi sekarang?';
      lifeButtons.push({ act: 'stream_solo', cls: 'btn-accent', label: 'Mulai Live Streaming Malam! (Mini-Game Chat & Donasi)' });
      if (hasRhea) lifeButtons.push({ act: 'stream_rhea', cls: 'btn-paper', label: 'Kolab Live Bareng Rhea! (+50% Viewers & +Affinity Rhea)' });
    } else if (it.kind === 'coach_talk') {
      const coach = coachNameOf(st);
      const trust = st?.team?.coachTrust ?? 50;
      const starterTxt = st?.team?.starter ? 'Starter Utama' : 'Rotasi / Cadangan';
      customLine = `${coach}: "Duduk bentar, kita bedah draft dan evaluasi performa tim. Kepercayaan staf ke lu saat ini ${trust}/100 (${starterTxt})."`;
      lifeButtons.push({ act: 'coach_draft', cls: 'btn-accent', label: 'Diskusi Draft & Counter Meta (Energi -6 | +1 Makro, +5 Coach Trust)' });
      lifeButtons.push({ act: 'coach_eval', cls: 'btn-paper', label: 'Minta Evaluasi 1-on-1 & Status Starter (+2 Mental, Info Persaingan Role)' });
    } else if (it.kind === 'team_hangout') {
      const mates = teammatesOf(st);
      const mate = mates[it.mateIndex || 0] || mates[0] || { name: npc?.name || 'Rekan Tim', role: 'PRO' };
      const chVal = chemOf(st, mate.name);
      customLine = `${mate.name} (${mate.role}) nyamperin lu di GH: "Santai dulu bro, chemistry kita sekarang ${chVal}/100. Mau latihan combo, makan bareng satu squad, atau bikin konten GH?"`;
      lifeButtons.push({ act: `team_duo:${mate.name}`, cls: 'btn-accent', label: `Duo Scrim & Latih Combo bareng ${mate.name} (Energi -8 | +12 Chemistry, +1 Makro)` });
      lifeButtons.push({ act: `team_dinner:${mate.name}`, cls: 'btn-paper', label: 'Traktir Makan Bareng Satu Squad GH (Rp 120 rb | +8 Chemistry SEMUA Rekan, +2 Mental)' });
      lifeButtons.push({ act: `team_vlog:${mate.name}`, cls: 'btn-secondary', label: `Ngobrol & Bikin Konten GH bareng ${mate.name} (+6 Chemistry, +2 Popularitas)` });
    } else if (it.kind === 'hangout' && it.relId) {
      const relVal = st?.relations?.[it.relId] || 0;
      const who = npc?.name || it.label;
      customLine = npc?.barks?.[Math.floor((Date.now() / 6000) % npc.barks.length)] || `Ngobrol santai bareng ${who}.`;
      lifeButtons.push({ act: `hang_coffee:${it.relId}`, cls: 'btn-accent', label: `Traktir Kopi & Ngobrol (Rp 45 rb | +12 Affinity, saat ini ${relVal}/100)` });
      lifeButtons.push({ act: `hang_mabar:${it.relId}`, cls: 'btn-paper', label: 'Mabar Santai & Bikin Konten (+10 Affinity, +1 Pop, Energi -8)' });
    } else if (it.kind === 'legend') {
      const hasRetri = !!st?.passives?.includes('retri_anti_indomaret');
      const hasRoam = !!st?.passives?.includes('insting_roamer');
      if (!hasRetri) {
        customLine = 'Bang Rian "KingRetri": "Duduk sini dek. Traktir kopi hitam Rp 25 rb, gua bagiin rahasia timing Retri Anti-Indomaret buat kontes Lord."';
        lifeButtons.push({ act: 'legend_retri', cls: 'btn-accent', label: 'Traktir Kopi Hitam (Rp 25 rb) -> Buka Pasif: Retri Anti-Indomaret!' });
      } else if (!hasRoam) {
        customLine = 'Bang Rian "KingRetri": "Retri lu udah tajam! Mau kopi segelas lagi? Gua ajarin Insting Rotasi Legenda (+5% sukses Makro)."';
        lifeButtons.push({ act: 'legend_roam', cls: 'btn-accent', label: 'Traktir Kopi & Mie (Rp 40 rb) -> Buka Pasif: Insting Rotasi Legenda!' });
      } else {
        customLine = 'Bang Rian "KingRetri": "Semua ilmu gua udah lu serap. Sekarang saatnya lu bikin sejarah sendiri di XO Hall dan panggung dunia!"';
      }
    } else if (it.kind === 'rival') {
      const rv = world.getActiveRival?.() || { player: 'Kairi', team: 'ONIC Esports' };
      const heat = st?.rivalry?.[rv.team] || 0;
      const heatTxt = heat >= 2 ? `Rivalitas PANAS Lv.${heat}!` : heat === 1 ? 'Rivalitas Mulai Panas (Lv.1)' : 'Hubungan Netral';
      customLine = `${rv.player} (${rv.team}) ngelirik lu di lounge backstage (${heatTxt}): "Ketemu juga di XO Hall. Siap adu mekanik di panggung?"`;
      lifeButtons.push({ act: 'rival_scrim', cls: 'btn-accent', label: `Ajukan Scrim Persahabatan lawan ${rv.team} (Energi -8 | +1 Mekanik, +1 Makro)` });
      lifeButtons.push({ act: 'rival_respect', cls: 'btn-paper', label: `Sapa Akrab & Diskusi Meta bareng ${rv.player} (+2 Mental, +1 Makro, Rivalitas Dingin)` });
      lifeButtons.push({ act: 'rival_psywar', cls: 'btn-danger', label: `Panasin Psywar! "Siap-siap pulang cepat ya!" (+4 Pop, Rivalitas +1, Momentum Match!)` });
    } else if (it.kind === 'fanmeet') {
      customLine = 'Puluhan fans bawa jersey dan spanduk nunggu di depan meja Fan Meet XO Hall sambil teriak nama IGN kamu!';
      lifeButtons.push({ act: 'fanmeet', cls: 'btn-accent', label: 'Tanda Tangan Jersey & Foto Bareng Fans (+3 Pop, +2 Mental, Energi -6)' });
    }

    const line = customLine || (npc
      ? (matched.length
        ? npc.barks[Math.floor((Date.now() / 6000) % npc.barks.length)]
        : `${npc.barks[Math.floor((Date.now() / 6000) % npc.barks.length)]} Jadwal utamanya lagi cooldown atau belum aktif minggu ini, mau lihat agenda lain?`)
      : `Kamu berdiri di dekat ${it.label}. Pilih aktivitas yang mau kamu lakukan sekarang.`);

    const portrait = resolveDialoguePortrait({
      npcId: npc ? it.npcId : null,
      npcName: npc ? npc.name : '',
      speaker: npc ? npc.name : '',
      tag: npc ? npc.role : 'LOKASI',
      title: it.label,
      state: getState?.(),
    });

    dialogOpen = true;
    $('story-deck')?.classList.add('dialog-muted');
    $('netizen-panel')?.classList.add('dialog-muted');
    syncChromeVisibility();
    dialogBox.classList.remove('hidden');
    dialogBox.classList.add('rpg-frame');
    dialogBox.innerHTML = `
      <span class="dlg-corner tl" aria-hidden="true"></span>
      <span class="dlg-corner tr" aria-hidden="true"></span>
      <span class="dlg-corner bl" aria-hidden="true"></span>
      <span class="dlg-corner br" aria-hidden="true"></span>
      <div class="dlg-portrait-col">
        <img class="dlg-portrait-img" src="${portrait.src}" alt="" aria-hidden="true" />
        <div class="dlg-nameplate">${esc(portrait.name)}</div>
      </div>
      <div class="dlg-content-col">
        <div class="rpg-dlg-head">
          <span class="story-tag gold">${esc(npc ? npc.role : 'LOKASI')}</span>
          <strong>${esc(npc ? npc.name : it.label)}</strong>
        </div>
        <div class="story-body-wrap">
          <p class="rpg-dlg-text" id="rpg-dlg-text"></p>
          <span class="dlg-next-arrow hidden" id="rpg-dlg-arrow" aria-hidden="true"></span>
        </div>
        <div class="rpg-dlg-actions">
          ${lifeButtons.map(lb => `<button type="button" class="btn ${lb.cls}" data-life-act="${esc(lb.act)}">${esc(lb.label)}</button>`).join('')}
          ${matched.map(m => `
            <button type="button" class="choice-btn" data-rpg-pick="${m.idx}">
              <span class="choice-key" aria-hidden="true">${m.idx + 1}</span>
              <span class="choice-label">${esc(m.c.label)}</span>
              ${m.c.hint ? `<span class="choice-hint">${esc(m.c.hint)}</span>` : ''}
            </button>`).join('')}
          ${!matched.length && !lifeButtons.length ? '<button type="button" class="btn btn-accent" data-rpg-agenda="1">Buka Daftar Agenda Minggu Ini</button>' : ''}
          ${it.npcId === 'maman' ? '<button type="button" class="btn btn-secondary" data-rpg-shop="1">Buka Kantin & Toko Gadget</button>' : ''}
          <button type="button" class="btn btn-ghost" data-rpg-close="1">Tutup & Lanjut Jalan [Esc]</button>
        </div>
      </div>`;

    const txtEl = dialogBox.querySelector('#rpg-dlg-text');
    const arrEl = dialogBox.querySelector('#rpg-dlg-arrow');
    activeReveal = createReveal(
      txtEl,
      `"${line}"`,
      getSettings?.()?.textSpeed || 'fast',
      () => arrEl?.classList.remove('hidden'),
      () => audio.play('blip', portrait.pitch),
    );
    txtEl.addEventListener('click', () => activeReveal?.finish?.());

    dialogBox.querySelectorAll('[data-life-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.lifeAct;
        audio.play('click');
        closeDialog();
        if (act === 'sleep') onSleep?.();
        else if (act === 'stream_solo') onStartStream?.(false);
        else if (act === 'stream_rhea') onStartStream?.(true);
        else if (act === 'coach_draft') onCoachTalk?.('draft');
        else if (act === 'coach_eval') onCoachTalk?.('eval');
        else if (act.startsWith('team_duo:')) onTeamHangout?.(act.slice(9), 'duo');
        else if (act.startsWith('team_dinner:')) onTeamHangout?.(act.slice(12), 'dinner');
        else if (act.startsWith('team_vlog:')) onTeamHangout?.(act.slice(10), 'vlog');
        else if (act.startsWith('hang_coffee:')) onHangout?.(act.split(':')[1], 'coffee');
        else if (act.startsWith('hang_mabar:')) onHangout?.(act.split(':')[1], 'mabar');
        else if (act === 'legend_retri') onLegend?.('retri_anti_indomaret');
        else if (act === 'legend_roam') onLegend?.('insting_roamer');
        else if (act === 'rival_scrim') onRival?.('scrim');
        else if (act === 'rival_respect') onRival?.('respect');
        else if (act === 'rival_psywar') onRival?.('psywar');
        else if (act === 'fanmeet') onFanMeet?.();
      });
    });
    dialogBox.querySelectorAll('[data-rpg-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.rpgPick, 10);
        audio.play('click');
        closeDialog();
        activeOnPick?.(idx);
      });
    });
    dialogBox.querySelector('[data-rpg-agenda]')?.addEventListener('click', () => {
      audio.play('click');
      closeDialog();
      onOpenAgenda?.();
    });
    dialogBox.querySelector('[data-rpg-shop]')?.addEventListener('click', () => {
      audio.play('click');
      closeDialog();
      onOpenWardrobe?.('kantin');
    });
    dialogBox.querySelector('[data-rpg-close]')?.addEventListener('click', () => {
      audio.play('click');
      closeDialog();
    });
    dialogBox.querySelector('button')?.focus?.({ preventScroll: true });
  }

  promptBtn.addEventListener('click', () => {
    const nb = world.getNearbyInteractable?.();
    if (nb) openStationDialog(nb);
  });

  world.setInteractHandler?.(it => {
    if (!exploreOn || dialogOpen) return;
    openStationDialog(it);
  });

  // Mobile touch D-pad wiring
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  dpad?.querySelectorAll('[data-dir]').forEach(btn => {
    const [dx, dz] = dirs[btn.dataset.dir] || [0, 0];
    const start = e => { e.preventDefault(); world.setTouchMove?.(dx, dz); };
    const stop = e => { e.preventDefault(); world.setTouchMove?.(0, 0); };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  });
  $('dpad-act')?.addEventListener('click', () => {
    const nb = world.getNearbyInteractable?.();
    if (nb) openStationDialog(nb);
  });

  function sync() {
    if (!exploreOn || worldUiPaused) {
      promptBtn.classList.add('hidden');
      for (const el of barkNodes.values()) el.style.opacity = '0';
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const npcs = world.getNpcs?.() || [];
    const seen = new Set();
    const tickSlot = Math.floor(Date.now() / 6500);

    // Project compact NPC name + subtle rotating bark chips (clamped clear of top HUD & LIVE ticker!)
    const minBarkY = w <= 768 ? 196 : 162;
    for (const npc of npcs) {
      seen.add(npc.id);
      let el = barkNodes.get(npc.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'npc-bark';
        layer.appendChild(el);
        barkNodes.set(npc.id, el);
      }
      const pt = world.project(npc.pos);
      if (!pt || pt.x < 70 || pt.x > w - 70 || pt.y < 100 || pt.y > h - 96) {
        el.style.opacity = '0';
        continue;
      }
      const bark = npc.barks[tickSlot % npc.barks.length];
      const nextText = `${npc.name}: "${bark}"`;
      if (el.dataset.txt !== nextText) {
        el.dataset.txt = nextText;
        el.innerHTML = `<strong>${esc(npc.name)}</strong><span>${esc(bark)}</span>`;
      }
      el.style.opacity = dialogOpen ? '0' : '1';
      const yPos = Math.max(minBarkY, pt.y);
      el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(yPos)}px, 0) translate(-50%, -100%)`;
    }
    for (const [id, el] of barkNodes) {
      if (!seen.has(id)) { el.remove(); barkNodes.delete(id); }
    }

    // Project proximity [E] interact prompt over nearest object/NPC
    const nb = dialogOpen ? null : world.getNearbyInteractable?.();
    if (!nb) {
      lastNearbyId = null;
      promptBtn.classList.add('hidden');
      return;
    }
    const pt = world.project(nb.pos);
    if (!pt || pt.x < 60 || pt.x > w - 60 || pt.y < 96 || pt.y > h - 60) {
      promptBtn.classList.add('hidden');
      return;
    }
    if (lastNearbyId !== nb.id) {
      lastNearbyId = nb.id;
      promptBtn.innerHTML = `<span class="pin-key" aria-hidden="true">E</span><span class="pin-text"><strong>${esc(nb.label)}</strong><small>${esc(nb.action)}</small></span>`;
    }
    promptBtn.classList.remove('hidden');
    promptBtn.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y - 10)}px, 0) translate(-50%, -100%)`;
  }

  world.onProject(sync);

  return {
    setExplore(on, choices = null, onPick = null) {
      exploreOn = !!on;
      worldUiPaused = false;
      activeChoices = choices;
      activeOnPick = onPick;
      if (!exploreOn) {
        closeDialog();
        clearBarks();
        promptBtn.classList.add('hidden');
      }
      layer.classList.toggle('hidden', !exploreOn);
      syncChromeVisibility();
    },
    setWorldUiPaused(paused) {
      worldUiPaused = !!paused;
      syncChromeVisibility();
      if (worldUiPaused) {
        for (const el of barkNodes.values()) el.style.opacity = '0';
      }
    },
    isDialogOpen: () => dialogOpen,
    closeDialog,
    openStationDialog,
  };
}
