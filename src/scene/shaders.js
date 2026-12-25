import * as THREE from 'three';

// Custom GLSL shaders (WebGL 2 / Three.js r187 ShaderMaterial).
// Rules from shader-programming skill:
// - No uniform default initializers in GLSL ES
// - Always normalize interpolated world normals & view directions in fragment
// - Never reverse smoothstep edges (e0 < e1 strictly)
// - Wrap uTime in JS before it grows large to avoid mobile precision shimmer

// 1. Animated Land of Dawn River (ripples, flowing current, bank foam, specular glints)
export function createRiverMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x0c426e) },
      uShallow: { value: new THREE.Color(0x2899c9) },
      uFoam: { value: new THREE.Color(0xc8f4ff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        float w1 = sin(p.x * 3.2 + p.y * 1.4 - t * 2.1);
        float w2 = sin(p.x * 5.7 - p.y * 4.1 - t * 1.6);
        float w3 = cos(p.x * 8.4 + p.y * 6.3 + t * 2.7);
        return (w1 * 0.5 + w2 * 0.32 + w3 * 0.18);
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 2.6, vUv.y * 18.0);
        float w = wave(flowUv, uTime);
        float w2 = wave(flowUv * 1.7 + vec2(1.4, -uTime * 0.4), uTime * 1.3);

        // Distance from center bank (0 at center, 1 at shore edges)
        float edgeDist = abs(vUv.x - 0.5) * 2.0;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.15, 0.92, edgeDist) * 0.8 + (w * 0.5 + 0.5) * 0.25);

        // Shoreline animated foam band
        float foamMask = smoothstep(0.74, 0.96, edgeDist + w * 0.06);
        col = mix(col, uFoam, foamMask * 0.65);

        // Specular moonlight glints on wave crests
        float glint = smoothstep(0.62, 0.95, w * 0.5 + w2 * 0.5 + 0.15);
        col += vec3(0.45, 0.72, 0.95) * glint * 0.42;

        // Soft fade at very edge
        float alpha = 0.92 * (1.0 - smoothstep(0.92, 1.0, edgeDist) * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// 2. Fresnel Rim Aura (for Lord, Base Crystals, and Player Hero highlight)
export function createFresnelAuraMaterial(colorHex, power = 2.6, opacity = 0.85) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uPower: { value: power },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uOpacity;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 v = normalize(vViewDir);
        float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), uPower);
        float pulse = 0.78 + 0.22 * sin(uTime * 3.4);
        gl_FragColor = vec4(uColor * fresnel * pulse * 1.4, fresnel * uOpacity * pulse);
      }
    `,
  });
}

// 3. Soft Volumetric Stage Light Cone (no hard cone edges)
export function createSoftBeamMaterial(colorHex, opacity = 0.16) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 v = normalize(vViewDir);
        // Soft edge falloff perpendicular to view + vertical distance fade
        float edge = pow(abs(dot(n, v)), 1.6);
        float vertical = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
        float a = edge * vertical * uOpacity;
        gl_FragColor = vec4(uColor * (0.9 + vertical * 0.4), a);
      }
    `,
  });
}

// 4. Broadcast LED Jumbotron Shader (LED pixel pitch + studio sheen sweep)
export function createLedScreenMaterial(mapTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: mapTex },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        // Subtle physical LED scanline & dot pitch
        float scanY = 0.94 + 0.06 * sin(vUv.y * 360.0);
        float scanX = 0.97 + 0.03 * sin(vUv.x * 720.0);
        // Gentle diagonal studio broadcast shimmer
        float sweep = exp(-pow((vUv.x - vUv.y * 0.35 - fract(uTime * 0.09) * 1.8 + 0.4) * 6.5, 2.0));
        // Subtle bezel vignette
        vec2 d = abs(vUv - 0.5) * 2.0;
        float vig = 1.0 - smoothstep(0.75, 1.15, max(d.x, d.y)) * 0.22;
        vec3 col = tex.rgb * scanY * scanX * vig + vec3(0.08, 0.1, 0.14) * sweep;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// 5. Soft Circular Atmospheric Dust Motes (GPU animated drift, zero CPU allocations per frame)
export function createDustMotes(count, bounds, colorHex, size = 16.0) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = bounds.cx + (Math.random() - 0.5) * bounds.sx;
    pos[i * 3 + 1] = bounds.cy + (Math.random() - 0.5) * bounds.sy;
    pos[i * 3 + 2] = bounds.cz + (Math.random() - 0.5) * bounds.sz;
    phase[i] = Math.random() * 6.283;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSize: { value: size },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uSize;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 + aPhase) * 0.35;
        p.y += sin(uTime * 0.32 + aPhase * 1.7) * 0.28;
        p.z += cos(uTime * 0.4 + aPhase * 0.9) * 0.3;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uSize * (10.0 / max(1.0, -mv.z)), 1.5, 11.0);
        vAlpha = 0.25 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.8 + aPhase * 2.3));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        // Crisp square pixel mote (matches 100% pixel art style)
        vec2 p = abs(gl_PointCoord - vec2(0.5));
        if (max(p.x, p.y) > 0.44) discard;
        gl_FragColor = vec4(uColor, vAlpha * 0.58);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.shaderMat = mat;
  return pts;
}

// 6. Rising Steam Wisps (for Warkop hot coffee & Indomie bowls)
export function createSteamWisps(origins) {
  const perCup = 6;
  const count = origins.length * perCup;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  let idx = 0;
  for (const [x, y, z] of origins) {
    for (let k = 0; k < perCup; k++) {
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = y;
      pos[idx * 3 + 2] = z;
      seed[idx] = k / perCup + Math.random() * 0.15;
      idx++;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vLife;
      void main() {
        float life = fract(uTime * 0.38 + aSeed);
        vec3 p = position;
        p.y += life * 0.65;
        p.x += sin(life * 5.0 + aSeed * 12.0) * 0.06;
        p.z += cos(life * 4.2 + aSeed * 9.0) * 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((16.0 + life * 24.0) * (6.0 / max(1.0, -mv.z)), 4.0, 44.0);
        vLife = life;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vLife;
      void main() {
        // Chunky pixel puff for hot coffee & Indomie steam
        vec2 p = floor(gl_PointCoord * 4.0) / 4.0 - vec2(0.375);
        if (length(p) > 0.42) discard;
        float fade = smoothstep(0.0, 0.22, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
        gl_FragColor = vec4(0.96, 0.93, 0.86, fade * 0.45);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.shaderMat = mat;
  return pts;
}

// 7. Full Pixel / HD-2D Post-Processing Shader
// - In 'pixel' mode (uPixelMode > 0.5): crisp zero-blur pixel art with subtle 4x4 Bayer ordered dithering,
//   twilight warm-amber / cool-indigo split-toning, and gentle atmospheric framing vignette.
// - In 'hd2d' mode (uPixelMode < 0.5): Octopath-style vertical Tilt-Shift DOF + warm/cool split-tone.
export const Hd2dPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(640, 360) },
    uPixelMode: { value: 1.0 },
    uBlurStrength: { value: 0.0 },
    uFocusY: { value: 0.46 },
    uFocusBand: { value: 0.24 },
    uVignette: { value: 0.32 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uPixelMode;
    uniform float uBlurStrength;
    uniform float uFocusY;
    uniform float uFocusBand;
    uniform float uVignette;
    varying vec2 vUv;

    float bayer4(vec2 p) {
      vec2 m = mod(floor(p), 4.0);
      int idx = int(m.y) * 4 + int(m.x);
      if (idx == 0) return 0.0 / 16.0;
      if (idx == 1) return 8.0 / 16.0;
      if (idx == 2) return 2.0 / 16.0;
      if (idx == 3) return 10.0 / 16.0;
      if (idx == 4) return 12.0 / 16.0;
      if (idx == 5) return 4.0 / 16.0;
      if (idx == 6) return 14.0 / 16.0;
      if (idx == 7) return 6.0 / 16.0;
      if (idx == 8) return 3.0 / 16.0;
      if (idx == 9) return 11.0 / 16.0;
      if (idx == 10) return 1.0 / 16.0;
      if (idx == 11) return 9.0 / 16.0;
      if (idx == 12) return 15.0 / 16.0;
      if (idx == 13) return 7.0 / 16.0;
      if (idx == 14) return 13.0 / 16.0;
      return 5.0 / 16.0;
    }

    void main() {
      vec3 col;
      if (uPixelMode > 0.5 || uBlurStrength <= 0.01) {
        col = texture2D(tDiffuse, vUv).rgb;
      } else {
        float distFromBand = max(0.0, abs(vUv.y - uFocusY) - uFocusBand);
        float blurAmt = smoothstep(0.0, 0.32, distFromBand) * uBlurStrength;
        vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * (blurAmt * 3.4);
        if (blurAmt > 0.01) {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.24;
          sum += texture2D(tDiffuse, vUv + vec2( texel.x,  0.0)).rgb * 0.12;
          sum += texture2D(tDiffuse, vUv + vec2(-texel.x,  0.0)).rgb * 0.12;
          sum += texture2D(tDiffuse, vUv + vec2( 0.0,  texel.y)).rgb * 0.12;
          sum += texture2D(tDiffuse, vUv + vec2( 0.0, -texel.y)).rgb * 0.12;
          sum += texture2D(tDiffuse, vUv + vec2( texel.x,  texel.y) * 0.78).rgb * 0.07;
          sum += texture2D(tDiffuse, vUv + vec2(-texel.x,  texel.y) * 0.78).rgb * 0.07;
          sum += texture2D(tDiffuse, vUv + vec2( texel.x, -texel.y) * 0.78).rgb * 0.07;
          sum += texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y) * 0.78).rgb * 0.07;
          col = sum;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }
      }

      // Warm-gold highlights / cool twilight-indigo shadows palette harmony
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coolShadow = vec3(-0.008, -0.002, 0.028) * (1.0 - smoothstep(0.0, 0.52, luma));
      vec3 warmLight = vec3(0.032, 0.018, -0.012) * smoothstep(0.36, 0.94, luma);
      col = clamp(col + coolShadow + warmLight, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

      // Cinematic edge vignette
      vec2 dv = (vUv - 0.5) * vec2(1.16, 1.0);
      float vig = 1.0 - smoothstep(0.50, 1.08, length(dv)) * uVignette;
      col *= vig;

      // Authentic 16-bit ordered Bayer dithering & subtle color quantization in full pixel mode
      if (uPixelMode > 0.5) {
        float levels = 36.0;
        float d = (bayer4(gl_FragCoord.xy) - 0.5) * (0.85 / levels);
        col = floor(clamp(col + d, 0.0, 1.0) * levels + 0.5) / levels;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
