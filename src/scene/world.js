import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AssetManager } from './assets.js';
import { buildBackstage, buildKosan, buildMall } from './openWorldSets.js';
import { PlayerController } from './playerController.js';
import { buildGH, buildMap, buildStage, buildWarkop } from './sets.js';
import { Hd2dPostShader } from './shaders.js';
import { buildStudio } from './studio.js';

const BUILDERS = {
  warkop: assets => buildWarkop(assets),
  kosan: assets => buildKosan(assets),
  mall: assets => buildMall(assets),
  backstage: assets => buildBackstage(assets),
  gh: assets => buildGH(assets),
  stage: assets => buildStage(false, assets),
  intl: assets => buildStage(true, assets),
  map: assets => buildMap(assets),
  studio: () => buildStudio(),
};

const ENV_INTENSITY = { warkop: 0.36, kosan: 0.48, mall: 0.56, backstage: 0.44, gh: 0.52, stage: 0.42, intl: 0.46, map: 0.5, studio: 0.42 };

export class World {
  constructor(canvas, settings = {}) {
    this.canvas = canvas;
    this.settings = { bloom: true, pixelMode: 'pixel', quality: 'high', ...settings };

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 160);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 42;
    this.controls.enabled = false;

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.assets = new AssetManager(this.renderer);
    this.playerCtrl = new PlayerController();

    this.sets = new Map();
    this.activeKey = null;
    this.active = null;
    this.freeCam = false;
    this.isPaused = false;
    this.exploreMode = false;
    this.titleMode = true;
    this.timeSlot = 2;
    this.playerAppearance = { avatar: null, teamInfo: null, ign: 'PLAYER' };

    this.camPos = new THREE.Vector3(6.8, 3.4, 8.6);
    this.camTarget = new THREE.Vector3(0.4, 1.3, -0.6);
    this._followFocus = new THREE.Vector3();
    this._leadVec = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._desiredTarget = new THREE.Vector3();
    this.focusOverride = null;
    this._projVec = new THREE.Vector3();
    this._frameCallbacks = new Set();
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };

    this.trauma = 0;
    this.shakeT = 0;
    this.shakeDecay = 1.6;
    this.reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

    this.confettiSys = null;
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.hd2dPass = null;

    this.timer = new THREE.Timer();
    this.timer.connect(document);
    this.elapsed = 0;
    this.contextLost = false;

    this._onResize = () => this.resize();
    this._onPointer = e => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    this._onCanvasClick = e => {
      if (!this.exploreMode || this.freeCam || !this.active?.walkBounds) return;
      if (e.target !== this.canvas) return;
      this.playerCtrl.setClickFromScreen(e.clientX, e.clientY, this.camera, this.active.walkBounds);
    };
    this._onLost = e => { e.preventDefault(); this.contextLost = true; };
    this._onRestored = () => {
      this.contextLost = false;
      this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      for (const [k, s] of this.sets) {
        s.scene.environment = this.envTex;
        s.scene.environmentIntensity = ENV_INTENSITY[k] ?? 0.44;
      }
      this._setupComposer();
      this.resize();
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onPointer, { passive: true });
    canvas.addEventListener('click', this._onCanvasClick);
    canvas.addEventListener('webglcontextlost', this._onLost);
    canvas.addEventListener('webglcontextrestored', this._onRestored);

    this.setScene('warkop');
    this.applyQuality(this.settings);
    this.resize();

    if (import.meta.env.DEV || location.search.includes('test=1')) {
      Object.assign(window, { renderer: this.renderer, scene: this.active.scene, world: this });
    }

    this.renderer.setAnimationLoop(() => this._tick());
  }

  _getSet(key) {
    if (!this.sets.has(key)) {
      const built = (BUILDERS[key] || BUILDERS.warkop)(this.assets);
      built.scene.environment = this.envTex;
      built.scene.environmentIntensity = ENV_INTENSITY[key] ?? 0.44;
      if (built.setPlayerAppearance && this.playerAppearance.avatar) {
        built.setPlayerAppearance(this.playerAppearance.avatar, this.playerAppearance.teamInfo, this.playerAppearance.ign, false);
      }
      this.sets.set(key, built);
    }
    return this.sets.get(key);
  }

  _pixelDims(w, h) {
    if (this.settings.pixelMode === 'hd2d') {
      const cap = this.settings.quality === 'low' ? 1.0 : this.settings.quality === 'med' ? 1.25 : 1.5;
      return { rw: w, rh: h, dpr: Math.min(window.devicePixelRatio || 1, cap), pixelated: false };
    }
    // Authentic full pixel-art grid: clean integer downscale (2x on 720p -> 640x360, 3x on 900p/1080p -> 480x300 / 640x360)
    const scale = w >= 1380 ? 3 : 2;
    return {
      rw: Math.max(160, Math.floor(w / scale)),
      rh: Math.max(120, Math.floor(h / scale)),
      dpr: 1,
      pixelated: true,
    };
  }

  _setupComposer() {
    if (!this.active) return;
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    const isPixel = this.settings.pixelMode !== 'hd2d';
    if (!isPixel && (!this.settings.bloom || this.settings.quality === 'low')) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const { rw, rh, dpr } = this._pixelDims(w, h);
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.active.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(rw, rh),
      this.settings.bloom ? (isPixel ? 0.2 : 0.16) : 0.0,
      isPixel ? 0.32 : 0.42,
      isPixel ? 1.06 : 1.18,
    );
    this.hd2dPass = new ShaderPass(Hd2dPostShader);
    this.hd2dPass.uniforms.uResolution.value.set(rw, rh);
    this._syncHd2dPass();
    this.composer.addPass(this.renderPass);
    if (this.settings.bloom) this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.hd2dPass);
    if (isPixel) {
      for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
        rt.texture.magFilter = THREE.NearestFilter;
        rt.texture.minFilter = THREE.NearestFilter;
        rt.texture.generateMipmaps = false;
      }
    }
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(rw, rh);
  }

  _syncHd2dPass() {
    if (!this.hd2dPass) return;
    const isPixel = this.settings.pixelMode !== 'hd2d';
    this.hd2dPass.uniforms.uPixelMode.value = isPixel ? 1.0 : 0.0;
    const blur = isPixel || this.activeKey === 'studio' ? 0.0
      : this.activeKey === 'warkop' ? 1.0
      : this.activeKey === 'gh' ? 0.72
      : this.activeKey === 'map' ? 0.85 : 0.65;
    this.hd2dPass.uniforms.uBlurStrength.value = blur;
    this.hd2dPass.uniforms.uFocusY.value = this.activeKey === 'warkop' ? 0.45 : 0.48;
    this.hd2dPass.uniforms.uVignette.value = this.activeKey === 'studio' ? 0.18 : 0.30;
  }

  applyQuality(settings) {
    this.settings = { ...this.settings, ...settings };
    this.renderer.shadowMap.enabled = this.settings.quality !== 'low';
    this.canvas.classList.toggle('pixel-canvas', this.settings.pixelMode !== 'hd2d');
    this._setupComposer();
    this.resize();
  }

  _activeCamCfg() {
    if (!this.active) return null;
    if (this.titleMode && this.active.titleCam) return this.active.titleCam;
    return this.active.cam;
  }

  setTitleMode(on) {
    this.titleMode = !!on;
    this._syncPlayerCtrl();
    if (this.active) {
      const cfg = this._activeCamCfg();
      if (cfg) {
        this.camPos.copy(cfg.pos);
        this.camTarget.copy(cfg.target);
      }
    }
  }

  setScene(key, opts = {}) {
    const next = this._getSet(key);
    const changed = this.activeKey !== key;
    this.activeKey = key;
    this.active = next;
    next.configure?.(opts);
    next.setTimeSlot?.(this.timeSlot);
    if (next.setPlayerAppearance && this.playerAppearance.avatar) {
      next.setPlayerAppearance(this.playerAppearance.avatar, this.playerAppearance.teamInfo, this.playerAppearance.ign, false);
    }
    if (changed) {
      this.focusOverride = null;
      this.playerCtrl.clickTarget = null;
      this.playerCtrl.velocity.set(0, 0, 0);
      if (next.playerAvatar && next.spawnPos) {
        next.playerAvatar.root.position.copy(next.spawnPos);
      }
      const camCfg = this._activeCamCfg();
      this.camPos.copy(camCfg.pos);
      this.camTarget.copy(camCfg.target);
      if (next.playerAvatar) this._followFocus.copy(next.playerAvatar.root.position);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      this.controls.target.copy(this.camTarget);
      if (this.renderPass) this.renderPass.scene = next.scene;
      else this._setupComposer();
      this._syncHd2dPass();
      if (import.meta.env.DEV || location.search.includes('test=1')) {
        window.scene = next.scene;
      }
      this._clearConfetti();
    }
    this._syncPlayerCtrl();
  }

  _syncPlayerCtrl() {
    const canWalk = this.exploreMode && !this.freeCam && !!this.active?.walkBounds;
    this.playerCtrl.setEnabled(canWalk);
    if (this.active?.playerAvatar) {
      // Show hero standing on the Warkop sidewalk on the Title Screen (like The Postman on the pier!)
      const showOnTitle = this.titleMode && this.activeKey === 'warkop';
      this.active.playerAvatar.root.visible = this.exploreMode || this.activeKey === 'studio' || showOnTitle;
    }
  }

  setExploreMode(on) {
    this.exploreMode = !!on;
    this._syncPlayerCtrl();
    if (this.exploreMode && this.active?.playerAvatar) {
      this._followFocus.copy(this.active.playerAvatar.root.position);
    }
  }

  setPlayerAppearance(avatar, teamInfo, ign, pop = true) {
    this.playerAppearance = { avatar, teamInfo, ign };
    for (const s of this.sets.values()) {
      s.setPlayerAppearance?.(avatar, teamInfo, ign, pop);
    }
  }

  // Studio turntable helpers
  setStudioAvatar(avatar, teamInfo, ign, pop = true) {
    const st = this.sets.get('studio');
    st?.setAvatar?.(avatar, teamInfo, ign, pop);
  }
  setStudioYaw(yaw) { this.sets.get('studio')?.setTurntableYaw?.(yaw, false); }
  spinStudio(delta) { this.sets.get('studio')?.spinBy?.(delta); }
  setStudioPose(pose) { this.sets.get('studio')?.setPose?.(pose); }

  // RPG controller hooks
  setTimeSlot(slot = 2) {
    this.timeSlot = ((Math.floor(Number(slot) || 0) % 4) + 4) % 4;
    this.active?.setTimeSlot?.(this.timeSlot);
  }
  resetPlayerSpawn() {
    this.focusOverride = null;
    this.playerCtrl.clickTarget = null;
    this.playerCtrl.velocity.set(0, 0, 0);
    if (this.active?.playerAvatar && this.active?.spawnPos) {
      this.active.playerAvatar.root.position.copy(this.active.spawnPos);
      this._followFocus.copy(this.active.spawnPos);
    }
  }
  getActiveRival() { return this.active?.getActiveRival?.() || null; }
  setTouchMove(x, z) { this.playerCtrl.setTouchDir(x, z); }
  setInteractHandler(fn) { this.playerCtrl.onInteract = fn; }
  getNearbyInteractable() { return this.playerCtrl.nearby; }
  getInteractables() { return (this.active?.interactables || []).filter(it => !it.hidden); }
  getNpcs() { return (this.active?.npcs || []).filter(n => !n.hidden); }
  getPlayerPos() {
    const p = this.active?.playerAvatar?.root?.position;
    return p ? { x: p.x, y: p.y, z: p.z } : null;
  }
  triggerInteract() {
    if (this.playerCtrl.nearby && this.playerCtrl.onInteract) {
      this.playerCtrl.onInteract(this.playerCtrl.nearby);
      return true;
    }
    return false;
  }
  facePlayerToward(vec3) {
    const av = this.active?.playerAvatar;
    if (!av || !vec3) return;
    const dx = vec3.x - av.root.position.x;
    const dz = vec3.z - av.root.position.z;
    if (Math.hypot(dx, dz) > 0.05) {
      this.playerCtrl.facingYaw = Math.atan2(dx, dz);
      av.root.rotation.y = this.playerCtrl.facingYaw;
    }
  }

  mapMoment(name, favor = 0, ok) {
    const m = this.sets.get('map');
    if (m && this.activeKey === 'map') m.moment?.(name, favor, ok);
  }

  mapSpell(fromTeam = 0, targetKind = 'lord', colorHex = 0xf0c438) {
    const m = this.sets.get('map');
    if (m && this.activeKey === 'map') m.spell?.(fromTeam, targetKind, colorHex);
  }

  setFocusOverride(vec3) {
    this.focusOverride = vec3 || null;
  }

  getHotspots() {
    return this.active?.hotspots || [];
  }

  onProject(cb) {
    if (cb) this._frameCallbacks.add(cb);
  }

  project(vec3) {
    this._projVec.copy(vec3).project(this.camera);
    if (this._projVec.z > 1) return null;
    return {
      x: (this._projVec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-this._projVec.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  setFreeCam(on) {
    this.freeCam = !!on;
    this.controls.enabled = this.freeCam;
    this._syncPlayerCtrl();
    if (this.freeCam && this.active) {
      const t = this.active.playerAvatar?.root?.visible ? this.active.playerAvatar.root.position : this.active.cam.target;
      this.controls.target.set(t.x, Math.max(1.1, t.y + 1.0), t.z);
      this.controls.update();
    }
  }

  setPaused(on) {
    this.isPaused = !!on;
  }

  shake(amount = 0.4) {
    if (this.reduceMotion) return;
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  confetti() {
    if (!this.active) return;
    this._clearConfetti();
    const N = 220;
    const geo = new THREE.PlaneGeometry(0.16, 0.28);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    const origin = this.active.cam.target.clone();
    origin.y += 5.5;
    const colors = [0xffd23f, 0x3fa9ff, 0xff4d6d, 0x4dff9e, 0xffffff, 0xc77dff];
    const items = [];
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      c.setHex(colors[i % colors.length]);
      mesh.setColorAt(i, c);
      items.push({
        x: origin.x + (Math.random() - 0.5) * 14,
        y: origin.y + Math.random() * 5,
        z: origin.z + (Math.random() - 0.5) * 9,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -1.4 - Math.random() * 2.1,
        vz: (Math.random() - 0.5) * 1.4,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        vrx: (Math.random() - 0.5) * 8,
        vry: (Math.random() - 0.5) * 8,
      });
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.active.scene.add(mesh);
    this.confettiSys = { scene: this.active.scene, mesh, items, age: 0, dummy: new THREE.Object3D() };
  }

  _clearConfetti() {
    if (!this.confettiSys) return;
    this.confettiSys.scene.remove(this.confettiSys.mesh);
    this.confettiSys.mesh.geometry.dispose();
    this.confettiSys.mesh.material.dispose();
    this.confettiSys = null;
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const { rw, rh, dpr } = this._pixelDims(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(rw, rh, false);
    if (this.activeKey === 'studio') this.active?.configure?.({});
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(rw, rh);
      this.hd2dPass?.uniforms.uResolution.value.set(rw, rh);
    }
  }

  _updateCamera(rawDt) {
    if (this.freeCam) {
      this.controls.update();
      return;
    }
    const cfg = this._activeCamCfg();
    const isFollow = this.exploreMode && !!this.active.playerAvatar && !!this.active.followCam;
    const smoothPos = 1 - Math.exp(-(isFollow ? 5.2 : 3.2) * rawDt);
    const smoothLook = 1 - Math.exp(-6.5 * rawDt);

    if (isFollow) {
      // Frame-rate-independent smooth third-person follow with deadzone + eased look-ahead (camera-systems)
      const pPos = this.active.playerAvatar.root.position;
      const dz = 0.35;
      const ox = pPos.x - this._followFocus.x;
      const oz = pPos.z - this._followFocus.z;
      if (Math.abs(ox) > dz) this._followFocus.x += (Math.abs(ox) - dz) * Math.sign(ox);
      if (Math.abs(oz) > dz) this._followFocus.z += (Math.abs(oz) - dz) * Math.sign(oz);

      const leadTargetX = this.playerCtrl.velocity.x * 0.2;
      const leadTargetZ = this.playerCtrl.velocity.z * 0.2;
      const leadK = 1 - Math.exp(-4.0 * rawDt);
      this._leadVec.x += (leadTargetX - this._leadVec.x) * leadK;
      this._leadVec.z += (leadTargetZ - this._leadVec.z) * leadK;

      const fc = this.active.followCam;
      const fx = Math.max(fc.minX, Math.min(fc.maxX, this._followFocus.x + this._leadVec.x));
      const fz = Math.max(fc.minZ, Math.min(fc.maxZ, this._followFocus.z + this._leadVec.z));

      if (this.focusOverride) {
        // Subtle zoom-in framing when focusing on an NPC or station
        this._desiredTarget.lerpVectors(new THREE.Vector3(fx, 1.15, fz), this.focusOverride, 0.65);
        this._desiredPos.set(
          this._desiredTarget.x + fc.offset.x * 0.72,
          fc.offset.y * 0.85,
          this._desiredTarget.z + fc.offset.z * 0.72,
        );
      } else {
        this._desiredTarget.set(fx, 1.15, fz);
        this._desiredPos.set(fx + fc.offset.x, fc.offset.y, fz + fc.offset.z);
      }

      this.camPos.lerp(this._desiredPos, smoothPos);
      this.camTarget.lerp(this._desiredTarget, smoothLook);
      this.camera.position.copy(this.camPos);
    } else {
      const sway = this.reduceMotion ? 0 : Math.sin(this.elapsed * (cfg.speed || 0.08)) * (cfg.amp || 1);
      const lift = this.reduceMotion ? 0 : Math.cos(this.elapsed * (cfg.speed || 0.08) * 0.7) * 0.22;
      const px = this.reduceMotion || this.activeKey === 'studio' ? 0 : this.pointer.sx * 0.45;
      const py = this.reduceMotion || this.activeKey === 'studio' ? 0 : -this.pointer.sy * 0.25;

      this.camPos.lerp(cfg.pos, smoothPos);
      this.camTarget.lerp(this.focusOverride || cfg.target, smoothLook);
      this.camera.position.set(this.camPos.x + sway + px, this.camPos.y + lift + py, this.camPos.z);
    }

    // Apply trauma shake strictly AFTER smooth follow (camera-systems Pattern 5 + game-feel Pattern 1)
    let roll = 0;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.shakeDecay * rawDt);
      this.shakeT += rawDt * 34;
      const sh = this.trauma * this.trauma;
      this.camera.position.x += Math.sin(this.shakeT * 1.7) * 0.28 * sh;
      this.camera.position.y += Math.sin(this.shakeT * 2.3) * 0.22 * sh;
      roll = Math.sin(this.shakeT * 1.3) * 0.03 * sh;
    }

    this.camera.lookAt(this.camTarget);
    if (roll) this.camera.rotation.z += roll;
  }

  _tick() {
    if (this.contextLost || !this.active) return;
    this.timer.update();
    const rawDt = Math.min(Math.max(this.timer.getDelta(), 0), 0.1);
    const dt = this.isPaused ? 0 : rawDt;
    this.elapsed += dt;

    if (!this.isPaused) {
      // Update player movement BEFORE camera follow to eliminate 1-frame lag (camera-systems)
      if (this.active.playerAvatar && this.active.walkBounds) {
        if (this.exploreMode) this.playerCtrl.update(dt, this.active, this.elapsed, this.camera);
        else if (this.active.playerAvatar.root.visible) this.active.playerAvatar.animate(dt, this.elapsed, 'idle', 0, this.camera);
      }
      this.active.update?.(dt, this.elapsed, this.camera);
      this.assets.update(dt);
      const ptrK = 1 - Math.exp(-3.5 * dt);
      this.pointer.sx += (this.pointer.x - this.pointer.sx) * ptrK;
      this.pointer.sy += (this.pointer.y - this.pointer.sy) * ptrK;
    }

    this._updateCamera(rawDt);

    if (this.confettiSys && !this.isPaused) {
      const cf = this.confettiSys;
      cf.age += dt;
      for (let i = 0; i < cf.items.length; i++) {
        const p = cf.items[i];
        p.x += (p.vx + Math.sin(cf.age * 3 + i) * 0.4) * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        cf.dummy.position.set(p.x, p.y, p.z);
        cf.dummy.rotation.set(p.rx, p.ry, 0);
        const s = cf.age > 4.5 ? Math.max(0, 1 - (cf.age - 4.5)) : 1;
        cf.dummy.scale.setScalar(s);
        cf.dummy.updateMatrix();
        cf.mesh.setMatrixAt(i, cf.dummy.matrix);
      }
      cf.mesh.instanceMatrix.needsUpdate = true;
      if (cf.age > 5.6) this._clearConfetti();
    }

    if (this.composer) {
      this.renderPass.scene = this.active.scene;
      this.composer.render();
    } else {
      this.renderer.render(this.active.scene, this.camera);
    }

    for (const cb of this._frameCallbacks) cb();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.timer.dispose();
    this.playerCtrl.dispose();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointer);
    this.canvas.removeEventListener('click', this._onCanvasClick);
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    this._clearConfetti();
    this.assets.dispose();
    this.composer?.dispose();
    this.pmrem.dispose();
    this.envTex.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
