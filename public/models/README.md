# Drop-In Model 3D (.glb) KARIR MOLE

Folder ini terhubung langsung ke pipeline `GLTFLoader` + `DRACOLoader` + `KTX2Loader` + `MeshoptDecoder` di `src/scene/assets.js`.
Selama `manifest.json` kosong (`{}`), game otomatis memakai model prosedural PBR + shader kustom tanpa error 404.

## Cara Memasang Model `.glb` Kustom

1. Optimalkan model `.glb` terlebih dahulu supaya ringan di web (maksimal tekstur 1024px, kompresi Meshopt):

```bash
npx @gltf-transform/cli optimize input.glb public/models/motor.glb \
  --compress meshopt --texture-compress webp --texture-size 1024 \
  --flatten false --join-named false --instance false
npx @gltf-transform/cli validate public/models/motor.glb
```

2. Daftarkan nama file ke `public/models/manifest.json` sesuai slot berikut:

```json
{
  "motor": "motor.glb",
  "trophy": "trophy.glb",
  "gaming_chair": "gaming_chair.glb",
  "lord": "lord.glb"
}
```

Atau dengan penyesuaian skala / rotasi / clip animasi:

```json
{
  "motor": { "file": "motor.glb", "scale": 1.0, "rotationY": 0 },
  "lord": { "file": "lord.glb", "scale": 1.1, "clip": "Idle" }
}
```

Skala bounding-box dan posisi lantai (`y = 0`) akan disesuaikan otomatis, bayangan (`castShadow`/`receiveShadow`) diaktifkan, dan animasi pertama otomatis diputar.
