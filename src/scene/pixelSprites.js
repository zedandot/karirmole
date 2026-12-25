import * as THREE from 'three';
import { HAIR_COLORS, SKIN_TONES, TOP_COLORS, findColorHex, normalizeAvatar } from '../data/wardrobe.js';

// =====================================================================
// 16-BIT JRPG HD-2D PIXEL SPRITE ENGINE (Octopath Traveler Craft)
// - 32x48 logical pixels per humanoid (tapered chin, sculpted shoulders,
//   flowing hair strands, garment folds, expressive 16-bit eyes)
// - Hue-shifted 4-tone color ramps (warm highlights, cool indigo shadows)
// - Semantic colored dark outlines (every limb/hair/garment gets its own
//   harmonized dark outline instead of harsh flat black)
// - True 4 directions ('down', 'up' + pixel jersey #, 'left', 'right')
// - Real 3D lighting + exact pixel silhouette shadow via customDepthMaterial
// =====================================================================

const W = 32;
const H = 48;
const SCALE = 3; // 96x144 crisp integer texture

let sharedShadowTex = null;
function contactShadowTex() {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 29);
  gr.addColorStop(0, 'rgba(10,8,18,0.62)');
  gr.addColorStop(0.55, 'rgba(10,8,18,0.28)');
  gr.addColorStop(1, 'rgba(10,8,18,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  sharedShadowTex = new THREE.CanvasTexture(c);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return sharedShadowTex;
}

// --- True Hue-Shifted HSL Color Ramp (secret of rich SNES/Octopath pixel art!) ---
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
  const hex = v => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
function lerpHue(h, target, t) {
  let d = target - h;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return h + d * t;
}

const rampCache = new Map();
function hueRamp(hex) {
  if (rampCache.has(hex)) return rampCache.get(hex);
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  const isWarm = h < 75 || h > 330;
  // Warm tones (skin, blonde, gold, brown) shade toward rich warm sienna/umber (never crossing 0 deg into pink/red!)
  // Cool tones (blues, greens, grays) shade toward deep indigo like classic 16-bit JRPG pixel art
  const hiH = lerpHue(h, 52, isWarm ? 0.18 : 0.24);
  const loH = isWarm ? lerpHue(h, 26, 0.22) : lerpHue(h, 245, 0.22);
  const outH = isWarm ? lerpHue(h, 24, 0.35) : lerpHue(h, 250, 0.30);
  const r = {
    hi: hslToHex(hiH, Math.min(0.95, s * 0.96), Math.min(0.93, l + 0.13)),
    base: hex,
    mid: hslToHex(loH, Math.min(0.92, s * (isWarm ? 0.94 : 1.05)), Math.max(0.08, l - 0.12)),
    lo: hslToHex(loH, Math.min(0.88, s * (isWarm ? 0.9 : 1.08)), Math.max(0.05, l - 0.23)),
    out: hslToHex(outH, Math.min(0.62, s * 0.75 + 0.1), Math.max(0.06, Math.min(0.16, l * 0.30))),
  };
  rampCache.set(hex, r);
  return r;
}

// Crisp 4x6 pixel bitmap digits for jersey back numbers
const DIGITS_4X6 = {
  0: ['0110', '1001', '1001', '1001', '1001', '0110'],
  1: ['0010', '0110', '0010', '0010', '0010', '0111'],
  2: ['0110', '1001', '0010', '0100', '1000', '1111'],
  3: ['1110', '0001', '0110', '0001', '0001', '1110'],
  4: ['1001', '1001', '1111', '0001', '0001', '0001'],
  5: ['1111', '1000', '1110', '0001', '0001', '1110'],
  6: ['0111', '1000', '1110', '1001', '1001', '0110'],
  7: ['1111', '0001', '0010', '0100', '0100', '0100'],
  8: ['0110', '1001', '0110', '1001', '1001', '0110'],
  9: ['0110', '1001', '0111', '0001', '0001', '1110'],
};

function makePainter(grid, outGrid, flipX = false) {
  const px = (x, y, col, outCol = '#181422') => {
    const xi = Math.round(flipX ? W - 1 - x : x);
    const yi = Math.round(y);
    if (xi < 0 || xi >= W || yi < 0 || yi >= H || !col) return;
    const idx = yi * W + xi;
    grid[idx] = col;
    outGrid[idx] = outCol;
  };
  const rect = (x, y, w, h, col, outCol = '#181422') => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, col, outCol);
  };
  // 4-tone rounded shaded block (top-left light, right/bottom shadow!)
  const shaded = (x, y, w, h, r, cutCorners = false) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (cutCorners && (dx === 0 || dx === w - 1) && (dy === 0 || dy === h - 1)) continue;
        let col = r.base;
        if (dy === 0 && dx < w - 1) col = r.hi;
        else if (dx === 0 && dy < h - 2) col = r.hi;
        else if (dy === h - 1 || dx === w - 1) col = r.lo;
        else if (dy === h - 2 || dx === w - 2) col = r.mid;
        px(x + dx, y + dy, col, r.out);
      }
    }
  };
  return { px, rect, shaded };
}

function applyColoredOutline(grid, outGrid) {
  const finalGrid = grid.slice();
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (grid[idx]) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H && grid[ny * W + nx]) {
          finalGrid[idx] = outGrid[ny * W + nx] || '#181422';
          break;
        }
      }
    }
  }
  return finalGrid;
}

function drawDigit4x6(p, ch, x0, y0, col, shCol) {
  const rows = DIGITS_4X6[ch];
  if (!rows) return;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (rows[r][c] === '1') {
        if (shCol) p.px(x0 + c + 1, y0 + r + 1, shCol);
        p.px(x0 + c, y0 + r, col);
      }
    }
  }
}

// Draws one rich 32x48 16-bit JRPG character frame
function renderSprite16Bit(av, teamInfo, dir, mode, frame) {
  const grid = new Array(W * H).fill(null);
  const outGrid = new Array(W * H).fill(null);
  const flipX = dir === 'left';
  const side = dir === 'left' || dir === 'right';
  const back = dir === 'up';
  const p = makePainter(grid, outGrid, flipX);

  const skin = hueRamp(findColorHex(SKIN_TONES, av.skin, '#b6794c'));
  const hair = hueRamp(findColorHex(HAIR_COLORS, av.hairColor, '#1c1d26'));
  const topBaseHex = av.top === 'jersey_pro'
    ? (teamInfo?.color || '#1f4ea3')
    : findColorHex(TOP_COLORS, av.topColor, '#262c3d');
  const accentHex = av.top === 'jersey_pro'
    ? (teamInfo?.accent || '#f0c438')
    : (av.top === 'varsity_gang' || av.top === 'jaket_esport' ? '#f0c438' : '#d2d8e6');
  const top = hueRamp(topBaseHex);
  const acc = hueRamp(accentHex);

  const isShorts = av.bottom === 'pendek_sandal';
  const pantsHex = av.bottom === 'cargo_street' ? '#56624f'
    : av.bottom === 'track_pro' ? '#1c2438' : '#282d3b';
  const pants = hueRamp(pantsHex);
  const shoeHex = isShorts ? '#2b88c9' : (av.bottom === 'cargo_street' ? '#ebe4d6' : '#f0c438');
  const shoe = hueRamp(shoeHex);
  const white = hueRamp('#f4f0e6');

  const sleeveHex = av.top === 'varsity_gang' ? '#ede8dd'
    : av.top === 'jersey_pro' ? accentHex : topBaseHex;
  const sleeve = hueRamp(sleeveHex);
  const shortSleeve = av.top === 'kaos_warkop' || av.top === 'jersey_pro';

  const isWalk = mode === 'walk' || mode === 'run';
  const isSit = mode === 'sit';
  const isCeleb = mode === 'celebrate';
  const bob = isWalk ? (frame % 2 === 1 ? -1 : 0)
    : isCeleb ? (frame % 2 === 1 ? -3 : 0)
    : (mode === 'idle' && frame === 1 ? 1 : 0);
  const sitDrop = isSit ? 4 : 0;
  const y0 = bob + sitDrop;
  const stride = isWalk ? (frame === 1 ? 1 : frame === 3 ? -1 : 0) : 0;

  // ================= 1. LEGS & FOOTWEAR (y: 33..46) =================
  if (isSit) {
    if (side) {
      p.shaded(13, 35, 8, 4, pants, true);
      p.shaded(17, 38, 4, 5, isShorts ? skin : pants);
      p.shaded(17, 43, 6, 3, shoe, true);
      p.rect(17, 45, 6, 1, white.base, shoe.out);
    } else {
      p.shaded(11, 35, 4, 6, pants);
      p.shaded(17, 35, 4, 6, pants);
      if (isShorts) { p.shaded(11, 39, 4, 3, skin); p.shaded(17, 39, 4, 3, skin); }
      p.shaded(10, 41, 5, 3, shoe, true);
      p.shaded(17, 41, 5, 3, shoe, true);
      p.rect(10, 43, 5, 1, white.base, shoe.out);
      p.rect(17, 43, 5, 1, white.base, shoe.out);
    }
  } else if (side) {
    // Back leg (darker shade for clear 16-bit depth separation)
    const bx = 14 - stride * 3;
    p.rect(bx, 32 + bob, 4, 6, pants.mid, pants.out);
    p.rect(bx, 38 + bob, 4, 5, isShorts ? skin.mid : pants.lo, pants.out);
    p.rect(bx, 43 + bob, 5, 3, shoe.lo, shoe.out);
    p.rect(bx, 45 + bob, 5, 1, white.mid, shoe.out);
    // Front leg
    const fx = 14 + stride * 3;
    p.shaded(fx, 32 + bob, 4, 6, pants);
    p.shaded(fx, 38 + bob, 4, 5, isShorts ? skin : pants);
    p.shaded(fx, 43 + bob, 6, 3, shoe, true);
    p.rect(fx, 45 + bob, 6, 1, white.base, shoe.out);
    if (!isShorts) p.px(fx + 3, 43 + bob, white.hi, shoe.out); // sneaker lace glint
  } else {
    const lLift = stride > 0 ? -2 : 0;
    const rLift = stride < 0 ? -2 : 0;
    // Left leg
    p.shaded(11, 32 + bob + lLift, 4, 6, pants);
    p.shaded(11, 38 + bob + lLift, 4, 5, isShorts ? skin : pants);
    p.shaded(10, 43 + bob + lLift, 5, 3, shoe, true);
    p.rect(10, 45 + bob + lLift, 5, 1, white.base, shoe.out);
    if (isShorts) { p.rect(11, 43 + bob + lLift, 3, 1, white.base, shoe.out); }
    else { p.px(12, 43 + bob + lLift, white.hi, shoe.out); }
    // Right leg
    p.shaded(17, 32 + bob + rLift, 4, 6, pants);
    p.shaded(17, 38 + bob + rLift, 4, 5, isShorts ? skin : pants);
    p.shaded(17, 43 + bob + rLift, 5, 3, shoe, true);
    p.rect(17, 45 + bob + rLift, 5, 1, white.base, shoe.out);
    if (isShorts) { p.rect(18, 43 + bob + rLift, 3, 1, white.base, shoe.out); }
    else { p.px(19, 43 + bob + rLift, white.hi, shoe.out); }
    // Cargo side pocket or Pro Track gold piping
    if (av.bottom === 'cargo_street') {
      p.rect(11, 36 + bob + lLift, 1, 3, pants.hi, pants.out);
      p.rect(20, 36 + bob + rLift, 1, 3, pants.lo, pants.out);
    } else if (av.bottom === 'track_pro') {
      p.rect(11, 32 + bob + lLift, 1, 10, '#f0c438', pants.out);
      p.rect(20, 32 + bob + rLift, 1, 10, '#f0c438', pants.out);
    }
  }

  // ================= 2. TORSO, GARMENT FOLDS & ARMS (y: 19..33) =================
  if (side) {
    // Far arm behind body
    const fax = 14 - stride * 2;
    p.rect(fax, 21 + y0, 3, 5, sleeve.mid, sleeve.out);
    p.rect(fax, 26 + y0, 3, 4, shortSleeve ? skin.mid : sleeve.lo, sleeve.out);
    p.rect(fax, 30 + y0, 3, 2, skin.mid, skin.out);

    // Sculpted side torso
    p.shaded(12, 20 + y0, 8, 13, top, true);
    if (av.top === 'hoodie_lokal') p.shaded(9, 19 + y0, 4, 5, top, true); // draped hood
    if (av.top === 'jersey_pro') {
      p.rect(12, 26 + y0, 8, 2, acc.base, top.out);
      p.rect(12, 25 + y0, 8, 1, acc.hi, top.out);
    }
    if (av.top === 'jaket_esport') p.rect(12, 23 + y0, 8, 2, acc.base, top.out);
    if (av.top === 'varsity_gang') p.rect(12, 31 + y0, 8, 2, white.base, top.out);
  } else {
    // Sculpted front/back torso (wider shoulders, slightly tapered hem)
    p.shaded(10, 20 + y0, 12, 13, top, true);
    // Subtle waist fold highlight
    p.rect(11, 31 + y0, 10, 1, top.lo, top.out);

    if (back) {
      if (av.top === 'jersey_pro' || av.top === 'jaket_esport' || av.top === 'varsity_gang') {
        p.rect(11, 20 + y0, 10, 1, acc.base, top.out);
        p.rect(12, 22 + y0, 8, 1, white.base, top.out); // micro IGN nameplate bar
        const numStr = String(av.jerseyNo ?? 7);
        const digitCol = av.top === 'jersey_pro' ? acc.hi : '#f0c438';
        if (numStr.length === 1) {
          drawDigit4x6(p, numStr[0], 14, 24 + y0, digitCol, top.out);
        } else {
          drawDigit4x6(p, numStr[0], 11, 24 + y0, digitCol, top.out);
          drawDigit4x6(p, numStr[1], 16, 24 + y0, digitCol, top.out);
        }
      } else if (av.top === 'hoodie_lokal') {
        p.shaded(11, 19 + y0, 10, 5, hueRamp(top.mid), true);
      }
    } else {
      // Front garment craftsmanship
      if (av.top === 'jersey_pro') {
        // V-neck collar + diagonal esports chevron + chest emblem
        p.px(14, 20 + y0, acc.hi, top.out); p.px(17, 20 + y0, acc.hi, top.out);
        p.rect(15, 20 + y0, 2, 2, acc.base, top.out);
        for (let dx = 0; dx < 12; dx++) {
          const cy = 27 - Math.floor(dx / 4);
          p.px(10 + dx, cy + y0, acc.base, top.out);
          p.px(10 + dx, cy + 1 + y0, acc.hi, top.out);
        }
        p.rect(13, 23 + y0, 6, 1, white.hi, top.out);
      } else if (av.top === 'hoodie_lokal') {
        // Drawstrings + kangaroo pocket + Indonesia chest accent
        p.rect(14, 20 + y0, 1, 5, white.base, top.out);
        p.rect(17, 20 + y0, 1, 5, white.base, top.out);
        p.shaded(12, 27 + y0, 8, 4, hueRamp(top.mid), true);
        p.rect(13, 24 + y0, 6, 1, '#f0c438', top.out);
      } else if (av.top === 'varsity_gang') {
        // White collar/placket + buttons + gold KM patch + waist rib
        p.rect(15, 20 + y0, 2, 12, white.base, top.out);
        p.px(15, 22 + y0, '#1c1f2b', top.out); p.px(15, 26 + y0, '#1c1f2b', top.out); p.px(15, 29 + y0, '#1c1f2b', top.out);
        p.rect(12, 23 + y0, 2, 2, '#f0c438', top.out);
        p.rect(10, 31 + y0, 12, 2, white.base, top.out);
      } else if (av.top === 'jaket_esport') {
        p.rect(15, 20 + y0, 2, 13, top.hi, top.out);
        p.rect(10, 23 + y0, 12, 2, acc.base, top.out);
      } else {
        // Kaos warkop collar + graphic print
        p.rect(14, 20 + y0, 4, 1, top.lo, top.out);
        p.rect(13, 23 + y0, 6, 2, '#f0c438', top.out);
      }
    }

    // Arms (left & right with elbow separation & hands)
    if (isCeleb) {
      p.shaded(7, 13 + y0, 3, 8, sleeve, true);
      p.shaded(7, 10 + y0, 3, 3, skin, true);
      p.shaded(22, 13 + y0, 3, 8, sleeve, true);
      p.shaded(22, 10 + y0, 3, 3, skin, true);
    } else if (isSit && !back) {
      p.shaded(7, 21 + y0, 3, 6, sleeve, true);
      p.shaded(22, 21 + y0, 3, 6, sleeve, true);
      p.shaded(10, 25 + y0, 3, 3, skin, true);
      p.shaded(19, 25 + y0, 3, 3, skin, true);
      // Glowing pixel smartphone held horizontally!
      p.rect(13, 24 + y0, 6, 4, '#131620', '#0a0b10');
      p.rect(14, 25 + y0, 4, 2, frame % 2 === 0 ? '#7fd3ff' : '#ffd866', '#0a0b10');
    } else {
      const lArmY = 21 + y0 + (stride < 0 ? -1 : 0);
      const rArmY = 21 + y0 + (stride > 0 ? -1 : 0);
      p.shaded(7, lArmY, 3, 5, sleeve, true);
      p.shaded(7, lArmY + 4, 3, 5, shortSleeve ? skin : sleeve);
      p.shaded(7, lArmY + 9, 3, 2, skin, true);

      p.shaded(22, rArmY, 3, 5, sleeve, true);
      p.shaded(22, rArmY + 4, 3, 5, shortSleeve ? skin : sleeve);
      p.shaded(22, rArmY + 9, 3, 2, skin, true);
    }
  }

  // Neck headset accessory resting naturally on collar
  if (av.accessory === 'headset_leher') {
    const hs = hueRamp('#262b38');
    if (side) {
      p.shaded(16, 18 + y0, 4, 4, hs, true);
      p.rect(17, 19 + y0, 2, 2, '#f0c438', hs.out);
    } else {
      p.shaded(11, 18 + y0, 3, 4, hs, true); p.px(12, 20 + y0, '#f0c438', hs.out);
      p.shaded(18, 18 + y0, 3, 4, hs, true); p.px(19, 20 + y0, '#f0c438', hs.out);
      p.rect(14, 20 + y0, 4, 1, hs.hi, hs.out);
    }
  }

  // ================= 3. SCULPTED 16-BIT HEAD & FACE (y: 6..19) =================
  p.rect(14, 18 + y0, 4, 2, skin.lo, skin.out); // shaded neck
  if (side) {
    // Tapered anime/16-bit side profile head
    p.shaded(10, 7 + y0, 12, 10, skin, true);
    p.rect(12, 17 + y0, 8, 2, skin.mid, skin.out); // jawline
    p.px(21, 14 + y0, skin.base, skin.out); // tiny nose bridge!
    p.rect(11, 12 + y0, 2, 3, skin.mid, skin.out); // ear
    // Expressive 16-bit side eye
    if (av.face === 'senyum') {
      p.rect(18, 13 + y0, 2, 1, '#1c1824', skin.out);
    } else {
      p.rect(18, 11 + y0, 2, 3, '#1c1824', skin.out);
      p.px(18, 11 + y0, '#ffffff', skin.out);
      p.px(19, 13 + y0, '#3a4a78', skin.out);
    }
    p.px(19, 16 + y0, skin.lo, skin.out);
  } else {
    // Rounded 16-bit head with tapered chin!
    p.shaded(10, 7 + y0, 12, 10, skin, true);
    p.rect(11, 16 + y0, 10, 2, skin.base, skin.out);
    p.rect(13, 18 + y0, 6, 1, skin.mid, skin.out); // tapered chin!
    // Ears
    p.rect(9, 12 + y0, 1, 3, skin.mid, skin.out);
    p.rect(22, 12 + y0, 1, 3, skin.lo, skin.out);

    if (!back) {
      const blink = mode === 'idle' && frame === 1 && av.face !== 'serius';
      if (av.face === 'senyum' || blink) {
        p.rect(12, 13 + y0, 3, 1, '#1d1826', skin.out);
        p.rect(17, 13 + y0, 3, 1, '#1d1826', skin.out);
      } else {
        // 16-bit JRPG eyes (2x3 with white glint & deep iris)
        p.rect(12, 11 + y0, 2, 3, '#1d1826', skin.out);
        p.px(12, 11 + y0, '#ffffff', skin.out);
        p.px(13, 13 + y0, '#465480', skin.out);

        p.rect(18, 11 + y0, 2, 3, '#1d1826', skin.out);
        p.px(18, 11 + y0, '#ffffff', skin.out);
        p.px(19, 13 + y0, '#465480', skin.out);
      }
      // Subtle warm blush pixels on cheeks
      p.px(11, 14 + y0, hueRamp('#d97a6c').base, skin.out);
      p.px(20, 14 + y0, hueRamp('#d97a6c').base, skin.out);
      // Expressive brows
      if (av.face === 'serius' || av.face === 'fokus') {
        p.rect(12, 10 + y0, 3, 1, hair.lo, skin.out);
        p.rect(17, 10 + y0, 3, 1, hair.lo, skin.out);
      }
      // Subtle mouth
      if (av.face === 'senyum' || av.face === 'santai') {
        p.rect(15, 16 + y0, 2, 1, '#7a3c34', skin.out);
      } else {
        p.px(15, 16 + y0, '#7a3c34', skin.out);
      }
    }
  }

  // ================= 4. FLOWING 16-BIT HAIR STYLES (6 DISTINCT SILHOUETTES) =================
  if (av.hair === 'cepak') {
    if (side) {
      p.shaded(10, 5 + y0, 12, 4, hair, true);
      p.rect(10, 8 + y0, 4, 5, hair.mid, hair.out);
    } else {
      p.shaded(10, 5 + y0, 12, 4, hair, true);
      if (back) p.shaded(10, 7 + y0, 12, 9, hair, true);
    }
  } else if (av.hair === 'comma') {
    if (side) {
      p.shaded(9, 4 + y0, 13, 6, hair, true);
      p.rect(19, 8 + y0, 3, 4, hair.base, hair.out); // sweeping front comma bang
      p.px(20, 9 + y0, hair.hi, hair.out);
      p.rect(9, 9 + y0, 4, 7, hair.mid, hair.out);
    } else {
      p.shaded(9, 4 + y0, 14, 6, hair, true);
      p.rect(9, 8 + y0, 2, 7, hair.mid, hair.out);
      p.rect(21, 8 + y0, 2, 7, hair.lo, hair.out);
      // Glossy SNES hair highlight arc!
      p.rect(12, 6 + y0, 3, 1, hair.hi, hair.out);
      p.rect(17, 6 + y0, 3, 1, hair.hi, hair.out);
      if (back) {
        p.shaded(9, 7 + y0, 14, 11, hair, true);
      } else {
        // Curved comma bangs framing forehead
        p.rect(10, 8 + y0, 4, 3, hair.base, hair.out);
        p.rect(18, 8 + y0, 4, 3, hair.base, hair.out);
        p.px(13, 10 + y0, hair.hi, hair.out);
        p.px(18, 10 + y0, hair.hi, hair.out);
      }
    }
  } else if (av.hair === 'mullet') {
    if (side) {
      p.shaded(9, 4 + y0, 13, 6, hair, true);
      p.shaded(7, 9 + y0, 5, 11, hair, true); // layered flowing mullet tail
      p.rect(19, 8 + y0, 3, 2, hair.base, hair.out);
    } else {
      p.shaded(9, 4 + y0, 14, 6, hair, true);
      p.rect(8, 8 + y0, 2, 10, hair.mid, hair.out);
      p.rect(22, 8 + y0, 2, 10, hair.lo, hair.out);
      p.rect(12, 6 + y0, 8, 1, hair.hi, hair.out);
      if (back) {
        p.shaded(9, 7 + y0, 14, 12, hair, true);
        p.rect(10, 18 + y0, 12, 2, hair.mid, hair.out); // feathered tail ends cleanly above jersey #
      } else {
        p.rect(11, 8 + y0, 10, 2, hair.base, hair.out);
        p.px(14, 10 + y0, hair.base, hair.out); p.px(18, 10 + y0, hair.base, hair.out);
      }
    }
  } else if (av.hair === 'undercut') {
    const fade = hueRamp('#2b2d38');
    if (side) {
      p.shaded(10, 3 + y0, 13, 6, hair, true);
      p.rect(10, 8 + y0, 4, 4, fade.base, fade.out);
      p.rect(13, 4 + y0, 6, 1, hair.hi, hair.out);
    } else {
      p.shaded(10, 3 + y0, 12, 6, hair, true);
      p.rect(9, 7 + y0, 1, 5, fade.base, fade.out);
      p.rect(22, 7 + y0, 1, 5, fade.lo, fade.out);
      p.rect(12, 4 + y0, 8, 1, hair.hi, hair.out);
      if (back) {
        p.shaded(10, 6 + y0, 12, 6, hair, true);
        p.rect(10, 12 + y0, 12, 5, fade.base, fade.out);
      }
    }
  } else if (av.hair === 'gondrong') {
    if (side) {
      p.shaded(9, 4 + y0, 13, 6, hair, true);
      p.rect(9, 9 + y0, 4, 7, hair.mid, hair.out);
      p.shaded(5, 8 + y0, 4, 5, hair, true); // tied bun
      p.rect(8, 9 + y0, 1, 3, '#f0c438', hair.out);
    } else {
      p.shaded(9, 4 + y0, 14, 6, hair, true);
      p.rect(9, 8 + y0, 2, 7, hair.mid, hair.out);
      p.rect(21, 8 + y0, 2, 7, hair.lo, hair.out);
      if (back) {
        p.shaded(9, 7 + y0, 14, 10, hair, true);
        p.shaded(13, 10 + y0, 6, 6, hair, true);
        p.rect(13, 10 + y0, 6, 1, '#f0c438', hair.out);
      } else {
        p.rect(10, 8 + y0, 4, 2, hair.base, hair.out);
        p.rect(18, 8 + y0, 4, 2, hair.base, hair.out);
      }
    }
  } else {
    // Textured keriting / curly volume
    if (side) {
      p.shaded(7, 3 + y0, 15, 7, hair, true);
      p.shaded(7, 8 + y0, 6, 7, hair, true);
      p.px(10, 4 + y0, hair.hi, hair.out); p.px(14, 4 + y0, hair.hi, hair.out); p.px(18, 5 + y0, hair.hi, hair.out);
    } else {
      p.shaded(8, 3 + y0, 16, 7, hair, true);
      p.shaded(7, 6 + y0, 3, 7, hair, true);
      p.shaded(22, 6 + y0, 3, 7, hair, true);
      p.px(11, 4 + y0, hair.hi, hair.out); p.px(15, 3 + y0, hair.hi, hair.out); p.px(19, 4 + y0, hair.hi, hair.out);
      if (back) p.shaded(8, 7 + y0, 16, 10, hair, true);
    }
  }

  // ================= 5. GLASSES & HEAD ACCESSORIES =================
  if (!back && av.glasses && av.glasses !== 'none') {
    const gCol = av.glasses === 'gaming' ? '#f0c438' : '#1b1e2b';
    const glint = av.glasses === 'gaming' ? '#ffeb99' : '#c9ecff';
    if (side) {
      p.rect(17, 11 + y0, 4, 3, gCol, '#12131c');
      p.rect(18, 12 + y0, 2, 1, glint, '#12131c');
    } else {
      // Hollow pixel frame showing eye glint inside!
      p.rect(11, 11 + y0, 4, 3, gCol, '#12131c');
      p.px(12, 12 + y0, glint, '#12131c'); p.px(13, 12 + y0, '#1c1824', '#12131c');
      p.rect(17, 11 + y0, 4, 3, gCol, '#12131c');
      p.px(18, 12 + y0, glint, '#12131c'); p.px(19, 12 + y0, '#1c1824', '#12131c');
      p.rect(15, 12 + y0, 2, 1, gCol, '#12131c');
    }
  }

  if (av.accessory === 'beanie') {
    const bn = hueRamp('#282e40');
    p.shaded(9, 2 + y0, 14, 6, bn, true);
    p.rect(9, 7 + y0, 14, 2, '#f0c438', bn.out);
  } else if (av.accessory === 'topi') {
    const cap = hueRamp('#1f2536');
    if (side) {
      p.shaded(9, 3 + y0, 13, 5, cap, true);
      p.rect(19, 7 + y0, 6, 2, '#f0c438', cap.out); // sharp visor
    } else {
      p.shaded(9, 3 + y0, 14, 5, cap, true);
      if (!back) p.rect(10, 7 + y0, 12, 2, '#f0c438', cap.out);
    }
  }

  // Front arm in side view (drawn over torso for proper layering)
  if (side) {
    const nax = 14 + stride * 2;
    if (isCeleb) {
      p.shaded(14, 12 + y0, 3, 9, sleeve, true);
      p.shaded(14, 10 + y0, 3, 3, skin, true);
    } else if (isSit) {
      p.shaded(14, 22 + y0, 6, 3, sleeve, true);
      p.shaded(19, 23 + y0, 3, 3, skin, true);
      p.rect(21, 22 + y0, 3, 4, '#131620', '#0a0b10');
      p.px(22, 23 + y0, '#7fd3ff', '#0a0b10');
    } else {
      p.shaded(nax, 21 + y0, 3, 5, sleeve, true);
      p.shaded(nax, 25 + y0, 3, 5, shortSleeve ? skin : sleeve);
      p.shaded(nax, 30 + y0, 3, 2, skin, true);
    }
  }

  return applyColoredOutline(grid, outGrid);
}

function paintGridToCanvas(grid, ctx) {
  ctx.clearRect(0, 0, W * SCALE, H * SCALE);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const col = grid[y * W + x];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
    }
  }
}

export function createPixelAvatar(initialConfig = {}, opts = {}) {
  const root = new THREE.Group();
  root.name = opts.name || 'pixel-avatar';

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: contactShadowTex(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  root.add(shadow);

  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const spriteMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.5,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const height = opts.height ?? 1.72;
  const width = height * (W / H);
  const spriteMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), spriteMat);
  spriteMesh.position.y = height * 0.5;
  spriteMesh.castShadow = true;
  spriteMesh.receiveShadow = false;
  spriteMesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: tex,
    alphaTest: 0.5,
  });
  root.add(spriteMesh);

  let currentCfg = normalizeAvatar(initialConfig);
  let currentTeam = opts.teamInfo || null;
  let currentIgn = opts.ign || 'PLAYER';
  let currentDir = opts.initialDir || 'down';
  let currentMode = 'idle';
  let currentFrame = 0;
  let frameCache = new Map();
  let animTimer = 0;
  let popT = 0;
  let lastPaintedKey = '';

  function redrawFrame(force = false) {
    const key = `${currentDir}|${currentMode}|${currentFrame}`;
    if (!force && key === lastPaintedKey) return;
    lastPaintedKey = key;
    let grid = frameCache.get(key);
    if (!grid) {
      grid = renderSprite16Bit(currentCfg, currentTeam, currentDir, currentMode, currentFrame);
      frameCache.set(key, grid);
    }
    paintGridToCanvas(grid, ctx);
    tex.needsUpdate = true;
  }

  function applyConfig(nextCfg, teamInfo = currentTeam, ign = currentIgn, triggerPop = false) {
    currentCfg = normalizeAvatar(nextCfg || currentCfg);
    currentTeam = teamInfo ?? currentTeam;
    currentIgn = ign || currentIgn;
    frameCache.clear();
    redrawFrame(true);
    if (triggerPop) popT = 1;
  }

  function updateDirectionFromYaw(worldYaw, camera) {
    let camYaw = 0;
    if (camera) {
      camYaw = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
    }
    spriteMesh.rotation.y = camYaw - root.rotation.y;

    let rel = worldYaw - camYaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const abs = Math.abs(rel);
    if (abs < Math.PI * 0.28) currentDir = 'down';
    else if (abs > Math.PI * 0.72) currentDir = 'up';
    else currentDir = rel > 0 ? 'right' : 'left';
  }

  function setDirection(dir) {
    if (['down', 'up', 'left', 'right'].includes(dir)) {
      currentDir = dir;
      redrawFrame(false);
    }
  }

  function animate(dt, t, mode = 'idle', speedRatio = 0, camera = null) {
    const normMode = mode === 'run' ? 'walk' : (mode === 'talk' ? 'idle' : mode);
    currentMode = normMode;

    if (camera && opts.billboard !== false) {
      updateDirectionFromYaw(root.rotation.y, camera);
    }

    const fps = normMode === 'walk' ? (7.0 + speedRatio * 5.0)
      : normMode === 'celebrate' ? 5.2
      : normMode === 'sit' ? 2.2 : 1.15;
    animTimer += dt * fps;
    const maxFrames = normMode === 'walk' ? 4 : 2;
    currentFrame = Math.floor(animTimer) % maxFrames;

    if (popT > 0) {
      popT = Math.max(0, popT - dt * 4.8);
      const s = Math.sin(popT * Math.PI) * 0.14;
      spriteMesh.scale.set(1 + s, 1 - s * 0.65, 1);
      if (popT === 0) spriteMesh.scale.set(1, 1, 1);
    }

    redrawFrame(false);
  }

  applyConfig(currentCfg, currentTeam, currentIgn, false);

  return {
    root,
    spriteMesh,
    isPixelAvatar: true,
    applyConfig,
    animate,
    setDirection,
    updateDirectionFromYaw,
    getConfig: () => ({ ...currentCfg }),
  };
}

// =====================================================================
// HD-2D 16-BIT HERO SPRITE FOR LAND OF DAWN
// =====================================================================
export function createPixelHeroPawn(teamColorHex, role = 'MID', isPlayer = false) {
  const g = new THREE.Group();
  const pw = 20, ph = 26;
  const canvas = document.createElement('canvas');
  canvas.width = pw * SCALE;
  canvas.height = ph * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const grid = new Array(pw * ph).fill(null);
  const out = new Array(pw * ph).fill(null);
  const px = (x, y, c, oc = '#151222') => {
    if (x < 0 || x >= pw || y < 0 || y >= ph) return;
    grid[y * pw + x] = c; out[y * pw + x] = oc;
  };
  const rect = (x, y, w, h, c, oc) => { for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, c, oc); };

  const armor = hueRamp('#' + new THREE.Color(teamColorHex).getHexString());
  const gold = hueRamp('#f0c438');
  const skin = hueRamp('#d7a272');

  // Boots + legs
  rect(6, 19, 3, 5, armor.lo, armor.out);
  rect(11, 19, 3, 5, armor.lo, armor.out);
  // Cloak / armor chest
  rect(5, 11, 10, 8, armor.base, armor.out);
  rect(5, 11, 10, 2, armor.hi, armor.out);
  rect(9, 12, 2, 6, isPlayer ? gold.hi : '#ffffff', armor.out);
  // Head + crested helmet
  rect(6, 5, 8, 6, skin.base, skin.out);
  rect(5, 3, 10, 3, isPlayer ? gold.base : armor.base, armor.out);
  rect(7, 2, 6, 2, isPlayer ? gold.hi : armor.hi, armor.out);
  px(8, 8, '#1a1526', skin.out); px(11, 8, '#1a1526', skin.out);
  // Role weapon
  if (role === 'JG' || role === 'EXP') {
    rect(15, 7, 2, 11, '#dce8ff', '#22283d');
    rect(14, 15, 4, 2, gold.base, gold.out);
  } else if (role === 'MID' || role === 'ROAM') {
    rect(15, 6, 2, 13, '#8d5b34', '#331d10');
    rect(14, 3, 4, 4, isPlayer ? '#f0c438' : '#7fd3ff', '#1a243d');
  } else {
    rect(15, 9, 3, 8, gold.base, gold.out);
    px(17, 12, '#ffffff', gold.out);
  }

  const final = grid.slice();
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      if (grid[y * pw + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && nx < pw && ny >= 0 && ny < ph && grid[ny * pw + nx]) { final[y * pw + x] = out[ny * pw + nx]; break; }
      }
    }
  }
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      if (!final[y * pw + x]) continue;
      ctx.fillStyle = final[y * pw + x];
      ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide });
  const h = isPlayer ? 1.6 : 1.38;
  const sprite = new THREE.Mesh(new THREE.PlaneGeometry(h * (pw / ph), h), mat);
  sprite.position.y = h * 0.5;
  sprite.castShadow = true;
  sprite.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  g.add(sprite);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 20),
    new THREE.MeshBasicMaterial({ color: isPlayer ? 0xf0c438 : teamColorHex, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  g.userData.sprite = sprite;
  g.userData.ring = ring;
  return g;
}

export function createWarkopMenuBoard() {
  const c = document.createElement('canvas');
  c.width = 48 * 3; c.height = 64 * 3;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#5c3920'; g.fillRect(0, 0, 144, 192);
  g.fillStyle = '#3a2212'; g.fillRect(0, 174, 144, 18);
  g.fillStyle = '#181c22'; g.fillRect(12, 12, 120, 150);
  g.fillStyle = '#f0c438'; g.fillRect(18, 21, 108, 12);
  const items = [
    ['#f4f1ea', 45, 72], ['#ffd23f', 45, 18],
    ['#f4f1ea', 69, 66], ['#ffd23f', 69, 21],
    ['#f4f1ea', 93, 57], ['#ffd23f', 93, 18],
    ['#7fd3ff', 123, 84],
  ];
  for (let i = 0; i < items.length; i++) {
    const [col, y, w] = items[i];
    g.fillStyle = col;
    if (i % 2 === 1 && i < 6) g.fillRect(102, y, w, 9);
    else g.fillRect(21, y, w, 9);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.96, 0.08),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
  );
  board.position.y = 0.48;
  board.rotation.x = -0.14;
  board.castShadow = true;
  return board;
}

// =====================================================================
// FULL-BODY PIXEL CHARACTER PREVIEW (for Image-3 Cozy Pixel RPG Menu)
// =====================================================================
const bodyPreviewCache = new Map();
export function renderPixelFullBodyDataUrl(avatar = {}, teamInfo = null, dir = 'down') {
  const av = normalizeAvatar(avatar);
  const key = JSON.stringify({ av, teamInfo, dir });
  if (bodyPreviewCache.has(key)) return bodyPreviewCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const grid = renderSprite16Bit(av, teamInfo, dir, 'idle', 0);
  paintGridToCanvas(grid, ctx);
  const url = canvas.toDataURL('image/png');
  bodyPreviewCache.set(key, url);
  return url;
}

// =====================================================================
// 16-BIT PIXEL ESPORTS ARENA AUDIENCE CROWD (replaces smooth 3D capsules!)
// 6 distinct pixel fan variants seen from behind cheering toward the stage
// =====================================================================
const crowdTexCache = new Map();
function makeCrowdFanTexture(variant, intl) {
  const key = `crowd_${intl ? 'intl' : 'mpl'}_${variant}`;
  if (crowdTexCache.has(key)) return crowdTexCache.get(key);

  const cw = 20; const ch = 28; const sc = 3;
  const canvas = document.createElement('canvas');
  canvas.width = cw * sc;
  canvas.height = ch * sc;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const grid = new Array(cw * ch).fill(null);
  const out = new Array(cw * ch).fill(null);
  const px = (x, y, c, oc = '#0e1018') => {
    const xi = Math.round(x); const yi = Math.round(y);
    if (xi < 0 || xi >= cw || yi < 0 || yi >= ch || !c) return;
    grid[yi * cw + xi] = c;
    out[yi * cw + xi] = oc;
  };
  const rect = (x, y, w, h, c, oc) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, c, oc);
  };

  const palettes = intl
    ? [
      { top: '#1d4ea6', stripe: '#f0c438', hair: '#1d1c24', skin: '#c48a5a', stick: '#ffd23f', hat: null, raised: true },
      { top: '#9c232b', stripe: '#f4f1ea', hair: '#382317', skin: '#d8a679', stick: '#ff5268', hat: 'cap', raised: true },
      { top: '#242938', stripe: '#38bdf8', hair: '#181920', skin: '#a86e44', stick: '#67d4ff', hat: null, raised: false },
      { top: '#4a2b6e', stripe: '#f0c438', hair: '#543521', skin: '#dfb186', stick: '#d58cff', hat: 'beanie', raised: true },
      { top: '#1e5e56', stripe: '#f4f1ea', hair: '#211c1a', skin: '#b97e51', stick: '#fff1a8', hat: null, raised: false },
      { top: '#c48f1c', stripe: '#161922', hair: '#1c1d26', skin: '#cf9b6e', stick: '#ffd23f', hat: 'cap', raised: true },
    ]
    : [
      { top: '#1d489c', stripe: '#7fd3ff', hair: '#1b1b24', skin: '#c48a5a', stick: '#5cb8ff', hat: null, raised: true },
      { top: '#9e2128', stripe: '#f0c438', hair: '#352218', skin: '#d49e6f', stick: '#ff5c66', hat: 'cap', raised: true },
      { top: '#222836', stripe: '#f0c438', hair: '#181920', skin: '#ad7246', stick: '#ffd23f', hat: null, raised: false },
      { top: '#283652', stripe: '#f4f1ea', hair: '#4a2e1d', skin: '#dfb288', stick: '#5cb8ff', hat: 'beanie', raised: true },
      { top: '#3c2542', stripe: '#f48fb1', hair: '#1c1a22', skin: '#be8354', stick: '#ff707a', hat: null, raised: false },
      { top: '#203b38', stripe: '#f0c438', hair: '#2b1d15', skin: '#cfa073', stick: '#ffd23f', hat: 'cap', raised: true },
    ];
  const cfg = palettes[variant % palettes.length];
  const top = hueRamp(cfg.top);
  const hair = hueRamp(cfg.hair);
  const skin = hueRamp(cfg.skin);

  // Back torso hoodie / team jersey
  rect(5, 14, 10, 12, top.base, top.out);
  rect(5, 14, 3, 12, top.hi, top.out);
  rect(12, 14, 3, 12, top.lo, top.out);
  rect(6, 15, 8, 2, cfg.stripe, top.out); // jersey shoulder stripe
  rect(8, 19, 4, 3, cfg.stripe, top.out); // back team print
  // Neck
  rect(8, 12, 4, 2, skin.mid, skin.out);
  // Head back + hair silhouette
  rect(6, 6, 8, 7, hair.base, hair.out);
  rect(7, 5, 6, 2, hair.hi, hair.out);
  rect(6, 10, 8, 3, hair.lo, hair.out);
  // Ears peeking at sides
  px(5, 9, skin.mid, skin.out); px(14, 9, skin.lo, skin.out);

  if (cfg.hat === 'cap') {
    rect(6, 5, 8, 3, '#1e2436', '#0a0c14');
    rect(7, 4, 6, 2, '#35405e', '#0a0c14');
    rect(8, 7, 4, 1, cfg.stripe, '#0a0c14'); // snapback strap
  } else if (cfg.hat === 'beanie') {
    rect(6, 4, 8, 4, '#39435c', '#0a0c14');
    rect(6, 7, 8, 2, '#242b3d', '#0a0c14');
  }

  // Arms: left resting, right raised cheering with crisp thin pixel lightstick!
  rect(3, 15, 2, 8, top.mid, top.out);
  if (cfg.raised) {
    rect(15, 10, 2, 7, top.base, top.out);
    rect(15, 8, 2, 2, skin.base, skin.out);
    // Crisp thin 2px glowing pixel lightstick
    rect(16, 2, 1, 6, cfg.stick, '#0b0e18');
    px(16, 1, '#ffffff', cfg.stick);
  } else {
    rect(15, 15, 2, 8, top.lo, top.out);
  }

  // Colored outline pass
  const final = grid.slice();
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (grid[y * cw + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && nx < cw && ny >= 0 && ny < ch && grid[ny * cw + nx]) {
          final[y * cw + x] = out[ny * cw + nx] || '#0e1018';
          break;
        }
      }
    }
  }
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const col = final[y * cw + x];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * sc, y * sc, sc, sc);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  crowdTexCache.set(key, tex);
  return tex;
}

export function createPixelCrowd(seatsPos, intl = false) {
  const group = new THREE.Group();
  const variants = 6;
  const buckets = Array.from({ length: variants }, () => []);
  seatsPos.forEach((p, idx) => buckets[idx % variants].push(p));

  const geo = new THREE.PlaneGeometry(0.76, 1.06);
  const batches = [];
  for (let v = 0; v < variants; v++) {
    const items = buckets[v];
    if (!items.length) continue;
    const tex = makeCrowdFanTexture(v, intl);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.5,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    group.add(mesh);
    batches.push({ mesh, items });
  }

  const dummy = new THREE.Object3D();
  function update(t, hype = false) {
    for (const b of batches) {
      for (let i = 0; i < b.items.length; i++) {
        const p = b.items[i];
        const bob = Math.max(0, Math.sin(t * 2.4 + p.ph)) * (hype ? 0.14 : 0.05);
        dummy.position.set(p.x, p.y + 0.52 + bob, p.z);
        dummy.rotation.set(0, p.yaw || 0, Math.sin(t * 2.1 + p.ph) * (hype ? 0.06 : 0.02));
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        b.mesh.setMatrixAt(i, dummy.matrix);
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  update(0, false);
  return { group, update };
}
