// Open-World Indonesian Esports Life-Sim Catalogs:
// - 4-slot daily time cycle (Pagi / Siang / Sore / Malam)
// - 5 walkable hub zones connected by GoMole Ojol / KRL
// - Toko Gadget esports gear (Finger Sleeve, Cooling Fan, IEM, Ring Light)
// - Secret Legend passive skills (Retri Anti-Indomaret, Insting Roamer)
// - Relationship / Affinity cast (Ibu, Teammate Chemistry, original Indo BA/Streamer/Podcast host)
// - 16-bit Pixel CG milestone gallery

export const TIME_SLOTS = [
  { id: 0, key: 'pagi', label: 'PAGI', clock: '08:30', hint: 'Segar buat istirahat, sarapan & push rank pagi.' },
  { id: 1, key: 'siang', label: 'SIANG', clock: '13:30', hint: 'Jam scrim tim pro & toko gadget mall lagi buka penuh.' },
  { id: 2, key: 'sore', label: 'SORE', clock: '17:30', hint: 'Senja warkop & jam nongkrong santai di kafe mall.' },
  { id: 3, key: 'malam', label: 'MALAM', clock: '21:30', hint: 'Live streaming ramai, tarkam malam & NPC Legenda muncul di Warkop!' },
];

export const ZONES = [
  {
    id: 'kosan',
    name: 'Kamar Kosan',
    short: 'KOSAN',
    fare: 0,
    transport: 'Jalan Kaki',
    desc: 'Markas awal. Tidur pulihin energi & hapus ngantuk, Live Streaming malam, dan pajang piala di Trophy Room.',
    bestTime: 'Pagi / Malam',
  },
  {
    id: 'warkop',
    name: 'Warkop Barokah',
    short: 'WARKOP',
    fare: 0,
    transport: 'Jalan Kaki',
    desc: 'Tongkrongan mabar, daftar tarkam, jajan kopi/mie Bang Maman, dan spot cameo Legenda di malam hari.',
    bestTime: 'Sore / Malam',
  },
  {
    id: 'mall',
    name: 'Roxy Tech & Mall',
    short: 'MALL',
    fare: 15000,
    transport: 'Ojol GoMole',
    desc: 'Toko Gadget buat upgrade HP & beli Finger Sleeve/Cooler, plus Kafe tempat hangout bareng Nadia & Rhea.',
    bestTime: 'Siang / Sore',
  },
  {
    id: 'gh',
    name: 'Gaming House Tim',
    short: 'GH TIM',
    fare: 18000,
    transport: 'Ojol GoMole',
    desc: 'Markas resmi tim MDL/MPL. Ruang scrim, evaluasi Coach, dan ruang santai buat naikin Chemistry Teammate.',
    bestTime: 'Siang / Sore',
    requiresTeam: true,
  },
  {
    id: 'backstage',
    name: 'Backstage & Lobi XO Hall',
    short: 'XO HALL',
    fare: 25000,
    transport: 'KRL + Ojol',
    desc: 'Lobi & backstage venue MPL ID S18 Tanjung Duren. Fan Meet, wawancara media, dan ketemu rival pro!',
    bestTime: 'Siang / Malam',
    requiresStageAccess: true,
  },
];

export const ESPORTS_GEAR = [
  {
    id: 'finger_sleeve',
    name: 'Finger Sleeve Pro',
    price: 85000,
    desc: 'Layar anti keset & keringat. Jempol makin licin buat fast hand.',
    mods: [{ stat: 'mekanik', value: 2 }],
    tag: '+2 MEK',
  },
  {
    id: 'cooling_fan',
    name: 'Kipas Pendingin Peltier',
    price: 320000,
    desc: 'Suhu HP stabil di 32 derajat. Nol frame drop pas war Lord menit 20.',
    mods: [{ stat: 'mental', value: 2 }],
    tag: '+2 MNT',
  },
  {
    id: 'iem_pro',
    name: 'Earphone IEM Stage',
    price: 550000,
    desc: 'Step jungle dan suara skill lawan di bush terdengar bening.',
    mods: [{ stat: 'makro', value: 2 }],
    tag: '+2 MAK',
  },
  {
    id: 'ring_light',
    name: 'Ring Light & Mic Stream',
    price: 450000,
    desc: 'Setup konten kosan makin kinclong. Bonus donasi & viewers saat Live Streaming.',
    mods: [{ stat: 'popularitas', value: 2 }],
    tag: '+2 POP + STREAM',
  },
];

export const PASSIVES_META = {
  retri_anti_indomaret: {
    id: 'retri_anti_indomaret',
    name: 'Retri Anti-Indomaret',
    teacher: 'Bang Rian "KingRetri"',
    desc: 'Zona emas Retribution saat kontes Lord 28% lebih lebar. Anti dicolong pas detik terakhir!',
  },
  insting_roamer: {
    id: 'insting_roamer',
    name: 'Insting Rotasi Legenda',
    teacher: 'Bang Rian "KingRetri"',
    desc: 'Peluang sukses semua keputusan Makro dan rotasi Turtle/Lord bertambah +5%.',
  },
};

// Karakter relasi (Ibu & Teammate Chemistry + 3 karakter orisinal fiktif skena Indo)
export const RELATIONS_META = [
  {
    id: 'ibu',
    name: 'Ibu (Orang Tua)',
    role: 'Keluarga',
    portraitId: 'ibu',
    desc: 'Awalnya masih ragu lu serius di esports. Kirim sebagian hadiah & jaga prestasi buat dapet restu penuh.',
    perk: 'Level 3+ (60): Buff Restu Orang Tua (+2 Mental permanen & Ibu datang nonton di XO Hall).',
  },
  {
    id: 'teammate',
    name: 'Chemistry Squad',
    role: 'Rekan Tim',
    portraitId: 'mate',
    desc: 'Kekompakan bareng rekan setim di luar jam scrim. Ajak makan bareng atau mabar santai di GH/Warkop.',
    perk: 'Level 3+ (60): Buff Komunikasi Tim (+2 Makro permanen & sinergi war).',
  },
  {
    id: 'nadia',
    name: 'Nadia',
    role: 'BA & Host Panggung',
    portraitId: 'nadia',
    desc: 'Host ceria & Brand Ambassador skena lokal. Sering nongkrong di Kafe Mall & Backstage XO Hall.',
    perk: 'Level 3+ (50): Buff "Dilihat Ayang" (+4 Mekanik & +4 Mental saat tanding + CG Spesial).',
  },
  {
    id: 'rhea',
    name: 'Rhea',
    role: 'Streamer & Pro Creator',
    portraitId: 'rhea',
    desc: 'Streamer mekanik tinggi yang suka kolab live malam & cari kopi di Kafe Mall.',
    perk: 'Level 3+ (50): Buff "Dilihat Ayang" (+4 Mekanik & +4 Mental + bonus penonton Live Stream).',
  },
  {
    id: 'dimas',
    name: 'Bang Dimas',
    role: 'Host PodSkena',
    portraitId: 'dimas',
    desc: 'Host podcast esports paling rame. Undang lu bahas drama transfer & psywar saat Popularitas naik.',
    perk: 'Level 2+ (35): Undangan eksklusif Podcast Skena (+Popularitas & sorotan media).',
  },
];

export const CG_GALLERY = {
  cg_ibu_xohall: {
    id: 'cg_ibu_xohall',
    title: 'Restu di Tribun XO Hall',
    caption: 'Ibu tersenyum bangga di barisan penonton XO Hall sambil bawa spanduk kecil bertuliskan nama IGN kamu.',
    rel: 'ibu',
  },
  cg_nadia_cafe: {
    id: 'cg_nadia_cafe',
    title: 'Kopi Senja Bareng Nadia',
    caption: 'Sore hangat di Kafe Mall. Nadia tertawa sambil janji bakal datang langsung ke barisan depan pas kamu naik panggung.',
    rel: 'nadia',
  },
  cg_rhea_stream: {
    id: 'cg_rhea_stream',
    title: 'Kolab Live Tengah Malam Bareng Rhea',
    caption: 'Cahaya ring light neon, ribuan viewers nge-spam emote, dan chemistry duet mabar yang langsung masuk FYP TikTok.',
    rel: 'rhea',
  },
  cg_podcast: {
    id: 'cg_podcast',
    title: 'Bintang Tamu PodSkena',
    caption: 'Dua mikrofon studio, lampu neon hangat, dan potongan klip wawancara kamu langsung tembus ratusan ribu views.',
    rel: 'dimas',
  },
  cg_legenda: {
    id: 'cg_legenda',
    title: 'Ilmu Rahasia di Pinggir Warkop',
    caption: 'Segelas kopi hitam malam hari bersama Bang Rian "KingRetri" membuka insting objektif kelas turnamen dunia.',
    rel: 'legenda',
  },
};

export function gearById(id) {
  return ESPORTS_GEAR.find(g => g.id === id) || null;
}

export function zoneById(id) {
  return ZONES.find(z => z.id === id) || ZONES[0];
}

export function timeSlotInfo(slot) {
  const idx = ((Math.floor(Number(slot) || 0) % 4) + 4) % 4;
  return TIME_SLOTS[idx];
}

export function isZoneUnlocked(s, zoneId) {
  const z = zoneById(zoneId);
  if (!z) return false;
  if (z.requiresTeam) return !!s?.team;
  if (z.requiresStageAccess) {
    return !!s?.team || (s?.counters?.tarkamWins || 0) >= 1 || (s?.flags?.lenDone || 0) >= 1 || (s?.stats?.popularitas || 0) >= 35;
  }
  return true;
}

export function relationHearts(val) {
  const v = Math.max(0, Math.min(100, Number(val) || 0));
  if (v >= 85) return 5;
  if (v >= 65) return 4;
  if (v >= 50) return 3;
  if (v >= 30) return 2;
  if (v >= 15) return 1;
  return 0;
}

export function activeAyangName(s) {
  const rel = s?.relations || {};
  const n = rel.nadia || 0;
  const r = rel.rhea || 0;
  if (n < 50 && r < 50) return null;
  return n >= r ? 'Nadia' : 'Rhea';
}

export function initialChats(s) {
  const ign = s?.player?.ign || 'Nak';
  const firstName = (s?.player?.nama || '').trim().split(/\s+/)[0] || ign;
  return [
    {
      id: 'ibu_start',
      from: 'Ibu',
      portraitId: 'ibu',
      role: 'Orang Tua',
      week: 1,
      text: `Nak ${firstName}, jangan begadang main HP terus ya di kosan. Ibu masih khawatir soal masa depan kamu kalau cuma main game.`,
      replied: false,
      replies: [
        { label: 'Tenang Bu, aku buktiin lewat prestasi & hadiah!', delta: { mental: 1 }, rel: { ibu: 8 }, replyText: 'Ibu: "Ya sudah, yang penting jangan lupa makan dan istirahat ya Nak."' },
        { label: 'Doain aja Bu, tahun ini aku tembus MDL!', delta: { form: 1 }, rel: { ibu: 5 }, replyText: 'Ibu: "Ibu selalu doain yang terbaik, asal kamu serius dan disiplin."' },
      ],
    },
    {
      id: 'doni_start',
      from: 'Doni (Warkop)',
      portraitId: 'doni',
      role: 'Teman Squad',
      week: 1,
      text: `Bro ${ign}! Kapan-kapan mampir Mall Roxy beli Finger Sleeve biar makin gacor, atau malem nongkrong di Warkop. Katanya suka ada eks-pro legenda ngopi jam malem!`,
      replied: false,
      replies: [
        { label: 'Gas! Nanti malam gua merapat ke Warkop.', delta: { form: 1 }, rel: { teammate: 6 }, replyText: 'Doni: "Sip! Gua udah pesenin bangku deket colokan!"' },
      ],
    },
  ];
}
