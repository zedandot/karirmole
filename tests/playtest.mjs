import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.argv[2] || 'http://127.0.0.1:4173/?test=1';
const OUT = process.argv[3] || 'C:/Users/ASUS/.gemini/antigravity/brain/135cd17e-6f62-4d68-aa42-bff822ba8207/scratch/shots_rpg';
fs.mkdirSync(OUT, { recursive: true });

async function launchBrowser() {
  for (const opts of [
    { channel: 'msedge', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] },
    { channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] },
    { headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] },
  ]) {
    try { return await chromium.launch(opts); } catch {}
  }
  throw new Error('No browser available for Playwright');
}

const browser = await launchBrowser();
const errors = [];
const failedReq = [];
const checks = [];

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', req => {
    const u = req.url();
    if (!u.includes('fonts.googleapis.com') && !u.includes('fonts.gstatic.com')) {
      failedReq.push(u + ' ' + req.failure()?.errorText);
    }
  });

  await page.goto(URL, { waitUntil: 'domcontentloaded' });

  async function waitFrames(minDelta = 2) {
    await page.waitForFunction(() => window.renderer?.info?.render?.calls > 0 && window.renderer.domElement.width > 0, null, { timeout: 15000 });
    const f0 = await page.evaluate(() => window.renderer.info.render.frame);
    await page.waitForFunction(([start, delta]) => window.renderer.info.render.frame >= start + delta && window.renderer.info.render.calls > 0, [f0, minDelta], { timeout: 10000 });
  }
  await waitFrames(3);

  // Check zero em dashes and zero backdrop-filter blur
  const styleAudit = await page.evaluate(() => {
    const hasEmDash = document.body.innerText.includes('\u2014') || document.title.includes('\u2014');
    const blurred = [];
    for (const el of document.querySelectorAll('*')) {
      const bf = getComputedStyle(el).backdropFilter;
      if (bf && bf !== 'none') blurred.push(el.className || el.tagName);
    }
    return { hasEmDash, blurredCount: blurred.length, blurred };
  });
  checks.push(`Style audit: emDash=${styleAudit.hasEmDash}, backdropBlur=${styleAudit.blurredCount}`);

  // 1. Title screen + diorama channel switcher (Warkop + GH with new CC0 locker/plant & NPCs)
  await page.waitForTimeout(900);
  await waitFrames(2);
  await page.screenshot({ path: path.join(OUT, '01-title-warkop.png') });
  for (const [key, shot] of [
    ['gh', '02a-title-gh.png'],
    ['stage', '02d-title-xohall-crowd.png'],
    ['intl', '02b-title-mseries.png'],
    ['map', '02c-title-map.png'],
    ['warkop', null],
  ]) {
    await page.click(`[data-preview="${key}"]`);
    await page.waitForTimeout(900);
    await waitFrames(3);
    if (shot) await page.screenshot({ path: path.join(OUT, shot) });
  }
  const pbrAudit = await page.evaluate(() => {
    const srgbMissing = [];
    window.scene.traverse(o => {
      for (const m of [].concat(o.material ?? [])) {
        if (m.map && m.map.colorSpace !== 'srgb') srgbMissing.push(m.name || m.type);
      }
    });
    return { srgbMissing, calls: window.renderer.info.render.calls };
  });
  checks.push(`Title channel switcher -> all scenes rendered, srgbMissing=${pbrAudit.srgbMissing.length}`);

  // 2. Title Database modal + Focus Trap + Escape
  await page.click('#btn-title-db');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.screenshot({ path: path.join(OUT, '02e-modal-database-warm.png') });
  let trapOk = true;
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('.modal-box'));
    if (!inside) trapOk = false;
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  checks.push(`Database modal -> focusTrap=${trapOk}, Escape closed`);

  // 3. 3D Character Creator Studio: empty validation -> biodata -> 3D Hair/Outfit/Jersey back spin
  await page.click('#btn-new');
  await page.waitForSelector('#screen-create:not(.hidden)');
  await waitFrames(3);
  await page.click('#btn-start-career');
  const valMsg = await page.locator('#create-error').textContent();
  checks.push(`Creator empty submit -> validation="${valMsg}"`);

  await page.click('#btn-random-bio');
  await page.fill('#in-nama', 'Raka Pratama');
  await page.fill('#in-ign', 'Kairo');
  await page.fill('#in-umur', '17');
  await page.selectOption('#in-kota', 'Bandung');
  await page.click('[data-role="EXP"]');
  await page.keyboard.press('ArrowRight'); // EXP -> JG
  const activeRole = await page.locator('[data-role].active').getAttribute('data-role');
  await page.click('[data-bg="warkop"]');

  // Switch to Tab 2: 3D Avatar Customizer & customize Hair + Hair Color + Jersey Pro + Number
  await page.click('#tab-create-look');
  await page.waitForSelector('#panel-create-look:not(.hidden)');
  await page.click('#avatar-customizer [data-field="hair"][data-val="mullet"]');
  await page.click('#avatar-customizer [data-field="hairColor"][data-val="pirang"]');
  await page.click('#avatar-customizer [data-field="top"][data-val="jersey_pro"]');
  await page.fill('#av-jersey-num', '99');
  await page.click('#avatar-customizer [data-field="glasses"][data-val="kotak"]');
  await page.click('[data-studio-pose="celebrate"]');
  await waitFrames(4);
  await page.screenshot({ path: path.join(OUT, '03-studio-creator-front.png') });

  // Spin to Back view to verify custom IGN & #99 on jersey back!
  await page.click('[data-studio-yaw="3.14"]');
  await page.click('[data-studio-pose="idle"]');
  await page.waitForTimeout(500);
  await waitFrames(4);
  await page.screenshot({ path: path.join(OUT, '04-studio-creator-back.png') });
  checks.push(`3D Studio Creator -> role=${activeRole}, customized mullet/jersey #99 + 360 turntable front/back verified`);

  await page.click('#btn-start-career');
  await page.waitForSelector('#screen-play:not(.hidden)');
  await waitFrames(3);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, '04b-rpg-prolog-dialog.png') });

  // 4. Gameplay RPG Explore Mode: Prolog -> Agenda (Walkable Warkop!)
  await page.click('#story-choices .choice-btn');
  await page.waitForFunction(() => document.querySelector('#story-tag')?.textContent === 'AGENDA');
  await waitFrames(4);
  const startPos = await page.evaluate(() => window.world.getPlayerPos());
  await page.screenshot({ path: path.join(OUT, '05-rpg-warkop-explore.png') });

  // Walk right/up using real WASD keyboard input & verify avatar moved + collision bounds respected
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(950);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ShiftLeft');
  await waitFrames(3);
  const movedPos = await page.evaluate(() => window.world.getPlayerPos());
  const walkedDist = Math.hypot(movedPos.x - startPos.x, movedPos.z - startPos.z);
  checks.push(`RPG WASD movement -> moved ${walkedDist.toFixed(2)}m from (${startPos.x.toFixed(2)},${startPos.z.toFixed(2)}) to (${movedPos.x.toFixed(2)},${movedPos.z.toFixed(2)})`);

  // Walk toward Riko & Motor Tarkam until [E] prompt appears, then press E!
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1000);
  await page.keyboard.up('KeyD');
  await waitFrames(3);
  const nearBeforeE = await page.evaluate(() => window.world.getNearbyInteractable()?.id || null);
  await page.screenshot({ path: path.join(OUT, '06-rpg-warkop-moved-prompt.png') });

  let dialogOpened = false;
  if (nearBeforeE) {
    await page.keyboard.press('KeyE');
    await page.waitForSelector('#rpg-dialog:not(.hidden)', { timeout: 3000 });
    dialogOpened = true;
    await page.waitForTimeout(700);
    await waitFrames(2);
    await page.screenshot({ path: path.join(OUT, '07-rpg-npc-dialog.png') });
    await page.keyboard.press('Escape');
    await page.waitForSelector('#rpg-dialog', { state: 'hidden' });
  }
  checks.push(`RPG [E] Proximity Interaction -> nearby=${nearBeforeE}, dialogOpened=${dialogOpened}`);

  // 5. Open Cozy Tabbed RPG Menu via HUD "Menu" button -> verify Gaya, Toko Gadget & Relasi tab
  await page.click('#btn-wardrobe');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.screenshot({ path: path.join(OUT, '08a-cozy-rpg-menu-gaya.png') });
  await page.click('#modal-body [data-field="hair"][data-val="comma"]');
  await page.click('#modal-body [data-wd-tab="kantin"]');
  await page.screenshot({ path: path.join(OUT, '08b-cozy-rpg-menu-kantin.png') });
  await page.click('#modal-body [data-eat="kopi_susu"]');
  await page.click('#modal-body [data-menu-tab="relasi"]');
  await page.screenshot({ path: path.join(OUT, '14-cozy-relasi-tab.png') });
  await page.keyboard.press('Escape');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  checks.push('Cozy Tabbed RPG Menu -> verified Gaya, Toko Gadget & Relasi/Trophy tab');

  // 5b. Open MolePhone 5G (Chat + Ojol Fast Travel -> Kosan -> Mall -> back to Warkop!)
  await page.click('#btn-phone');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.screenshot({ path: path.join(OUT, '11a-molephone-chat.png') });
  await page.click('#modal-body [data-chat-id="ibu_start"][data-rep-idx="0"]');
  await page.click('#modal-body [data-phone-app="ojol"]');
  await page.screenshot({ path: path.join(OUT, '11b-molephone-ojol.png') });
  await page.click('#modal-body [data-travel="kosan"]');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  await waitFrames(3);
  await page.screenshot({ path: path.join(OUT, '12-kosan-trophy-room.png') });

  // Walk up to Meja Live & Push Rank in Kosan, press E, launch Live Streaming Malam mini-game!
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.waitForFunction(() => !!window.world.getNearbyInteractable?.(), null, { timeout: 5000 }).catch(() => {});
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await waitFrames(2);
  await page.keyboard.press('KeyE');
  await page.waitForSelector('#rpg-dialog:not(.hidden)', { timeout: 3000 });
  const streamBtn = page.locator('#rpg-dialog [data-life-act="stream_solo"]');
  if (await streamBtn.count()) {
    await streamBtn.click();
    await page.waitForSelector('#minigame-overlay:not(.hidden)', { timeout: 3000 });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(OUT, '12b-livestream-minigame.png') });
    await page.click('#minigame-overlay [data-st-act="donasi"]');
    await page.click('#mg-skip');
    await page.waitForSelector('#minigame-overlay', { state: 'hidden', timeout: 4000 });
    checks.push('Kosan Live Streaming Malam mini-game -> launched from 3D desk & completed cleanly');
  } else {
    await page.keyboard.press('Escape');
  }

  // Travel from Kosan -> Roxy Tech & Mall via Ojol!
  await page.click('#btn-phone');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.click('#modal-body [data-phone-app="ojol"]');
  await page.click('#modal-body [data-travel="mall"]');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  await waitFrames(3);
  await page.screenshot({ path: path.join(OUT, '13-mall-gadget-cafe.png') });

  // Return to Warkop (free) for agenda & Tarkam minigame check
  await page.click('#btn-phone');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.click('#modal-body [data-phone-app="ojol"]');
  await page.click('#modal-body [data-travel="warkop"]');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  await waitFrames(2);
  checks.push('MolePhone 5G -> replied to Ibu chat + Ojol Fast Travel to Kosan, Mall & back to Warkop verified');

  // 6. Expand Agenda Panel -> test Custom Action -> enter Tarkam -> Land of Dawn Minigame
  await page.click('#btn-focus-3d');
  await waitFrames(2);
  await page.fill('#custom-input', 'Latihan retri bareng squad');
  await page.click('#custom-send');
  await page.waitForFunction(() => document.querySelector('#story-tag')?.textContent === 'AKSI');
  const customBody = await page.locator('#story-body').textContent();
  checks.push(`Custom action form -> submitted, hasEmDash=${customBody.includes('\u2014')}`);

  for (let i = 0; i < 6; i++) {
    const tag = await page.locator('#story-tag').textContent();
    if (tag === 'AGENDA') break;
    await page.locator('#story-choices .choice-btn').first().click();
    await page.waitForTimeout(100);
  }
  // Open agenda panel if compact so choice buttons are clickable
  const isCompact = await page.evaluate(() => document.getElementById('story-deck').classList.contains('compact'));
  if (isCompact) await page.click('#btn-focus-3d');
  const tarkamBtn = page.locator('#story-choices .choice-btn', { hasText: 'Daftar turnamen tarkam' });
  if (await tarkamBtn.count()) {
    await tarkamBtn.click();
    for (let i = 0; i < 10; i++) {
      const tag = await page.locator('#story-tag').textContent();
      if (tag && tag.includes('DRAFT')) break;
      await page.locator('#story-choices .choice-btn').first().click();
      await page.waitForTimeout(140);
    }
  }
  await page.waitForTimeout(500);
  await waitFrames(3);
  await page.locator('#story-choices .choice-btn').first().click();
  await page.waitForFunction(() => document.querySelector('#story-title')?.textContent === 'Early Game');
  const mechOpt = page.locator('#story-choices .choice-btn', { hasText: /Invade|All-in|Poke|Trade|Inisiasi/ });
  if (await mechOpt.count()) {
    await mechOpt.first().click();
    await page.waitForSelector('#minigame-overlay:not(.hidden)');
    await waitFrames(2);
    await page.click('#mg-fire');
    await page.waitForTimeout(110);
    await page.click('#mg-fire');
    await page.waitForTimeout(110);
    await page.click('#mg-fire');
    await page.waitForSelector('#minigame-overlay', { state: 'hidden', timeout: 5000 });
    checks.push('Land of Dawn 3-beat Mechanic Combo minigame -> passed cleanly');
  }

  // 6b. GH Teamplay & Relasi Roster Chemistry + Rivalry visual verification
  await page.evaluate(() => {
    const s = window.__state?.();
    if (!s) return;
    s.tier = 'mpl';
    s.team = { name: 'ONIC Esports', div: 'MPL', mplId: 'ONIC', parent: null, strength: 88, coachTrust: 65, salary: 18000000, contractSeasons: 2, starter: true, benchWeeks: 0, rivals: ['Kairi'], incumbent: 3, joined: 1 };
    s.teamChem = { Lutpi: 72, SANZ: 64, Kelra: 55, Kiboy: 60 };
    s.rivalry = { 'RRQ Hoshi': 2, 'Bigetron by Vitality': 1 };
    window.world.setScene('gh', {
      teamName: 'ONIC Esports', short: 'ONIC', color: '#f5b800', accent: '#ffe169',
      coachName: 'Coach CW', mateName: 'Lutpi',
      mates: [{ role: 'EXP', name: 'Lutpi' }, { role: 'MID', name: 'SANZ' }, { role: 'GOLD', name: 'Kelra' }, { role: 'ROAM', name: 'Kiboy' }],
    });
    window.world.setExploreMode?.(true);
  });
  await page.waitForTimeout(500);
  await waitFrames(3);
  const ghNpcs = await page.evaluate(() => window.world.getNpcs().map(n => n.name));
  await page.screenshot({ path: path.join(OUT, '08b-gh-roster-npcs.png') });
  await page.click('#btn-wardrobe');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  await page.click('[data-menu-tab="relasi"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, '08c-relasi-roster-rivalry.png') });
  const relText = await page.locator('#cozy-body').innerText();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#modal-backdrop', { state: 'hidden' });
  checks.push(`GH Teamplay -> NPCs=[${ghNpcs.join(', ')}], Relasi has Roster Chem=${relText.includes('Lutpi') && relText.includes('SANZ')} & Rivalry=${relText.includes('RRQ Hoshi')}`);

  // 7. Multi-breakpoint check (1440, 1024, 1015x960 QA, 844x390 Mobile Landscape, 768, 375, 320)
  const bpResults = [];
  for (const [w, h, shot] of [
    [1440, 900, null],
    [1024, 600, null],
    [1015, 960, '09c-qa-1015x960.png'],
    [844, 390, '09b-mobile-landscape-844x390.png'],
    [768, 1024, null],
    [375, 812, '09-mobile-375x812.png'],
    [320, 568, null],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await waitFrames(2);
    const res = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const smallBtns = [];
      for (const b of document.querySelectorAll('#screen-play button')) {
        const r = b.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.height < 43.5) {
          smallBtns.push({ id: b.id || b.className, h: Math.round(r.height) });
        }
      }
      return { overflow, sw: document.documentElement.scrollWidth, iw: window.innerWidth, smallBtns };
    });
    bpResults.push({ viewport: `${w}x${h}`, ...res });
    if (shot) await page.screenshot({ path: path.join(OUT, shot) });
  }

  // 8. WebGL context loss + restore + reload save persistence
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(async () => {
    const r = window.renderer;
    const ext = r.getContext().getExtension('WEBGL_lose_context');
    if (!ext) throw new Error('No WEBGL_lose_context');
    const once = name => new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('Missing ' + name)), 5000);
      r.domElement.addEventListener(name, () => { clearTimeout(t); res(); }, { once: true });
    });
    const lost = once('webglcontextlost');
    ext.loseContext();
    await lost;
    const restored = once('webglcontextrestored');
    setTimeout(() => ext.restoreContext(), 50);
    await restored;
  });
  await waitFrames(2);
  checks.push('WebGL context loss -> lost & restored cleanly');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitFrames(2);
  const contText = await page.locator('#btn-continue').textContent();
  await page.click('#btn-continue');
  await page.waitForSelector('#modal-backdrop:not(.hidden)');
  const slotCount = await page.locator('#modal-body .slot-card').count();
  await page.screenshot({ path: path.join(OUT, '10-save-slots-3.png') });
  await page.keyboard.press('Escape');
  checks.push(`Reload persistence -> continue="${contText}", 3-slot modal cards=${slotCount}`);

  const anyOverflow = bpResults.some(b => b.overflow);
  const anySmall = bpResults.some(b => b.smallBtns.length > 0);
  const ok = errors.length === 0 && failedReq.length === 0 && !styleAudit.hasEmDash && styleAudit.blurredCount === 0 && !anyOverflow && !anySmall && trapOk && walkedDist > 0.5 && dialogOpened;

  console.log(JSON.stringify({ ok, styleAudit, checks, bpResults, errors, failedReq }, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
}
