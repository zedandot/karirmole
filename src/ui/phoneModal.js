import { ZONES, isZoneUnlocked, timeSlotInfo, zoneById } from '../data/lifesim.js';
import { contractLabel, replyPhoneChat, rupiah, saveGame, sendMoneyToParents, travelToZone } from '../engine/state.js';
import { esc, iconSvg } from './dom.js';
import { NPC_AVATARS, renderPixelPortraitDataUrl } from './pixelPortrait.js';

// Interactive Handheld Pixel Smartphone ("MolePhone")
// 4 Apps: Chat (MoleChat), Sosmed (MoleGram), Dompet (MolePay), Ojol Fast Travel (GoMole)
export function renderPhoneModal(container, {
  state,
  audio,
  initialApp = 'chat',
  onStateChanged,
  onTravel,
  onResetPos,
  onShowCg,
  onClose,
}) {
  let app = initialApp;
  let notice = '';

  const apps = [
    { id: 'chat', label: 'Chat', ico: 'log' },
    { id: 'sosmed', label: 'Sosmed', ico: 'book' },
    { id: 'dompet', label: 'Dompet', ico: 'coin' },
    { id: 'ojol', label: 'Ojol', ico: 'ojol' },
  ];

  function draw() {
    const slot = timeSlotInfo(state.timeSlot);
    const curZone = zoneById(state.zone);
    const unread = (state.phone?.chats || []).filter(c => !c.replied).length;
    if (state.phone) state.phone.unread = unread;

    container.innerHTML = `
      <div class="phone-shell">
        <div class="phone-status">
          <span class="phone-carrier">MOLEPHONE 5G</span>
          <span>${esc(slot.label)} ${esc(slot.clock)} | ${esc(curZone.short)}</span>
          <span class="phone-bat">BAT 94%</span>
        </div>

        <nav class="phone-tabs" role="tablist" aria-label="Aplikasi MolePhone">
          ${apps.map(a => `
            <button type="button" class="phone-tab ${app === a.id ? 'active' : ''}" role="tab" aria-selected="${app === a.id}" data-phone-app="${a.id}">
              ${iconSvg(a.ico)}
              <span>${esc(a.label)}</span>
              ${a.id === 'chat' && unread > 0 ? `<em class="phone-badge">${unread}</em>` : ''}
            </button>`).join('')}
        </nav>

        ${notice ? `<div class="wd-notice" role="status">${esc(notice)}</div>` : ''}
        <div id="phone-body" class="phone-body"></div>
      </div>`;

    container.querySelectorAll('[data-phone-app]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.play('click');
        app = btn.dataset.phoneApp;
        notice = '';
        draw();
      });
    });

    const body = container.querySelector('#phone-body');
    if (app === 'chat') {
      const chats = state.phone?.chats || [];
      if (!chats.length) {
        body.innerHTML = '<div class="db-card">Belum ada pesan masuk di MoleChat.</div>';
        return;
      }
      body.innerHTML = `
        <div class="phone-chat-list">
          ${chats.map(ch => {
            const pSrc = renderPixelPortraitDataUrl(NPC_AVATARS[ch.portraitId] || NPC_AVATARS.scout, { mood: 'senyum' });
            return `
              <article class="db-card phone-chat-card ${ch.replied ? '' : 'db-card-highlight'}">
                <div class="phone-chat-head">
                  <img class="phone-mini-ava" src="${pSrc}" alt="" aria-hidden="true" />
                  <div>
                    <strong>${esc(ch.from)}</strong>
                    <small>${esc(ch.role)} | Minggu ${ch.week || 1}</small>
                  </div>
                  ${!ch.replied ? '<span class="status-tag ok">BARU</span>' : ''}
                </div>
                <p class="phone-chat-msg">${esc(ch.text)}</p>
                ${ch.replied
                  ? (ch.replyNote ? `<div class="phone-chat-reply">${esc(ch.replyNote)}</div>` : '')
                  : `<div class="phone-reply-row">
                      ${(ch.replies || []).map((rep, idx) => `
                        <button type="button" class="btn btn-paper btn-compact" data-chat-id="${esc(ch.id)}" data-rep-idx="${idx}">
                          ${esc(rep.label)}
                        </button>`).join('')}
                     </div>`}
              </article>`;
          }).join('')}
        </div>`;

      body.querySelectorAll('[data-chat-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = replyPhoneChat(state, btn.dataset.chatId, parseInt(btn.dataset.repIdx, 10));
          if (!res.ok) return;
          audio.play('good');
          saveGame(state);
          notice = res.rep.replyText || 'Pesan terkirim!';
          onStateChanged?.({ changes: res.changes });
          if (res.unlockedCg) {
            onClose?.();
            onShowCg?.(res.unlockedCg);
            return;
          }
          draw();
        });
      });
    } else if (app === 'sosmed') {
      const feed = (state.feed || []).slice(-16).reverse();
      const personaMap = { kalem: 'Kalem & Profesional', villain: 'Villain Skena (Tengil)', humble: 'Humble Anak Warkop', netral: 'Pemain Baru' };
      body.innerHTML = `
        <div class="db-card">
          <div class="db-card-head">PROFIL MOLEGRAM: @${esc(state.player.ign.toLowerCase().replace(/\s+/g, '_'))}</div>
          <div class="db-meta">Popularitas: <strong>${state.stats.popularitas}/99</strong> | Citra Publik: <strong>${personaMap[state.persona] || 'Pemain Baru'}</strong> | Live Stream: <strong>${state.streamCount || 0}x</strong></div>
        </div>
        <div class="phone-feed-list">
          ${feed.length
            ? feed.map(it => `
                <div class="log-row">
                  <span class="log-week">${it.mood === 'pos' ? '[HYPE]' : it.mood === 'neg' ? '[LOCK]' : '[INFO]'}</span>
                  <strong>${esc(it.user)}</strong> ${esc(it.text)}
                </div>`).join('')
            : '<div class="db-card">Timeline masih sepi. Coba Live Streaming di Kamar Kosan atau main turnamen biar rame!</div>'}
        </div>`;
    } else if (app === 'dompet') {
      const txs = (state.phone?.transactions || []).slice(0, 14);
      body.innerHTML = `
        <div class="db-card db-card-highlight">
          <div class="db-card-head">SALDO MOLEPAY: ${esc(rupiah(state.uang))}</div>
          <div class="db-meta">${esc(contractLabel(state))}</div>
          <div class="phone-reply-row">
            <button type="button" class="btn btn-accent btn-compact" data-tf-ibu="100000" ${state.uang < 100000 ? 'disabled' : ''}>
              Kirim Rp 100 rb ke Ibu (+Relasi & Mental)
            </button>
            <button type="button" class="btn btn-paper btn-compact" data-tf-ibu="500000" ${state.uang < 500000 ? 'disabled' : ''}>
              Kirim Rp 500 rb ke Ibu (+18 Relasi!)
            </button>
          </div>
        </div>
        <h3 class="modal-subhead">Riwayat Transaksi Terakhir</h3>
        <div class="log-list">
          ${txs.length
            ? txs.map(tx => `
                <div class="log-row">
                  <span class="log-week">M${tx.w}</span>
                  <strong>${tx.amount >= 0 ? '+' : ''}${esc(rupiah(tx.amount))}</strong> | ${esc(tx.label)}
                </div>`).join('')
            : '<div class="log-row">Belum ada riwayat transaksi.</div>'}
        </div>`;

      body.querySelectorAll('[data-tf-ibu]').forEach(btn => {
        btn.addEventListener('click', () => {
          const amt = parseInt(btn.dataset.tfIbu, 10);
          const res = sendMoneyToParents(state, amt);
          if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
          audio.play('win');
          saveGame(state);
          notice = `Transfer ${rupiah(amt)} ke Ibu terkirim! Relasi Ibu naik +${res.relRes.delta}!`;
          onStateChanged?.({ changes: res.changes });
          if (res.relRes?.unlockedCg) {
            onClose?.();
            onShowCg?.(res.relRes.unlockedCg);
            return;
          }
          draw();
        });
      });
    } else if (app === 'ojol') {
      const legendNow = slot.id >= 2;
      body.innerHTML = `
        <div class="ojol-top-row">
          <p class="modal-note">Pilih tujuan Fast Travel Ojol GoMole / KRL. Pindah lokasi maju 1 slot waktu (${esc(slot.label)} -> berikutnya).</p>
          <button type="button" class="btn btn-paper btn-compact" data-reset-pos="1">Reset Posisi Karakter</button>
        </div>
        <div class="phone-ojol-grid">
          ${ZONES.map(z => {
            const unlocked = isZoneUnlocked(state, z.id);
            const here = state.zone === z.id;
            const liveTip = z.id === 'warkop'
              ? (legendNow ? 'LIVE: Bang Rian "KingRetri" sedang nongkrong sekarang!' : 'Jadwal NPC: Bang Rian "KingRetri" hadir saat Sore/Malam.')
              : z.id === 'kosan' && slot.id === 3
                ? 'LIVE: Prime Time Malam (+45% penonton Live Streaming)!'
                : `${z.transport} | Ramai: ${z.bestTime}`;
            return `
              <div class="db-card ${here ? 'db-card-highlight' : ''}">
                <div class="db-card-head">
                  <span>${esc(z.name)}</span>
                  ${here ? '<span class="status-tag ok">DI SINI</span>' : (!unlocked ? '<span class="status-tag">TERKUNCI</span>' : `<span class="status-tag">${z.fare ? rupiah(z.fare) : 'GRATIS'}</span>`)}
                </div>
                <div class="db-meta">${esc(z.desc)}</div>
                <div class="db-coach">${esc(liveTip)}</div>
                <button type="button" class="btn ${(here || !unlocked) ? 'btn-wood-sub' : 'btn-accent'} btn-compact" data-travel="${z.id}" ${(!unlocked || here) ? 'disabled' : ''}>
                  ${here ? 'Lokasi Saat Ini' : (!unlocked ? 'Belum Terbuka' : `Berangkat (${z.fare ? rupiah(z.fare) : 'Gratis'})`)}
                </button>
              </div>`;
          }).join('')}
        </div>`;

      body.querySelector('[data-reset-pos]')?.addEventListener('click', () => {
        audio.play('click');
        onClose?.();
        onResetPos?.();
      });
      body.querySelectorAll('[data-travel]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = travelToZone(state, btn.dataset.travel);
          if (!res.ok) { audio.play('bad'); notice = res.reason; draw(); return; }
          audio.play('good');
          saveGame(state);
          onStateChanged?.({ changes: res.changes });
          onClose?.();
          onTravel?.(res.zone);
        });
      });
    }
  }

  draw();
}
