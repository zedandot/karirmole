import { ROLES } from '../data/db.js';
import { timeSlotInfo, zoneById } from '../data/lifesim.js';
import { STAT_LABEL, contractLabel, dateLabel, effectiveStats, rankLabel, rating, rupiah, tierLabel } from '../engine/state.js';
import { $, createReveal, esc, formatRich, iconSvg } from './dom.js';
import { resolveDialoguePortrait } from './pixelPortrait.js';

const STAT_ORDER = [
  { key: 'mekanik', short: 'MEK' },
  { key: 'makro', short: 'MAK' },
  { key: 'heroPool', short: 'POOL' },
  { key: 'mental', short: 'MNT' },
  { key: 'popularitas', short: 'POP' },
];

export function createHud({ audio, world, hotspots, rpgOverlay, getSettings, getState }) {
  let activePrompt = null;
  let deckCompact = false;

  const focusBtn = $('btn-focus-3d');
  function applyCompact(on) {
    deckCompact = !!on;
    $('story-deck').classList.toggle('compact', deckCompact);
    focusBtn.setAttribute('aria-pressed', String(deckCompact));
    focusBtn.textContent = deckCompact ? 'Buka Agenda' : 'Jelajah';
    if (activePrompt?.isAgenda) {
      rpgOverlay?.setWorldUiPaused?.(!deckCompact);
      if (!deckCompact && activePrompt.getLiveText) {
        activePrompt.reveal?.finish?.();
        $('story-body').innerHTML = formatRich(activePrompt.getLiveText());
      }
    }
  }

  focusBtn.addEventListener('click', () => {
    audio.play('click');
    applyCompact(!deckCompact);
  });

  // Populate crisp pixel icons inside the compact 4-button HUD controls
  const navSpec = [
    ['btn-phone', 'phone', 'HP', 'Buka Smartphone MolePhone: Chat, Sosmed, Dompet & Ojol Fast Travel (P)'],
    ['btn-wardrobe', 'menu', 'Menu', 'Buka menu karir, stat, gaya, toko, relasi, liga & pengaturan (Tab)'],
    ['btn-cam', 'cam', 'Kam', 'Aktifkan atau keluar mode kamera bebas'],
    ['btn-pause3d', 'pause', 'Jeda', 'Jeda atau lanjutkan animasi'],
  ];
  for (const [id, ico, lbl, aria] of navSpec) {
    const el = $(id);
    if (!el) continue;
    el.innerHTML = `${iconSvg(ico)}<span>${lbl}</span>${id === 'btn-phone' ? '<em id="phone-unread-dot" class="phone-unread-dot hidden" aria-hidden="true">0</em>' : ''}`;
    el.setAttribute('aria-label', aria);
  }
  let casterTimer = 0;

  $('btn-toggle-feed').addEventListener('click', () => {
    const p = $('netizen-panel');
    const collapsed = p.classList.toggle('collapsed');
    const btn = $('btn-toggle-feed');
    btn.textContent = collapsed ? 'Buka' : 'Tutup';
    btn.setAttribute('aria-expanded', String(!collapsed));
  });

  $('btn-skip-text').addEventListener('click', () => {
    activePrompt?.reveal?.finish();
  });
  $('story-body').addEventListener('click', () => {
    if (activePrompt?.reveal && !activePrompt.reveal.done()) activePrompt.reveal.finish();
  });

  $('custom-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!activePrompt?.allowCustom) return;
    const txt = $('custom-input').value.trim();
    if (!txt) return;
    activePrompt.submitCustom(txt);
  });

  function updateGmBadge() {
    const s = getSettings();
    const b = $('gm-mode-badge');
    const aiOn = !!(s.aiMode && s.aiKey);
    b.textContent = aiOn ? 'Gemini AI' : 'Offline GM';
    b.classList.toggle('ai', aiOn);
  }

  function refresh() {
    const state = getState();
    if (!state) return;
    const p = state.player;
    const port = resolveDialoguePortrait({ state, tag: 'AGENDA' });
    const miniPort = $('hud-mini-portrait');
    if (miniPort) miniPort.src = port.src;

    $('hud-role').textContent = ROLES[p.role].short;
    $('hud-ign').textContent = p.ign;
    const ovrEl = $('hud-ovr');
    if (ovrEl) ovrEl.textContent = `OVR ${rating(state)}`;
    $('hud-team').textContent = tierLabel(state);
    $('hud-date').textContent = `${dateLabel(state)} (M${state.week})`;
    $('hud-rank').textContent = rankLabel(state);
    $('hud-money').textContent = rupiah(state.uang);
    $('hud-energy').textContent = `${state.energi}`;
    const enBar = $('hud-en-bar');
    if (enBar) enBar.style.width = `${Math.max(0, Math.min(100, state.energi))}%`;
    $('hud-form').textContent = `Form ${state.form >= 0 ? '+' : ''}${state.form}`;

    const ts = timeSlotInfo(state.timeSlot ?? 2);
    const tb = $('hud-time-badge');
    if (tb) {
      tb.textContent = ts.label;
      tb.className = `hud-time-badge ts-${ts.id}`;
    }
    const zb = $('hud-zone-badge');
    if (zb) zb.textContent = zoneById(state.zone || 'warkop').short;
    const dot = $('phone-unread-dot');
    const unread = (state.phone?.chats || []).filter(c => !c.replied).length;
    if (dot) {
      dot.textContent = String(unread);
      dot.classList.toggle('hidden', unread <= 0);
    }

    if (activePrompt?.portraitSpec?.isPlayer) {
      const fresh = resolveDialoguePortrait({ ...activePrompt.portraitSpec, state });
      $('story-portrait').src = fresh.src;
      $('story-nameplate').textContent = fresh.name;
    }
    if (!deckCompact && activePrompt?.getLiveText) {
      $('story-body').innerHTML = formatRich(activePrompt.getLiveText());
    }
    updateGmBadge();
  }

  function pushToast(text, kind = '') {
    const stack = $('toast-stack');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    stack.appendChild(el);
    while (stack.children.length > 6) stack.firstElementChild.remove();
    setTimeout(() => el.remove(), 3000);
  }

  function shoutCaster(text, tone = 'gold') {
    const el = $('caster-banner');
    if (!el) return;
    clearTimeout(casterTimer);
    el.className = `caster-banner ${tone === 'danger' ? 'caster-danger' : 'caster-gold'}`;
    el.innerHTML = `<span class="live-tag">CASTER</span><strong>${esc(text)}</strong>`;
    casterTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function showChanges(list) {
    for (const { k, v } of list) {
      const sign = v > 0 ? '+' : '';
      const txt = k === 'uang' ? `${v > 0 ? '+' : ''}${rupiah(v)}` : k === 'stars' ? `${sign}${v} Bintang` : `${sign}${v} ${STAT_LABEL[k] || k}`;
      pushToast(txt, v > 0 ? 'pos' : 'neg');
      const cell = document.querySelector(`.stat-cell[data-stat="${k}"]`);
      if (cell) {
        cell.classList.remove('up', 'down');
        void cell.offsetWidth;
        cell.classList.add(v > 0 ? 'up' : 'down');
        setTimeout(() => cell.classList.remove('up', 'down'), 700);
      }
    }
  }

  function renderNetRow(it) {
    const row = document.createElement('div');
    row.className = `net-item ${it.mood || 'neu'}`;
    const tag = it.mood === 'pos' ? '[+]' : it.mood === 'neg' ? '[-]' : '[#]';
    row.innerHTML = `<span class="net-sentiment" aria-hidden="true">${tag}</span><span class="net-user">${esc(it.user)}</span>${esc(it.text)}`;
    return row;
  }

  function pushFeed(items) {
    const state = getState();
    const list = $('netizen-list');
    const empty = list.querySelector('.net-empty');
    if (empty) empty.remove();
    for (const it of items) {
      state.feed.push(it);
      if (state.feed.length > 30) state.feed.shift();
      list.prepend(renderNetRow(it));
      while (list.children.length > 18) list.lastElementChild.remove();
    }
  }

  function hydrateFeed() {
    const state = getState();
    const list = $('netizen-list');
    list.innerHTML = '';
    if (!state?.feed?.length) {
      list.innerHTML = '<div class="net-empty muted">Belum ada komentar netizen. Main turnamen atau bikin konten biar rame.</div>';
      return;
    }
    for (const it of state.feed.slice(-15).reverse()) list.appendChild(renderNetRow(it));
  }

  function present(isCurrent, o) {
    return new Promise(resolve => {
      if (!isCurrent()) return;
      const tagEl = $('story-tag');
      tagEl.textContent = o.tag || 'INFO';
      tagEl.className = 'story-tag' +
        (/JUARA|PROLOG|KONTRAK|TIMNAS|INTERNASIONAL|LEGENDA/.test(o.tag || '') ? ' gold' :
         /FAREWELL|BURNOUT|LOCK/.test(o.tag || '') ? ' danger' : '');

      const spk = $('story-speaker');
      if (o.speaker) { spk.textContent = o.speaker; spk.classList.remove('hidden'); }
      else spk.classList.add('hidden');

      // Classic pixel RPG character portrait bust & framed nameplate
      const portrait = resolveDialoguePortrait({ speaker: o.speaker, tag: o.tag, title: o.title, state: getState() });
      const portImg = $('story-portrait');
      if (portImg) portImg.src = portrait.src;
      const plate = $('story-nameplate');
      if (plate) plate.textContent = portrait.name;

      $('story-title').textContent = o.title || '';
      const skipBtn = $('btn-skip-text');
      const nextArrow = $('story-next-arrow');
      skipBtn.classList.remove('hidden');
      nextArrow?.classList.add('hidden');
      const reveal = createReveal(
        $('story-body'),
        o.text || '',
        getSettings().textSpeed,
        () => {
          skipBtn.classList.add('hidden');
          nextArrow?.classList.remove('hidden');
        },
        () => audio.play('blip', portrait.pitch),
      );

      const choicesBox = $('story-choices');
      choicesBox.innerHTML = '';
      const choices = o.choices || [{ label: 'Lanjut' }];
      choicesBox.classList.toggle('two-col', choices.length >= 5);

      let settled = false;
      const done = payload => {
        if (settled || !isCurrent()) return;
        settled = true;
        activePrompt = null;
        hotspots?.clear();
        rpgOverlay?.setExplore(false);
        world?.setExploreMode?.(false);
        world?.setFocusOverride(null);
        reveal.finish();
        resolve(payload);
      };

      const isAgenda = o.tag === 'AGENDA';
      focusBtn.classList.toggle('hidden', !isAgenda);
      if (isAgenda) {
        // Default into walkable 3D RPG hub view so player sees & moves their custom avatar immediately
        applyCompact(true);
        world?.setExploreMode?.(true);
      } else {
        applyCompact(false);
        world?.setExploreMode?.(false);
      }

      const spotDefs = isAgenda ? (world?.getHotspots?.() || []) : [];
      choices.forEach((c, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.dataset.choiceIndex = String(idx);
        btn.innerHTML = `<span class="choice-key" aria-hidden="true">${idx + 1}</span><span class="choice-label">${esc(c.label)}</span>${c.hint ? `<span class="choice-hint">${esc(c.hint)}</span>` : ''}`;
        const spot = spotDefs.find(d => d.match.test(c.label));
        if (spot) {
          btn.addEventListener('mouseenter', () => world?.setFocusOverride(spot.focus));
          btn.addEventListener('mouseleave', () => world?.setFocusOverride(null));
        }
        btn.addEventListener('click', () => { audio.play('click'); done({ index: idx }); });
        choicesBox.appendChild(btn);
      });

      if (isAgenda) {
        hotspots?.clear();
        rpgOverlay?.setExplore(true, choices, idx => done({ index: idx }));
      } else {
        hotspots?.clear();
        rpgOverlay?.setExplore(false);
      }

      const cf = $('custom-form');
      cf.classList.toggle('hidden', !o.allowCustom);
      $('custom-input').value = '';
      updateGmBadge();

      activePrompt = {
        choices,
        isAgenda,
        getLiveText: o.getLiveText || null,
        allowCustom: !!o.allowCustom,
        portraitSpec: { speaker: o.speaker, tag: o.tag, title: o.title, isPlayer: portrait.isPlayer },
        choose: idx => { if (idx >= 0 && idx < choices.length) { audio.play('click'); done({ index: idx }); } },
        submitCustom: txt => { audio.play('click'); done({ custom: txt }); },
        reveal,
      };

      const contentCol = document.querySelector('#story-deck .dlg-content-col');
      if (contentCol) contentCol.scrollTop = 0;
      if (!isAgenda) choicesBox.querySelector('.choice-btn')?.focus?.({ preventScroll: true });
    });
  }

  return {
    refresh,
    updateGmBadge,
    pushToast,
    shoutCaster,
    showChanges,
    pushFeed,
    hydrateFeed,
    present,
    applyCompact,
    clearPrompt: () => {
      activePrompt = null;
      rpgOverlay?.setExplore(false);
      world?.setExploreMode?.(false);
    },
    getPrompt: () => activePrompt,
  };
}
