import * as THREE from 'three';
import { HAIR_COLORS, SKIN_TONES, TOP_COLORS, findColorHex, normalizeAvatar } from '../data/wardrobe.js';
import { canvasTex, fitText, glow, hexToNum } from './kit.js';

// Stylized articulated 3D avatar rig for player & hub NPCs.
// Proportions: ~1.68 m tall, grounded at y = 0 with a soft contact shadow disc.
// Joints: root -> pelvis -> (torsoPivot -> headPivot + L/R arms) + L/R legs.

let sharedShadowTex = null;
function contactShadowTex() {
  if (sharedShadowTex) return sharedShadowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  gr.addColorStop(0, 'rgba(0,0,0,0.58)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  sharedShadowTex = new THREE.CanvasTexture(c);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return sharedShadowTex;
}

// Subtle Fresnel rim-lit stylized MeshStandardMaterial (shader-programming + game-visuals)
function rimMat(colorHex, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: typeof colorHex === 'string' ? hexToNum(colorHex) : colorHex,
    roughness: opts.r ?? 0.72,
    metalness: opts.m ?? 0.04,
    map: opts.map || null,
  });
  if (opts.rim !== false) {
    const rimCol = new THREE.Color(opts.rimColor ?? 0xdce8ff);
    const rimStr = opts.rimStrength ?? 0.22;
    m.onBeforeCompile = shader => {
      shader.uniforms.uRimColor = { value: rimCol };
      shader.uniforms.uRimStr = { value: rimStr };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStr;',
        )
        .replace(
          '#include <dithering_fragment>',
          'float rimDot = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);\n' +
          'gl_FragColor.rgb += uRimColor * pow(rimDot, 3.0) * uRimStr;\n' +
          '#include <dithering_fragment>',
        );
    };
  }
  return m;
}

function drawFaceTexture(skinHex, faceStyle) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = skinHex;
    g.fillRect(0, 0, w, h);

    // Subtle warm cheek shading
    g.fillStyle = 'rgba(204, 92, 82, 0.16)';
    g.beginPath(); g.ellipse(82, 146, 18, 10, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(174, 146, 18, 10, 0, 0, Math.PI * 2); g.fill();

    // Eyes (front face sits around center x=128)
    const eyeY = 122;
    const drawEye = cx => {
      if (faceStyle === 'senyum') {
        g.strokeStyle = '#15151a';
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(cx, eyeY + 6, 13, Math.PI * 1.12, Math.PI * 1.88);
        g.stroke();
        return;
      }
      g.fillStyle = '#f8f6f2';
      g.beginPath();
      g.ellipse(cx, eyeY, 15, faceStyle === 'serius' ? 11 : 14, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#191b24';
      g.beginPath();
      g.arc(cx, eyeY + 1, faceStyle === 'serius' ? 8.5 : 9.5, 0, Math.PI * 2);
      g.fill();
      // Crisp specular highlight dot
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(cx - 3.5, eyeY - 3, 3.2, 0, Math.PI * 2); g.fill();
      // Upper lash line
      g.strokeStyle = '#141418';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(cx, eyeY + 1, 15, Math.PI * 1.1, Math.PI * 1.9);
      g.stroke();
    };
    drawEye(96);
    drawEye(160);

    // Eyebrows
    g.strokeStyle = '#1d1917';
    g.lineWidth = 6.5;
    g.lineCap = 'round';
    if (faceStyle === 'serius' || faceStyle === 'fokus') {
      const tilt = faceStyle === 'serius' ? 7 : 3.5;
      g.beginPath(); g.moveTo(78, 98 - tilt * 0.4); g.lineTo(114, 98 + tilt); g.stroke();
      g.beginPath(); g.moveTo(178, 98 - tilt * 0.4); g.lineTo(142, 98 + tilt); g.stroke();
    } else {
      g.beginPath(); g.moveTo(80, 96); g.quadraticCurveTo(96, 90, 112, 96); g.stroke();
      g.beginPath(); g.moveTo(144, 96); g.quadraticCurveTo(160, 90, 176, 96); g.stroke();
    }

    // Minimal nose shadow
    g.fillStyle = 'rgba(0, 0, 0, 0.16)';
    g.beginPath(); g.ellipse(128, 140, 4, 3, 0, 0, Math.PI * 2); g.fill();

    // Mouth
    g.strokeStyle = '#5c2d24';
    g.lineWidth = 5;
    g.beginPath();
    if (faceStyle === 'senyum') {
      g.arc(128, 156, 15, 0.18 * Math.PI, 0.82 * Math.PI);
    } else if (faceStyle === 'santai') {
      g.moveTo(114, 164); g.quadraticCurveTo(128, 173, 144, 162);
    } else if (faceStyle === 'serius') {
      g.moveTo(116, 167); g.lineTo(140, 166);
    } else {
      g.moveTo(116, 165); g.quadraticCurveTo(128, 170, 141, 164);
    }
    g.stroke();
  });
}

// Draws front & back textures for torso (supporting custom IGN & jersey number on the back!).
function drawTorsoTextures(av, teamInfo, ign) {
  const baseHex = av.top === 'jersey_pro'
    ? (teamInfo?.color || '#1b3f8f')
    : findColorHex(TOP_COLORS, av.topColor, '#232836');
  const accentHex = av.top === 'jersey_pro'
    ? (teamInfo?.accent || '#f0c438')
    : (av.top === 'varsity_gang' ? '#f0c438' : av.top === 'jaket_esport' ? '#f0c438' : '#b8c0d0');
  const teamShort = (teamInfo?.short || (av.top === 'jersey_pro' ? 'PRO ID' : 'MOLE')).toUpperCase();

  const front = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    if (av.top === 'jersey_pro') {
      // Diagonal esports jersey chevrons + team crest
      g.fillStyle = accentHex;
      g.beginPath(); g.moveTo(0, 170); g.lineTo(w, 128); g.lineTo(w, 154); g.lineTo(0, 196); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, 0, w, 28);
      // Collar V
      g.fillStyle = accentHex;
      g.beginPath(); g.moveTo(96, 0); g.lineTo(128, 34); g.lineTo(160, 0); g.closePath(); g.fill();
      // Team tag on chest
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      fitText(g, teamShort, 180, 42);
      g.fillText(teamShort, w / 2, 106);
      g.fillStyle = accentHex;
      g.font = '700 18px "Barlow Condensed", sans-serif';
      g.fillText('MLBB PRO ROSTER', w / 2, 130);
    } else if (av.top === 'hoodie_lokal') {
      // Hoodie drawstrings + front kangaroo pocket + small chest print
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(54, 160, 148, 72);
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 4;
      g.strokeRect(54, 160, 148, 72);
      g.strokeStyle = '#ece8df';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(114, 14); g.lineTo(112, 82); g.moveTo(142, 14); g.lineTo(144, 82); g.stroke();
      g.fillStyle = '#f0c438';
      g.font = '800 22px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.fillText('INDONESIA', w / 2, 128);
    } else if (av.top === 'varsity_gang') {
      // Varsity button placket + gold chest monogram
      g.fillStyle = '#ece8df';
      g.fillRect(122, 0, 12, h);
      g.fillStyle = '#13151c';
      for (let y = 36; y < 230; y += 38) {
        g.beginPath(); g.arc(128, y, 4.5, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#f0c438';
      g.font = '800 44px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.fillText('KM', 76, 98);
      g.fillStyle = '#ece8df';
      g.fillRect(0, 224, w, 14);
    } else if (av.top === 'jaket_esport') {
      // Zippered track jacket with gold chest strip
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.fillRect(124, 0, 8, h);
      g.fillStyle = accentHex;
      g.fillRect(0, 62, w, 18);
      g.fillStyle = '#ffffff';
      g.font = '800 22px "Barlow Condensed", sans-serif';
      g.textAlign = 'left';
      g.fillText('SCRIM', 28, 118);
    } else {
      // Kaos warkop with subtle collar rib & graphic bar
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(46, 90, 164, 12);
      g.fillStyle = '#f0c438';
      g.font = '800 26px "Barlow Condensed", sans-serif';
      g.textAlign = 'center';
      g.fillText('WARKOP', w / 2, 82);
    }
  });

  const back = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    if (av.top === 'jersey_pro' || av.top === 'jaket_esport') {
      g.fillStyle = accentHex;
      g.fillRect(0, 22, w, 10);
      const label = (ign || 'PLAYER').toUpperCase().slice(0, 12);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      fitText(g, label, 200, 42);
      g.fillText(label, w / 2, 88);
      g.fillStyle = accentHex;
      g.font = '800 104px "Barlow Condensed", sans-serif';
      g.fillText(String(av.jerseyNo ?? 7), w / 2, 198);
    } else if (av.top === 'varsity_gang') {
      g.fillStyle = '#f0c438';
      g.textAlign = 'center';
      fitText(g, (ign || 'KAIRO').toUpperCase(), 190, 38);
      g.fillText((ign || 'KAIRO').toUpperCase(), w / 2, 112);
      g.fillStyle = '#ece8df';
      g.font = '800 48px "Barlow Condensed", sans-serif';
      g.fillText(String(av.jerseyNo ?? 7), w / 2, 174);
    }
  });

  return { front, back, baseHex, accentHex };
}

function buildHairMesh(style, colorHex) {
  const g = new THREE.Group();
  const hm = rimMat(colorHex, { r: 0.78, rimStrength: 0.16 });

  if (style === 'cepak') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hm);
    cap.position.y = 0.012; cap.rotation.x = -0.18; cap.castShadow = true;
    g.add(cap);
  } else if (style === 'comma') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.196, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), hm);
    crown.position.set(0, 0.018, -0.008); crown.rotation.x = -0.16; crown.castShadow = true;
    g.add(crown);
    // Iconic comma bangs framing forehead
    const bangL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 5, 10), hm);
    bangL.position.set(-0.078, 0.055, 0.155); bangL.rotation.set(0.28, 0.2, 0.45);
    const bangR = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 5, 10), hm);
    bangR.position.set(0.074, 0.06, 0.152); bangR.rotation.set(0.22, -0.2, -0.52);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.14), hm);
    sideL.position.set(-0.165, -0.01, 0.01);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.14), hm);
    sideR.position.set(0.165, -0.01, 0.01);
    g.add(bangL, bangR, sideL, sideR);
  } else if (style === 'mullet') {
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.195, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hm);
    top.position.set(0, 0.02, -0.01); top.rotation.x = -0.15; top.castShadow = true;
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.09), hm);
    fringe.position.set(0, 0.085, 0.148); fringe.rotation.x = 0.2;
    // Layered mullet tail behind neck (trimmed so jersey IGN on back stays clearly visible)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.09), hm);
    tail.position.set(0, -0.055, -0.155); tail.rotation.x = 0.14; tail.castShadow = true;
    g.add(top, fringe, tail);
  } else if (style === 'undercut') {
    const fade = new THREE.Mesh(new THREE.SphereGeometry(0.184, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), rimMat('#1e1e24', { r: 0.9 }));
    fade.position.y = 0.008;
    // Swept top volume
    const quiff = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.11, 0.31), hm);
    quiff.position.set(0, 0.155, 0.025); quiff.rotation.x = -0.14; quiff.castShadow = true;
    const wave = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.15, 5, 10), hm);
    wave.position.set(0, 0.185, 0.06); wave.rotation.z = Math.PI / 2;
    g.add(fade, quiff, wave);
  } else if (style === 'gondrong') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.196, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), hm);
    cap.position.set(0, 0.015, -0.01); cap.rotation.x = -0.22; cap.castShadow = true;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hm);
    bun.position.set(0, 0.04, -0.22); bun.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 8, 14), rimMat(0xf0c438, { r: 0.5 }));
    band.position.set(0, 0.04, -0.18);
    g.add(cap, bun, band);
  } else {
    // Keriting / textured curly puffs
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.192, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hm);
    base.position.y = 0.01;
    g.add(base);
    const puffs = [
      [0, 0.18, 0.04, 0.095], [-0.11, 0.15, 0.06, 0.085], [0.11, 0.15, 0.06, 0.085],
      [-0.14, 0.09, -0.05, 0.08], [0.14, 0.09, -0.05, 0.08], [0, 0.15, -0.1, 0.095],
      [-0.08, 0.1, -0.15, 0.08], [0.08, 0.1, -0.15, 0.08], [0, 0.12, 0.14, 0.072],
    ];
    for (const [x, y, z, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), hm);
      puff.position.set(x, y, z); puff.castShadow = true;
      g.add(puff);
    }
  }
  return g;
}

function buildGlassesMesh(kind) {
  if (!kind || kind === 'none') return null;
  const g = new THREE.Group();
  const frameCol = kind === 'gaming' ? 0xf0c438 : 0x161820;
  const fm = rimMat(frameCol, { r: 0.25, m: 0.55 });
  const lensM = new THREE.MeshPhysicalMaterial({
    color: kind === 'gaming' ? 0xffe48a : 0xdff2ff,
    transparent: true,
    opacity: kind === 'gaming' ? 0.36 : 0.22,
    roughness: 0.08,
    metalness: 0.05,
  });

  for (const sx of [-0.062, 0.062]) {
    if (kind === 'bulat') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 18), fm);
      ring.position.set(sx, 0.005, 0.182);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.039, 16), lensM);
      lens.position.set(sx, 0.005, 0.181);
      g.add(ring, lens);
    } else {
      // Hollow 4-bar rectangular glasses frame so stylized eyes stay clearly visible through lenses
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.011, 0.014), fm);
      topBar.position.set(sx, 0.033, 0.184);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.011, 0.014), fm);
      botBar.position.set(sx, -0.023, 0.184);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.066, 0.014), fm);
      leftBar.position.set(sx - 0.044, 0.005, 0.184);
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.066, 0.014), fm);
      rightBar.position.set(sx + 0.044, 0.005, 0.184);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.046), lensM);
      lens.position.set(sx, 0.005, 0.185);
      g.add(topBar, botBar, leftBar, rightBar, lens);
    }
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.01), fm);
  bridge.position.set(0, 0.012, 0.182);
  g.add(bridge);
  return g;
}

function buildHeadAccessory(kind) {
  if (kind !== 'beanie' && kind !== 'topi') return null;
  const g = new THREE.Group();
  if (kind === 'beanie') {
    const bm = rimMat(0x222633, { r: 0.92 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), bm);
    dome.position.y = 0.04; dome.rotation.x = -0.18; dome.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.028, 10, 20), rimMat(0xf0c438, { r: 0.88 }));
    cuff.rotation.x = Math.PI / 2 - 0.18; cuff.position.set(0, 0.06, -0.01);
    g.add(dome, cuff);
  } else {
    const cm = rimMat(0x1b202d, { r: 0.78 });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cm);
    crown.position.y = 0.04; crown.castShadow = true;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.18), rimMat(0xf0c438, { r: 0.65 }));
    brim.position.set(0, 0.075, 0.185); brim.rotation.x = 0.08;
    g.add(crown, brim);
  }
  return g;
}

function buildNeckHeadset() {
  const g = new THREE.Group();
  const bandM = rimMat(0x181b24, { r: 0.35, m: 0.5 });
  const accentM = rimMat(0xf0c438, { r: 0.35, m: 0.4 });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 18, Math.PI * 1.2), bandM);
  arc.rotation.x = Math.PI / 2 + 0.25;
  arc.rotation.z = -Math.PI * 0.1;
  arc.position.set(0, 0.42, 0.01);
  g.add(arc);
  for (const sx of [-0.12, 0.12]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.038, 12), bandM);
    cup.position.set(sx, 0.39, 0.1);
    cup.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.042, 12), accentM);
    ring.position.copy(cup.position);
    ring.rotation.z = Math.PI / 2;
    g.add(cup, ring);
  }
  return g;
}

function disposeGroup(group) {
  group.traverse(n => {
    if (n.geometry) n.geometry.dispose();
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map && m.map !== sharedShadowTex) m.map.dispose();
      m.dispose();
    }
  });
  group.clear();
}

export function createAvatar(initialConfig = {}, opts = {}) {
  const root = new THREE.Group();
  root.name = opts.name || 'avatar';

  // Soft floor contact shadow (keeps character anchored firmly to floor)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: contactShadowTex(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  root.add(shadow);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.78;
  root.add(pelvis);

  const torsoPivot = new THREE.Group();
  pelvis.add(torsoPivot);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.56;
  torsoPivot.add(headPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.26, 0.42, 0);
  torsoPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.26, 0.42, 0);
  torsoPivot.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, -0.02, 0);
  pelvis.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, -0.02, 0);
  pelvis.add(rightLegPivot);

  // Dynamic visual containers
  const torsoVis = new THREE.Group(); torsoPivot.add(torsoVis);
  const headVis = new THREE.Group(); headPivot.add(headVis);
  const leftArmVis = new THREE.Group(); leftArmPivot.add(leftArmVis);
  const rightArmVis = new THREE.Group(); rightArmPivot.add(rightArmVis);
  const leftLegVis = new THREE.Group(); leftLegPivot.add(leftLegVis);
  const rightLegVis = new THREE.Group(); rightLegPivot.add(rightLegVis);

  // Smartphone prop shown when sitting or gaming
  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.015), rimMat(0x111216, { r: 0.35, m: 0.5 }));
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.09), glow(0x7fd3ff, 2.1));
  phoneScreen.position.z = -0.009;
  phoneScreen.rotation.y = Math.PI;
  phoneGroup.add(phoneBody, phoneScreen);
  phoneGroup.position.set(0, 0.14, 0.42);
  phoneGroup.rotation.x = -0.75;
  phoneGroup.visible = false;
  torsoPivot.add(phoneGroup);

  let currentCfg = normalizeAvatar(initialConfig);
  let currentTeam = opts.teamInfo || null;
  let currentIgn = opts.ign || 'PLAYER';
  let walkPhase = 0;
  let popT = 0;

  function applyConfig(nextCfg, teamInfo = currentTeam, ign = currentIgn, triggerPop = false) {
    currentCfg = normalizeAvatar(nextCfg || currentCfg);
    currentTeam = teamInfo ?? currentTeam;
    currentIgn = ign || currentIgn;

    for (const grp of [torsoVis, headVis, leftArmVis, rightArmVis, leftLegVis, rightLegVis]) {
      disposeGroup(grp);
    }

    const skinHex = findColorHex(SKIN_TONES, currentCfg.skin, '#b6794c');
    const hairHex = findColorHex(HAIR_COLORS, currentCfg.hairColor, '#18181f');
    const skinM = rimMat(skinHex, { r: 0.56, rimColor: 0xffe4c4, rimStrength: 0.16 });

    // --- Torso ---
    const { front, back, baseHex, accentHex } = drawTorsoTextures(currentCfg, currentTeam, currentIgn);
    const sideTopM = rimMat(baseHex, { r: 0.82 });
    const frontM = rimMat(0xffffff, { r: 0.82, map: front });
    const backM = rimMat(0xffffff, { r: 0.82, map: back });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    const torsoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.49, 0.24),
      [sideTopM, sideTopM, sideTopM, sideTopM, frontM, backM],
    );
    torsoMesh.position.y = 0.24;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoVis.add(torsoMesh);

    // Hoodie hood lump on back of shoulders
    if (currentCfg.top === 'hoodie_lokal') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.14), sideTopM);
      hood.position.set(0, 0.44, -0.14);
      hood.rotation.x = 0.25;
      hood.castShadow = true;
      torsoVis.add(hood);
    }

    // Neck cylinder
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.11, 12), skinM);
    neck.position.y = 0.51;
    torsoVis.add(neck);

    // Neck headset accessory
    if (currentCfg.accessory === 'headset_leher') {
      torsoVis.add(buildNeckHeadset());
    }

    // --- Head + Face + Hair + Glasses + Hat ---
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 16), skinM);
    headMesh.castShadow = true;
    headVis.add(headMesh);

    // Curved front face patch centered strictly at +Z (in Three.js SphereGeometry, phi=PI/2 is +Z)
    const faceTex = drawFaceTexture(skinHex, currentCfg.face);
    const facePatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.184, 18, 14, Math.PI * 0.5 - 0.88, 1.76, Math.PI * 0.24, Math.PI * 0.54),
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.62, metalness: 0.0 }),
    );
    headVis.add(facePatch);

    // Ears
    for (const sx of [-0.175, 0.175]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinM);
      ear.position.set(sx, -0.01, 0);
      headVis.add(ear);
    }

    const hairGroup = buildHairMesh(currentCfg.hair, hairHex);
    headVis.add(hairGroup);

    const glasses = buildGlassesMesh(currentCfg.glasses);
    if (glasses) headVis.add(glasses);

    const headAcc = buildHeadAccessory(currentCfg.accessory);
    if (headAcc) headVis.add(headAcc);

    // --- Arms ---
    const sleeveHex = currentCfg.top === 'varsity_gang' ? '#ece8df'
      : currentCfg.top === 'jersey_pro' ? accentHex : baseHex;
    const isShortSleeve = currentCfg.top === 'kaos_warkop' || currentCfg.top === 'jersey_pro';
    const sleeveM = rimMat(sleeveHex, { r: 0.82 });

    for (const vis of [leftArmVis, rightArmVis]) {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.16, 4, 8), sleeveM);
      upper.position.y = -0.11; upper.castShadow = true;
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.17, 4, 8), isShortSleeve ? skinM : sleeveM);
      lower.position.y = -0.29; lower.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skinM);
      hand.position.y = -0.42;
      vis.add(upper, lower, hand);
    }

    // --- Legs & Footwear ---
    const isShorts = currentCfg.bottom === 'pendek_sandal';
    const pantsHex = currentCfg.bottom === 'cargo_street' ? '#495043'
      : currentCfg.bottom === 'track_pro' ? '#171c29' : '#1f232c';
    const pantsM = rimMat(pantsHex, { r: 0.86 });
    const shoeM = isShorts
      ? rimMat(0x2874a6, { r: 0.65 }) // sandal jepit biru khas warkop
      : rimMat(currentCfg.bottom === 'cargo_street' ? 0xeae5db : 0xf0c438, { r: 0.45 });
    const soleM = rimMat(0xf4f1ea, { r: 0.72 });

    for (const vis of [leftLegVis, rightLegVis]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.34, 0.155), pantsM);
      thigh.position.y = -0.17; thigh.castShadow = true;
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.32, 0.135), isShorts ? skinM : pantsM);
      shin.position.y = -0.49; shin.castShadow = true;
      vis.add(thigh, shin);

      if (isShorts) {
        // Flip-flop sandal
        const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.24), shoeM);
        sandal.position.set(0, -0.735, 0.03); sandal.castShadow = true;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.19), skinM);
        foot.position.set(0, -0.69, 0.02);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.05), rimMat(0xf4f1ea, { r: 0.7 }));
        strap.position.set(0, -0.665, 0.06);
        vis.add(sandal, foot, strap);
      } else {
        // Stylized sneakers
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.095, 0.25), shoeM);
        shoe.position.set(0, -0.685, 0.035); shoe.castShadow = true;
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.26), soleM);
        sole.position.set(0, -0.742, 0.035);
        vis.add(shoe, sole);
      }
    }

    if (triggerPop) popT = 1;
  }

  function animate(dt, t, mode = 'idle', speedRatio = 0) {
    const rate = 1 - Math.exp(-12 * Math.max(dt, 0.001));

    // Wardrobe pop squash-stretch (game-feel Pattern 3, returns to rest 1,1,1 cleanly)
    if (popT > 0) {
      popT = Math.max(0, popT - dt * 4.5);
      const s = Math.sin(popT * Math.PI) * 0.12;
      pelvis.scale.set(1 + s, 1 - s * 0.7, 1 + s);
      if (popT === 0) pelvis.scale.set(1, 1, 1);
    }

    phoneGroup.visible = mode === 'sit';
    if (mode === 'sit') {
      phoneScreen.material.emissiveIntensity = 1.85 + Math.sin(t * 7) * 0.4;
      pelvis.position.y += (0.52 - pelvis.position.y) * rate;
      torsoPivot.rotation.x += (0.14 - torsoPivot.rotation.x) * rate;
      torsoPivot.rotation.y += (0 - torsoPivot.rotation.y) * rate;
      leftLegPivot.rotation.x += (-1.45 - leftLegPivot.rotation.x) * rate;
      rightLegPivot.rotation.x += (-1.45 - rightLegPivot.rotation.x) * rate;
      leftArmPivot.rotation.x += (-1.05 - leftArmPivot.rotation.x) * rate;
      rightArmPivot.rotation.x += (-1.05 - rightArmPivot.rotation.x) * rate;
      leftArmPivot.rotation.z += (-0.25 - leftArmPivot.rotation.z) * rate;
      rightArmPivot.rotation.z += (0.25 - rightArmPivot.rotation.z) * rate;
      headPivot.rotation.x += (0.26 + Math.sin(t * 1.4) * 0.05 - headPivot.rotation.x) * rate;
      headPivot.rotation.y += (Math.sin(t * 0.7) * 0.08 - headPivot.rotation.y) * rate;
      return;
    }

    if (mode === 'celebrate') {
      const jump = Math.abs(Math.sin(t * 5.6)) * 0.24;
      pelvis.position.y += (0.78 + jump - pelvis.position.y) * rate;
      torsoPivot.rotation.x += (-0.08 - torsoPivot.rotation.x) * rate;
      torsoPivot.rotation.y += (Math.sin(t * 2.8) * 0.18 - torsoPivot.rotation.y) * rate;
      leftArmPivot.rotation.x += (-2.65 + Math.sin(t * 8) * 0.25 - leftArmPivot.rotation.x) * rate;
      rightArmPivot.rotation.x += (-2.65 - Math.sin(t * 8) * 0.25 - rightArmPivot.rotation.x) * rate;
      leftArmPivot.rotation.z += (0.22 - leftArmPivot.rotation.z) * rate;
      rightArmPivot.rotation.z += (-0.22 - rightArmPivot.rotation.z) * rate;
      leftLegPivot.rotation.x += (Math.sin(t * 5.6) * 0.2 - leftLegPivot.rotation.x) * rate;
      rightLegPivot.rotation.x += (-Math.sin(t * 5.6) * 0.2 - rightLegPivot.rotation.x) * rate;
      headPivot.rotation.x += (-0.1 - headPivot.rotation.x) * rate;
      headPivot.rotation.y += (0 - headPivot.rotation.y) * rate;
      return;
    }

    if (mode === 'walk' || mode === 'run' || speedRatio > 0.05) {
      const sp = Math.max(0.45, speedRatio || (mode === 'run' ? 1 : 0.65));
      walkPhase += dt * (7.2 + sp * 4.8);
      const stride = Math.sin(walkPhase) * (0.48 + sp * 0.34);
      const bob = Math.abs(Math.cos(walkPhase)) * (0.045 + sp * 0.035);
      pelvis.position.y += (0.78 + bob - pelvis.position.y) * rate;
      torsoPivot.rotation.x += (0.08 + sp * 0.12 - torsoPivot.rotation.x) * rate;
      torsoPivot.rotation.y += (Math.sin(walkPhase) * 0.1 - torsoPivot.rotation.y) * rate;
      leftLegPivot.rotation.x = stride;
      rightLegPivot.rotation.x = -stride;
      leftArmPivot.rotation.x = -stride * 0.85;
      rightArmPivot.rotation.x = stride * 0.85;
      leftArmPivot.rotation.z += (0.08 - leftArmPivot.rotation.z) * rate;
      rightArmPivot.rotation.z += (-0.08 - rightArmPivot.rotation.z) * rate;
      headPivot.rotation.x += (-0.04 - headPivot.rotation.x) * rate;
      headPivot.rotation.y += (0 - headPivot.rotation.y) * rate;
      return;
    }

    // Idle / Talk breathing
    const talk = mode === 'talk';
    const breath = Math.sin(t * 2.4) * 0.014;
    pelvis.position.y += (0.78 + breath - pelvis.position.y) * rate;
    torsoPivot.rotation.x += (0 - torsoPivot.rotation.x) * rate;
    torsoPivot.rotation.y += ((talk ? Math.sin(t * 1.9) * 0.08 : 0) - torsoPivot.rotation.y) * rate;
    leftLegPivot.rotation.x += (0 - leftLegPivot.rotation.x) * rate;
    rightLegPivot.rotation.x += (0 - rightLegPivot.rotation.x) * rate;
    leftArmPivot.rotation.x += ((talk ? -0.32 + Math.sin(t * 4.2) * 0.18 : Math.sin(t * 2.1) * 0.04) - leftArmPivot.rotation.x) * rate;
    rightArmPivot.rotation.x += ((talk ? -0.22 - Math.sin(t * 3.8) * 0.14 : -Math.sin(t * 2.1) * 0.04) - rightArmPivot.rotation.x) * rate;
    leftArmPivot.rotation.z += (0.07 - leftArmPivot.rotation.z) * rate;
    rightArmPivot.rotation.z += (-0.07 - rightArmPivot.rotation.z) * rate;
    headPivot.rotation.x += ((talk ? Math.sin(t * 3.1) * 0.07 : Math.sin(t * 1.2) * 0.03) - headPivot.rotation.x) * rate;
    headPivot.rotation.y += ((talk ? Math.sin(t * 1.5) * 0.1 : Math.sin(t * 0.65) * 0.14) - headPivot.rotation.y) * rate;
  }

  applyConfig(currentCfg, currentTeam, currentIgn, false);

  return {
    root,
    applyConfig,
    animate,
    getConfig: () => ({ ...currentCfg }),
    getWalkPhase: () => walkPhase,
  };
}
