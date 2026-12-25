import * as THREE from 'three';

// HD-2D Pixel-Art PBR Textures (albedo tagged SRGBColorSpace; roughness/bump stay linear).
// Uses crisp NearestFilter logical pixel grids (no blur!) paired with real PBR lighting & reflections.
const cache = new Map();

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePixelTex(w, h, srgb, repeatX, repeatY, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

function cached(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}

// 1. Wet Indonesian night asphalt (pixel grain + crisp stepped rain puddles)
export function wetAsphaltMat() {
  return cached('wetAsphalt_px', () => {
    const rand = seeded(101);
    const puddles = Array.from({ length: 6 }, () => ({
      x: Math.floor(rand() * 48) + 8,
      y: Math.floor(rand() * 48) + 8,
      rx: 6 + Math.floor(rand() * 8),
      ry: 4 + Math.floor(rand() * 6),
    }));

    const map = makePixelTex(64, 64, true, 12, 12, (g, w, h) => {
      g.fillStyle = '#181a24';
      g.fillRect(0, 0, w, h);
      const r = seeded(102);
      const shades = ['#141620', '#1d202c', '#232736', '#10121a'];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (r() < 0.35) {
            g.fillStyle = shades[Math.floor(r() * shades.length)];
            g.fillRect(x, y, 1, 1);
          }
          // Pixel rain puddles
          for (const p of puddles) {
            const dx = (x - p.x) / p.rx;
            const dy = (y - p.y) / p.ry;
            if (dx * dx + dy * dy < 1) {
              g.fillStyle = (x + y) % 3 === 0 ? '#111624' : '#0c0f1a';
              g.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    });

    const roughnessMap = makePixelTex(64, 64, false, 12, 12, (g, w, h) => {
      g.fillStyle = 'rgb(218,218,218)';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          for (const p of puddles) {
            const dx = (x - p.x) / p.rx;
            const dy = (y - p.y) / p.ry;
            if (dx * dx + dy * dy < 1) {
              g.fillStyle = 'rgb(78,78,78)';
              g.fillRect(x, y, 1, 1);
            }
          }
        }
      }
    });

    return new THREE.MeshStandardMaterial({
      map, roughnessMap, roughness: 0.96, metalness: 0.14,
    });
  });
}

// 2. Warkop ceramic pixel tiles with warm checker & dark grout
export function warkopTileMat() {
  return cached('warkopTile_px', () => {
    const map = makePixelTex(32, 32, true, 6, 4, (g) => {
      const r = seeded(201);
      for (let ty = 0; ty < 2; ty++) {
        for (let tx = 0; tx < 2; tx++) {
          const alt = (tx + ty) % 2;
          const x0 = tx * 16; const y0 = ty * 16;
          g.fillStyle = alt ? '#dfd3bc' : '#cfc0a5';
          g.fillRect(x0, y0, 16, 16);
          // Subtle pixel specular top-left bevel
          g.fillStyle = alt ? '#ebe2cf' : '#dcd0b8';
          g.fillRect(x0 + 1, y0 + 1, 13, 1);
          g.fillRect(x0 + 1, y0 + 1, 1, 13);
          // Ceramic speckle pixels
          for (let k = 0; k < 10; k++) {
            g.fillStyle = r() > 0.5 ? '#c4b49a' : '#e6dcc8';
            g.fillRect(x0 + 2 + Math.floor(r() * 12), y0 + 2 + Math.floor(r() * 12), 1, 1);
          }
          // Crisp 1px pixel grout
          g.fillStyle = '#736656';
          g.fillRect(x0, y0, 16, 1);
          g.fillRect(x0, y0, 1, 16);
        }
      }
    });
    const roughnessMap = makePixelTex(32, 32, false, 6, 4, (g) => {
      g.fillStyle = 'rgb(96,96,96)';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgb(235,235,235)';
      g.fillRect(0, 0, 32, 1); g.fillRect(0, 16, 32, 1);
      g.fillRect(0, 0, 1, 32); g.fillRect(16, 0, 1, 32);
    });
    return new THREE.MeshStandardMaterial({
      map, roughnessMap, roughness: 0.9, metalness: 0.04,
    });
  });
}

// 3. Pixel painted concrete plaster wall (subtle dithered texture & bottom trim wear)
export function plasterWallMat(hex) {
  return cached(`plaster_px_${hex}`, () => {
    const col = new THREE.Color(hex);
    const baseR = Math.round(col.r * 255);
    const baseG = Math.round(col.g * 255);
    const baseB = Math.round(col.b * 255);
    const clampC = v => Math.max(0, Math.min(255, v));

    const map = makePixelTex(32, 32, true, 4, 2, (g, w, h) => {
      const r = seeded(301 + (hex & 255));
      g.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (r() < 0.22) {
            const d = r() > 0.5 ? 10 : -12;
            g.fillStyle = `rgb(${clampC(baseR + d)},${clampC(baseG + d)},${clampC(baseB + d)})`;
            g.fillRect(x, y, 1, 1);
          }
          // Subtle bottom moisture dither
          if (y >= h - 4 && (x + y) % 2 === 0) {
            g.fillStyle = `rgb(${clampC(baseR - 22)},${clampC(baseG - 22)},${clampC(baseB - 22)})`;
            g.fillRect(x, y, 1, 1);
          }
        }
      }
    });
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.92, metalness: 0.02,
    });
  });
}

// 4. Pixel corrugated galvanized seng roof
export function corrugatedSengMat(hex = 0x9aa4ac) {
  return cached(`seng_px_${hex}`, () => {
    const col = new THREE.Color(hex);
    const map = makePixelTex(16, 32, true, 2, 4, (g, w, h) => {
      const r = seeded(401);
      g.fillStyle = '#' + col.getHexString();
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(2, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(12, 0, 3, h);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(130,82,48,0.28)' : 'rgba(255,255,255,0.12)';
        g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2, 1);
      }
    });
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.62, metalness: 0.65,
    });
  });
}

// 5. Crisp pixel wood planks (Gaming House parquet / Warkop table wood)
export function woodMat(tone = 'gh', rx = 2, ry = 2) {
  return cached(`wood_px_${tone}_${rx}_${ry}`, () => {
    const isWarm = tone === 'warkop';
    const map = makePixelTex(64, 64, true, rx * 2, ry * 2, (g, w, h) => {
      const r = seeded(isWarm ? 501 : 502);
      const planks = isWarm ? 4 : 8;
      const ph = h / planks;
      const warmPal = ['#7d4d2c', '#8c5833', '#704425', '#966039'];
      const ghPal = ['#5c4230', '#694c37', '#523a29', '#73543d'];
      const pal = isWarm ? warmPal : ghPal;

      for (let i = 0; i < planks; i++) {
        g.fillStyle = pal[i % pal.length];
        g.fillRect(0, i * ph, w, ph);
        // Pixel wood grain flecks
        for (let k = 0; k < 14; k++) {
          g.fillStyle = r() > 0.5 ? 'rgba(255,226,184,0.12)' : 'rgba(18,10,5,0.22)';
          g.fillRect(Math.floor(r() * (w - 6)), i * ph + 1 + Math.floor(r() * (ph - 2)), 3 + Math.floor(r() * 5), 1);
        }
        // Crisp 1px plank seam
        g.fillStyle = '#2d1c12';
        g.fillRect(0, i * ph, w, 1);
        if (!isWarm) g.fillRect((i * 19 + 11) % w, i * ph, 1, ph);
      }
    });
    return new THREE.MeshStandardMaterial({
      map, roughness: isWarm ? 0.78 : 0.68, metalness: 0.04,
    });
  });
}

// 6. Esports arena pixel-tiled dark studio floor
export function arenaFloorMat() {
  return cached('arenaFloor_px', () => {
    const map = makePixelTex(32, 32, true, 12, 12, (g, w, h) => {
      g.fillStyle = '#11141e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#181c2b';
      g.fillRect(1, 1, 14, 14);
      g.fillRect(17, 17, 14, 14);
      g.fillStyle = '#22283c';
      g.fillRect(0, 0, w, 1); g.fillRect(0, 16, w, 1);
      g.fillRect(0, 0, 1, h); g.fillRect(16, 0, 1, h);
    });
    const rough = makePixelTex(32, 32, false, 12, 12, (g, w, h) => {
      g.fillStyle = 'rgb(74,74,74)';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgb(190,190,190)';
      g.fillRect(0, 0, w, 1); g.fillRect(0, 16, w, 1);
      g.fillRect(0, 0, 1, h); g.fillRect(16, 0, 1, h);
    });
    return new THREE.MeshStandardMaterial({
      map, roughnessMap: rough, roughness: 0.9, metalness: 0.38,
    });
  });
}

// 7. Land of Dawn HD-2D pixel mossy grass terrain
export function grassTerrainMat() {
  return cached('lodGrass_px', () => {
    const map = makePixelTex(64, 64, true, 6, 6, (g, w, h) => {
      const r = seeded(701);
      g.fillStyle = '#26532e';
      g.fillRect(0, 0, w, h);
      // Pixel grass clusters & dark mossy patches
      for (let i = 0; i < 42; i++) {
        g.fillStyle = r() > 0.5 ? '#1f4526' : '#316938';
        g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 3 + Math.floor(r() * 4), 2 + Math.floor(r() * 3));
      }
      // Crisp 2px grass blade tufts & rare tiny pixel flowers
      for (let i = 0; i < 95; i++) {
        const gx = Math.floor(r() * (w - 2));
        const gy = Math.floor(r() * (h - 2));
        g.fillStyle = '#478a46';
        g.fillRect(gx, gy, 1, 2);
        g.fillRect(gx + 1, gy + 1, 1, 1);
      }
      for (let i = 0; i < 8; i++) {
        g.fillStyle = r() > 0.5 ? '#f0c438' : '#d6f0ff';
        g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
      }
    });
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.92, metalness: 0.0,
    });
  });
}

// 8. Land of Dawn pixel cobblestone paving lane
export function stoneLaneMat() {
  return cached('lodStone_px', () => {
    const map = makePixelTex(32, 64, true, 1, 8, (g, w, h) => {
      const r = seeded(801);
      g.fillStyle = '#6c6252';
      g.fillRect(0, 0, w, h);
      const stones = ['#aca08a', '#9c907b', '#b8ac95', '#8f836e'];
      for (let row = 0; row < 8; row++) {
        const y0 = row * 8;
        const off = (row % 2) * 4;
        for (let col = -1; col < 4; col++) {
          const x0 = col * 8 + off;
          g.fillStyle = stones[Math.floor(r() * stones.length)];
          g.fillRect(x0 + 1, y0 + 1, 7, 7);
          g.fillStyle = '#c8bda8';
          g.fillRect(x0 + 1, y0 + 1, 6, 1);
        }
      }
      // Crisp stone road edge trim
      g.fillStyle = '#52493b';
      g.fillRect(0, 0, 2, h);
      g.fillRect(w - 2, 0, 2, h);
    });
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.85, metalness: 0.03,
    });
  });
}

// 9. Indonesian Terracotta Clay Roof Tiles (Genteng Kampung HD-2D Pixel)
export function gentengRoofMat() {
  return cached('genteng_px', () => {
    const map = makePixelTex(32, 32, true, 4, 3, (g, w, h) => {
      const r = seeded(911);
      g.fillStyle = '#5e2c1c';
      g.fillRect(0, 0, w, h);
      const cols = ['#8f4228', '#a34e30', '#7a3721', '#b55c3a'];
      for (let row = 0; row < 4; row++) {
        const y0 = row * 8;
        const off = (row % 2) * 4;
        for (let col = -1; col < 5; col++) {
          const x0 = col * 8 + off;
          g.fillStyle = cols[Math.floor(r() * cols.length)];
          g.fillRect(x0 + 1, y0 + 1, 7, 6);
          g.fillStyle = '#cc754e';
          g.fillRect(x0 + 1, y0 + 1, 6, 1);
          g.fillStyle = '#38170e';
          g.fillRect(x0, y0 + 7, 8, 1);
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.02 });
  });
}

// 10. Layered Indonesian Retaining Stone / Terraced Earth Cliff (like Octopath tiered ground!)
export function retainingWallMat() {
  return cached('retaining_px', () => {
    const map = makePixelTex(48, 32, true, 6, 1, (g, w, h) => {
      const r = seeded(922);
      g.fillStyle = '#3d332a';
      g.fillRect(0, 0, w, h);
      // Mossy grass overhang along top 5 pixels!
      g.fillStyle = '#255230';
      g.fillRect(0, 0, w, 4);
      for (let x = 0; x < w; x++) {
        if (r() < 0.65) { g.fillStyle = '#427d3e'; g.fillRect(x, 0, 1, 2); }
        if (r() < 0.4) { g.fillStyle = '#1b3d24'; g.fillRect(x, 4, 1, 2 + Math.floor(r() * 2)); }
      }
      // Stacked rustic river stones / worn brick strata
      const stones = ['#6e6050', '#5c4f42', '#7d6e5c', '#4f4338'];
      for (let row = 1; row < 4; row++) {
        const y0 = row * 7 + 1;
        const off = (row % 2) * 5;
        for (let c = -1; c < 6; c++) {
          const x0 = c * 10 + off;
          g.fillStyle = stones[Math.floor(r() * stones.length)];
          g.fillRect(x0 + 1, y0 + 1, 9, 5);
          g.fillStyle = '#8c7e6a';
          g.fillRect(x0 + 1, y0 + 1, 7, 1);
          g.fillStyle = '#261f1a';
          g.fillRect(x0, y0 + 6, 10, 1);
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.94, metalness: 0.02 });
  });
}

// 11. Crisp Square Flagstone Pixel Sidewalk (Warkop terrace front paving, zero UV stretch!)
export function sidewalkMat() {
  return cached('sidewalk_px', () => {
    const map = makePixelTex(48, 48, true, 9, 1.5, (g, w, h) => {
      const r = seeded(933);
      g.fillStyle = '#4c463d';
      g.fillRect(0, 0, w, h);
      const stones = ['#8c8374', '#807769', '#978d7d', '#756d60'];
      for (let row = 0; row < 3; row++) {
        const y0 = row * 16;
        const off = (row % 2) * 8;
        for (let col = -1; col < 4; col++) {
          const x0 = col * 16 + off;
          g.fillStyle = stones[Math.floor(r() * stones.length)];
          g.fillRect(x0 + 1, y0 + 1, 14, 14);
          g.fillStyle = '#a89f8e';
          g.fillRect(x0 + 1, y0 + 1, 13, 1);
          g.fillRect(x0 + 1, y0 + 1, 1, 13);
          // Subtle mossy fleck in sidewalk cracks
          if (r() < 0.28) {
            g.fillStyle = '#3b6637';
            g.fillRect(x0 + 1 + Math.floor(r() * 4), y0 + 14, 2, 1);
          }
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.03 });
  });
}
