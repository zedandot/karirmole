import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// Shared glTF/GLB asset pipeline (Three.js r187):
// - Single shared GLTFLoader + DRACO + KTX2 + Meshopt decoders
// - Reads /models/manifest.json once so missing optional .glb files never spam 404s
// - Auto-normalizes scale and grounds models to y=0 using Box3
// - Clones safely via SkeletonUtils.clone and tracks one AnimationMixer per animated root
export class AssetManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.loader = new GLTFLoader()
      .setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG))
      .setKTX2Loader(new KTX2Loader().detectSupport(renderer))
      .setMeshoptDecoder(MeshoptDecoder);

    this.manifestPromise = null;
    this.gltfCache = new Map();
    this.mixers = [];
  }

  async _getManifest() {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('/models/manifest.json', { cache: 'no-cache' })
        .then(r => (r.ok ? r.json() : {}))
        .catch(() => ({}));
    }
    return this.manifestPromise;
  }

  async _loadGltf(url) {
    if (!this.gltfCache.has(url)) {
      this.gltfCache.set(url, this.loader.loadAsync(url));
    }
    return this.gltfCache.get(url);
  }

  async attachSlot(slot, container, fallback, opts = {}) {
    const manifest = await this._getManifest();
    const entry = manifest?.[slot];
    if (!entry) return null;
    const file = typeof entry === 'string' ? entry : entry.file;
    if (!file) return null;

    const url = file.startsWith('/') ? file : `/models/${file}`;
    try {
      const gltf = await this._loadGltf(url);
      const clone = SkeletonUtils.clone(gltf.scene);

      const box = new THREE.Box3().setFromObject(clone);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
      const targetHeight = opts.targetHeight ?? entry.height ?? 1.2;
      const scale = (opts.fitBy === 'max' ? targetHeight / maxDim : targetHeight / Math.max(size.y, 0.0001)) * (entry.scale ?? 1);
      clone.scale.setScalar(scale);

      clone.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(clone);
      const center = scaledBox.getCenter(new THREE.Vector3());
      clone.position.set(-center.x, -scaledBox.min.y + (opts.yOffset ?? 0), -center.z);
      if (opts.rotationY || entry.rotationY) clone.rotation.y = opts.rotationY ?? entry.rotationY;

      clone.traverse(node => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        if (opts.tint != null || opts.emissive != null || opts.metalness != null || opts.roughness != null) {
          const mats = Array.isArray(node.material) ? node.material.map(m => m.clone()) : [node.material.clone()];
          for (const m of mats) {
            if (opts.tint != null && m.color) m.color.setHex(opts.tint);
            if (opts.emissive != null && m.emissive) {
              m.emissive.setHex(opts.emissive);
              m.emissiveIntensity = opts.emissiveIntensity ?? 0.55;
            }
            if (opts.metalness != null && 'metalness' in m) m.metalness = opts.metalness;
            if (opts.roughness != null && 'roughness' in m) m.roughness = opts.roughness;
          }
          node.material = Array.isArray(node.material) ? mats : mats[0];
        }
      });

      if (fallback) fallback.visible = false;
      container.add(clone);

      if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(clone);
        const clipName = opts.clip ?? entry.clip;
        const clip = (clipName && THREE.AnimationClip.findByName(gltf.animations, clipName)) || gltf.animations[0];
        if (clip) mixer.clipAction(clip).play();
        this.mixers.push(mixer);
      }
      return clone;
    } catch (err) {
      console.warn(`[AssetManager] Gagal memuat slot "${slot}" (${url}):`, err);
      return null;
    }
  }

  update(dt) {
    for (let i = 0; i < this.mixers.length; i++) {
      this.mixers[i].update(dt);
    }
  }

  dispose() {
    this.mixers.length = 0;
    this.gltfCache.clear();
  }
}
