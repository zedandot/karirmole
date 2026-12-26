import assert from 'node:assert/strict';
import { INTL_TEAMS, M8_INDONESIA, MDL_TEAMS, MPL_TEAMS, MPL_VENUE, ROLES } from '../src/data/db.js';
import { activeAyangName } from '../src/data/lifesim.js';
import { Career } from '../src/engine/career.js';
import { parseCustom } from '../src/engine/events.js';
import { createRng } from '../src/engine/rng.js';
import { SAVE_SLOTS, SAVE_VERSION, addRelation, addStars, advanceTime, applyDelta, buyConsumable, buyEsportsGear, buyWardrobeItem, deleteSave, deleteSlot, effectiveStats, equipAvatar, listSlots, loadGame, loadSlot, newGame, rating, replyPhoneChat, saveGame, sendMoneyToParents, sleepAtBase, travelToZone, unlockPassive } from '../src/engine/state.js';
import { addChem, addChemAll, avgChem, betweenGameChoices, chemOf, coachNameOf, mateReaction, postSeriesHandshake, resolveBetweenGame, rivalBoost, teamHuddle, teammatesOf } from '../src/engine/teamplay.js';

// Mock localStorage in Node
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

// 1. Database integrity (strictly matches 2026/2027 official prompt)
assert.equal(MPL_VENUE, 'XO Hall, Tanjung Duren, Jakarta Barat');
assert.equal(MPL_TEAMS.length, 9);
assert.equal(MDL_TEAMS.length, 16);
assert.deepEqual(M8_INDONESIA, ['Bigetron by Vitality', 'NAVI']);
assert.equal(INTL_TEAMS.length, 13);
for (const t of MPL_TEAMS) {
  for (const r of Object.keys(ROLES)) {
    assert.ok(Array.isArray(t.roster[r]) && t.roster[r].length >= 1, `${t.name} missing ${r}`);
  }
}

// 2. State, stats, rank progression & save-systems round-trip + corruption fallback
const s1 = newGame({ nama: 'Raka Pratama', ign: 'Kairo', umur: 17, kota: 'Bandung', role: 'JG', heroes: ['Ling', 'Fanny', 'Hayabusa'], background: 'warkop' });
assert.equal(s1.version, SAVE_VERSION);
assert.equal(s1.tier, 'publik');
applyDelta(s1, { mekanik: 200, mental: -500 });
assert.equal(s1.stats.mekanik, 99, 'stat upper clamp');
assert.equal(s1.stats.mental, 1, 'stat lower clamp');
addStars(s1, 300);
assert.equal(s1.rank, 'Mythical Immortal');

// Save round-trip + 3-slot isolation + backup fallback + newer version refusal
assert.equal(saveGame(s1, 1), true);
s1.week = 7;
assert.equal(saveGame(s1, 1), true); // week 0 is now in .bak
const s2 = newGame({ nama: 'Dimas', ign: 'Zeta', umur: 18, kota: 'Surabaya', role: 'MID', heroes: ['Pharsa', 'Kagura', 'Valentina'], background: 'streamer' });
s2.week = 3;
assert.equal(saveGame(s2, 2), true);
const slots3 = listSlots();
assert.equal(slots3.length, SAVE_SLOTS);
assert.equal(slots3[0].empty, false);
assert.equal(slots3[1].summary.ign, 'Zeta');
assert.equal(slots3[2].empty, true);
deleteSlot(2);
assert.equal(loadSlot(2), null);

const loaded = loadSlot(1);
assert.equal(loaded.week, 7);
store.set('karirmole.slot.1', '{"version":1,"corrupt');
const fallback = loadSlot(1);
assert.equal(fallback.week, 0, 'fell back to .bak on corrupted primary');
store.set('karirmole.slot.1', JSON.stringify({ version: SAVE_VERSION + 5 }));
store.delete('karirmole.slot.1.bak');
const newer = loadSlot(1);
assert.equal(newer?.error, 'newer', 'refuses save from newer build');

// Legacy single-save v1 -> v2 + Slot 1 migration check (save-systems Pattern 3)
store.clear();
const legacyV1 = {
  version: 1, rng: 42, week: 4,
  player: { nama: 'Raka', ign: 'Kairo', umur: 17, kota: 'Bandung', role: 'JG', heroes: ['Ling', 'Fanny', 'Hayabusa'], learned: [], background: 'warkop' },
  stats: { mekanik: 50, makro: 50, heroPool: 45, mental: 55, popularitas: 10 },
  energi: 80, form: 0, uang: 500000, device: 0, rank: 'Mythic', stars: 10, tier: 'publik',
};
store.set('karirmole.save', JSON.stringify(legacyV1));
const migrated = loadGame();
assert.equal(migrated.version, SAVE_VERSION, 'migrated v1 save to latest version');
assert.ok(migrated.player.avatar?.hair, 'migrated save has default pixel avatar');
assert.ok(Array.isArray(migrated.wardrobe?.owned), 'migrated save has starter wardrobe');

// RPG gear modifier stack reversibility check (rpg skill Pattern 1)
const basePop = effectiveStats(migrated).popularitas;
const buyRes = buyWardrobeItem(migrated, 'varsity_gang');
assert.equal(buyRes.ok, true, 'bought Jaket Varsity');
assert.equal(effectiveStats(migrated).popularitas, basePop + 2, 'equipping varsity adds +2 popularitas');
equipAvatar(migrated, { top: 'kaos_warkop' });
assert.equal(effectiveStats(migrated).popularitas, basePop, 'unequipping varsity returns exact base stat');

// Kantin consumable check
migrated.energi = 60;
const eatRes = buyConsumable(migrated, 'kopi_susu');
assert.equal(eatRes.ok, true, 'bought Kopi Susu');
assert.equal(migrated.energi, 72, 'Kopi Susu restored +12 energi');

// Open-World Life-Sim checks: Toko Gadget gear, Time/Sleep, Ojol travel, Relations/CG, MolePhone!
migrated.uang = 600000;
const baseMek = effectiveStats(migrated).mekanik;
const gearRes = buyEsportsGear(migrated, 'finger_sleeve');
assert.equal(gearRes.ok, true, 'bought Finger Sleeve Pro');
assert.equal(effectiveStats(migrated).mekanik, baseMek + 2, 'Finger Sleeve adds +2 Mekanik');

const trKosan = travelToZone(migrated, 'kosan');
assert.equal(trKosan.ok, true, 'traveled to Kamar Kosan');
assert.equal(migrated.zone, 'kosan');
const trMall = travelToZone(migrated, 'mall');
assert.equal(trMall.ok, true, 'traveled to Roxy Tech & Mall via Ojol');
assert.equal(migrated.zone, 'mall');

migrated.energi = 40;
migrated.timeSlot = 3; // Malam -> tidur bangun Pagi (0)
const slp = sleepAtBase(migrated);
assert.equal(slp.ok, true, 'sleep at kosan works');
assert.equal(migrated.timeSlot, 0, 'woke up Pagi');
assert.equal(migrated.energi, 100, 'energi restored to 100');
assert.equal(migrated.sleepDebt, 0, 'sleepDebt cleared');
// Sleeping during Pagi advances to Siang (1)
sleepAtBase(migrated);
assert.equal(migrated.timeSlot, 1, 'morning rest advances to Siang');

const relN = addRelation(migrated, 'nadia', 35);
assert.equal(relN.unlockedCg, 'cg_nadia_cafe', 'Nadia >= 50 unlocked CG');
assert.equal(activeAyangName(migrated), 'Nadia', 'Buff Dilihat Ayang active for Nadia');

const tfIbu = sendMoneyToParents(migrated, 100000);
assert.equal(tfIbu.ok, true, 'transfer to Ibu succeeded');
assert.ok(migrated.relations.ibu >= 45, 'Ibu affinity increased');

const repRes = replyPhoneChat(migrated, 'ibu_start', 0);
assert.equal(repRes.ok, true, 'replied to MoleChat message');
assert.equal(unlockPassive(migrated, 'retri_anti_indomaret'), true, 'unlocked Retri Anti-Indomaret passive');
deleteSave();

// 3. Offline custom parser check
const customRes = parseCustom(s1, 'Latihan retri & scrim bareng tim');
assert.ok(customRes.text && customRes.d);

// 3b. Teamplay & inter-team rivalry unit tests (real 2026/2027 ONIC Esports roster)
const tpState = newGame({ nama: 'Raka', ign: 'Kairo', umur: 18, kota: 'Bandung', role: 'JG', heroes: ['Ling', 'Fanny', 'Hayabusa'], background: 'warkop' });
tpState.team = { name: 'ONIC Esports', div: 'MPL', mplId: 'ONIC', parent: null, strength: 88, coachTrust: 50, salary: 15000000, contractSeasons: 2, starter: true, benchWeeks: 0, rivals: ['Kairi'], incumbent: 3, joined: 1 };
tpState.tier = 'mpl';
assert.equal(coachNameOf(tpState), 'Coach CW');
const onicMates = teammatesOf(tpState);
assert.equal(onicMates.length, 4);
assert.deepEqual(onicMates.map(m => m.name), ['Lutpi', 'SANZ', 'Kelra', 'Kiboy']);
const mdlCheck = { ...tpState, tier: 'mdl', team: { ...tpState.team, name: 'ONIC Prime', div: 'MDL', mplId: null, parent: 'ONIC' } };
assert.equal(coachNameOf(mdlCheck), 'Coach Akademi');
assert.deepEqual(teammatesOf(mdlCheck).map(m => m.name), ['Rekan EXP', 'Rekan Mid', 'Rekan Gold', 'Rekan Roam']);
const chemRes = addChem(tpState, 'SANZ', 25);
assert.equal(chemRes.after, 65);
assert.equal(chemRes.crossed, true, 'SANZ crossed 60 chemistry threshold');
addChemAll(tpState, 10);
assert.ok(avgChem(tpState) > 50);

const tpRng = createRng(tpState);
const tpIo = {
  changes: () => {},
  refresh: () => {},
  feed: () => {},
  present: async o => ({ index: o.tag === 'SALAMAN LAWAN' ? 1 : 0 }),
};
const huddleBoost = await teamHuddle(tpIo, tpState, tpRng, onicMates, { opp: 'RRQ Hoshi', stage: 'Regular Season' });
assert.ok(typeof huddleBoost === 'number' && huddleBoost > 0, 'teamHuddle returns positive boost');
const bgInfo = betweenGameChoices(1, false, onicMates, tpRng);
assert.equal(bgInfo.list.length, 3);
const bgRes = resolveBetweenGame(tpIo, tpState, tpRng, 0, bgInfo);
assert.ok(bgRes.boost > 0 && bgRes.note.length > 5);
assert.ok(mateReaction(onicMates, tpRng, true, true).length > 5);
await postSeriesHandshake(tpIo, tpState, tpRng, { opp: 'RRQ Hoshi' }, true, 'Demonkite', onicMates);
assert.equal(tpState.rivalry['RRQ Hoshi'], 1, 'psywar handshake persisted rivalry Lv.1');
assert.ok(rivalBoost(tpState, 'RRQ Hoshi') > 0, 'rivalBoost activates for heated rival');

// 4. Multi-week full career simulation (Publik -> Tarkam -> MDL -> MPL -> Intl)
const simState = newGame({ nama: 'Bima Saputra', ign: 'Vexx', umur: 17, kota: 'Jakarta', role: 'MID', heroes: ['Valentina', 'Kagura', 'Pharsa'], background: 'streamer' });
// Boost slightly to exercise upper tiers fast in headless check
simState.stats.mekanik = 74;
simState.stats.makro = 72;
simState.stats.heroPool = 68;
simState.stats.mental = 75;
simState.stats.popularitas = 58;
simState.uang = 5000000;

const scenesSeen = new Set();
let prompts = 0;
let reachedMDL = false;
let reachedMPL = false;
let reachedIntl = false;

const mockIo = {
  settings: { quickMatch: true, aiMode: false },
  world: {
    setScene: k => scenesSeen.add(k),
    mapMoment: () => {},
    shake: () => {},
    confetti: () => {},
  },
  audio: { play: () => {} },
  refresh: () => {},
  changes: () => {},
  toast: () => {},
  feed: () => {},
  news: () => {},
  thinking: () => {},
  showStandings: () => {},
  ending: async () => {},
  present: async o => {
    prompts++;
    if (simState.tier === 'mdl') reachedMDL = true;
    if (simState.tier === 'mpl') reachedMPL = true;
    if (simState.season?.kind === 'intl' || simState.season?.kind === 'timnas') reachedIntl = true;
    if (simState.week >= 90) {
      simState.ended = true;
      simState.ending = { title: 'Sim Cap', text: 'Done' };
    }
    const choices = o.choices || [{ label: 'Lanjut' }];
    // Prefer trial/contract/MPL/tarkam/scrim/accept choices
    const preferred = choices.findIndex(c => /Ikut trial|Tanda tangan|Call-up|Buyout|Pindah|Terima|Gas|Daftar turnamen|Scrim|Lab hero|Push rank/.test(c.label));
    if (preferred >= 0) return { index: preferred };
    return { index: 0 };
  },
};

const career = new Career(mockIo, simState);
await career.run();

assert.ok(prompts > 40, `expected >40 interactive prompts, got ${prompts}`);
assert.ok(scenesSeen.has('warkop'), 'visited warkop scene');
assert.ok(scenesSeen.has('map'), 'visited map scene');
assert.ok(reachedMDL, 'progressed to MDL');
assert.ok(reachedMPL, 'progressed to MPL');
assert.ok(scenesSeen.has('gh'), 'visited GH scene');
assert.ok(scenesSeen.has('stage'), 'visited MPL/MDL stage scene');

// RNG determinism sanity check
const rA = createRng({ rng: 12345 }), rB = createRng({ rng: 12345 });
assert.equal(rA.int(1, 1000), rB.int(1, 1000));

console.log(JSON.stringify({
  ok: true,
  prompts,
  weeks: simState.week,
  finalTier: simState.tier,
  finalTeam: simState.team?.name || null,
  finalRating: rating(simState),
  reachedMDL,
  reachedMPL,
  reachedIntl,
  trophies: simState.trophies,
  scenes: [...scenesSeen],
}, null, 2));
