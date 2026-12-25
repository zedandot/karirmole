import * as THREE from 'three';

// =====================================================================
// HD-2D PIXEL ENVIRONMENT PROPS (Octopath Traveler Diorama Density)
// - Crisp NearestFilter pixel-art billboards & architectural details
// - Hue-shifted 4-tone foliage, Indonesian street trees, bushes, grass
//   tufts, Indomie/bottle crates, tarkam wall posters, AO contact strips,
//   sagging electrical cables, and background kampung ruko buildings!
// =====================================================================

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

function makePixelSpriteTex(key, w, h, draw, scale = 3) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const grid = new Array(w * h).fill(null);
  const px = (x, y, col) => {
    const xi = Math.round(x); const yi = Math.round(y);
    if (xi >= 0 && xi < w && yi >= 0 && yi < h) grid[yi * w + xi] = col;
  };
  const rect = (x, y, rw, rh, col) => {
    for (let dy = 0; dy < rh; dy++) for (let dx = 0; dx < rw; dx++) px(x + dx, y + dy, col);
  };
  const blob = (cx, cy, rx, ry, col) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx; const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) px(x, y, col);
      }
    }
  };

  draw({ px, rect, blob, w, h });

  // Colored dark semantic outline around sprite edges
  const out = grid.slice();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && grid[ny * w + nx]) {
          out[y * w + x] = '#10151c';
          break;
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = out[y * w + x];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  cache.set(key, tex);
  return tex;
}

function billboardMesh(tex, width, height, shadow = true) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.5,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  m.position.y = height * 0.5;
  if (shadow) {
    m.castShadow = true;
    m.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: tex,
      alphaTest: 0.5,
    });
  }
  grp.add(m);
  return grp;
}

// 1. Lush Layered Indonesian Tropical Street Tree (pohon mangga/ketapang kampung)
export function createPixelTree(variant = 0, height = 3.8) {
  const tex = makePixelSpriteTex(`tree_${variant}`, 36, 44, ({ px, rect, blob }) => {
    const r = seeded(900 + variant * 31);
    // Gnarled bark trunk + roots
    rect(15, 25, 6, 17, '#4d3222');
    rect(16, 25, 2, 17, '#694630');
    rect(19, 27, 2, 15, '#331f16');
    rect(13, 39, 10, 3, '#3c2519');
    // Layered 4-tone hue-shifted leaf canopy (deep indigo-green -> emerald -> sunlit warm olive!)
    const lobes = [
      [18, 17, 13, 10], [11, 19, 8, 7], [25, 19, 8, 7],
      [14, 11, 9, 7], [22, 11, 8, 7], [18, 8, 8, 6],
    ];
    for (const [cx, cy, rx, ry] of lobes) blob(cx, cy + 1, rx, ry, '#173324');
    for (const [cx, cy, rx, ry] of lobes) blob(cx, cy, rx - 1, ry - 1, '#255232');
    for (const [cx, cy, rx, ry] of lobes) blob(cx - 1, cy - 1, rx - 2.5, ry - 2.5, '#3b783c');
    for (const [cx, cy, rx, ry] of lobes) blob(cx - 2, cy - 2, rx - 4.5, ry - 4.2, '#6ca349');
    // Dithered pixel leaf flecks for hand-pixeled richness
    for (let i = 0; i < 65; i++) {
      const lx = 7 + Math.floor(r() * 22);
      const ly = 5 + Math.floor(r() * 20);
      px(lx, ly, r() > 0.45 ? '#8ac259' : '#1b3d28');
    }
  });
  return billboardMesh(tex, height * (36 / 44), height, true);
}

// 2. Dense Pixel Bush with Wildflowers (great for foreground silhouette & wall seams!)
export function createPixelBush(variant = 0, width = 1.45, height = 0.96) {
  const tex = makePixelSpriteTex(`bush_${variant}`, 26, 17, ({ px, blob }) => {
    const r = seeded(1100 + variant * 17);
    const puffs = [[8, 11, 6, 5], [18, 11, 6, 5], [13, 9, 7, 6]];
    for (const [cx, cy, rx, ry] of puffs) blob(cx, cy + 1, rx, ry, '#142d1f');
    for (const [cx, cy, rx, ry] of puffs) blob(cx, cy, rx - 1, ry - 1, '#234f2f');
    for (const [cx, cy, rx, ry] of puffs) blob(cx - 1, cy - 1, rx - 2.4, ry - 2.4, '#3e7c3d');
    for (const [cx, cy, rx, ry] of puffs) blob(cx - 1.5, cy - 2, rx - 4, ry - 3.8, '#73ad4c');
    const flowerCols = variant % 2 === 0 ? ['#f7e38c', '#fff4d4'] : ['#f2a7c8', '#fff4d4'];
    for (let i = 0; i < 7; i++) {
      px(5 + Math.floor(r() * 16), 5 + Math.floor(r() * 8), flowerCols[i % 2]);
    }
  });
  return billboardMesh(tex, width, height, false);
}

// 3. Crisp Pixel Grass Tuft + Wildflower Cluster (breaks up hard ground/curb edges)
export function createPixelGrassTuft(variant = 0, width = 0.72, height = 0.45) {
  const tex = makePixelSpriteTex(`grass_${variant}`, 16, 10, ({ px }) => {
    const blades = [
      [3, 9, 4], [5, 9, 6], [7, 9, 5], [9, 9, 7], [11, 9, 5], [13, 9, 4],
    ];
    for (const [x, y0, len] of blades) {
      for (let i = 0; i < len; i++) {
        const lean = i > 3 ? (x < 8 ? -1 : 1) : 0;
        const col = i < 2 ? '#1a3b24' : i < 4 ? '#346e38' : '#7cb852';
        px(x + lean, y0 - i, col);
      }
    }
    if (variant === 1) { px(5, 3, '#f7df79'); px(11, 4, '#fff6db'); }
    if (variant === 2) { px(8, 2, '#f2a4c7'); px(4, 5, '#f7df79'); }
  });
  return billboardMesh(tex, width, height, false);
}

// 4. Stacked Indonesian Warung Crates (Krat Botol Teh + Kardus Indomie!)
export function createPixelCrates() {
  const tex = makePixelSpriteTex('warkop_crates', 24, 24, ({ rect, px }) => {
    // Bottom green bottle crate
    rect(3, 13, 18, 9, '#24663c');
    rect(3, 13, 18, 2, '#3c9457');
    rect(4, 16, 16, 1, '#164226');
    rect(4, 19, 16, 1, '#164226');
    for (let x = 5; x <= 17; x += 3) {
      rect(x, 11, 2, 2, '#7d4c24'); // glass bottle necks poking out!
      px(x, 10, '#f0c438');
    }
    // Stacked Indomie cardboard box on top-left
    rect(4, 4, 12, 8, '#c99b5d');
    rect(4, 4, 12, 2, '#e3bc82');
    rect(5, 7, 10, 2, '#cc2929'); // red noodle stripe
    rect(6, 7, 6, 1, '#f0c438');
    rect(4, 11, 12, 1, '#8c6638');
  });
  return billboardMesh(tex, 1.05, 1.05, true);
}

// 5. Crisp Pixel Wall Posters (Tarkam Cup / M8 Istanbul / Es Teh Jumbo)
export function createPixelPoster(kind = 'tarkam') {
  const tex = makePixelSpriteTex(`poster_${kind}`, 20, 26, ({ rect, px }) => {
    if (kind === 'tarkam') {
      rect(1, 1, 18, 24, '#e8dec5');
      rect(2, 2, 16, 6, '#b8252a');
      rect(4, 4, 12, 2, '#f0c438'); // TARKAM header
      rect(3, 10, 14, 7, '#1d2845');
      rect(7, 12, 6, 3, '#f0c438'); // golden trophy pixel
      rect(3, 19, 14, 2, '#2b2f3d');
      rect(5, 22, 10, 1, '#b8252a');
    } else if (kind === 'm8') {
      rect(1, 1, 18, 24, '#18142b');
      rect(2, 2, 16, 22, '#241c42');
      rect(3, 3, 14, 3, '#f0c438');
      rect(5, 9, 10, 8, '#3878c9');
      rect(8, 11, 4, 4, '#ffd859');
      rect(3, 19, 14, 2, '#f4f1ea');
    } else {
      rect(1, 1, 18, 24, '#f2e8cf');
      rect(2, 2, 16, 5, '#2b7a4b');
      rect(4, 4, 12, 1, '#ffffff');
      rect(6, 9, 8, 9, '#d47f2a'); // iced tea glass pixel
      rect(7, 10, 6, 2, '#d8f3ff');
      rect(4, 20, 12, 2, '#b8252a');
    }
    // Corner tape dots
    px(2, 2, '#cfc5ad'); px(17, 2, '#cfc5ad');
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.88),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }),
  );
  return m;
}

// 6. Soft Dark Ambient Occlusion Gradient Strip (grounds walls, stairs & furniture like Octopath!)
export function createAoStrip(width, depth, opacity = 0.48) {
  const key = `ao_${Math.round(opacity * 100)}`;
  let tex = cache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, `rgba(8, 7, 16, ${opacity})`);
    gr.addColorStop(0.45, `rgba(8, 7, 16, ${opacity * 0.45})`);
    gr.addColorStop(1, 'rgba(8, 7, 16, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 16, 64);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, tex);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// 7. Authentic Sagging Indonesian Street Power Cable (catenary curve)
export function createPowerLine(a, b, sag = 0.55) {
  const pts = [];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
    const z = a.z + (b.z - a.z) * t;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x181c28, transparent: true, opacity: 0.78 }));
}

// 8. Detailed Indonesian Kampung Ruko / Rumah Background Building (pitched genteng roof + framed glowing windows!)
export function createKampungHouse(w, h, wallMat, roofMat, seed = 1) {
  const g = new THREE.Group();
  const r = seeded(seed * 73);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.8), wallMat);
  body.position.y = h / 2;
  body.receiveShadow = true;
  g.add(body);

  // Timber frame trim & overhanging pitched clay-tile roof (Octopath silhouette!)
  const trimM = new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.88 });
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, 2.8) * 0.78, 1.5, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, 2.8) * 1.08, 1, 2.8 / Math.max(w, 2.8) * 1.12);
  roof.position.y = h + 0.72;
  g.add(roof);

  // Horizontal wooden fascia trim under eaves
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.16, 3.1), trimM);
  eave.position.y = h;
  g.add(eave);

  // Framed warm glowing windows
  const cols = Math.max(2, Math.floor(w / 1.4));
  const winGlowA = new THREE.MeshStandardMaterial({ color: 0xffd78a, emissive: 0xffb84d, emissiveIntensity: 1.5, roughness: 0.4 });
  const winGlowB = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0x5ca4e6, emissiveIntensity: 1.0, roughness: 0.4 });
  const winDark = new THREE.MeshStandardMaterial({ color: 0x161c2c, roughness: 0.7 });
  for (let i = 0; i < cols; i++) {
    const wx = -w / 2 + (i + 0.5) * (w / cols);
    const wy = h * 0.62;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.12), trimM);
    frame.position.set(wx, wy, 1.42);
    g.add(frame);
    const lit = r();
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.62),
      lit < 0.52 ? winGlowA : lit < 0.72 ? winGlowB : winDark,
    );
    pane.position.set(wx, wy, 1.49);
    g.add(pane);
  }
  return g;
}

// 9. Pixel-Art Nusantara Twilight Sunset Backdrop (inspired by The Postman of the Lost Isles!)
// Dithered indigo -> dusty violet -> warm terracotta sunset + glowing golden sun + misty distant hills & city skyline
export function createTwilightSkyBackdrop(width = 68, height = 28) {
  let tex = cache.get('twilight_sky');
  if (!tex) {
    const w = 180; const h = 76;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    const bands = [
      '#141a38', '#1d2448', '#2a2e58', '#3c3866', '#594570', '#87576f', '#c77c60', '#ebae6a', '#f7d07c',
    ];
    const bayer = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ];

    // Ordered dithered sunset sky bands
    for (let y = 0; y < h; y++) {
      const t = Math.min(0.999, Math.pow(y / (h * 0.74), 1.15));
      const pos = t * (bands.length - 1);
      const lo = Math.min(bands.length - 2, Math.floor(pos));
      const frac = pos - lo;
      for (let x = 0; x < w; x++) {
        const thr = bayer[y & 3][x & 3] / 16;
        g.fillStyle = bands[frac > thr ? lo + 1 : lo];
        g.fillRect(x, y, 1, 1);
      }
    }

    // Twinkling pixel stars in upper indigo twilight sky
    const r = seeded(404);
    for (let i = 0; i < 42; i++) {
      const sx = Math.floor(r() * w);
      const sy = Math.floor(r() * 24);
      g.fillStyle = r() > 0.4 ? '#d8e4ff' : '#ffe8a8';
      g.fillRect(sx, sy, 1, 1);
    }

    // Soft pixel twilight clouds catching sunset peach light
    const clouds = [
      [26, 22, 22, 3], [68, 17, 26, 3], [116, 20, 28, 3], [150, 25, 20, 3],
      [42, 33, 24, 2], [96, 31, 30, 3], [134, 36, 22, 2],
    ];
    for (const [cx, cy, cw, ch] of clouds) {
      g.fillStyle = '#534570';
      g.fillRect(cx, cy, cw, ch);
      g.fillStyle = '#e69b6c';
      g.fillRect(cx + 2, cy + ch - 1, cw - 4, 1);
    }

    // Glowing golden setting sun nestled cleanly above the kampung horizon!
    const sunX = 102; const sunY = 44; const sunR = 7;
    for (let y = sunY - 12; y <= sunY + 12; y++) {
      for (let x = sunX - 12; x <= sunX + 12; x++) {
        const d = Math.hypot(x - sunX, y - sunY);
        if (d <= sunR) {
          g.fillStyle = d <= 4.5 ? '#fff3be' : '#ffd166';
          g.fillRect(x, y, 1, 1);
        } else if (d <= 11 && ((x + y) & 1) === 0) {
          g.fillStyle = '#f2a866';
          g.fillRect(x, y, 1, 1);
        }
      }
    }

    // Far misty ridge silhouette (violet-blue atmospheric perspective)
    g.fillStyle = '#333659';
    for (let x = 0; x < w; x++) {
      const hill = Math.floor(47 + Math.sin(x * 0.065) * 6 + Math.sin(x * 0.14 + 1.1) * 3.5);
      g.fillRect(x, hill, 1, h - hill);
    }

    // Mid-far Jakarta skyline & kampung spire silhouettes (tinted dusk navy)
    g.fillStyle = '#212645';
    for (let x = 0; x < w; x++) {
      const ridge = Math.floor(54 + Math.sin(x * 0.08 + 2.4) * 4 + Math.cos(x * 0.19) * 2.5);
      g.fillRect(x, ridge, 1, h - ridge);
    }
    const towers = [
      [18, 41, 6, 20], [26, 45, 5, 16], [56, 43, 7, 18], [66, 46, 5, 16],
      [126, 40, 8, 22], [137, 44, 6, 18], [148, 42, 7, 20], [160, 46, 6, 16],
    ];
    for (const [tx, ty, tw, th] of towers) {
      g.fillStyle = '#1b203b';
      g.fillRect(tx, ty, tw, th);
      g.fillStyle = '#ffd275';
      for (let wy = ty + 3; wy < ty + th - 6; wy += 3) {
        if (((tx + wy) % 5) !== 0) g.fillRect(tx + 1 + ((wy + tx) % Math.max(1, tw - 3)), wy, 1, 1);
      }
    }

    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    cache.set('twilight_sky', tex);
  }

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, fog: false, depthWrite: false }),
  );
  return mesh;
}

// 10. Shimmering Pixel Wet-Asphalt Puddle Reflections (warm amber lantern streaks on dusk rain road!)
export function createPuddleReflection(width = 7.2, depth = 2.4) {
  let tex = cache.get('puddle_refl');
  if (!tex) {
    const w = 72; const h = 24;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const r = seeded(777);

    // Organic pixel puddle mask
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x / w - 0.5) * 2;
        const ny = (y / h - 0.5) * 2;
        const warp = Math.sin(x * 0.25) * 0.14 + Math.cos(y * 0.45) * 0.1;
        if (nx * nx + ny * ny + warp > 0.88) continue;
        // Cool indigo twilight reflection base
        const base = ((x + y) & 1) === 0 ? '#1b2747' : '#24345c';
        g.fillStyle = base;
        g.fillRect(x, y, 1, 1);
      }
    }
    // Warm golden warkop lantern & signboard reflection streaks (pixel ripple bars!)
    const streaks = [
      [14, 7, 10, '#f0b84a'], [20, 11, 12, '#ffcf6b'], [34, 8, 14, '#e67845'],
      [38, 13, 11, '#ffd478'], [50, 9, 9, '#f0b84a'], [26, 15, 8, '#c77c60'],
    ];
    for (const [sx, sy, len, col] of streaks) {
      for (let row = 0; row < 4; row++) {
        const y = sy + row * 2;
        if (y >= h - 2) continue;
        const off = Math.floor((r() - 0.5) * 4);
        const wBar = Math.max(2, len - row * 2);
        g.fillStyle = col;
        g.fillRect(sx + off, y, wBar, 1);
      }
    }

    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    cache.set('puddle_refl', tex);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
