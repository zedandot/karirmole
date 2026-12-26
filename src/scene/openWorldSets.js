import * as THREE from 'three';
import { MPL_TEAMS } from '../data/db.js';
import { basic, box, canvasTex, cyl, fitText, glow, hexToNum, mat, person, redraw } from './kit.js';
import { arenaFloorMat, plasterWallMat, warkopTileMat, woodMat } from './pbr.js';
import { createAoStrip, createPixelPoster } from './pixelProps.js';
import { createPixelAvatar, createPixelCrowd } from './pixelSprites.js';
import { createFootstepDust } from './playerController.js';
import { createDustMotes, createSteamWisps } from './shaders.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function makeMoveRing() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.34, 24),
    basic(0xf0c438, { t: true, o: 0.85, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  return ring;
}

const WINDOW_SKY_COLORS = [0x88c8ff, 0x5ab2ff, 0xe88a54, 0x131a36];

// =====================================================================
// 1. KAMAR KOSAN & TROPHY ROOM (Markas Awal + Tidur + Live Stream + Piala)
// =====================================================================
export function buildKosan(assets) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141724);
  scene.fog = new THREE.FogExp2(0x141724, 0.025);
  const hemi = new THREE.HemisphereLight(0xc8d2ff, 0x3b2c20, 0.72);
  scene.add(hemi);

  const bulb = new THREE.PointLight(0xffd28e, 14, 15, 1.5);
  bulb.position.set(0, 3.3, 0.4);
  bulb.castShadow = true;
  scene.add(bulb);
  const ledStrip = new THREE.PointLight(0x52c8ff, 5.5, 9, 1.7);
  ledStrip.position.set(0.2, 2.2, -2.8);
  scene.add(ledStrip);

  // Lantai kayu kosan hangat + karpet piksel
  scene.add(box(10.2, 0.16, 8.6, woodMat('kosan', 3, 2), 0, -0.08, 0.2));
  scene.add(box(4.6, 0.03, 2.8, mat(0x283856, { r: 0.95 }), 0.2, 0.015, 1.0, false));
  scene.add(box(4.2, 0.035, 2.4, mat(0x3a5178, { r: 0.95 }), 0.2, 0.018, 1.0, false));

  // Dinding krem + wainscoting hijau sage khas kosan Indo
  scene.add(box(10.2, 3.8, 0.22, plasterWallMat(0xefe2c2), 0, 1.9, -4.1));
  scene.add(box(0.22, 3.8, 8.6, plasterWallMat(0xe5d6b3), -5.1, 1.9, 0.2));
  scene.add(box(0.22, 3.8, 8.6, plasterWallMat(0xe5d6b3), 5.1, 1.9, 0.2));
  scene.add(box(9.9, 1.0, 0.06, plasterWallMat(0x547864), 0, 0.52, -3.96, false));
  scene.add(box(9.9, 0.08, 0.1, mat(0x4a311e, { r: 0.85 }), 0, 1.04, -3.94));

  const aoBack = createAoStrip(9.8, 0.75, 0.45); aoBack.position.set(0, 0.014, -3.6); scene.add(aoBack);

  // Jendela kosan dengan langit dinamis sesuai Pagi/Siang/Sore/Malam!
  const winPaneMat = glow(0xe88a54, 1.35);
  scene.add(box(2.1, 1.5, 0.08, mat(0x472f1c, { r: 0.8 }), -2.6, 2.25, -3.96));
  scene.add(box(1.85, 1.25, 0.09, winPaneMat, -2.6, 2.25, -3.94, false));
  scene.add(box(0.08, 1.28, 0.12, mat(0x472f1c), -2.6, 2.25, -3.91, false));
  scene.add(box(1.88, 0.08, 0.12, mat(0x472f1c), -2.6, 2.25, -3.91, false));

  // Kasur Kosan + bantal + guling khas Indonesia (kiri)
  const bed = new THREE.Group();
  bed.add(box(1.9, 0.34, 2.8, woodMat('bed', 1, 1), 0, 0.17, 0));
  bed.add(box(1.76, 0.24, 2.66, mat(0xeef2f7, { r: 0.9 }), 0, 0.44, 0));
  bed.add(box(1.78, 0.26, 1.75, mat(0x2d5ca8, { r: 0.88 }), 0, 0.46, 0.45)); // selimut biru
  bed.add(box(0.75, 0.16, 0.45, mat(0xf7efe0, { r: 0.92 }), -0.35, 0.62, -0.95)); // bantal
  const guling = cyl(0.14, 0.14, 1.15, mat(0xf0c438, { r: 0.9 }), 0.46, 0.63, -0.15, 10);
  guling.rotation.x = Math.PI / 2;
  bed.add(guling);
  bed.position.set(-3.7, 0, -1.65);
  scene.add(bed);

  // Meja Setup Gaming + Laptop + Ring Light (tengah belakang)
  scene.add(box(2.7, 0.1, 1.15, woodMat('desk', 1, 1), 0.35, 0.82, -3.25));
  for (const [lx, lz] of [[-0.85, -3.7], [1.55, -3.7], [-0.85, -2.8], [1.55, -2.8]]) {
    scene.add(box(0.1, 0.82, 0.1, mat(0x222630), lx, 0.41, lz));
  }
  // Monitor & laptop screen
  scene.add(box(1.05, 0.64, 0.07, mat(0x161922), 0.35, 1.32, -3.52));
  const monScreen = box(0.95, 0.54, 0.04, glow(0x3fa9ff, 1.25), 0.35, 1.32, -3.48, false);
  scene.add(monScreen);
  scene.add(box(0.14, 0.24, 0.14, mat(0x252a38), 0.35, 0.96, -3.52));
  // Ring light stream di samping monitor
  scene.add(cyl(0.03, 0.04, 1.1, mat(0x23262f), 1.35, 1.35, -3.45, 8));
  const ringLightMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.035, 8, 20),
    glow(0xfff4d6, 2.2),
  );
  ringLightMesh.position.set(1.35, 1.98, -3.42);
  scene.add(ringLightMesh);
  // Kursi gaming kosan
  const chair = new THREE.Group();
  chair.add(box(0.58, 0.1, 0.55, mat(0x262b38), 0, 0.46, 0));
  chair.add(box(0.56, 0.72, 0.1, mat(0x991b22), 0, 0.84, 0.24));
  chair.add(cyl(0.05, 0.05, 0.45, mat(0x1c202a), 0, 0.23, 0, 8));
  chair.position.set(0.35, 0, -2.15);
  scene.add(chair);

  // Poster dinding + LED gamer bar
  const pM8 = createPixelPoster('m8'); pM8.position.set(0.35, 2.55, -3.96); scene.add(pM8);
  const rgbBar = box(2.8, 0.07, 0.07, glow(0xf0c438, 2.2), 0.35, 1.92, -3.94, false);
  scene.add(rgbBar);

  // Rak Piala & Dinding Pajangan Jersey (Open wooden bookcase so trophies gleam clearly!)
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(3.45, 0, -3.45);
  scene.add(trophyGroup);
  const shelfM = woodMat('shelf', 1, 1);
  trophyGroup.add(box(2.1, 1.75, 0.08, mat(0x2d2015, { r: 0.9 }), 0, 0.88, -0.24)); // back panel
  trophyGroup.add(box(0.1, 1.75, 0.54, shelfM, -1.0, 0.88, 0)); // left side
  trophyGroup.add(box(0.1, 1.75, 0.54, shelfM, 1.0, 0.88, 0));  // right side
  trophyGroup.add(box(2.1, 0.1, 0.56, shelfM, 0, 1.75, 0));     // top cap
  trophyGroup.add(box(2.0, 0.08, 0.52, shelfM, 0, 1.18, 0));    // upper shelf
  trophyGroup.add(box(2.0, 0.08, 0.52, shelfM, 0, 0.62, 0));    // lower shelf
  trophyGroup.add(box(2.0, 0.1, 0.54, shelfM, 0, 0.05, 0));     // base
  // Starter framed team photo & tiny headset stand on bottom shelf so shelf looks cozy even at 0 trophies
  trophyGroup.add(box(0.34, 0.26, 0.06, mat(0xf5edd4), -0.58, 0.22, 0.05));
  trophyGroup.add(box(0.28, 0.2, 0.07, mat(0x284a8c), -0.58, 0.22, 0.06));
  trophyGroup.add(box(0.22, 0.12, 0.22, mat(0xf0c438), 0.55, 0.16, 0.06));

  const dynamicTrophies = new THREE.Group();
  trophyGroup.add(dynamicTrophies);

  // Bingkai jersey pajangan di dinding kanan
  const jerseyTex = canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#1b2236'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0c438'; g.fillRect(4, 4, w - 8, 4); g.fillRect(4, h - 8, w - 8, 4);
    g.fillStyle = '#fff8dc'; g.textAlign = 'center';
    fitText(g, 'TROPHY ROOM', w - 24, 24);
    g.fillText('TROPHY ROOM', w / 2, 72);
    g.fillStyle = '#bcc5da'; g.font = '700 14px "DotGothic16", monospace';
    g.fillText('Kumpulkan Piala & Jersey', w / 2, 108);
  });
  const jerseyFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.18),
    new THREE.MeshBasicMaterial({ map: jerseyTex }),
  );
  jerseyFrame.position.set(4.96, 2.25, -1.65);
  jerseyFrame.rotation.y = -Math.PI / 2;
  scene.add(jerseyFrame);

  // Lemari Baju Kosan (kanan depan)
  const lockerSlot = new THREE.Group();
  lockerSlot.position.set(4.45, 0, 1.35);
  scene.add(lockerSlot);
  const fbLocker = new THREE.Group();
  fbLocker.add(box(0.88, 1.85, 1.1, woodMat('wardrobe', 1, 1), 0, 0.92, 0));
  fbLocker.add(box(0.06, 0.4, 0.06, mat(0xf0c438), -0.45, 0.95, 0.14));
  fbLocker.add(box(0.06, 0.4, 0.06, mat(0xf0c438), -0.45, 0.95, -0.14));
  lockerSlot.add(fbLocker);
  assets?.attachSlot('locker', lockerSlot, fbLocker, { targetHeight: 1.85, rotationY: -Math.PI / 2 });

  // Pintu keluar kosan (kiri depan) + keset
  scene.add(box(0.16, 2.25, 1.25, woodMat('door', 1, 1), -4.96, 1.12, 2.45));
  scene.add(box(0.18, 0.12, 0.12, mat(0xf0c438), -4.88, 1.05, 2.82));
  scene.add(box(0.7, 0.03, 1.05, mat(0x94242c, { r: 0.95 }), -4.3, 0.015, 2.45, false));

  const motes = createDustMotes(28, { cx: 0, cy: 1.8, cz: -0.5, sx: 4.5, sy: 2.2, sz: 3.5 }, 0xffe0a8, 5.2);
  scene.add(motes);

  const playerAvatar = createPixelAvatar({}, { name: 'player-kosan', initialDir: 'down' });
  playerAvatar.root.position.set(0.2, 0, 1.45);
  scene.add(playerAvatar.root);

  const moveRing = makeMoveRing();
  moveRing.position.y = 0.025;
  scene.add(moveRing);
  const dust = createFootstepDust(scene, 14);

  const walkBounds = { minX: -4.2, maxX: 4.0, minZ: -1.8, maxZ: 3.35 };
  const colliders = [
    { minX: -4.8, maxX: -2.6, minZ: -3.15, maxZ: -0.15 }, // kasur
    { minX: -1.1, maxX: 1.8, minZ: -3.9, maxZ: -2.45 },   // meja setup
    { minX: 2.3, maxX: 4.6, minZ: -3.9, maxZ: -2.9 },     // rak piala
    { minX: 3.85, maxX: 5.0, minZ: 0.7, maxZ: 2.0 },      // lemari
  ];

  const interactables = [
    { id: 'kosan_bed', kind: 'sleep', label: 'Kasur Kosan', action: 'Tidur Ganti Hari & Pulihkan Energi 100%', pos: V(-2.5, 1.2, -1.2), focus: V(-3.5, 0.8, -1.6), radius: 2.2 },
    { id: 'kosan_stream', kind: 'stream', label: 'Meja Live & Push Rank', action: 'Mulai Live Streaming Malam / Push Rank', pos: V(0.35, 1.35, -1.85), focus: V(0.35, 1.3, -3.4), radius: 2.25 },
    { id: 'kosan_trophies', kind: 'trophy', label: 'Rak Piala & Jersey', action: 'Buka Koleksi Trophy Room', pos: V(3.35, 1.45, -2.55), focus: V(3.45, 1.3, -3.4), radius: 2.25 },
    { id: 'kosan_wardrobe', kind: 'wardrobe', label: 'Lemari Gaya Kosan', action: 'Ganti Gaya, Rambut & Jersey', pos: V(3.6, 1.35, 1.35), focus: V(4.45, 1.2, 1.35), radius: 2.2 },
    { id: 'kosan_door', kind: 'ojol', label: 'Pintu Kosan (Ojol GoMole)', action: 'Pindah ke Warkop / Mall / GH / XO Hall', pos: V(-4.0, 1.35, 2.45), focus: V(-4.8, 1.2, 2.45), radius: 2.2 },
  ];

  return {
    scene,
    cam: { pos: V(4.6, 3.8, 6.4), target: V(0, 1.15, -1.6), amp: 0.9, speed: 0.06 },
    followCam: { offset: V(0.5, 4.1, 5.4), minX: -2.2, maxX: 2.2, minZ: -0.2, maxZ: 2.2 },
    playerAvatar,
    spawnPos: V(0.2, 0, 1.45),
    npcs: [],
    walkBounds,
    colliders,
    interactables,
    moveRing,
    spawnDust: (x, z) => dust.spawn(x, z),
    setPlayerAppearance: (av, teamInfo, ign, pop) => playerAvatar.applyConfig(av, teamInfo, ign, pop),
    setTimeSlot(slot = 2) {
      const idx = ((slot % 4) + 4) % 4;
      winPaneMat.emissive.setHex(WINDOW_SKY_COLORS[idx]);
      winPaneMat.emissiveIntensity = idx === 3 ? 0.65 : idx === 2 ? 1.55 : 1.9;
      bulb.intensity = idx === 3 ? 15.5 : idx === 2 ? 13.5 : 10.5;
      hemi.intensity = idx === 3 ? 0.58 : idx === 2 ? 0.74 : 0.96;
    },
    configure(o = {}) {
      // Rebuild 3D golden trophies on shelf based on real trophies count!
      while (dynamicTrophies.children.length) dynamicTrophies.remove(dynamicTrophies.children[0]);
      const count = Math.min(8, o.trophyCount || 0);
      for (let i = 0; i < count; i++) {
        const row = i < 4 ? 0 : 1;
        const col = i % 4;
        const cup = new THREE.Group();
        cup.add(box(0.18, 0.07, 0.18, mat(0x222630), 0, 0.035, 0));
        cup.add(cyl(0.12, 0.06, 0.24, mat(0xf0c438, { m: 0.7, r: 0.25 }), 0, 0.19, 0, 8));
        cup.position.set(-0.66 + col * 0.44, row === 0 ? 1.22 : 0.66, 0.04);
        dynamicTrophies.add(cup);
      }
      const teams = o.jerseys || [];
      redraw(jerseyTex, (g, w, h) => {
        g.fillStyle = '#1b2236'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#f0c438'; g.fillRect(4, 4, w - 8, 4); g.fillRect(4, h - 8, w - 8, 4);
        g.fillStyle = '#fff8dc'; g.textAlign = 'center';
        fitText(g, `TROPHY ROOM (${o.trophyCount || 0})`, w - 20, 20);
        g.fillText(`TROPHY ROOM (${o.trophyCount || 0})`, w / 2, 48);
        g.fillStyle = '#f0c438'; g.font = '700 14px "DotGothic16", monospace';
        g.fillText(teams.length ? `Jersey: ${teams.slice(-2).join(', ')}` : 'Jersey: Pemain Publik', w / 2, 92);
        g.fillStyle = '#bcc5da'; g.fillText('Tekan [E] di Rak Piala', w / 2, 126);
      });
    },
    update(dt, t) {
      motes.userData.shaderMat.uniforms.uTime.value = t % 1000;
      dust.update(dt);
      monScreen.material.emissiveIntensity = 1.15 + Math.sin(t * 3.5) * 0.12;
      ringLightMesh.material.emissiveIntensity = 2.0 + Math.sin(t * 2.2) * 0.25;
      rgbBar.material.emissiveIntensity = 1.9 + Math.sin(t * 1.8) * 0.3;
    },
  };
}

// =====================================================================
// 2. MALL & TOKO GADGET "ROXY TECH PLAZA + KAFE SENJA"
// =====================================================================
export function buildMall(assets) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161f33);
  scene.fog = new THREE.FogExp2(0x161f33, 0.02);
  const hemi = new THREE.HemisphereLight(0xdbe8ff, 0x3b3329, 0.92);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1d6, 0.95);
  key.position.set(5, 11, 7); key.castShadow = true;
  scene.add(key);

  const cyanGlow = new THREE.PointLight(0x4dd2ff, 12, 12, 1.5); cyanGlow.position.set(-3.4, 2.8, -1.8); scene.add(cyanGlow);
  const cafeGlow = new THREE.PointLight(0xffb562, 14, 13, 1.5); cafeGlow.position.set(3.3, 2.8, -1.5); scene.add(cafeGlow);

  // Lantai atrium mall terang + koridor
  scene.add(box(15.5, 0.16, 11.2, warkopTileMat(), 0, -0.08, 0.4));
  scene.add(box(15.5, 4.2, 0.25, plasterWallMat(0xd9d2c5), 0, 2.1, -4.6));
  scene.add(box(0.25, 4.2, 11.2, plasterWallMat(0xcac3b5), -7.7, 2.1, 0.4));
  scene.add(box(0.25, 4.2, 11.2, plasterWallMat(0xcac3b5), 7.7, 2.1, 0.4));

  // KIRI: Konter Toko Gadget "ROXY TECH"
  const shopTex = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#122548'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4dd2ff'; g.fillRect(4, 4, w - 8, 5); g.fillRect(4, h - 9, w - 8, 5);
    g.fillStyle = '#ffffff'; g.textAlign = 'center';
    fitText(g, 'ROXY TECH & GADGET', w - 36, 36);
    g.fillText('ROXY TECH & GADGET', w / 2, 54);
    g.fillStyle = '#f0c438'; g.font = '700 18px "Silkscreen", monospace';
    g.fillText('HP FLAGSHIP * FINGER SLEEVE * COOLER', w / 2, 82);
  });
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.92), new THREE.MeshBasicMaterial({ map: shopTex }));
  shopSign.position.set(-3.6, 2.55, -4.42);
  scene.add(shopSign);

  // Etalase kaca gadget
  scene.add(box(4.6, 1.05, 0.95, mat(0x213254, { r: 0.35, m: 0.3 }), -3.6, 0.52, -2.5));
  scene.add(box(4.45, 0.12, 0.85, glow(0x52c8ff, 0.75), -3.6, 1.08, -2.5, false));
  for (let i = 0; i < 4; i++) {
    scene.add(box(0.32, 0.22, 0.18, glow(i % 2 ? 0xf0c438 : 0x52c8ff, 1.2), -5.0 + i * 0.95, 1.24, -2.5, false));
  }

  // KANAN: Kafe Kopi Senja (Spot Hangout Nadia & Rhea!)
  const cafeTex = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#4a2b16'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0c438'; g.fillRect(4, 4, w - 8, 5); g.fillRect(4, h - 9, w - 8, 5);
    g.fillStyle = '#fff5dc'; g.textAlign = 'center';
    fitText(g, 'KOPI SENJA CAFE', w - 36, 38);
    g.fillText('KOPI SENJA CAFE', w / 2, 54);
    g.fillStyle = '#ffd68a'; g.font = '700 18px "Silkscreen", monospace';
    g.fillText('HANGOUT * MABAR * KONTEN', w / 2, 82);
  });
  const cafeSign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.92), new THREE.MeshBasicMaterial({ map: cafeTex }));
  cafeSign.position.set(3.4, 2.55, -4.42);
  scene.add(cafeSign);

  // 2 meja kafe hangat + kopi berasap
  for (const [tx, tz] of [[2.2, -1.65], [4.75, -1.25]]) {
    scene.add(cyl(0.58, 0.58, 0.08, woodMat('cafe', 1, 1), tx, 0.78, tz, 12));
    scene.add(cyl(0.08, 0.18, 0.76, mat(0x282019), tx, 0.38, tz, 8));
    scene.add(cyl(0.07, 0.06, 0.14, mat(0xf6f0e2), tx - 0.15, 0.89, tz, 8));
    scene.add(cyl(0.07, 0.06, 0.14, mat(0xf6f0e2), tx + 0.18, 0.89, tz + 0.1, 8));
  }
  const steam = createSteamWisps([V(2.05, 0.98, -1.65), V(4.9, 0.98, -1.15)], 14);
  scene.add(steam);

  // Booth Turnamen Mall Komunitas (kanan depan)
  scene.add(box(2.2, 2.2, 0.2, mat(0x991b22), 5.65, 1.1, 2.65));
  scene.add(box(1.9, 1.2, 0.06, glow(0xf0c438, 0.9), 5.65, 1.5, 2.52, false));
  const pTarkam = createPixelPoster('tarkam'); pTarkam.position.set(5.65, 1.55, 2.48); scene.add(pTarkam);

  // Tanaman pot mall
  for (const [px, pz] of [[-0.2, -3.5], [-6.6, 2.2], [6.6, -3.2]]) {
    const pSlot = new THREE.Group();
    pSlot.position.set(px, 0, pz);
    scene.add(pSlot);
    assets?.attachSlot('plant_can', pSlot, null, { targetHeight: 0.95 });
  }

  // Player + 3 NPC (Mbak Sinta Gadget, Nadia BA/Host, Rhea Streamer)
  const playerAvatar = createPixelAvatar({}, { name: 'player-mall', initialDir: 'up' });
  playerAvatar.root.position.set(-0.2, 0, 2.75);
  scene.add(playerAvatar.root);

  const npcSinta = createPixelAvatar(
    { skin: 'cerah', face: 'senyum', hair: 'gondrong', hairColor: 'hitam', top: 'jaket_esport', topColor: 'navy', bottom: 'jogger_sneaker', glasses: 'kotak', accessory: 'none' },
    { name: 'npc-sinta', ign: 'SINTA', initialDir: 'down' },
  );
  npcSinta.root.position.set(-3.6, 0, -3.55);
  scene.add(npcSinta.root);

  const npcNadia = createPixelAvatar(
    { skin: 'cerah', face: 'senyum', hair: 'gondrong', hairColor: 'coklat', top: 'varsity_gang', topColor: 'marun', bottom: 'jogger_sneaker', glasses: 'none', accessory: 'none' },
    { name: 'npc-nadia', ign: 'NADIA', initialDir: 'left' },
  );
  npcNadia.root.position.set(2.15, 0, -2.55);
  scene.add(npcNadia.root);

  const npcRhea = createPixelAvatar(
    { skin: 'kuning', face: 'fokus', hair: 'mullet', hairColor: 'biru', top: 'hoodie_lokal', topColor: 'karbon', bottom: 'cargo_street', glasses: 'gaming', accessory: 'headset_leher' },
    { name: 'npc-rhea', ign: 'RHEA', initialDir: 'left' },
  );
  npcRhea.root.position.set(4.85, 0, -2.25);
  scene.add(npcRhea.root);

  const npcs = [
    { id: 'sinta', name: 'Mbak Sinta', role: 'Toko Gadget Roxy', avatar: npcSinta, pos: V(-3.6, 1.9, -3.55), barks: ['Finger Sleeve Pro stok baru nih kak!', 'HP panas pas war? Pasang Peltier Cooler!', 'Upgrade flagship biar 120 FPS anti-lag!'] },
    { id: 'nadia', name: 'Nadia', role: 'BA & Host Panggung', avatar: npcNadia, pos: V(2.15, 1.9, -2.55), barks: ['Eh ketemu di kafe! Lagi break latihan?', 'Kalau kamu lolos panggung, aku nonton paling depan!', 'Ngopi bentar yuk sebelum jadwal padat!'] },
    { id: 'rhea', name: 'Rhea', role: 'Streamer & Creator', avatar: npcRhea, pos: V(4.85, 1.9, -2.25), barks: ['Live malem nanti mau kolab mabar gak?', 'Mekanik lu makin serem bro, yuk bikin konten!', 'Haters di chat tinggal di-roast balik aja!'] },
  ];

  const moveRing = makeMoveRing();
  moveRing.position.y = 0.025;
  scene.add(moveRing);
  const dust = createFootstepDust(scene, 14);

  const walkBounds = { minX: -6.2, maxX: 6.1, minZ: -1.45, maxZ: 3.9 };
  const colliders = [
    { minX: -6.0, maxX: -1.2, minZ: -3.2, maxZ: -1.85 }, // etalase gadget
    { minX: 1.5, maxX: 2.9, minZ: -2.25, maxZ: -1.05 },  // meja kafe 1
    { minX: 4.1, maxX: 5.45, minZ: -1.9, maxZ: -0.65 },  // meja kafe 2
    { minX: 4.45, maxX: 6.8, minZ: 2.0, maxZ: 3.3 },     // booth turnamen
  ];

  const interactables = [
    { id: 'mall_gadget', kind: 'shop_gadget', npcId: 'sinta', label: 'Toko Gadget Roxy', action: 'Upgrade HP, Finger Sleeve, Cooler & IEM', pos: V(-3.55, 1.4, -1.6), focus: V(-3.6, 1.3, -2.6), radius: 2.4 },
    { id: 'mall_nadia', kind: 'hangout', npcId: 'nadia', relId: 'nadia', label: 'Nadia (BA & Host)', action: 'Ngopi & Hangout (+Affinity / Dilihat Ayang)', pos: V(2.15, 1.4, -0.95), focus: V(2.15, 1.4, -2.2), radius: 2.35 },
    { id: 'mall_rhea', kind: 'hangout', npcId: 'rhea', relId: 'rhea', label: 'Rhea (Streamer Pro)', action: 'Mabar Santai & Kolab Konten (+Affinity)', pos: V(4.75, 1.4, -0.55), focus: V(4.85, 1.4, -2.0), radius: 2.35 },
    { id: 'mall_booth', kind: 'agenda', label: 'Booth Turnamen Mall', action: 'Cek Agenda Mingguan & Turnamen', match: /tarkam|Push rank|konten/, pos: V(4.6, 1.45, 2.35), focus: V(5.6, 1.5, 2.6), radius: 2.3 },
    { id: 'mall_ojol', kind: 'ojol', label: 'Lobby Mall (Ojol GoMole)', action: 'Pindah ke Kosan / Warkop / GH / XO Hall', pos: V(-5.2, 1.35, 3.15), focus: V(-5.6, 1.2, 3.3), radius: 2.25 },
  ];

  return {
    scene,
    cam: { pos: V(5.4, 4.1, 7.2), target: V(0, 1.25, -1.8), amp: 1.0, speed: 0.06 },
    followCam: { offset: V(0.6, 4.2, 5.9), minX: -3.2, maxX: 3.2, minZ: -0.2, maxZ: 2.4 },
    playerAvatar,
    spawnPos: V(-0.2, 0, 2.75),
    npcs,
    walkBounds,
    colliders,
    interactables,
    moveRing,
    spawnDust: (x, z) => dust.spawn(x, z),
    setPlayerAppearance: (av, teamInfo, ign, pop) => playerAvatar.applyConfig(av, teamInfo, ign, pop),
    setTimeSlot(slot = 2) {
      const idx = ((slot % 4) + 4) % 4;
      hemi.intensity = idx === 3 ? 0.78 : 1.0;
      cafeGlow.intensity = idx >= 2 ? 16 : 11;
    },
    configure() {},
    update(dt, t, camera) {
      steam.userData.shaderMat.uniforms.uTime.value = t % 1000;
      dust.update(dt);
      npcSinta.animate(dt, t, 'idle', 0, camera);
      npcNadia.animate(dt, t, 'idle', 0, camera);
      npcRhea.animate(dt, t, 'idle', 0, camera);
      cyanGlow.intensity = 11.5 + Math.sin(t * 2.5) * 1.2;
    },
  };
}

// =====================================================================
// 3. BACKSTAGE & LOBI XO HALL (Media Wall, Rival Pro & Fan Meet)
// =====================================================================
export function buildBackstage() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c101d);
  scene.fog = new THREE.FogExp2(0x0c101d, 0.02);
  scene.add(new THREE.HemisphereLight(0x90a4e8, 0x261712, 0.75));

  const spotGold = new THREE.PointLight(0xf0c438, 16, 15, 1.5); spotGold.position.set(-3.2, 3.6, -1.8); scene.add(spotGold);
  const spotRed = new THREE.PointLight(0xff525e, 14, 15, 1.5); spotRed.position.set(3.4, 3.6, -1.4); scene.add(spotRed);

  // Karpet arena XO Hall + red carpet koridor
  scene.add(box(15.2, 0.16, 10.8, arenaFloorMat(), 0, -0.08, 0.4));
  scene.add(box(12.8, 0.03, 2.2, mat(0x7c1c26, { r: 0.85 }), 0, 0.015, 1.4, false));
  scene.add(box(12.8, 0.035, 0.14, mat(0xf0c438, { r: 0.4 }), 0, 0.02, 0.3, false));
  scene.add(box(12.8, 0.035, 0.14, mat(0xf0c438, { r: 0.4 }), 0, 0.02, 2.5, false));

  // Dinding backstage & Media Press Wall MPL ID S18 XO Hall
  scene.add(box(15.2, 4.4, 0.25, mat(0x161c2e, { r: 0.8 }), 0, 2.2, -4.4));
  const wallTex = canvasTex(512, 192, (g, w, h) => {
    g.fillStyle = '#12182b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0c438'; g.fillRect(6, 6, w - 12, 6); g.fillRect(6, h - 12, w - 12, 6);
    g.fillStyle = '#991b22'; g.fillRect(14, 18, w - 28, 36);
    g.fillStyle = '#fff9e6'; g.textAlign = 'center';
    g.font = '700 22px "Silkscreen", monospace';
    g.fillText('MPL ID * XO HALL TANJUNG DUREN', w / 2, 44);
    g.fillStyle = '#f0c438';
    fitText(g, 'MEDIA & FAN MEET LOBBY', w - 40, 30);
    g.fillText('MEDIA & FAN MEET LOBBY', w / 2, 118);
    g.fillStyle = '#bcc5da'; g.font = '700 16px "DotGothic16", monospace';
    g.fillText('PRESS INTERVIEW * RIVAL LOUNGE * PHOTO ZONE', w / 2, 158);
  });
  const mediaWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.7), new THREE.MeshBasicMaterial({ map: wallTex }));
  mediaWall.position.set(-2.2, 2.1, -4.22);
  scene.add(mediaWall);

  // Meja tanda tangan Fan Meet (kanan) + barisan fans 16-bit piksel!
  scene.add(box(2.6, 0.9, 0.85, woodMat('fanmeet', 1, 1), 4.4, 0.45, -1.6));
  scene.add(box(2.7, 0.08, 0.92, mat(0xf0c438, { r: 0.4 }), 4.4, 0.92, -1.6));
  const fans = createPixelCrowd([
    { x: 3.4, y: 0.0, z: -2.85 }, { x: 4.1, y: 0.0, z: -2.95 }, { x: 4.8, y: 0.0, z: -2.85 }, { x: 5.5, y: 0.0, z: -2.9 },
    { x: 3.7, y: 0.0, z: -3.55 }, { x: 4.5, y: 0.0, z: -3.6 }, { x: 5.2, y: 0.0, z: -3.5 },
  ], 0xf0c438);
  scene.add(fans.group);

  // Player + Host Nadia + Rival MPL Pro (real 2026/2027 pro!)
  const playerAvatar = createPixelAvatar({}, { name: 'player-backstage', initialDir: 'up' });
  playerAvatar.root.position.set(-0.3, 0, 2.1);
  scene.add(playerAvatar.root);

  const npcHost = createPixelAvatar(
    { skin: 'cerah', face: 'senyum', hair: 'gondrong', hairColor: 'coklat', top: 'varsity_gang', topColor: 'marun', bottom: 'jogger_sneaker', glasses: 'none', accessory: 'headset_leher' },
    { name: 'npc-host-nadia', ign: 'NADIA', initialDir: 'down' },
  );
  npcHost.root.position.set(-3.6, 0, -2.55);
  scene.add(npcHost.root);

  const npcRival = createPixelAvatar(
    { skin: 'kuning', face: 'serius', hair: 'comma', hairColor: 'hitam', top: 'jersey_pro', topColor: 'navy', bottom: 'track_pro', glasses: 'none', accessory: 'headset_leher', jerseyNo: 10 },
    { name: 'npc-rival', ign: 'KAIRI', initialDir: 'down', teamInfo: { color: '#f0c438', accent: '#111522', short: 'ONIC' } },
  );
  npcRival.root.position.set(0.55, 0, -2.55);
  scene.add(npcRival.root);

  const npcs = [
    { id: 'nadia', name: 'Nadia', role: 'Host Panggung XO Hall', avatar: npcHost, pos: V(-3.6, 1.9, -2.55), barks: ['Siap wawancara panggung hari ini?', 'Kamera udah ready, mau gaya kalem atau psywar?', 'Penonton XO Hall lagi rame banget!'] },
    { id: 'rival', name: 'Kairi (ONIC)', role: 'Rival Pro MPL S18', avatar: npcRival, pos: V(0.55, 1.9, -2.55), barks: ['Ketemu juga di XO Hall. Siap adu mekanik?', 'Jangan cuma jago di scrim, buktiin di panggung!', 'Respect, tapi piala musim ini tetap punya kami.'] },
  ];

  const moveRing = makeMoveRing();
  moveRing.position.y = 0.025;
  scene.add(moveRing);
  const dust = createFootstepDust(scene, 14);

  const walkBounds = { minX: -5.8, maxX: 5.8, minZ: -1.4, maxZ: 3.7 };
  const colliders = [
    { minX: 3.0, maxX: 5.8, minZ: -2.2, maxZ: -1.0 }, // meja fan meet
  ];

  const interactables = [
    { id: 'backstage_media', kind: 'hangout', npcId: 'nadia', relId: 'nadia', label: 'Media Wall & Nadia', action: 'Ngobrol Backstage & Hangout Nadia', pos: V(-3.55, 1.4, -1.6), focus: V(-3.6, 1.4, -2.6), radius: 2.4 },
    { id: 'backstage_rival', kind: 'rival', npcId: 'rival', label: 'Lounge Rival Pro', action: 'Sapa Akrab atau Psywar Panas!', pos: V(0.55, 1.4, -1.55), focus: V(0.55, 1.4, -2.55), radius: 2.4 },
    { id: 'backstage_fanmeet', kind: 'fanmeet', label: 'Zona Fan Meet XO Hall', action: 'Tanda Tangan Jersey & Foto Bareng Fans', pos: V(4.35, 1.4, -0.7), focus: V(4.4, 1.3, -2.2), radius: 2.45 },
    { id: 'backstage_ojol', kind: 'ojol', label: 'Pintu Lobi XO Hall (Ojol)', action: 'Kembali ke Kosan / Warkop / GH / Mall', pos: V(-4.9, 1.35, 3.0), focus: V(-5.4, 1.2, 3.1), radius: 2.3 },
  ];

  let activeRivalMeta = { player: 'Kairi', team: 'ONIC Esports', short: 'ONIC' };

  return {
    scene,
    cam: { pos: V(5.2, 4.0, 7.0), target: V(0, 1.25, -1.6), amp: 1.0, speed: 0.06 },
    followCam: { offset: V(0.5, 4.2, 5.8), minX: -3.0, maxX: 3.0, minZ: -0.2, maxZ: 2.3 },
    playerAvatar,
    spawnPos: V(-0.3, 0, 2.1),
    npcs,
    walkBounds,
    colliders,
    interactables,
    moveRing,
    spawnDust: (x, z) => dust.spawn(x, z),
    setPlayerAppearance: (av, teamInfo, ign, pop) => playerAvatar.applyConfig(av, teamInfo, ign, pop),
    getActiveRival: () => activeRivalMeta,
    configure(o = {}) {
      const idx = Math.abs((o.week || 1) * 3) % MPL_TEAMS.length;
      const t = MPL_TEAMS[idx];
      const role = o.role || 'JG';
      const pName = (t.roster[role] || t.roster.JG || ['Kairi'])[0];
      activeRivalMeta = { player: pName, team: t.name, short: t.short };
      npcs[1].name = `${pName} (${t.short})`;
      npcs[1].role = `Pro ${t.name}`;
      npcRival.applyConfig(npcRival.getConfig(), { color: t.color, accent: t.accent, short: t.short }, pName, false);
    },
    update(dt, t, camera) {
      dust.update(dt);
      npcHost.animate(dt, t, 'idle', 0, camera);
      npcRival.animate(dt, t, 'idle', 0, camera);
      fans.update(t, camera);
      spotGold.intensity = 15 + Math.sin(t * 2.1) * 1.4;
      spotRed.intensity = 13.5 + Math.cos(t * 2.4) * 1.4;
    },
  };
}
