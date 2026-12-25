import { INTL_TEAMS, M8_INDONESIA, MDL_TEAMS, MPL_TEAMS, MPL_VENUE, ROLES } from '../data/db.js';
import { aiTest } from '../engine/aigm.js';
import { rating, rupiah } from '../engine/state.js';
import { esc } from './dom.js';

export function renderDatabase(container, state) {
  let tab = 'mpl';
  const tabs = [
    { id: 'mpl', label: 'MPL ID S18 (XO Hall)' },
    { id: 'mdl', label: 'MDL ID S14' },
    { id: 'intl', label: 'M8 & Internasional' },
    ...(state ? [{ id: 'meta', label: 'Meta Patch' }] : []),
  ];

  function draw() {
    let content = '';
    if (tab === 'mpl') {
      content = `<p class="modal-note">Venue resmi: <strong>${esc(MPL_VENUE)}</strong>. Total 9 tim franchise era 2026/2027.</p>
      <div class="db-grid">${MPL_TEAMS.map(t => `
        <article class="db-card">
          <div class="db-card-head"><span class="team-swatch" style="background:${t.accent}" aria-hidden="true"></span>${esc(t.name)}</div>
          <div class="db-roster">
            ${Object.entries(t.roster).map(([r, names]) => `<div><span class="muted">${ROLES[r].short}:</span> ${esc(names.join(' / '))}</div>`).join('')}
            ${t.sub ? `<div><span class="muted">Sub:</span> ${esc(t.sub.join(' / '))}</div>` : ''}
          </div>
          ${t.coach ? `<div class="db-coach">Coach: ${esc(t.coach)}${t.asst ? ` / Asst: ${esc(t.asst)}` : ''}</div>` : ''}
        </article>`).join('')}</div>`;
    } else if (tab === 'mdl') {
      const aff = MDL_TEAMS.filter(t => t.parent);
      const ind = MDL_TEAMS.filter(t => !t.parent);
      content = `
        <h3 class="modal-subhead">Tim Afiliasi MPL (${aff.length})</h3>
        <div class="db-grid">${aff.map(t => `
          <article class="db-card">
            <div class="db-card-head">${esc(t.name)}</div>
            <div class="db-meta">Akademi ${esc(t.parent)}${t.note ? ` (${esc(t.note)})` : ''}</div>
          </article>`).join('')}</div>
        <h3 class="modal-subhead">Tim Independen (${ind.length})</h3>
        <div class="db-grid">${ind.map(t => `
          <article class="db-card">
            <div class="db-card-head">${esc(t.name)}</div>
            <div class="db-meta">Independen MDL ID S14</div>
          </article>`).join('')}</div>`;
    } else if (tab === 'intl') {
      content = `
        <article class="db-card db-card-highlight">
          <div class="db-card-head">Wakil Indonesia di M8 World Championship Istanbul</div>
          <div class="db-meta">${M8_INDONESIA.map(n => `<strong>${esc(n)}</strong>`).join(' dan ')}</div>
        </article>
        <h3 class="modal-subhead">Rival Internasional Utama (${INTL_TEAMS.length})</h3>
        <div class="db-grid">${INTL_TEAMS.map(t => `
          <article class="db-card">
            <div class="db-card-head">${esc(t.name)}</div>
            <div class="db-meta">Region: <strong>${esc(t.region)}</strong> (${esc(t.flag)})</div>
          </article>`).join('')}</div>`;
    } else if (tab === 'meta' && state) {
      content = `<p class="modal-note">Hero paling kuat pada patch berjalan (berubah tiap musim dan event patch):</p>
      <div class="db-grid">${Object.entries(state.world.meta).map(([r, heroes]) => `
        <article class="db-card">
          <div class="db-card-head">${ROLES[r].label} (${ROLES[r].short})</div>
          <div class="hero-tag-row">${heroes.map(h => `<span class="status-tag">${esc(h)}</span>`).join('')}</div>
        </article>`).join('')}</div>`;
    }

    container.innerHTML = `<div class="tab-bar" role="tablist" aria-label="Kategori database">${tabs.map(t => `<button class="rail-btn ${t.id === tab ? 'active' : ''}" role="tab" aria-selected="${t.id === tab}" data-tab="${t.id}" type="button">${esc(t.label)}</button>`).join('')}</div><div role="tabpanel">${content}</div>`;
    const tabBtns = [...container.querySelectorAll('[data-tab]')];
    tabBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => { tab = btn.dataset.tab; draw(); });
      btn.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = tabBtns[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabBtns.length) % tabBtns.length];
        tab = next.dataset.tab;
        draw();
        container.querySelector(`[data-tab="${tab}"]`)?.focus();
      });
    });
  }
  draw();
}

export function renderStandings(container, state) {
  const phases = [
    { n: 1, label: '1. Publik / Tarkam' },
    { n: 2, label: '2. Semi-Pro MDL' },
    { n: 3, label: '3. Pro MPL ID' },
    { n: 4, label: '4. Internasional' },
  ];
  let html = `<div class="phase-track">${phases.map(p => `<div class="phase-step ${state.phaseMax >= p.n ? 'done' : ''}">${p.label}</div>`).join('')}</div>`;

  const se = state.season;
  if (se && se.table && Object.keys(se.table).length) {
    const sorted = Object.entries(se.table)
      .sort((a, b) => (b[1].w - a[1].w) || ((b[1].gw - b[1].gl) - (a[1].gw - a[1].gl)));
    const cut = se.kind === 'mpl' ? 6 : 8;
    html += `
      <h3 class="modal-subhead">${esc(se.name)}: Klasemen Regular Season</h3>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>#</th><th>Tim</th><th>M-K</th><th>Game</th><th>Diff</th></tr></thead>
        <tbody>${sorted.map(([name, rec], i) => {
          const me = state.team?.name === name;
          const diff = rec.gw - rec.gl;
          return `<tr class="${me ? 'me' : ''} ${i + 1 === cut ? 'cut' : ''}">
            <td>${i + 1}</td><td>${esc(name)}${me ? ' (Tim Kamu)' : ''}</td>
            <td>${rec.w}-${rec.l}</td><td>${rec.gw}-${rec.gl}</td>
            <td>${diff >= 0 ? '+' : ''}${diff}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <p class="modal-note">Garis putus-putus emas menandai batas lolos playoff (Top ${cut}).</p>`;
  } else if (se) {
    html += `<article class="db-card"><div class="db-card-head">${esc(se.name)}</div><div class="db-meta">Fase: ${esc(se.phase)}, babak ke-${(se.pIndex || 0) + 1}.</div></article>`;
  } else {
    html += `<article class="db-card"><div class="db-card-head">Belum dalam musim liga</div><div class="db-meta">Tingkatkan Rating (sekarang <strong>${rating(state)}</strong>), ikuti turnamen tarkam dan Liga Esports Nasional agar dipanggil Open Trial MDL ID.</div></article>`;
  }

  html += `<article class="db-card"><div class="db-card-head">Hero Pool Kamu (${ROLES[state.player.role].short})</div>
    <div class="hero-tag-row">
      ${state.player.heroes.map(h => `<span class="status-tag ok">Signature: ${esc(h)}</span>`).join('')}
      ${state.player.learned.map(h => `<span class="status-tag">${esc(h)}</span>`).join('')}
    </div></article>`;
  container.innerHTML = html;
}

export function renderHistory(container, state) {
  const wr = state.counters.games ? Math.round((state.counters.wins / state.counters.games) * 100) : 0;
  const stats = [
    ['Overall Rating', rating(state)],
    ['Total Game', `${state.counters.wins}W / ${state.counters.games - state.counters.wins}L (${wr}%)`],
    ['MVP', state.counters.mvp],
    ['Juara Tarkam', state.counters.tarkamWins],
    ['Musim MDL / MPL', `${state.counters.mdlSeasons} / ${state.counters.mplSeasons}`],
    ['Saldo', rupiah(state.uang)],
  ];
  container.innerHTML = `
    <div class="end-summary">${stats.map(([k, v]) => `<div class="end-stat"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
    <h3 class="modal-subhead">Lemari Trofi (${state.trophies.length})</h3>
    ${state.trophies.length
      ? `<div class="end-trophies">${state.trophies.map(t => `<span class="trophy-item">${esc(t)}</span>`).join('')}</div>`
      : '<p class="modal-note">Belum ada trofi. Ikuti turnamen tarkam atau liga untuk gelar pertama.</p>'}
    <h3 class="modal-subhead">Catatan Karir</h3>
    <div class="log-list">${state.log.length
      ? state.log.slice().reverse().map(l => `<div class="log-row"><span class="log-week">M${l.w}</span>${esc(l.t)}</div>`).join('')
      : '<p class="modal-note">Perjalanan karir baru saja dimulai.</p>'}</div>`;
}

export function renderSettings(container, settings, onChange, onReset, onMenu, inGame) {
  container.innerHTML = `
    <div class="setting-list">
      <div class="setting-row">
        <label class="setting-label" for="set-audio"><strong>Efek Suara (Web Audio)</strong><small>Suara interaksi tombol, hasil skill check, dan fanfare pertandingan.</small></label>
        <input id="set-audio" type="checkbox" ${settings.audio ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label class="setting-label" for="set-pixel-mode"><strong>Gaya Render Piksel</strong><small>Pixel Penuh menyatukan seluruh dunia 3D dan sprite ke satu grid piksel otentik.</small></label>
        <select id="set-pixel-mode" class="setting-select">
          <option value="pixel" ${settings.pixelMode !== 'hd2d' ? 'selected' : ''}>Pixel Penuh</option>
          <option value="hd2d" ${settings.pixelMode === 'hd2d' ? 'selected' : ''}>HD-2D + DOF</option>
        </select>
      </div>
      <div class="setting-row">
        <label class="setting-label" for="set-bloom"><strong>Cahaya Lampu (Bloom)</strong><small>Pendar hangat pada lampu warkop, senja, LED XO Hall, dan kristal peta.</small></label>
        <input id="set-bloom" type="checkbox" ${settings.bloom ? 'checked' : ''} />
      </div>
      <div class="setting-row">
        <label class="setting-label" for="set-quality"><strong>Kualitas Grafik 3D</strong><small>Turunkan ke Rendah bila dijalankan di perangkat spesifikasi ringan.</small></label>
        <select id="set-quality" class="setting-select">
          <option value="high" ${settings.quality === 'high' ? 'selected' : ''}>Tinggi</option>
          <option value="med" ${settings.quality === 'med' ? 'selected' : ''}>Sedang</option>
          <option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Rendah</option>
        </select>
      </div>
      <div class="setting-row">
        <label class="setting-label" for="set-speed"><strong>Kecepatan Teks Narasi</strong><small>Instan direkomendasikan agar bacaan cepat tanpa jeda.</small></label>
        <select id="set-speed" class="setting-select">
          <option value="instant" ${settings.textSpeed === 'instant' ? 'selected' : ''}>Instan</option>
          <option value="fast" ${settings.textSpeed === 'fast' ? 'selected' : ''}>Cepat</option>
          <option value="normal" ${settings.textSpeed === 'normal' ? 'selected' : ''}>Sedang</option>
        </select>
      </div>
      <div class="setting-row">
        <label class="setting-label" for="set-quick"><strong>Mode Match Cepat</strong><small>Langsung menuju momen krusial Late Game Lord di tiap game.</small></label>
        <input id="set-quick" type="checkbox" ${settings.quickMatch ? 'checked' : ''} />
      </div>
    </div>

    <div class="setting-group">
      <div class="setting-row setting-group-head">
        <label class="setting-label" for="set-ai"><strong>Mode GM AI Dinamis (Gemini API, Opsional)</strong><small>Menghasilkan event dan respons aksi bebas memakai Gemini. Mode Offline GM tetap berjalan 100% gratis.</small></label>
        <input id="set-ai" type="checkbox" ${settings.aiMode ? 'checked' : ''} />
      </div>
      <div class="field-row two-col">
        <div class="field"><label for="set-aikey">Gemini API Key (tersimpan lokal)</label><input id="set-aikey" type="password" value="${esc(settings.aiKey)}" placeholder="AIza..." /></div>
        <div class="field"><label for="set-aimodel">Model Gemini</label><input id="set-aimodel" type="text" value="${esc(settings.aiModel || 'gemini-2.5-flash')}" /></div>
      </div>
      <div class="setting-inline-actions">
        <button id="btn-test-ai" class="btn btn-secondary" type="button">Tes Koneksi Gemini</button>
        <span id="ai-test-msg" class="setting-status" role="status" aria-live="polite"></span>
      </div>
    </div>

    <div class="setting-danger-row">
      ${inGame ? '<button id="btn-back-menu" class="btn btn-secondary" type="button">Kembali ke Menu Utama</button>' : ''}
      <button id="btn-reset-save" class="btn btn-danger" type="button">Hapus Data Save</button>
    </div>`;

  const sync = () => {
    onChange({
      audio: container.querySelector('#set-audio').checked,
      pixelMode: container.querySelector('#set-pixel-mode').value,
      bloom: container.querySelector('#set-bloom').checked,
      quality: container.querySelector('#set-quality').value,
      textSpeed: container.querySelector('#set-speed').value,
      quickMatch: container.querySelector('#set-quick').checked,
      aiMode: container.querySelector('#set-ai').checked,
      aiKey: container.querySelector('#set-aikey').value.trim(),
      aiModel: container.querySelector('#set-aimodel').value.trim() || 'gemini-2.5-flash',
    });
  };
  container.querySelectorAll('input, select').forEach(el => el.addEventListener('change', sync));

  const testBtn = container.querySelector('#btn-test-ai');
  testBtn.addEventListener('click', async () => {
    sync();
    const msg = container.querySelector('#ai-test-msg');
    const key = container.querySelector('#set-aikey').value.trim();
    if (!key) { msg.textContent = 'Isi API key terlebih dahulu.'; return; }
    testBtn.disabled = true;
    testBtn.setAttribute('aria-busy', 'true');
    msg.textContent = 'Menghubungi Gemini...';
    try {
      const ok = await aiTest({ aiKey: key, aiModel: container.querySelector('#set-aimodel').value.trim() || 'gemini-2.5-flash' });
      msg.textContent = ok ? 'Tersambung.' : 'Respons tidak sesuai.';
    } catch (e) {
      msg.textContent = `Gagal: ${e.message}`;
    } finally {
      testBtn.disabled = false;
      testBtn.removeAttribute('aria-busy');
    }
  });

  container.querySelector('#btn-back-menu')?.addEventListener('click', onMenu);
  container.querySelector('#btn-reset-save').addEventListener('click', onReset);
}
