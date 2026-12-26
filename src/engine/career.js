import { DEVICES, INTL_TEAMS, MDL_TEAMS, MPL_TEAMS, MPL_VENUE, NATIONAL_TEAMS, ROLES, TARKAM_TEAMS, TOURNEYS_LOCAL, academyOf, mdlTeamByName, mplTeamByName } from '../data/db.js';
import { isZoneUnlocked } from '../data/lifesim.js';
import { agendaFor, chanceLabel, chanceOf, netizen, parseCustom, pickEvent } from './events.js';
import { playerEff, runSeries, simMatch } from './match.js';
import { createRng } from './rng.js';
import { addRelation, advanceTime, applyDelta, clamp, dateLabel, halfIndex, log, pushPhoneChat, rating, recordTeamJersey, recordTransaction, rollMeta, rupiah, saveGame } from './state.js';
import { coachNameOf, teammatesOf } from './teamplay.js';
import { aiEvent, aiResolve } from './aigm.js';

const SL = { mekanik: 'Mekanik', makro: 'Makro', heroPool: 'Hero Pool', mental: 'Mental', popularitas: 'Popularitas' };
const sigmoid = x => 1 / (1 + Math.exp(-x));

export class Career {
  constructor(io, s) {
    this.io = io;
    this.s = s;
    this.rng = createRng(s);
  }

  // ---------------- helpers ----------------
  isPublic() { return this.s.tier === 'publik' || this.s.tier === 'free'; }
  sceneKey() {
    const z = this.s.zone;
    if (z && ['kosan', 'warkop', 'mall', 'gh', 'backstage'].includes(z) && isZoneUnlocked(this.s, z)) return z;
    return this.isPublic() ? 'warkop' : 'gh';
  }
  sceneOpts() {
    const t = this.s.team;
    const base = {
      trophyCount: this.s.trophies?.length || 0,
      jerseys: this.s.jerseysEarned || [],
      week: this.s.week || 1,
      role: this.s.player?.role || 'JG',
    };
    if (!t) return base;
    const mt = t.mplId ? mplTeamByName(t.mplId) : (t.parent ? mplTeamByName(t.parent) : null);
    const mates = teammatesOf(this.s);
    const coachName = coachNameOf(this.s);
    const mateName = mates[0]?.name || 'Rekan Tim';
    return {
      ...base,
      teamName: t.name,
      short: mt?.short || t.name.slice(0, 4).toUpperCase(),
      color: mt?.color || '#2a6df4',
      accent: mt?.accent || '#7fd3ff',
      coachName,
      mateName,
      mates,
    };
  }
  teamColors(name) {
    const mt = mplTeamByName(name) || (mdlTeamByName(name)?.parent ? mplTeamByName(mdlTeamByName(name).parent) : null);
    return mt ? mt.accent : '#ff5a5a';
  }
  apply(d, flags) {
    const s = this.s;
    const ch = applyDelta(s, d || {});
    if (flags) this.applyFlags(flags);
    if (ch.length) this.io.changes(ch);
    this.io.refresh();
    return ch;
  }
  applyFlags(f) {
    const s = this.s;
    if (f.jokiInc) s.counters.joki += f.jokiInc;
    if (f.noticed) s.flags.noticed = (s.flags.noticed || 0) + f.noticed;
    if (f.device) s.device = Math.max(s.device, f.device);
    if (f.taunt) s.flags.taunt = 1;
    if (f.bench) s.flags.forceBench = (s.flags.forceBench || 0) + f.bench;
    if (f.meta) { rollMeta(s, this.rng); this.io.news(`Patch baru: meta ${ROLES[s.player.role].short} sekarang ${s.world.meta[s.player.role].slice(0, 3).join(', ')}...`); }
    if (f.raise && s.team) s.team.salary = Math.round(s.team.salary * 1.3 / 100000) * 100000;
    for (const k of ['restu', 'ortuKesel', 'jokiClear']) if (f[k]) s.flags[k] = 1;
  }
  ask(o) { return this.io.present(o); }
  say(title, text, tag = 'INFO', label = 'Lanjut') { return this.io.present({ tag, title, text, choices: [{ label }] }); }
  scoutScore() {
    const s = this.s;
    return rating(s) + s.stats.popularitas * 0.12 + (s.flags.noticed || 0) * 2.2 + s.counters.tarkamWins * 1.5 + (s.flags.lenChamp ? 6 : 0) + (s.flags.lenDone ? 2 : 0);
  }
  updatePhase() {
    const s = this.s;
    const p = s.tier === 'mpl' ? 3 : s.tier === 'mdl' ? 2 : 1;
    s.phaseMax = Math.max(s.phaseMax, p);
  }

  // ---------------- main loop ----------------
  async run() {
    const s = this.s;
    if (s.week === 0) await this.intro();
    while (!s.ended) {
      await this.week();
      saveGame(s);
    }
    saveGame(s);
    await this.io.ending(s);
  }

  async intro() {
    const s = this.s, p = s.player;
    this.io.world.setScene('warkop');
    this.io.news('M8 World Championship Istanbul: Bigetron by Vitality & NAVI bawa nama Indonesia!');
    this.io.news(`MPL ID Season 18 di ${MPL_VENUE} udah jadi sejarah. Semua tim siapin roster buat musim depan.`);
    await this.say(`Selamat datang, ${p.ign}`,
      `**${p.nama}**, ${p.umur} tahun, dari **${p.kota}**. Role: **${ROLES[p.role].label}**. Signature: ${p.heroes.map(h => `*${h}*`).join(', ')}.\n\n` +
      `Sekarang awal Januari 2027. Dunia lagi heboh M8 di Istanbul. Lu? Masih di warkop, ${DEVICES[s.device].name} di tangan, rank **${s.rank}**.\n\n` +
      'Jalan lu: **Publik → MDL ID → MPL ID → Panggung Internasional**. Nggak ada plot armor. Blunder terus = di-lock netizen, dicadangin, atau di-farewell.', 'PROLOG', 'Mulai karir ▶');
  }

  async week() {
    const s = this.s, io = this.io, rng = this.rng;
    if (s.week === 0 || s.weekDone !== false) {
      s.week++;
      s.weekDone = false;
      s.counters.weeksInTier++;
    }
    this.updatePhase();
    io.world.setScene(this.sceneKey(), this.sceneOpts());
    io.world.setTimeSlot?.(s.timeSlot ?? 2);
    saveGame(s);
    io.refresh();
    this.worldNews();

    await this.agenda();
    advanceTime(s, 1);
    io.world.setTimeSlot?.(s.timeSlot);
    if (s.ended) return;
    if (rng() < 0.62) await this.randomEvent();
    if (s.ended) return;
    if (this.isPublic()) await this.publicSchedule();
    else await this.seasonStep();
    if (s.ended) return;
    await this.endWeek();
    s.weekDone = true;
  }

  worldNews() {
    const s = this.s, rng = this.rng;
    if (s.week <= 3) { this.io.news(rng.pick(['Nobar M8 di mana-mana. Warkop penuh tiap wakil Indonesia main.', 'Highlight war Lord wakil Indonesia di M8 trending di X.', 'Bigetron by Vitality & NAVI jadi topik utama komunitas MLBB minggu ini.'])); return; }
    if (rng() < 0.75) {
      const [a, b] = rng.sample(MPL_TEAMS, 2);
      const sc = simMatch(rng, s.world.strength[a.name], s.world.strength[b.name], 3);
      if (s.tier !== 'mpl') this.io.news(`MPL ID S${19 + halfIndex(s)}: ${a.short} ${sc[0]}-${sc[1]} ${b.short}`);
    }
    if (rng() < 0.3) {
      const t = rng.pick(MPL_TEAMS); const r = rng.pick(Object.keys(t.roster));
      this.io.news(rng.pick([`${t.roster[r][0]} (${t.short}) jadi sorotan berkat performa ${ROLES[r].short}-nya.`, `Fans ${t.short} padati XO Hall. Tiket ludes dalam hitungan menit.`, `${t.short} rilis jersey baru, langsung sold out.`]));
    }
  }

  // ---------------- agenda ----------------
  async agenda() {
    const s = this.s;
    const A = agendaFor(s);
    const choices = A.map(a => ({ label: a.label, hint: a.hint }));
    const extra = [];
    if (this.isPublic()) {
      if (s.cooldown.tarkam <= 0) extra.push({ label: 'Daftar turnamen tarkam (Rp50 rb)', hint: 'Main turnamen minggu ini', act: 'tarkam' });
      const next = DEVICES[s.device + 1];
      if (next && s.uang >= next.price) extra.push({ label: `Beli ${next.name} (${rupiah(next.price)})`, hint: 'Gain latihan naik permanen', act: 'device' });
    }
    const all = choices.concat(extra.map(e => ({ label: e.label, hint: e.hint })));
    const ctx = this.weekContext();
    const r = await this.ask({ tag: 'AGENDA', title: `Agenda Minggu ke-${s.week}`, text: ctx, getLiveText: () => this.weekContext(), choices: all, allowCustom: true });
    if (r.custom) return this.custom(r.custom, 'Agenda mingguan');
    if (r.index >= A.length) {
      const e = extra[r.index - A.length];
      if (e.act === 'tarkam') { s.flags.tarkamReg = 1; this.apply({ uang: -50000 }); return this.say('Pendaftaran Masuk', 'Admin grup turnamen: "Oke bang, slot terakhir. Technical meeting di warkop, Sabtu jam 7 malem. Telat = WO."'); }
      if (e.act === 'device') {
        const next = DEVICES[s.device + 1];
        this.apply({ uang: -next.price }); s.device++;
        this.io.audio.play('good');
        return this.say('Upgrade Device!', `Lu beli **${next.name}**. 120 FPS, touch sampling kenceng, nggak panas. Mekanik lu sekarang tumbuh lebih cepat.`);
      }
    }
    const a = A[r.index];
    const res = a.run();
    this.apply(res.d, res.flags);
    await this.say(a.label, res.text, 'AGENDA');
  }

  weekContext() {
    const s = this.s;
    const lines = [`**${dateLabel(s)}** | Energi ${s.energi}/100 | Form ${s.form >= 0 ? '+' : ''}${s.form}`];
    if (this.isPublic()) {
      lines.push(`Rank: **${s.rank}** | Saldo ${rupiah(s.uang)} | Device: ${DEVICES[s.device].name}`);
      const sc = this.scoutScore();
      lines.push(`Radar scout: ${sc >= 58 ? '[TERPANTAU] tim MDL mulai ngelirik lu' : sc >= 50 ? '[MULAI NAIK] nama lu mulai kedengeran' : '[BELUM TERPANTAU] belum ada yang kenal lu'}`);
    } else if (s.season) {
      const se = s.season;
      if (se.phase === 'regular') lines.push(`${se.name} | Pekan ${se.week + 1}/${se.fixtures.length} | Lawan: **${se.fixtures[se.week]}**`);
      else if (se.phase === 'playoff') lines.push(`${se.name} | PLAYOFF: ${se.rounds[se.pIndex].stage}`);
      else if (se.phase === 'stage') lines.push(`${se.name} | ${se.rounds[se.pIndex].stage}`);
      else lines.push('Off-season / jeda kompetisi');
      lines.push(`Status: **${s.team.starter ? 'Starter' : 'Cadangan'}** | Kepercayaan coach ${s.team.coachTrust}`);
    } else if (s.team) lines.push(`Pra-musim bareng ${s.team.name}. Bootcamp & scrim jelang musim baru.`);
    if (s.energi < 30) lines.push('Peringatan: energi lu tipis. Latihan berat bakal kurang efektif dan rawan cedera.');
    if (s.stats.mental < 25) lines.push('Peringatan: mental lu goyang. Pertimbangkan istirahat.');
    lines.push('\nMau ngapain minggu ini?');
    return lines.join('\n');
  }

  // ---------------- custom action ----------------
  async custom(text, context) {
    const s = this.s;
    const st = this.io.settings;
    let res = null;
    if (st.aiMode && st.aiKey) {
      try { this.io.thinking(true); res = await aiResolve(s, st, context, text); } catch (e) { console.warn(e); this.io.toast('GM AI gagal dihubungi, pakai GM offline.'); } finally { this.io.thinking(false); }
    }
    if (!res) res = parseCustom(s, text);
    this.apply(res.d, res.flags);
    if (res.netizen?.length) this.io.feed(res.netizen);
    await this.say('Aksi Lu', res.text, 'AKSI');
  }

  // ---------------- events ----------------
  async randomEvent() {
    const s = this.s, rng = this.rng, st = this.io.settings;
    if (st.aiMode && st.aiKey && rng() < 0.6) {
      try {
        this.io.thinking(true);
        const ev = await aiEvent(s, st);
        this.io.thinking(false);
        const r = await this.ask({ tag: 'EVENT • GM AI', title: ev.title, speaker: ev.speaker, text: ev.text, choices: ev.choices.map(c => ({ label: c.label, hint: c.hint || '' })), allowCustom: true });
        const label = r.custom || ev.choices[r.index].label;
        this.io.thinking(true);
        const res = await aiResolve(s, st, `${ev.title}: ${ev.text}`, label);
        this.io.thinking(false);
        this.apply(res.d, res.flags);
        if (res.netizen?.length) this.io.feed(res.netizen);
        return this.say(ev.title, res.text, 'HASIL');
      } catch (e) {
        console.warn(e); this.io.thinking(false); this.io.toast('GM AI error, lanjut pakai event offline.');
      }
    }
    const e = pickEvent(s, rng);
    if (!e) return;
    s.flags.lastEvent = e.id;
    if (e.once) s.flags['ev_' + e.id] = 1;
    const c = e.gen ? e.gen(s, rng) : {};
    const chs = e.choices(s, c);
    const speaker = typeof e.speaker === 'function' ? e.speaker(s) : e.speaker;
    const r = await this.ask({
      tag: 'EVENT', title: e.title, speaker, text: e.text(s, c),
      choices: chs.map(ch => ({ label: ch.label, hint: ch.check ? `${SL[ch.check.stat]} • ${chanceLabel(chanceOf(s, ch.check.stat, ch.check.diff))}` : '' })),
      allowCustom: true,
    });
    if (r.custom) return this.custom(r.custom, `${e.title}: ${e.text(s, c)}`);
    const ch = chs[r.index];
    const ok = ch.check ? rng() < chanceOf(s, ch.check.stat, ch.check.diff) : true;
    const res = ch.run(ok);
    this.apply(res.d, res.flags);
    if (ch.check) this.io.audio.play(ok ? 'good' : 'bad');
    if ((res.d?.popularitas || 0) >= 3 || (res.d?.popularitas || 0) <= -3) this.io.feed(netizen(s, rng, res.d.popularitas > 0 ? 'pos' : 'neg', 2));
    await this.say(e.title, (ch.check ? (ok ? '✅ ' : '❌ ') : '') + res.text, 'HASIL');
  }

  // ---------------- fase publik ----------------
  async publicSchedule() {
    const s = this.s, rng = this.rng;
    if (s.flags.tarkamReg) {
      s.flags.tarkamReg = 0;
      s.cooldown.tarkam = 2;
      await this.tarkam();
    } else if (s.counters.tarkamWins >= 1 && !s.flags.lenDone && s.cooldown.len <= 0 && rating(s) >= 47) {
      const r = await this.ask({ tag: 'UNDANGAN', title: 'Liga Esports Nasional', text: 'Squad warkop lu dapet undangan **Liga Esports Nasional** tingkat regional. Banyak scout MDL nonton di sini. Daftar?', choices: [{ label: 'Gas! Ini panggung yang ditunggu' }, { label: 'Belum siap, nanti aja' }] });
      if (r.index === 0) await this.len(); else s.cooldown.len = 4;
    }
    if (s.ended) return;
    if (s.cooldown.trial <= 0 && this.scoutScore() >= 58) await this.trial();
  }

  squadStrength() { return 36 + rating(this.s) * 0.28; }

  async tournament({ name, rounds, prizes, scene }) {
    const s = this.s, rng = this.rng;
    const ourName = s.flags.squad || (s.flags.squad = `${s.player.ign} Squad`);
    const opps = rng.sample(TARKAM_TEAMS, rounds.length);
    this.io.world.setScene(scene);
    await this.say(name, `**${ourName}** ikut ${name}. Bracket ${rounds.length} babak. Hadiah juara: **${rupiah(prizes[prizes.length - 1])}**.\nTim lu: lu + 4 temen tongkrongan.`, 'TURNAMEN', 'Masuk bracket');
    for (let i = 0; i < rounds.length; i++) {
      const rd = rounds[i];
      const res = await runSeries(this.io, s, rng, { opp: opps[i], oppStrength: rd.str + rng.int(-3, 3), bestOf: rd.bo, stage: rd.stage, tourney: name, ourName, ourStrength: this.squadStrength(), starter: true, ourColor: '#3fa9ff', oppColor: '#ff5a5a', venue: { key: scene, opts: {} } });
      this.postMatch(res, opps[i], 'publik');
      if (!res.won) {
        const prize = prizes[i - 1] || 0;
        if (prize) this.apply({ uang: prize });
        this.io.world.setScene(scene);
        return this.say('Gugur', `${ourName} gugur di ${rd.stage}.${prize ? ` Dapet uang pembinaan ${rupiah(prize)}.` : ' Pulang dengan tangan kosong & gorengan dingin.'}`, 'TURNAMEN');
      }
    }
    const prize = prizes[prizes.length - 1];
    this.apply({ uang: prize, popularitas: 3, mental: 3 });
    this.io.world.setScene(scene);
    this.io.world.confetti();
    this.io.audio.play('win');
    return { champ: true, prize };
  }

  async tarkam() {
    const s = this.s, rng = this.rng;
    s.counters.tarkamPlayed++;
    const name = rng.pick(TOURNEYS_LOCAL);
    const r = await this.tournament({ name, scene: 'warkop', prizes: [150000, 400000, 1000000 + rng.int(0, 5) * 100000],
      rounds: [{ stage: 'Perempat Final', bo: 1, str: 40 }, { stage: 'Semifinal', bo: 3, str: 46 }, { stage: 'Grand Final', bo: 3, str: 52 }] });
    if (r?.champ) {
      s.counters.tarkamWins++;
      s.trophies.push(`Juara ${name}`);
      recordTransaction(s, `Hadiah Juara ${name}`, r.prize);
      addRelation(s, 'ibu', 6);
      log(s, `Juara ${name}`);
      this.io.feed(netizen(s, rng, 'pos', 2));
      await this.say('🏆 JUARA!', `Piala plastik emas setinggi lutut + amplop **${rupiah(r.prize)}**. Grup WA RT rame. Piala langsung masuk **Trophy Room** di Kamar Kosan!`, 'TURNAMEN');
    }
  }

  async len() {
    const s = this.s, rng = this.rng;
    s.flags.lenDone = 1;
    const r = await this.tournament({ name: 'Liga Esports Nasional (Regional)', scene: 'warkop', prizes: [0, 1000000, 2500000, 5000000],
      rounds: [{ stage: 'Babak Grup', bo: 1, str: 48 }, { stage: 'Perempat Final', bo: 3, str: 53 }, { stage: 'Semifinal', bo: 3, str: 57 }, { stage: 'Final Regional', bo: 3, str: 61 }] });
    s.flags.noticed = (s.flags.noticed || 0) + 2;
    if (r?.champ) {
      s.flags.lenChamp = 1;
      s.trophies.push('Juara Liga Esports Nasional (Regional)');
      this.apply({ popularitas: 6 });
      await this.say('🏆 Juara Regional!', 'Nama lu masuk radar scout. Beberapa akun esports nasional nge-repost highlight lu.', 'TURNAMEN');
    }
  }

  async trial() {
    const s = this.s, rng = this.rng;
    const sc = this.scoutScore();
    const academy = sc >= 66 && rng() < 0.6;
    const cand = MDL_TEAMS.filter(t => (academy ? !!t.parent : !t.parent));
    const team = rng.pick(cand);
    const r = await this.ask({ tag: 'OPEN TRIAL', title: `DM dari ${team.name}`, speaker: `Manajer ${team.name}`,
      text: `"Halo ${s.player.ign}, kami dari **${team.name}**${team.parent ? ` (akademi ${mplTeamByName(team.parent).name})` : ''}. Kami lagi buka trial buat posisi **${ROLES[s.player.role].label}**. Datang ke GH minggu ini?"`,
      choices: [{ label: 'Ikut trial! 🔥' }, { label: 'Tolak, nunggu tawaran lebih baik' }] });
    if (r.index === 1) { s.cooldown.trial = 5; return this.say('Tolak', 'Lu nolak halus. Semoga keputusan ini tepat.'); }
    const opp = rng.pick(MDL_TEAMS.filter(t => t.name !== team.name));
    this.io.world.setScene('gh', { teamName: team.name, color: team.parent ? mplTeamByName(team.parent).color : '#334', accent: team.parent ? mplTeamByName(team.parent).accent : '#9cf' });
    await this.say('Hari Trial', `GH ${team.name}. Lu duduk bareng pemain lain di posisi yang sama. Coach bilang: "Satu game scrim lawan **${opp.name}**. Tunjukin kenapa kami harus milih kamu."`, 'OPEN TRIAL', 'Siap');
    const res = await runSeries(this.io, s, rng, { opp: opp.name, oppStrength: s.world.strength[opp.name], bestOf: 1, stage: 'Scrim Trial', tourney: `Trial ${team.name}`, ourName: team.name, ourStrength: s.world.strength[team.name], starter: true, ourColor: '#3fa9ff', oppColor: this.teamColors(opp.name) });
    const pass = res.won ? res.avg >= 5.8 : res.avg >= 7.3;
    this.postMatch(res, opp.name, 'trial');
    if (!pass) {
      s.cooldown.trial = 6;
      this.apply({ mental: -4 });
      return this.say('Belum Lolos', `"Makasih udah datang. Kami cari yang lebih siap dulu." Rating trial lu **${res.avg.toFixed(1)}**. Pulang naik ojol, kepala penuh. Coba lagi nanti.`, 'OPEN TRIAL');
    }
    const salary = (team.parent ? rng.int(5, 8) : rng.int(3, 6)) * 1000000;
    const r2 = await this.ask({ tag: 'KONTRAK', title: '📝 Lolos Trial!', text: `"Kami mau kontrak kamu. **${rupiah(salary)}/bulan**, tinggal di GH, durasi 2 season."`, choices: [{ label: 'Tanda tangan sekarang' }, { label: 'Nego gaji', hint: `Popularitas • ${chanceLabel(chanceOf(s, 'popularitas', 30))}` }] });
    let sal = salary;
    if (r2.index === 1) {
      if (rng() < chanceOf(s, 'popularitas', 30)) { sal += 1000000; await this.say('Nego Berhasil', `Manajer: "Oke, ${rupiah(sal)}. Jangan bikin nyesel."`); }
      else await this.say('Nego Gagal', '"Itu udah standar MDL. Ambil atau nggak?" Lu ambil.');
    }
    await this.joinTeam(team.name, 'MDL', sal, 2);
  }

  async joinTeam(name, div, salary, seasons) {
    const s = this.s;
    const md = div === 'MDL' ? mdlTeamByName(name) : null;
    const mp = div === 'MPL' ? mplTeamByName(name) : null;
    s.team = {
      name: mp ? mp.name : name, div, mplId: mp?.id || null, parent: md?.parent || null,
      strength: s.world.strength[mp ? mp.name : name], coachTrust: 50, salary, contractSeasons: seasons,
      starter: true, benchWeeks: 0, rivals: mp ? mp.roster[s.player.role].slice() : [], incumbent: mp ? 3 : 1, joined: s.week,
    };
    s.tier = div === 'MPL' ? 'mpl' : 'mdl';
    s.zone = 'gh';
    s.season = null;
    s.flags.preseason = 1;
    s.counters.weeksInTier = 0;
    s.cooldown.konten = 0;
    s.teamChem = {};
    const newMates = teammatesOf(s);
    for (const m of newMates) s.teamChem[m.name] = 42;
    recordTeamJersey(s, s.team.name);
    addRelation(s, 'ibu', 10);
    if (newMates[0]) {
      pushPhoneChat(s, {
        id: `mate_welcome_${s.team.name}`,
        from: `${newMates[0].name} (${newMates[0].role})`,
        portraitId: 'mate',
        role: `Rekan ${s.team.name}`,
        text: `Welcome to ${s.team.name}, ${s.player.ign}! Gua ${newMates[0].name}. Nanti di GH kita langsung gas duo scrim & makan bareng satu squad ya biar chemistry cepat nempel!`,
        replies: [
          { label: 'Gas bro! Siap gaspol bareng satu squad!', delta: { mental: 1, form: 1 }, rel: { teammate: 6 }, replyText: `${newMates[0].name}: "Mantap! Langsung samperin gua di GH kalau udah siap!"` },
        ],
      });
    }
    pushPhoneChat(s, {
      id: `ibu_pro_${s.team.name}`,
      from: 'Ibu',
      portraitId: 'ibu',
      role: 'Orang Tua',
      text: `Ya ampun Nak, beneran resmi dikontrak ${s.team.name}?! Ibu terharu banget... Jaga kesehatan di GH ya!`,
      replies: [
        { label: 'Makasih doanya Bu, ini baru awal!', delta: { mental: 2 }, rel: { ibu: 8 }, replyText: 'Ibu: "Ibu selalu doain kamu juara, Nak!"' },
      ],
    });
    pushPhoneChat(s, {
      id: `nadia_pro_${s.team.name}`,
      from: 'Nadia',
      portraitId: 'nadia',
      role: 'BA & Host Panggung',
      text: `Congrats udah resmi masuk ${s.team.name}! Nanti kalau mampir ke Backstage XO Hall atau Kafe Mall, say hi ya!`,
      replies: [
        { label: 'Siap Nadia! Nanti kita ngopi bareng!', delta: { form: 1 }, rel: { nadia: 10 }, replyText: 'Nadia: "Asik! Aku tunggu di Kafe Mall ya!"' },
      ],
    });
    this.updatePhase();
    log(s, `Gabung ${s.team.name} (${div})`);
    this.io.world.setScene('gh', this.sceneOpts());
    this.io.refresh();
    this.io.audio.play('win');
    let text;
    if (mp) {
      const mates = Object.entries(mp.roster).filter(([r]) => r !== s.player.role).map(([r, n]) => `${n.join('/')} (${ROLES[r].short})`).join(', ');
      text = `Selamat datang di **${mp.name}** (MPL ID)!\nRekan setim: ${mates}.\nDi role lu ada **${mp.roster[s.player.role].join(' & ')}**: persaingan slot starter dimulai.\n${mp.coach ? `Coach **${mp.coach}**${mp.asst ? ` & asisten **${mp.asst}**` : ''} nyambut lu di ruang review.` : 'Staf pelatih nyambut lu di ruang review.'}\nGaji: **${rupiah(salary)}/bulan**.`;
    } else {
      text = `Selamat datang di GH **${name}**${md?.parent ? ` (akademi ${mplTeamByName(md.parent).name})` : ''}!\nKamar bertingkat, AC, galon, dan 5 HP di stand. Rekan setim lu kenalan satu-satu: EXP, Jungler, Mid, Gold, Roam, semua lapar promosi kayak lu.\nGaji: **${rupiah(salary)}/bulan**. Target: tampil bagus di **MDL ID** dan dilirik MPL.`;
    }
    this.io.feed(netizen(s, this.rng, 'mix', 3));
    await this.say(`🏠 Resmi Gabung ${s.team.name}`, text, 'KONTRAK');
  }

  // ---------------- musim ----------------
  startSeason() {
    const s = this.s, rng = this.rng;
    const h = halfIndex(s);
    if (s.tier === 'mdl') {
      const num = Math.max(15 + h, (s.counters.lastMDL || 14) + 1);
      s.counters.lastMDL = num;
      const teams = MDL_TEAMS.map(t => t.name);
      const fixtures = rng.sample(teams.filter(t => t !== s.team.name), 8);
      s.season = this.mkSeason('mdl', `MDL ID Season ${num}`, teams, fixtures, h);
    } else {
      const num = Math.max(19 + h, (s.counters.lastMPL || 18) + 1);
      s.counters.lastMPL = num;
      const teams = MPL_TEAMS.map(t => t.name);
      const fixtures = rng.shuffle(teams.filter(t => t !== s.team.name));
      s.season = this.mkSeason('mpl', `MPL ID Season ${num}`, teams, fixtures, h);
    }
    rollMeta(s, rng);
  }
  mkSeason(kind, name, teams, fixtures, half) {
    const table = {};
    for (const t of teams) table[t] = { w: 0, l: 0, gw: 0, gl: 0 };
    return { kind, name, teams, fixtures, table, week: 0, phase: 'regular', rounds: [], pIndex: 0, ratings: [], mvps: 0, starts: 0, benched: 0, half, result: null };
  }

  async seasonStep() {
    const s = this.s;
    if (!s.season) {
      if ((s.flags.preseason || 0) > 0) { s.flags.preseason--; return; }
      if (s.pendingIntl) return this.startIntl();
      if (s.pendingTimnas) return this.startTimnas();
      this.startSeason();
      const se = s.season;
      await this.say(`🎬 ${se.name} Dimulai`, se.kind === 'mpl'
        ? `Musim baru di **${MPL_VENUE}**. 9 tim, 8 pekan regular season, top 6 lolos playoff. Juara & runner-up ${se.half % 2 === 0 ? 'berangkat ke **MSC di Esports World Cup**' : 'mewakili Indonesia di **M-Series World Championship**'}.\nMeta patch ${ROLES[s.player.role].short}: ${s.world.meta[s.player.role].join(', ')}.`
        : `16 tim MDL ID siap tempur. 8 pekan regular season, top 8 lolos playoff. Ini panggung buat dilirik tim MPL.\nMeta patch ${ROLES[s.player.role].short}: ${s.world.meta[s.player.role].join(', ')}.`, 'MUSIM BARU');
      return;
    }
    const se = s.season;
    if (se.phase === 'regular') return this.leagueMatch();
    if (se.phase === 'playoff' || se.phase === 'stage') return this.roundMatch();
    if (se.phase === 'done') {
      s.flags.offseason = (s.flags.offseason || 1) - 1;
      if (s.flags.offseason <= 0) { s.season = null; s.flags.preseason = s.pendingIntl || s.pendingTimnas ? 0 : 1; }
      return this.say('Off-Season', s.pendingIntl ? 'Jeda singkat sebelum terbang ke turnamen internasional. Visa, jersey, bootcamp.' : 'Liburan singkat. Ada yang pulang kampung, ada yang tetap rank 12 jam sehari.', 'OFF-SEASON');
    }
  }

  lineup(rivalBase) {
    const s = this.s, t = s.team, rng = this.rng;
    if ((s.flags.forceBench || 0) > 0) { s.flags.forceBench--; t.starter = false; t.benchWeeks++; return { starter: false, p: 0, rivalName: t.rivals[0] || 'pemain cadangan', note: 'Lu kena sanksi bangku cadangan dari manajemen.' }; }
    let rivalScore, rivalName;
    if (t.rivals.length) { rivalName = rng.pick(t.rivals); rivalScore = (rivalBase ?? t.strength) - 1 + t.incumbent; }
    else { rivalName = 'pemain cadangan'; rivalScore = (rivalBase ?? t.strength) - 4 + t.incumbent; }
    const my = playerEff(s) + (t.coachTrust - 50) * 0.2 + s.form * 0.5;
    const p = clamp(sigmoid((my - rivalScore) / 5), 0.04, 0.96);
    const starter = rng() < p;
    t.starter = starter;
    starter ? (t.benchWeeks = 0) : t.benchWeeks++;
    t.incumbent = Math.max(0, t.incumbent - 0.35);
    this.io.refresh();
    return { starter, p, rivalName };
  }

  async announceLineup(lu, title) {
    const s = this.s;
    const coachName = s.team.mplId && mplTeamByName(s.team.mplId).coach ? `Coach ${mplTeamByName(s.team.mplId).coach}` : 'Coach';
    await this.say(title, lu.starter
      ? `${coachName} nempel line-up di papan: nama lu di slot **${ROLES[s.player.role].short}**. ${s.team.rivals.length ? `(${lu.rivalName} di bangku.)` : ''}\n*Peluang starter minggu ini: ${Math.round(lu.p * 100)}%*`
      : `${lu.note || `${coachName} milih **${lu.rivalName}** di slot ${ROLES[s.player.role].short}.`} Lu cadangan minggu ini.\n*Peluang starter minggu ini: ${Math.round(lu.p * 100)}%* (naikin kepercayaan coach, form & rating).`, 'LINE-UP');
  }

  matchColors(opp) { return { ourColor: this.sceneOpts().accent || '#3fa9ff', oppColor: this.teamColors(opp) }; }

  async leagueMatch() {
    const s = this.s, se = s.season, rng = this.rng;
    const opp = se.fixtures[se.week];
    const lu = this.lineup();
    await this.announceLineup(lu, `Line-up Pekan ${se.week + 1}`);
    const venue = { key: 'stage', opts: { left: s.team.name, right: opp, title: se.name, leftColor: this.sceneOpts().accent, rightColor: this.teamColors(opp), small: se.kind === 'mdl' } };
    const res = await runSeries(this.io, s, rng, { opp, oppStrength: s.world.strength[opp], bestOf: 3, stage: `Regular Season Pekan ${se.week + 1}`, tourney: se.name, ourName: s.team.name, ourStrength: s.team.strength, starter: lu.starter, rivalName: lu.rivalName, venue, ...this.matchColors(opp) });
    this.record(se, s.team.name, opp, res.score);
    // simulasi tim lain
    const others = rng.shuffle(se.teams.filter(t => t !== s.team.name && t !== opp));
    for (let i = 0; i + 1 < others.length; i += 2) this.record(se, others[i], others[i + 1], simMatch(rng, s.world.strength[others[i]], s.world.strength[others[i + 1]], 3));
    if (se.kind === 'mpl') for (let i = 0; i + 1 < Math.min(4, others.length); i += 2) { const a = others[i], b = others[i + 1]; const t = se.table; this.io.news(`${se.name}: ${mplTeamByName(a).short} vs ${mplTeamByName(b).short} (klasemen ${t[a].w}-${t[a].l} / ${t[b].w}-${t[b].l})`); }
    se.week++;
    this.postMatch(res, opp, se.kind);
    if (!this.io.settings.quickMatch && res.played && (se.kind === 'mpl' || rng() < 0.45)) {
      await this.postMatchInterview(res, opp, se.kind);
    }
    if (se.week >= se.fixtures.length) await this.endRegular();
  }

  async postMatchInterview(res, opp, kind) {
    const s = this.s;
    const outcome = res.won ? `menang ${res.score[0]}-${res.score[1]} atas ${opp}` : `kalah tipis ${res.score[0]}-${res.score[1]} dari ${opp}`;
    const r = await this.ask({
      tag: 'WAWANCARA PANGGUNG',
      speaker: 'Nadia (Host Panggung)',
      title: 'Mic Interview Pasca-Match',
      text: `Lampu sorot mengarah ke lu. **Nadia** nyodorin mic di tengah sorakan penonton:\n"${s.player.ign}, barusan tim kamu ${outcome}. Ada pesan khusus buat lawan dan fans yang nonton hari ini?"`,
      choices: [
        { label: 'Kalem: "Respect all, fear none. Kami fokus game berikutnya."', hint: '+2 Mental, +2 Coach Trust' },
        { label: 'Villain Tengil: "Jujur lawan hari ini cuma pemanasan doang!"', hint: '+5 Popularitas, Crowd & Netizen Meledak!' },
        { label: 'Humble: "Kemenangan ini buat Ibu & temen-temen warkop!"', hint: '+3 Popularitas, +8 Relasi Ibu' },
      ],
    });
    if (r.index === 0) {
      s.persona = 'kalem';
      this.apply({ mental: 2, coachTrust: 2, popularitas: 1 });
      this.io.feed([{ user: '@fans_respek', text: `adem banget interview ${s.player.ign}, mental juara sejati!`, mood: 'pos' }]);
      await this.say('Wawancara Kalem', 'Penonton tepuk tangan respek. Coach mengangguk puas di backstage.', 'WAWANCARA');
    } else if (r.index === 1) {
      s.persona = 'villain';
      if (!s.rivalry) s.rivalry = {};
      s.rivalry[opp] = (s.rivalry[opp] || 0) + 1;
      this.apply({ popularitas: 5, mental: 1 });
      this.io.shoutCaster?.(`WHOAAA PSYWAR PANAS DARI ${s.player.ign.toUpperCase()}!!`, 'gold');
      this.io.feed([
        { user: '@dramasena_mlbb', text: `PECAH!! ${s.player.ign} bilang ${opp} cuma pemanasan! Rivalitas resmi memanas 🔥`, mood: 'pos' },
        { user: '@haters_abadi', text: `tengil amat ${s.player.ign}, awas pertemuan kedua dibantai balik!`, mood: 'neg' },
      ]);
      await this.say('Villain Skena!', 'Penonton XO Hall langsung teriak "WOOOO!!" Klip trash talk lu langsung jadi headline di MoleGram.', 'WAWANCARA');
    } else {
      s.persona = 'humble';
      this.apply({ popularitas: 3, mental: 2 });
      const rr = addRelation(s, 'ibu', 8);
      if (rr.unlockedCg) this.io.showCg?.(rr.unlockedCg);
      this.io.feed([{ user: '@anak_warkop99', text: `terharu liat ${s.player.ign} masih inget ibu & warkop pas udah di panggung besar 😭🔥`, mood: 'pos' }]);
      await this.say('Dukungan Hangat', 'Nadia tersenyum manis, dan HP lu langsung bergetar: chat dari Ibu penuh stiker hati!', 'WAWANCARA');
    }
  }

  record(se, a, b, [x, y]) {
    const A = se.table[a], B = se.table[b];
    if (!A || !B) return;
    A.gw += x; A.gl += y; B.gw += y; B.gl += x;
    if (x > y) { A.w++; B.l++; } else { B.w++; A.l++; }
  }
  standings(se) {
    return Object.entries(se.table).sort((p, q) => (q[1].w - p[1].w) || ((q[1].gw - q[1].gl) - (p[1].gw - p[1].gl))).map(([n]) => n);
  }

  async endRegular() {
    const s = this.s, se = s.season;
    const st = this.standings(se);
    const seed = st.indexOf(s.team.name) + 1;
    const cut = se.kind === 'mpl' ? 6 : 8;
    const top = st.slice(0, 8).map((n, i) => `${i + 1}. ${n} (${se.table[n].w}-${se.table[n].l})`).join('\n');
    this.io.showStandings(se, st);
    if (seed > cut) {
      se.phase = 'done'; se.result = `Peringkat ${seed} regular season`;
      await this.say('Regular Season Selesai', `Klasemen akhir:\n${top}\n\n${s.team.name} finis **#${seed}**. Gagal lolos playoff. Musim berakhir lebih cepat.`, 'KLASEMEN');
      return this.seasonEnd();
    }
    se.phase = 'playoff'; se.pIndex = 0; se.seed = seed; se.st = st.slice(0, cut);
    if (se.kind === 'mdl') se.rounds = [{ stage: 'Perempat Final Playoff', bo: 3 }, { stage: 'Semifinal Playoff', bo: 3 }, { stage: 'Grand Final MDL', bo: 5 }];
    else se.rounds = (seed <= 2 ? [] : [{ stage: 'Perempat Final Playoff', bo: 3 }]).concat([{ stage: 'Semifinal Playoff', bo: 5 }, { stage: 'Grand Final MPL ID', bo: 7 }]);
    await this.say('Lolos Playoff!', `Klasemen akhir:\n${top}\n\n${s.team.name} finis **#${seed}**${se.kind === 'mpl' && seed <= 2 ? ', langsung ke semifinal!' : ''}.`, 'KLASEMEN');
  }

  pickPlayoffOpp(se) {
    if (se.phase === 'stage') return se.oppQueue[se.pIndex];
    const rng = this.rng, s = this.s;
    const round = se.rounds[se.pIndex];
    const pool = se.st.filter(t => t !== s.team.name && !(se.beaten || []).includes(t));
    if (round.stage.startsWith('Perempat')) {
      const n = se.st.length; const target = se.st[n - se.seed] || pool[pool.length - 1];
      return target !== s.team.name ? target : pool[pool.length - 1];
    }
    const strong = pool.slice(0, Math.min(3, pool.length));
    return rng.pick(strong);
  }

  async roundMatch() {
    const s = this.s, se = s.season, rng = this.rng;
    const round = se.rounds[se.pIndex];
    const opp = this.pickPlayoffOpp(se);
    const lu = se.kind === 'timnas' ? this.timnasLineup() : this.lineup(se.kind === 'intl' ? s.team.strength : undefined);
    await this.announceLineup(lu, `Line-up ${round.stage}`);
    const intl = se.kind === 'intl' || se.kind === 'timnas';
    const venue = { key: intl ? 'intl' : 'stage', opts: { left: se.kind === 'timnas' ? 'Timnas Indonesia' : s.team.name, right: opp, title: se.name, leftColor: se.kind === 'timnas' ? '#ff3b3b' : this.sceneOpts().accent, rightColor: this.teamColors(opp), big: round.bo >= 5, small: se.kind === 'mdl' } };
    const ourName = se.kind === 'timnas' ? 'Timnas Indonesia' : s.team.name;
    const ourStrength = se.kind === 'timnas' ? 84 : s.team.strength;
    const oppStr = s.world.strength[opp] ?? (se.kind === 'timnas' ? 80 + rng.int(-3, 4) : 75);
    const rivalLvl = s.rivalry?.[opp] || 0;
    if (!this.io.settings.quickMatch && rivalLvl >= 1 && lu.starter) {
      const oppMt = mplTeamByName(opp);
      const rivalFace = oppMt?.roster?.[s.player.role]?.[0] || `kapten ${opp}`;
      this.io.shoutCaster?.(`DUEL RIVALITAS LV.${rivalLvl}! ${ourName.toUpperCase()} VS ${opp.toUpperCase()}!!`, 'gold');
      await this.say('Lorong Panggung Memanas', `Sebelum masuk booth, lu berpapasan dengan **${rivalFace}** (${opp}) di lorong arena.\nRivalitas Lv.${rivalLvl} bikin suasana dingin dan tegang. Kedua tim saling tatap sebelum naik panggung **${round.stage}**!`, 'RIVALITAS', 'Masuk Booth');
    }
    const res = await runSeries(this.io, s, rng, { opp, oppStrength: oppStr, bestOf: round.bo, stage: round.stage, tourney: se.name, ourName, ourStrength, starter: lu.starter, rivalName: lu.rivalName, venue, ...this.matchColors(opp) });
    this.postMatch(res, opp, se.kind, true);
    if (!this.io.settings.quickMatch && res.played && (round.bo >= 3 || rivalLvl >= 1)) {
      await this.postMatchInterview(res, opp, se.kind);
    }
    if (round.group) {
      se.groupW = (se.groupW || 0) + (res.won ? 1 : 0);
      se.groupL = (se.groupL || 0) + (res.won ? 0 : 1);
      se.pIndex++;
      const lastGroup = !se.rounds[se.pIndex]?.group;
      if (lastGroup) {
        if (se.groupW >= 2) await this.say('Lolos Fase Grup!', `Rekor grup ${se.groupW}-${se.groupL}. ${ourName} lanjut ke babak gugur!`, 'FASE GRUP');
        else { se.phase = 'done'; se.result = `Gugur fase grup (${se.groupW}-${se.groupL})`; await this.say('Gugur di Fase Grup', `Rekor ${se.groupW}-${se.groupL}. Perjalanan berhenti di sini.`, 'FASE GRUP'); return this.seasonEnd(); }
      }
      return;
    }
    if (!res.won) {
      se.phase = 'done';
      const isFinal = se.pIndex === se.rounds.length - 1;
      se.result = isFinal ? 'Runner-up' : `Gugur di ${round.stage}`;
      se.finalist = isFinal;
      await this.say(isFinal ? '🥈 Runner-up' : 'Gugur', isFinal ? `Kalah di ${round.stage}. Air mata di panggung, tapi lu sampai di final **${se.name}**.` : `${ourName} tersingkir di ${round.stage}.`, se.name);
      return this.seasonEnd();
    }
    (se.beaten = se.beaten || []).push(opp);
    se.pIndex++;
    if (se.pIndex >= se.rounds.length) {
      se.phase = 'done'; se.result = 'JUARA'; se.finalist = true;
      s.trophies.push(`Juara ${se.name}`);
      log(s, `JUARA ${se.name}`);
      this.io.world.confetti();
      this.io.world.shake(0.8);
      this.io.audio.play('champion');
      this.apply({ popularitas: intl ? 15 : 8, mental: 8 });
      this.io.feed(netizen(s, rng, 'pos', 4));
      await this.say(`🏆 JUARA ${se.name.toUpperCase()}!`, intl ? `Bendera Merah Putih berkibar. **${ourName}** juara **${se.name}**! Lu angkat trofi di depan dunia.` : `Confetti turun di ${MPL_VENUE.split(',')[0]}. **${ourName}** JUARA! Nama lu masuk sejarah.`, 'JUARA', 'Angkat trofi 🏆');
      return this.seasonEnd();
    }
  }

  postMatch(res, opp, kind, big = false) {
    const s = this.s, rng = this.rng;
    const se = s.season;
    if (res.played) {
      s.counters.games += res.ratings.length;
      s.counters.wins += res.score[0];
      s.counters.mvp += res.mvps;
      const d = {
        form: (res.won ? 2 : -2) + Math.round((res.avg - 6.5) * 0.8),
        mental: res.won ? 2 : -2,
        popularitas: (res.won ? 1 : -1) + res.mvps * 2 + (big && res.won ? 2 : 0) + (kind === 'publik' ? 0 : 0),
        energi: -8,
        coachTrust: Math.round((res.avg - 6.5) * 2.5 + (res.won ? 1 : -1)),
        makro: res.ratings.length >= 3 ? 1 : 0,
      };
      if (s.flags.taunt) { d.popularitas += res.won ? 3 : -3; d.mental += res.won ? 1 : -3; s.flags.taunt = 0; }
      if (res.tasTasWin) { d.popularitas += res.tasTasWin * 4; d.mental += res.tasTasWin * 2; }
      if (res.tasTasKarma) { d.mental -= res.tasTasKarma * 5; d.popularitas -= res.tasTasKarma * 2; }
      this.apply(d);
      if (se && kind !== 'publik' && kind !== 'trial') { se.ratings.push(...res.ratings); se.mvps += res.mvps; se.starts++; }
      const mood = res.won ? (res.avg >= 7 ? 'pos' : 'mix') : (res.avg < 6 ? 'neg' : 'mix');
      this.io.feed(netizen(s, rng, mood, res.won && res.avg >= 8 ? 3 : 2));
    } else {
      if (se) se.benched++;
      this.apply({ mental: res.won ? 0 : -1, form: -1 });
      if (rng() < 0.4) this.io.feed([{ user: '@' + rng.pick(['ultras_mpl', 'coach_sofa', 'netizen_maha_benar']), text: `kapan ${s.player.ign} dimainin? 🤔`, mood: 'neu' }]);
    }
    this.io.refresh();
  }

  // ---------------- akhir musim & transfer ----------------
  perfScore(se) {
    const s = this.s;
    const avg = se.ratings.length ? se.ratings.reduce((a, b) => a + b, 0) / se.ratings.length : 5.5;
    const res = se.result === 'JUARA' ? 6 : se.finalist ? 3 : se.result?.startsWith('Gugur di') ? 1 : 0;
    return playerEff(s) + (avg - 6.5) * 5 + se.mvps * 1.2 + res + s.stats.popularitas * 0.05 - (se.starts === 0 ? 6 : 0);
  }

  async seasonEnd() {
    const s = this.s, se = s.season, rng = this.rng;
    s.flags.offseason = 1;
    const avg = se.ratings.length ? (se.ratings.reduce((a, b) => a + b, 0) / se.ratings.length).toFixed(1) : '-';
    const perf = this.perfScore(se);
    await this.say(`Rekap ${se.name}`, `Hasil tim: **${se.result}**\nMain sebagai starter: ${se.starts} seri • Cadangan: ${se.benched} seri\nRata-rata rating: **${avg}** • MVP: ${se.mvps}`, 'REKAP MUSIM');

    if (se.kind === 'intl' || se.kind === 'timnas') {
      if (se.kind === 'intl' && se.mSeries && se.result === 'JUARA') {
        const r = await this.ask({ tag: 'LEGENDA', title: '🌏 JUARA DUNIA', text: `Lu udah sampai puncak: **juara ${se.name}**. Dari warkop ke podium dunia.\nMau gantung HP sekarang sebagai legenda, atau lanjut kejar dinasti?`, choices: [{ label: 'Pensiun sebagai legenda 👑' }, { label: 'Lanjut karir, kejar back-to-back' }] });
        if (r.index === 0) return this.finish('Legenda Dunia', `Juara dunia di usia ${s.player.umur}. Jersey lu dipensiunkan, warkop tempat lu mulai jadi tempat ziarah fans.`);
      }
      return;
    }

    if (se.kind === 'mpl') {
      s.counters.mplSeasons++;
      if (se.finalist) s.pendingIntl = { mSeries: se.half % 2 === 1, half: se.half };
      if (s.team.starter !== undefined && rating(s) >= 76 && s.stats.popularitas >= 50 && se.starts >= 4 && !s.flags['timnas' + gameYear(s)]) s.pendingTimnas = { year: gameYear(s) };
    } else s.counters.mdlSeasons++;

    s.team.contractSeasons--;
    if (se.kind === 'mdl') return this.mdlTransfers(perf);
    return this.mplTransfers(perf);
  }

  async mdlTransfers(perf) {
    const s = this.s, rng = this.rng, t = s.team;
    const offers = [];
    if (t.parent && perf >= 68) offers.push({ team: mplTeamByName(t.parent).name, div: 'MPL', salary: rng.int(12, 20) * 1000000, tag: 'Call-up tim utama' });
    if (perf >= 72) {
      for (const mt of rng.sample(MPL_TEAMS.filter(x => x.id !== t.parent), perf >= 78 ? 2 : 1)) offers.push({ team: mt.name, div: 'MPL', salary: rng.int(14, 25) * 1000000, tag: 'Buyout' });
    }
    if (offers.length) {
      const choices = offers.map(o => ({ label: `${o.tag}: ${o.team} (${rupiah(o.salary)}/bln)` }));
      choices.push({ label: `Bertahan di ${t.name} satu musim lagi` });
      const r = await this.ask({ tag: 'BURSA TRANSFER', title: '📨 Tawaran MPL Datang!', text: `Performa lu di MDL bikin tim MPL ngelirik.\nPerformance score: **${Math.round(perf)}**. Pilih langkah lu.`, choices });
      if (r.index < offers.length) { const o = offers[r.index]; return this.joinTeam(o.team, 'MPL', o.salary, 2); }
      t.contractSeasons = Math.max(t.contractSeasons, 1);
      this.apply({ coachTrust: 8 });
      return this.say('Loyal', 'Lu bertahan. Manajemen terharu dan janji jadiin lu kapten.');
    }
    if (t.coachTrust < 30 || (perf < 55 && t.contractSeasons <= 0)) return this.release('MDL');
    if (t.contractSeasons <= 0) { t.contractSeasons = 1; t.salary += 500000; }
    return this.say('Belum Ada Tawaran MPL', `Belum ada tim MPL yang ngelirik (performance score ${Math.round(perf)}; butuh ~68 untuk call-up akademi, ~72 untuk buyout). ${t.name} memperpanjang kontrak lu. Musim depan harus lebih gila.`, 'BURSA TRANSFER');
  }

  async mplTransfers(perf) {
    const s = this.s, rng = this.rng, t = s.team;
    if (t.coachTrust < 28 && t.benchWeeks >= 3 || perf < 60) return this.release('MPL');
    const offers = [];
    if (perf >= 84 && s.stats.popularitas >= 55) for (const mt of rng.sample(MPL_TEAMS.filter(x => x.id !== t.mplId), 1)) offers.push({ team: mt.name, salary: Math.round(t.salary * 1.6 / 1e6) * 1e6 });
    if (offers.length) {
      const r = await this.ask({ tag: 'BURSA TRANSFER', title: '💰 Tawaran Buyout', text: `**${offers[0].team}** ngajuin buyout dengan gaji **${rupiah(offers[0].salary)}/bln**. Manajemen ${t.name} siap negosiasi.`, choices: [{ label: `Pindah ke ${offers[0].team}` }, { label: `Bertahan di ${t.name} (minta naik gaji)` }] });
      if (r.index === 0) return this.joinTeam(offers[0].team, 'MPL', offers[0].salary, 2);
      t.salary = Math.round(t.salary * 1.25 / 1e6) * 1e6; t.contractSeasons = Math.max(t.contractSeasons, 2);
      return this.say('Bertahan', `Gaji baru: ${rupiah(t.salary)}/bln. Fans ${mplTeamByName(t.mplId).short} bikin banner terima kasih.`);
    }
    if (t.contractSeasons <= 0) { t.contractSeasons = 2; t.salary = Math.round(t.salary * (perf >= 75 ? 1.3 : 1.05) / 1e6) * 1e6; return this.say('Perpanjang Kontrak', `Manajemen perpanjang kontrak 2 season. Gaji: ${rupiah(t.salary)}/bln.`, 'KONTRAK'); }
  }

  async release(div) {
    const s = this.s, rng = this.rng, t = s.team;
    const prev = t.name;
    this.apply({ mental: -8, popularitas: -3 });
    this.io.feed([{ user: '@akun_transfer_id', text: `OFFICIAL: ${prev} resmi farewell ${s.player.ign}. Terima kasih atas kontribusinya 🙏`, mood: 'neu' }, ...netizen(s, rng, 'mix', 2)]);
    const choices = [];
    const offers = [];
    if (div === 'MPL') {
      const ac = academyOf(t.mplId);
      if (ac) offers.push({ team: ac.name, div: 'MDL', salary: rng.int(5, 8) * 1e6, tag: 'Turun ke akademi' });
      if (rating(s) >= 70) offers.push({ team: rng.pick(MPL_TEAMS.filter(x => x.id !== t.mplId)).name, div: 'MPL', salary: rng.int(10, 16) * 1e6, tag: 'Tawaran MPL lain' });
      offers.push({ team: rng.pick(MDL_TEAMS.filter(x => !x.parent)).name, div: 'MDL', salary: rng.int(4, 7) * 1e6, tag: 'Tim MDL independen' });
    } else if (rating(s) >= 52) offers.push({ team: rng.pick(MDL_TEAMS.filter(x => x.name !== prev)).name, div: 'MDL', salary: rng.int(3, 5) * 1e6, tag: 'Tim MDL lain' });
    offers.forEach(o => choices.push({ label: `${o.tag}: ${o.team} (${rupiah(o.salary)}/bln)` }));
    choices.push({ label: 'Jadi free agent, balik grinding sendiri' });
    if (s.player.umur >= 22) choices.push({ label: 'Gantung HP. Pensiun.' });
    const r = await this.ask({ tag: 'FAREWELL', title: `💔 Di-farewell ${prev}`, text: `Manajemen manggil lu. "Kami putuskan tidak melanjutkan kontrak." Postingan farewell rilis jam 7 malam.\nNggak ada plot armor. Apa langkah lu?`, choices });
    if (r.index < offers.length) { const o = offers[r.index]; return this.joinTeam(o.team, o.div, o.salary, 1); }
    if (choices[r.index].label.startsWith('Gantung')) return this.finish('Pensiun Dini', `Karir pro lu berakhir setelah farewell dari ${prev}. Tapi cerita dari warkop sampai ${div} itu nyata.`);
    s.team = null; s.season = null; s.tier = 'free'; s.cooldown.trial = 3; s.counters.weeksInTier = 0;
    this.io.world.setScene('warkop');
    return this.say('Free Agent', 'Lu balik ke kosan. Rank lagi, konten lagi, nunggu DM trial lagi. Banyak legenda yang pernah ada di titik ini.');
  }

  // ---------------- internasional ----------------
  async startIntl() {
    const s = this.s, rng = this.rng;
    const pi = s.pendingIntl; s.pendingIntl = null;
    const year = 2027 + Math.floor(pi.half / 2);
    const name = pi.mSeries ? `M${9 + Math.floor(pi.half / 2)} World Championship` : `MSC Esports World Cup ${year}`;
    const opps = rng.sample(INTL_TEAMS, 6);
    s.counters.intl++;
    s.phaseMax = 4;
    s.season = { kind: 'intl', name, mSeries: pi.mSeries, teams: [], fixtures: [], table: {}, week: 0, phase: 'stage', pIndex: 0, ratings: [], mvps: 0, starts: 0, benched: 0, half: pi.half, result: null,
      rounds: [{ stage: 'Fase Grup: Match 1', bo: 1, group: true }, { stage: 'Fase Grup: Match 2', bo: 1, group: true }, { stage: 'Fase Grup: Match 3', bo: 1, group: true }, { stage: 'Perempat Final', bo: 3 }, { stage: 'Semifinal', bo: 5 }, { stage: 'Grand Final', bo: 7 }],
      oppQueue: opps.map(o => o.name) };
    this.io.world.setScene('intl', { left: s.team.name, right: opps[0].name, title: name, leftColor: this.sceneOpts().accent, rightColor: '#ff5a5a' });
    this.io.audio.play('good');
    await this.say(`✈️ ${name}`, `**${s.team.name}** resmi mewakili Indonesia di **${name}**!\nLawan berat menanti: ${opps.slice(0, 4).map(o => `*${o.name}*`).join(', ')}, dan lainnya.\nSatu negara nonton. Tekanannya beda level.`, 'INTERNASIONAL', 'Berangkat ✈️');
  }

  timnasLineup() {
    const s = this.s, rng = this.rng;
    const p = sigmoid((playerEff(s) - 78) / 4);
    const starter = rng() < p;
    s.team.starter = starter;
    return { starter, p, rivalName: 'pemain timnas lain' };
  }

  async startTimnas() {
    const s = this.s, rng = this.rng;
    const pt = s.pendingTimnas; s.pendingTimnas = null;
    s.flags['timnas' + pt.year] = 1;
    const name = pt.year % 2 === 1 ? `SEA Games ${pt.year} (MLBB)` : `IESF World Esports Championship ${pt.year}`;
    const r = await this.ask({ tag: 'TIMNAS', title: '🇮🇩 Panggilan Timnas', text: `Surat resmi datang: lu dipanggil seleksi **Timnas Indonesia** untuk **${name}**. Jersey Merah Putih. Mimpi masa kecil.`, choices: [{ label: 'Terima dengan bangga 🇮🇩' }, { label: 'Tolak, fokus klub' }] });
    if (r.index === 1) { this.apply({ coachTrust: 3, popularitas: -3 }); return this.say('Menolak Timnas', 'Keputusan berat. Sebagian netizen kecewa.'); }
    const opps = rng.sample(NATIONAL_TEAMS, 5);
    for (const o of opps) s.world.strength[o] = s.world.strength[o] || rng.int(76, 84);
    s.world.strength['Timnas Filipina'] = Math.max(s.world.strength['Timnas Filipina'] || 0, 83);
    s.season = { kind: 'timnas', name, teams: [], fixtures: [], table: {}, week: 0, phase: 'stage', pIndex: 0, ratings: [], mvps: 0, starts: 0, benched: 0, half: halfIndex(s), result: null,
      rounds: [{ stage: 'Fase Grup: Match 1', bo: 1, group: true }, { stage: 'Fase Grup: Match 2', bo: 1, group: true }, { stage: 'Fase Grup: Match 3', bo: 1, group: true }, { stage: 'Semifinal', bo: 3 }, { stage: 'Final Medali Emas', bo: 5 }], oppQueue: opps };
    this.apply({ popularitas: 6, mental: 4 });
    await this.say('🇮🇩 Timnas Indonesia', `Lu gabung pemusatan latihan timnas bareng pemain-pemain terbaik MPL ID. Target: **medali emas**.`, 'TIMNAS');
  }

  // ---------------- akhir minggu ----------------
  async endWeek() {
    const s = this.s, rng = this.rng;
    this.apply({ energi: 12 });
    for (const k of Object.keys(s.cooldown)) if (k !== 'konten') s.cooldown[k] = Math.max(0, s.cooldown[k] - 1);
    if (s.week % 3 === 0) s.cooldown.konten = 0;
    if (this.isPublic()) {
      this.apply({ uang: -50000 });
      recordTransaction(s, 'Uang makan & kos mingguan', -50000);
      if (s.uang < 0) { this.apply({ mental: -3 }); this.io.toast('Saldo minus! Utang ke warung makin panjang.'); }
    } else if (s.week % 4 === 0) {
      this.apply({ uang: s.team.salary });
      recordTransaction(s, `Gaji bulanan ${s.team.name}`, s.team.salary);
      this.io.toast(`💰 Gaji masuk ${rupiah(s.team.salary)}`);
    }
    // Undangan Podcast Skena "PodSkena" via MoleChat saat nama mulai naik!
    if (s.stats.popularitas >= 35 && !s.flags.podcastInvited) {
      s.flags.podcastInvited = 1;
      pushPhoneChat(s, {
        id: 'podcast_invite',
        from: 'Bang Dimas (PodSkena)',
        portraitId: 'dimas',
        role: 'Host Podcast',
        text: `Yo ${s.player.ign}! Nama lu lagi rame banget di skena. Gas jadi bintang tamu PodSkena episode minggu ini? Kita bahas drama transfer & psywar lu!`,
        replies: [
          { label: 'Gas Bang! Gua bongkar tipis-tipis rahasia dapur skena!', delta: { popularitas: 6, mental: 2 }, rel: { dimas: 22 }, flag: 'podcastDone', replyText: 'Bang Dimas: "PECAH! Klip podcast kita langsung trending 1 Gaming YouTube Indo!"' },
          { label: 'Boleh Bang, tapi gua jawab elegan & profesional aja ya.', delta: { popularitas: 4, coachTrust: 3 }, rel: { dimas: 16 }, flag: 'podcastDone', replyText: 'Bang Dimas: "Mantap bro! Jawaban lu bikin banyak fans baru respect!"' },
        ],
      });
    }
    if (s.week % 52 === 0) {
      s.player.umur++;
      this.io.toast(`🎂 Selamat ulang tahun ke-${s.player.umur}!`);
      if (s.player.umur >= 30) return this.finish('Pensiun Terhormat', `Di usia ${s.player.umur}, lu memutuskan gantung HP. ${s.trophies.length ? `Lemari lu berisi ${s.trophies.length} trofi.` : ''} Sekarang saatnya generasi baru.`);
      if (s.player.umur >= 26) this.apply({ mekanik: -2 });
    }
    if (s.stats.mental <= 8) {
      const r = await this.ask({ tag: 'BURNOUT', title: '🥀 Burnout', text: 'Lu bangun dan nggak pengen pegang HP sama sekali. Dada sesak tiap buka MLBB. Mental lu di titik terendah.', choices: [{ label: 'Ambil jeda, cerita ke keluarga/psikolog' }, { label: 'Paksa terus, nggak boleh berhenti' }, ...(s.player.umur >= 19 ? [{ label: 'Berhenti dari dunia esports' }] : [])] });
      if (r.index === 0) { this.apply({ mental: 30, energi: 40, form: -3, coachTrust: -4 }); await this.say('Pulih Pelan-pelan', 'Lu belajar kalau istirahat itu bagian dari latihan. Kesehatan mental bukan kelemahan.'); }
      else if (r.index === 1) { this.apply({ mental: 6, mekanik: -3, makro: -2 }); await this.say('Maksa', 'Lu tetep jalan. Tapi ada yang retak di dalam.'); }
      else return this.finish('Mundur dari Esports', 'Lu memilih kesehatan di atas mimpi. Dan itu juga keberanian.');
    }
    if (this.isPublic() && s.counters.weeksInTier >= 45 && rating(s) < 50 && !s.flags.askedQuit) {
      s.flags.askedQuit = 1;
      const r = await this.ask({ tag: 'PERSIMPANGAN', title: 'Persimpangan Jalan', text: 'Hampir setahun nggak ada tim yang ngelirik. Temen-temen udah kuliah/kerja. Ibu nawarin lu kerja di toko om.', choices: [{ label: 'Terus kejar mimpi' }, { label: 'Ambil kerjaan, MLBB jadi hobi' }] });
      if (r.index === 1) return this.finish('Kembali ke Warkop', 'Lu tetap jadi legenda di warkop. Bocil-bocil masih minta diajarin rotasi. Mimpi nggak mati, cuma ganti bentuk.');
    }
    this.io.refresh();
  }

  finish(title, text) {
    const s = this.s;
    s.ended = true;
    s.ending = { title, text };
    log(s, `TAMAT: ${title}`);
  }
}

function gameYear(s) { return 2027 + Math.floor(halfIndex(s) / 2); }
