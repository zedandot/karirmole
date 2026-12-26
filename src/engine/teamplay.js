import { ROLES, mplTeamByName } from '../data/db.js';
import { addRelation, applyDelta, clamp } from './state.js';

// Team interaction layer: real roster teammates, per-person chemistry, pre-match huddle,
// between-game comms and post-series handshake. All pure game logic, UI goes through io.present.

function proTeamInfo(s) {
  const t = s?.team;
  if (!t || !t.mplId) return null;
  return mplTeamByName(t.mplId) || null;
}

export function coachNameOf(s) {
  const mt = proTeamInfo(s);
  if (mt?.coach) return `Coach ${mt.coach}`;
  if (s?.team?.parent) return 'Coach Akademi';
  return 'Coach Tim';
}

export function teammatesOf(s) {
  if (!s?.team) return [];
  const mt = proTeamInfo(s);
  const out = [];
  for (const role of Object.keys(ROLES)) {
    if (role === s.player.role) continue;
    const name = mt?.roster?.[role]?.[0] || `Rekan ${ROLES[role].short}`;
    out.push({ role, name, id: `${role}:${name}` });
  }
  return out;
}

export function chemOf(s, name) {
  return s?.teamChem?.[name] ?? 40;
}

export function avgChem(s) {
  const list = teammatesOf(s);
  if (!list.length) return 40;
  return list.reduce((a, m) => a + chemOf(s, m.name), 0) / list.length;
}

export function addChem(s, name, delta) {
  if (!s.teamChem) s.teamChem = {};
  const before = chemOf(s, name);
  const after = clamp(before + Math.round(delta), 0, 100);
  s.teamChem[name] = after;
  addRelation(s, 'teammate', Math.round(delta * 0.4));
  return { before, after, crossed: before < 60 && after >= 60 };
}

export function addChemAll(s, delta) {
  let crossed = null;
  for (const m of teammatesOf(s)) {
    const r = addChem(s, m.name, delta);
    if (r.crossed && !crossed) crossed = m.name;
  }
  return crossed;
}

function emit(io, s, d) {
  const ch = applyDelta(s, d);
  if (ch.length) io.changes?.(ch);
  io.refresh?.();
}

// Huddle before stepping on stage. Returns the starting momentum boost for the whole series.
export async function teamHuddle(io, s, rng, mates, o) {
  const coach = coachNameOf(s);
  const captain = rng.pick(mates);
  const avg = avgChem(s);
  const baseline = clamp((avg - 50) / 200, -0.2, 0.25);
  const chemLabel = avg >= 65 ? 'kompak banget' : avg >= 45 ? 'cukup solid' : 'masih canggung';

  const r = await io.present({
    tag: 'HUDDLE TIM',
    speaker: coach,
    title: `Huddle Sebelum Lawan ${o.opp}`,
    text: `Di ruang tunggu belakang panggung, ${coach} ngumpulin tim.\n"${o.stage}. Lawan kita **${o.opp}**. Gimana kondisi tim?"\n${captain.name} (${captain.role}) ngangguk pelan. Chemistry tim lagi **${chemLabel}** (${Math.round(avg)}/100).`,
    choices: [
      { label: `Dengerin game plan ${coach} sampai tuntas`, hint: 'Aman | Kepercayaan coach naik' },
      { label: 'Pep talk ke satu tim, bakar semangat', hint: 'Mental | bisa gagal canggung' },
      { label: `Bercanda & tos satu-satu sama ${captain.name} dkk`, hint: 'Rileks | Chemistry naik' },
    ],
  });

  let boost = baseline;
  let note;
  if (r.index === 0) {
    boost += 0.3;
    emit(io, s, { coachTrust: 2 });
    note = `${coach} nunjuk papan: prioritas Turtle dulu, Lord belakangan. Semua catat. Rencana jelas, kepala dingin.`;
  } else if (r.index === 1) {
    const p = clamp(0.45 + (s.stats.mental - 50) / 100 + (avg - 50) / 250, 0.15, 0.9);
    if (rng() < p) {
      boost += 0.45;
      const crossed = addChemAll(s, 5);
      note = `Lu berdiri, suara lu bikin ruangan hening. "Kita udah latihan ribuan jam buat momen ini!" ${captain.name} teriak duluan, tim ikut. Aura naik.${crossed ? ` Chemistry sama ${crossed} naik level!` : ''}`;
    } else {
      boost += 0.05;
      addChemAll(s, -2);
      note = `Pep talk lu terdengar dipaksain. ${captain.name} cuma nepuk bahu lu, yang lain menunduk. Agak canggung, tapi nggak fatal.`;
    }
  } else {
    boost += 0.2 + (avg >= 55 ? 0.1 : 0);
    const crossed = addChemAll(s, 4);
    emit(io, s, { mental: 1 });
    note = `Lu lempar candaan soal Indomie telor jam 3 pagi. ${captain.name} ngakak, tim langsung rileks.${crossed ? ` Chemistry sama ${crossed} naik level!` : ''}`;
  }
  await io.present({ tag: 'HUDDLE TIM', speaker: coach, title: 'Tim Siap', text: note, choices: [{ label: 'Naik panggung' }] });
  return boost;
}

// Choices shown between games while the series is still alive.
export function betweenGameChoices(gameNo, won, mates, rng) {
  const n = gameNo + 1;
  const shot = mates.find(m => m.role === 'JG') || mates[0];
  const mate = rng.pick(mates);
  return {
    mate,
    shot,
    list: [
      {
        label: won ? `Lanjut Game ${n}: tos bareng ${mate.name}, jaga hype` : `Lanjut Game ${n}: tenangin tim, "bukan salah siapa-siapa"`,
        hint: 'Chemistry | Mental',
      },
      { label: `Lanjut Game ${n}: minta ${shot.name} atur rotasi di voice`, hint: 'Makro | tergantung chemistry' },
      { label: `Lanjut Game ${n}: evaluasi cepat bareng coach`, hint: 'Baca draft lawan' },
    ],
  };
}

export function resolveBetweenGame(io, s, rng, idx, info) {
  if (idx === 0) {
    const r = addChem(s, info.mate.name, 5);
    emit(io, s, { mental: 1 });
    return { boost: 0.25, note: `${info.mate.name}: "Santai, kita masih bisa. Fokus game depan."${r.crossed ? ` (Chemistry sama ${info.mate.name} naik level!)` : ''}` };
  }
  if (idx === 1) {
    const p = clamp(0.5 + (chemOf(s, info.shot.name) - 40) / 100, 0.25, 0.9);
    if (rng() < p) {
      addChem(s, info.shot.name, 3);
      return { boost: 0.3, note: `${info.shot.name} ambil alih voice: "Dengerin, turtle kiri, Lord kita tahan sampai menit 15." Komunikasi rapi.` };
    }
    addChem(s, info.shot.name, -1);
    return { boost: 0, note: `Voice tumpang tindih. ${info.shot.name} dan lu bicara barengan, instruksi jadi kabur.` };
  }
  return { boost: 0.2, note: 'Coach nunjuk dua hero counter di layar. "Mereka bakal ban hero lu, siapin opsi kedua."' };
}

// Short teammate reaction line that goes into the game result text.
export function mateReaction(mates, rng, won, mvp) {
  const m = rng.pick(mates);
  const win = ['Rotasi lu bersih, mantap!', 'GG, tadi clutch banget!', 'Lanjut, jangan kendor dulu!'];
  const lose = ['Santai, kita ambil game depan.', 'Gue juga telat rotasi tadi, maaf.', 'Evaluasi cepat, jangan panik.'];
  const mvpLine = ['MVP lu bro, jangan lupa traktir!', 'Aura lu gila di game ini!'];
  const pool = won ? (mvp ? mvpLine : win) : lose;
  return `${m.name} (${m.role}): "${rng.pick(pool)}"`;
}

// Handshake / psywar after the series ends. Persists rivalry per opponent.
export async function postSeriesHandshake(io, s, rng, o, won, cp, mates) {
  if (!s.rivalry) s.rivalry = {};
  const who = cp || `kapten ${o.opp}`;
  const r = await io.present({
    tag: 'SALAMAN LAWAN',
    title: `Seusai Lawan ${o.opp}`,
    text: won
      ? `Lampu panggung masih terang. ${who} berjalan mendekat di tengah tepuk tangan penonton. Kamera nyorot lu berdua.`
      : `Skor akhir muncul di layar. ${who} menghampiri lu di garis panggung. Penonton diam menunggu.`,
    choices: [
      { label: `Salaman respek, puji permainan ${o.opp}`, hint: 'Popularitas | rivalitas dingin' },
      { label: won ? 'Tos tengil sambil senyum sinis' : 'Tatap balik dan bilang "tunggu pertemuan berikutnya"', hint: 'Viral | rivalitas panas' },
      { label: 'Langsung balik ke booth bareng tim', hint: 'Chemistry tim naik' },
    ],
  });
  let line;
  if (r.index === 0) {
    s.rivalry[o.opp] = Math.max(0, (s.rivalry[o.opp] || 0) - 1);
    emit(io, s, { popularitas: 1, mental: 1 });
    io.feed?.([{ user: '@fair_play_mlbb', text: `Respect buat ${s.player.ign} yang salaman sama ${o.opp} sehabis match. Sportif!`, mood: 'pos' }]);
    line = `${who} menjabat tangan lu erat. "Game bagus." Penonton tepuk tangan hangat.`;
  } else if (r.index === 1) {
    s.rivalry[o.opp] = (s.rivalry[o.opp] || 0) + 1;
    emit(io, s, won ? { popularitas: 3 } : { popularitas: -2, mental: -1 });
    io.feed?.([{ user: '@dramasena_mlbb', text: won ? `${s.player.ign} nyengir ke ${o.opp} sehabis menang. Rivalitas resmi panas!` : `${s.player.ign} kalah tapi masih nantang ${o.opp}. Berani juga.`, mood: won ? 'pos' : 'mix' }]);
    line = won ? `${who} menatap dingin. Penonton "WOOOO!" Rivalitas lu sama ${o.opp} sekarang panas.` : `${who} cuma tersenyum tipis. Penonton ramai berbisik. Lu udah nandain ${o.opp} sebagai target balas dendam.`;
  } else {
    const crossed = addChemAll(s, 4);
    emit(io, s, { mental: 1 });
    line = `Lu langsung balik ke booth. ${mates[0].name} nepuk punggung lu, tim saling rangkul.${crossed ? ` Chemistry sama ${crossed} naik level!` : ''}`;
  }
  await io.present({ tag: 'SALAMAN LAWAN', title: 'Setelah Panggung', text: line, choices: [{ label: 'Lanjut' }] });
}

export function rivalBoost(s, opp) {
  const v = s?.rivalry?.[opp] || 0;
  return v > 0 ? Math.min(0.3, v * 0.1) : 0;
}
