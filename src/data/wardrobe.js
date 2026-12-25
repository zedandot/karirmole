// Wardrobe, 3D Avatar Customization & Distro Shop catalog.
// Follows rpg skill Pattern 1: gear bonuses are evaluated via a pure modifier stack,
// never mutating player base stats permanently.

export const SKIN_TONES = [
  { id: 'cerah', label: 'Cerah', hex: '#e5ba96' },
  { id: 'kuning', label: 'Kuning Langsat', hex: '#d7a272' },
  { id: 'sawo', label: 'Sawo Matang', hex: '#b6794c' },
  { id: 'coklat', label: 'Coklat Hangat', hex: '#8e5733' },
  { id: 'gelap', label: 'Gelap', hex: '#683d24' },
];

export const FACE_STYLES = [
  { id: 'fokus', label: 'Fokus Pro' },
  { id: 'santai', label: 'Santai' },
  { id: 'serius', label: 'Serius' },
  { id: 'senyum', label: 'Ceria' },
];

export const HAIR_STYLES = [
  { id: 'comma', label: 'Comma Hair' },
  { id: 'cepak', label: 'Cepak Fade' },
  { id: 'mullet', label: 'Mullet' },
  { id: 'undercut', label: 'Undercut' },
  { id: 'gondrong', label: 'Gondrong Ikat' },
  { id: 'keriting', label: 'Keriting' },
];

export const HAIR_COLORS = [
  { id: 'hitam', label: 'Hitam', hex: '#18181f' },
  { id: 'coklat', label: 'Coklat Tua', hex: '#3d251a' },
  { id: 'ash', label: 'Ash Grey', hex: '#8a93a2' },
  { id: 'pirang', label: 'Pirang', hex: '#d8b25a' },
  { id: 'merah', label: 'Merah Marun', hex: '#8f222a' },
  { id: 'biru', label: 'Biru Gelap', hex: '#224a84' },
];

export const TOP_COLORS = [
  { id: 'karbon', label: 'Karbon', hex: '#232836' },
  { id: 'putih', label: 'Alabaster', hex: '#ece8df' },
  { id: 'marun', label: 'Marun', hex: '#94242c' },
  { id: 'navy', label: 'Biru Navy', hex: '#1f4b85' },
  { id: 'hijau', label: 'Hijau Botol', hex: '#275c42' },
];

export const TOP_ITEMS = [
  { id: 'kaos_warkop', label: 'Kaos Warkop', price: 0, starter: true, mods: [] },
  { id: 'hoodie_lokal', label: 'Hoodie Lokal', price: 0, starter: true, mods: [] },
  { id: 'varsity_gang', label: 'Jaket Varsity', price: 350000, starter: false, mods: [{ stat: 'popularitas', value: 2 }] },
  { id: 'jaket_esport', label: 'Track Jacket Scrim', price: 650000, starter: false, mods: [{ stat: 'mental', value: 2 }] },
  { id: 'jersey_pro', label: 'Jersey Tim Pro', price: 0, starter: true, teamAdaptive: true, mods: [{ stat: 'mental', value: 1 }] },
];

export const BOTTOM_ITEMS = [
  { id: 'pendek_sandal', label: 'Celana Pendek + Sandal', price: 0, starter: true, mods: [] },
  { id: 'jogger_sneaker', label: 'Jogger + Sneakers', price: 0, starter: true, mods: [] },
  { id: 'cargo_street', label: 'Cargo + Street Shoes', price: 280000, starter: false, mods: [{ stat: 'popularitas', value: 1 }] },
  { id: 'track_pro', label: 'Training Pro Pants', price: 420000, starter: false, mods: [{ stat: 'mental', value: 1 }] },
];

export const GLASSES_ITEMS = [
  { id: 'none', label: 'Tanpa Kacamata', price: 0, starter: true, mods: [] },
  { id: 'kotak', label: 'Kacamata Kotak', price: 0, starter: true, mods: [] },
  { id: 'bulat', label: 'Kacamata Bulat', price: 0, starter: true, mods: [] },
  { id: 'gaming', label: 'Kacamata Anti-Blue', price: 250000, starter: false, mods: [{ stat: 'mekanik', value: 1 }] },
];

export const ACCESSORY_ITEMS = [
  { id: 'none', label: 'Polos', price: 0, starter: true, mods: [] },
  { id: 'headset_leher', label: 'Headset di Leher', price: 0, starter: true, mods: [] },
  { id: 'beanie', label: 'Beanie Kupluk', price: 150000, starter: false, mods: [{ stat: 'popularitas', value: 1 }] },
  { id: 'topi', label: 'Topi Baseball', price: 200000, starter: false, mods: [{ stat: 'mental', value: 1 }] },
];

export const CONSUMABLE_ITEMS = [
  { id: 'kopi_susu', label: 'Kopi Susu Warkop', price: 15000, desc: 'Energi +12', delta: { energi: 12 } },
  { id: 'indomie_telor', label: 'Indomie Telor Dobel', price: 25000, desc: 'Energi +20, Mental +1', delta: { energi: 20, mental: 1 } },
  { id: 'minuman_iso', label: 'Minuman Isotonik GH', price: 35000, desc: 'Energi +25, Form +1', delta: { energi: 25, form: 1 } },
];

export const ALL_EQUIP_ITEMS = [
  ...TOP_ITEMS.map(x => ({ ...x, slot: 'top' })),
  ...BOTTOM_ITEMS.map(x => ({ ...x, slot: 'bottom' })),
  ...GLASSES_ITEMS.map(x => ({ ...x, slot: 'glasses' })),
  ...ACCESSORY_ITEMS.map(x => ({ ...x, slot: 'accessory' })),
];

export const STARTER_OWNED_IDS = ALL_EQUIP_ITEMS.filter(x => x.starter).map(x => x.id);

export const DEFAULT_AVATAR = {
  skin: 'sawo',
  face: 'fokus',
  hair: 'comma',
  hairColor: 'hitam',
  top: 'hoodie_lokal',
  topColor: 'karbon',
  bottom: 'jogger_sneaker',
  glasses: 'none',
  accessory: 'headset_leher',
  jerseyNo: 7,
};

export function findColorHex(list, id, fallback) {
  return list.find(c => c.id === id)?.hex || fallback;
}

export function normalizeAvatar(raw = {}) {
  const av = { ...DEFAULT_AVATAR, ...(raw || {}) };
  if (!SKIN_TONES.some(x => x.id === av.skin)) av.skin = DEFAULT_AVATAR.skin;
  if (!FACE_STYLES.some(x => x.id === av.face)) av.face = DEFAULT_AVATAR.face;
  if (!HAIR_STYLES.some(x => x.id === av.hair)) av.hair = DEFAULT_AVATAR.hair;
  if (!HAIR_COLORS.some(x => x.id === av.hairColor)) av.hairColor = DEFAULT_AVATAR.hairColor;
  if (!TOP_ITEMS.some(x => x.id === av.top)) av.top = DEFAULT_AVATAR.top;
  if (!TOP_COLORS.some(x => x.id === av.topColor)) av.topColor = DEFAULT_AVATAR.topColor;
  if (!BOTTOM_ITEMS.some(x => x.id === av.bottom)) av.bottom = DEFAULT_AVATAR.bottom;
  if (!GLASSES_ITEMS.some(x => x.id === av.glasses)) av.glasses = DEFAULT_AVATAR.glasses;
  if (!ACCESSORY_ITEMS.some(x => x.id === av.accessory)) av.accessory = DEFAULT_AVATAR.accessory;
  const num = parseInt(av.jerseyNo, 10);
  av.jerseyNo = Number.isFinite(num) ? Math.max(1, Math.min(99, num)) : 7;
  return av;
}

export function randomAvatar(owned = STARTER_OWNED_IDS) {
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const ownedSet = new Set(owned);
  const avail = list => {
    const f = list.filter(x => ownedSet.has(x.id));
    return f.length ? f : list;
  };
  return normalizeAvatar({
    skin: pick(SKIN_TONES).id,
    face: pick(FACE_STYLES).id,
    hair: pick(HAIR_STYLES).id,
    hairColor: pick(HAIR_COLORS).id,
    top: pick(avail(TOP_ITEMS)).id,
    topColor: pick(TOP_COLORS).id,
    bottom: pick(avail(BOTTOM_ITEMS)).id,
    glasses: pick(avail(GLASSES_ITEMS)).id,
    accessory: pick(avail(ACCESSORY_ITEMS)).id,
    jerseyNo: 1 + Math.floor(Math.random() * 99),
  });
}

// Pure modifier stack (rpg skill Pattern 1): recomputes derived gear bonuses from equipped IDs.
export function gearModifiers(avatar) {
  const av = normalizeAvatar(avatar);
  const bonuses = { mekanik: 0, makro: 0, heroPool: 0, mental: 0, popularitas: 0 };
  const equippedIds = [av.top, av.bottom, av.glasses, av.accessory];
  for (const id of equippedIds) {
    const item = ALL_EQUIP_ITEMS.find(x => x.id === id);
    if (!item?.mods) continue;
    for (const m of item.mods) {
      if (m.stat in bonuses) bonuses[m.stat] += m.value;
    }
  }
  return bonuses;
}

export function itemById(id) {
  return ALL_EQUIP_ITEMS.find(x => x.id === id) || null;
}

export function consumableById(id) {
  return CONSUMABLE_ITEMS.find(x => x.id === id) || null;
}
