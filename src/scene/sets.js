import * as THREE from 'three';
import { basic, box, canvasTex, cyl, fitText, glow, hexToNum, lightBeam, mat, person, plasticChair, redraw, stars } from './kit.js';
import { arenaFloorMat, corrugatedSengMat, gentengRoofMat, grassTerrainMat, plasterWallMat, retainingWallMat, sidewalkMat, stoneLaneMat, warkopTileMat, wetAsphaltMat, woodMat } from './pbr.js';
import { createAoStrip, createKampungHouse, createPixelBush, createPixelCrates, createPixelGrassTuft, createPixelPoster, createPixelTree, createPowerLine, createPuddleReflection, createTwilightSkyBackdrop } from './pixelProps.js';
import { createPixelAvatar, createPixelCrowd, createPixelHeroPawn, createWarkopMenuBoard } from './pixelSprites.js';
import { createFootstepDust } from './playerController.js';
import { createDustMotes, createFresnelAuraMaterial, createLedScreenMaterial, createRiverMaterial, createSteamWisps } from './shaders.js';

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

// =====================================================================
// WARKOP: malam habis hujan di warung kopi pinggir jalan
// =====================================================================
export function buildWarkop(assets) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161c38);
  scene.fog = new THREE.FogExp2(0x181f3d, 0.022);
  const warkopHemi = new THREE.HemisphereLight(0x7c86d4, 0x362014, 0.72);
  scene.add(warkopHemi);

  const moon = new THREE.DirectionalLight(0xffcb94, 1.05);
  moon.position.set(-7, 13, 8); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  moon.shadow.bias = -0.0005;
  scene.add(moon);

  // Pixel-art Nusantara twilight sunset backdrop + shimmering wet-road puddle reflections
  const twilightSky = createTwilightSkyBackdrop(88, 34);
  twilightSky.position.set(-2.0, 12.2, -24.5);
  scene.add(twilightSky);

  const puddleMain = createPuddleReflection(9.2, 2.8);
  puddleMain.position.set(1.2, 0.016, 6.2);
  scene.add(puddleMain);
  const puddleLeft = createPuddleReflection(6.4, 2.4);
  puddleLeft.position.set(-5.2, 0.016, 6.8);
  scene.add(puddleLeft);

  const warm = new THREE.PointLight(0xffa64b, 14, 14, 1.6); warm.position.set(0, 2.7, -0.6); scene.add(warm);
  const warm2 = new THREE.PointLight(0xffc57d, 6.5, 9, 1.8); warm2.position.set(2.5, 2.2, 1.6); scene.add(warm2);
  // Subtle red/gold neon bounce onto wet asphalt in front of warkop
  const signBounce = new THREE.PointLight(0xff5238, 16, 11, 1.6); signBounce.position.set(0, 3.2, 3.4); scene.add(signBounce);

  // Wet rain-damped pixel asphalt + cobblestone sidewalk + stepped stone curb & entry ramp
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), wetAsphaltMat());
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  scene.add(box(15.2, 0.14, 2.25, sidewalkMat(), 0, 0.07, 3.2));
  scene.add(box(15.2, 0.16, 0.14, mat(0x4e463b, { r: 0.9 }), 0, 0.08, 4.35)); // stone curb trim
  // Sloped cobblestone access ramp (like Octopath tiered entrance!)
  const ramp = box(2.4, 0.08, 0.9, stoneLaneMat(), 0.2, 0.06, 4.72);
  ramp.rotation.x = 0.16; scene.add(ramp);
  for (let i = -6; i <= 6; i += 2) scene.add(box(1.2, 0.02, 0.16, 0xe8e2c8, i, 0.012, 6.5, false));

  // Warkop ceramic tile floor + wainscoted walls + timber structural framing
  const timberM = mat(0x3b2619, { r: 0.85 });
  scene.add(box(8.4, 0.14, 5.4, warkopTileMat(), 0, 0.07, -0.9));
  scene.add(box(8.4, 3.3, 0.2, plasterWallMat(0xe8d69c), 0, 1.65, -3.6));
  scene.add(box(0.2, 3.3, 5.4, plasterWallMat(0x6fb199), -4.2, 1.65, -0.9));
  scene.add(box(0.2, 3.3, 5.4, plasterWallMat(0x6fb199), 4.2, 1.65, -0.9));
  scene.add(box(8.0, 0.9, 0.06, plasterWallMat(0x2f6b56), 0, 0.6, -3.48, false));
  scene.add(box(8.0, 0.08, 0.1, timberM, 0, 1.06, -3.46)); // wooden dado trim rail
  // Corner timber posts + roof fascia overhang (breaks flat 3D box silhouette!)
  for (const [tx, tz] of [[-4.18, 1.78], [4.18, 1.78], [-4.18, -3.55], [4.18, -3.55]]) {
    scene.add(box(0.24, 3.55, 0.24, timberM, tx, 1.78, tz));
  }
  scene.add(box(9.2, 0.18, 0.18, timberM, 0, 3.32, 2.35)); // wooden roof front fascia

  // Ambient Occlusion grounding strips along walls, counter & curb (Octopath depth!)
  const aoBack = createAoStrip(8.1, 0.85, 0.52); aoBack.position.set(0, 0.148, -3.08); scene.add(aoBack);
  const aoLeft = createAoStrip(5.2, 0.72, 0.45); aoLeft.position.set(-3.78, 0.148, -0.9); aoLeft.rotation.z = -Math.PI / 2; scene.add(aoLeft);
  const aoRight = createAoStrip(5.2, 0.72, 0.45); aoRight.position.set(3.78, 0.148, -0.9); aoRight.rotation.z = Math.PI / 2; scene.add(aoRight);
  const aoCurb = createAoStrip(15.2, 0.85, 0.52); aoCurb.position.set(0, 0.018, 4.78); scene.add(aoCurb);

  // Crisp pixel posters on Warkop walls
  const pTarkam = createPixelPoster('tarkam'); pTarkam.position.set(-4.08, 1.95, -0.6); pTarkam.rotation.y = Math.PI / 2; scene.add(pTarkam);
  const pEsTeh = createPixelPoster('esteh'); pEsTeh.position.set(4.08, 1.9, -1.2); pEsTeh.rotation.y = -Math.PI / 2; scene.add(pEsTeh);
  const pM8 = createPixelPoster('m8'); pM8.position.set(0.0, 2.52, -3.47); scene.add(pM8);

  // Stacked Indomie & bottle crates (hides rigid wall corners)
  const cr1 = createPixelCrates(); cr1.position.set(4.85, 0.14, 0.85); scene.add(cr1);
  const cr2 = createPixelCrates(); cr2.position.set(-3.45, 0.14, -1.55); cr2.scale.setScalar(0.85); scene.add(cr2);

  // Brushed galvanized corrugated seng roof
  const roof = new THREE.Group();
  const sengA = corrugatedSengMat(0xaab5bd);
  const sengB = corrugatedSengMat(0x8c97a0);
  for (let i = 0; i < 30; i++) roof.add(box(0.3, 0.05, 6.4, i % 2 ? sengA : sengB, -4.5 + i * 0.31, 0, 0, true));
  roof.position.set(0, 3.45, -0.6); roof.rotation.x = 0.1; scene.add(roof);

  // Crisp pixel-art signboard
  const signTex = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#991b22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6b0f16'; g.fillRect(0, h / 2, w, h / 2);
    g.fillStyle = '#f0c438';
    g.fillRect(4, 4, w - 8, 4); g.fillRect(4, h - 8, w - 8, 4);
    g.fillRect(4, 4, 4, h - 8); g.fillRect(w - 8, 4, 4, h - 8);
    g.textAlign = 'center';
    g.fillStyle = '#24080a';
    fitText(g, 'WARKOP BAROKAH', w - 40, 42);
    g.fillText('WARKOP BAROKAH', w / 2 + 2, 54);
    g.fillStyle = '#fff3c4';
    g.fillText('WARKOP BAROKAH', w / 2, 52);
    g.fillStyle = '#ffd23f'; g.font = '700 15px "Silkscreen", "Pixelify Sans", monospace';
    g.fillText('INDOMIE * KOPI * ES TEH * WIFI MABAR', w / 2, 79);
  });
  const signFrame = mat(0x520a0e, { r: 0.6, m: 0.25 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.15, 0.14), [signFrame, signFrame, signFrame, signFrame, new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.58, roughness: 0.45 }), signFrame]);
  sign.position.set(0, 3.95, 2.25); scene.add(sign);

  // Etalase / counter + glass top
  scene.add(box(3.2, 1.0, 0.8, woodMat('warkop', 1, 1), -1.9, 0.6, -2.7));
  scene.add(box(3.2, 0.5, 0.78, new THREE.MeshPhysicalMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.05, reflectivity: 0.9 }), -1.9, 1.35, -2.7, false));
  for (let i = 0; i < 8; i++) scene.add(box(0.28, 0.22, 0.2, [0xffc107, 0xe53935, 0x43a047, 0x1e88e5][i % 4], -3.2 + i * 0.36, 1.22, -2.7, false));

  // Rak belakang
  for (let r = 0; r < 3; r++) {
    scene.add(box(3.4, 0.05, 0.4, woodMat('warkop', 1, 1), 1.9, 1.2 + r * 0.55, -3.3));
    for (let i = 0; i < 9; i++) scene.add(box(0.26, 0.38, 0.24, [0xf57f17, 0xd32f2f, 0x388e3c, 0x1976d2, 0xfbc02d, 0x7b1fa2][(i + r) % 6], 0.6 + i * 0.33, 1.42 + r * 0.55, -3.3, false));
  }

  // TV dinding pixel-art (nobar M8 Istanbul)
  const tvTex = canvasTex(256, 144, (g, w, h) => {
    g.fillStyle = '#18245c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3c1854'; g.fillRect(0, h / 2, w, h / 2);
    g.fillStyle = '#ffd23f'; g.textAlign = 'center'; g.font = '700 22px "Silkscreen", monospace';
    g.fillText('M8 WORLD', w / 2, 54); g.fillText('ISTANBUL', w / 2, 82);
    g.fillStyle = '#f4f1ea'; g.font = '700 13px "Silkscreen", monospace'; g.fillText('LIVE NOBAR', w / 2, 112);
    g.fillStyle = '#e53945'; g.fillRect(14, 14, 12, 12);
  });
  scene.add(box(1.7, 1.0, 0.1, 0x111111, -2.2, 2.55, -3.45));
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.89), new THREE.MeshStandardMaterial({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 1.0 }));
  tv.position.set(-2.2, 2.55, -3.39); scene.add(tv);

  // Renteng sachet kopi (tinggi di atas kepala agar pandangan RPG & NPC selalu jelas)
  const rodY = 3.05;
  scene.add(cyl(0.02, 0.02, 7.4, mat(0x777777, { m: 0.7, r: 0.3 }), 0, rodY, 1.65).rotateZ(Math.PI / 2));
  const sachetGeo = new THREE.PlaneGeometry(0.18, 0.22);
  const strips = 18, per = 3;
  const sachets = new THREE.InstancedMesh(sachetGeo, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide }), strips * per);
  const palette = [0x6d3b1e, 0xc62828, 0xf9a825, 0x2e7d32, 0x1565c0, 0x4e342e, 0xef6c00];
  const col = new THREE.Color();
  for (let s = 0; s < strips; s++) for (let k = 0; k < per; k++) { col.setHex(palette[(s * 3 + Math.floor(k / 3)) % palette.length]); sachets.setColorAt(s * per + k, col); }
  if (sachets.instanceColor) sachets.instanceColor.needsUpdate = true;
  scene.add(sachets);

  // Meja panjang kayu + kursi plastik + squad mabar
  scene.add(box(3.6, 0.08, 1.0, woodMat('warkop', 2, 1), 1.2, 0.8, 0.6));
  for (const x of [-0.5, 2.9]) for (const z of [0.2, 1.0]) scene.add(cyl(0.035, 0.035, 0.78, mat(0x4e342e, { r: 0.8 }), x, 0.4, z, 6));
  const people = [];
  const seats = [[0.0, -0.15, 0, 0xff9800], [1.2, -0.15, 0, 0x1e88e5], [2.4, -0.15, 0, 0x43a047], [0.6, 1.35, Math.PI, 0xffd23f], [1.8, 1.35, Math.PI, 0xe53935]];
  seats.forEach(([x, z, ry, c], i) => {
    const ch = plasticChair(i % 2 ? 0xd32f2f : 0x1565c0); ch.position.set(x, 0, z + (ry ? 0.12 : -0.12)); ch.rotation.y = ry; scene.add(ch);
    const p = person(c, { screen: i === 3 ? 0xffd23f : 0x6fd6ff, dir: ry ? 'up' : 'down' }); p.position.set(x, 0.14, z + (ry ? 0.05 : -0.05)); scene.add(p); people.push(p);
  });
  people[3].userData.isPlayer = true;

  // Gelas kopi/es teh (GLTF cup.glb) + mangkok Indomie telor (GLTF noodle.glb) + uap panas GLSL
  const steamOrigins = [];
  for (let i = 0; i < 5; i++) {
    const gx = 0.1 + i * 0.6, gz = 0.6 + (i % 2 ? 0.2 : -0.15);
    const cupSlot = new THREE.Group();
    const glass = cyl(0.06, 0.05, 0.18, new THREE.MeshPhysicalMaterial({ color: i % 2 ? 0xd2691e : 0x3e2723, transparent: true, opacity: 0.85, roughness: 0.08 }), 0, 0.09, 0);
    cupSlot.add(glass);
    cupSlot.position.set(gx, 0.84, gz);
    scene.add(cupSlot);
    if (i % 2 === 0) {
      assets?.attachSlot('cup', cupSlot, glass, { targetHeight: 0.17 });
      steamOrigins.push([gx, 1.04, gz]);
    }
  }
  for (const [bx, bz] of [[0.85, 0.62], [2.1, 0.56]]) {
    const bowlSlot = new THREE.Group();
    const bowlFb = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.09, 14), mat(0xf4f1ea, { r: 0.25 }));
    bowl.position.y = 0.045; bowl.castShadow = true; bowlFb.add(bowl);
    const mie = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.03, 12), mat(0xf0b840, { r: 0.7 }));
    mie.position.y = 0.085; bowlFb.add(mie);
    bowlSlot.add(bowlFb);
    bowlSlot.position.set(bx, 0.84, bz);
    scene.add(bowlSlot);
    assets?.attachSlot('noodle', bowlSlot, bowlFb, { targetHeight: 0.2 });
    steamOrigins.push([bx, 1.0, bz]);
  }
  const steam = createSteamWisps(steamOrigins);
  scene.add(steam);

  // Motor matic detail (plus slot drop-in GLTF "motor")
  const motorSlot = new THREE.Group();
  const motorFallback = new THREE.Group();
  const tireM = mat(0x141519, { r: 0.9 });
  const rimM = mat(0xb8c2cc, { r: 0.25, m: 0.85 });
  const paintM = mat(0x1c3d94, { r: 0.25, m: 0.35 });
  for (const z of [-0.62, 0.62]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 10, 22), tireM);
    w.position.set(0, 0.36, z); w.rotation.y = Math.PI / 2; w.castShadow = true; motorFallback.add(w);
    const hub = cyl(0.18, 0.18, 0.08, rimM, 0, 0.36, z, 12); hub.rotation.z = Math.PI / 2; motorFallback.add(hub);
  }
  motorFallback.add(box(0.32, 0.28, 1.05, paintM, 0, 0.62, -0.02));
  motorFallback.add(box(0.34, 0.13, 0.66, mat(0x18181b, { r: 0.8 }), 0, 0.84, -0.18));
  motorFallback.add(box(0.34, 0.42, 0.22, paintM, 0, 0.78, 0.46)); // front shield
  motorFallback.add(cyl(0.035, 0.035, 0.48, rimM, 0, 0.82, 0.5, 8));
  motorFallback.add(box(0.56, 0.045, 0.05, mat(0x222222, { r: 0.6 }), 0, 1.06, 0.54));
  // Exhaust pipe + mirrors + taillight + headlight beam
  const exhaust = cyl(0.04, 0.05, 0.58, mat(0x2b2d34, { r: 0.35, m: 0.75 }), 0.2, 0.38, -0.35, 10); exhaust.rotation.x = Math.PI / 2 - 0.15; motorFallback.add(exhaust);
  for (const sx of [-0.24, 0.24]) motorFallback.add(box(0.09, 0.06, 0.02, rimM, sx, 1.18, 0.52, false));
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), glow(0xfff1bf, 3.2)); headlamp.position.set(0, 0.92, 0.6); motorFallback.add(headlamp);
  const headCone = lightBeam(0xffe8a8, 2.6, 0.75, 0.13); headCone.position.set(0, 0.9, 0.62); headCone.rotation.x = -Math.PI / 2 + 0.22; motorFallback.add(headCone);
  const tail = box(0.16, 0.06, 0.03, glow(0xff2a2a, 2.5), 0, 0.72, -0.56, false); motorFallback.add(tail);
  motorSlot.add(motorFallback);
  motorSlot.position.set(5.6, 0, 2.6); motorSlot.rotation.y = -0.5;
  scene.add(motorSlot);
  assets?.attachSlot('motor', motorSlot, motorFallback, { targetHeight: 1.2 });

  // Lampu jalan + volumetric light cone + floating night dust motes
  scene.add(cyl(0.07, 0.09, 5.2, mat(0x4a4f57, { r: 0.55, m: 0.5 }), -6.2, 2.6, 3.6, 8));
  scene.add(box(1.2, 0.08, 0.1, mat(0x4a4f57, { r: 0.55, m: 0.5 }), -5.7, 5.15, 3.6));
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glow(0xffd59a, 3.6)); lamp.position.set(-5.15, 5.05, 3.6); scene.add(lamp);
  const streetL = new THREE.PointLight(0xffc98a, 32, 17, 1.5); streetL.position.copy(lamp.position); scene.add(streetL);
  const lampCone = lightBeam(0xffd28e, 5.2, 2.2, 0.11); lampCone.position.set(-5.15, 5.0, 3.6); scene.add(lampCone);
  const nightMotes = createDustMotes(45, { cx: -4.2, cy: 2.6, cz: 3.2, sx: 5.5, sy: 3.6, sz: 4.5 }, 0xffdfa8, 6.5);
  scene.add(nightMotes);

  // Lampu gantung (string lights)
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.06, 8, 6);
  const warmCols = [0xffcf6b, 0xff8a65, 0xfff59d, 0x81d4fa, 0xf48fb1];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26; const x = -4.1 + t * 8.2; const y = 3.2 - Math.sin(t * Math.PI) * 0.45;
    const b = new THREE.Mesh(bulbGeo, glow(warmCols[i % warmCols.length], 2.8)); b.position.set(x, y, 2.1); scene.add(b); bulbs.push(b);
  }

  // LAYER 3: Elevated Background Kampung Terrace (Octopath-style retaining stone wall + genteng houses + street trees!)
  const retainWall = box(42, 1.45, 0.6, retainingWallMat(), 0, 0.72, -6.4);
  scene.add(retainWall);
  const upperGrass = new THREE.Mesh(new THREE.PlaneGeometry(46, 16), grassTerrainMat());
  upperGrass.rotation.x = -Math.PI / 2; upperGrass.position.set(0, 1.46, -14.1); upperGrass.receiveShadow = true;
  scene.add(upperGrass);

  const roofGenteng = gentengRoofMat();
  const houseWalls = [plasterWallMat(0xcbb996), plasterWallMat(0x88a898), plasterWallMat(0xb8a388), plasterWallMat(0x6f8496)];
  const kampungSpecs = [
    [-11.8, 3.6, 3.4], [-6.8, 3.8, 3.9], [-1.2, 3.4, 3.2], [5.8, 4.0, 3.8], [10.8, 3.6, 3.4],
  ];
  kampungSpecs.forEach(([hx, hw, hh], i) => {
    const house = createKampungHouse(hw, hh, houseWalls[i % houseWalls.length], roofGenteng, i + 1);
    house.position.set(hx, 1.46, -9.2 - (i % 2) * 1.4);
    scene.add(house);
  });

  // Lush pixel tropical trees on upper kampung terrace & flanking Warkop (left dark silhouette frames Title menu!)
  for (const [tx, ty, tz, th, v] of [
    [-9.2, 1.46, -7.4, 4.1, 0], [-4.2, 1.46, -7.2, 3.8, 1], [2.4, 1.46, -7.5, 4.2, 2],
    [8.2, 1.46, -7.2, 3.9, 0], [-7.8, 0.0, 0.2, 3.8, 1], [-8.8, 0.0, 3.8, 4.2, 0], [8.1, 0.0, -0.4, 3.8, 2],
  ]) {
    const tr = createPixelTree(v, th);
    tr.position.set(tx, ty, tz);
    scene.add(tr);
  }

  // Right utility pole + sagging Indonesian electrical power cables crossing the night gang!
  scene.add(cyl(0.07, 0.09, 5.2, mat(0x4a4f57, { r: 0.55, m: 0.5 }), 7.4, 2.6, 3.6, 8));
  scene.add(createPowerLine(V(-6.2, 4.9, 3.6), V(7.4, 4.9, 3.6), 0.52));
  scene.add(createPowerLine(V(-6.2, 4.55, 3.6), V(7.4, 4.55, 3.6), 0.72));
  scene.add(createPowerLine(V(-6.2, 4.8, 3.6), V(-4.2, 3.4, 1.8), 0.32));

  // Midground pixel bushes & wildflower grass tufts softening curb/wall transitions
  for (const [bx, by, bz, bw, bh, v] of [
    [-6.6, 0.14, 2.5, 1.5, 1.0, 0], [-5.2, 0.0, -4.6, 1.6, 1.05, 1], [5.8, 0.0, -4.6, 1.7, 1.1, 0],
    [-2.4, 1.46, -6.5, 1.5, 0.95, 1], [4.1, 1.46, -6.5, 1.4, 0.9, 0],
    // LAYER 1 Foreground Silhouetted Foliage framing bottom-left & bottom-right corners
    [-7.1, 0.0, 6.1, 2.5, 1.65, 0], [-5.4, 0.0, 6.7, 2.1, 1.35, 1], [-3.6, 0.0, 7.2, 1.6, 1.05, 0],
    [6.2, 0.0, 6.2, 2.2, 1.4, 1], [4.1, 0.0, 7.0, 1.6, 1.0, 0],
  ]) {
    const bu = createPixelBush(v, bw, bh);
    bu.position.set(bx, by, bz);
    scene.add(bu);
  }
  for (const [gx, gy, gz, v] of [
    [-5.1, 0.0, 4.55, 1], [-3.2, 0.0, 4.6, 0], [-1.5, 0.0, 4.55, 2], [2.4, 0.0, 4.6, 1],
    [3.9, 0.0, 4.55, 0], [5.5, 0.0, 4.5, 2], [-4.8, 0.14, 1.4, 0], [4.8, 0.14, -0.5, 1],
  ]) {
    const gr = createPixelGrassTuft(v, 0.78, 0.48);
    gr.position.set(gx, gy, gz);
    scene.add(gr);
  }
  scene.add(stars());

  // Rak distro/gantungan jaket warkop (buka Wardrobe & Toko)
  const rack = new THREE.Group();
  rack.add(box(0.06, 1.65, 0.06, mat(0x23262f, { m: 0.6, r: 0.4 }), -0.45, 0.82, 0));
  rack.add(box(0.06, 1.65, 0.06, mat(0x23262f, { m: 0.6, r: 0.4 }), 0.45, 0.82, 0));
  rack.add(box(0.98, 0.05, 0.05, mat(0xf0c438, { m: 0.6, r: 0.3 }), 0, 1.62, 0));
  rack.add(box(0.96, 0.06, 0.44, woodMat('warkop', 1, 1), 0, 0.08, 0));
  rack.add(box(0.24, 0.56, 0.08, mat(0x222836, { r: 0.8 }), -0.22, 1.24, 0));
  rack.add(box(0.24, 0.58, 0.08, mat(0x94242c, { r: 0.8 }), 0.06, 1.23, 0));
  rack.add(box(0.22, 0.52, 0.08, mat(0x1f4b85, { r: 0.8 }), 0.3, 1.26, 0));
  rack.position.set(-3.75, 0.14, 0.65);
  rack.rotation.y = Math.PI / 2;
  scene.add(rack);

  // Tanaman pot kaleng pinggir warkop (GLTF CC0 plant_can.glb)
  for (const [px, pz, ry] of [[-4.55, 2.35, 0.4], [4.45, 1.9, -0.7]]) {
    const pSlot = new THREE.Group();
    pSlot.position.set(px, 0.14, pz);
    scene.add(pSlot);
    assets?.attachSlot('plant_can', pSlot, null, { targetHeight: 0.68, rotationY: ry });
  }

  // Papan menu kapur pixel-art khas Warkop Indonesia
  const menuBoard = createWarkopMenuBoard();
  menuBoard.position.set(-4.35, 0.56, 2.75);
  menuBoard.rotation.y = 0.35;
  scene.add(menuBoard);

  // HD-2D Pixel Art walkable player avatar + 3 named Warkop NPCs
  const playerAvatar = createPixelAvatar({}, { name: 'player-warkop', initialDir: 'up' });
  playerAvatar.root.position.set(0.35, 0.14, 3.15);
  playerAvatar.root.rotation.y = Math.PI;
  playerAvatar.root.visible = true;
  scene.add(playerAvatar.root);

  const npcMaman = createPixelAvatar(
    { skin: 'coklat', face: 'senyum', hair: 'cepak', hairColor: 'hitam', top: 'kaos_warkop', topColor: 'putih', bottom: 'pendek_sandal', glasses: 'none', accessory: 'none' },
    { name: 'npc-maman', ign: 'MAMAN', initialDir: 'down' },
  );
  npcMaman.root.position.set(-1.95, 0.14, -1.95);
  npcMaman.root.rotation.y = 0.15;
  scene.add(npcMaman.root);

  const npcDoni = createPixelAvatar(
    { skin: 'sawo', face: 'santai', hair: 'mullet', hairColor: 'coklat', top: 'hoodie_lokal', topColor: 'navy', bottom: 'jogger_sneaker', glasses: 'none', accessory: 'headset_leher' },
    { name: 'npc-doni', ign: 'DONI', initialDir: 'left' },
  );
  npcDoni.root.position.set(3.25, 0.14, 1.35);
  npcDoni.root.rotation.y = -0.8;
  scene.add(npcDoni.root);

  const npcRiko = createPixelAvatar(
    { skin: 'kuning', face: 'fokus', hair: 'undercut', hairColor: 'hitam', top: 'varsity_gang', topColor: 'marun', bottom: 'cargo_street', glasses: 'none', accessory: 'topi' },
    { name: 'npc-riko', ign: 'RIKO', initialDir: 'left' },
  );
  npcRiko.root.position.set(4.35, 0.14, 3.05);
  npcRiko.root.rotation.y = -1.1;
  scene.add(npcRiko.root);

  // Cameo NPC Legenda Warkop (muncul Sore & Malam, ngajarin pasif rahasia Retri Anti-Indomaret!)
  const npcLegenda = createPixelAvatar(
    { skin: 'sawo', face: 'santai', hair: 'gondrong', hairColor: 'ash', top: 'jaket_esport', topColor: 'karbon', bottom: 'track_pro', glasses: 'gaming', accessory: 'headset_leher' },
    { name: 'npc-legenda', ign: 'KINGRETRI', initialDir: 'right' },
  );
  npcLegenda.root.position.set(-4.65, 0.14, 1.95);
  npcLegenda.root.rotation.y = 0.8;
  scene.add(npcLegenda.root);

  const npcs = [
    { id: 'maman', name: 'Bang Maman', role: 'Penjaga Warkop', avatar: npcMaman, pos: V(-1.95, 1.95, -1.95), barks: ['Indomie telor siap, kopi anget?', 'Wifi kenceng malem ini, gas push!', 'Mau jajan isi energi dulu bro?'] },
    { id: 'doni', name: 'Doni', role: 'Kapten Squad Warkop', avatar: npcDoni, pos: V(3.25, 1.95, 1.35), barks: ['Kurang 1 nih, gas mabar!', 'Rotasi turtle kita udah rapi banget.', 'Duduk sini, kita push sampai subuh!'] },
    { id: 'riko', name: 'Riko', role: 'Info Tarkam', avatar: npcRiko, pos: V(4.35, 1.95, 3.05), barks: ['Slot tarkam Sabtu tinggal satu!', 'Hadiah juara lumayan buat upgrade HP.', 'Motor udah siap, tinggal gas daftar!'] },
    { id: 'legenda', name: 'Bang Rian "KingRetri"', role: 'Eks-Pro Legenda', avatar: npcLegenda, pos: V(-4.65, 1.95, 1.95), barks: ['Retri itu soal tenang, bukan panik pencet.', 'Traktir kopi hitam, gua ajarin timing Lord anti-Indomaret.', 'Dulu gua juga mulai dari kursi plastik kayak gini bro.'] },
  ];

  const moveRing = makeMoveRing();
  moveRing.position.y = 0.16;
  scene.add(moveRing);
  const dust = createFootstepDust(scene, 14);

  const walkBounds = { minX: -5.2, maxX: 5.0, minZ: -1.65, maxZ: 4.05 };
  const colliders = [
    { minX: -3.65, maxX: -0.15, minZ: -3.25, maxZ: -2.05 }, // etalase
    { minX: -0.75, maxX: 3.15, minZ: -0.35, maxZ: 1.55 },   // meja mabar + kursi
    { minX: 2.95, maxX: 5.4, minZ: -1.9, maxZ: 1.75 },      // block tight corner behind Doni (anti-softlock!)
    { minX: 4.75, maxX: 6.4, minZ: 1.7, maxZ: 3.5 },        // motor matic
    { minX: -4.2, maxX: -3.3, minZ: 0.1, maxZ: 1.25 },      // rak distro
  ];

  const interactables = [
    { id: 'meja_mabar', kind: 'agenda', label: 'Meja Mabar', action: 'Push Rank / Mabar / Joki', match: /Push rank|Mabar|joki/, pos: V(1.2, 1.35, 1.45), focus: V(1.2, 1.1, 0.6), radius: 2.35 },
    { id: 'bang_maman', kind: 'npc', npcId: 'maman', label: 'Bang Maman (Kantin & Konten)', action: 'Ngobrol, Jajan & Bikin Konten', match: /TikTok|konten/, pos: V(-1.95, 1.35, -1.55), focus: V(-1.95, 1.35, -2.0), radius: 2.25 },
    { id: 'tv_nobar', kind: 'agenda', label: 'TV Nobar M8', action: 'Nonton VOD MPL & Belajar Draft', match: /Nonton VOD/, pos: V(-0.1, 1.85, -1.6), focus: V(-2.2, 2.3, -3.2), radius: 2.3 },
    { id: 'motor_tarkam', kind: 'npc', npcId: 'riko', label: 'Riko & Motor Tarkam', action: 'Daftar Turnamen Tarkam', match: /tarkam/, pos: V(4.35, 1.3, 2.75), focus: V(4.9, 1.1, 2.7), radius: 2.35 },
    { id: 'rak_distro', kind: 'wardrobe', label: 'Rak Gaya & Distro', action: 'Ganti Rambut, Baju & Toko', pos: V(-3.55, 1.3, 0.65), focus: V(-3.75, 1.2, 0.65), radius: 2.15 },
    { id: 'warkop_legenda', kind: 'legend', npcId: 'legenda', label: 'Bang Rian "KingRetri"', action: 'Traktir Kopi & Belajar Pasif Rahasia', pos: V(-4.35, 1.35, 2.15), focus: V(-4.65, 1.4, 1.95), radius: 2.15 },
    { id: 'spot_istirahat', kind: 'ojol', label: 'Pangkalan Ojol / Kosan', action: 'Pindah ke Kosan, Mall, GH & XO Hall', match: /Istirahat/, pos: V(-4.4, 1.3, 3.65), focus: V(-4.6, 1.4, 3.3), radius: 2.1 },
  ];

  let warmBase = 13.5;
  const dummy = new THREE.Object3D();
  return {
    scene,
    titleCam: { pos: V(-3.1, 4.15, 13.8), target: V(-1.4, 2.35, -1.6), amp: 0.35, speed: 0.06 },
    cam: { pos: V(6.8, 3.4, 8.6), target: V(0.4, 1.3, -0.6), amp: 1.2, speed: 0.08 },
    followCam: { offset: V(0.9, 4.1, 6.2), minX: -2.8, maxX: 2.8, minZ: -0.6, maxZ: 2.6 },
    playerAvatar,
    spawnPos: V(0.35, 0.14, 3.15),
    npcs,
    walkBounds,
    colliders,
    interactables,
    moveRing,
    spawnDust: (x, z) => dust.spawn(x, z),
    setPlayerAppearance: (av, teamInfo, ign, pop) => playerAvatar.applyConfig(av, teamInfo, ign, pop),
    setTimeSlot(slot = 2) {
      const idx = ((slot % 4) + 4) % 4;
      const presets = [
        { bg: 0x3b6399, fog: 0x456da3, hemi: 1.12, moon: 1.35, moonCol: 0xffe4b8, warm: 6.5 },  // Pagi
        { bg: 0x4a82bd, fog: 0x528bc4, hemi: 1.25, moon: 1.5, moonCol: 0xfff6e5, warm: 4.5 },   // Siang
        { bg: 0x161c38, fog: 0x181f3d, hemi: 0.72, moon: 1.05, moonCol: 0xffcb94, warm: 13.5 }, // Sore Senja
        { bg: 0x0b0f22, fog: 0x0e1328, hemi: 0.52, moon: 0.75, moonCol: 0x99b4ff, warm: 16.5 }, // Malam
      ];
      const p = presets[idx];
      scene.background.setHex(p.bg);
      scene.fog.color.setHex(p.fog);
      warkopHemi.intensity = p.hemi;
      moon.intensity = p.moon;
      moon.color.setHex(p.moonCol);
      warmBase = p.warm;
      const showLegend = idx >= 2;
      npcLegenda.root.visible = showLegend;
      npcs[3].hidden = !showLegend;
      interactables[5].hidden = !showLegend;
    },
    hotspots: [
      { match: /Push rank/, pos: V(-0.35, 1.48, 1.38), focus: V(0.2, 1.2, 1.0) },
      { match: /Mabar/, pos: V(2.45, 1.5, 0.55), focus: V(1.8, 1.1, 0.5) },
      { match: /Nonton VOD/, pos: V(-2.2, 2.85, -3.2), focus: V(-2.0, 2.2, -3.0) },
      { match: /TikTok|konten/, pos: V(-2.45, 1.68, -2.0), focus: V(-1.8, 1.5, -2.4) },
      { match: /joki/, pos: V(2.65, 1.72, -0.35), focus: V(2.3, 1.2, -0.1) },
      { match: /tarkam/, pos: V(5.55, 1.55, 2.55), focus: V(5.2, 0.9, 2.5) },
      { match: /Istirahat/, pos: V(-4.4, 1.8, 2.0), focus: V(-3.8, 1.5, 1.6) },
    ],
    update(dt, t, camera) {
      const tm = t % 1000;
      steam.userData.shaderMat.uniforms.uTime.value = tm;
      nightMotes.userData.shaderMat.uniforms.uTime.value = tm;
      dust.update(dt);
      npcMaman.animate(dt, t, 'idle', 0, camera);
      npcDoni.animate(dt, t, 'idle', 0, camera);
      npcRiko.animate(dt, t, 'idle', 0, camera);
      if (npcLegenda.root.visible) npcLegenda.animate(dt, t, 'idle', 0, camera);
      for (let s = 0; s < strips; s++) {
        const sway = Math.sin(t * 1.3 + s * 0.7) * 0.08;
        for (let k = 0; k < per; k++) {
          dummy.position.set(-3.6 + s * 0.42 + Math.sin(sway) * k * 0.27, rodY - 0.18 - k * 0.27, 1.65);
          dummy.rotation.set(0, (s % 2 ? 0.25 : -0.25), sway);
          dummy.updateMatrix(); sachets.setMatrixAt(s * per + k, dummy.matrix);
        }
      }
      sachets.instanceMatrix.needsUpdate = true;
      bulbs.forEach((b, i) => { b.material.emissiveIntensity = 2.3 + Math.sin(t * 3 + i * 1.7) * 0.7; });
      people.forEach((p) => {
        p.userData.pixelAvatar?.animate(dt, t, 'sit', 0, camera);
      });
      warm.intensity = warmBase + Math.sin(t * 9) * 0.4;
    },
    configure() {},
  };
}

// =====================================================================
// GAMING HOUSE
// =====================================================================
export function buildGH(assets) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c14);
  scene.fog = new THREE.Fog(0x0a0c14, 14, 30);
  scene.add(new THREE.HemisphereLight(0x8898cc, 0x241a12, 0.55));

  const key = new THREE.DirectionalLight(0xfff1dd, 1.5);
  key.position.set(4, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  key.shadow.bias = -0.0006;
  scene.add(key);

  const ceil = new THREE.PointLight(0xdfe8ff, 15, 15, 1.5); ceil.position.set(0, 3.6, 0); scene.add(ceil);
  const deskGlow = new THREE.PointLight(0x2a6df4, 10, 12, 1.8); deskGlow.position.set(0, 1.2, -3.0); scene.add(deskGlow);

  // Hardwood PBR parquet floor + plaster walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), woodMat('gh', 3, 3));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(box(14, 4.2, 0.2, plasterWallMat(0x252a38), 0, 2.1, -4.6));
  scene.add(box(0.2, 4.2, 11, plasterWallMat(0x2c3244), -7, 2.1, 0.8));

  const led = glow(0x2a6df4, 2.8);
  scene.add(box(13.6, 0.05, 0.05, led, 0, 4.0, -4.48, false));
  scene.add(box(0.05, 0.05, 10.6, led, -6.88, 4.0, 0.8, false));

  const posterTex = canvasTex(1024, 512, () => {});
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshStandardMaterial({ map: posterTex, emissive: 0xffffff, emissiveMap: posterTex, emissiveIntensity: 0.35, roughness: 0.55 }));
  poster.position.set(0, 2.7, -4.49); scene.add(poster);

  const wbTex = canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a237e'; g.font = '800 38px "Barlow Condensed", sans-serif'; g.fillText('DRAFT PLAN', 24, 52);
    g.font = '600 26px "Barlow Condensed", sans-serif'; g.fillStyle = '#c62828'; g.fillText('BAN: Ling, Fanny, Joy', 24, 100);
    g.fillStyle = '#2e7d32'; g.fillText('PICK: Comfort + Meta', 24, 138);
    g.fillStyle = '#333'; g.fillText('Turtle 1: Jg + Roam', 24, 176); g.fillText('Lord 12:00 -> Group!', 24, 214);
    g.strokeStyle = '#1565c0'; g.lineWidth = 4; g.beginPath(); g.moveTo(300, 260); g.quadraticCurveTo(380, 180, 470, 250); g.stroke();
    g.font = '800 40px sans-serif'; g.fillStyle = '#1565c0'; g.fillText('X   O   X', 300, 330);
  });
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.95), new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.25 }));
  wb.position.set(-6.88, 2.1, 1.8); wb.rotation.y = Math.PI / 2; scene.add(wb);
  scene.add(box(0.06, 2.05, 2.7, mat(0xcfd8dc, { m: 0.6, r: 0.3 }), -6.92, 2.1, 1.8));

  const cityTex = canvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1030'); gr.addColorStop(1, '#361a4a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const bw = 20 + Math.random() * 40, bh = 120 + Math.random() * 300, x = i * 30;
      g.fillStyle = '#0a0b18'; g.fillRect(x, h - bh, bw, bh);
      for (let k = 0; k < 30; k++) if (Math.random() < 0.4) { g.fillStyle = Math.random() < 0.5 ? '#ffd27a' : '#9fd3ff'; g.fillRect(x + 4 + (k % 3) * 10, h - bh + 10 + Math.floor(k / 3) * 16, 5, 7); }
    }
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshStandardMaterial({ map: cityTex, emissive: 0xffffff, emissiveMap: cityTex, emissiveIntensity: 0.9 }));
  win.position.set(-6.88, 2.3, -2.4); win.rotation.y = Math.PI / 2; scene.add(win);
  scene.add(box(0.08, 2.4, 0.08, 0xdddddd, -6.86, 2.3, -2.4));

  // 5 Meja gaming + kursi ergonomis (support slot GLTF "gaming_chair")
  const chairBacks = [];
  const screens = [];
  const deskTopM = mat(0x14171f, { r: 0.35, m: 0.2 });
  const chromeM = mat(0x9aa4b2, { r: 0.22, m: 0.88 });
  const ghPlayers = [];
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 2.2;
    scene.add(box(1.85, 0.06, 0.82, deskTopM, x, 0.78, -3.4));
    scene.add(box(0.06, 0.76, 0.7, mat(0x101218, { m: 0.4, r: 0.4 }), x - 0.85, 0.39, -3.4));
    scene.add(box(0.06, 0.76, 0.7, mat(0x101218, { m: 0.4, r: 0.4 }), x + 0.85, 0.39, -3.4));
    scene.add(box(0.04, 0.3, 0.04, chromeM, x, 0.95, -3.7));
    scene.add(box(1.22, 0.7, 0.05, 0x0d0d10, x, 1.42, -3.72));
    const tex = canvasTex(256, 144, (g, w, h) => {
      g.fillStyle = '#0f2a1e'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2e7d32'; g.fillRect(10, 10, 80, 80);
      g.strokeStyle = '#c8b88a'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 90); g.lineTo(90, 10); g.stroke();
      g.fillStyle = '#4fc3f7'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(20 + k * 10, 70 - k * 8, 3, 0, 7); g.fill(); }
      g.fillStyle = '#ef5350'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(80 - k * 9, 20 + k * 6, 3, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.font = '700 18px "Barlow Condensed", sans-serif'; g.fillText(['SCRIM', 'DRAFT', 'VOD', 'RANKED', 'REPLAY'][i], 108, 34);
      g.fillStyle = '#ffd23f'; g.fillText('12 - 7', 108, 64); g.fillStyle = '#9fd3ff'; g.fillText('17:42', 108, 92);
    });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.62), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.15 }));
    scr.position.set(x, 1.42, -3.69); scene.add(scr); screens.push(scr);
    scene.add(box(0.5, 0.03, 0.18, 0x111111, x, 0.82, -3.2));
    scene.add(box(0.46, 0.012, 0.015, led, x, 0.836, -3.12, false)); // subtle keyboard backlight
    if (i === 0 || i === 4) {
      const hsSlot = new THREE.Group();
      hsSlot.position.set(x + 0.65, 0.81, -3.35);
      scene.add(hsSlot);
      assets?.attachSlot('headset', hsSlot, null, { targetHeight: 0.34, rotationY: -0.4 });
    }

    // Kursi gaming ergonomis (bolsters + armrests + headrest)
    const chairSlot = new THREE.Group();
    const chairFb = new THREE.Group();
    chairFb.add(box(0.62, 0.11, 0.6, mat(0x14161d, { r: 0.6 }), 0, 0.5, 0));
    const back = box(0.56, 0.96, 0.12, mat(0x2a6df4, { r: 0.45 }), 0, 1.05, 0.28); back.rotation.x = 0.1; chairFb.add(back); chairBacks.push(back);
    for (const sx of [-0.31, 0.31]) {
      chairFb.add(box(0.08, 0.82, 0.14, mat(0x161820, { r: 0.55 }), sx, 1.02, 0.26)); // side bolsters
      chairFb.add(box(0.07, 0.05, 0.34, mat(0x1c1e26, { r: 0.5 }), sx, 0.72, 0.05)); // armrests
      chairFb.add(box(0.04, 0.22, 0.04, chromeM, sx, 0.6, 0.1));
    }
    chairFb.add(box(0.28, 0.12, 0.08, mat(0x181a22, { r: 0.7 }), 0, 1.44, 0.25)); // headrest pillow
    chairFb.add(cyl(0.04, 0.04, 0.42, chromeM, 0, 0.25, 0, 10));
    chairFb.add(cyl(0.32, 0.32, 0.04, mat(0x1a1c22, { m: 0.6, r: 0.35 }), 0, 0.04, 0, 5));
    chairSlot.add(chairFb);
    chairSlot.position.set(x, 0, -2.4);
    scene.add(chairSlot);
    assets?.attachSlot('gaming_chair', chairSlot, chairFb, { targetHeight: 1.24, rotationY: Math.PI });

    const p = person([0xf4f1ea, 0x1e2028, 0xf4f1ea, 0x1e2028, 0xf4f1ea][i], { phone: true, screen: 0x80deea, headset: true, dir: 'up' });
    p.position.set(x, 0, -2.5); scene.add(p); ghPlayers.push(p);
  }

  // Kasur tingkat + galon + AC + tanaman + karpet + beanbag
  const bunk = new THREE.Group();
  const bunkWood = woodMat('warkop', 1, 1);
  for (const y of [0.45, 1.7]) { bunk.add(box(2.1, 0.12, 1.0, bunkWood, 0, y, 0)); bunk.add(box(2.0, 0.18, 0.95, mat(0x8899a8, { r: 0.92 }), 0, y + 0.14, 0)); bunk.add(box(0.5, 0.12, 0.7, mat(0xeceff1, { r: 0.9 }), -0.7, y + 0.3, 0)); }
  for (const [x, z] of [[-1, -0.45], [1, -0.45], [-1, 0.45], [1, 0.45]]) bunk.add(box(0.08, 2.3, 0.08, bunkWood, x, 1.15, z));
  bunk.position.set(-5.6, 0, 4.2); bunk.rotation.y = Math.PI / 2; scene.add(bunk);

  scene.add(box(0.45, 1.0, 0.45, mat(0xf0f2f5, { r: 0.3 }), 5.9, 0.5, -3.9));
  scene.add(cyl(0.2, 0.2, 0.55, new THREE.MeshPhysicalMaterial({ color: 0x64b5f6, transparent: true, opacity: 0.58, roughness: 0.06, metalness: 0.05 }), 5.9, 1.3, -3.9));
  scene.add(box(1.3, 0.38, 0.28, mat(0xf0f2f5, { r: 0.35 }), 3.6, 3.55, -4.4));
  const acLed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), glow(0x00e676, 3.6)); acLed.position.set(4.1, 3.45, -4.25); scene.add(acLed);
  // Architectural baseboards + acoustic panels + AO grounding + Pixel Posters + CC0 Locker & Plant
  scene.add(box(14, 0.14, 0.08, mat(0x161922, { r: 0.6 }), 0, 0.07, -4.48, false));
  scene.add(box(0.08, 0.14, 11, mat(0x161922, { r: 0.6 }), -6.88, 0.07, 0.8, false));
  const ghAoBack = createAoStrip(13.6, 1.05, 0.52); ghAoBack.position.set(0, 0.015, -3.9); scene.add(ghAoBack);
  const ghAoLeft = createAoStrip(10.4, 0.9, 0.45); ghAoLeft.position.set(-6.45, 0.015, 0.8); ghAoLeft.rotation.z = -Math.PI / 2; scene.add(ghAoLeft);
  const ghPosterL = createPixelPoster('m8'); ghPosterL.position.set(-6.86, 2.35, -0.35); ghPosterL.rotation.y = Math.PI / 2; scene.add(ghPosterL);
  const ghCrate = createPixelCrates(); ghCrate.position.set(5.45, 0, -3.65); ghCrate.scale.setScalar(0.82); scene.add(ghCrate);
  const ghWarmLamp = new THREE.PointLight(0xffb85c, 8, 9, 1.7); ghWarmLamp.position.set(-4.8, 2.1, 2.2); scene.add(ghWarmLamp);
  for (let i = 0; i < 4; i++) {
    scene.add(box(0.6, 1.2, 0.05, mat(0x1c202c, { r: 0.92 }), -5.9 + i * 0.72, 2.7, -4.47, false));
    scene.add(box(0.6, 1.2, 0.05, mat(0x1c202c, { r: 0.92 }), 3.7 + i * 0.72, 2.7, -4.47, false));
  }

  // Open Kit Locker (Wardrobe & Distro Station, CC0 locker.glb, placed clearly along right-back wall)
  const lockerSlot = new THREE.Group();
  const lockerFb = box(1.1, 2.0, 0.55, mat(0x1b202d, { r: 0.5, m: 0.3 }), 0, 1.0, 0);
  lockerSlot.add(lockerFb);
  lockerSlot.position.set(5.65, 0, -2.05);
  scene.add(lockerSlot);
  assets?.attachSlot('locker', lockerSlot, lockerFb, { targetHeight: 1.95, rotationY: -Math.PI / 2 });

  // Modern Indoor Plant (CC0 plant_gh.glb)
  const plantSlot = new THREE.Group();
  const plantFb = new THREE.Group();
  plantFb.add(cyl(0.22, 0.17, 0.4, mat(0xbf6b3f, { r: 0.85 }), 0, 0.2, 0, 10));
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), mat(0x2e7d32, { flat: true, r: 0.85 }));
  leaves.position.set(0, 0.8, 0); leaves.castShadow = true; plantFb.add(leaves);
  plantSlot.add(plantFb);
  plantSlot.position.set(6.0, 0, 2.75);
  scene.add(plantSlot);
  assets?.attachSlot('plant_gh', plantSlot, plantFb, { targetHeight: 1.55 });

  const rug = new THREE.Mesh(new THREE.CircleGeometry(2, 32), mat(0x2e3b7a, { r: 0.98 })); rug.rotation.x = -Math.PI / 2; rug.position.set(1.5, 0.01, 1.6); rug.receiveShadow = true; scene.add(rug);
  const bean = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), mat(0xe86c3a, { r: 0.92 })); bean.scale.y = 0.6; bean.position.set(2.2, 0.33, 2.2); bean.castShadow = true; scene.add(bean);

  const roomMotes = createDustMotes(28, { cx: 0, cy: 2.2, cz: -1.6, sx: 10, sy: 2.8, sz: 5 }, 0xd8e6ff, 5.5);
  scene.add(roomMotes);

  // Walkable HD-2D Pixel player avatar + Coach & Teammate NPCs in Gaming House
  const playerAvatar = createPixelAvatar({}, { name: 'player-gh', initialDir: 'up' });
  playerAvatar.root.position.set(0.2, 0, 1.85);
  playerAvatar.root.rotation.y = Math.PI;
  playerAvatar.root.visible = false;
  scene.add(playerAvatar.root);

  const npcCoach = createPixelAvatar(
    { skin: 'sawo', face: 'serius', hair: 'undercut', hairColor: 'hitam', top: 'jaket_esport', topColor: 'karbon', bottom: 'track_pro', glasses: 'kotak', accessory: 'none', jerseyNo: 1 },
    { name: 'npc-coach', ign: 'COACH', initialDir: 'right' },
  );
  npcCoach.root.position.set(-5.35, 0, 1.55);
  npcCoach.root.rotation.y = Math.PI * 0.45;
  scene.add(npcCoach.root);

  const npcMate = createPixelAvatar(
    { skin: 'kuning', face: 'fokus', hair: 'comma', hairColor: 'coklat', top: 'jersey_pro', bottom: 'jogger_sneaker', glasses: 'none', accessory: 'headset_leher', jerseyNo: 10 },
    { name: 'npc-mate', ign: 'PRO', initialDir: 'down' },
  );
  npcMate.root.position.set(3.45, 0, -0.7);
  npcMate.root.rotation.y = -0.6;
  scene.add(npcMate.root);

  const npcMate2 = createPixelAvatar(
    { skin: 'sawo', face: 'senyum', hair: 'mullet', hairColor: 'hitam', top: 'jersey_pro', bottom: 'track_pro', glasses: 'gaming', accessory: 'none', jerseyNo: 7 },
    { name: 'npc-mate2', ign: 'DUO', initialDir: 'left' },
  );
  npcMate2.root.position.set(2.55, 0, 1.15);
  npcMate2.root.rotation.y = -Math.PI * 0.4;
  scene.add(npcMate2.root);

  const npcs = [
    { id: 'coach', name: 'Coach Tim', role: 'Head Coach', avatar: npcCoach, pos: V(-5.35, 1.85, 1.55), barks: ['Sini ke whiteboard, kita bedah draft!', 'Disiplin rotasi itu kunci menang playoff.', 'Review VOD dulu biar makro naik!'] },
    { id: 'mate', name: 'Rekan Tim', role: 'Roster Utama', avatar: npcMate, pos: V(3.45, 1.85, -0.7), barks: ['Scrim 3 game lagi, tangan udah panas?', 'Hero meta patch ini wajib lu lab!', 'Ayo duduk meja scrim, musuh udah di lobby!'] },
    { id: 'mate2', name: 'Rekan Squad', role: 'Roster Utama', avatar: npcMate2, pos: V(2.55, 1.85, 1.15), barks: ['Abis scrim laper nih, makan bareng squad yuk!', 'Chemistry kita makin nempel, gas duo ranked!', 'Bikin konten GH bentar yuk biar fans rame!'] },
  ];

  const moveRing = makeMoveRing();
  moveRing.position.y = 0.025;
  scene.add(moveRing);
  const dust = createFootstepDust(scene, 14);

  const walkBounds = { minX: -5.85, maxX: 5.55, minZ: -1.45, maxZ: 4.35 };
  const colliders = [
    { minX: -6.4, maxX: -4.6, minZ: 3.0, maxZ: 5.2 },   // kasur tingkat
    { minX: 1.55, maxX: 2.85, minZ: 1.55, maxZ: 2.85 }, // beanbag
    { minX: 5.0, maxX: 6.4, minZ: -2.6, maxZ: -1.45 },  // locker wardrobe
    { minX: 5.4, maxX: 6.6, minZ: 2.15, maxZ: 3.35 },   // plant
  ];

  const interactables = [
    { id: 'scrim_desk', kind: 'agenda', label: 'Meja Scrim Tim', action: 'Scrim, Lab Hero & Solo Rank', match: /Scrim|Lab hero|Solo rank/, pos: V(0.0, 1.4, -1.4), focus: V(0, 1.4, -3.2), radius: 2.4 },
    { id: 'coach_board', kind: 'coach_talk', npcId: 'coach', label: 'Coach & Papan Draft', action: 'Diskusi Draft, Evaluasi & Review VOD', match: /Review VOD/, pos: V(-5.35, 1.45, 1.55), focus: V(-6.2, 1.8, 1.7), radius: 2.35 },
    { id: 'mate_scrim', kind: 'team_hangout', npcId: 'mate', mateIndex: 0, label: 'Rekan Setim (Meja Scrim)', action: 'Duo Scrim, Traktir Squad & Konten', match: /Streaming|konten/, pos: V(3.45, 1.4, -0.7), focus: V(3.2, 1.4, -1.6), radius: 2.3 },
    { id: 'mate_lounge', kind: 'team_hangout', npcId: 'mate2', mateIndex: 1, label: 'Ruang Santai & Makan Tim', action: 'Makan Bareng Squad & Duo Latihan', pos: V(2.55, 1.4, 1.15), focus: V(2.3, 1.35, 1.65), radius: 2.25 },
    { id: 'gh_locker', kind: 'wardrobe', label: 'Lemari Jersey & Distro', action: 'Ganti Gaya, Jersey & Belanja', pos: V(5.1, 1.35, -1.55), focus: V(5.65, 1.2, -2.05), radius: 2.3 },
    { id: 'gh_bunk', kind: 'sleep', label: 'Kasur GH (Istirahat)', action: 'Tidur Pulihkan Energi & Hapus Ngantuk', match: /Istirahat/, pos: V(-4.3, 1.35, 3.65), focus: V(-5.4, 1.4, 4.0), radius: 2.25 },
    { id: 'gh_ojol', kind: 'ojol', label: 'Pintu GH (Ojol GoMole)', action: 'Pergi ke Mall / XO Hall / Warkop / Kosan', pos: V(0.2, 1.35, 4.1), focus: V(0.2, 1.3, 4.4), radius: 2.2 },
  ];

  return {
    scene,
    cam: { pos: V(5.6, 3.8, 6.2), target: V(0, 1.2, -2.2), amp: 1.4, speed: 0.07 },
    followCam: { offset: V(0.8, 4.1, 5.8), minX: -2.8, maxX: 2.8, minZ: -0.2, maxZ: 2.4 },
    playerAvatar,
    spawnPos: V(0.2, 0, 2.2),
    npcs,
    walkBounds,
    colliders,
    interactables,
    moveRing,
    spawnDust: (x, z) => dust.spawn(x, z),
    setPlayerAppearance: (av, teamInfo, ign, pop) => playerAvatar.applyConfig(av, teamInfo, ign, pop),
    hotspots: [
      { match: /Scrim/, pos: V(0.0, 2.0, -3.5), focus: V(0, 1.4, -3.2) },
      { match: /Lab hero/, pos: V(2.2, 2.0, -3.5), focus: V(2.2, 1.4, -3.2) },
      { match: /Review VOD/, pos: V(-6.4, 2.4, 1.8), focus: V(-6.0, 2.0, 1.6) },
      { match: /Solo rank/, pos: V(4.4, 2.0, -3.5), focus: V(4.2, 1.4, -3.2) },
      { match: /Streaming|konten/, pos: V(-2.2, 2.0, -3.5), focus: V(-2.2, 1.4, -3.2) },
      { match: /Istirahat/, pos: V(-5.2, 2.1, 4.0), focus: V(-4.8, 1.4, 3.6) },
    ],
    update(dt, t, camera) {
      roomMotes.userData.shaderMat.uniforms.uTime.value = t % 1000;
      dust.update(dt);
      npcCoach.animate(dt, t, 'idle', 0, camera);
      npcMate.animate(dt, t, 'idle', 0, camera);
      npcMate2.animate(dt, t, 'idle', 0, camera);
      ghPlayers.forEach(p => { p.userData.pixelAvatar?.animate(dt, t, 'sit', 0, camera); });
      screens.forEach((s, i) => { s.material.emissiveIntensity = 1.08 + Math.sin(t * 4 + i) * 0.12; });
      led.emissiveIntensity = 2.4 + Math.sin(t * 1.5) * 0.5;
    },
    configure(o = {}) {
      const c = hexToNum(o.accent || '#2a6df4');
      led.emissive.setHex(c);
      deskGlow.color.setHex(c);
      chairBacks.forEach(b => { b.material = mat(hexToNum(o.color || '#2a6df4'), { r: 0.45 }); });
      if (o.coachName) npcs[0].name = o.coachName;
      const m0 = o.mates?.[0];
      const m1 = o.mates?.[1];
      if (m0) {
        npcs[1].name = m0.name;
        npcs[1].role = `Roster ${m0.role}`;
        npcs[1].barks = [
          `Gue ${m0.name}, siap cover ${m0.role} di scrim nanti!`,
          'Rotasi Turtle menit 2 kita rapihin yuk!',
          'Chemistry satu squad udah makin solid nih!',
        ];
        interactables[2].label = `${m0.name} (${m0.role})`;
      } else if (o.mateName) {
        npcs[1].name = o.mateName;
      }
      if (m1) {
        npcs[2].name = m1.name;
        npcs[2].role = `Roster ${m1.role}`;
        npcs[2].barks = [
          `Bro, traktir makan bareng satu squad GH yuk!`,
          `Gue ${m1.name} (${m1.role}), gas duo ranked bentar?`,
          'Bikin vlog GH bareng yuk biar fans makin rame!',
        ];
        interactables[3].label = `${m1.name} (${m1.role})`;
      }
      if (o.color || o.short) {
        const ti = { color: o.color || '#1b3f8f', accent: o.accent || '#f0c438', short: o.short || 'PRO' };
        npcMate.applyConfig(npcMate.getConfig(), ti, m0?.name || o.mateName || 'PRO', false);
        npcMate2.applyConfig(npcMate2.getConfig(), ti, m1?.name || 'DUO', false);
      }
      redraw(posterTex, (g, w, h) => {
        g.fillStyle = o.color || '#13224a'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(8, 11, 22, 0.72)'; g.fillRect(0, 0, w, h);
        g.fillStyle = o.accent || '#7fd3ff';
        g.fillRect(12, 12, w - 24, 10); g.fillRect(12, h - 22, w - 24, 10);
        g.fillRect(12, 12, 10, h - 24); g.fillRect(w - 22, 12, 10, h - 24);
        g.textAlign = 'center';
        const nm = (o.teamName || 'GAMING HOUSE').toUpperCase();
        fitText(g, nm, w - 120, 86);
        g.fillStyle = '#090b12'; g.fillText(nm, w / 2 + 5, 255);
        g.fillStyle = '#ffffff'; g.fillText(nm, w / 2, 250);
        g.fillStyle = o.accent || '#7fd3ff'; g.font = '700 32px "Silkscreen", monospace';
        g.fillText('GAMING HOUSE * NO BLUNDER', w / 2, 355);
      });
    },
  };
}

// =====================================================================
// PANGGUNG (MPL XO Hall / MDL studio / Internasional M-Series & MSC)
// =====================================================================
export function buildStage(intl = false, assets) {
  const scene = new THREE.Scene();
  const bg = intl ? 0x07040f : 0x04060c;
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, 0.02);
  scene.add(new THREE.HemisphereLight(0x6b7eb5, 0x120909, 0.4));

  const key = new THREE.DirectionalLight(0xffffff, 1.3); key.position.set(0, 12, 10); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 40 }); scene.add(key);

  const spotL = new THREE.SpotLight(0x88c8ff, 65, 32, 0.52, 0.65, 1.2); spotL.position.set(-5, 10, 4); spotL.target.position.set(-4.5, 1, -3); scene.add(spotL, spotL.target);
  const spotR = new THREE.SpotLight(0xff8888, 65, 32, 0.52, 0.65, 1.2); spotR.position.set(5, 10, 4); spotR.target.position.set(4.5, 1, -3); scene.add(spotR, spotR.target);

  // Glossy brushed stage floor PBR
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), arenaFloorMat());
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const W = intl ? 22 : 18;
  scene.add(box(W, 0.7, 6.5, arenaFloorMat(), 0, 0.35, -3));
  const edge = glow(intl ? 0xffc83d : 0x2a6df4, 2.8);
  scene.add(box(W, 0.06, 0.06, edge, 0, 0.71, 0.26, false));
  scene.add(box(W, 0.06, 0.06, edge, 0, 0.05, 0.3, false));

  // Broadcast LED Jumbotron with custom LED-scanline GLSL shader
  const ledW = intl ? 22 : 18, ledH = intl ? 7.5 : 6.2;
  const ledTex = canvasTex(1600, 560, () => {});
  const ledMat = createLedScreenMaterial(ledTex);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(ledW, ledH), ledMat);
  led.position.set(0, ledH / 2 + 1.0, -6.5); scene.add(led);
  scene.add(box(ledW + 0.4, ledH + 0.4, 0.2, 0x050508, 0, ledH / 2 + 1.0, -6.65));

  const pillarM = [glow(0x2a6df4, 2), glow(0xff3b3b, 2)];
  [-1, 1].forEach((sd, i) => { scene.add(box(0.8, ledH, 0.3, pillarM[i], sd * (ledW / 2 + 1.2), ledH / 2 + 1, -6.2, false)); });

  // Dual Team Booths (with headsets on all 10 pro players!)
  const boothTex = [canvasTex(1024, 160, () => {}), canvasTex(1024, 160, () => {})];
  const boothSeats = [];
  [-1, 1].forEach((sd, i) => {
    const g = new THREE.Group();
    g.add(box(6.2, 1.0, 1.0, mat(0x0e1018, { r: 0.35, m: 0.4 }), 0, 0.5, 0));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 0.9), new THREE.MeshStandardMaterial({ map: boothTex[i], emissive: 0xffffff, emissiveMap: boothTex[i], emissiveIntensity: 0.95 }));
    panel.position.set(0, 0.5, 0.51); g.add(panel);
    for (let k = 0; k < 5; k++) {
      const x = -2.4 + k * 1.2;
      g.add(box(0.5, 0.32, 0.04, 0x111111, x, 1.25, 0.1));
      const p = person(i === 0 ? 0x1f3c88 : 0x8b1e1e, { phone: true, screen: 0x9fe8ff, headset: true });
      p.position.set(x, -0.08, -0.5); g.add(p); boothSeats.push(p);
      g.add(box(0.55, 1.1, 0.12, mat(i ? 0x8b1e1e : 0x1f3c88, { r: 0.5 }), x, 0.9, -0.85));
    }
    g.position.set(sd * (intl ? 5.6 : 4.7), 0.7, -2.6); scene.add(g);
  });

  // Truss + Soft Volumetric GLSL Light Beams + Illuminated Arena Dust Motes
  const truss = mat(0x2a2d35, { m: 0.85, r: 0.3 });
  scene.add(box(W + 2, 0.25, 0.25, truss, 0, 9, -1));
  scene.add(box(W + 2, 0.25, 0.25, truss, 0, 9, -5));
  const beams = [];
  const beamCols = intl ? [0xffc83d, 0xb266ff, 0xff4d8d, 0x4dd0ff, 0xffc83d, 0xb266ff] : [0x4da3ff, 0xff4d4d, 0xffffff, 0x4da3ff, 0xff4d4d, 0xffffff];
  for (let i = 0; i < 6; i++) {
    const b = lightBeam(beamCols[i], 9.8, 1.9, 0.17);
    b.position.set(-W / 2 + 2 + i * ((W - 4) / 5), 9, i % 2 ? -1 : -5);
    scene.add(b); beams.push(b);
    scene.add(cyl(0.25, 0.2, 0.35, mat(0x111217, { m: 0.7, r: 0.35 }), b.position.x, 8.8, b.position.z, 10));
  }
  const arenaMotes = createDustMotes(95, { cx: 0, cy: 4.5, cz: -1.5, sx: W, sy: 6.5, sz: 10 }, intl ? 0xffe4a0 : 0xd0e4ff, 8.5);
  scene.add(arenaMotes);

  // 16-Bit Pixel Esports Arena Audience Crowd (zero capsule/sphere pegs!)
  const N = intl ? 560 : 440;
  const seatsPos = [];
  let idx = 0;
  for (let row = 0; idx < N; row++) {
    const z = 3.2 + row * 0.92, y = row * 0.34;
    const half = 8 + row * 0.95;
    for (let x = -half; x <= half && idx < N; x += 0.72) {
      if (Math.abs(x) < 1.2) continue;
      const jitter = (Math.random() - 0.5) * 0.18;
      seatsPos.push({
        x: x + jitter,
        y,
        z: z + (Math.random() - 0.5) * 0.18,
        ph: Math.random() * 6.28,
        yaw: -x * 0.022,
      });
      idx++;
    }
  }
  const pixelCrowd = createPixelCrowd(seatsPos, intl);
  scene.add(pixelCrowd.group);

  // International flags
  const flags = [];
  if (intl) {
    const F = [['#ff0000', '#ffffff'], ['#0038a8', '#ce1126'], ['#010066', '#cc0001'], ['#fecb00', '#34b233'], ['#032ea1', '#e00025'], ['#e30a17', '#ffffff'], ['#009c3b', '#ffdf00'], ['#c4272f', '#015197']];
    F.forEach(([a, b], i) => {
      const tex = canvasTex(128, 80, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h / 2); g.fillStyle = b; g.fillRect(0, h / 2, w, h / 2); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0, 8, 1), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
      const sd = i % 2 ? 1 : -1;
      fl.position.set(sd * (13 + Math.floor(i / 2) * 0.1), 6 - Math.floor(i / 2) * 1.3, -4 + Math.floor(i / 2) * 1.2);
      fl.rotation.y = -sd * 0.6;
      scene.add(fl); flags.push(fl);
    });
  }

  // Trophy + Fresnel Rim Aura + Drop-in GLTF slot "trophy"
  const trophy = new THREE.Group();
  const trophyCupSlot = new THREE.Group();
  const trophyFb = new THREE.Group();
  const pts = [[0, 0], [0.45, 0], [0.45, 0.12], [0.18, 0.2], [0.12, 0.6], [0.2, 0.75], [0.55, 1.05], [0.6, 1.45], [0.5, 1.5], [0.0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshStandardMaterial({ color: 0xffd046, metalness: 0.96, roughness: 0.18, emissive: 0x3a2600, emissiveIntensity: 0.35 }));
  cup.castShadow = true; trophyFb.add(cup);
  const trophyAuraMat = createFresnelAuraMaterial(0xffd23f, 2.8, 0.58);
  const trophyAura = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 16), trophyAuraMat);
  trophyAura.position.y = 0.85;
  trophyCupSlot.add(trophyFb);
  trophyCupSlot.add(trophyAura);
  trophy.add(trophyCupSlot);
  trophy.add(cyl(0.55, 0.68, 0.5, mat(0x12141c, { m: 0.5, r: 0.3 }), 0, -0.25, 0, 8));
  trophy.position.set(0, 1.25, -0.8); trophy.scale.setScalar(0.9); trophy.visible = false; scene.add(trophy);
  assets?.attachSlot('trophy', trophyCupSlot, trophyFb, {
    targetHeight: 1.6,
    tint: 0xf0c438,
    emissive: 0x452d00,
    emissiveIntensity: 0.25,
    metalness: 0.92,
    roughness: 0.22,
  });
  const trophyLight = new THREE.PointLight(0xffd27a, 0, 7); trophyLight.position.set(0, 3, 0.5); scene.add(trophyLight);

  const state = { o: {} };
  function drawLED(o) {
    redraw(ledTex, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      if (intl) { gr.addColorStop(0, '#2a0f4a'); gr.addColorStop(0.5, '#120624'); gr.addColorStop(1, '#4a2a05'); }
      else { gr.addColorStop(0, '#0d2a6b'); gr.addColorStop(0.5, '#05070f'); gr.addColorStop(1, '#6b0d16'); }
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.06)'; for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 200, h); g.stroke(); }
      g.textAlign = 'center';
      g.fillStyle = intl ? '#ffd23f' : '#9fd3ff'; fitText(g, (o.title || (intl ? 'WORLD CHAMPIONSHIP' : 'MPL ID')).toUpperCase(), w - 200, 68); g.fillText((o.title || '').toUpperCase(), w / 2, 92);
      g.fillStyle = '#fff'; fitText(g, (o.left || 'BLUE').toUpperCase(), 460, 72); g.fillText((o.left || '').toUpperCase(), w * 0.21, 296);
      fitText(g, (o.right || 'RED').toUpperCase(), 460, 72); g.fillText((o.right || '').toUpperCase(), w * 0.79, 296);
      g.fillStyle = intl ? '#ffd23f' : '#ffffff'; g.font = '700 84px "Silkscreen", monospace';
      g.fillText(o.score ? `${o.score[0]} - ${o.score[1]}` : 'VS', w / 2, 322);
      g.fillStyle = o.leftColor || '#4da3ff'; g.fillRect(w * 0.06, 356, w * 0.30, 12);
      g.fillStyle = o.rightColor || '#ff4d4d'; g.fillRect(w * 0.64, 356, w * 0.30, 12);
      g.fillStyle = 'rgba(255,255,255,0.82)'; g.font = '700 28px "Silkscreen", monospace';
      g.fillText(intl ? 'LIVE * MOBILE LEGENDS: BANG BANG' : (o.small ? 'MDL ID * LIVE' : 'XO HALL TANJUNG DUREN * LIVE'), w / 2, 470);
    });
    [o.left, o.right].forEach((name, i) => redraw(boothTex[i], (g, w, h) => {
      g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
      const col = i ? (o.rightColor || '#ff4d4d') : (o.leftColor || '#4da3ff');
      g.fillStyle = col; g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, w, 6);
      g.fillStyle = '#fff'; g.textAlign = 'center'; fitText(g, (name || '').toUpperCase(), w - 60, 82); g.fillText((name || '').toUpperCase(), w / 2, 108);
    }));
    pillarM[0].emissive.setHex(hexToNum(o.leftColor || '#2a6df4'));
    pillarM[1].emissive.setHex(hexToNum(o.rightColor || '#ff3b3b'));
    spotL.color.setHex(hexToNum(o.leftColor || '#4da3ff'));
    spotR.color.setHex(hexToNum(o.rightColor || '#ff4d4d'));
  }

  return {
    scene, cam: intl ? { pos: V(0, 6.4, 15.2), target: V(0, 3.0, -3.2), amp: 2.2, speed: 0.06 } : { pos: V(0, 5.4, 14.0), target: V(0, 2.5, -2.8), amp: 2.0, speed: 0.06 },
    update(dt, t) {
      const tm = t % 1000;
      ledMat.uniforms.uTime.value = tm;
      arenaMotes.userData.shaderMat.uniforms.uTime.value = tm;
      trophyAuraMat.uniforms.uTime.value = tm;
      pixelCrowd.update(t, !!state.hype);
      beams.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.6 + i) * 0.35; b.rotation.x = Math.cos(t * 0.5 + i * 0.7) * 0.25; });
      edge.emissiveIntensity = 2.4 + Math.sin(t * 2) * 0.6;
      flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.5 + i) * 0.05; });
      if (trophy.visible) trophyCupSlot.rotation.y += dt * 0.6;
      boothSeats.forEach((p) => { p.userData.pixelAvatar?.animate(dt, t, 'sit', 0, null); });
    },
    configure(o = {}) {
      state.o = o;
      state.hype = !!o.final || !!o.big;
      drawLED(o);
      trophy.visible = !!o.big;
      trophyLight.intensity = o.big ? 14 : 0;
    },
  };
}

// =====================================================================
// LAND OF DAWN: peta pertandingan (PBR terrain + GLSL river + Fresnel auras)
// =====================================================================
const LANE_W = 2.0;
function distToSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
  const dx = ax + vx * t - px, dz = az + vz * t - pz; return Math.hypot(dx, dz);
}

export function buildMap(assets) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050a10);
  scene.fog = new THREE.Fog(0x050a10, 32, 72);
  scene.add(new THREE.HemisphereLight(0xb2d0ff, 0x1d3018, 0.85));

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.position.set(-10, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 }); sun.shadow.bias = -0.0005; scene.add(sun);

  const S = 13;
  // PBR mossy terrain & beveled stone plinth
  scene.add(box(S * 2 + 3, 0.6, S * 2 + 3, grassTerrainMat(), 0, -0.3, 0));
  scene.add(box(S * 2 + 3.6, 0.9, S * 2 + 3.6, mat(0x3a3228, { r: 0.92 }), 0, -0.75, 0));

  // Carved stone paving lanes
  const laneM = stoneLaneMat();
  const lanes = [[-S, S, -S, -S], [-S, -S, S, -S], [-S, S, S, S], [S, S, S, -S], [-S, S, S, -S]];
  lanes.forEach(([ax, az, bx, bz]) => {
    const len = Math.hypot(bx - ax, bz - az);
    const m = box(LANE_W, 0.08, len + LANE_W, laneM, (ax + bx) / 2, 0.04, (az + bz) / 2);
    m.rotation.y = Math.atan2(bx - ax, bz - az); m.castShadow = false; scene.add(m);
  });

  // Animated GLSL River Shader
  const riverMat = createRiverMaterial();
  const river = new THREE.Mesh(new THREE.PlaneGeometry(3.4, Math.hypot(2 * S, 2 * S) + 2, 1, 1), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.rotation.z = Math.PI / 4;
  river.position.set(0, 0.06, 0);
  scene.add(river);

  // Jungle pine trees (instanced)
  const treeN = 150;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 6), mat(0x5d4037, { r: 0.9 }), treeN);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(0.62, 1.45, 7), new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true }), treeN);
  trunks.castShadow = crowns.castShadow = true;
  const d = new THREE.Object3D(); const cc = new THREE.Color();
  let n = 0, guard = 0;
  while (n < treeN && guard++ < 5000) {
    const x = (Math.random() * 2 - 1) * (S + 0.8), z = (Math.random() * 2 - 1) * (S + 0.8);
    let ok = true;
    for (const [ax, az, bx, bz] of lanes) if (distToSeg(x, z, ax, az, bx, bz) < LANE_W * 0.9) ok = false;
    if (distToSeg(x, z, -S, -S, S, S) < 2.5) ok = false;
    if (Math.hypot(x + S, z - S) < 3.6 || Math.hypot(x - S, z + S) < 3.6) ok = false;
    if (Math.hypot(x + 5.5, z + 5.5) < 2.2 || Math.hypot(x - 5.5, z - 5.5) < 2.2) ok = false;
    if (!ok) continue;
    const s = 0.7 + Math.random() * 0.7;
    d.position.set(x, 0.3 * s, z); d.scale.setScalar(s); d.rotation.y = Math.random() * 6; d.updateMatrix(); trunks.setMatrixAt(n, d.matrix);
    d.position.y = 1.2 * s; d.updateMatrix(); crowns.setMatrixAt(n, d.matrix);
    cc.setHSL(0.3 + Math.random() * 0.06, 0.52, 0.17 + Math.random() * 0.1); crowns.setColorAt(n, cc);
    n++;
  }
  trunks.count = crowns.count = n;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  scene.add(trunks, crowns);

  // Stepped Base Citadels + GLTF Crystal Spires + Fresnel Crystal Auras
  const crystals = [];
  const fresnelMats = [];
  [[-S, S, 0x3fa9ff], [S, -S, 0xff4d4d]].forEach(([x, z, colHex]) => {
    scene.add(cyl(2.6, 2.9, 0.25, mat(0x2d3240, { r: 0.75, m: 0.2 }), x, 0.125, z, 6));
    scene.add(cyl(1.85, 2.15, 0.3, mat(0x3a4052, { r: 0.65, m: 0.3 }), x, 0.38, z, 6));
    const rune = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.38, 32), basic(colHex, { t: true, o: 0.55, add: true }));
    rune.rotation.x = -Math.PI / 2; rune.position.set(x, 0.27, z); scene.add(rune);
    const crSlot = new THREE.Group();
    const crFb = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 1.5, roughness: 0.16, metalness: 0.35 }));
    crFb.castShadow = true; crSlot.add(crFb);
    crSlot.position.set(x, 1.85, z); scene.add(crSlot); crystals.push(crSlot);
    assets?.attachSlot('crystal', crSlot, crFb, { targetHeight: 2.3, yOffset: -1.15, tint: colHex, emissive: colHex, emissiveIntensity: 0.75 });
    const fm = createFresnelAuraMaterial(colHex, 2.4, 0.9);
    const aura = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 1), fm);
    aura.position.set(x, 1.85, z); scene.add(aura); fresnelMats.push(fm);
    const pl = new THREE.PointLight(colHex, 20, 10); pl.position.set(x, 2.6, z); scene.add(pl);
  });

  // Turrets
  const turretMats = [glow(0x3fa9ff, 2.1), glow(0xff4d4d, 2.1)];
  const lanePaths = { top: [[-S, S], [-S, -S], [S, -S]], bot: [[-S, S], [S, S], [S, -S]], mid: [[-S, S], [S, -S]] };
  function along(path, t) {
    const segs = []; let total = 0;
    for (let i = 0; i < path.length - 1; i++) { const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); segs.push(l); total += l; }
    let dd = t * total;
    for (let i = 0; i < segs.length; i++) { if (dd <= segs[i]) { const f = dd / segs[i]; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; } dd -= segs[i]; }
    return path[path.length - 1];
  }
  const turretStone = mat(0x565c6b, { r: 0.72, m: 0.25 });
  for (const key of Object.keys(lanePaths)) {
    for (const [t, team] of [[0.12, 0], [0.26, 0], [0.4, 0], [0.6, 1], [0.74, 1], [0.88, 1]]) {
      const [x, z] = along(lanePaths[key], t);
      scene.add(cyl(0.36, 0.52, 1.2, turretStone, x, 0.6, z, 8));
      const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), turretMats[team]); top.position.set(x, 1.5, z); scene.add(top);
    }
  }

  // Lord (with Fresnel Aura + GLTF slot "lord") & Turtle
  const LORD = V(-5.5, 0, -5.5), TURTLE = V(5.5, 0, 5.5);
  const pitM = glow(0x9855ff, 1.3);
  const lordPit = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 8, 40), pitM); lordPit.rotation.x = Math.PI / 2; lordPit.position.set(LORD.x, 0.1, LORD.z); scene.add(lordPit);

  const lord = new THREE.Group();
  const lordFb = new THREE.Group();
  lordFb.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), new THREE.MeshStandardMaterial({ color: 0x3b1466, emissive: 0x6224b8, emissiveIntensity: 0.65, flatShading: true, roughness: 0.35, metalness: 0.3 })));
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.72, 5), mat(0xd2c2ff, { flat: true, m: 0.4, r: 0.35 }));
    const a = i / 8 * Math.PI * 2;
    sp.position.set(Math.cos(a) * 0.8, 0.3, Math.sin(a) * 0.8); sp.lookAt(Math.cos(a) * 3, 1, Math.sin(a) * 3); sp.rotateX(Math.PI / 2); lordFb.add(sp);
  }
  for (const sx of [-0.25, 0.25]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xff42f2, 4.5)); eye.position.set(sx, 0.25, 0.75); lordFb.add(eye);
  }
  const lordAuraMat = createFresnelAuraMaterial(0xb76eff, 2.2, 0.95);
  lordFb.add(new THREE.Mesh(new THREE.SphereGeometry(1.28, 20, 16), lordAuraMat));
  fresnelMats.push(lordAuraMat);
  lordFb.traverse(o => { if (o.isMesh && o.material !== lordAuraMat) o.castShadow = true; });
  lord.add(lordFb);
  lord.position.set(LORD.x, 1.2, LORD.z);
  scene.add(lord);
  assets?.attachSlot('lord', lord, lordFb, { targetHeight: 2.5, yOffset: -1.0, rotationY: 0.75, tint: 0x6b32b8, emissive: 0x3b1278, emissiveIntensity: 0.5 });

  const turtlePit = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 8, 40), glow(0x2ee59d, 1.2)); turtlePit.rotation.x = Math.PI / 2; turtlePit.position.set(TURTLE.x, 0.1, TURTLE.z); scene.add(turtlePit);
  const turtle = new THREE.Group();
  const turtleFb = new THREE.Group();
  turtleFb.add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2e8b57, flatShading: true, roughness: 0.48 })));
  const th = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat(0x9ccc65, { r: 0.6 })); th.position.set(0, 0.15, 0.8); turtleFb.add(th);
  turtleFb.traverse(o => { if (o.isMesh) o.castShadow = true; });
  turtle.add(turtleFb);
  turtle.position.set(TURTLE.x, 0.15, TURTLE.z); scene.add(turtle);
  assets?.attachSlot('turtle', turtle, turtleFb, { targetHeight: 1.2, yOffset: -0.05, rotationY: -0.8, tint: 0x2ee59d, emissive: 0x106b48, emissiveIntensity: 0.4 });

  const mapMotes = createDustMotes(65, { cx: 0, cy: 1.6, cz: 0, sx: 22, sy: 2.4, sz: 22 }, 0xc8b4ff, 12.0);
  scene.add(mapMotes);

  // Scatter pixel grass & wildflower tufts along jungle edges for HD-2D tactical richness
  for (const [gx, gz, v] of [
    [-8.5, -2.2, 1], [-2.8, -8.2, 2], [3.5, -7.8, 0], [8.2, -1.5, 1],
    [-8.2, 3.6, 2], [-3.1, 8.6, 0], [2.4, 8.1, 1], [8.6, 3.4, 2],
    [-3.2, -3.5, 0], [3.4, 3.2, 1], [-6.8, -7.2, 2], [6.8, 7.2, 0],
  ]) {
    const gt = createPixelGrassTuft(v, 0.95, 0.58);
    gt.position.set(gx, 0.02, gz);
    scene.add(gt);
  }

  // HD-2D Pixel Art Hero Pawns + Player Fresnel Halo
  const ROLE_ORDER = ['EXP', 'JG', 'MID', 'GOLD', 'ROAM'];
  const units = [];
  for (let team = 0; team < 2; team++) for (let r = 0; r < 5; r++) {
    const role = ROLE_ORDER[r];
    const colHex = team ? 0xff4d4d : 0x3fa9ff;
    const g = createPixelHeroPawn(colHex, role, false);
    g.position.set(team ? S : -S, 0, team ? -S : S);
    g.userData = { ...g.userData, team, role, target: g.position.clone(), ph: Math.random() * 6, alive: true };
    scene.add(g); units.push(g);
  }
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 4), glow(0xffd23f, 2.8)); marker.rotation.x = Math.PI; scene.add(marker);
  const playerAuraMat = createFresnelAuraMaterial(0xffd23f, 2.0, 0.72);
  const playerAura = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), playerAuraMat);
  scene.add(playerAura);
  fresnelMats.push(playerAuraMat);

  const flashes = [];
  const spells = [];
  const spellGeo = new THREE.SphereGeometry(0.24, 10, 8);
  function castSpell(fromTeam = 0, targetKind = 'lord', colorHex = 0xf0c438) {
    const caster = units.find(u => u.userData.team === fromTeam && (fromTeam === 0 ? u.userData.role === playerRole : u.userData.role === 'JG')) || units[0];
    const start = caster.position.clone().add(V(0, 0.8, 0));
    let end;
    if (targetKind === 'lord') end = LORD.clone().add(V(0, 1.2, 0));
    else if (targetKind === 'turtle') end = TURTLE.clone().add(V(0, 0.8, 0));
    else {
      const opp = units.find(u => u.userData.team !== fromTeam && u.userData.role === playerRole) || units[5];
      end = opp.position.clone().add(V(0, 0.8, 0));
    }
    const orb = new THREE.Mesh(spellGeo, glow(colorHex, 3.6));
    orb.position.copy(start);
    scene.add(orb);
    spells.push({ m: orb, start, end, t: 0, color: colorHex });
  }
  const camState = { pos: V(0, 25, 20), target: V(0, 0, 1) };
  let playerRole = 'MID';
  const mirror = ([x, z]) => [z, x];
  const LAYOUT = { early: { EXP: [-S, 1], JG: [-7, 6], MID: [-4.5, 4.5], GOLD: [1, S], ROAM: [-1, S - 0.5] } };
  function cluster(cx, cz, spread, team, push) {
    return ROLE_ORDER.map((r, i) => { const a = i / 5 * Math.PI * 2 + team; return [cx + Math.cos(a) * spread + push[0], cz + Math.sin(a) * spread + push[1]]; });
  }
  function setTargets(moment, favor = 0) {
    units.forEach(u => { u.userData.alive = true; u.scale.setScalar(1); });
    if (moment === 'draft') {
      units.forEach((u, i) => { const k = i % 5; const tm = u.userData.team; const bx = tm ? S : -S, bz = tm ? -S : S; u.userData.target.set(bx + (k - 2) * 0.7 * (tm ? -1 : 1), 0, bz + (tm ? 1.5 : -1.5)); });
      camState.pos.set(0, 25, 20); camState.target.set(0, 0, 1);
    } else if (moment === 'early') {
      units.forEach(u => { const p = LAYOUT.early[u.userData.role]; const [x, z] = u.userData.team ? mirror(p) : p; u.userData.target.set(x, 0, z); });
      camState.pos.set(0, 24, 19); camState.target.set(0, 0, 1);
    } else if (moment === 'mid') {
      const ours = cluster(TURTLE.x - 2.2 + favor * 1.2, TURTLE.z + 1.8 - favor * 1.2, 1.1, 0, [0, 0]);
      const opp = cluster(TURTLE.x + 1.8 + favor * 1.2, TURTLE.z - 2.2 + favor * 1.2, 1.1, 1, [0, 0]);
      units.forEach((u, i) => { const p = u.userData.team ? opp[i % 5] : ours[i % 5]; u.userData.target.set(p[0], 0, p[1]); });
      camState.pos.set(TURTLE.x + 1, 15, TURTLE.z + 12); camState.target.set(TURTLE.x, 0, TURTLE.z);
    } else if (moment === 'lord') {
      const ours = cluster(LORD.x - 1.5 + favor * 1.4, LORD.z + 2.6 - favor * 0.8, 1.0, 0, [0, 0]);
      const opp = cluster(LORD.x + 2.6 - favor * 0.4, LORD.z - 1.2, 1.0, 1, [0, 0]);
      units.forEach((u, i) => { const p = u.userData.team ? opp[i % 5] : ours[i % 5]; u.userData.target.set(p[0], 0, p[1]); });
      camState.pos.set(LORD.x + 2, 13, LORD.z + 11); camState.target.set(LORD.x, 0.5, LORD.z);
    } else if (moment === 'win' || moment === 'lose') {
      const winTeam = moment === 'win' ? 0 : 1;
      const tx = winTeam ? -S + 3 : S - 3, tz = winTeam ? S - 3 : -S + 3;
      units.forEach((u, i) => {
        if (u.userData.team === winTeam) { const a = i / 5 * Math.PI * 2; u.userData.target.set(tx + Math.cos(a) * 1.2, 0, tz + Math.sin(a) * 1.2); }
        else { u.userData.alive = i % 5 < 2; u.userData.target.set(u.position.x, 0, u.position.z); }
      });
      camState.pos.set(tx * 0.6, 15, tz * 0.6 + 12); camState.target.set(tx, 0, tz);
    }
  }
  function flash(at, color) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.55, 32), basic(color, { t: true, o: 0.9, add: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(at); ring.position.y = 0.22; scene.add(ring);
    flashes.push({ m: ring, t: 0 });
  }
  setTargets('draft');
  units.forEach(u => u.position.copy(u.userData.target));
  let lastMoment = 'draft';

  return {
    scene, cam: { pos: camState.pos, target: camState.target, amp: 0.8, speed: 0.1, dynamic: true },
    update(dt, t, camera) {
      const tm = t % 1000;
      riverMat.uniforms.uTime.value = tm;
      mapMotes.userData.shaderMat.uniforms.uTime.value = tm;
      for (let i = 0; i < fresnelMats.length; i++) fresnelMats[i].uniforms.uTime.value = tm;
      units.forEach(u => {
        const tg = u.userData.target;
        const wx = Math.sin(t * 0.9 + u.userData.ph) * 0.35, wz = Math.cos(t * 0.7 + u.userData.ph) * 0.35;
        u.position.x += (tg.x + wx - u.position.x) * Math.min(1, dt * 1.8);
        u.position.z += (tg.z + wz - u.position.z) * Math.min(1, dt * 1.8);
        if (u.userData.sprite) {
          u.userData.sprite.position.y = 0.68 + Math.abs(Math.sin(t * 4.5 + u.userData.ph)) * 0.1;
          if (camera) {
            u.userData.sprite.rotation.y = Math.atan2(camera.position.x - u.position.x, camera.position.z - u.position.z);
          }
        }
        const sc = u.userData.alive ? 1 : 0.001;
        u.scale.setScalar(u.scale.x + (sc - u.scale.x) * Math.min(1, dt * 3));
      });
      const me = units.find(u => u.userData.team === 0 && u.userData.role === playerRole);
      if (me) {
        marker.position.set(me.position.x, 1.9 + Math.sin(t * 4) * 0.15, me.position.z);
        playerAura.position.set(me.position.x, 0.65, me.position.z);
      }
      marker.rotation.y += dt * 2;
      lord.rotation.y = Math.sin(t * 0.5) * 0.4; lord.position.y = 1.2 + Math.sin(t * 1.4) * 0.1;
      turtle.rotation.y = Math.sin(t * 0.3) * 0.5;
      crystals.forEach((c, i) => { c.rotation.y += dt * (i ? -0.8 : 0.8); c.position.y = 1.85 + Math.sin(t * 2 + i) * 0.15; });
      pitM.emissiveIntensity = lastMoment === 'lord' ? 2.2 + Math.sin(t * 6) * 0.8 : 1.0;
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]; f.t += dt; f.m.scale.setScalar(1 + f.t * 9);
        f.m.material.opacity = Math.max(0, 0.9 - f.t * 1.2);
        if (f.t > 0.8) { scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); flashes.splice(i, 1); }
      }
      for (let i = spells.length - 1; i >= 0; i--) {
        const sp = spells[i]; sp.t += dt * 2.8;
        const k = Math.min(1, sp.t);
        sp.m.position.lerpVectors(sp.start, sp.end, k);
        sp.m.position.y += Math.sin(k * Math.PI) * 1.3;
        if (k >= 1) {
          flash(sp.end, sp.color);
          scene.remove(sp.m); sp.m.material.dispose();
          spells.splice(i, 1);
        }
      }
    },
    spell: castSpell,
    configure(o = {}) {
      if (o.ourColor) {
        const c = hexToNum(o.ourColor);
        units.forEach(u => { if (u.userData.team === 0 && u.userData.ring) u.userData.ring.material.color.setHex(c); });
      }
      if (o.oppColor) {
        const c = hexToNum(o.oppColor);
        units.forEach(u => { if (u.userData.team === 1 && u.userData.ring) u.userData.ring.material.color.setHex(c); });
      }
      if (o.role) playerRole = o.role;
    },
    moment(name, favor = 0, ok) {
      lastMoment = name;
      setTargets(name, favor);
      if (ok !== undefined) {
        const center = name === 'lord' ? LORD : name === 'mid' ? TURTLE : V(-3, 0, 3);
        flash(center, ok ? 0xffd23f : 0xff3355);
      }
    },
  };
}
