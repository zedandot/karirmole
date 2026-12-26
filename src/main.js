import './style.css';
import { mplTeamByName } from './data/db.js';
import { CG_GALLERY, PASSIVES_META, RELATIONS_META } from './data/lifesim.js';
import { AudioEngine } from './engine/audio.js';
import { Career } from './engine/career.js';
import { addRelation, advanceTime, applyDelta, deleteSave, firstEmptySlot, getActiveSlot, hasSave, listSlots, loadGame, loadSettings, recordTransaction, rupiah, saveGame, saveSettings, setActiveSlot, sleepAtBase, tierLabel, unlockCg, unlockPassive } from './engine/state.js';
import { addChem, addChemAll, avgChem, coachNameOf, teammatesOf } from './engine/teamplay.js';
import { World } from './scene/world.js';
import { createCharacterCreator } from './ui/creator.js';
import { $, esc, iconSvg } from './ui/dom.js';
import { renderEnding } from './ui/ending.js';
import { createHotspotLayer } from './ui/hotspots.js';
import { createHud } from './ui/hud.js';
import { createMinigameController } from './ui/minigame.js';
import { createModalShell } from './ui/modalShell.js';
import { renderDatabase, renderSettings } from './ui/modals.js';
import { renderPhoneModal } from './ui/phoneModal.js';
import { renderPixelCgDataUrl } from './ui/pixelCg.js';
import { renderRpgMenuModal } from './ui/rpgMenuModal.js';
import { createRpgOverlay } from './ui/rpgOverlay.js';
import { renderSaveSlots } from './ui/saveSlotsModal.js';

let settings = loadSettings();
const audio = new AudioEngine(settings.audio);
let world = null;
let state = null;
let runId = 0;
let hudHidden = false;

// Null-safe world stub if WebGL fails (R-27 error fallback)
const stubWorld = {
  freeCam: false, isPaused: true,
  setScene() {}, setTitleMode() {}, setTimeSlot() {}, mapMoment() {}, mapSpell() {}, setFreeCam() {}, setPaused() {},
  setFocusOverride() {}, getHotspots: () => [], onProject() {}, project: () => null,
  setExploreMode() {}, setPlayerAppearance() {}, setStudioAvatar() {}, setStudioYaw() {},
  spinStudio() {}, setStudioPose() {}, setTouchMove() {}, setInteractHandler() {},
  getNearbyInteractable: () => null, getInteractables: () => [], getNpcs: () => [],
  getActiveRival: () => null, getPlayerPos: () => null, facePlayerToward() {}, applyQuality() {}, shake() {}, confetti() {},
};

const SCREENS = {
  title: $('screen-title'),
  create: $('screen-create'),
  play: $('screen-play'),
  ending: $('screen-ending'),
};

function setTitleCursor(targetBtn) {
  document.querySelectorAll('.title-menu-item').forEach(b => b.classList.toggle('is-cursor', b === targetBtn));
}

function showScreen(name) {
  for (const [k, el] of Object.entries(SCREENS)) el.classList.toggle('hidden', k !== name);
  world?.setTitleMode?.(name === 'title');
  if (name === 'title') refreshTitle();
}

function refreshTitle() {
  const btn = $('btn-continue');
  const slots = listSlots();
  const filled = slots.filter(x => !x.empty && !x.summary.ended);
  btn.classList.remove('hidden');
  if (filled.length) {
    const active = slots.find(x => x.slot === getActiveSlot() && !x.empty) || filled[0];
    btn.innerHTML = `<span class="menu-cursor" aria-hidden="true"></span><span class="menu-label">LANJUTKAN KARIR</span> <span class="menu-sub">${active.summary.ign} (${active.summary.tier}, M${active.summary.week}) | ${filled.length}/3 SLOT</span>`;
    setTitleCursor(btn);
  } else {
    btn.innerHTML = `<span class="menu-cursor" aria-hidden="true"></span><span class="menu-label">LANJUTKAN KARIR</span> <span class="menu-sub">0/3 SLOT</span>`;
    setTitleCursor($('btn-new'));
  }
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

function syncPlayer3d(pop = false) {
  if (!state || !world) return;
  world.setPlayerAppearance?.(state.player.avatar, teamVisualFor(state), state.player.ign, pop);
}

const modal = createModalShell(audio, {
  onToggle: isOpen => {
    if (!isOpen) world?.setFocusOverride?.(null);
    const agendaExpanded = !!hud?.getPrompt()?.isAgenda && !$('story-deck')?.classList.contains('compact');
    rpgOverlay?.setWorldUiPaused?.(isOpen || agendaExpanded);
  },
});
let hotspots = null;
let rpgOverlay = null;
let minigame = null;
let hud = null;

function returnToTitle() {
  modal.close();
  runId++;
  hud.clearPrompt();
  hotspots?.clear();
  $('minigame-overlay').classList.add('hidden');
  state = null;
  setCamMode(false);
  world.setScene('warkop');
  showScreen('title');
}

function currentZoneOpts() {
  if (!state) return {};
  const t = state.team;
  const base = {
    trophyCount: state.trophies?.length || 0,
    jerseys: state.jerseysEarned || [],
    week: state.week || 1,
    role: state.player?.role || 'JG',
  };
  if (!t) return base;
  const mt = t.mplId ? mplTeamByName(t.mplId) : (t.parent ? mplTeamByName(t.parent) : null);
  const mates = teammatesOf(state);
  const coachName = coachNameOf(state);
  const mateName = mates[0]?.name || 'Rekan Tim';
  return { ...base, teamName: t.name, short: mt?.short || t.name.slice(0, 4).toUpperCase(), color: mt?.color || '#2a6df4', accent: mt?.accent || '#7fd3ff', coachName, mateName, mates };
}

function showCgModal(cgId) {
  const cg = CG_GALLERY[cgId];
  if (!cg || !state) return;
  const src = renderPixelCgDataUrl(cgId, state.player.ign);
  audio.play('win');
  modal.open(`CG Event: ${cg.title}`, box => {
    box.innerHTML = `
      <div class="cg-showcase">
        <img class="cg-modal-img" src="${src}" alt="${esc(cg.title)}" />
        <p class="modal-note">${esc(cg.caption)}</p>
        <button type="button" class="btn btn-accent" data-cg-ok="1">Simpan ke Galeri & Lanjut</button>
      </div>`;
    box.querySelector('[data-cg-ok]')?.addEventListener('click', () => { audio.play('click'); modal.close(); });
  });
}

function openPhone(initialApp = 'chat') {
  if (!state) return;
  modal.open('MolePhone 5G', box => renderPhoneModal(box, {
    state,
    audio,
    initialApp,
    onStateChanged: ({ changes } = {}) => {
      if (changes?.length) hud.showChanges(changes);
      hud.refresh();
    },
    onTravel: zone => {
      world.setScene(zone.id, currentZoneOpts());
      world.resetPlayerSpawn?.();
      world.setTimeSlot?.(state.timeSlot ?? 2);
      const isExplore = hud.getPrompt()?.choices && $('story-tag')?.textContent === 'AGENDA';
      if (isExplore) world.setExploreMode?.(true);
      syncPlayer3d(false);
      hud.refresh();
      hud.pushToast(`Tiba di ${zone.name}!`, 'pos');
    },
    onResetPos: () => {
      world.resetPlayerSpawn?.();
      hud.pushToast('Posisi karakter di-reset ke titik aman!', 'pos');
    },
    onShowCg: cgId => showCgModal(cgId),
    onClose: () => modal.close(),
  }));
}

function openRpgMenu(initialTab = 'gaya') {
  if (!state) return;
  modal.open('Menu Karir', box => renderRpgMenuModal(box, {
    state,
    settings,
    audio,
    initialTab,
    onStateChanged: ({ changes, pop } = {}) => {
      syncPlayer3d(!!pop);
      if (changes?.length) hud.showChanges(changes);
      hud.refresh();
    },
    onSettingsChanged: next => {
      settings = next;
      saveSettings(settings);
      audio.setEnabled(settings.audio);
      world.applyQuality(settings);
      hud.updateGmBadge();
    },
    onLoadSlot: loaded => {
      modal.close();
      startCareerLoop(loaded);
      hud.pushToast(`Slot ${getActiveSlot()} dimuat.`, 'pos');
    },
    onResetSave: () => {
      deleteSave();
      returnToTitle();
      hud.pushToast('Slot save aktif dihapus.', 'neg');
    },
    onBackTitle: () => returnToTitle(),
    onShowCg: cgId => showCgModal(cgId),
    onClose: () => modal.close(),
  }), { cozy: true });
}

function openSaveSlotsFromTitle() {
  modal.open('Pilih Slot Karir (3 Slot)', box => renderSaveSlots(box, {
    audio,
    mode: 'load',
    onLoadSlot: loaded => {
      modal.close();
      startCareerLoop(loaded);
    },
    onNewInSlot: slotNum => {
      setActiveSlot(slotNum);
      modal.close();
      showScreen('create');
      creator.open();
    },
    onSaved: () => refreshTitle(),
  }));
}

function syncPauseButtons() {
  const paused = !!world?.isPaused;
  const titleBtn = $('btn-title-pause3d');
  titleBtn.innerHTML = iconSvg(paused ? 'play' : 'pause');
  titleBtn.setAttribute('aria-label', paused ? 'Lanjutkan animasi diorama' : 'Jeda animasi diorama');
  titleBtn.setAttribute('title', paused ? 'Lanjutkan animasi' : 'Jeda animasi');
  titleBtn.setAttribute('aria-pressed', String(paused));

  const hudBtn = $('btn-pause3d');
  hudBtn.innerHTML = `${iconSvg(paused ? 'play' : 'pause')}<span>${paused ? 'Lanjut' : 'Jeda'}</span>`;
  hudBtn.setAttribute('aria-pressed', String(paused));
}

function togglePause3d() {
  audio.play('click');
  world.setPaused(!world.isPaused);
  syncPauseButtons();
}

function setCamMode(on) {
  world.setFocusOverride?.(null);
  world.setFreeCam(on);
  $('cam-banner').classList.toggle('hidden', !on);
  $('btn-cam').setAttribute('aria-pressed', String(!!on));
  rpgOverlay?.setWorldUiPaused?.(!!on);
  if (!on) {
    hudHidden = false;
    $('screen-play').classList.remove('hud-hidden');
    $('btn-toggle-hud').textContent = 'Sembunyikan HUD';
  }
}

function openSettingsModal(inGame) {
  modal.open('Pengaturan', box => renderSettings(
    box, settings,
    next => {
      settings = next;
      saveSettings(settings);
      audio.setEnabled(settings.audio);
      world.applyQuality(settings);
      hud.updateGmBadge();
    },
    () => {
      deleteSave();
      modal.close();
      runId++;
      hud.clearPrompt();
      hotspots?.clear();
      $('minigame-overlay').classList.add('hidden');
      state = null;
      setCamMode(false);
      world.setScene('warkop');
      showScreen('title');
      hud.pushToast('Data save dihapus.', 'neg');
    },
    () => {
      modal.close();
      runId++;
      hud.clearPrompt();
      hotspots?.clear();
      $('minigame-overlay').classList.add('hidden');
      setCamMode(false);
      world.setScene('warkop');
      showScreen('title');
    },
    inGame,
  ));
}

function startCareerLoop(gameState) {
  runId++;
  const myRun = runId;
  state = gameState;
  setCamMode(false);
  showScreen('play');
  syncPlayer3d(false);
  // Auto-collapse Netizen rail on compact mobile screens so the 3D pixel world stays wide open!
  if (window.innerHeight <= 540 || window.innerWidth <= 768) {
    const np = $('netizen-panel');
    const tb = $('btn-toggle-feed');
    if (np && !np.classList.contains('collapsed')) {
      np.classList.add('collapsed');
      if (tb) { tb.textContent = 'Buka'; tb.setAttribute('aria-expanded', 'false'); }
    }
  }
  hud.refresh();
  hud.hydrateFeed();

  const io = {
    get settings() { return settings; },
    world,
    audio,
    present: o => hud.present(() => myRun === runId, o),
    minigame: (kind, opts) => {
      if (myRun !== runId || !minigame) return Promise.resolve({ played: false, bonus: 0 });
      $('story-deck').classList.add('hidden');
      $('netizen-panel').classList.add('dialog-muted');
      rpgOverlay?.setWorldUiPaused?.(true);
      return minigame.run(kind, opts).finally(() => {
        if (myRun === runId) {
          $('story-deck').classList.remove('hidden');
          $('netizen-panel').classList.remove('dialog-muted');
          rpgOverlay?.setWorldUiPaused?.(false);
        }
      });
    },
    refresh: () => { if (myRun === runId) { syncPlayer3d(false); hud.refresh(); } },
    changes: list => { if (myRun === runId) hud.showChanges(list); },
    toast: msg => { if (myRun === runId) { audio.play('toast'); hud.pushToast(msg); } },
    shoutCaster: (txt, tone) => { if (myRun === runId) hud.shoutCaster(txt, tone); },
    showCg: cgId => { if (myRun === runId) showCgModal(cgId); },
    feed: items => { if (myRun === runId) hud.pushFeed(items); },
    news: txt => {
      if (myRun !== runId) return;
      state.news.push(txt);
      if (state.news.length > 20) state.news.shift();
      $('news-text').textContent = txt;
    },
    thinking: on => { if (myRun === runId) $('story-thinking').classList.toggle('hidden', !on); },
    showStandings: () => {},
    ending: async s => { if (myRun === runId) { world.setExploreMode(false); renderEnding(s); showScreen('ending'); } },
  };

  if (import.meta.env.DEV || location.search.includes('test=1')) window.__state = () => state;
  new Career(io, state).run().catch(err => {
    console.error('Career loop error:', err);
    hud.pushToast('Terjadi kesalahan simulasi. Cek console.', 'neg');
  });
}

// Boot WebGL with loading state and graceful fallback (R-27)
try {
  world = new World($('stage3d'), settings);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) world.setPaused(true);
} catch (err) {
  console.error('WebGL boot failed:', err);
  world = stubWorld;
  $('boot-error-msg').textContent = `WebGL tidak dapat dimulai (${err.message}). Kamu tetap bisa bermain dalam mode teks.`;
  $('boot-error').classList.remove('hidden');
}

const creator = createCharacterCreator({
  audio,
  world,
  onCancel: () => { world.setScene('warkop'); showScreen('title'); },
  onSubmit: fresh => {
    saveGame(fresh, getActiveSlot());
    startCareerLoop(fresh);
  },
});

hotspots = createHotspotLayer({ world, audio });
rpgOverlay = createRpgOverlay({
  world,
  audio,
  getState: () => state,
  getSettings: () => settings,
  onOpenWardrobe: tab => openRpgMenu(tab || 'gaya'),
  onOpenAgenda: () => hud?.applyCompact(false),
  onOpenPhone: app => openPhone(app || 'chat'),
  onSleep: () => {
    if (!state) return;
    const res = sleepAtBase(state);
    world.setTimeSlot?.(state.timeSlot);
    saveGame(state);
    audio.play('good');
    if (res.changes?.length) hud.showChanges(res.changes);
    hud.refresh();
    hud.pushToast(res.label || 'Tidur nyenyak! Energi 100%!', 'pos');
  },
  onStartStream: async rheaCoop => {
    if (!state || !minigame) return;
    if (state.energi < 10) { audio.play('bad'); hud.pushToast('Energi terlalu tipis buat Live Stream! Tidur dulu.', 'neg'); return; }
    $('story-deck').classList.add('hidden');
    $('netizen-panel').classList.add('dialog-muted');
    rpgOverlay?.setWorldUiPaused?.(true);
    const res = await minigame.run('stream', {
      ign: state.player.ign,
      popularitas: state.stats.popularitas,
      hasRingLight: !!state.accessories?.includes('ring_light'),
      rheaCoop: !!rheaCoop,
      isNight: state.timeSlot === 3,
    });
    $('story-deck').classList.remove('hidden');
    $('netizen-panel').classList.remove('dialog-muted');
    rpgOverlay?.setWorldUiPaused?.(false);
    if (!res?.played) return;
    state.streamCount = (state.streamCount || 0) + 1;
    advanceTime(state, 1);
    world.setTimeSlot?.(state.timeSlot);
    const ch = applyDelta(state, { energi: -10, uang: res.uang, popularitas: res.popularitas, mental: res.mental });
    recordTransaction(state, rheaCoop ? 'Donasi Kolab Live x Rhea' : 'Donasi Live Streaming', res.uang);
    hud.showChanges(ch);
    hud.pushFeed([{
      user: '@tiktok_mlbb_clips',
      text: `${state.player.ign}${rheaCoop ? ' x Rhea' : ''} live tembus ${res.viewers.toLocaleString('id-ID')} viewers! Roast haters-nya kocak abis!`,
      mood: 'pos',
    }]);
    let unlockedCg = null;
    if (rheaCoop) {
      const rr = addRelation(state, 'rhea', 14);
      unlockedCg = rr.unlockedCg;
    }
    saveGame(state);
    hud.refresh();
    if (unlockedCg) showCgModal(unlockedCg);
  },
  onHangout: (relId, mode) => {
    if (!state) return;
    const meta = RELATIONS_META.find(r => r.id === relId);
    const who = meta?.name || relId;
    if (mode === 'coffee') {
      if (state.uang < 45000) { audio.play('bad'); hud.pushToast('Saldo kurang buat traktir kopi (Rp 45 rb).', 'neg'); return; }
      const ch = applyDelta(state, { uang: -45000, mental: 2 });
      recordTransaction(state, `Ngopi bareng ${who}`, -45000);
      const rr = addRelation(state, relId, 12);
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.refresh();
      hud.pushToast(`Hangout seru bareng ${who}! Affinity +${rr.delta} (${rr.after}/100)`, 'pos');
      if (rr.unlockedCg) showCgModal(rr.unlockedCg);
    } else {
      if (state.energi < 8) { audio.play('bad'); hud.pushToast('Energi tipis buat mabar santai! Istirahat dulu.', 'neg'); return; }
      const ch = applyDelta(state, { energi: -8, popularitas: 1, form: 1 });
      const rr = addRelation(state, relId, 10);
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.refresh();
      hud.pushToast(`Mabar & bikin konten bareng ${who}! Affinity +${rr.delta} (${rr.after}/100)`, 'pos');
      if (rr.unlockedCg) showCgModal(rr.unlockedCg);
    }
  },
  onCoachTalk: mode => {
    if (!state || !state.team) return;
    const coach = coachNameOf(state);
    if (mode === 'draft') {
      if (state.energi < 6) { audio.play('bad'); hud.pushToast('Energi terlalu tipis buat bedah draft! Istirahat dulu.', 'neg'); return; }
      const ch = applyDelta(state, { energi: -6, makro: 1, coachTrust: 5 });
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.refresh();
      hud.pushToast(`Diskusi draft bareng ${coach}! Makro +1, Coach Trust +5.`, 'pos');
    } else {
      const ch = applyDelta(state, { mental: 2 });
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.refresh();
      const rivalTxt = state.team.rivals?.length ? ` Saingan slot: ${state.team.rivals.join(' / ')}.` : '';
      const avg = Math.round(avgChem(state));
      hud.pushToast(`${coach}: Trust ${state.team.coachTrust}/100 | Chem Squad ${avg}/100.${rivalTxt}`, 'pos');
    }
  },
  onTeamHangout: (mateName, mode) => {
    if (!state || !state.team) return;
    if (mode === 'duo') {
      if (state.energi < 8) { audio.play('bad'); hud.pushToast('Energi tipis buat duo scrim! Tidur dulu.', 'neg'); return; }
      const ch = applyDelta(state, { energi: -8, makro: 1, form: 1 });
      const res = addChem(state, mateName, 12);
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.refresh();
      hud.pushToast(`Duo scrim bareng ${mateName}! Chemistry ${res.after}/100${res.crossed ? ' (NAIK LEVEL!)' : ''}`, 'pos');
    } else if (mode === 'dinner') {
      if (state.uang < 120000) { audio.play('bad'); hud.pushToast('Saldo kurang buat traktir satu squad GH (Rp 120 rb).', 'neg'); return; }
      const ch = applyDelta(state, { uang: -120000, mental: 2, form: 1 });
      recordTransaction(state, `Traktir Makan Squad ${state.team.name}`, -120000);
      const crossed = addChemAll(state, 8);
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('win');
      hud.showChanges(ch);
      hud.pushFeed([{ user: '@vlog_gh_id', text: `${state.player.ign} traktir makan bareng satu squad ${state.team.name}! Chemistry GH makin nempel!`, mood: 'pos' }]);
      hud.refresh();
      hud.pushToast(`Makan bareng satu squad pecah! Chemistry semua rekan +8${crossed ? ` (${crossed} naik level!)` : ''}`, 'pos');
    } else {
      if (state.energi < 5) { audio.play('bad'); hud.pushToast('Energi tipis buat bikin konten GH!', 'neg'); return; }
      const ch = applyDelta(state, { energi: -5, popularitas: 2, mental: 1 });
      const res = addChem(state, mateName, 6);
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      saveGame(state);
      audio.play('good');
      hud.showChanges(ch);
      hud.pushFeed([{ user: '@tiktok_mlbb_clips', text: `Konten GH ${state.player.ign} bareng ${mateName} lucu parah, aura satu tim keliatan kompak!`, mood: 'pos' }]);
      hud.refresh();
      hud.pushToast(`Konten GH bareng ${mateName} naik! Chemistry ${res.after}/100, Pop +2.`, 'pos');
    }
  },
  onLegend: passiveId => {
    if (!state) return;
    const cost = passiveId === 'retri_anti_indomaret' ? 25000 : 40000;
    if (state.uang < cost) { audio.play('bad'); hud.pushToast(`Saldo kurang (${rupiah(cost)}) buat traktir kopi Bang Rian.`, 'neg'); return; }
    const ch = applyDelta(state, { uang: -cost, mekanik: 1, makro: 1 });
    recordTransaction(state, 'Traktir Kopi Bang Rian "KingRetri"', -cost);
    unlockPassive(state, passiveId);
    const firstCg = unlockCg(state, 'cg_legenda');
    saveGame(state);
    audio.play('win');
    hud.showChanges(ch);
    hud.refresh();
    hud.pushToast(`Pasif Rahasia terbuka: ${PASSIVES_META[passiveId]?.name}!`, 'pos');
    if (firstCg) showCgModal('cg_legenda');
  },
  onRival: mode => {
    if (!state) return;
    const rv = world.getActiveRival?.() || { player: 'Kairi', team: 'ONIC Esports' };
    if (!state.rivalry) state.rivalry = {};
    if (mode === 'scrim') {
      if (state.energi < 8) { audio.play('bad'); hud.pushToast('Energi kurang buat scrim persahabatan! Istirahat dulu.', 'neg'); return; }
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      state.rivalry[rv.team] = Math.max(0, (state.rivalry[rv.team] || 0) - 1);
      const ch = applyDelta(state, { energi: -8, mekanik: 1, makro: 1, form: 1 });
      audio.play('good');
      hud.showChanges(ch);
      hud.pushFeed([{ user: '@info_scrim_id', text: `Tercyduk! Tim ${state.player.ign} baru kelar scrim tertutup lawan ${rv.team} (${rv.player}) di XO Hall!`, mood: 'pos' }]);
      hud.pushToast(`Scrim persahabatan lawan ${rv.team} sukses! +1 MEK, +1 MAK.`, 'pos');
    } else if (mode === 'respect') {
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      state.rivalry[rv.team] = Math.max(0, (state.rivalry[rv.team] || 0) - 1);
      const ch = applyDelta(state, { mental: 2, makro: 1 });
      audio.play('good');
      hud.showChanges(ch);
      hud.pushToast(`Diskusi meta bareng ${rv.player} (${rv.team})! Rivalitas mereda.`, 'pos');
    } else {
      advanceTime(state, 1);
      world.setTimeSlot?.(state.timeSlot);
      state.rivalry[rv.team] = (state.rivalry[rv.team] || 0) + 1;
      const ch = applyDelta(state, { popularitas: 4, form: 1 });
      audio.play('good');
      hud.showChanges(ch);
      hud.shoutCaster(`PSYWAR BACKSTAGE! ${state.player.ign.toUpperCase()} TANTANG ${rv.player.toUpperCase()}!!`, 'gold');
      hud.pushFeed([{ user: '@dramasena_mlbb', text: `PANAS! ${state.player.ign} kepergok psywar langsung ke ${rv.player} (${rv.team}) di backstage XO Hall! Rivalitas Lv.${state.rivalry[rv.team]}!`, mood: 'pos' }]);
      hud.pushToast(`Rivalitas lawan ${rv.team} naik ke Lv.${state.rivalry[rv.team]}! (+Momentum saat ketemu di stage)`, 'pos');
    }
    saveGame(state);
    hud.refresh();
  },
  onFanMeet: () => {
    if (!state) return;
    if (state.energi < 6) { audio.play('bad'); hud.pushToast('Energi terlalu tipis buat Fan Meet!', 'neg'); return; }
    const ch = applyDelta(state, { energi: -6, popularitas: 3, mental: 2 });
    advanceTime(state, 1);
    world.setTimeSlot?.(state.timeSlot);
    world.confetti();
    audio.play('win');
    hud.showChanges(ch);
    hud.pushFeed([{ user: '@fans_xohall', text: `Barusan dapet tanda tangan jersey & foto bareng ${state.player.ign} di lobi XO Hall! Ramah banget!`, mood: 'pos' }]);
    saveGame(state);
    hud.refresh();
    hud.pushToast('Fan Meet XO Hall pecah! Popularitas & Mental naik!', 'pos');
  },
});
minigame = createMinigameController({ world, audio });
hud = createHud({ audio, world, hotspots, rpgOverlay, getSettings: () => settings, getState: () => state });

// Wire Title, HUD & Ending actions
document.querySelectorAll('[data-preview]').forEach(btn => {
  btn.addEventListener('click', () => {
    audio.play('click');
    document.querySelectorAll('[data-preview]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const k = btn.dataset.preview;
    if (k === 'gh') world.setScene('gh', { teamName: 'ONIC Esports', short: 'ONIC', color: '#f9c80e', accent: '#00bcd4', coachName: 'Coach CW', mateName: 'Kairi' });
    else if (k === 'stage') world.setScene('stage', { left: 'RRQ Hoshi', right: 'EVOS', title: 'MPL ID SEASON 18', score: [2, 1], leftColor: '#ffcc80', rightColor: '#4fc3f7' });
    else if (k === 'intl') world.setScene('intl', { left: 'Bigetron by Vitality', right: 'Aurora Gaming PH', title: 'M8 WORLD CHAMPIONSHIP', score: [3, 2], leftColor: '#ffd23f', rightColor: '#38bdf8', big: true });
    else if (k === 'map') { world.setScene('map', { ourColor: '#3fa9ff', oppColor: '#ff4d4d', role: 'MID' }); world.mapMoment('lord', 0.4); }
    else world.setScene('warkop');
  });
});

$('btn-continue').addEventListener('click', () => {
  audio.play('click');
  openSaveSlotsFromTitle();
});
$('btn-new').addEventListener('click', () => {
  audio.play('click');
  const empty = firstEmptySlot();
  if (empty) {
    setActiveSlot(empty);
    showScreen('create');
    creator.open();
  } else {
    openSaveSlotsFromTitle();
  }
});
$('btn-title-db').addEventListener('click', () => { audio.play('click'); modal.open('Database Skena MLBB 2026/2027', b => renderDatabase(b, state)); });
$('btn-title-settings').addEventListener('click', () => { audio.play('click'); openSettingsModal(false); });
$('btn-title-pause3d').addEventListener('click', togglePause3d);

// Title menu hover/focus pixel cursor sync + ArrowUp/ArrowDown retro navigation
document.querySelectorAll('.title-menu-item').forEach(btn => {
  btn.addEventListener('mouseenter', () => setTitleCursor(btn));
  btn.addEventListener('focus', () => setTitleCursor(btn));
});
$('screen-title').addEventListener('keydown', e => {
  if (modal.isOpen() || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  const items = [...document.querySelectorAll('.title-menu-item:not(.hidden)')];
  if (!items.length) return;
  e.preventDefault();
  const cur = Math.max(0, items.findIndex(b => b.classList.contains('is-cursor')));
  const next = items[(cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
  setTitleCursor(next);
  next.focus();
});

$('btn-hud-profile')?.addEventListener('click', () => { audio.play('click'); openRpgMenu('gaya'); });
$('btn-phone')?.addEventListener('click', () => { audio.play('click'); openPhone('chat'); });
$('btn-wardrobe').addEventListener('click', () => { audio.play('click'); openRpgMenu('gaya'); });
$('btn-cam').addEventListener('click', () => { audio.play('click'); setCamMode(!world.freeCam); });
$('btn-pause3d').addEventListener('click', togglePause3d);
$('btn-exit-cam').addEventListener('click', () => { audio.play('click'); setCamMode(false); });
$('btn-toggle-hud').addEventListener('click', () => {
  hudHidden = !hudHidden;
  $('screen-play').classList.toggle('hud-hidden', hudHidden);
  $('btn-toggle-hud').textContent = hudHidden ? 'Tampilkan HUD' : 'Sembunyikan HUD';
});
$('btn-end-new').addEventListener('click', () => { audio.play('click'); deleteSave(); showScreen('create'); creator.open(); });
$('btn-end-title').addEventListener('click', () => { audio.play('click'); world.setScene('warkop'); showScreen('title'); });
$('btn-fallback-continue').addEventListener('click', () => { $('boot-error').classList.add('hidden'); showScreen('title'); });
$('btn-allow-portrait')?.addEventListener('click', () => {
  audio.play('click');
  document.body.classList.add('allow-portrait');
});
$('btn-try-landscape')?.addEventListener('click', async () => {
  audio.play('click');
  try {
    await document.documentElement.requestFullscreen?.();
    await screen.orientation?.lock?.('landscape');
  } catch {
    // Fallback if mobile browser blocks programmatic lock: user can rotate physically or continue portrait
    document.body.classList.add('allow-portrait');
  }
});

window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if ((e.key === 'p' || e.key === 'P') && state && !$('screen-play').classList.contains('hidden')) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !modal.isOpen()) {
      e.preventDefault();
      audio.play('click');
      openPhone('chat');
      return;
    }
  }
  if (e.key === 'Tab' && state && !$('screen-play').classList.contains('hidden')) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !modal.isOpen()) {
      e.preventDefault();
      audio.play('click');
      openRpgMenu('gaya');
      return;
    }
  }
  if (e.key === 'Escape') {
    if (modal.isOpen()) { modal.close(); return; }
    if (rpgOverlay?.isDialogOpen()) { rpgOverlay.closeDialog(); return; }
    if (world.freeCam) { setCamMode(false); return; }
  }
  const prompt = hud.getPrompt();
  if (modal.isOpen() || rpgOverlay?.isDialogOpen() || !prompt) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key >= '1' && e.key <= '9') {
    const idx = parseInt(e.key, 10) - 1;
    if (idx < prompt.choices.length) { e.preventDefault(); prompt.choose(idx); }
  } else if (e.key === ' ' || e.key === 'Enter') {
    if (!prompt.reveal.done()) { e.preventDefault(); prompt.reveal.finish(); return; }
    if (prompt.choices.length === 1 && tag !== 'BUTTON') { e.preventDefault(); prompt.choose(0); }
  }
});

syncPauseButtons();
if ($('boot-error').classList.contains('hidden')) showScreen('title');
requestAnimationFrame(() => $('boot-loading').classList.add('hidden'));
