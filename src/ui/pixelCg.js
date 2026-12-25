// 16-Bit Pixel Art CG Event Illustration Renderer (160x90 logical pixels scaled 3x crisp)
// Renders bespoke collectible pixel-art scenes for milestone relationship & fan-service moments!

const W = 160;
const H = 90;
const SCALE = 3;
const cgCache = new Map();

function drawCg(g, cgId, ign = 'PRO') {
  const px = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  if (cgId === 'cg_nadia_cafe') {
    // Sunset Mall Cafe window + warm wood table + 2 steaming coffee cups + Nadia smiling!
    px(0, 0, W, 52, '#3d2842');
    px(0, 14, W, 18, '#a64d56');
    px(0, 30, W, 14, '#e68c4c');
    px(0, 42, W, 10, '#f5c76e');
    // Setting sun through cafe window
    px(114, 18, 20, 20, '#fff3bf');
    px(118, 22, 12, 12, '#ffffff');
    // Window frame
    px(0, 0, W, 5, '#2b1b12');
    px(0, 48, W, 4, '#2b1b12');
    px(78, 0, 4, 52, '#2b1b12');
    // Cafe interior wall & wooden table
    px(0, 52, W, 38, '#4a2f1d');
    px(0, 62, W, 28, '#8c5d30');
    px(0, 62, W, 3, '#c48d4e');
    // Nadia silhouette & pixel bust (center-right)
    px(56, 20, 24, 24, '#47281a'); // long brown hair
    px(60, 22, 16, 16, '#f0c49e'); // face
    px(63, 28, 3, 3, '#1a1421');   // left eye
    px(70, 28, 3, 3, '#1a1421');   // right eye
    px(66, 33, 4, 2, '#c95f5f');   // warm smile
    px(54, 38, 28, 24, '#94242c'); // maroon varsity jacket
    px(62, 38, 12, 24, '#f5edd4'); // cream inner tee
    // Two coffee cups + rising pixel steam
    px(44, 55, 10, 9, '#f7f2e4'); px(54, 57, 3, 4, '#f7f2e4');
    px(96, 55, 10, 9, '#f7f2e4'); px(106, 57, 3, 4, '#f7f2e4');
    px(48, 49, 2, 4, '#fff8e2'); px(100, 48, 2, 5, '#fff8e2');
    // Floating pixel hearts
    px(86, 20, 3, 3, '#ff6b81'); px(90, 20, 3, 3, '#ff6b81'); px(87, 23, 5, 2, '#ff6b81'); px(89, 25, 1, 1, '#ff6b81');
  } else if (cgId === 'cg_rhea_stream') {
    // Late-night neon stream room + glowing ring light + Rhea with blue mullet & headset + live chat!
    px(0, 0, W, H, '#121629');
    // Neon strip cyan & magenta on wall
    px(10, 12, 92, 4, '#4dd2ff');
    px(10, 18, 60, 3, '#ff5c93');
    // Ring light glowing halo
    px(116, 16, 26, 26, '#fff8dc');
    px(121, 21, 16, 16, '#121629');
    px(127, 42, 4, 26, '#2a314a');
    // Desk & monitor
    px(0, 64, W, 26, '#1d243b');
    px(14, 44, 34, 22, '#090c16');
    px(16, 46, 30, 18, '#284a8c');
    px(18, 48, 12, 3, '#e53945'); // LIVE tag on screen
    // Rhea pixel bust (center)
    px(64, 20, 26, 28, '#224a84'); // dark blue mullet hair
    px(68, 24, 18, 16, '#e0b084'); // face
    px(70, 29, 5, 3, '#4dd2ff');   // anti-blue gaming glasses
    px(79, 29, 5, 3, '#4dd2ff');
    px(74, 35, 6, 2, '#9e4747');   // grin
    px(60, 42, 34, 22, '#222838'); // dark esports hoodie
    px(67, 42, 20, 4, '#f0c438');  // neck headset accent
  } else if (cgId === 'cg_ibu_xohall') {
    // XO Hall stands with golden stage beams + Ibu smiling holding banner for player!
    px(0, 0, W, H, '#11162a');
    // Warm golden stage spotlight beams
    px(12, 0, 22, 90, '#2a2a42');
    px(122, 0, 24, 90, '#2a2a42');
    // Crowd lights in background
    for (let i = 0; i < 14; i++) px(6 + i * 11, 14 + (i % 3) * 5, 3, 3, i % 2 ? '#f0c438' : '#4dd2ff');
    // Ibu pixel bust in center
    px(64, 18, 28, 24, '#3d251a');
    px(68, 22, 20, 16, '#c48658');
    px(71, 28, 4, 3, '#17141f'); px(81, 28, 4, 3, '#17141f');
    px(75, 34, 6, 2, '#8a3434');
    px(58, 38, 40, 26, '#2b6b4c'); // green batik/blouse
    // Banner held up by Ibu!
    px(30, 56, 100, 24, '#f5edd4');
    px(30, 56, 100, 3, '#f0c438');
    px(30, 77, 100, 3, '#f0c438');
    g.fillStyle = '#1c1208';
    g.font = '700 10px "Silkscreen", monospace';
    g.textAlign = 'center';
    g.fillText(`SEMANGAT ${String(ign).toUpperCase().slice(0, 10)}!`, W / 2, 72);
  } else if (cgId === 'cg_podcast') {
    // Warm PodSkena podcast studio with 2 microphones & neon "PODSKENA" sign!
    px(0, 0, W, H, '#1a1524');
    px(40, 8, 80, 18, '#2b1b38');
    px(40, 8, 80, 2, '#f0c438');
    px(40, 24, 80, 2, '#f0c438');
    g.fillStyle = '#f0c438';
    g.font = '700 10px "Silkscreen", monospace';
    g.textAlign = 'center';
    g.fillText('PODSKENA LIVE', W / 2, 20);
    // Table & 2 podcast boom mics
    px(12, 62, 136, 28, '#54351d');
    px(12, 62, 136, 3, '#9c6836');
    // Host Dimas left + Player silhouette right
    px(34, 30, 18, 16, '#c48658'); px(30, 46, 26, 16, '#222838');
    px(108, 30, 18, 16, '#d7a272'); px(104, 46, 26, 16, '#1f4b85');
    // 2 Mics on stands
    px(60, 44, 6, 10, '#141722'); px(62, 54, 2, 8, '#8a93a2');
    px(94, 44, 6, 10, '#141722'); px(96, 54, 2, 8, '#8a93a2');
  } else {
    // cg_legenda: Night Warkop glowing sign + Bang Rian "KingRetri" + golden Retri aura!
    px(0, 0, W, H, '#0e1326');
    px(0, 58, W, 32, '#2d241d');
    px(14, 8, 132, 14, '#8f1d24');
    px(14, 8, 132, 2, '#f0c438');
    // Legend Bang Rian with silver hair + golden aura
    px(58, 22, 44, 44, 'rgba(240, 196, 56, 0.16)');
    px(66, 24, 24, 20, '#8a93a2'); // silver-ash hair
    px(70, 28, 16, 14, '#b6794c');
    px(72, 33, 5, 2, '#f0c438'); px(79, 33, 5, 2, '#f0c438');
    px(62, 44, 32, 20, '#1c2233');
    // Two black coffee glasses on wooden bench
    px(42, 54, 10, 10, '#f5edd4'); px(44, 56, 6, 6, '#2b190d');
    px(108, 54, 10, 10, '#f5edd4'); px(110, 56, 6, 6, '#2b190d');
  }
}

export function renderPixelCgDataUrl(cgId, ign = 'PRO') {
  const key = `${cgId}:${ign}`;
  if (cgCache.has(key)) return cgCache.get(key);
  const c = document.createElement('canvas');
  c.width = W * SCALE;
  c.height = H * SCALE;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.save();
  g.scale(SCALE, SCALE);
  drawCg(g, cgId, ign);
  g.restore();
  const url = c.toDataURL('image/png');
  cgCache.set(key, url);
  return url;
}
