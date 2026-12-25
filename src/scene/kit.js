import * as THREE from 'three';
import { createPixelAvatar } from './pixelSprites.js';
import { createSoftBeamMaterial } from './shaders.js';

const matCache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.r ?? 0.72,
    metalness: o.m ?? 0,
    emissive: o.e ?? 0x000000,
    emissiveIntensity: o.ei ?? 1,
    transparent: !!o.t,
    opacity: o.o ?? 1,
    flatShading: !!o.flat,
  });
  matCache.set(key, m);
  return m;
}
export function glow(color, intensity = 2) {
  return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 1 });
}
export function basic(color, o = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: !!o.t,
    opacity: o.o ?? 1,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !o.add,
    side: o.side ?? THREE.FrontSide,
  });
}

export function box(w, h, d, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof material === 'object' && material.isMaterial ? material : mat(material));
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
export function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material.isMaterial ? material : mat(material));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- canvas textures (100% crisp pixel-art NearestFilter) ----------
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.userData = { canvas: c, ctx: g, draw };
  return t;
}
export function redraw(tex, draw) {
  const { canvas, ctx } = tex.userData;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  draw(ctx, canvas.width, canvas.height);
  tex.needsUpdate = true;
}
export function fitText(g, text, maxW, size, weight = '700', family = '"Silkscreen", "Pixelify Sans", monospace') {
  let s = size;
  do { g.font = `${weight} ${s}px ${family}`; s -= 2; } while (g.measureText(text).width > maxW && s > 10);
}

// ---------- people (HD-2D Pixel Art seated/standing sprites for squad & stage booths) ----------
const PIXEL_SKINS = ['sawo', 'kuning', 'cerah', 'coklat', 'gelap'];
const PIXEL_HAIRS = ['comma', 'cepak', 'mullet', 'undercut', 'keriting'];
const PIXEL_HCOLS = ['hitam', 'coklat', 'ash'];
const PIXEL_TOPS = ['kaos_warkop', 'hoodie_lokal', 'varsity_gang'];
const PIXEL_TCOLS = ['karbon', 'marun', 'navy', 'hijau', 'putih'];
let npcSeed = 0;

export function person(shirt = 0x3366ff, o = {}) {
  const idx = npcSeed++;
  const hex = typeof shirt === 'number' ? ('#' + new THREE.Color(shirt).getHexString()) : String(shirt);
  const av = createPixelAvatar(
    {
      skin: PIXEL_SKINS[idx % PIXEL_SKINS.length],
      face: idx % 2 === 0 ? 'fokus' : 'santai',
      hair: PIXEL_HAIRS[idx % PIXEL_HAIRS.length],
      hairColor: PIXEL_HCOLS[idx % PIXEL_HCOLS.length],
      top: o.headset ? 'jersey_pro' : PIXEL_TOPS[idx % PIXEL_TOPS.length],
      topColor: PIXEL_TCOLS[idx % PIXEL_TCOLS.length],
      bottom: o.headset ? 'jogger_sneaker' : 'pendek_sandal',
      glasses: idx % 4 === 0 ? 'kotak' : 'none',
      accessory: o.headset ? 'headset_leher' : 'none',
      jerseyNo: 1 + (idx % 12),
    },
    {
      name: `seated-pixel-${idx}`,
      teamInfo: { color: hex, accent: '#f0c438', short: 'PRO' },
      height: 1.56,
      initialDir: o.dir || 'down',
      billboard: false,
    },
  );
  // Keep userData compatibility with existing sets.js update loops
  av.root.userData.pixelAvatar = av;
  av.root.userData.sit = o.sit !== false;
  av.root.userData.head = { rotation: { x: 0, y: 0 } };
  av.root.userData.hair = { rotation: { x: 0, y: 0 } };
  return av.root;
}

export function plasticChair(color) {
  const g = new THREE.Group();
  const m = mat(color, { r: 0.38, m: 0.04 });
  g.add(box(0.48, 0.05, 0.46, m, 0, 0.44, 0));
  const back = box(0.48, 0.45, 0.05, m, 0, 0.7, -0.22); back.rotation.x = -0.12; g.add(back);
  for (const [x, z] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) {
    g.add(cyl(0.022, 0.03, 0.44, m, x, 0.22, z, 6));
  }
  return g;
}

export function stars(n = 500, r = 70) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.45 * Math.PI;
    p[i * 3] = r * Math.cos(th) * Math.sin(ph + 0.6);
    p[i * 3 + 1] = 8 + r * Math.cos(ph) * 0.6;
    p[i * 3 + 2] = r * Math.sin(th) * Math.sin(ph + 0.6) - 20;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.8 }));
}

export function lightBeam(color, len = 9, radius = 1.6, opacity = 0.15) {
  const geo = new THREE.ConeGeometry(radius, len, 28, 1, true);
  geo.translate(0, -len / 2, 0);
  return new THREE.Mesh(geo, createSoftBeamMaterial(color, opacity));
}

export function hexToNum(h) { return typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16); }
