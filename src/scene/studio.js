import * as THREE from 'three';
import { box, cyl, glow, mat } from './kit.js';
import { arenaFloorMat } from './pbr.js';
import { createPixelAvatar } from './pixelSprites.js';
import { createDustMotes } from './shaders.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// HD-2D Pixel Character Creator Studio:
// Crisp 4-direction layered pixel avatar standing on a 3D lit esports studio podium.
// Spinning 360 degrees snaps cleanly through Front, Right, Back (Jersey #), and Left pixel facings
// while smoothly rotating the 3D turntable plinth underneath.
export function buildStudio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d14);
  scene.fog = new THREE.FogExp2(0x0b0d14, 0.045);

  scene.add(new THREE.HemisphereLight(0xb8cced, 0x26201a, 0.56));

  const key = new THREE.DirectionalLight(0xfff1dc, 1.55);
  key.position.set(2.8, 5.2, 4.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 16 });
  key.shadow.bias = -0.0005;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x7cc8ff, 0.85);
  rim.position.set(-3.2, 3.6, -3.4);
  scene.add(rim);

  const goldFill = new THREE.PointLight(0xf0c438, 4.2, 9, 1.8);
  goldFill.position.set(2.2, 1.4, -2.0);
  scene.add(goldFill);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), arenaFloorMat());
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const turntable = new THREE.Group();
  turntable.position.set(-0.95, 0, 0);
  scene.add(turntable);

  const plinth = new THREE.Group();
  const base1 = cyl(1.22, 1.34, 0.12, mat(0x181c26, { r: 0.42, m: 0.35 }), 0, 0.06, 0, 32);
  const base2 = cyl(1.04, 1.08, 0.08, mat(0x12151e, { r: 0.35, m: 0.4 }), 0, 0.16, 0, 32);
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.022, 10, 48), glow(0xf0c438, 1.8));
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.y = 0.2;
  // Subtle directional tick marks on plinth so rotation feels tactile
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tick = box(0.06, 0.025, 0.16, glow(0xf0c438, 1.4), Math.sin(a) * 0.96, 0.21, Math.cos(a) * 0.96, false);
    tick.rotation.y = a;
    plinth.add(tick);
  }
  plinth.add(base1, base2, goldRing);
  turntable.add(plinth);

  for (let i = -3; i <= 3; i++) {
    scene.add(box(0.18, 4.6, 0.14, mat(0x161a24, { r: 0.5, m: 0.3 }), -0.95 + i * 1.15, 2.3, -3.4));
  }
  scene.add(box(7.8, 0.04, 0.05, glow(0xf0c438, 1.8), -0.95, 3.85, -3.3, false));

  const motes = createDustMotes(26, { cx: -0.95, cy: 1.6, cz: -0.6, sx: 4.5, sy: 2.6, sz: 3.5 }, 0xffe4a0, 5.2);
  scene.add(motes);

  const avatar = createPixelAvatar({}, { name: 'studio-pixel-avatar', height: 1.84, billboard: false });
  avatar.root.position.y = 0.2;
  turntable.add(avatar.root);

  let targetYaw = 0;
  let currentYaw = 0;
  let pose = 'idle';

  function yawToDir(y) {
    let a = y % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    const abs = Math.abs(a);
    if (abs < Math.PI * 0.25) return 'down';
    if (abs > Math.PI * 0.75) return 'up';
    return a > 0 ? 'right' : 'left';
  }

  function setTurntableYaw(yaw, immediate = false) {
    targetYaw = yaw;
    if (immediate) currentYaw = yaw;
  }

  function spinBy(deltaRad) {
    targetYaw += deltaRad;
  }

  function setPose(nextPose) {
    pose = nextPose || 'idle';
  }

  function setAvatar(cfg, teamInfo, ign, pop = true) {
    avatar.applyConfig(cfg, teamInfo, ign, pop);
  }

  return {
    scene,
    cam: { pos: V(0.15, 1.56, 4.15), target: V(0.05, 1.12, 0), amp: 0.05, speed: 0.05 },
    setAvatar,
    setTurntableYaw,
    spinBy,
    setPose,
    update(dt, t, camera) {
      motes.userData.shaderMat.uniforms.uTime.value = t % 1000;
      const k = 1 - Math.exp(-10 * Math.max(dt, 0.001));
      currentYaw += (targetYaw - currentYaw) * k;
      plinth.rotation.y = currentYaw;
      // Keep sprite facing camera cleanly while swapping crisp 4-direction pixel art!
      if (camera) {
        avatar.spriteMesh.rotation.y = Math.atan2(
          camera.position.x - turntable.position.x,
          camera.position.z - turntable.position.z,
        );
      }
      avatar.setDirection(yawToDir(currentYaw));
      avatar.animate(dt, t, pose, pose === 'walk' ? 0.65 : pose === 'run' ? 1 : 0, null);
    },
    configure(o = {}) {
      if (o.avatar || o.teamInfo || o.ign) setAvatar(o.avatar, o.teamInfo, o.ign, !!o.pop);
      if (o.pose) setPose(o.pose);
      if (typeof o.yaw === 'number') setTurntableYaw(o.yaw, !!o.immediate);
      const narrow = window.innerWidth <= 900;
      turntable.position.x = narrow ? 0 : -0.95;
      this.cam.pos.set(narrow ? 0 : 0.15, narrow ? 1.62 : 1.56, narrow ? 4.4 : 4.15);
      this.cam.target.set(narrow ? 0 : 0.05, 1.12, 0);
    },
  };
}
