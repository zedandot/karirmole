import { HEROES, MPL_TEAMS, NETIZEN_HANDLES, ROLES, mplTeamByName } from '../data/db.js';
import { clamp, rating, trainGain, rupiah } from './state.js';

// ---------- helpers ----------
export const chanceOf = (s, stat, diff) => clamp(0.5 + (s.stats[stat] - diff) / 60, 0.08, 0.92);
export const chanceLabel = p => (p >= 0.75 ? 'aman' : p >= 0.55 ? 'lumayan' : p >= 0.38 ? 'berisiko' : 'nekat');
const SL = { mekanik: 'Mekanik', makro: 'Makro', heroPool: 'Hero Pool', mental: 'Mental', popularitas: 'Popularitas' };

function mate(s, role) {
  if (s.team?.mplId) return mplTeamByName(s.team.mplId).roster[role][0];
  return `${ROLES[role].label} tim lu`;
}
function otherRole(s) { return s.player.role === 'JG' ? 'ROAM' : 'JG'; }
function coach(s) {
  if (s.team?.mplId) { const t = mplTeamByName(s.team.mplId); return t.coach ? `Coach ${t.coach}` : 'Coach tim'; }
  return 'Coach tim';
}
const inTeam = s => s.tier === 'mdl' || s.tier === 'mpl';
const isPublic = s => s.tier === 'publik' || s.tier === 'free';

// ====================== AGENDA MINGGUAN ======================
export function agendaFor(s) {
  const A = [];
  const ign = s.player.ign;
  if (isPublic(s)) {
    A.push({ label: 'Push rank solo sampe subuh', hint: 'Mekanik + bintang, energi -20', run: () => {
      const g = trainGain(s, 'mekanik', 4); const st = 4 + Math.round(s.stats.mekanik / 12);
      return { d: { mekanik: g, stars: st, energi: -20 }, text: `Lu grinding ranked. Winstreak ${2 + Math.floor(Math.random() * 6)}, sempet lose streak juga, tapi tangan makin panas.` };
    } });
    if (s.stats.mekanik >= 46 || s.player.background === 'joki') {
      A.push({ label: 'Ambil orderan joki', hint: 'Uang ++, risiko skandal', run: () => {
        s.counters.joki++; const fee = 250000 + Math.round(s.stats.mekanik * 9000);
        return { d: { uang: fee, mekanik: trainGain(s, 'mekanik', 2), energi: -18, mental: -1 }, text: `Akun klien naik bintang. Lu dapet ${rupiah(fee)}. Tapi inget: joki melanggar ToS, dan tim pro benci skandal.` };
      } });
    }
    A.push({ label: 'Mabar & latihan bareng squad warkop', hint: 'Makro + Mental, energi -12', run: () => ({ d: { makro: trainGain(s, 'makro', 4), mental: 2, energi: -12, uang: -15000 }, text: 'Indomie telor, es teh jumbo, dan rotasi yang makin rapi. Squad warkop lu mulai ngerti timing turtle.' }) });
    A.push({ label: 'Bikin konten TikTok / live', hint: 'Popularitas +, uang kecil', run: () => {
      const g = 2 + Math.round(s.stats.mekanik / 25) + (s.player.background === 'streamer' ? 2 : 0);
      return { d: { popularitas: g, uang: 30000 + s.stats.popularitas * 4000, energi: -10 }, text: `Montage "${s.player.heroes[0]} 1 vs 5" lu naik FYP. Kolom komen rame: "mekanik dewa", "pasti cheat".` };
    } });
    A.push({ label: 'Nonton VOD MPL & belajar draft', hint: 'Makro + Hero Pool', run: () => ({ d: { makro: trainGain(s, 'makro', 3), heroPool: trainGain(s, 'heroPool', 3), energi: -6 }, text: 'Lu nyatet pola rotasi tim-tim MPL. Ternyata makro itu bukan sekadar "ikut tim".' }) });
    A.push({ label: 'Istirahat, sekolah, bantu ortu', hint: 'Energi ++, Mental +', run: () => ({ d: { energi: 35, mental: 3 }, text: 'Lu tidur cukup, nyapu rumah, dan nggak dimarahin ortu minggu ini. Sebuah pencapaian.' }) });
    return A;
  }
  // tim (MDL/MPL)
  A.push({ label: 'Scrim intens lawan tim lain', hint: 'Mekanik + Makro, Coach +, energi -22', run: () => ({ d: { mekanik: trainGain(s, 'mekanik', 3), makro: trainGain(s, 'makro', 3), coachTrust: 3, energi: -22 }, text: `Scrim 3 sesi sehari. ${coach(s)} nyatet tiap keputusan lu.` }) });
  A.push({ label: 'Lab hero meta', hint: 'Hero Pool ++, energi -14', run: () => {
    const meta = s.world.meta[s.player.role] || [];
    const nh = meta.find(h => !s.player.heroes.includes(h) && !s.player.learned.includes(h));
    if (nh && Math.random() < 0.6) s.player.learned.push(nh);
    return { d: { heroPool: trainGain(s, 'heroPool', 4), energi: -14 }, text: nh ? `Lu nge-lab **${nh}** di custom room ratusan kali. ${s.player.learned.includes(nh) ? 'Udah siap dipake di match!' : 'Masih kaku, butuh waktu.'}` : 'Lu muterin semua hero meta di custom room. Hero pool makin tebel.' };
  } });
  A.push({ label: 'Review VOD bareng coach & analis', hint: 'Makro ++, Coach +', run: () => ({ d: { makro: trainGain(s, 'makro', 4), coachTrust: 4, energi: -8 }, text: `${coach(s)} nge-pause tiap 10 detik: "Ini kenapa nggak rotasi?" Pedes, tapi kebuka matanya.` }) });
  A.push({ label: 'Solo rank jaga mekanik', hint: 'Mekanik +, energi -12', run: () => ({ d: { mekanik: trainGain(s, 'mekanik', 3), energi: -12, stars: 6 }, text: 'Lu nongkrong di top leaderboard server. Beberapa lawan langsung DC pas liat nickname lu.' }) });
  A.push({ label: 'Streaming / konten tim', hint: 'Popularitas + Uang, Coach -', run: () => {
    s.cooldown.konten = (s.cooldown.konten || 0) + 1;
    const ct = s.cooldown.konten >= 2 ? -4 : -1;
    return { d: { popularitas: 3 + Math.round(s.stats.popularitas / 30), uang: 150000 + s.stats.popularitas * 15000, coachTrust: ct, energi: -8 }, text: ct <= -4 ? `Viewers rame, tapi ${coach(s)} mulai sindir: "Ini GH apa studio konten?"` : 'Live tembus ribuan viewers. Donasi masuk, mabar sama fans seru juga.' };
  } });
  A.push({ label: 'Istirahat & quality time', hint: 'Energi ++, Mental ++', run: () => ({ d: { energi: 40, mental: 4 }, text: 'Lu tidur 10 jam, video call keluarga, dan makan nasi padang. Baterai penuh lagi.' }) });
  return A;
}

// ====================== EVENT POOL ======================
// choice: { label, check?:{stat,diff}, run:(ok)=>({text,d,flags}) }
export const EVENTS = [
  // ---------------- PUBLIK ----------------
  {
    id: 'm8_nobar', once: true, w: 9, cond: s => isPublic(s) && s.week <= 4,
    title: 'Nobar M8 Istanbul', speaker: 'Warkop',
    text: () => 'TV tabung warkop dipaksa nyala. **M8 World Championship di Istanbul**, Indonesia diwakili **Bigetron by Vitality** dan **NAVI**. Satu warkop teriak tiap war.\nLu kepikiran: suatu hari, nama lu yang ada di layar itu.',
    choices: () => [
      { label: 'Nobar sambil teriak bareng satu warkop', run: () => ({ d: { mental: 4, energi: -4 }, text: 'Suara lu abis. Tapi semangat lu penuh.' }) },
      { label: 'Nonton serius, catat draft & rotasi', run: () => ({ d: { makro: 3, heroPool: 1 }, text: 'Lu nyatet pola draft wakil Indonesia. Bapak warkop: "Ini nonton apa ujian?"' }) },
      { label: 'Bikin konten reaksi live', run: () => ({ d: { popularitas: 4, uang: 40000 }, text: 'Reaksi lu pas war Lord dipotong jadi meme. Lumayan nambah follower.' }) },
    ],
  },
  {
    id: 'bocil_1v1', w: 5, cond: s => isPublic(s),
    title: 'Bocil Nantang 1v1', speaker: 'Bocil SD',
    text: s => `Bocil berseragam merah putih nyamperin: "Bang ${s.player.ign}, 1v1 Rp20 ribu. Kalah jangan nangis."\nSatu warkop langsung ngerubung.`,
    choices: s => [
      { label: `Terima, pake ${s.player.heroes[0]}`, check: { stat: 'mekanik', diff: 45 }, run: ok => ok ? { d: { uang: 20000, popularitas: 2, mental: 1 }, text: 'Lu menang 3-0. Bocilnya nangis beneran. Lu kasih balik duitnya, satu warkop tepuk tangan.' } : { d: { mental: -4, popularitas: 3 }, text: 'Lu KALAH. Videonya beredar di grup WA RT dengan caption "katanya mau pro".' } },
      { label: 'Terima, tapi hero random biar seru', check: { stat: 'heroPool', diff: 42 }, run: ok => ok ? { d: { heroPool: 2, popularitas: 2 }, text: 'Pake hero random pun lu menang. Bocilnya minta diajarin.' } : { d: { mental: -2, heroPool: 1 }, text: 'Hero random kebanyakan gaya. Kalah tipis.' } },
      { label: 'Tolak halus, ajarin dia rotasi', run: () => ({ d: { mental: 2, makro: 1 }, text: 'Ngajarin orang ternyata bikin lu sendiri makin paham.' }) },
    ],
  },
  {
    id: 'joki_besar', w: 4, cond: s => isPublic(s) && s.stats.mekanik >= 48,
    title: 'Orderan Joki Gede', speaker: 'Klien (DM)',
    text: () => 'DM masuk: "Bang, Mythic ke Immortal, budget **Rp1,8 juta**. Bisa 5 hari?"\nDuitnya gede. Tapi akun klien pernah ke-banned...',
    choices: () => [
      { label: 'Gas, duit is duit', run: () => { return { d: { uang: 1800000, energi: -30, mekanik: 2, mental: -2 }, text: 'Lima hari begadang. Akun klien Immortal, rekening lu tebel. Jejak digitalnya juga.', flags: { jokiInc: 2 } }; } },
      { label: 'Ambil tapi minta DP & pake VPN', run: () => ({ d: { uang: 1500000, energi: -26, mekanik: 2 }, text: 'Lu ngerasa aman. Netizen sih punya caranya sendiri buat ngebongkar.', flags: { jokiInc: 1 } }) },
      { label: 'Tolak. Fokus jalur pro yang bersih', run: () => ({ d: { mental: 3 }, text: 'Berat, tapi lu tidur nyenyak. Rekam jejak bersih itu aset.' }) },
    ],
  },
  {
    id: 'ranked_pro', w: 4, cond: s => isPublic(s) && ['Mythical Glory', 'Mythical Immortal'].includes(s.rank),
    title: 'Satu Lobby Sama Pro Player', speaker: 'Ranked',
    gen: (s, rng) => { const t = rng.pick(MPL_TEAMS); const r = rng.pick(Object.keys(t.roster)); return { team: t.name, pro: t.roster[r][0] }; },
    text: (s, c) => `Loading screen: **${c.pro}** (${c.team}) ada di lobby lu, satu tim!\nChat all langsung rame "ada pro anjir".`,
    choices: (s, c) => [
      { label: 'Main serius, tunjukin skill', check: { stat: 'mekanik', diff: 55 }, run: ok => ok ? { d: { popularitas: 4, mental: 2 }, text: `Lu MVP. ${c.pro} ngetik "gg, mekanik lu oke". Lu screenshot, cetak, pajang.`, flags: { noticed: 2 } } : { d: { mental: -2 }, text: `Lu grogi, mati 3 kali di early. ${c.pro} tetep santai nge-carry. Pelajaran mahal.` } },
      { label: 'Add friend, minta tips rotasi', run: () => ({ d: { makro: 3 }, text: `${c.pro} bales singkat: "liat minimap tiap 3 detik". Simpel, tapi ngubah cara lu main.`, flags: { noticed: 1 } }) },
      { label: 'Main biasa aja, nggak usah norak', run: () => ({ d: { mental: 2, stars: 3 }, text: 'Lu main kalem, menang. Kadang biasa aja itu udah keren.' }) },
    ],
  },
  {
    id: 'ortu', w: 4, cond: s => isPublic(s),
    title: 'Ortu Nanya Masa Depan', speaker: 'Ibu',
    text: s => `"${s.player.nama}, main HP terus. Nilai rapor gimana? Mau jadi apa nanti?"\nIbu berdiri di pintu kamar. Wi-Fi tetangga terputus seolah ikut tegang.`,
    choices: s => [
      { label: 'Janji bagi waktu: sekolah tetap jalan', run: () => ({ d: { mental: 3, energi: -6 }, text: 'Ibu ngangguk. Lu sekarang punya jadwal: sekolah, tidur, rank. Disiplin dimulai.' }) },
      { label: s.uang >= 500000 ? `Tunjukin duit hasil turnamen (${rupiah(s.uang)})` : 'Jelasin soal esports & gaji pro MPL', check: s.uang >= 500000 ? null : { stat: 'mental', diff: 45 }, run: ok => (s.uang >= 500000 || ok) ? { d: { mental: 5 }, text: 'Ibu diem lama. Lalu: "Yaudah, tapi jangan lupa sholat & makan." Restu ortu: didapat.', flags: { restu: 1 } } : { d: { mental: -4 }, text: '"Esports itu apa? Main game kok digaji?" Debat buntu.' } },
      { label: 'Ngeyel, langsung masuk kamar', run: () => ({ d: { mental: -5 }, text: 'Pintu kebanting. Malam itu lu rank sambil nggak tenang.', flags: { ortuKesel: 1 } }) },
    ],
  },
  {
    id: 'hp_panas', w: 4, cond: s => isPublic(s) && s.device === 0,
    title: 'HP Kentang Overheat', speaker: 'HP lu',
    text: () => 'Pas war Lord, layar nge-freeze. HP panas kayak setrikaan. FPS turun ke angka satu digit.',
    choices: s => [
      { label: 'Beli kipas pendingin HP (Rp80 rb)', run: () => ({ d: { uang: -80000, mekanik: 1, mental: 1 }, text: 'Kipas nempel di belakang HP, bunyi "nguuung". FPS lebih stabil.' }) },
      { label: 'Maksain main, skill > device', check: { stat: 'mental', diff: 50 }, run: ok => ok ? { d: { mental: 3, mekanik: 1 }, text: 'Lag pun lu tetep menang. Mental baja.' } : { d: { mental: -3, stars: -4 }, text: 'Lose streak 5x karena lag. Lu hampir lempar HP.' } },
      { label: 'Nabung buat HP baru, kurangin jajan', run: () => ({ d: { mental: -1, uang: 50000 }, text: 'Seblak dicoret dari menu harian. Tabungan jalan pelan.' }) },
    ],
  },
  {
    id: 'toxic_rank', w: 4, cond: s => isPublic(s),
    title: 'Satu Tim Sama Toxic', speaker: 'Ranked',
    text: () => 'Jungler tim lu 0/7 di menit 6 dan ngetik "gold lane beban" + kata-kata kebun binatang.',
    choices: () => [
      { label: 'Mute semua, fokus carry', check: { stat: 'mental', diff: 48 }, run: ok => ok ? { d: { mental: 3, stars: 4 }, text: 'Lu carry dalam diam. Savage di menit 19. Diam itu emas.' } : { d: { mental: -2, stars: -3 }, text: 'Udah mute, tetep kalah. Tapi minimal lu nggak ikut toxic.' } },
      { label: 'Bales ngetik panjang', run: () => ({ d: { mental: -4, stars: -4 }, text: 'Lu menang debat, kalah game. Klasik.' }) },
      { label: 'Ajak komunikasi baik-baik pake quick chat', check: { stat: 'makro', diff: 45 }, run: ok => ok ? { d: { makro: 2, stars: 4 }, text: 'Lu shotcall, tim ngikut. Comeback dari 10k gold!' } : { d: { mental: -1, stars: -3 }, text: 'Nggak ada yang dengerin. Ya udahlah.' } },
    ],
  },
  {
    id: 'sponsor_konter', w: 3, once: true, cond: s => isPublic(s) && s.stats.popularitas >= 25,
    title: 'Sponsor Konter Pulsa', speaker: 'Koh Ahong, Konter Jaya Cell',
    text: () => '"Ko, kamu yang viral itu kan? Pake kaos konter saya pas live, saya kasih **Rp500 ribu** sebulan."',
    choices: s => [
      { label: 'Deal! Rejeki anak soleh', run: () => ({ d: { uang: 500000, popularitas: 2 }, text: 'Kaos "JAYA CELL: Pulsa, Kuota, Servis" resmi jadi jersey pertama lu.' }) },
      { label: s.stats.popularitas >= 40 ? 'Nego: minta HP mid-range' : 'Nego naik jadi Rp1 juta', check: { stat: 'popularitas', diff: 40 }, run: ok => ok ? (s.stats.popularitas >= 40 ? { d: { popularitas: 2 }, text: 'Koh Ahong ngasih HP mid-range bekas display. Masih mulus!', flags: { device: 1 } } : { d: { uang: 1000000 }, text: 'Koh Ahong ketawa: "Pinter dagang kamu." Deal.' }) : { d: { uang: 300000 }, text: '"Kebanyakan gaya. Rp300 ribu aja." Yaudah.' } },
      { label: 'Tolak, nunggu sponsor lebih gede', run: () => ({ d: { mental: 1 }, text: 'Idealis. Semoga nggak nyesel.' }) },
    ],
  },
  {
    id: 'scout_pantau', w: 4, cond: s => isPublic(s) && rating(s) >= 50,
    title: 'Akun Lu Dipantau', speaker: 'Temen satu server',
    text: () => '"Bro, analis salah satu tim MDL nanya-nanya ID lu di grup scouting. Katanya lagi cari pemain buat open trial."',
    choices: () => [
      { label: 'Tryhard tiap match, bikin statistik cakep', check: { stat: 'mekanik', diff: 52 }, run: ok => ok ? { d: { stars: 8, energi: -12 }, text: 'Winrate lu naik ke 72% minggu ini. Pasti keliatan.', flags: { noticed: 2 } } : { d: { mental: -3, energi: -12 }, text: 'Tryhard malah bikin tegang, lose streak.' } },
      { label: 'DM duluan, kirim highlight & CV esports', check: { stat: 'popularitas', diff: 22 }, run: ok => ok ? { d: { mental: 2 }, text: '"Oke, kami simpan. Tunggu kabar." Dibaca, dibalas!', flags: { noticed: 2 } } : { d: { mental: -1 }, text: 'Centang dua abu-abu. Sabar...', flags: { noticed: 1 } } },
      { label: 'Main kayak biasa, jangan kepikiran', run: () => ({ d: { mental: 2 }, flags: { noticed: 1 }, text: 'Lu tetep main santai. Konsistensi juga dinilai.' }) },
    ],
  },
  {
    id: 'squad_pecah', w: 3, cond: s => isPublic(s) && s.counters.tarkamPlayed >= 1,
    title: 'Squad Warkop Mau Bubar', speaker: 'Roamer squad lu',
    text: () => '"Gua disuruh kerja di bengkel om gua. Kayaknya nggak bisa ikut tarkam lagi..."',
    choices: () => [
      { label: 'Bujuk dia, janjiin bagi hadiah lebih', check: { stat: 'mental', diff: 45 }, run: ok => ok ? { d: { uang: -100000, mental: 2 }, text: 'Dia bertahan. Squad utuh, chemistry aman.' } : { d: { mental: -2 }, text: 'Dia tetep pergi. Tapi kalian tetep temen.' } },
      { label: 'Rekrut pengganti dari ranked', run: () => ({ d: { makro: 2, energi: -8 }, text: 'Lu nemu roamer jago yang mau main. Adaptasi lagi dari nol.' }) },
      { label: 'Ikhlasin, fokus solo karir', run: () => ({ d: { mekanik: 1, mental: -1 }, text: 'Jalan pro memang sering sendirian di awal.' }) },
    ],
  },
  // ---------------- TIM (MDL/MPL) ----------------
  {
    id: 'gh_piket', w: 4, cond: inTeam,
    title: 'Drama Galon GH', speaker: 'Grup WA GH',
    text: s => `Galon abis lagi, piring numpuk, dan AC kamar kalian bunyi "tik-tik". ${mate(s, otherRole(s))} nge-tag lu: "piket siapa nih?"`,
    choices: s => [
      { label: 'Angkat galon sendiri, beres', run: () => ({ d: { mental: 2, coachTrust: 1, energi: -4 }, text: 'Satu GH respect. Lu dapet julukan "Bang Galon".' }) },
      { label: 'Suit siapa yang piket', run: () => ({ d: { mental: 1 }, text: 'Suit dimenangin. Hidup indah.' }) },
      { label: 'Order delivery & bayarin semua', run: () => ({ d: { uang: -120000, mental: 2 }, text: 'Satu GH makan martabak. Chemistry naik sekecil apa pun itu.' }) },
    ],
  },
  {
    id: 'coach_hero', w: 4, cond: inTeam,
    gen: (s, rng) => ({ hero: (s.world.meta[s.player.role] || HEROES[s.player.role]).find(h => !s.player.heroes.includes(h) && !s.player.learned.includes(h)) || rng.pick(HEROES[s.player.role]) }),
    title: 'Coach Minta Ganti Hero', speaker: s => coach(s),
    text: (s, c) => `"Meta sekarang butuh **${c.hero}**. Signature kamu bagus, tapi kalau di-ban kita mati gaya. Seminggu ini kuasai ${c.hero}."`,
    choices: (s, c) => [
      { label: `Latihan ${c.hero} 6 jam sehari`, run: () => { if (!s.player.learned.includes(c.hero)) s.player.learned.push(c.hero); return { d: { heroPool: 4, coachTrust: 5, energi: -20 }, text: `${c.hero} masuk hero pool lu. Jempol lu kapalan, coach senyum.` }; } },
      { label: 'Nego: lebih baik perdalam signature', check: { stat: 'makro', diff: 60 }, run: ok => ok ? { d: { coachTrust: 2, mekanik: 2 }, text: 'Argumen lu masuk akal. Coach setuju, dengan syarat lu harus perfect.' } : { d: { coachTrust: -5 }, text: '"Saya coach-nya atau kamu?" Suasana dingin.' } },
      { label: 'Iya-in aja, tapi tetep main signature', run: () => ({ d: { coachTrust: -6, mekanik: 1 }, text: 'Analis tim nyadar dari data scrim. Coach kecewa.' }) },
    ],
  },
  {
    id: 'scrim_mpl', w: 5, cond: s => s.tier === 'mdl',
    gen: (s, rng) => { const t = rng.pick(MPL_TEAMS); return { team: t.name, pro: t.roster[s.player.role][0] }; },
    title: 'Scrim Lawan Tim MPL', speaker: 'Manajer tim',
    text: (s, c) => `Tim lu dapet slot scrim lawan **${c.team}**. Di role lu ada **${c.pro}**. Ini kesempatan buat dilirik.`,
    choices: (s, c) => [
      { label: 'All-out, duel langsung di lane', check: { stat: 'mekanik', diff: 66 }, run: ok => ok ? { d: { popularitas: 3, coachTrust: 4, mental: 3 }, text: `Lu menang duel lane. Setelah scrim, ${c.pro} bilang "lane lu rapi". Kabar ini nyampe ke grup manajer MPL.`, flags: { noticed: 3 } } : { d: { mental: -3, mekanik: 1 }, text: `${c.pro} ngajarin lu apa itu level MPL. Kalah, tapi lu nyatet semuanya.` } },
      { label: 'Fokus eksekusi strategi tim', check: { stat: 'makro', diff: 62 }, run: ok => ok ? { d: { makro: 3, coachTrust: 5 }, text: 'Strategi jalan, tim lu ambil 1 game dari tim MPL!', flags: { noticed: 1 } } : { d: { makro: 2 }, text: 'Strategi kebaca. Tapi lu belajar cara tim MPL membaca rotasi.' } },
      { label: 'Main aman, jaga mental', run: () => ({ d: { mental: 2, makro: 1 }, text: 'Kalah 0-3, tapi nggak ada blunder memalukan.' }) },
    ],
  },
  {
    id: 'netizen_lock', w: 7, cond: s => inTeam(s) && s.form <= -3,
    title: 'Netizen Nge-Lock Lu', speaker: 'TikTok & X',
    text: s => `Klip blunder lu dipotong 9 detik dan FYP di mana-mana. Komen: "farewell ${s.player.ign}", "camat beneran", "balikin ke tarkam".`,
    choices: s => [
      { label: 'Off sosmed seminggu', run: () => ({ d: { mental: 5, popularitas: -2 }, text: 'Nggak baca komen = nggak sakit hati. Dunia nyata ternyata lebih tenang.' }) },
      { label: 'Bales komen satu-satu', check: { stat: 'mental', diff: 65 }, run: ok => ok ? { d: { popularitas: 3, mental: -1 }, text: 'Balasan lu savage tapi sopan. Netizen malah respect.' } : { d: { mental: -7, popularitas: -3, coachTrust: -2 }, text: 'Lu kepancing. Screenshot balasan lu jadi bahan konten baru.' } },
      { label: 'Bikin konten self-roast', check: { stat: 'popularitas', diff: 35 }, run: ok => ok ? { d: { popularitas: 5, mental: 3 }, text: 'Video "reaction blunder sendiri" viral. Netizen: "oke dia asik".' } : { d: { popularitas: 1, mental: -2 }, text: 'Garing. Tapi minimal lu nyoba.' } },
    ],
  },
  {
    id: 'duo_subuh', w: 4, cond: inTeam,
    title: 'Ajakan Duo Tengah Malam', speaker: s => mate(s, otherRole(s)),
    text: s => `Jam 1 malam. "${s.player.ign}, duo rank yuk. Latihan sinergi ${ROLES[otherRole(s)].short}-${ROLES[s.player.role].short}."`,
    choices: () => [
      { label: 'Gas sampe subuh', run: () => ({ d: { makro: 3, mental: 1, energi: -20 }, text: 'Sinergi kalian makin tajam. Ngantuk pas scrim pagi, tapi worth.' }) },
      { label: 'Dua jam aja, terus tidur', run: () => ({ d: { makro: 2, energi: -6 }, text: 'Seimbang. Kayak build item yang bener.' }) },
      { label: 'Tolak, harus tidur', run: () => ({ d: { energi: 10 }, text: 'Lu tidur. Besoknya paling seger di GH.' }) },
    ],
  },
  {
    id: 'interview', w: 5, cond: s => inTeam(s) && s.form >= 3,
    title: 'Interview Pasca Match', speaker: 'Host',
    text: s => `"${s.player.ign}, performa lagi on fire nih! Ada pesan buat lawan minggu depan?"\nKamera nge-zoom. Ribuan orang nonton live.`,
    choices: () => [
      { label: 'Humble: "Masih banyak belajar"', run: () => ({ d: { popularitas: 1, mental: 2, coachTrust: 2 }, text: 'Jawaban aman. Coach suka.' }) },
      { label: 'Psywar: "Siap-siap aja minggu depan"', check: { stat: 'mental', diff: 60 }, run: ok => ok ? { d: { popularitas: 6, mental: 2 }, text: 'Klip psywar lu meledak. Minggu depan semua mata ke lu.', flags: { taunt: 1 } } : { d: { popularitas: 4, mental: -3 }, text: 'Viral sih... tapi sekarang tekanan ke lu dobel.', flags: { taunt: 1 } } },
      { label: 'Lucu-lucuan, sapa ibu di rumah', run: () => ({ d: { popularitas: 3, mental: 2 }, text: '"Bu, aku masuk TV!" Kolom chat: "anak soleh". Ibu nonton dan nangis.' }) },
    ],
  },
  {
    id: 'kangen_rumah', w: 3, cond: inTeam,
    title: 'Kangen Rumah', speaker: 'Hati kecil',
    text: s => `Udah lama nggak pulang ke ${s.player.kota}. Grup keluarga kirim foto makan malam bareng tanpa lu.`,
    choices: () => [
      { label: 'Video call ortu malam ini', run: () => ({ d: { mental: 4 }, text: 'Ibu: "Makan yang bener ya." Cukup buat recharge seminggu.' }) },
      { label: 'Izin pulang 2 hari', run: () => ({ d: { mental: 7, energi: 20, coachTrust: -4 }, text: 'Masakan rumah nggak ada lawan. Tapi lu ketinggalan dua sesi scrim.' }) },
      { label: 'Tahan, fokus dulu', run: () => ({ d: { mental: -3, makro: 1 }, text: 'Lu telen rasa kangennya. Kadang itu harga sebuah mimpi.' }) },
    ],
  },
  {
    id: 'joki_skandal', once: true, w: 12, cond: s => inTeam(s) && s.counters.joki >= 2,
    title: '🚨 Skandal Joki Kebongkar', speaker: 'Akun gosip esports',
    text: s => `Thread viral: "**${s.player.ign}** dulu penjoki, ini buktinya" lengkap dengan screenshot chat & bukti transfer. Manajemen manggil lu ke ruang meeting.`,
    choices: () => [
      { label: 'Ngaku & minta maaf terbuka', run: () => ({ d: { popularitas: -6, mental: -6, coachTrust: 3 }, text: 'Lu bikin video klarifikasi. Sebagian netizen maafin, sebagian nggak. Manajemen hargai kejujuran lu.', flags: { jokiClear: 1 } }) },
      { label: 'Bantah: "Itu editan"', check: { stat: 'popularitas', diff: 80 }, run: ok => ok ? { d: { popularitas: -2 }, text: 'Isunya tenggelam sama drama lain. Kali ini lu selamat... kali ini.' } : { d: { popularitas: -12, mental: -10, coachTrust: -15 }, text: 'Bukti tambahan muncul. Lu dicap pembohong. Manajemen kasih sanksi bangku cadangan.', flags: { bench: 2 } } },
      { label: 'Diam total, biar manajemen yang ngomong', run: () => ({ d: { popularitas: -8, mental: -4, coachTrust: -3 }, text: 'Rilis resmi tim keluar. Isu reda pelan-pelan, tapi jejak digital abadi.' }) },
    ],
  },
  {
    id: 'brand_deal', w: 3, cond: s => inTeam(s) && s.stats.popularitas >= 50,
    title: 'Tawaran Brand Deal', speaker: 'Agensi',
    text: () => '"Brand minuman energi mau endorse personal. **Rp15 juta** buat 3 konten + 1 hari shooting."',
    choices: () => [
      { label: 'Ambil, atur jadwal sama manajer', run: () => ({ d: { uang: 15000000, popularitas: 3, energi: -10, coachTrust: -2 }, text: 'Muka lu nongol di story ribuan orang. Saldo bahagia.' }) },
      { label: 'Ambil tapi jadwal di hari libur', run: () => ({ d: { uang: 15000000, energi: -18 }, text: 'Hari libur lu kepake shooting. Capek, tapi coach nggak komplain.' }) },
      { label: 'Tolak, lagi fase penting', run: () => ({ d: { coachTrust: 3, mental: 1 }, text: 'Coach denger kabar ini dan respect.' }) },
    ],
  },
  {
    id: 'cedera', w: 6, cond: s => inTeam(s) && s.energi < 25,
    title: 'Pergelangan Tangan Nyeri', speaker: 'Fisioterapis tim',
    text: () => '"Ini overuse. Kalau dipaksain, bisa makin parah."\nTangan lu gemeteran pas pegang HP.',
    choices: () => [
      { label: 'Ikut fisioterapi & istirahat seminggu', run: () => ({ d: { energi: 35, form: -2, coachTrust: 1 }, text: 'Pulih. Tapi lu ketinggalan ritme.' }) },
      { label: 'Pake deker & paksain', check: { stat: 'mental', diff: 60 }, run: ok => ok ? { d: { mental: 2, energi: 5 }, text: 'Sakitnya mereda sendiri. Beruntung.' } : { d: { mekanik: -4, energi: -5, form: -3 }, text: 'Makin parah. Mekanik lu turun beberapa minggu.' } },
    ],
  },
  {
    id: 'mentor_rival', w: 6, cond: s => s.tier === 'mpl' && s.team && !s.team.starter && s.team.rivals?.length,
    title: 'Ngobrol Sama Starter di Role Lu', speaker: s => s.team.rivals[0],
    text: s => `Habis scrim, **${s.team.rivals[0]}** duduk di sebelah lu. "Gua tau lu pengen main. Persaingan itu sehat. Mau gua kasih liat catatan matchup gua?"`,
    choices: s => [
      { label: 'Minta diajarin, serap semua', run: () => ({ d: { makro: 3, heroPool: 2, mental: 2 }, text: `${s.team.rivals[0]} ternyata detail banget. Lu dapet pelajaran yang nggak ada di YouTube.` }) },
      { label: 'Makasih, tapi buktiin di scrim', check: { stat: 'mekanik', diff: 72 }, run: ok => ok ? { d: { coachTrust: 6, mekanik: 1 }, text: 'Scrim berikutnya lu tampil gila. Coach mulai mikir ulang line-up.' } : { d: { coachTrust: -1, mental: -2 }, text: 'Lu maksa, malah blunder. Coach geleng-geleng.' } },
      { label: 'Kesel, menghindar', run: () => ({ d: { mental: -4, coachTrust: -2 }, text: 'Gengsi bikin lu rugi sendiri.' }) },
    ],
  },
  {
    id: 'patch', w: 3, cond: s => inTeam(s) || rating(s) >= 50,
    title: 'Patch Baru Rilis', speaker: 'Patch notes',
    text: () => 'Patch baru: beberapa hero di-nerf, item dirombak, meta goyang. Semua tim balapan nge-lab.',
    choices: s => [
      { label: 'Lab hero meta baru', run: rng => ({ d: { heroPool: 3, energi: -10 }, text: 'Lu termasuk yang paling cepet adaptasi.', flags: { meta: 1 } }) },
      { label: 'Baca patch notes detail & analisis', run: () => ({ d: { makro: 3 }, text: 'Lu nemu interaksi item yang belum banyak orang sadari.', flags: { meta: 1 } }) },
      { label: 'Tetep main signature, meta itu sementara', run: () => ({ d: { mekanik: 2 }, text: `${s.player.heroes[0]} tetap andalan. Konsisten.`, flags: { meta: 1 } }) },
    ],
  },
  {
    id: 'fans_mall', w: 3, cond: s => s.stats.popularitas >= 40,
    title: 'Ketemu Fans di Mall', speaker: 'Fans',
    text: s => `"BANG ${s.player.ign.toUpperCase()}!!" Rombongan bocil berseragam ngerubungin lu di food court.`,
    choices: () => [
      { label: 'Foto bareng satu-satu', run: () => ({ d: { popularitas: 3, energi: -5, mental: 2 }, text: 'Senyum lu pegel, hati lu hangat.' }) },
      { label: 'Traktir es krim semua', run: () => ({ d: { popularitas: 4, uang: -250000 }, text: 'Videonya masuk FYP: "pro player paling baik".' }) },
      { label: 'Buru-buru, lagi capek', run: () => ({ d: { popularitas: -2 }, text: 'Ada yang upload: "sombong". Ya ampun.' }) },
    ],
  },
  {
    id: 'coach_marah', w: 6, cond: s => inTeam(s) && s.form <= -2 && s.team?.starter,
    title: 'Coach Ngamuk Habis Kalah', speaker: s => coach(s),
    text: () => '"Rotasi telat, war asal masuk, Lord dikasih gratis! Kalian main buat siapa?!"\nRuang review hening.',
    choices: () => [
      { label: 'Terima kritik, minta sesi review tambahan', run: () => ({ d: { coachTrust: 5, makro: 2, mental: -2 }, text: 'Malam itu lu review sampai jam 3. Coach nepuk bahu lu.' }) },
      { label: 'Bela diri: "Itu bukan salah saya"', check: { stat: 'makro', diff: 70 }, run: ok => ok ? { d: { coachTrust: 1 }, text: 'Data replay buktiin lu bener. Coach ngangguk pelan.' } : { d: { coachTrust: -8, mental: -2 }, text: 'Replay buktiin lu salah. Malu dobel.' } },
      { label: 'Diem aja', run: () => ({ d: { mental: -2 }, text: 'Lu diem. Kadang diam itu bentuk menerima, kadang bentuk menyerah.' }) },
    ],
  },
  {
    id: 'fanwar', w: 4, cond: s => inTeam(s) && s.stats.popularitas >= 30,
    title: 'Fanwar Jelang Big Match', speaker: 'Kolom komentar',
    text: s => 'Fans tim lawan nyerbu kolom komentar lu: "minggu depan dibantai", "pro karbitan". Fans lu nggak terima. Perang emoji dimulai.',
    choices: () => [
      { label: 'Cuekin, fokus latihan', run: () => ({ d: { mental: 2, makro: 1 }, text: 'Noise tetap noise.' }) },
      { label: 'Upload story: "Liat aja nanti 😏"', run: () => ({ d: { popularitas: 4, mental: -2 }, text: 'Hype naik. Tekanan juga.', flags: { taunt: 1 } }) },
      { label: 'Ajak fans adem: "respect semua tim"', run: () => ({ d: { popularitas: 2, coachTrust: 2 }, text: 'Manajemen tim nge-repost story lu. Profesional.' }) },
    ],
  },
  {
    id: 'gaji_telat', w: 4, cond: s => s.tier === 'mdl' && s.team && !s.team.parent,
    title: 'Gaji Telat', speaker: 'Manajer tim',
    text: () => '"Maaf ya, sponsor telat transfer. Gaji bulan ini mundur dua minggu."',
    choices: () => [
      { label: 'Sabar, percaya manajemen', run: () => ({ d: { mental: -2, coachTrust: 2 }, text: 'Lu ngutang mie instan di warung sebelah GH dulu.' }) },
      { label: 'Tanya tegas kepastian tanggal', check: { stat: 'mental', diff: 55 }, run: ok => ok ? { d: { uang: 500000 }, text: 'Manajer ngasih uang pegangan dulu. Komunikasi itu penting.' } : { d: { coachTrust: -3 }, text: 'Suasana jadi canggung.' } },
      { label: 'Kode-kode nyari tim lain', run: () => ({ d: { coachTrust: -6, popularitas: 1 }, text: 'Rumor transfer beredar. Manajemen nggak suka.' }) },
    ],
  },
  {
    id: 'buyout_rumor', w: 2, cond: s => inTeam(s) && rating(s) >= 72 && s.stats.popularitas >= 45,
    gen: (s, rng) => ({ team: rng.pick(MPL_TEAMS.filter(t => t.id !== s.team?.mplId)).name }),
    title: 'Rumor Buyout', speaker: 'Akun insider transfer',
    text: (s, c) => `"Katanya **${c.team}** lagi ngincer ${s.player.ign}..." Postingan insider ini rame. Manajemen lu langsung chat.`,
    choices: () => [
      { label: 'Tegasin loyal ke tim sekarang', run: () => ({ d: { coachTrust: 6, popularitas: 1 }, text: 'Fans tim lu terharu. Manajemen lega.' }) },
      { label: 'Pake buat nego naik gaji', check: { stat: 'popularitas', diff: 55 }, run: ok => ok ? { d: { coachTrust: -2 }, text: 'Gaji lu dinaikin 30%. Bisnis is bisnis.', flags: { raise: 1 } } : { d: { coachTrust: -6 }, text: 'Manajemen tersinggung. Hubungan renggang.' } },
      { label: 'No comment', run: () => ({ d: { popularitas: 2 }, text: 'Misterius. Netizen makin penasaran.' }) },
    ],
  },
  {
    id: 'bootcamp', w: 3, cond: s => s.tier === 'mpl',
    title: 'Bootcamp Intensif', speaker: s => coach(s),
    text: () => '"Seminggu ini bootcamp. Scrim lawan tim luar negeri, jam latihan ditambah. Siap?"',
    choices: () => [
      { label: 'Siap 100%', run: () => ({ d: { makro: 3, mekanik: 2, energi: -25, coachTrust: 3 }, text: 'Gaya main tim luar ngebuka perspektif lu soal tempo game.' }) },
      { label: 'Siap, tapi minta jadwal tidur dijaga', run: () => ({ d: { makro: 2, mekanik: 1, energi: -12 }, text: 'Coach setuju. Performa lebih stabil.' }) },
    ],
  },
  {
    id: 'begadang', w: 3, cond: () => true,
    title: 'Insomnia Jam 3 Pagi', speaker: 'Langit-langit kamar',
    text: s => `Lu nggak bisa tidur. Kepikiran ${s.tier === 'publik' ? 'masa depan, sekolah, dan mimpi jadi pro' : 'performa, line-up, dan komen netizen'}.`,
    choices: () => [
      { label: 'Main ranked aja sekalian', run: () => ({ d: { mekanik: 1, energi: -12, stars: 3 }, text: 'Ranked jam 3 pagi: lawannya sama-sama zombie.' }) },
      { label: 'Tulis jurnal target karir', run: () => ({ d: { mental: 4 }, text: 'Tulisan itu bikin kepala lebih rapi. Target jelas, langkah jelas.' }) },
      { label: 'Scroll TikTok MLBB sampe pagi', run: () => ({ d: { energi: -10, heroPool: 1 }, text: 'Lu nemu tutorial combo baru. Dan 400 video kucing.' }) },
    ],
  },
];

export function pickEvent(s, rng) {
  const pool = EVENTS.filter(e => (!e.once || !s.flags['ev_' + e.id]) && e.cond(s) && s.flags.lastEvent !== e.id);
  if (!pool.length) return null;
  return rng.weighted(pool.map(e => ({ w: e.w, v: e })));
}

// ====================== AKSI CUSTOM (mode offline) ======================
export function parseCustom(s, text) {
  const t = text.toLowerCase();
  const tg = (stat, base) => trainGain(s, stat, base);
  if (/scrim|latih|latihan|grind|push rank|ranked|rank/.test(t)) return { d: { mekanik: tg('mekanik', 3), makro: tg('makro', 2), energi: -18 }, text: `GM: "${text}". Lu tenggelam dalam latihan. Tangan & otak makin tajam.` };
  if (/hero|pool|lab|custom|belajar/.test(t)) return { d: { heroPool: tg('heroPool', 4), energi: -12 }, text: `GM: "${text}". Custom room jadi rumah kedua lu minggu ini.` };
  if (/vod|review|analis|draft|nonton/.test(t)) return { d: { makro: tg('makro', 4), energi: -6 }, text: `GM: "${text}". Lu ngebedah replay frame per frame.` };
  if (/tidur|istirahat|libur|healing|jalan|liburan|santai/.test(t)) return { d: { energi: 35, mental: 3 }, text: `GM: "${text}". Badan & kepala lu dapet jeda yang dibutuhkan.` };
  if (/konten|live|stream|tiktok|upload|youtube/.test(t)) return { d: { popularitas: 3, uang: 50000 + s.stats.popularitas * 5000, energi: -10, coachTrust: -1 }, text: `GM: "${text}". Algoritma lagi baik sama lu.` };
  if (/coach|pelatih|ngobrol|diskusi|minta main|line ?up/.test(t)) return s.team ? { d: { coachTrust: s.stats.makro >= 60 ? 4 : 1, mental: 1 }, text: `GM: "${text}". ${coach(s)} dengerin. "Buktiin di scrim," katanya.` } : { d: { makro: 1 }, text: 'GM: Lu belum punya coach. Tapi lu ngobrol sama analis komunitas, lumayan.' };
  if (/taunt|psywar|nyindir|trash|sindir/.test(t)) return { d: { popularitas: 4, mental: -2, coachTrust: -2 }, flags: { taunt: 1 }, text: `GM: "${text}". Klip psywar lu viral. Tekanan pertandingan berikutnya naik.` };
  if (/makan|nongkrong|warkop|mabar|temen/.test(t)) return { d: { mental: 3, makro: 1, uang: -30000 }, text: `GM: "${text}". Tawa bareng temen itu obat paling murah.` };
  if (/ortu|ibu|bapak|keluarga|pulang|mama|papa/.test(t)) return { d: { mental: 5, energi: 10 }, text: `GM: "${text}". Keluarga selalu jadi tempat pulang.` };
  if (/olahraga|gym|lari|jogging|push up/.test(t)) return { d: { energi: 10, mental: 2 }, text: `GM: "${text}". Badan seger, fokus makin lama.` };
  if (/joki/.test(t)) { s.counters.joki++; return { d: { uang: 400000, energi: -15 }, text: 'GM: Lu ambil joki lagi. Duit masuk... jejak digital juga.' }; }
  return { d: { mental: 1 }, text: `GM: "${text}". Lu ngelakuin itu. Nggak banyak yang berubah, tapi lu ngerasa lebih yakin sama jalan lu.` };
}

// ====================== NETIZEN ======================
const POS = ['{ign} mekanik dewa 🔥🔥', 'gila {hero} nya {ign} 😭', 'calon MPL ini mah', 'MVP no debat', 'ini baru {role} beneran', 'udah, kontrak 5 tahun aja', 'tangan dia pake apa sih', 'merinding liat {ign} war', 'bocil warkop jadi bintang 🥹', 'akhirnya ada {role} yang ngerti rotasi'];
const NEG = ['{ign} camat 💀', 'farewell aja lah', 'balikin ke tarkam', 'beban tim no debat', 'katanya pro, kok gitu', 'coach, cadangin {ign}', 'mekanik doang makro nol', 'karbitan', 'ini main apa nyari Wi-Fi', 'retri aja gagal, gimana mau MPL'];
const NEU = ['nonton sambil makan seblak', 'yang penting turtle', 'skin {hero} nya bagus juga', 'caster nya hype parah', 'kapan kopdar bang {ign}', 'pantengin terus', 'ada yang nonton dari kelas?', 'aku support dari {kota}!'];

export function netizen(s, rng, mood = 'neu', n = 3) {
  const map = { pos: POS, neg: NEG, neu: NEU };
  const out = [];
  for (let i = 0; i < n; i++) {
    const m = mood === 'mix' ? rng.pick(['pos', 'neg', 'neu']) : (rng() < 0.75 ? mood : 'neu');
    const t = rng.pick(map[m]).replaceAll('{ign}', s.player.ign).replaceAll('{hero}', rng.pick(s.player.heroes)).replaceAll('{role}', ROLES[s.player.role].short).replaceAll('{kota}', s.player.kota);
    out.push({ user: '@' + rng.pick(NETIZEN_HANDLES), text: t, mood: m });
  }
  return out;
}
