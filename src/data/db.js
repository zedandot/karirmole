// =====================================================================
// DATABASE RESMI SKENA MLBB (ERA 2026/2027): sumber dari prompt desain user.
// ATURAN: jangan tambah tim MPL/MDL/internasional atau pemain pro fiktif.
// Nama fiktif HANYA boleh untuk lawan tarkam/warkop & NPC non-pro.
// =====================================================================

export const MPL_VENUE = 'XO Hall, Tanjung Duren, Jakarta Barat';
export const MPL_BASE_SEASON = 18; // roster basis
export const MDL_BASE_SEASON = 14;

// Roster MPL ID Season 18. Slot dengan dua nama = rotasi (dua-duanya pemain asli).
export const MPL_TEAMS = [
  { id: 'TLID', name: 'Team Liquid ID', short: 'TLID', color: '#1b3f8f', accent: '#7fd3ff',
    roster: { EXP: ['Aran'], JG: ['Kevinn'], MID: ['Drichel', 'Anaver'], GOLD: ['Kyou', 'Keven'], ROAM: ['Lyoni'] },
    coach: 'Honjaw', asst: 'Facehugger' },
  { id: 'NAVI', name: 'NAVI (Natus Vincere)', short: 'NAVI', color: '#1a1a1a', accent: '#ffe600',
    roster: { EXP: ['Karss', 'Febb'], JG: ['Andoryuu', 'Joshua'], MID: ['Jiizee'], GOLD: ['Zeonn'], ROAM: ['Aphro'] },
    coach: 'Ynot', asst: 'Jacklee' },
  { id: 'AE', name: 'Alter Ego', short: 'AE', color: '#2b2b2b', accent: '#ff3b3b',
    roster: { EXP: ['Nino'], JG: ['Affan', 'Reyy'], MID: ['Dalvin'], GOLD: ['Dingarai'], ROAM: ['Alexander'] },
    coach: 'Xepher', asst: 'Styx' },
  { id: 'BTR', name: 'Bigetron by Vitality', short: 'BTR', color: '#c4161c', accent: '#ffd23f',
    roster: { EXP: ['Shogun'], JG: ['Nnael'], MID: ['Moreno'], GOLD: ['Emann'], ROAM: ['Finn'] },
    sub: ['Miguel'], coach: null, asst: null },
  { id: 'EVOS', name: 'EVOS', short: 'EVOS', color: '#0d47a1', accent: '#4fc3f7',
    roster: { EXP: ['Rendyy', 'Vell'], JG: ['Alberttt'], MID: ['DrianW'], GOLD: ['Erlan'], ROAM: ['Muezza'] },
    coach: 'Aldo', asst: 'Bravo' },
  { id: 'ONIC', name: 'ONIC Esports', short: 'ONIC', color: '#f9c80e', accent: '#00bcd4',
    roster: { EXP: ['Lutpi'], JG: ['Kairi'], MID: ['SANZ'], GOLD: ['Kelra'], ROAM: ['Kiboy', 'Ssamuel'] },
    coach: 'CW', asst: 'Baloyskie' },
  { id: 'DEWA', name: 'Dewa United Esports', short: 'DEWA', color: '#2d2a7a', accent: '#f5b700',
    roster: { EXP: ['Qinn'], JG: ['Kayn'], MID: ['Octa'], GOLD: ['Maybee'], ROAM: ['Kesu'] },
    coach: 'Right', asst: 'Link' },
  { id: 'RRQ', name: 'RRQ Hoshi', short: 'RRQ', color: '#e65100', accent: '#ffcc80',
    roster: { EXP: ['Lynch'], JG: ['Demonkite'], MID: ['Rinz', 'Clayyy'], GOLD: ['Arthur', 'Kuroky'], ROAM: ['Idok'] },
    coach: 'Adi', asst: 'Caleb' },
  { id: 'GEEK', name: 'Geek Fam', short: 'GEEK', color: '#4a148c', accent: '#ea80fc',
    roster: { EXP: ['Marcel'], JG: ['Nazara'], MID: ['Aboy'], GOLD: ['Kennzyskie'], ROAM: ['AudyTzy'] },
    coach: 'Erpang', asst: 'Vivy' },
];

// MDL ID Season 14. Roster MDL TIDAK dicantumkan di database → rekan setim
// di MDL disebut berdasarkan role (tanpa nama) supaya tidak mengarang pemain pro.
export const MDL_TEAMS = [
  { name: 'Bigetron Academy', parent: 'BTR', note: 'Juara MDL S14' },
  { name: 'EVOS Icon', parent: 'EVOS', note: 'Runner-up MDL S14' },
  { name: 'NAVI Junior', parent: 'NAVI' },
  { name: 'ONIC Prime', parent: 'ONIC' },
  { name: 'Team Liquid Academy ID', parent: 'TLID' },
  { name: 'Alter Ego X', parent: 'AE' },
  { name: 'RRQ Sena', parent: 'RRQ' },
  { name: 'Dewa United Heka', parent: 'DEWA' },
  { name: 'Geek Fam ID Jr.', parent: 'GEEK' },
  { name: 'VL Team', parent: null },
  { name: 'Kagendra', parent: null },
  { name: 'Cosmic Frogs', parent: null },
  { name: 'Vesakha Esports', parent: null },
  { name: 'Ixon TRB', parent: null },
  { name: 'Shadow Esports', parent: null },
  { name: 'ONIC Pertiwi', parent: null },
];

export const M8_INDONESIA = ['Bigetron by Vitality', 'NAVI'];

export const INTL_TEAMS = [
  { name: 'Aurora Gaming PH', region: 'Filipina', flag: 'PH' },
  { name: 'Team Falcons PH', region: 'Filipina', flag: 'PH' },
  { name: 'Selangor Red Giants', region: 'Malaysia', flag: 'MY' },
  { name: 'Team Rey', region: 'Malaysia', flag: 'MY' },
  { name: 'Falcon Esports', region: 'Myanmar', flag: 'MM' },
  { name: 'Vigor Apex', region: 'Kamboja', flag: 'KH' },
  { name: 'The MongolZ', region: 'Mongolia', flag: 'MN' },
  { name: 'Aurora Gaming', region: 'Turki', flag: 'TR' },
  { name: 'FUT Esports', region: 'Turki', flag: 'TR' },
  { name: 'Team Spirit', region: 'EECA', flag: 'EECA' },
  { name: 'Team Yandex', region: 'EECA', flag: 'EECA' },
  { name: 'Team Falcons', region: 'MENA', flag: 'MENA' },
  { name: 'DreamMax Esports', region: 'Brasil', flag: 'BR' },
];

export const NATIONAL_TEAMS = ['Timnas Filipina', 'Timnas Malaysia', 'Timnas Kamboja', 'Timnas Myanmar', 'Timnas Vietnam', 'Timnas Singapura'];

export const ROLES = {
  EXP: { label: 'EXP Lane', short: 'EXP', icon: '🛡️' },
  JG: { label: 'Jungler', short: 'JG', icon: '🗡️' },
  MID: { label: 'Mid Lane', short: 'Mid', icon: '🔮' },
  GOLD: { label: 'Gold Lane', short: 'Gold', icon: '🏹' },
  ROAM: { label: 'Roamer', short: 'Roam', icon: '🧭' },
};

export const HEROES = {
  EXP: ['Yu Zhong', 'Esmeralda', 'Paquito', 'Terizla', 'Edith', 'Gloo', 'Cici', 'Lapu-Lapu', 'Phoveus', 'Uranus', 'X.Borg', 'Fredrinn', 'Arlott', 'Ruby', 'Thamuz', 'Masha', 'Dyrroth', 'Sora', 'Lukas', 'Khaleed', 'Benedetta', 'Silvanna', 'Chou', 'Guinevere', 'Badang'],
  JG: ['Ling', 'Fanny', 'Lancelot', 'Hayabusa', 'Joy', 'Nolan', 'Fredrinn', 'Baxia', 'Barats', 'Akai', 'Martis', 'Aamon', 'Karina', 'Yi Sun-shin', 'Julian', 'Suyou', 'Roger', 'Leomord', 'Hanzo', 'Gusion', 'Aulus', 'Harith', 'Saber'],
  MID: ['Valentina', 'Yve', 'Pharsa', 'Kagura', 'Lunox', 'Xavier', 'Novaria', 'Luo Yi', 'Faramis', 'Cecilion', 'Lylia', 'Zhuxin', 'Valir', 'Vexana', 'Kadita', 'Harley', "Chang'e", 'Selena', 'Vale', 'Zetian', 'Aurora', 'Eudora', 'Nana'],
  GOLD: ['Claude', 'Brody', 'Karrie', 'Moskov', 'Harith', 'Beatrix', 'Wanwan', 'Bruno', 'Natan', 'Melissa', 'Irithel', 'Ixia', 'Popol and Kupa', 'Granger', 'Lesley', 'Kimmy', 'Obsidia', 'Hanabi', 'Clint', 'Edith', 'Roger', 'Miya'],
  ROAM: ['Chip', 'Mathilda', 'Franco', 'Tigreal', 'Khufra', 'Atlas', 'Hylos', 'Kalea', 'Angela', 'Estes', 'Rafaela', 'Floryn', 'Minotaur', 'Gatotkaca', 'Grock', 'Johnson', 'Belerick', 'Lolita', 'Diggie', 'Kaja', 'Carmilla', 'Marcel', 'Baxia'],
};

export const CITIES = ['Jakarta', 'Bekasi', 'Depok', 'Tangerang', 'Bogor', 'Bandung', 'Cirebon', 'Semarang', 'Solo', 'Yogyakarta', 'Surabaya', 'Malang', 'Medan', 'Palembang', 'Pekanbaru', 'Padang', 'Lampung', 'Pontianak', 'Balikpapan', 'Samarinda', 'Banjarmasin', 'Makassar', 'Manado', 'Denpasar', 'Mataram', 'Kupang', 'Ambon', 'Jayapura'];

export const BACKGROUNDS = {
  warkop: {
    label: 'Anak Warkop / Tarkam',
    desc: 'Besar di warkop, mental baja dari turnamen 50 ribuan. Makro dapet, HP kentang.',
    stats: { mekanik: 42, makro: 46, heroPool: 34, mental: 56, popularitas: 6 },
    uang: 150000, device: 0, rank: 'Mythic', stars: 10,
  },
  joki: {
    label: 'Penjoki Rank Immortal',
    desc: 'Tangan dingin, hero pool luas, duit lumayan. Tapi joki itu melanggar ToS (bom waktu buat karir pro).',
    stats: { mekanik: 56, makro: 38, heroPool: 48, mental: 38, popularitas: 10 },
    uang: 650000, device: 1, rank: 'Mythical Glory', stars: 60,
  },
  streamer: {
    label: 'Streamer TikTok Jago Mekanik',
    desc: 'Montage savage viral, follower banyak. Makro masih "mekanik doang", siap di-roasting netizen.',
    stats: { mekanik: 50, makro: 34, heroPool: 38, mental: 42, popularitas: 34 },
    uang: 380000, device: 1, rank: 'Mythical Honor', stars: 30,
  },
};

export const DEVICES = [
  { name: 'HP Kentang', mult: 0.8, price: 0 },
  { name: 'HP Mid-range', mult: 1.0, price: 3000000 },
  { name: 'HP Gaming Flagship', mult: 1.2, price: 9000000 },
];

export const RANKS = ['Epic', 'Legend', 'Mythic', 'Mythical Honor', 'Mythical Glory', 'Mythical Immortal'];

// Lawan fiktif: DIIZINKAN hanya untuk turnamen warkop/tarkam/komunitas.
export const TARKAM_TEAMS = [
  'Warkop Barokah Esports', 'Bocil Kematian', 'Kosan 7 Gaming', 'RT 05 Squad', 'Angkringan Mas Joko',
  'Gajah Mungkur ID', 'Pecel Lele Esports', 'Tim Ronda Malam', 'Anak Rantau FC', 'Mie Ayam Gaming',
  'Karang Taruna Esports', 'Tongkrongan Gang 3', 'Sinyal Hilang Esports', 'Kopi Susu Squad', 'Biawak Esports',
  'Bengkel Bang Udin', 'Laundry Kilat Esports', 'Jamet Kuproy Gaming', 'Satu Server Satu Rasa', 'Es Teh Jumbo Esports',
];

export const TOURNEYS_LOCAL = [
  'Turnamen Warkop Barokah Cup', 'Tarkam 17-an Karang Taruna', 'Piala Lurah Esports', 'Turnamen Mabar Kecamatan',
  'Kopdar Cup Komunitas MLBB', 'Turnamen Ramadan Ngabuburit', 'Piala Konter Pulsa Jaya',
];

export const NETIZEN_HANDLES = [
  'bocilmythic99', 'kangturtle', 'mpl_enjoyer', 'retri_gagal', 'mamah_mabar', 'anaklord', 'savage_hunter', 'warkopgaming',
  'gold_lane_sabar', 'roamer_tersakiti', 'jg_tukang_farm', 'netizen_maha_benar', 'ultras_mpl', 'caster_wannabe',
  'sinyal_merah', 'ml_tiap_hari', 'kapten_bar_bar', 'sultan_skin', 'emblem_full', 'lordstealer', 'coach_sofa', 'ngopi_mabar',
];

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function mplTeamByName(name) {
  return MPL_TEAMS.find(t => t.name === name || t.id === name || t.short === name);
}
export function mdlTeamByName(name) {
  return MDL_TEAMS.find(t => t.name === name);
}
export function academyOf(mplId) {
  return MDL_TEAMS.find(t => t.parent === mplId);
}
