import { MPL_TEAMS, mplTeamByName } from '../data/db.js';
import { HAIR_COLORS, SKIN_TONES, TOP_COLORS, findColorHex, normalizeAvatar } from '../data/wardrobe.js';

// =====================================================================
// 16-BIT JRPG PIXEL PORTRAIT BUST GENERATOR (44x48 logical pixels)
// Renders expressive close-up character busts for the classic pixel RPG
// dialogue box (matching player custom avatar, Warkop NPCs, real Coaches,
// real Pro teammates/rivals, Casters & Scouts).
// =====================================================================

const PW = 44;
const PH = 48;
const PSCALE = 3; // 132x144 crisp nearest-neighbor canvas

const portraitCache = new Map();
const rampCache = new Map();

function hexToRgb(hex) {
  const n = parseInt(String(hex || '#888888').replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const hx = v => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
  return `#${hx(r)}${hx(g)}${hx(b)}`;
}
function lerpHue(h, target, t) {
  let d = target - h;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return h + d * t;
}
function hueRamp(hex) {
  if (rampCache.has(hex)) return rampCache.get(hex);
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const isWarm = h < 75 || h > 330;
  const hiH = lerpHue(h, 52, isWarm ? 0.18 : 0.24);
  const loH = isWarm ? lerpHue(h, 26, 0.22) : lerpHue(h, 245, 0.22);
  const outH = isWarm ? lerpHue(h, 24, 0.35) : lerpHue(h, 250, 0.30);
  const r = {
    hi: hslToHex(hiH, Math.min(0.95, s * 0.96), Math.min(0.94, l + 0.13)),
    base: hex,
    mid: hslToHex(loH, Math.min(0.92, s * (isWarm ? 0.94 : 1.05)), Math.max(0.08, l - 0.12)),
    lo: hslToHex(loH, Math.min(0.88, s * (isWarm ? 0.9 : 1.08)), Math.max(0.05, l - 0.23)),
    out: hslToHex(outH, Math.min(0.62, s * 0.75 + 0.1), Math.max(0.06, Math.min(0.16, l * 0.30))),
  };
  rampCache.set(hex, r);
  return r;
}

function drawBustGrid(cfg, opts = {}) {
  const c = normalizeAvatar(cfg);
  const skin = hueRamp(findColorHex(SKIN_TONES, c.skin));
  const hair = hueRamp(findColorHex(HAIR_COLORS, c.hairColor));
  const topBaseHex = c.top === 'jersey_pro'
    ? (opts.teamColor || '#1e429f')
    : findColorHex(TOP_COLORS, c.topColor);
  const top = hueRamp(topBaseHex);
  const accent = hueRamp(opts.teamAccent || '#f0c438');
  const mood = opts.mood || c.face || 'fokus';

  const grid = new Array(PW * PH).fill(null);
  const outGrid = new Array(PW * PH).fill(null);
  const px = (x, y, col, oc = '#13111c') => {
    const xi = Math.round(x); const yi = Math.round(y);
    if (xi < 0 || xi >= PW || yi < 0 || yi >= PH || !col) return;
    grid[yi * PW + xi] = col;
    outGrid[yi * PW + xi] = oc;
  };
  const rect = (x, y, w, h, col, oc) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, col, oc);
  };

  // --- Back long hair (mullet / gondrong) behind neck & shoulders ---
  if (c.hair === 'mullet') {
    rect(11, 20, 4, 15, hair.mid, hair.out);
    rect(29, 20, 4, 15, hair.lo, hair.out);
    rect(12, 23, 2, 11, hair.base, hair.out);
    rect(10, 32, 3, 3, hair.lo, hair.out);
    rect(31, 32, 3, 3, hair.lo, hair.out);
  } else if (c.hair === 'gondrong') {
    rect(9, 17, 5, 22, hair.mid, hair.out);
    rect(30, 17, 5, 22, hair.lo, hair.out);
    rect(10, 20, 2, 16, hair.base, hair.out);
    rect(31, 20, 2, 15, hair.mid, hair.out);
  }

  // --- Shoulders & Torso Bust (y = 33..47) ---
  for (let y = 34; y <= 47; y++) {
    const spread = y < 37 ? (y - 34) * 3 : 9;
    const x0 = Math.max(5, 13 - spread);
    const x1 = Math.min(38, 30 + spread);
    for (let x = x0; x <= x1; x++) {
      const shade = x < 15 ? top.hi : x > 29 ? top.lo : top.base;
      px(x, y, shade, top.out);
    }
  }
  // Shoulder seam highlight & chest fold
  rect(8, 36, 6, 1, top.hi, top.out);
  rect(30, 36, 6, 1, top.mid, top.out);
  rect(14, 41, 1, 7, top.mid, top.out);
  rect(29, 41, 1, 7, top.lo, top.out);

  // Garment-specific details
  if (c.top === 'jersey_pro') {
    // Diagonal esports stripe + V-neck collar + team chest accent
    for (let i = 0; i < 16; i++) {
      const sx = 12 + i;
      const sy = 45 - Math.floor(i * 0.42);
      rect(sx, sy, 2, 2, accent.base, accent.out);
    }
    rect(17, 34, 10, 2, accent.hi, accent.out);
    rect(19, 36, 6, 2, accent.base, accent.out);
    rect(26, 39, 4, 2, '#f4f1ea', top.out); // sponsor patch
  } else if (c.top === 'hoodie_lokal') {
    // Hood collar + twin cream drawstrings
    rect(14, 33, 16, 3, top.mid, top.out);
    rect(16, 34, 12, 2, top.hi, top.out);
    rect(19, 37, 1, 7, '#ece6d8', top.out);
    rect(24, 37, 1, 7, '#ece6d8', top.out);
    px(19, 44, '#f0c438', top.out);
    px(24, 44, '#f0c438', top.out);
  } else if (c.top === 'varsity_gang') {
    // Contrasting cream varsity sleeves + snap placket + crest
    rect(6, 36, 7, 12, '#ece7dc', '#383430');
    rect(31, 36, 7, 12, '#d6cfc0', '#383430');
    rect(21, 36, 2, 12, '#ece7dc', top.out);
    px(22, 39, '#f0c438', top.out);
    px(22, 43, '#f0c438', top.out);
    rect(15, 39, 3, 3, accent.base, top.out);
  } else if (c.top === 'jaket_esport') {
    // Stand-up zip collar + center zipper + gold esports trim
    rect(15, 32, 14, 4, top.mid, top.out);
    rect(15, 32, 14, 1, accent.base, top.out);
    rect(21, 35, 2, 13, '#8f9cb5', top.out);
    rect(12, 39, 4, 2, accent.base, top.out);
    rect(28, 39, 4, 2, accent.base, top.out);
  } else {
    // Kaos Warkop crew neck
    rect(17, 34, 10, 2, top.mid, top.out);
    rect(18, 39, 8, 2, accent.base, top.out);
  }

  // --- Neck & Chin Cast Shadow ---
  rect(18, 30, 8, 5, skin.mid, skin.out);
  rect(19, 31, 5, 3, skin.base, skin.out);
  rect(18, 30, 8, 2, skin.lo, skin.out);

  // --- Head & Sculpted Jawline (y = 10..31) ---
  const rows = [
    [10, 15, 28], [11, 14, 29], [12, 13, 30], [13, 13, 30],
    [14, 13, 30], [15, 13, 30], [16, 13, 30], [17, 13, 30],
    [18, 13, 30], [19, 13, 30], [20, 13, 30], [21, 13, 30],
    [22, 13, 30], [23, 13, 30], [24, 14, 29], [25, 14, 29],
    [26, 15, 28], [27, 15, 28], [28, 16, 27], [29, 17, 26], [30, 19, 24],
  ];
  for (const [y, x0, x1] of rows) {
    for (let x = x0; x <= x1; x++) {
      let col = skin.base;
      if (x <= x0 + 1 && y < 26) col = skin.hi;
      else if (x >= x1 - 1) col = skin.mid;
      else if (y >= 28) col = skin.mid;
      px(x, y, col, skin.out);
    }
  }
  // Ears
  rect(11, 20, 2, 4, skin.mid, skin.out); px(12, 21, skin.base, skin.out);
  rect(31, 20, 2, 4, skin.lo, skin.out); px(31, 21, skin.mid, skin.out);

  // Subtle nose + warm cheek highlight
  px(21, 23, skin.mid, skin.out);
  px(22, 23, skin.hi, skin.out);
  rect(15, 24, 2, 1, '#d9887c', skin.out);
  rect(27, 24, 2, 1, '#c9796e', skin.out);

  // --- Expressive 16-Bit Anime/JRPG Eyes (3x4 pixels each!) ---
  const eyeCol = '#181a28';
  const irisCol = '#2d3b59';
  // Left eye (x 16..18, y 19..22) & Right eye (x 25..27, y 19..22)
  const drawEye = (ex) => {
    rect(ex, 19, 3, 1, eyeCol, eyeCol); // upper lash
    px(ex, 20, '#f4f1ea', eyeCol); px(ex + 1, 20, eyeCol, eyeCol); px(ex + 2, 20, irisCol, eyeCol);
    px(ex, 21, '#f4f1ea', eyeCol); px(ex + 1, 21, irisCol, eyeCol); px(ex + 2, 21, eyeCol, eyeCol);
    px(ex + 1, 20, '#ffffff', eyeCol); // crisp specular highlight!
    rect(ex, 22, 3, 1, skin.mid, skin.out);
  };
  drawEye(16);
  drawEye(25);

  // Eyebrows & Mouth reacting to mood
  if (mood === 'senyum' || mood === 'happy') {
    rect(15, 17, 4, 1, hair.lo, hair.out);
    rect(25, 17, 4, 1, hair.lo, hair.out);
    // Warm open grin
    px(19, 26, '#7a3c35', skin.out);
    rect(20, 26, 4, 1, '#fff6eb', skin.out);
    px(24, 26, '#7a3c35', skin.out);
    rect(20, 27, 4, 1, '#b85c52', skin.out);
  } else if (mood === 'serius' || mood === 'tense') {
    // Focused angled brows
    px(15, 17, hair.lo, hair.out); rect(16, 17, 2, 1, hair.lo, hair.out); px(18, 18, hair.lo, hair.out);
    px(25, 18, hair.lo, hair.out); rect(26, 17, 2, 1, hair.lo, hair.out); px(28, 17, hair.lo, hair.out);
    rect(19, 26, 6, 1, '#6e3b35', skin.out);
  } else if (mood === 'santai') {
    rect(15, 17, 4, 1, hair.lo, hair.out);
    rect(25, 17, 4, 1, hair.lo, hair.out);
    rect(19, 26, 5, 1, '#85463c', skin.out);
    px(24, 25, '#85463c', skin.out);
  } else {
    // Fokus (determined esports expression)
    rect(15, 17, 4, 1, hair.lo, hair.out);
    rect(25, 17, 4, 1, hair.lo, hair.out);
    rect(19, 26, 5, 1, '#7a3f38', skin.out);
    px(24, 26, skin.mid, skin.out);
  }

  // --- Hair Styles (detailed layered front bangs & crown) ---
  // Crown base
  rect(13, 8, 18, 4, hair.base, hair.out);
  rect(15, 7, 14, 2, hair.hi, hair.out);
  rect(12, 10, 20, 4, hair.base, hair.out);
  rect(15, 9, 10, 2, hair.hi, hair.out); // warm sunlit specular band
  rect(26, 10, 6, 4, hair.mid, hair.out);

  if (c.hair === 'comma') {
    // Iconic Indonesian esports comma bangs
    rect(12, 13, 4, 6, hair.base, hair.out);
    rect(15, 13, 4, 4, hair.hi, hair.out);
    rect(17, 15, 3, 2, hair.mid, hair.out);
    rect(23, 13, 5, 4, hair.base, hair.out);
    rect(28, 13, 4, 6, hair.mid, hair.out);
  } else if (c.hair === 'cepak') {
    // Short clean buzz / crew cut
    rect(13, 10, 18, 3, hair.mid, hair.out);
    rect(15, 9, 12, 2, hair.base, hair.out);
    rect(12, 13, 2, 4, hair.mid, hair.out);
    rect(30, 13, 2, 4, hair.lo, hair.out);
  } else if (c.hair === 'mullet') {
    // Tousled layered fringe + spiky crown
    rect(11, 12, 4, 8, hair.base, hair.out);
    rect(29, 12, 4, 8, hair.mid, hair.out);
    rect(14, 13, 4, 4, hair.hi, hair.out);
    rect(19, 13, 4, 5, hair.base, hair.out);
    rect(24, 13, 4, 4, hair.mid, hair.out);
    px(17, 6, hair.hi, hair.out); px(22, 6, hair.base, hair.out); px(26, 6, hair.mid, hair.out);
  } else if (c.hair === 'undercut') {
    // High swept volume on top, clean tapered sides
    rect(14, 6, 16, 4, hair.hi, hair.out);
    rect(13, 9, 18, 4, hair.base, hair.out);
    rect(15, 12, 7, 3, hair.hi, hair.out);
    rect(23, 12, 6, 2, hair.mid, hair.out);
    rect(12, 14, 2, 4, hair.lo, hair.out);
    rect(30, 14, 2, 4, hair.lo, hair.out);
  } else if (c.hair === 'gondrong') {
    // Parted flowing locks framing cheeks
    rect(11, 12, 4, 10, hair.base, hair.out);
    rect(29, 12, 4, 10, hair.mid, hair.out);
    rect(14, 13, 5, 4, hair.hi, hair.out);
    rect(24, 13, 5, 4, hair.mid, hair.out);
  } else if (c.hair === 'keriting') {
    // Textured curly puffs around crown & temples
    for (const [cx, cy] of [[13, 9], [17, 7], [22, 6], [27, 7], [30, 9], [12, 13], [31, 13]]) {
      rect(cx - 2, cy - 1, 5, 4, hair.base, hair.out);
      rect(cx - 1, cy - 1, 2, 2, hair.hi, hair.out);
    }
    rect(14, 12, 16, 3, hair.mid, hair.out);
  }

  // --- Glasses (Hollow frames so expressive eyes stay 100% clear!) ---
  if (c.glasses && c.glasses !== 'none') {
    const gf = c.glasses === 'gaming' ? '#f0c438' : '#1f2636';
    const gl = c.glasses === 'gaming' ? 'rgba(90,195,255,0.28)' : null;
    // Left lens frame (14..20, 18..23) & Right lens frame (23..29, 18..23)
    rect(14, 18, 7, 1, gf, '#0a0c14'); rect(14, 23, 7, 1, gf, '#0a0c14');
    rect(14, 18, 1, 6, gf, '#0a0c14'); rect(20, 18, 1, 6, gf, '#0a0c14');
    rect(23, 18, 7, 1, gf, '#0a0c14'); rect(23, 23, 7, 1, gf, '#0a0c14');
    rect(23, 18, 1, 6, gf, '#0a0c14'); rect(29, 18, 1, 6, gf, '#0a0c14');
    rect(21, 20, 2, 1, gf, '#0a0c14'); // nose bridge
    if (c.glasses === 'bulat') {
      px(14, 18, skin.base, skin.out); px(20, 18, skin.base, skin.out);
      px(23, 18, skin.base, skin.out); px(29, 18, skin.base, skin.out);
    }
    if (gl) {
      px(15, 19, '#93e5ff', gf); px(24, 19, '#93e5ff', gf);
    }
  }

  // --- Accessories (Cap, Beanie, Neck Headset, or Over-Ear Esports Pro Headset!) ---
  if (c.accessory === 'topi') {
    rect(11, 7, 22, 5, '#1d2438', '#0a0c14');
    rect(13, 6, 18, 2, '#323d5c', '#0a0c14');
    rect(19, 8, 6, 2, '#f0c438', '#0a0c14'); // gold emblem on cap front
    rect(9, 11, 26, 2, '#f0c438', '#0a0c14'); // curved cap visor
    rect(10, 12, 24, 1, '#b88b1e', '#0a0c14');
  } else if (c.accessory === 'beanie') {
    rect(12, 6, 20, 6, '#3b455e', '#0a0c14');
    rect(14, 5, 16, 2, '#546182', '#0a0c14');
    rect(11, 10, 22, 3, '#252c3d', '#0a0c14');
    for (let x = 13; x <= 30; x += 3) rect(x, 10, 1, 3, '#4e5b7a', '#0a0c14');
  } else if (c.accessory === 'headset_leher') {
    rect(14, 33, 4, 5, '#252c3e', '#0a0c14');
    rect(26, 33, 4, 5, '#252c3e', '#0a0c14');
    rect(15, 34, 2, 3, '#f0c438', '#0a0c14');
    rect(27, 34, 2, 3, '#f0c438', '#0a0c14');
    rect(17, 36, 10, 2, '#171b26', '#0a0c14');
  }

  if (opts.proHeadset) {
    // Stage / Caster / Coach over-ear esports headset + boom microphone!
    rect(10, 16, 3, 9, '#22283a', '#080a10');
    rect(31, 16, 3, 9, '#22283a', '#080a10');
    rect(11, 18, 1, 5, accent.base, '#080a10');
    rect(32, 18, 1, 5, accent.base, '#080a10');
    rect(11, 8, 2, 8, '#1b2030', '#080a10');
    rect(31, 8, 2, 8, '#1b2030', '#080a10');
    rect(12, 6, 20, 2, '#2d354c', '#080a10');
    // Boom mic curving to mouth
    rect(11, 24, 3, 2, '#171b26', '#080a10');
    rect(14, 25, 4, 1, '#2d354c', '#080a10');
    rect(17, 26, 3, 2, '#f0c438', '#080a10');
  }

  // --- Semantic Colored Dark Pixel Outline Pass ---
  const finalGrid = grid.slice();
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      if (grid[y * PW + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && nx < PW && ny >= 0 && ny < PH && grid[ny * PW + nx]) {
          finalGrid[y * PW + x] = outGrid[ny * PW + nx] || '#12101a';
          break;
        }
      }
    }
  }
  return finalGrid;
}

export function renderPixelPortraitDataUrl(cfg, opts = {}) {
  const key = JSON.stringify({ c: normalizeAvatar(cfg), o: opts });
  if (portraitCache.has(key)) return portraitCache.get(key);

  const grid = drawBustGrid(cfg, opts);
  const canvas = document.createElement('canvas');
  canvas.width = PW * PSCALE;
  canvas.height = PH * PSCALE;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const col = grid[y * PW + x];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x * PSCALE, y * PSCALE, PSCALE, PSCALE);
    }
  }
  const url = canvas.toDataURL('image/png');
  portraitCache.set(key, url);
  return url;
}

// Presets for named world NPCs & broadcast personas
export const NPC_AVATARS = {
  maman: { skin: 'coklat', face: 'senyum', hair: 'cepak', hairColor: 'hitam', top: 'kaos_warkop', topColor: 'putih', glasses: 'none', accessory: 'none' },
  doni: { skin: 'sawo', face: 'santai', hair: 'mullet', hairColor: 'coklat', top: 'hoodie_lokal', topColor: 'navy', glasses: 'none', accessory: 'headset_leher' },
  riko: { skin: 'kuning', face: 'fokus', hair: 'undercut', hairColor: 'hitam', top: 'varsity_gang', topColor: 'marun', glasses: 'none', accessory: 'topi' },
  coach: { skin: 'sawo', face: 'serius', hair: 'undercut', hairColor: 'hitam', top: 'jaket_esport', topColor: 'karbon', glasses: 'kotak', accessory: 'none' },
  mate: { skin: 'kuning', face: 'fokus', hair: 'comma', hairColor: 'coklat', top: 'jersey_pro', topColor: 'navy', glasses: 'none', accessory: 'headset_leher' },
  mate2: { skin: 'sawo', face: 'senyum', hair: 'mullet', hairColor: 'hitam', top: 'jersey_pro', topColor: 'navy', glasses: 'gaming', accessory: 'none' },
  caster: { skin: 'cerah', face: 'senyum', hair: 'comma', hairColor: 'hitam', top: 'jaket_esport', topColor: 'navy', glasses: 'none', accessory: 'none' },
  scout: { skin: 'sawo', face: 'serius', hair: 'cepak', hairColor: 'hitam', top: 'jaket_esport', topColor: 'karbon', glasses: 'bulat', accessory: 'none' },
  ibu: { skin: 'sawo', face: 'senyum', hair: 'gondrong', hairColor: 'coklat', top: 'kaos_warkop', topColor: 'hijau', glasses: 'bulat', accessory: 'none' },
  nadia: { skin: 'cerah', face: 'senyum', hair: 'gondrong', hairColor: 'coklat', top: 'varsity_gang', topColor: 'marun', glasses: 'none', accessory: 'none' },
  rhea: { skin: 'kuning', face: 'fokus', hair: 'mullet', hairColor: 'biru', top: 'hoodie_lokal', topColor: 'karbon', glasses: 'gaming', accessory: 'headset_leher' },
  dimas: { skin: 'sawo', face: 'senyum', hair: 'undercut', hairColor: 'hitam', top: 'jaket_esport', topColor: 'karbon', glasses: 'kotak', accessory: 'none' },
  legenda: { skin: 'sawo', face: 'santai', hair: 'gondrong', hairColor: 'ash', top: 'jaket_esport', topColor: 'karbon', glasses: 'gaming', accessory: 'headset_leher' },
  sinta: { skin: 'cerah', face: 'senyum', hair: 'gondrong', hairColor: 'hitam', top: 'jaket_esport', topColor: 'navy', glasses: 'kotak', accessory: 'none' },
  rival: { skin: 'kuning', face: 'serius', hair: 'comma', hairColor: 'hitam', top: 'jersey_pro', topColor: 'navy', glasses: 'none', accessory: 'headset_leher' },
};

function teamVisual(state) {
  const t = state?.team;
  if (!t) return { color: '#1e429f', accent: '#f0c438' };
  const mt = t.mplId ? mplTeamByName(t.mplId) : (t.parent ? mplTeamByName(t.parent) : null);
  return { color: mt?.color || '#1e429f', accent: mt?.accent || '#f0c438' };
}

function moodFromTag(tag = '', title = '') {
  const s = `${tag} ${title}`.toUpperCase();
  if (/JUARA|MVP|KONTRAK|PROMOSI|UPGRADE|MENANG|LEGENDA/.test(s)) return 'senyum';
  if (/FAREWELL|LOCK|BURNOUT|KALAH|DRAFT|GAME|LORD|TURTLE|PLAYOFF|TRIAL/.test(s)) return 'serius';
  return 'fokus';
}

// Resolve who should appear in the pixel RPG portrait frame + nameplate!
export function resolveDialoguePortrait({ speaker = '', tag = '', title = '', state = null, npcId = null, npcName = '' }) {
  const tv = teamVisual(state);
  const mood = moodFromTag(tag, title);
  const sp = String(speaker || '').trim();

  // Direct in-world NPC dialogue (#rpg-dialog)
  if (npcId && NPC_AVATARS[npcId]) {
    return {
      name: npcName || sp || 'NPC',
      src: renderPixelPortraitDataUrl(NPC_AVATARS[npcId], {
        teamColor: tv.color,
        teamAccent: tv.accent,
        proHeadset: npcId === 'coach',
      }),
      isPlayer: false,
      pitch: npcId === 'maman' ? 0.85 : npcId === 'coach' ? 0.82 : npcId === 'mate2' ? 1.08 : 1.05,
    };
  }

  // Named speaker detection from Career / Event prompts
  if (/coach|pelatih|analyst/i.test(sp)) {
    return {
      name: sp,
      src: renderPixelPortraitDataUrl(NPC_AVATARS.coach, { teamColor: tv.color, teamAccent: tv.accent, proHeadset: true, mood: 'serius' }),
      isPlayer: false,
      pitch: 0.84,
    };
  }
  if (/caster|host|mc|komentator|broadcast/i.test(sp)) {
    return {
      name: sp,
      src: renderPixelPortraitDataUrl(NPC_AVATARS.caster, { teamColor: '#243059', teamAccent: '#f0c438', proHeadset: true, mood: 'senyum' }),
      isPlayer: false,
      pitch: 1.15,
    };
  }
  if (/manager|manajer|scout|admin|panitia/i.test(sp)) {
    return {
      name: sp,
      src: renderPixelPortraitDataUrl(NPC_AVATARS.scout, { teamColor: '#1b2033', teamAccent: '#f0c438', mood: 'serius' }),
      isPlayer: false,
      pitch: 0.9,
    };
  }
  if (/nadia/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.nadia, { mood: 'senyum', proHeadset: /host|panggung/i.test(sp) }), isPlayer: false, pitch: 1.2 };
  }
  if (/rhea/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.rhea, { mood: 'senyum' }), isPlayer: false, pitch: 1.15 };
  }
  if (/ibu|ortu|orang tua|emak/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.ibu, { mood: 'senyum' }), isPlayer: false, pitch: 1.1 };
  }
  if (/dimas|podskena|podcast/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.dimas, { proHeadset: true, mood: 'senyum' }), isPlayer: false, pitch: 0.92 };
  }
  if (/rian|kingretri|legenda/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.legenda, { mood: 'santai' }), isPlayer: false, pitch: 0.8 };
  }
  if (/sinta/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.sinta, { mood: 'senyum' }), isPlayer: false, pitch: 1.18 };
  }
  if (/maman/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.maman), isPlayer: false, pitch: 0.85 };
  }
  if (/doni/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.doni), isPlayer: false, pitch: 1.02 };
  }
  if (/riko/i.test(sp)) {
    return { name: sp, src: renderPixelPortraitDataUrl(NPC_AVATARS.riko), isPlayer: false, pitch: 1.08 };
  }

  // Check if speaker matches any real MPL team name or pro player
  if (sp) {
    const matchedTeam = MPL_TEAMS.find(t =>
      sp.toLowerCase().includes(t.short.toLowerCase()) ||
      Object.values(t.roster).flat().some(n => sp.toLowerCase().includes(n.toLowerCase()))
    );
    if (matchedTeam) {
      return {
        name: sp,
        src: renderPixelPortraitDataUrl(NPC_AVATARS.mate, { teamColor: matchedTeam.color, teamAccent: matchedTeam.accent, proHeadset: true, mood }),
        isPlayer: false,
        pitch: 1.0,
      };
    }
  }

  // Default: Show the PLAYER's own custom pixel portrait bust!
  const p = state?.player;
  const onStage = /GAME|DRAFT|MATCH|PLAYOFF|M8|M9|MSC|SEA GAMES|IESF/i.test(`${tag} ${title}`);
  return {
    name: sp || p?.ign || 'Pemain',
    src: renderPixelPortraitDataUrl(p?.avatar || {}, {
      teamColor: tv.color,
      teamAccent: tv.accent,
      proHeadset: onStage,
      mood,
    }),
    isPlayer: !sp,
    pitch: 1.0,
  };
}
