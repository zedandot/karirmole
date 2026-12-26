import { BACKGROUNDS, DEVICES, HEROES, INTL_TEAMS, MDL_TEAMS, MONTHS, MPL_TEAMS, RANKS } from '../data/db.js';
import { ESPORTS_GEAR, gearById, initialChats, isZoneUnlocked, zoneById } from '../data/lifesim.js';
import { DEFAULT_AVATAR, STARTER_OWNED_IDS, consumableById, gearModifiers, itemById, normalizeAvatar } from '../data/wardrobe.js';
import { createRng } from './rng.js';

export const SAVE_VERSION = 3;
const SAVE_KEY = 'karirmole.save';
const SETTINGS_KEY = 'karirmole.settings';

export function ensureLifeSimState(d) {
  if (typeof d.timeSlot !== 'number' || !Number.isFinite(d.timeSlot)) d.timeSlot = 2; // Start sore senja di Warkop!
  if (!d.zone) d.zone = (d.tier === 'publik' || d.tier === 'free') ? 'warkop' : 'gh';
  if (typeof d.sleepDebt !== 'number') d.sleepDebt = 0;
  if (!Array.isArray(d.accessories)) d.accessories = [];
  if (!Array.isArray(d.passives)) d.passives = [];
  if (!d.relations || typeof d.relations !== 'object') {
    d.relations = { ibu: 35, teammate: 40, nadia: 20, rhea: 20, dimas: 15 };
  }
  if (!Array.isArray(d.cgUnlocked)) d.cgUnlocked = [];
  if (!Array.isArray(d.jerseysEarned)) d.jerseysEarned = d.team?.name ? [d.team.name] : [];
  if (typeof d.streamCount !== 'number') d.streamCount = 0;
  if (!d.persona) d.persona = 'netral';
  if (!d.teamChem || typeof d.teamChem !== 'object') d.teamChem = {};
  if (!d.rivalry || typeof d.rivalry !== 'object') d.rivalry = {};
  if (!d.phone || typeof d.phone !== 'object') {
    d.phone = {
      chats: initialChats(d),
      transactions: [{ w: d.week || 0, label: 'Modal awal', amount: d.uang || 0 }],
      unread: 2,
    };
  }
  if (!Array.isArray(d.phone.chats)) d.phone.chats = initialChats(d);
  if (!Array.isArray(d.phone.transactions)) d.phone.transactions = [];
  if (typeof d.phone.unread !== 'number') d.phone.unread = d.phone.chats.filter(c => !c.replied).length;
  return d;
}

const MIGRATIONS = {
  // v1 -> v2: add customizable 3D avatar & wardrobe inventory (save-systems Pattern 3)
  1: d => {
    d.player = d.player || {};
    d.player.avatar = normalizeAvatar(d.player.avatar || DEFAULT_AVATAR);
    d.wardrobe = d.wardrobe || { owned: STARTER_OWNED_IDS.slice() };
    if (!Array.isArray(d.wardrobe.owned)) d.wardrobe.owned = STARTER_OWNED_IDS.slice();
    for (const id of STARTER_OWNED_IDS) if (!d.wardrobe.owned.includes(id)) d.wardrobe.owned.push(id);
    return d;
  },
  // v2 -> v3: add Open-World Life-Sim state (4 time slots, zones, gear shop, relations, MolePhone, passives, CG)
  2: d => ensureLifeSimState(d),
};

export const STAT_LABEL = {
  mekanik: 'Mekanik', makro: 'Makro', heroPool: 'Hero Pool', mental: 'Mental', popularitas: 'Popularitas',
  energi: 'Energi', form: 'Form', coachTrust: 'Kepercayaan Coach', uang: 'Uang',
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function effectiveStats(s) {
  const base = s.stats;
  const mods = gearModifiers(s.player?.avatar);
  // Add owned esports gear accessories (pure modifier stack)
  if (Array.isArray(s.accessories)) {
    for (const id of s.accessories) {
      const g = gearById(id);
      if (!g?.mods) continue;
      for (const m of g.mods) if (m.stat in mods) mods[m.stat] += m.value;
    }
  }
  // Add active relation milestone buffs
  const rel = s.relations || {};
  if ((rel.ibu || 0) >= 60) mods.mental += 2;
  if ((rel.teammate || 0) >= 60) mods.makro += 2;
  return {
    mekanik: clamp(base.mekanik + mods.mekanik, 1, 99),
    makro: clamp(base.makro + mods.makro, 1, 99),
    heroPool: clamp(base.heroPool + mods.heroPool, 1, 99),
    mental: clamp(base.mental + mods.mental, 1, 99),
    popularitas: clamp(base.popularitas + mods.popularitas, 1, 99),
  };
}

export function rating(s) {
  const st = effectiveStats(s);
  return Math.round(st.mekanik * 0.38 + st.makro * 0.34 + st.heroPool * 0.13 + st.mental * 0.15);
}

export function newGame(bio) {
  const bg = BACKGROUNDS[bio.background];
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const av = normalizeAvatar(bio.avatar || DEFAULT_AVATAR);
  const owned = STARTER_OWNED_IDS.slice();
  for (const k of ['top', 'bottom', 'glasses', 'accessory']) {
    if (av[k] && !owned.includes(av[k])) owned.push(av[k]);
  }
  const s = {
    version: SAVE_VERSION,
    rng: seed,
    week: 0,
    weekDone: true,
    player: {
      nama: bio.nama, ign: bio.ign, umur: bio.umur, kota: bio.kota, role: bio.role,
      heroes: bio.heroes.slice(0, 3), learned: [], background: bio.background,
      avatar: av,
    },
    wardrobe: { owned },
    stats: { ...bg.stats },
    energi: 90, form: 0, uang: bg.uang, device: bg.device,
    rank: bg.rank, stars: bg.stars,
    tier: 'publik',
    team: null,
    season: null,
    phaseMax: 1,
    cooldown: { tarkam: 0, trial: 0, len: 0, konten: 0 },
    flags: {},
    counters: { joki: 0, tarkamWins: 0, tarkamPlayed: 0, mvp: 0, games: 0, wins: 0, mdlSeasons: 0, mplSeasons: 0, intl: 0, lastHalf: -1, weeksInTier: 0 },
    trophies: [],
    log: [],
    feed: [],
    news: [],
    world: { strength: {}, meta: {} },
    ended: false, ending: null,
  };
  // age tweak: lebih muda = mekanik tumbuh, lebih tua = makro sedikit lebih matang
  if (bio.umur >= 18) s.stats.makro += 3;
  if (bio.umur <= 16) s.stats.mental -= 3;

  const rng = createRng(s);
  // kekuatan tim per-save (variasi simulasi, bukan penilaian dunia nyata)
  for (const t of MPL_TEAMS) s.world.strength[t.name] = rng.int(77, 85);
  for (const t of MDL_TEAMS) s.world.strength[t.name] = t.parent ? rng.int(62, 70) : rng.int(57, 66);
  s.world.strength['Bigetron Academy'] += 2;
  s.world.strength['EVOS Icon'] += 1;
  for (const t of INTL_TEAMS) s.world.strength[t.name] = rng.int(76, 87);
  rollMeta(s, rng);
  ensureLifeSimState(s);
  return s;
}

export function rollMeta(s, rng) {
  for (const role of Object.keys(HEROES)) s.world.meta[role] = rng.sample(HEROES[role], 5);
}

export function rankLabel(s) {
  const idx = RANKS.indexOf(s.rank);
  if (s.rank === 'Mythical Immortal') return `${s.rank} ★${s.stars}`;
  return `${s.rank}${idx >= 2 ? ` ★${s.stars}` : ''}`;
}

export function addStars(s, n) {
  s.stars += n;
  const thresholds = { Mythic: 25, 'Mythical Honor': 50, 'Mythical Glory': 100 };
  while (thresholds[s.rank] && s.stars >= thresholds[s.rank]) {
    s.stars -= thresholds[s.rank];
    s.rank = RANKS[RANKS.indexOf(s.rank) + 1];
    if (s.rank === 'Mythical Immortal') { s.stars += 100; break; }
  }
  if (s.stars < 0) s.stars = 0;
}

// Terapkan delta, kembalikan daftar perubahan untuk toast UI.
export function applyDelta(s, d = {}) {
  const changes = [];
  for (const [k, v0] of Object.entries(d)) {
    const v = Math.round(v0);
    if (!v) continue;
    if (k in s.stats) {
      const before = s.stats[k];
      s.stats[k] = clamp(before + v, 1, 99);
      if (s.stats[k] !== before) changes.push({ k, v: s.stats[k] - before });
    } else if (k === 'energi') {
      const b = s.energi; s.energi = clamp(b + v, 0, 100); if (s.energi !== b) changes.push({ k, v: s.energi - b });
    } else if (k === 'form') {
      const b = s.form; s.form = clamp(b + v, -10, 10); if (s.form !== b) changes.push({ k, v: s.form - b });
    } else if (k === 'coachTrust') {
      if (!s.team) continue;
      const b = s.team.coachTrust; s.team.coachTrust = clamp(b + v, 0, 100);
      if (s.team.coachTrust !== b) changes.push({ k, v: s.team.coachTrust - b });
    } else if (k === 'uang') {
      s.uang += v; changes.push({ k, v });
    } else if (k === 'stars') {
      addStars(s, v); changes.push({ k, v });
    }
  }
  return changes;
}

// Gain latihan dengan diminishing return + multiplier device & energi.
export function trainGain(s, stat, base) {
  const cur = s.stats[stat];
  const dev = s.tier === 'publik' ? DEVICES[s.device].mult : 1.15; // GH punya device bagus
  const tired = s.energi < 25 ? 0.5 : s.energi < 50 ? 0.8 : 1;
  const youth = s.player.umur <= 19 ? 1.1 : s.player.umur >= 25 ? 0.85 : 1;
  const g = base * (1 - cur / 112) * dev * tired * youth;
  return Math.max(g > 0.35 ? 1 : 0, Math.round(g));
}

export function gameDate(s) {
  const d = new Date(2027, 0, 4); // Senin pertama Januari 2027
  d.setDate(d.getDate() + s.week * 7);
  return d;
}
export function dateLabel(s) {
  const d = gameDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function halfIndex(s) {
  const d = gameDate(s);
  return (d.getFullYear() - 2027) * 2 + (d.getMonth() >= 6 ? 1 : 0);
}

export function rupiah(n) {
  const neg = n < 0;
  const a = Math.abs(Math.round(n));
  let str;
  if (a >= 1e9) str = (a / 1e9).toFixed(1).replace('.0', '') + ' M';
  else if (a >= 1e6) str = (a / 1e6).toFixed(1).replace('.0', '') + ' jt';
  else if (a >= 1e3) str = Math.round(a / 1e3) + ' rb';
  else str = String(a);
  return (neg ? '-Rp ' : 'Rp ') + str;
}

export function tierLabel(s) {
  if (s.tier === 'publik') return 'Pemain Publik';
  if (s.tier === 'free') return 'Free Agent';
  if (!s.team) return '-';
  return `${s.team.name} • ${s.team.div}`;
}

export function contractLabel(s) {
  if (!s.team) return s.tier === 'publik' ? 'Belum dikontrak (cari duit dari joki/tarkam/konten)' : 'Tanpa kontrak';
  const st = s.team.starter ? 'Starter' : 'Cadangan';
  return `${st} • ${rupiah(s.team.salary)}/bln • sisa ${s.team.contractSeasons} season`;
}

export function equipAvatar(s, patch) {
  if (!s.wardrobe) s.wardrobe = { owned: STARTER_OWNED_IDS.slice() };
  const owned = new Set(s.wardrobe.owned);
  const next = { ...(s.player.avatar || DEFAULT_AVATAR) };
  for (const [k, val] of Object.entries(patch || {})) {
    if (k === 'top' || k === 'bottom' || k === 'glasses' || k === 'accessory') {
      const it = itemById(val);
      if (!it || (!it.starter && !owned.has(it.id))) continue;
    }
    next[k] = val;
  }
  s.player.avatar = normalizeAvatar(next);
  return s.player.avatar;
}

export function buyWardrobeItem(s, itemId) {
  const it = itemById(itemId);
  if (!it) return { ok: false, reason: 'Item tidak ditemukan.' };
  if (!s.wardrobe) s.wardrobe = { owned: STARTER_OWNED_IDS.slice() };
  if (s.wardrobe.owned.includes(it.id)) return { ok: false, reason: 'Sudah dimiliki.' };
  if (s.uang < it.price) return { ok: false, reason: 'Saldo belum cukup.' };
  s.uang -= it.price;
  s.wardrobe.owned.push(it.id);
  recordTransaction(s, `Beli ${it.label}`, -it.price);
  equipAvatar(s, { [it.slot]: it.id });
  return { ok: true, item: it, changes: [{ k: 'uang', v: -it.price }] };
}

export function buyConsumable(s, itemId) {
  const it = consumableById(itemId);
  if (!it) return { ok: false, reason: 'Menu tidak ditemukan.' };
  if (s.uang < it.price) return { ok: false, reason: 'Saldo belum cukup.' };
  recordTransaction(s, `Jajan ${it.label}`, -it.price);
  const changes = applyDelta(s, { ...it.delta, uang: -it.price });
  return { ok: true, item: it, changes };
}

export function buyNextDevice(s) {
  const next = DEVICES[s.device + 1];
  if (!next) return { ok: false, reason: 'Device sudah paling tinggi.' };
  if (s.uang < next.price) return { ok: false, reason: 'Saldo belum cukup.' };
  s.device++;
  recordTransaction(s, `Upgrade ${next.name}`, -next.price);
  const changes = applyDelta(s, { uang: -next.price });
  return { ok: true, device: next, changes };
}

// ---------- Open-World Life-Sim Actions (Time, Travel, Gear Shop, Relations, Phone) ----------
export function recordTransaction(s, label, amount) {
  ensureLifeSimState(s);
  if (!amount) return;
  s.phone.transactions.unshift({ w: s.week || 0, label, amount: Math.round(amount) });
  if (s.phone.transactions.length > 30) s.phone.transactions.pop();
}

export function advanceTime(s, steps = 1) {
  ensureLifeSimState(s);
  const prev = s.timeSlot;
  const raw = prev + steps;
  if (raw >= 4 && s.energi < 55) {
    s.sleepDebt = clamp((s.sleepDebt || 0) + 1, 0, 4);
  }
  s.timeSlot = ((raw % 4) + 4) % 4;
  return s.timeSlot;
}

export function sleepAtBase(s) {
  ensureLifeSimState(s);
  const hadDebt = s.sleepDebt > 0;
  const gainEn = Math.max(0, 100 - s.energi);
  let label;
  if (s.timeSlot === 0) {
    s.timeSlot = 1;
    label = 'Istirahat pagi sebentar! Energi 100%, waktu lanjut ke Siang.';
  } else if (s.timeSlot === 1) {
    s.timeSlot = 2;
    label = 'Tidur siang nyenyak! Energi 100%, sekarang sudah Sore.';
  } else {
    s.timeSlot = 0; // Bangun pagi segar!
    label = 'Tidur malam nyenyak! Bangun pagi segar, Energi 100%!';
  }
  s.sleepDebt = 0;
  const changes = applyDelta(s, { energi: gainEn || 10, form: hadDebt ? 1 : 0, mental: hadDebt ? 1 : 0 });
  return { ok: true, hadDebt, label, changes };
}

export function unlockCg(s, cgId) {
  ensureLifeSimState(s);
  if (!cgId || s.cgUnlocked.includes(cgId)) return false;
  s.cgUnlocked.push(cgId);
  return true;
}

export function unlockPassive(s, passiveId) {
  ensureLifeSimState(s);
  if (!passiveId || s.passives.includes(passiveId)) return false;
  s.passives.push(passiveId);
  return true;
}

export function addRelation(s, id, delta) {
  ensureLifeSimState(s);
  if (!(id in s.relations)) s.relations[id] = 0;
  const before = s.relations[id];
  const after = clamp(before + Math.round(delta), 0, 100);
  s.relations[id] = after;
  let unlockedCg = null;
  if (id === 'nadia' && after >= 50 && unlockCg(s, 'cg_nadia_cafe')) unlockedCg = 'cg_nadia_cafe';
  if (id === 'rhea' && after >= 50 && unlockCg(s, 'cg_rhea_stream')) unlockedCg = 'cg_rhea_stream';
  if (id === 'ibu' && after >= 70 && unlockCg(s, 'cg_ibu_xohall')) unlockedCg = 'cg_ibu_xohall';
  return { before, after, delta: after - before, unlockedCg };
}

export function pushPhoneChat(s, chat) {
  ensureLifeSimState(s);
  if (chat.id && s.phone.chats.some(c => c.id === chat.id)) return false;
  s.phone.chats.unshift({
    id: chat.id || `msg_${Date.now()}_${Math.floor(Math.random() * 999)}`,
    from: chat.from || 'Kontak',
    portraitId: chat.portraitId || 'scout',
    role: chat.role || 'Info',
    week: s.week || 1,
    text: chat.text || '',
    replied: !chat.replies?.length,
    replies: chat.replies || [],
    replyNote: '',
  });
  if (s.phone.chats.length > 24) s.phone.chats.pop();
  s.phone.unread = Math.min(99, (s.phone.unread || 0) + 1);
  return true;
}

export function replyPhoneChat(s, chatId, replyIdx) {
  ensureLifeSimState(s);
  const chat = s.phone.chats.find(c => c.id === chatId);
  if (!chat || chat.replied) return { ok: false };
  const rep = chat.replies?.[replyIdx];
  if (!rep) return { ok: false };
  chat.replied = true;
  chat.replyNote = rep.replyText || `Kamu: "${rep.label}"`;
  const changes = applyDelta(s, rep.delta || {});
  let unlockedCg = null;
  if (rep.rel) {
    for (const [k, v] of Object.entries(rep.rel)) {
      const rr = addRelation(s, k, v);
      if (rr.unlockedCg) unlockedCg = rr.unlockedCg;
    }
  }
  if (rep.flag) {
    s.flags[rep.flag] = 1;
    if (rep.flag === 'podcastDone' && unlockCg(s, 'cg_podcast')) unlockedCg = 'cg_podcast';
  }
  s.phone.unread = Math.max(0, s.phone.chats.filter(c => !c.replied).length);
  return { ok: true, chat, rep, changes, unlockedCg };
}

export function buyEsportsGear(s, gearId) {
  ensureLifeSimState(s);
  const g = gearById(gearId);
  if (!g) return { ok: false, reason: 'Aksesoris tidak ditemukan.' };
  if (s.accessories.includes(g.id)) return { ok: false, reason: 'Sudah dimiliki.' };
  if (s.uang < g.price) return { ok: false, reason: 'Saldo belum cukup.' };
  s.accessories.push(g.id);
  recordTransaction(s, `Beli ${g.name}`, -g.price);
  const changes = applyDelta(s, { uang: -g.price });
  return { ok: true, gear: g, changes };
}

export function travelToZone(s, zoneId) {
  ensureLifeSimState(s);
  const z = zoneById(zoneId);
  if (!z) return { ok: false, reason: 'Lokasi tidak ditemukan.' };
  if (!isZoneUnlocked(s, z.id)) {
    return { ok: false, reason: z.requiresTeam ? 'Tembus tim MDL/MPL dulu buat buka Gaming House.' : 'Menang 1x Tarkam atau naikkan Popularitas ke 35 buat akses Backstage XO Hall.' };
  }
  if (s.zone === z.id) return { ok: true, same: true, zone: z, changes: [] };
  if (s.uang < z.fare) return { ok: false, reason: `Saldo kurang buat ongkos ${z.transport} (${rupiah(z.fare)}).` };
  const changes = z.fare ? applyDelta(s, { uang: -z.fare }) : [];
  if (z.fare) recordTransaction(s, `${z.transport} ke ${z.name}`, -z.fare);
  s.zone = z.id;
  advanceTime(s, 1);
  return { ok: true, same: false, zone: z, changes };
}

export function sendMoneyToParents(s, amount = 100000) {
  ensureLifeSimState(s);
  if (s.uang < amount) return { ok: false, reason: 'Saldo belum cukup untuk transfer ke Ibu.' };
  const changes = applyDelta(s, { uang: -amount, mental: amount >= 500000 ? 3 : 2 });
  recordTransaction(s, 'Transfer ke Ibu (Orang Tua)', -amount);
  const relRes = addRelation(s, 'ibu', amount >= 500000 ? 18 : 10);
  pushPhoneChat(s, {
    id: `ibu_tf_${s.week}_${s.phone.transactions.length}`,
    from: 'Ibu',
    portraitId: 'ibu',
    role: 'Orang Tua',
    text: `Alhamdulillah Nak! Transfer ${rupiah(amount)} sudah masuk. Ibu bangga banget kamu mulai mandiri dari hasil kerja keras sendiri.`,
  });
  return { ok: true, changes, relRes };
}

export function recordTeamJersey(s, teamName) {
  ensureLifeSimState(s);
  if (teamName && !s.jerseysEarned.includes(teamName)) s.jerseysEarned.push(teamName);
}

export function log(s, text) {
  s.log.push({ w: s.week, t: text });
  if (s.log.length > 200) s.log.shift();
}

// ---------- Save system: 3-Slot Career Save + backup slot + legacy migration ----------
export const SAVE_SLOTS = 3;
const ACTIVE_SLOT_KEY = 'karirmole.activeSlot';

function slotKey(slot) {
  const n = clamp(Math.floor(Number(slot) || 1), 1, SAVE_SLOTS);
  return `karirmole.slot.${n}`;
}

function migrateLegacySingleSave() {
  try {
    const legacy = localStorage.getItem(SAVE_KEY);
    if (legacy && !localStorage.getItem(slotKey(1))) {
      localStorage.setItem(slotKey(1), legacy);
      localStorage.setItem(ACTIVE_SLOT_KEY, '1');
    }
  } catch {}
}

export function getActiveSlot() {
  migrateLegacySingleSave();
  try {
    const v = parseInt(localStorage.getItem(ACTIVE_SLOT_KEY) || '1', 10);
    return clamp(Number.isFinite(v) ? v : 1, 1, SAVE_SLOTS);
  } catch { return 1; }
}

export function setActiveSlot(slot) {
  const n = clamp(Math.floor(Number(slot) || 1), 1, SAVE_SLOTS);
  try { localStorage.setItem(ACTIVE_SLOT_KEY, String(n)); } catch {}
  return n;
}

export function saveGame(s, slot = getActiveSlot()) {
  try {
    const n = setActiveSlot(slot);
    const key = slotKey(n);
    const payload = { ...s, savedAt: Date.now() };
    const data = JSON.stringify(payload);
    const prev = localStorage.getItem(key);
    if (prev) localStorage.setItem(key + '.bak', prev);
    localStorage.setItem(key, data);
    // Keep legacy key mirrored for Slot 1 compatibility
    if (n === 1) localStorage.setItem(SAVE_KEY, data);
    return true;
  } catch (e) {
    console.warn('save gagal', e);
    return false;
  }
}

function parseSave(raw) {
  if (!raw) return null;
  try {
    let d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || !('version' in d)) return null;
    let v = Math.floor(Number(d.version));
    if (!Number.isFinite(v) || v < 1) return null;
    if (v > SAVE_VERSION) return { error: 'newer' };
    while (v < SAVE_VERSION) {
      const fn = MIGRATIONS[v];
      if (!fn) return null;
      d = fn(d);
      v++;
      d.version = v;
    }
    if (!d.player || !d.stats) return null;
    d.player.avatar = normalizeAvatar(d.player.avatar);
    ensureLifeSimState(d);
    return d;
  } catch { return null; }
}

export function loadSlot(slot) {
  migrateLegacySingleSave();
  const key = slotKey(slot);
  const main = parseSave(localStorage.getItem(key));
  if (main && !main.error) return main;
  const bak = parseSave(localStorage.getItem(key + '.bak'));
  if (bak && !bak.error) return bak;
  return main?.error ? main : null;
}

export function deleteSlot(slot) {
  const n = clamp(Math.floor(Number(slot) || 1), 1, SAVE_SLOTS);
  const key = slotKey(n);
  localStorage.removeItem(key);
  localStorage.removeItem(key + '.bak');
  if (n === 1) {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(SAVE_KEY + '.bak');
  }
}

export function listSlots() {
  migrateLegacySingleSave();
  const out = [];
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const s = loadSlot(i);
    const valid = !!s && !s.error;
    out.push({
      slot: i,
      empty: !valid,
      state: valid ? s : null,
      summary: valid ? {
        ign: s.player.ign,
        nama: s.player.nama,
        role: s.player.role,
        tier: tierLabel(s),
        ovr: rating(s),
        rank: rankLabel(s),
        week: s.week,
        date: dateLabel(s),
        uang: rupiah(s.uang),
        trophies: s.trophies?.length || 0,
        ended: !!s.ended,
        savedAt: s.savedAt || 0,
      } : null,
    });
  }
  return out;
}

export function firstEmptySlot() {
  const empty = listSlots().find(x => x.empty);
  return empty ? empty.slot : null;
}

export function loadGame() {
  const active = loadSlot(getActiveSlot());
  if (active && !active.error) return active;
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const s = loadSlot(i);
    if (s && !s.error) { setActiveSlot(i); return s; }
  }
  return active;
}
export function hasSave() { return listSlots().some(x => !x.empty && !x.summary.ended); }
export function deleteSave() { deleteSlot(getActiveSlot()); }

export const DEFAULT_SETTINGS = { audio: true, bloom: true, pixelMode: 'pixel', quality: 'high', textSpeed: 'fast', quickMatch: false, aiMode: false, aiKey: '', aiModel: 'gemini-2.5-flash' };
export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(st) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(st)); }
