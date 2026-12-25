/**
 * Procedural Cartoon Shorts Sky Dome + Shared GLSL Sampling Function.
 *
 * Exports `CARTOON_SKY_GLSL` so `src/fx/sea.ts` reflects the EXACT same painted sky
 * gradient, drifting puffy cumulus clouds, sunlit rims, sun/moon disc, and stars
 * directly inside the water surface.
 */
import * as THREE from 'three';
import type { SkyPalette } from './moodPalette';

/**
 * Self-contained GLSL helpers + `sampleCartoonSky(...)`.
 * All divisors, `pow()`, `normalize()`, and `smoothstep()` ranges are guarded against NaN.
 */
export const CARTOON_SKY_GLSL = /* glsl */ `
float skyHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), f.x),
    mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float skyFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * skyNoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float skyFbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * skyNoise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float skyPowPos(float x, float e) {
  return x > 1e-5 ? pow(x, e) : 0.0;
}

vec3 sampleCartoonSky(
  vec3 rawDir,
  float uT,
  vec3 uZenith,
  vec3 uMid,
  vec3 uHorizon,
  vec3 uCloudLit,
  vec3 uCloudShade,
  vec3 uCloudRim,
  vec3 uSunDir,
  vec3 uSunCol,
  vec3 uSunGlow,
  float uSunSize,
  float uCloudCov,
  float uIsNight,
  float isReflection
) {
  float dLen = length(rawDir);
  vec3 d = dLen > 1e-5 ? rawDir / dLen : vec3(0.0, 1.0, 0.0);
  float sLen = length(uSunDir);
  vec3 sun = sLen > 1e-5 ? uSunDir / sLen : vec3(0.0, 0.5, -0.86);

  float h = clamp(d.y, 0.0, 1.0);

  // 3-stop painterly vertical gradient (horizon glow -> bright mid -> deep zenith)
  float midT = smoothstep(0.0, 0.28, h);
  float zenT = smoothstep(0.18, 0.86, h);
  vec3 col = mix(uHorizon, uMid, midT);
  col = mix(col, uZenith, zenT);

  // Subtle horizontal pastel glow ribbon hugging the horizon
  float hBand = exp(-h * 8.5);
  col = mix(col, uHorizon * 1.08 + uSunGlow * 0.08, hBand * 0.45);

  // Atmospheric sun/moon glow spread
  float sd = max(dot(d, sun), 0.0);
  float glowWide = skyPowPos(sd, 6.0) * (1.0 - 0.5 * uIsNight);
  float glowTight = skyPowPos(sd, 48.0);
  col += uSunGlow * (glowWide * 0.26 + glowTight * 0.42);

  // Crisp stars in night moods (suppressed near bright clouds & horizon)
  if (uIsNight > 0.05 && h > 0.03) {
    vec2 sg = d.xz / max(h + 0.35, 0.25) * 42.0;
    vec2 si = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    float rnd = skyHash(si);
    float twinkle = 0.65 + 0.35 * sin(uT * 2.2 + rnd * 50.0);
    float dotMask = (1.0 - smoothstep(0.03, 0.14, length(sf))) * step(0.955, rnd);
    float starVis = smoothstep(0.04, 0.25, h) * (1.0 - smoothstep(0.85, 0.99, sd));
    col += vec3(0.92, 0.96, 1.0) * dotMask * twinkle * starVis * uIsNight * (isReflection > 0.5 ? 0.65 : 1.0);
  }

  // Stylized sun / moon disc (slightly softer inside sea reflection for readable ripples)
  float softEdge = isReflection > 0.5 ? 0.014 : 0.0045;
  float ang = acos(clamp(dot(d, sun), -1.0, 1.0));
  float disc = 1.0 - smoothstep(max(uSunSize - softEdge, 0.001), uSunSize + softEdge, ang);
  float halo = 1.0 - smoothstep(uSunSize, uSunSize * 3.4, ang);
  vec3 discCol = uSunCol * 1.18;
  // Tiny subtle crater dapples on the cartoon moon
  if (uIsNight > 0.5 && disc > 0.01) {
    vec2 mLocal = (d.xy - sun.xy) / max(uSunSize, 0.02);
    float crater = skyNoise(mLocal * 2.6 + vec2(3.1, 1.7));
    discCol *= mix(0.86, 1.02, smoothstep(0.32, 0.72, crater));
  }
  col += uSunGlow * halo * (uIsNight > 0.5 ? 0.24 : 0.32);
  col = mix(col, discCol, disc * 0.96);

  // Layered cartoon puffy cumulus clouds projected onto a curved sky plane
  if (h > 0.012 && uCloudCov > 0.02) {
    vec2 drift = vec2(uT * 0.014, uT * 0.003);
    // Curved projection softens far-horizon stretching while giving big hero overhead puffs
    float proj = max(h + 0.17, 0.17);
    vec2 uvA = d.xz / proj * 1.12 + drift;
    vec2 uvB = d.xz / max(h + 0.26, 0.26) * 0.68 + drift * 0.55 + vec2(4.3, -2.1);

    // Big hero puffy silhouettes with crisp illustrated cartoon edges
    float nA = isReflection > 0.5 ? skyFbm3(uvA * 1.15) : skyFbm(uvA * 1.15);
    float nDetail = isReflection > 0.5 ? 0.5 : skyNoise(uvA * 3.1 + vec2(1.4, -2.7));
    float puffField = isReflection > 0.5 ? (nA * 0.96 + 0.04) : (nA * 0.78 + nDetail * 0.26);
    float thresh = mix(0.76, 0.42, clamp(uCloudCov, 0.0, 1.0));
    float edgeSoft = isReflection > 0.5 ? 0.055 : 0.032;
    float covA = smoothstep(thresh, thresh + edgeSoft, puffField);

    // Secondary distant wispy cloud deck for depth (skipped in water reflection for ~2x faster ocean shader)
    float covB = 0.0;
    if (isReflection <= 0.5) {
      float nB = skyFbm3(uvB * 1.35);
      covB = smoothstep(thresh + 0.06, thresh + 0.13, nB) * 0.62;
    }

    // Directional sun-facing cloud highlight vs cool periwinkle/plum belly shadow
    float selfLit;
    if (isReflection > 0.5) {
      selfLit = clamp(0.45 + smoothstep(thresh, thresh + 0.22, puffField) * 0.5, 0.0, 1.0);
    } else {
      vec2 sunStep = sun.xz * 0.1;
      float nSunOffset = skyFbm((uvA + sunStep) * 1.15) * 0.78 + skyNoise((uvA + sunStep) * 3.1 + vec2(1.4, -2.7)) * 0.26;
      selfLit = clamp(0.56 + (puffField - nSunOffset) * 3.8 + smoothstep(thresh + 0.02, thresh + 0.22, puffField) * 0.28, 0.0, 1.0);
    }
    float litBand = smoothstep(0.32, 0.52, selfLit);
    float rimMask = smoothstep(0.0, 0.45, covA) * (1.0 - smoothstep(0.55, 0.95, covA)) * skyPowPos(sd, 2.5);

    vec3 cColA = mix(uCloudShade, uCloudLit, litBand);
    cColA = mix(cColA, uCloudRim * 1.14, clamp(rimMask * 0.85 + skyPowPos(sd, 6.0) * 0.35, 0.0, 0.88));
    // Warm sunlit bleed on clouds sitting close to the sun corona so edges never look darker than sky
    cColA += uSunGlow * skyPowPos(sd, 10.0) * 0.38;

    vec3 cColB = mix(uCloudShade, uCloudLit, 0.76);
    cColB = mix(cColB, uHorizon, 0.24);
    cColB += uSunGlow * skyPowPos(sd, 10.0) * 0.28;

    // Fade smoothly into horizon haze so clouds tuck behind distant islands/sea cleanly
    float horFade = smoothstep(0.02, 0.15, h);
    // Keep the sun/moon corona crisp & clear without dark ring overlap
    float sunClear = 1.0 - max(disc, halo * 0.72);

    col = mix(col, cColB, covB * horFade * sunClear * 0.72);
    col = mix(col, cColA, covA * horFade * sunClear * 0.94);
  }

  return col;
}
`;

export interface CartoonSkyHandle {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  sunDir: THREE.Vector3;
  update: (t: number, camera: THREE.Camera, palette: SkyPalette) => void;
  dispose: () => void;
}

/**
 * Creates a camera-centered procedural cartoon sky dome (`radius = 2600`).
 * Marked `userData.isStudioHelper = true` so Object Studio skips it for bounding boxes,
 * raycast annotations, and material finish overrides.
 */
export function createCartoonSky(parent: THREE.Object3D, radius = 2600): CartoonSkyHandle {
  const geo = new THREE.SphereGeometry(radius, 32, 20);
  const uniforms: Record<string, THREE.IUniform> = {
    uT: { value: 0 },
    uZenith: { value: new THREE.Color('#4c7fb8') },
    uMid: { value: new THREE.Color('#87b2d9') },
    uHorizon: { value: new THREE.Color('#ffd8a4') },
    uCloudLit: { value: new THREE.Color('#fff4dc') },
    uCloudShade: { value: new THREE.Color('#9aa0c4') },
    uCloudRim: { value: new THREE.Color('#ffd08a') },
    uSunDir: { value: new THREE.Vector3(-0.46, 0.24, -0.85).normalize() },
    uSunCol: { value: new THREE.Color('#fff0c4') },
    uSunGlow: { value: new THREE.Color('#ffbe6b') },
    uSunSize: { value: 0.055 },
    uCloudCov: { value: 0.56 },
    uIsNight: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uT, uSunSize, uCloudCov, uIsNight;
      uniform vec3 uZenith, uMid, uHorizon, uCloudLit, uCloudShade, uCloudRim;
      uniform vec3 uSunDir, uSunCol, uSunGlow;
      varying vec3 vDir;
      ${CARTOON_SKY_GLSL}
      void main() {
        vec3 col = sampleCartoonSky(
          vDir, uT,
          uZenith, uMid, uHorizon,
          uCloudLit, uCloudShade, uCloudRim,
          uSunDir, uSunCol, uSunGlow,
          uSunSize, uCloudCov, uIsNight,
          0.0
        );
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CartoonSkyDome';
  mesh.userData.isStudioHelper = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = -15;
  parent.add(mesh);

  const sunDir = new THREE.Vector3(-0.46, 0.24, -0.85).normalize();

  return {
    mesh,
    mat,
    sunDir,
    update(t, camera, palette) {
      mesh.position.copy(camera.position);
      sunDir.set(palette.sunDir[0], palette.sunDir[1], palette.sunDir[2]);
      if (sunDir.lengthSq() > 1e-8) sunDir.normalize();
      else sunDir.set(0, 0.35, -0.93).normalize();

      uniforms.uT.value = t;
      (uniforms.uZenith.value as THREE.Color).set(palette.zenith);
      (uniforms.uMid.value as THREE.Color).set(palette.mid);
      (uniforms.uHorizon.value as THREE.Color).set(palette.horizon);
      (uniforms.uCloudLit.value as THREE.Color).set(palette.cloudLit);
      (uniforms.uCloudShade.value as THREE.Color).set(palette.cloudShade);
      (uniforms.uCloudRim.value as THREE.Color).set(palette.cloudRim);
      (uniforms.uSunDir.value as THREE.Vector3).copy(sunDir);
      (uniforms.uSunCol.value as THREE.Color).set(palette.sunCol);
      (uniforms.uSunGlow.value as THREE.Color).set(palette.sunGlow);
      uniforms.uSunSize.value = palette.sunSize;
      uniforms.uCloudCov.value = palette.cloudCoverage;
      uniforms.uIsNight.value = palette.isNight;
    },
    dispose() {
      mesh.parent?.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
