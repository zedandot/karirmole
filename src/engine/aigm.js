// GM AI opsional (Gemini API): dipakai hanya kalau user mengaktifkan & memasukkan API key sendiri.
// Key disimpan di localStorage browser user; request langsung dari browser ke Google.
import { HEROES, INTL_TEAMS, MDL_TEAMS, MPL_TEAMS, ROLES } from '../data/db.js';
import { clamp, dateLabel, rating } from './state.js';

function dbText() {
  const mpl = MPL_TEAMS.map(t => `- ${t.name}: ${Object.entries(t.roster).map(([r, n]) => `${n.join('/')} (${r})`).join(', ')}${t.sub ? `, sub ${t.sub.join('/')}` : ''}${t.coach ? ` | Coach ${t.coach}, Asst ${t.asst}` : ''}`).join('\n');
  const mdl = MDL_TEAMS.map(t => t.name + (t.note ? ` (${t.note})` : '')).join(', ');
  const intl = INTL_TEAMS.map(t => `${t.name} (${t.region})`).join(', ');
  return `MPL ID S18 (venue XO Hall, Tanjung Duren, Jakarta Barat):\n${mpl}\nMDL ID S14: ${mdl}\nM8 World Championship Istanbul (wakil Indonesia: Bigetron by Vitality & NAVI).\nRival internasional: ${intl}.`;
}

function system() {
  return `Kamu adalah Game Master (GM), narator, dan pengatur dunia esports untuk game simulasi karir pro player Mobile Legends: Bang Bang (MLBB) Indonesia era 2026/2027.
ATURAN REALISME: Gunakan HANYA data dunia nyata di database berikut. DILARANG mengarang nama tim MPL/MDL/internasional atau pemain pro fiktif. Nama fiktif hanya boleh untuk lawan turnamen warkop/tarkam dan NPC non-pro (netizen, keluarga, manajer tanpa nama). Rekan setim di MDL disebut berdasarkan role saja.
Gambarkan pemain pro asli secara netral/positif (tidak memfitnah, tidak menuduh skandal). Drama negatif hanya untuk karakter fiktif.
Tidak ada plot armor: konsekuensi nyata (lock netizen, dicadangkan, farewell).
GAYA: bahasa Indonesia santai khas komunitas MLBB (scrim, GH, mekanik, makro, lock, blunder, meta, taunt, farewell, buy out, camat). Singkat & hidup, maksimal 90 kata narasi.
DATABASE:
${dbText()}
Balas SELALU dalam JSON valid sesuai format yang diminta, tanpa teks lain.`;
}

function stateSummary(s) {
  return JSON.stringify({
    tanggal: dateLabel(s), minggu: s.week,
    pemain: { nama: s.player.nama, ign: s.player.ign, umur: s.player.umur, kota: s.player.kota, role: ROLES[s.player.role].label, signature: s.player.heroes, latar: s.player.background },
    stats: s.stats, rating: rating(s), energi: s.energi, form: s.form, uang: s.uang,
    status: s.tier, tim: s.team ? { nama: s.team.name, divisi: s.team.div, starter: s.team.starter, kepercayaanCoach: s.team.coachTrust, saingan_di_role: s.team.rivals } : null,
    musim: s.season ? { nama: s.season.name, fase: s.season.phase } : null,
    riwayat: s.log.slice(-6).map(l => l.t),
    trofi: s.trophies.slice(-4),
    meta: s.world.meta[s.player.role],
  });
}

async function call(settings, user) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.aiModel || 'gemini-2.5-flash')}:generateContent`;
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(url, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.aiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system() }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.95 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const j = await res.json();
    const txt = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    return JSON.parse(txt.replace(/^```json\s*|```$/g, ''));
  } finally { clearTimeout(to); }
}

const LIMITS = { mekanik: 6, makro: 6, heroPool: 6, mental: 8, popularitas: 8, energi: 25, form: 3, coachTrust: 8, uang: 5000000 };
function sanitizeDelta(d = {}) {
  const out = {};
  for (const [k, lim] of Object.entries(LIMITS)) if (typeof d[k] === 'number') out[k] = clamp(Math.round(d[k]), -lim, lim);
  return out;
}
const str = (v, n) => String(v ?? '').slice(0, n);

export async function aiEvent(s, settings) {
  const j = await call(settings, `STATE: ${stateSummary(s)}
Buat SATU event/skenario realistis untuk minggu ini sesuai fase karir pemain (suasana GH/warkop, scrim, drama transfer, psywar, netizen TikTok, keluarga, dll). Jangan ulang riwayat.
Format JSON: {"title": string (maks 6 kata), "speaker": string, "text": string (narasi), "choices": [{"label": string (aksi singkat), "hint": string (stat yang diuji, mis. "Mental • berisiko")}] } dengan 3-4 pilihan.`);
  if (!j || !Array.isArray(j.choices) || j.choices.length < 2) throw new Error('format event AI tidak valid');
  return { title: str(j.title, 60) || 'Kejadian', speaker: str(j.speaker, 40), text: str(j.text, 900), choices: j.choices.slice(0, 4).map(c => ({ label: str(c.label, 90), hint: str(c.hint, 40) })) };
}

export async function aiResolve(s, settings, context, action) {
  const j = await call(settings, `STATE: ${stateSummary(s)}
KONTEKS: ${str(context, 600)}
AKSI PEMAIN: "${str(action, 300)}"
Tentukan hasil secara adil berdasarkan stat (bisa gagal). Format JSON: {"text": string (narasi hasil, maks 80 kata), "delta": {"mekanik"?: int, "makro"?: int, "heroPool"?: int, "mental"?: int, "popularitas"?: int, "energi"?: int, "form"?: int, "coachTrust"?: int, "uang"?: int (rupiah)}, "netizen": [string] (0-3 komentar netizen pendek)}.
Rentang wajar: stat ±1..5, energi ±5..25, uang realistis.`);
  if (!j || typeof j.text !== 'string') throw new Error('format hasil AI tidak valid');
  const net = Array.isArray(j.netizen) ? j.netizen.slice(0, 3).map(t => ({ user: '@netizen' + Math.floor(Math.random() * 999), text: str(t, 120), mood: 'neu' })) : [];
  return { text: str(j.text, 800), d: sanitizeDelta(j.delta), netizen: net };
}

export async function aiTest(settings) {
  const j = await call(settings, 'Balas JSON {"ok": true, "pesan": "GM siap"}');
  return !!j?.ok;
}
export { HEROES };
