import { mplTeamByName, ROLES } from '../data/db.js';
import { activeAyangName } from '../data/lifesim.js';
import { clamp, effectiveStats, log, rating } from './state.js';
import { betweenGameChoices, mateReaction, postSeriesHandshake, resolveBetweenGame, rivalBoost, teamHuddle, teammatesOf } from './teamplay.js';

const sigmoid = x => 1 / (1 + Math.exp(-x));

// Opsi momen per role. off = offset difficulty (negatif = aman), win/lose = swing momentum.
const EARLY = {
  EXP: [
    { label: 'Main aman: tahan wave, farm, jangan mati', stat: 'mental', off: -18, win: 0.5, lose: -0.4, w: 'Lane lu stabil, EXP lead tipis tapi aman.', l: 'Lu kebanyakan mundur, lawan dapet plat turret pertama.' },
    { label: 'All-in level 4 pake ult', stat: 'mekanik', off: 6, win: 2.0, lose: -1.6, w: 'SOLO KILL! Lawan lane lu langsung recall sambil ngetik "jg mana".', l: 'All-in kelewat cepet, lu yang ke-solo kill. Netizen udah siap ngetik.' },
    { label: 'Rotasi bantu jungler ambil turtle pertama', stat: 'makro', off: -6, win: 1.2, lose: -1.0, w: 'Timing rotasi pas, turtle pertama aman!', l: 'Rotasi telat, turtle ilang DAN turret lane lu kena gigit.' },
  ],
  JG: [
    { label: 'Invade buff lawan dari menit pertama', stat: 'mekanik', off: 6, win: 2.0, lose: -1.6, w: 'Buff dicuri, jungler lawan ketinggalan level. Mental mereka goyang.', l: 'Invade kebaca, lu ketangkep 3 orang. First blood buat lawan.' },
    { label: 'Ganking gold lane di level 2', stat: 'makro', off: -6, win: 1.2, lose: -1.0, w: 'Gank level 2 masuk! Gold laner lu happy.', l: 'Gank gagal, flicker lawan nyelamatin dia. Lu ketinggalan farm.' },
    { label: 'Full farm, kejar power spike dulu', stat: 'mental', off: -18, win: 0.6, lose: -0.5, w: 'Farming efisien, item core jadi duluan.', l: 'Lu farm, tapi lawan ngambil turtle gratis.' },
  ],
  MID: [
    { label: 'Clear wave cepet terus rotasi ke side', stat: 'makro', off: -6, win: 1.2, lose: -1.0, w: 'Rotasi mid lu bikin side lane menang terus.', l: 'Lu rotasi, wave mid nembus turret. Kerugian kecil tapi kerasa.' },
    { label: 'Poke & cari pick-off di river', stat: 'mekanik', off: 6, win: 2.0, lose: -1.6, w: 'Skill shot dari ujung layar, langsung PICK OFF! Highlight reel nih.', l: 'Skill meleset semua, lu ke-dive dan mati konyol.' },
    { label: 'Diem di mid, aman sambil jaga vision', stat: 'mental', off: -18, win: 0.5, lose: -0.4, w: 'Mid aman, info map lengkap buat tim.', l: 'Terlalu pasif, lawan bebas roaming ke mana-mana.' },
  ],
  GOLD: [
    { label: 'Farm sabar sampe item kedua', stat: 'mental', off: -18, win: 0.6, lose: -0.4, w: 'Sabar berbuah: item kedua jadi, damage mulai kerasa.', l: 'Lu farm, tapi kena dive dua kali. Gold lane berantakan.' },
    { label: 'Trade agresif di lane, tekan lawan', stat: 'mekanik', off: 6, win: 2.0, lose: -1.6, w: 'Gold laner lawan babak belur! Turret pertama jatuh.', l: 'Trade kalah telak, lu jadi feeder di early.' },
    { label: 'Ambil turtle bareng roamer & jungler', stat: 'makro', off: -6, win: 1.2, lose: -1.0, w: 'Turtle buat tim, gold rata ke semua.', l: 'Turtle kecolongan, lane lu juga kosong.' },
  ],
  ROAM: [
    { label: 'Roaming pasang vision & gank mid', stat: 'makro', off: -6, win: 1.2, lose: -1.0, w: 'Vision lu bikin jungler lawan kayak main buta.', l: 'Roam kebaca, lawan dive gold lane pas lu nggak ada.' },
    { label: 'Inisiasi duluan, buka war', stat: 'mekanik', off: 6, win: 2.0, lose: -1.6, w: 'Inisiasi PERFECT! Kena 3 orang, tim lu cleanup.', l: 'Lu masuk sendirian. Tim lu cuma nonton.' },
    { label: 'Nempel gold laner, jaga aman', stat: 'mental', off: -18, win: 0.5, lose: -0.4, w: 'Gold laner lu farm tenang, kayak di rumah sendiri.', l: 'Terlalu nempel, side lain dibantai.' },
  ],
};

const MID = [
  { label: 'Kontes turtle kedua all-in', stat: 'makro', off: -4, win: 1.3, lose: -1.1, w: 'Turtle kedua aman, gold lead melebar!', l: 'Kontes turtle berantakan, wipe-out kecil buat tim lu.' },
  { label: 'Split push sementara tim nahan', stat: 'makro', off: 4, win: 1.8, lose: -1.4, w: 'Split push masuk, dua turret jatuh tanpa perlawanan.', l: 'Lu ketangkep pas split. Tim 4v5 dan ancur.' },
  { label: 'Cari pick-off di jungle lawan', stat: 'mekanik', off: 6, win: 2.0, lose: -1.5, w: 'PICK OFF! Lawan kehilangan carry sebelum war.', l: 'Masuk jungle lawan tanpa vision = bunuh diri. Cek.' },
  { label: 'Main sabar, tunggu lawan blunder', stat: 'mental', off: -16, win: 0.6, lose: -0.5, w: 'Lawan terpancing, blunder duluan. Sabar itu skill.', l: 'Terlalu sabar, lawan scaling dengan santai.' },
];

const LATE_AHEAD = [
  { label: 'Lord dance: ambil Lord sekarang!', stat: 'makro', off: -4, win: 2.6, lose: -2.4, w: 'LORD AMAN! Push tiga lane, base lawan bergetar.', l: 'LORD DICURI!!! Retri lawan lebih cepet. Penonton histeris.' },
  { label: 'Langsung push ke base, nggak usah Lord', stat: 'mekanik', off: 4, win: 3.0, lose: -2.6, w: 'Push nekat masuk, inhibitor jatuh, lawan nggak sempet respawn!', l: 'Push ditahan, lawan comeback dari war di depan base.' },
  { label: 'Pancing teamfight di depan pit, cari pick', stat: 'mental', off: -10, win: 2.2, lose: -1.8, w: 'Lawan kepancing, wipe-out! Lord dan base sekaligus.', l: 'Pancingan gagal, war seri, game makin panjang dan tegang.' },
];
const LATE_BEHIND = [
  { label: 'STEAL LORD (retri/burst dari luar pit)', stat: 'mekanik', off: 10, win: 3.4, lose: -2.0, w: 'LORD STEAL!!! XO Hall meledak! Ini bakal masuk TikTok seminggu.', l: 'Steal meleset satu detik. Lawan dapet Lord dan langsung push.' },
  { label: 'Def base, tunggu lawan overextend', stat: 'mental', off: -6, win: 2.4, lose: -2.2, w: 'Def heroik! Lawan maksa masuk dan wipe-out. Comeback dimulai.', l: 'Base nggak kuat nahan tiga lane super minion. GG.' },
  { label: 'Backdoor/split push ke base lawan', stat: 'makro', off: 6, win: 3.0, lose: -2.0, w: 'BACKDOOR!!! Lawan sibuk di Lord, lu udah di depan inhibitor mereka.', l: 'Backdoor kebaca, lu dikejar dan dibantai.' },
];

const HYPE = ['SAVAGEEE!', 'MANIAC!!', 'Penonton berdiri semua!', 'Ini dia yang kita tunggu!', 'Caster sampe teriak!', 'Chat langsung banjir!'];

const CASTER_SCREAMS_GOOD = [
  'SAVAGEEE!! XO HALL BERGETAR!!',
  'MANIAC!! MEKANIK ALIEN INI MAH!!',
  'LORD DIAMANKAN!! ANTI RETRI INDOMARET!!',
  'INISIASIIII SEMPURNA!! WIPE OUT!!',
  'CLUTCH GILA!! MASUK FYP TIKTOK SEMINGGU!!',
];
const CASTER_SCREAMS_BAD = [
  'OHHH BLUNDER FATAL!! NETIZEN SIAP KETIK!!',
  'RETRI INDOMARET!! LORD DICOLONG LAWAN!!',
  'WIPE OUT!! BASE DALAM BAHAYA BESAR!!',
];

export function playerEff(s) {
  const ayangBonus = activeAyangName(s) ? 2.4 : 0;
  const sleepPenalty = (s.sleepDebt || 0) > 0 ? -Math.min(4.5, s.sleepDebt * 2.2) : 0;
  return rating(s) + s.form * 0.6 + ayangBonus + sleepPenalty + (s.energi < 30 ? -5 : 0) + (s.stats.mental < 30 ? -3 : 0);
}

function optChance(s, opt, oppStr, ourEff) {
  const eff = effectiveStats(s);
  const ayang = activeAyangName(s);
  const extra = ayang && (opt.stat === 'mekanik' || opt.stat === 'mental') ? 4 : 0;
  const stat = (eff[opt.stat] ?? s.stats[opt.stat]) + extra;
  const diff = oppStr - 8 + opt.off;
  let p = 0.5 + (stat - diff) / 80 + (ourEff - oppStr) / 120 + s.form / 70;
  if (opt.stat === 'makro' && s.passives?.includes('insting_roamer')) p += 0.05;
  if ((s.sleepDebt || 0) > 0) p -= 0.04;
  if (eff.mental < 35) p -= 0.05;
  return clamp(p, 0.08, 0.94);
}

function pctLabel(p) {
  if (p >= 0.75) return 'aman';
  if (p >= 0.55) return 'lumayan';
  if (p >= 0.38) return 'berisiko';
  return 'nekat';
}

function counterpart(opp, role) {
  const t = mplTeamByName(opp);
  return t ? t.roster[role][0] : null;
}

function teammate(s, role) {
  if (s.team?.mplId) {
    const t = mplTeamByName(s.team.mplId);
    return t.roster[role][0];
  }
  return `${ROLES[role].label} tim lu`;
}

function kda(role, r, won, rng) {
  const base = { EXP: [3, 2, 6], JG: [5, 2, 5], MID: [4, 2, 7], GOLD: [6, 2, 4], ROAM: [1, 3, 11] }[role];
  const f = r / 7;
  return `${Math.max(0, Math.round(base[0] * f + rng.int(-1, 2)))}/${Math.max(0, Math.round(base[1] * (2 - f) + rng.int(-1, 1) + (won ? 0 : 1)))}/${Math.max(0, Math.round(base[2] * f + rng.int(-2, 3)))}`;
}

/**
 * Jalankan satu seri (Bo1/Bo3/Bo5/Bo7).
 * io: { present, world, changes, audio, sleep, settings }
 */
export async function runSeries(io, s, rng, o) {
  const need = Math.ceil(o.bestOf / 2);
  let W = 0, L = 0, gameNo = 0;
  const ratings = [];
  let mvps = 0;
  let tasTasWin = 0;
  let tasTasKarma = 0;
  const role = s.player.role;
  const cp = counterpart(o.opp, role);
  const hasTeamNames = !!s.team?.mplId;
  const quickAll = io.settings.quickMatch;
  const ayang = activeAyangName(s);

  const toMap = () => { io.world.setScene('map', { ourColor: o.ourColor, oppColor: o.oppColor, ourName: o.ourName, oppName: o.opp, role }); };
  const toVenue = extra => { if (o.venue) io.world.setScene(o.venue.key, { ...o.venue.opts, score: [W, L], ...extra }); };
  if (o.venue) toVenue(); else toMap();
  io.world.mapMoment('draft');
  const buffs = [];
  if (ayang && o.starter) buffs.push(`Buff "Dilihat Ayang": **${ayang}** duduk di barisan penonton depan! (+4 Mekanik, +4 Mental)`);
  if (s.passives?.includes('retri_anti_indomaret') && o.starter) buffs.push('Pasif Aktif: **Retri Anti-Indomaret** (zona emas Lord lebih lebar!)');
  if ((s.sleepDebt || 0) > 0 && o.starter) buffs.push('Peringatan Begadang: mata ngantuk, akurasi sedikit turun. Jangan lupa tidur di Kosan!');
  const rv = rivalBoost(s, o.opp);
  if (rv > 0 && o.starter) buffs.push(`Rivalitas panas lawan **${o.opp}**: lu tambah fokus (+${Math.round(rv * 100)}% momentum).`);
  const intro = [
    `**${o.tourney}**: ${o.stage}`,
    `**${o.ourName}** vs **${o.opp}** | Best of ${o.bestOf}`,
    o.starter ? `Lu turun sebagai **${ROLES[role].label}**${cp ? `. Lawan langsung lu di lane: **${cp}**.` : '.'}` :
      `Lu **nggak masuk line-up** minggu ini. ${o.benchNote || 'Duduk di bangku cadangan, nonton dari belakang booth.'}`,
    ...buffs,
  ].join('\n');
  await io.present({ tag: 'MATCH', title: `${o.ourName} vs ${o.opp}`, text: intro, choices: [{ label: o.starter ? 'Masuk booth 🎧' : 'Nonton dari bench 🪑' }] });

  // Team interaction: only for pro team matches (not tarkam/trial), skipped in quick mode.
  const proTeam = !!(s.team && o.ourName === s.team.name && o.starter);
  const mates = proTeam ? teammatesOf(s) : [];
  const teamLive = proTeam && mates.length > 0 && !quickAll;
  let seriesBoost = rv;
  let nextBoost = 0;
  let nextNote = '';
  if (teamLive) seriesBoost += await teamHuddle(io, s, rng, mates, o);

  while (W < need && L < need) {
    gameNo++;
    const decider = W === need - 1 && L === need - 1;
    const full = o.starter && !quickAll && (gameNo === 1 || decider);
    let ourEff = o.ourStrength;
    if (o.starter) ourEff = o.ourStrength * 0.8 + playerEff(s) * 0.2;
    let m = (ourEff - o.oppStrength) / 8;
    let succ = 0, fail = 0, risky = 0;
    const lines = [];

    if (!o.starter) {
      toVenue();
      const p = sigmoid(m * 0.9 + (rng() - 0.5) * 0.8);
      const won = rng() < p;
      won ? W++ : L++;
      toVenue();
      const rival = o.rivalName || 'starter tim';
      await io.present({
        tag: `GAME ${gameNo}`, title: `Game ${gameNo}: ${won ? 'MENANG' : 'KALAH'} (${W}-${L})`,
        text: won ? `${rival} main solid di posisi lu. Tim menang. Lu tepuk tangan dari bench... sambil mikir kapan giliran lu.` :
          `Tim kalah. Kamera sempet nyorot lu di bench. Netizen: "masukin ${s.player.ign} lah coach".`,
        choices: [{ label: 'Lanjut' }],
      });
      continue;
    }

    // ---------- DRAFT ----------
    toMap();
    let heroBonus = 0;
    let hero;
    const meta = s.world.meta[role] || [];
    const sig = s.player.heroes.slice();
    let banned = null;
    if ((s.stats.popularitas >= 45 || o.oppStrength >= 75) && rng() < 0.55) {
      banned = sig.find(h => meta.includes(h)) || rng.pick(sig);
    }
    const pool = sig.filter(h => h !== banned);
    if (full) {
      io.world.mapMoment('draft');
      const metaNew = meta.find(h => !sig.includes(h) && !s.player.learned.includes(h)) || meta[0];
      const choices = pool.map(h => ({ label: `Pick ${h}${meta.includes(h) ? ' 🔥meta' : ''}`, hint: 'hero signature', v: { h, b: meta.includes(h) ? 0.85 : 0.45 } }));
      s.player.learned.filter(h => !pool.includes(h)).slice(0, 1).forEach(h => choices.push({ label: `Pick ${h}${meta.includes(h) ? ' 🔥meta' : ''}`, hint: 'hero yang lu latih', v: { h, b: meta.includes(h) ? 0.6 : 0.25 } }));
      choices.push({ label: `Blind pick meta: ${metaNew}`, hint: `cek Hero Pool (${pctLabel(clamp(s.stats.heroPool / 100 + 0.1, 0.1, 0.9))})`, v: { h: metaNew, risky: true } });
      const r = await io.present({
        tag: `GAME ${gameNo} • DRAFT`, title: 'Draft Pick',
        text: `${banned ? `Lawan nge-ban **${banned}** (respect, mereka udah riset hero lu).\n` : ''}Meta patch sekarang (${ROLES[role].short}): ${meta.map(h => `*${h}*`).join(', ')}.\nCoach nunggu keputusan lu.`,
        choices,
      });
      const v = choices[r.index]?.v || choices[0].v;
      hero = v.h;
      if (v.risky) {
        const ok = rng() < clamp(s.stats.heroPool / 100 + 0.1, 0.1, 0.9);
        heroBonus = ok ? 0.7 : -0.7;
        lines.push(ok ? `Blind pick ${hero} ternyata lu kuasain. Lawan kaget.` : `${hero} di tangan lu masih kaku. Ini bakal berat.`);
        if (ok && !s.player.learned.includes(hero)) s.player.learned.push(hero);
      } else heroBonus = v.b;
    } else {
      hero = pool.find(h => meta.includes(h)) || pool[0];
      heroBonus = meta.includes(hero) ? 0.8 : 0.4;
    }
    m += heroBonus;
    if (teamLive || rv > 0) {
      m += seriesBoost + nextBoost;
      if (nextNote) lines.push(nextNote);
      nextBoost = 0;
      nextNote = '';
    }

    // ---------- EARLY / MID / LATE ----------
    let didTasTasThisGame = false;
    const moments = full ? ['early', 'mid', 'late'] : ['late'];
    for (const mo of moments) {
      io.world.mapMoment(mo === 'late' ? 'lord' : mo, clamp(m / 2, -1, 1));
      let opts, title, ctx;
      if (mo === 'early') {
        opts = EARLY[role]; title = 'Early Game';
        ctx = `Menit 0-5. Lu pake **${hero}**.${cp ? ` ${cp} udah nunggu di lane seberang.` : ''}`;
      } else if (mo === 'mid') {
        opts = MID; title = 'Mid Game: Turtle & Rotasi';
        ctx = `Menit 7. Gold ${m >= 0 ? 'unggul' : 'ketinggalan'} ${Math.abs(Math.round(m * 1.8 + rng.int(0, 2)))}k. ${hasTeamNames ? `${teammate(s, role === 'ROAM' ? 'JG' : 'ROAM')} nanya di voice: "next apa?"` : 'Shotcaller tim nanya: "next apa?"'}`;
      } else {
        const ahead = m >= 0;
        opts = ahead ? LATE_AHEAD : LATE_BEHIND; title = 'LATE GAME: LORD';
        ctx = full ? `Menit 16. Lord spawn. Tim lu **${ahead ? 'unggul' : 'tertinggal'}**. Satu keputusan nentuin game.` :
          `Game ${gameNo} jalan cepet. Lu pake **${hero}**. Menit 15, Lord muncul dan tim lu **${ahead ? 'unggul' : 'tertinggal'}**.`;
      }
      const choices = opts.map(op => {
        const p = optChance(s, op, o.oppStrength, ourEff);
        return { label: op.label, hint: `${op.stat === 'heroPool' ? 'Hero Pool' : op.stat[0].toUpperCase() + op.stat.slice(1)} | ${pctLabel(p)}`, op, p };
      });
      // Fan Service: Tombol Opsional TAS-TAS (Recall-Recall + Stiker Tengil) saat unggul di Mid/Late!
      if (!quickAll && mo !== 'early' && m >= 0.35 && !didTasTasThisGame) {
        choices.push({
          label: 'TAS-TAS! Recall-Recall + Stiker Tengil di depan lawan',
          hint: 'Menang = +4 Pop Viral | Kalah = Karma Meme!',
          isTasTas: true,
          op: opts[0],
          p: optChance(s, opts[0], o.oppStrength, ourEff),
        });
      }
      const r = await io.present({ tag: `GAME ${gameNo} | ${W}-${L}`, title, text: (lines.length ? lines.join('\n') + '\n\n' : '') + ctx, choices });
      lines.length = 0;
      const c = choices[r.index] || choices[0];
      if (c.isTasTas) {
        didTasTasThisGame = true;
        io.world.shake(0.55);
        io.audio.play('savage');
        io.shoutCaster?.(`OHHH ${s.player.ign.toUpperCase()} SPAM TAS-TAS & STIKER TENGIL! CROWD PANAS!!`, 'gold');
        io.world.mapSpell?.(0, 'duel', 0xf0c438);
        lines.push(`**TAS-TAS!!** Lu spam recall cepat sambil lempar stiker tengil di depan muka lawan. Penonton langsung riuh!`);
      }
      let finalP = c.p;
      let mgNote = '';
      if (io.minigame && !quickAll && !c.isTasTas) {
        const isLordContest = mo === 'late' && /Lord/i.test(c.op.label);
        const isMechClutch = mo !== 'late' && c.op.stat === 'mekanik' && c.op.off > 0;
        if (isLordContest) {
          const mg = await io.minigame('retri', {
            mekanik: effectiveStats(s).mekanik,
            mental: effectiveStats(s).mental,
            isSteal: /STEAL/i.test(c.op.label),
            hasRetriPassive: !!s.passives?.includes('retri_anti_indomaret'),
          });
          if (mg?.played) { finalP = clamp(finalP + mg.bonus, 0.05, 0.96); mgNote = `[${mg.label}] `; }
        } else if (isMechClutch) {
          const mg = await io.minigame('combo', { mekanik: effectiveStats(s).mekanik, hero });
          if (mg?.played) { finalP = clamp(finalP + mg.bonus, 0.05, 0.96); mgNote = `[${mg.label}] `; }
        }
      }
      const ok = rng() < finalP;
      io.world.mapSpell?.(ok ? 0 : 1, mo === 'late' ? 'lord' : mo === 'mid' ? 'turtle' : 'duel', ok ? 0xf0c438 : 0xff4d4d);
      if (ok) { m += c.op.win; succ++; if (c.op.off > 0) risky++; } else { m += c.op.lose; fail++; }
      m += (rng() - 0.5) * 0.6; // faktor rekan tim & RNG war
      const big = Math.abs(ok ? c.op.win : c.op.lose) >= 2;
      if (big) {
        io.world.shake(ok ? 0.55 : 0.42);
        io.shoutCaster?.(rng.pick(ok ? CASTER_SCREAMS_GOOD : CASTER_SCREAMS_BAD), ok ? 'gold' : 'danger');
      }
      if (ok && /STEAL/i.test(c.op.label)) log(s, `HIGHLIGHT: LORD STEAL ikonik lawan ${o.opp}!`);
      if (ok && big) io.audio.play('savage');
      else io.audio.play(ok ? 'good' : 'bad');
      lines.push(`${mgNote}${ok ? 'BERHASIL:' : 'GAGAL:'} ${ok ? c.op.w : c.op.l}${ok && big ? ` *${rng.pick(HYPE)}*` : ''}`);
      io.world.mapMoment(mo === 'late' ? 'lord' : mo, clamp(m / 2, -1, 1), ok);
    }

    const p = sigmoid(m * 0.9);
    const won = rng() < p;
    won ? W++ : L++;
    if (didTasTasThisGame) {
      if (won) {
        tasTasWin++;
        log(s, `HIGHLIGHT: TAS-TAS viral & victory lawan ${o.opp}!`);
        io.shoutCaster?.(`TAS-TAS BERUJUNG VICTORY! ${s.player.ign.toUpperCase()} RESMI JADI SOROTAN!!`, 'gold');
        io.feed?.([{ user: '@clips_mlbb_id', text: `GILA ${s.player.ign} tas-tas di depan base terus menang! Aura villain pro player! 🔥`, mood: 'pos' }]);
        lines.push('**VIRAL TAS-TAS!** Penonton bersorak, klip recall tengil lu langsung tembus FYP!');
      } else {
        tasTasKarma++;
        log(s, `MEME: Kena karma TAS-TAS epic comeback lawan ${o.opp}.`);
        io.shoutCaster?.('EPIC COMEBACK!! KARMA TAS-TAS NYATA DI PANGGUNG!!', 'danger');
        io.feed?.([{ user: '@meme_skena_id', text: `KARMA TAS-TAS INSTAN buat ${s.player.ign} 😂 langsung di-epic comeback, edit jedag-jedug otw!`, mood: 'neg' }]);
        lines.push('**KARMA TAS-TAS!** Kena epic comeback! Besoknya sosmed pasti penuh meme muka lu.');
      }
    }
    let gr = 6.2 + succ * 0.9 - fail * 1.0 + risky * 0.4 + (won ? 0.7 : -0.4) + (rng() - 0.5) * 1.2 + (full ? 0 : (effectiveStats(s).mekanik - 60) / 40);
    gr = clamp(Math.round(gr * 10) / 10, 3, 10);
    ratings.push(gr);
    const mvp = won && gr >= 8.2;
    if (mvp) mvps++;
    io.world.mapMoment(won ? 'win' : 'lose');
    if (won) { io.audio.play('win'); io.world.shake(0.4); } else io.audio.play('lose');
    if (teamLive) lines.push(mateReaction(mates, rng, won, mvp));
    const seriesOver = W >= need || L >= need;
    let btw = null;
    if (teamLive && !seriesOver) btw = betweenGameChoices(gameNo, won, mates, rng);
    const resp = await io.present({
      tag: `GAME ${gameNo}`,
      title: `${won ? 'VICTORY' : 'DEFEAT'} (Skor ${W}-${L})`,
      text: `${lines.join('\n')}\n\n**${hero}** | KDA ${kda(role, gr, won, rng)} | Rating **${gr}**${mvp ? ' | ⭐ **MVP**' : ''}`,
      choices: btw ? btw.list : [{ label: seriesOver ? 'Akhiri seri' : `Lanjut Game ${gameNo + 1}` }],
    });
    if (btw) {
      const res = resolveBetweenGame(io, s, rng, resp.index ?? 0, btw);
      nextBoost = res.boost;
      nextNote = res.note;
    }
  }
  const won = W > L;
  const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  if (o.venue) { toVenue({ final: true }); if (won) io.world.confetti(); }
  if (teamLive) await postSeriesHandshake(io, s, rng, o, won, cp, mates);
  return { won, score: [W, L], ratings, avg, mvps, played: o.starter, tasTasWin, tasTasKarma };
}

// Simulasi cepat tanpa interaksi (untuk tim lain / tabel).
export function simMatch(rng, a, b, bestOf = 3) {
  const need = Math.ceil(bestOf / 2);
  let W = 0, L = 0;
  const p = sigmoid((a - b) / 8 * 0.9);
  while (W < need && L < need) (rng() < p ? W++ : L++);
  return [W, L];
}
