import { $, esc } from './dom.js';

// Playable real-time clutch micro-games synchronized with 3D Land of Dawn battle VFX.
// 1. Retribution Lord Contest (timing kill threshold on draining Lord HP)
// 2. Mechanic Skill Combo (3-beat timing gauge firing 3D skill bolts)
// Both support Space/Enter/Click and include an accessible Auto-Sim skip button.

export function createMinigameController({ world, audio }) {
  const overlay = $('minigame-overlay');

  function run(kind, opts = {}) {
    if (kind === 'retri') return runRetri(opts);
    if (kind === 'stream') return runStream(opts);
    return runCombo(opts);
  }

  function runRetri({ mekanik = 50, mental = 50, isSteal = false, hasRetriPassive = false }) {
    return new Promise(resolve => {
      const maxHp = 18000;
      // Higher mekanik & mental widens the gold retribution kill zone; passive "Retri Anti-Indomaret" widens +28%!
      const baseZone = 2200 + (mekanik + mental) * 11;
      const killZone = Math.round(hasRetriPassive ? baseZone * 1.28 : baseZone);
      const zonePct = Math.min(48, (killZone / maxHp) * 100);
      let hp = maxHp;
      let warmup = 1.0; // 1-second fair telegraph so players aren't caught mid-click!
      let settled = false;
      let raf = 0;
      let last = performance.now();
      let spellTimer = 0;

      overlay.innerHTML = `
        <div class="mg-card">
          <div class="mg-head">
            <span class="story-tag gold">${isSteal ? 'CLUTCH STEAL LORD' : 'CONTEST LORD'}</span>
            ${hasRetriPassive ? '<span class="story-tag">PASIF: RETRI ANTI-INDOMARET</span>' : ''}
            <span class="mg-sub">Tekan SPACE atau tombol saat HP Lord masuk zona emas</span>
          </div>
          <div class="mg-hp-row">
            <strong>LORD HP</strong>
            <span id="mg-hp-val" class="mg-num">${maxHp.toLocaleString('id-ID')}</span>
          </div>
          <div class="mg-track">
            <div class="mg-zone" style="width:${zonePct.toFixed(1)}%"><span>ZONA RETRI (&lt;${killZone})</span></div>
            <div id="mg-hp-fill" class="mg-fill"></div>
          </div>
          <div id="mg-result" class="mg-result" role="status" aria-live="polite">SIAPKAN RETRI... Lord mulai di-burst dalam 1 detik!</div>
          <div class="mg-actions">
            <button id="mg-fire" class="btn btn-accent btn-lg" type="button">EKSEKUSI RETRIBUTION [SPACE]</button>
            <button id="mg-skip" class="btn btn-ghost" type="button">Auto-Sim</button>
          </div>
        </div>`;
      overlay.classList.remove('hidden');

      const hpVal = $('mg-hp-val');
      const hpFill = $('mg-hp-fill');
      const resEl = $('mg-result');
      const fireBtn = $('mg-fire');
      const skipBtn = $('mg-skip');
      fireBtn.focus();

      function finish(payload, msg, delayMs = 650) {
        if (settled) return;
        settled = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKey);
        fireBtn.disabled = true;
        skipBtn.disabled = true;
        if (msg) resEl.textContent = msg;
        setTimeout(() => {
          overlay.classList.add('hidden');
          overlay.innerHTML = '';
          resolve(payload);
        }, delayMs);
      }

      function triggerRetri() {
        if (settled) return;
        if (warmup > 0) {
          resEl.textContent = 'Tahan sebentar! Tunggu tim mulai burst HP Lord...';
          return;
        }
        world.mapSpell(0, 'lord', 0xf0c438);
        if (hp <= killZone && hp > 0) {
          hp = 0;
          hpFill.style.width = '0%';
          hpVal.textContent = '0';
          world.shake(0.75);
          audio.play('savage');
          finish({ played: true, bonus: 0.34, label: 'PERFECT RETRIBUTION! Lord diamankan!' }, 'PERFECT RETRIBUTION! Timing tepat di zona emas (+34% peluang)!', 750);
        } else if (hp <= killZone * 1.45) {
          world.shake(0.35);
          audio.play('good');
          finish({ played: true, bonus: 0.08, label: 'Retri tipis sedikit terlalu cepat.' }, 'Sedikit terlalu cepat, Lord sekarat! Duel 50/50.', 700);
        } else {
          world.shake(0.4);
          audio.play('bad');
          finish({ played: true, bonus: -0.24, label: 'Retri kepagian! Musuh siap nyolong.' }, 'RETRI KEPAGIAN! HP Lord masih tebal, musuh siap mencuri.', 750);
        }
      }

      function onKey(e) {
        if (e.repeat) return;
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          triggerRetri();
        }
      }

      fireBtn.addEventListener('click', triggerRetri);
      skipBtn.addEventListener('click', () => finish({ played: false, bonus: 0 }, 'Lanjut simulasi otomatis.', 100));
      window.addEventListener('keydown', onKey);

      function tick(now) {
        if (settled) return;
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        if (warmup > 0) {
          warmup = Math.max(0, warmup - dt);
          if (warmup <= 0) resEl.textContent = 'BURST DIMULAI! Tunggu HP Lord masuk zona emas!';
          raf = requestAnimationFrame(tick);
          return;
        }
        // Realistic burst damage ticks (faster near end to build tension)
        const burst = 3400 + Math.sin(now * 0.011) * 1400 + (hp < 6500 ? 1500 : 0);
        hp = Math.max(0, hp - burst * dt);
        hpVal.textContent = Math.round(hp).toLocaleString('id-ID');
        hpFill.style.width = `${(hp / maxHp) * 100}%`;
        hpFill.classList.toggle('in-zone', hp <= killZone);

        spellTimer += dt;
        if (spellTimer > 0.35) {
          spellTimer = 0;
          world.mapSpell(Math.random() > 0.5 ? 0 : 1, 'lord', Math.random() > 0.5 ? 0x3fa9ff : 0xff4d4d);
        }

        if (hp <= 0) {
          world.mapSpell(1, 'lord', 0xff4d4d);
          world.shake(0.5);
          audio.play('bad');
          finish({ played: true, bonus: -0.30, label: 'Telat pencet! Retri musuh lebih cepat.' }, 'TELAT! Jungler lawan lebih dulu mengeksekusi Lord.', 750);
          return;
        }
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    });
  }

  function runCombo({ mekanik = 50, hero = 'Hero' }) {
    return new Promise(resolve => {
      const stages = ['SKILL 1', 'SKILL 2', 'ULTIMATE'];
      const zoneW = Math.min(34, Math.max(16, 14 + mekanik * 0.2));
      const zoneStart = 50 - zoneW / 2;
      const zoneEnd = 50 + zoneW / 2;
      let stepIdx = 0;
      let hits = 0;
      let pos = 0;
      let dir = 1;
      let settled = false;
      let raf = 0;
      let last = performance.now();

      overlay.innerHTML = `
        <div class="mg-card">
          <div class="mg-head">
            <span class="story-tag gold">DUEL MEKANIK: ${esc(hero.toUpperCase())}</span>
            <span class="mg-sub">Hentikan kursor di zona emas (3x kombo)</span>
          </div>
          <div class="mg-beats">
            ${stages.map((st, i) => `<span id="mg-b-${i}" class="mg-beat ${i === 0 ? 'active' : ''}">${st}</span>`).join('')}
          </div>
          <div class="mg-track mg-track-combo">
            <div class="mg-zone mg-zone-mid" style="left:${zoneStart.toFixed(1)}%;width:${zoneW.toFixed(1)}%"></div>
            <div id="mg-cursor" class="mg-cursor"></div>
          </div>
          <div id="mg-result" class="mg-result" role="status" aria-live="polite">Siap lepas ${stages[0]}!</div>
          <div class="mg-actions">
            <button id="mg-fire" class="btn btn-accent btn-lg" type="button">LEPAS SKILL [SPACE]</button>
            <button id="mg-skip" class="btn btn-ghost" type="button">Auto-Sim</button>
          </div>
        </div>`;
      overlay.classList.remove('hidden');

      const cursorEl = $('mg-cursor');
      const resEl = $('mg-result');
      const fireBtn = $('mg-fire');
      const skipBtn = $('mg-skip');
      fireBtn.focus();

      function finish(payload, msg, delayMs = 650) {
        if (settled) return;
        settled = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKey);
        fireBtn.disabled = true;
        skipBtn.disabled = true;
        if (msg) resEl.textContent = msg;
        setTimeout(() => {
          overlay.classList.add('hidden');
          overlay.innerHTML = '';
          resolve(payload);
        }, delayMs);
      }

      function strike() {
        if (settled) return;
        const ok = pos >= zoneStart && pos <= zoneEnd;
        const beat = $('mg-b-' + stepIdx);
        beat.classList.remove('active');
        beat.classList.add(ok ? 'hit' : 'miss');
        if (ok) {
          hits++;
          audio.play('good');
          world.mapSpell(0, 'duel', 0xf0c438);
          world.shake(0.22);
          resEl.textContent = `${stages[stepIdx]} MASUK!`;
        } else {
          audio.play('bad');
          world.mapSpell(1, 'duel', 0xff4d4d);
          resEl.textContent = `${stages[stepIdx]} MELESET!`;
        }
        stepIdx++;
        if (stepIdx >= stages.length) {
          const bonus = hits === 3 ? 0.28 : hits === 2 ? 0.12 : hits === 1 ? -0.04 : -0.20;
          if (hits === 3) { audio.play('savage'); world.shake(0.55); }
          finish(
            { played: true, bonus, label: `Kombo ${hits}/3 (${hits === 3 ? 'PERFECT' : hits === 2 ? 'SOLID' : 'MELESET'})` },
            `Kombo selesai: ${hits}/3 masuk (${bonus >= 0 ? '+' : ''}${Math.round(bonus * 100)}% peluang eksekusi).`,
            720,
          );
          return;
        }
        $('mg-b-' + stepIdx).classList.add('active');
      }

      function onKey(e) {
        if (e.repeat) return;
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          strike();
        }
      }

      fireBtn.addEventListener('click', strike);
      skipBtn.addEventListener('click', () => finish({ played: false, bonus: 0 }, 'Lanjut simulasi otomatis.', 100));
      window.addEventListener('keydown', onKey);

      function tick(now) {
        if (settled) return;
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        const speed = 110 + stepIdx * 24;
        pos += dir * speed * dt;
        if (pos >= 100) { pos = 100; dir = -1; }
        if (pos <= 0) { pos = 0; dir = 1; }
        cursorEl.style.left = `${pos.toFixed(1)}%`;
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    });
  }

  // 3. Playable Live Streaming Malam Mini-Game (Baca Komen Cepat: Balas Donasi / Roast Haters / Ajak Mabar)
  function runStream({ ign = 'Player', popularitas = 20, hasRingLight = false, rheaCoop = false, isNight = true }) {
    return new Promise(resolve => {
      const prompts = [
        { type: 'donasi', user: 'SultanBekasi', badge: 'DONASI RP 50 RB', text: `"Semangat ${ign}! Beli kopi biar makin gacor!"`, goodMsg: 'Makasih SultanBekasi! Chat langsung penuh emote api!' },
        { type: 'hater', user: '@haters_ml', badge: 'HATERS', text: '"Turun MDL aja bang, mekanik lu masih kaku amat!"', goodMsg: 'Roast balik telak! Penonton ngakak & klik follow!' },
        { type: 'mabar', user: '@bocil_mythic', badge: 'FANS', text: '"Ajak mabar classic dong bang, aku udah sub!"', goodMsg: 'Penonton diajak naik lobby, hype live langsung lonjak!' },
        { type: 'donasi', user: 'WarkopEnjoyer', badge: 'DONASI RP 75 RB', text: '"Salam buat Bang Maman! Gas tembus XO Hall!"', goodMsg: 'Donasi dibaca live! Saldo MolePay langsung nambah!' },
        { type: 'hater', user: '@coach_sofa99', badge: 'HATERS', text: '"Gaya doang pro, paling nanti jadi camat!"', goodMsg: 'Lu balas pakai bukti winrate! Klip langsung masuk FYP!' },
      ];
      const baseViewers = Math.round((140 + popularitas * 28) * (isNight ? 1.45 : 0.9) * (hasRingLight ? 1.35 : 1) * (rheaCoop ? 1.5 : 1));
      let viewers = baseViewers;
      let idx = 0;
      let hits = 0;
      let earnedRp = 0;
      let settled = false;
      let stepTimer = 0;

      overlay.innerHTML = `
        <div class="mg-card mg-stream-card">
          <div class="mg-head">
            <span class="live-tag">LIVE STREAM</span>
            <span class="story-tag gold">${esc(ign.toUpperCase())}${rheaCoop ? ' x RHEA' : ''}</span>
            <span id="mg-viewers" class="mg-sub">${viewers.toLocaleString('id-ID')} penonton${isNight ? ' (Prime Time Malam!)' : ''}</span>
          </div>
          <div id="mg-stream-feed" class="mg-stream-feed" role="status" aria-live="polite"></div>
          <div id="mg-result" class="mg-result">Pilih reaksi tepat [1/2/3] sesuai chat yang masuk!</div>
          <div class="mg-stream-btns">
            <button type="button" class="btn btn-accent" data-st-act="donasi">[1] Balas Donasi</button>
            <button type="button" class="btn btn-danger" data-st-act="hater">[2] Roast Haters</button>
            <button type="button" class="btn btn-paper" data-st-act="mabar">[3] Ajak Mabar</button>
          </div>
          <div class="mg-actions">
            <span class="mg-sub">Progres chat: <strong id="mg-st-prog">1/${prompts.length}</strong>${hasRingLight ? ' | Ring Light +35%' : ''}</span>
            <button id="mg-skip" class="btn btn-ghost btn-compact" type="button">Auto-Sim</button>
          </div>
        </div>`;
      overlay.classList.remove('hidden');

      const feedEl = $('mg-stream-feed');
      const viewersEl = $('mg-viewers');
      const progEl = $('mg-st-prog');
      const resEl = $('mg-result');
      const skipBtn = $('mg-skip');

      function renderPrompt() {
        const p = prompts[idx];
        if (!p) return;
        progEl.textContent = `${idx + 1}/${prompts.length}`;
        const kindCls = p.type === 'donasi' ? 'st-donasi' : p.type === 'hater' ? 'st-hater' : 'st-mabar';
        feedEl.innerHTML = `
          <div class="mg-chat-bubble ${kindCls}">
            <div class="mg-chat-meta"><strong>${esc(p.user)}</strong><span class="mg-chat-badge">${esc(p.badge)}</span></div>
            <div class="mg-chat-txt">${esc(p.text)}</div>
          </div>`;
      }

      function finish(payload, msg, delayMs = 700) {
        if (settled) return;
        settled = true;
        clearTimeout(stepTimer);
        window.removeEventListener('keydown', onKey);
        overlay.querySelectorAll('button').forEach(b => { b.disabled = true; });
        if (msg) resEl.textContent = msg;
        setTimeout(() => {
          overlay.classList.add('hidden');
          overlay.innerHTML = '';
          resolve(payload);
        }, delayMs);
      }

      function nextOrDone() {
        idx++;
        if (idx >= prompts.length) {
          const totalRp = earnedRp + (hasRingLight ? 45000 : 15000) + (rheaCoop ? 50000 : 0);
          const popGain = Math.max(1, hits + (hasRingLight ? 1 : 0));
          const mentalGain = hits >= 4 ? 2 : hits >= 2 ? 1 : -1;
          audio.play(hits >= 3 ? 'win' : 'good');
          finish(
            { played: true, uang: totalRp, popularitas: popGain, mental: mentalGain, viewers, hits, total: prompts.length },
            `Live selesai! ${hits}/${prompts.length} reaksi tepat | Peak ${viewers.toLocaleString('id-ID')} penonton | Donasi +Rp ${Math.round(totalRp / 1000)} rb!`,
            820,
          );
          return;
        }
        renderPrompt();
        armTimeout();
      }

      function armTimeout() {
        clearTimeout(stepTimer);
        stepTimer = setTimeout(() => {
          if (settled) return;
          resEl.textContent = 'Chat lewat terlalu cepat! Penonton agak sepi sebentar.';
          audio.play('bad');
          nextOrDone();
        }, 4200);
      }

      function pick(act) {
        if (settled) return;
        const p = prompts[idx];
        if (!p) return;
        clearTimeout(stepTimer);
        if (act === p.type) {
          hits++;
          viewers += Math.round(110 + popularitas * 8);
          earnedRp += p.type === 'donasi' ? 65000 : 25000;
          audio.play('good');
          resEl.textContent = p.goodMsg;
        } else {
          viewers = Math.max(60, viewers - 45);
          audio.play('bad');
          resEl.textContent = 'Salah respon chat! Penonton bingung bentar.';
        }
        viewersEl.textContent = `${viewers.toLocaleString('id-ID')} penonton`;
        nextOrDone();
      }

      function onKey(e) {
        if (e.repeat) return;
        if (e.key === '1') { e.preventDefault(); pick('donasi'); }
        else if (e.key === '2') { e.preventDefault(); pick('hater'); }
        else if (e.key === '3') { e.preventDefault(); pick('mabar'); }
      }

      overlay.querySelectorAll('[data-st-act]').forEach(btn => {
        btn.addEventListener('click', () => pick(btn.dataset.stAct));
      });
      skipBtn.addEventListener('click', () => {
        const autoRp = 75000 + (hasRingLight ? 40000 : 0);
        finish({ played: true, uang: autoRp, popularitas: 2, mental: 1, viewers: baseViewers, hits: 3, total: prompts.length }, 'Live selesai otomatis!', 120);
      });
      window.addEventListener('keydown', onKey);
      renderPrompt();
      armTimeout();
    });
  }

  return { run };
}
