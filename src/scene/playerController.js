import * as THREE from 'three';

// 3D RPG Player Movement Controller:
// - Supports WASD / Arrow keys + Shift sprint + Click-to-Move + mobile virtual D-pad
// - Axis-separated AABB collision resolution against room bounds & furniture obstacles
// - Pooled footstep dust puffs (zero per-frame GC allocation, game-feel small tier)
// - Proximity interactable finder for diegetic [E] prompts
export class PlayerController {
  constructor() {
    this.keys = new Set();
    this.touchDir = { x: 0, z: 0 };
    this.clickTarget = null;
    this.enabled = false;
    this.velocity = new THREE.Vector3();
    this.facingYaw = 0;
    this.speedRatio = 0;
    this.stepAccum = 0;
    this.nearby = null;
    this.onInteract = null;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPt = new THREE.Vector3();

    this._onKeyDown = e => {
      if (!this.enabled) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
        this.keys.add(k);
        this.clickTarget = null;
      } else if (k === 'e' && !e.repeat) {
        if (this.nearby && this.onInteract) {
          e.preventDefault();
          this.onInteract(this.nearby);
        }
      }
    };
    this._onKeyUp = e => {
      this.keys.delete(e.key.toLowerCase());
    };
    this._onBlur = () => {
      this.keys.clear();
      this.touchDir.x = 0;
      this.touchDir.z = 0;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) {
      this.keys.clear();
      this.touchDir.x = 0;
      this.touchDir.z = 0;
      this.clickTarget = null;
      this.velocity.set(0, 0, 0);
      this.speedRatio = 0;
    }
  }

  setTouchDir(x, z) {
    this.touchDir.x = x;
    this.touchDir.z = z;
    if (Math.hypot(x, z) > 0.1) this.clickTarget = null;
  }

  setClickFromScreen(clientX, clientY, camera, bounds) {
    if (!this.enabled || !bounds) return false;
    this._ndc.x = (clientX / window.innerWidth) * 2 - 1;
    this._ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    this._raycaster.setFromCamera(this._ndc, camera);
    if (!this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPt)) return false;
    const x = Math.max(bounds.minX, Math.min(bounds.maxX, this._hitPt.x));
    const z = Math.max(bounds.minZ, Math.min(bounds.maxZ, this._hitPt.z));
    this.clickTarget = new THREE.Vector3(x, 0, z);
    return true;
  }

  _resolveCollision(x, z, radius, bounds, colliders = []) {
    let nx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
    let nz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));
    for (const c of colliders) {
      const minX = c.minX - radius;
      const maxX = c.maxX + radius;
      const minZ = c.minZ - radius;
      const maxZ = c.maxZ + radius;
      if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) {
        const dxL = Math.abs(nx - minX);
        const dxR = Math.abs(maxX - nx);
        const dzT = Math.abs(nz - minZ);
        const dzB = Math.abs(maxZ - nz);
        const m = Math.min(dxL, dxR, dzT, dzB);
        if (m === dxL) nx = minX;
        else if (m === dxR) nx = maxX;
        else if (m === dzT) nz = minZ;
        else nz = maxZ;
      }
    }
    return { x: nx, z: nz };
  }

  update(dt, hub, t, camera = null) {
    if (!hub?.playerAvatar || !hub.walkBounds) {
      this.nearby = null;
      return;
    }
    const av = hub.playerAvatar;
    const root = av.root;
    const bounds = hub.walkBounds;
    const colliders = hub.colliders || [];
    const radius = 0.34;

    let ix = this.touchDir.x;
    let iz = this.touchDir.z;
    if (this.enabled) {
      if (this.keys.has('w') || this.keys.has('arrowup')) iz -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) iz += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
    }

    let sprinting = this.enabled && this.keys.has('shift');

    if (Math.hypot(ix, iz) < 0.05 && this.clickTarget && this.enabled) {
      const dx = this.clickTarget.x - root.position.x;
      const dz = this.clickTarget.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.22) {
        this.clickTarget = null;
      } else {
        ix = dx / dist;
        iz = dz / dist;
        sprinting = dist > 2.6;
      }
    }

    const len = Math.hypot(ix, iz);
    if (len > 0.01 && this.enabled) {
      ix /= len;
      iz /= len;
      const maxSpeed = sprinting ? 3.85 : 2.35;
      const rate = 1 - Math.exp(-14 * dt);
      this.velocity.x += (ix * maxSpeed - this.velocity.x) * rate;
      this.velocity.z += (iz * maxSpeed - this.velocity.z) * rate;
    } else {
      const decel = 1 - Math.exp(-16 * dt);
      this.velocity.x *= (1 - decel);
      this.velocity.z *= (1 - decel);
      if (Math.hypot(this.velocity.x, this.velocity.z) < 0.04) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
    }

    const prevX = root.position.x;
    const prevZ = root.position.z;
    const resolved = this._resolveCollision(
      prevX + this.velocity.x * dt,
      prevZ + this.velocity.z * dt,
      radius,
      bounds,
      colliders,
    );
    root.position.x = resolved.x;
    root.position.z = resolved.z;

    // Cancel click target if blocked by obstacle
    if (this.clickTarget && Math.hypot(resolved.x - prevX, resolved.z - prevZ) < 0.002 && len > 0.1) {
      this.clickTarget = null;
    }

    const actualSpeed = dt > 0.0001 ? Math.hypot(resolved.x - prevX, resolved.z - prevZ) / dt : 0;
    this.speedRatio = Math.min(1, actualSpeed / 3.85);

    if (actualSpeed > 0.12) {
      const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * (1 - Math.exp(-14 * dt));
      root.rotation.y = this.facingYaw;

      this.stepAccum += actualSpeed * dt;
      if (this.stepAccum >= 0.85) {
        this.stepAccum = 0;
        hub.spawnDust?.(resolved.x, resolved.z);
      }
    } else {
      this.stepAccum = 0.5;
    }

    // Update destination floor marker
    if (hub.moveRing) {
      hub.moveRing.visible = !!this.clickTarget && this.enabled;
      if (this.clickTarget) {
        hub.moveRing.position.set(this.clickTarget.x, 0.03, this.clickTarget.z);
        const pulse = 0.9 + Math.sin(t * 7) * 0.15;
        hub.moveRing.scale.setScalar(pulse);
      }
    }

    // Animate articulated or HD-2D pixel player avatar (passes camera for 4-direction sprite facing!)
    const animMode = actualSpeed > 2.9 ? 'run' : actualSpeed > 0.15 ? 'walk' : (hub.playerPoseOverride || 'idle');
    av.animate(dt, t, animMode, this.speedRatio, camera);

    // Find nearest interactable within range
    let best = null;
    let bestScore = Infinity;
    for (const it of hub.interactables || []) {
      if (it.hidden) continue;
      const d = Math.hypot(it.pos.x - resolved.x, it.pos.z - resolved.z);
      const maxR = it.radius ?? 2.15;
      if (d <= maxR && d < bestScore) {
        bestScore = d;
        best = it;
      }
    }
    this.nearby = best;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}

// Reusable pooled footstep dust system (zero runtime allocations per frame)
export function createFootstepDust(scene, poolSize = 14) {
  const geo = new THREE.SphereGeometry(0.08, 8, 6);
  const items = [];
  for (let i = 0; i < poolSize; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0xe6decb, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m);
    mesh.visible = false;
    scene.add(mesh);
    items.push({ mesh, mat: m, life: 0, vx: 0, vz: 0 });
  }
  let cursor = 0;

  return {
    spawn(x, z) {
      const p = items[cursor];
      cursor = (cursor + 1) % poolSize;
      p.life = 1;
      p.vx = (Math.random() - 0.5) * 0.35;
      p.vz = (Math.random() - 0.5) * 0.35;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.18, 0.08, z + (Math.random() - 0.5) * 0.18);
      p.mesh.scale.setScalar(0.6);
      p.mesh.visible = true;
    },
    update(dt) {
      for (const p of items) {
        if (p.life <= 0) continue;
        p.life = Math.max(0, p.life - dt * 2.1);
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += 0.35 * dt;
        p.mesh.position.z += p.vz * dt;
        const s = 0.6 + (1 - p.life) * 1.1;
        p.mesh.scale.setScalar(s);
        p.mat.opacity = p.life * 0.36;
        if (p.life === 0) p.mesh.visible = false;
      }
    },
  };
}
