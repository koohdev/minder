// SEA · Three.js procedural water with swell, reflected sky, sun/moon path,
// stylized wave strokes (light commas on crest, dark commas in trough),
// capsule foam masks, bow whiskers, V-wakes, and deterministic buoyancy math.
// Units in metres, y = 0 = calm sea. Fully deterministic in time `t`.
//
// Usage:
//   const sea = new Sea(root, WAVES, { rings: 260, sides: 256, radius: 3000 });
//   // per frame:
//   sea.update(t, cam, { sun, sunCol, ...seaColorsFromStyle(ACTIVE_STYLE) });
//   // buoyancy:
//   const y = sea.height(x, z, t);
//   const pose = sea.floatHull(x, z, ry, length, beam, t);
//   // foam capsules (a == b for a circular object, segment for hull):
//   sea.foam = [{ a: [x0, z0], b: [x1, z1], r: halfBeam }];
//   // wakes:
//   sea.wakes = [{ c: [x, z], dir: [dx, dz], L, B, vel }];
//   // cleanup:
//   sea.dispose();

import * as THREE from "three";

export type Wave = { ang: number; len: number; amp: number; phase?: number };

/** Default long groundswell waves (moves the mesh and floating objects). */
export const WAVES: Wave[] = [
  { ang: 0.35, len: 23, amp: 0.2, phase: 0 },
  { ang: -0.5, len: 13.5, amp: 0.12, phase: 1.7 },
  { ang: 1.2, len: 8.2, amp: 0.07, phase: 4.1 },
  { ang: -1.4, len: 5.1, amp: 0.04, phase: 2.4 },
];

export type SeaColors = {
  near: string;
  far: string;
  crest: string;
  sky: string;
  horizon: string;
  foam: string;
  stroke: number;
  sunGlint: number;
  fog: string;
  fogD: [number, number];
  /** Low sun warmth: water facing the sun warms up and draws a golden stroke path; 0 = off. */
  warm?: number;
};

export type SeaStyleInput = {
  shaders: { seaStroke: number; seaWarm: number };
  lighting?: { fogScale?: number };
};

export type Foam = { a: [number, number]; b: [number, number]; r: number };
export type Wake = { c: [number, number]; dir: [number, number]; L: number; B: number; vel: number };

const DEFAULT_SEA_COLORS: SeaColors = {
  near: "#15637a",
  far: "#2b6f94",
  crest: "#4cc0c8",
  sky: "#6fa8dc",
  horizon: "#d8eaf7",
  foam: "#f3f7fa",
  stroke: 1.0,
  sunGlint: 1.0,
  fog: "#cfe2f2",
  fogD: [180, 1800],
  warm: 0.75,
};

/**
 * Builds `SeaColors` directly from a `StyleProfile` (or any `{ shaders, lighting }` subset),
 * scaling fog distance inversely by `lighting.fogScale` (higher fogScale = denser, closer fog).
 */
export function seaColorsFromStyle(
  style: SeaStyleInput,
  overrides: Partial<SeaColors> = {}
): SeaColors {
  const baseFogD = overrides.fogD ?? DEFAULT_SEA_COLORS.fogD;
  const fogScale = Math.max(style.lighting?.fogScale ?? 1.0, 0.1);
  const nearFog = Math.max(10, baseFogD[0] / fogScale);
  const farFog = Math.max(nearFog + 10, baseFogD[1] / fogScale);
  return {
    ...DEFAULT_SEA_COLORS,
    ...overrides,
    stroke: overrides.stroke ?? style.shaders.seaStroke,
    warm: overrides.warm ?? style.shaders.seaWarm,
    fogD: [nearFog, farFog],
  };
}

const MAXE = 8;
const MAXK = 4;

type PackedWave = { dx: number; dz: number; k: number; omega: number; amp: number; phase: number };

function packWaves(input: Wave[]): PackedWave[] {
  const out: PackedWave[] = [];
  for (let i = 0; i < 4; i++) {
    const w = input[i];
    if (!w) {
      out.push({ dx: 1, dz: 0, k: 1, omega: 0, amp: 0, phase: 0 });
      continue;
    }
    const len = Math.max(w.len, 1e-3);
    const k = (Math.PI * 2) / len;
    const amp = Number.isFinite(w.amp) ? w.amp : 0;
    out.push({
      dx: Math.cos(w.ang),
      dz: Math.sin(w.ang),
      k,
      omega: Math.sqrt(9.8 * k),
      amp,
      phase: w.phase ?? 0,
    });
  }
  return out;
}

const VERT = /* glsl */ `
uniform float uT;
uniform vec4 uWaveDir[4]; // (dx, dz, k, omega)
uniform vec2 uWaveAmp[4]; // (amp, phase)
uniform vec2 uCam, uDrift;
varying vec3 vW;
varying float vDist;

void main() {
  vec3 p = position;
  p.xz += uCam;
  vec2 pw = p.xz - uDrift;
  float dist = length(p.xz - uCam);
  float fade = 1.0 - smoothstep(120.0, 420.0, dist);
  float h = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 w = uWaveDir[i];
    vec2 ap = uWaveAmp[i];
    h += ap.x * sin(w.z * dot(w.xy, pw) - w.w * uT + ap.y);
  }
  p.y = h * fade;
  vW = p;
  vDist = dist;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uT;
uniform vec4 uWaveDir[4]; // (dx, dz, k, omega)
uniform vec2 uWaveAmp[4]; // (amp, phase)
uniform vec3 uSun, uSunCol, uNear, uFar, uCrest, uSky, uHor, uFoam, uFog;
uniform float uStroke, uGlint, uWarm;
uniform vec2 uFD;
uniform vec4 uE[${MAXE}];
uniform float uEk[${MAXE}];
uniform int uNE;
uniform vec2 uDrift;
uniform vec4 uK[${MAXK}];
uniform vec4 uKd[${MAXK}];
uniform int uNK;
varying vec3 vW;
varying float vDist;

float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x),
    mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * ns(p); p = p * 2.07 + 3.1; a *= 0.5; }
  return v;
}
// foam cells: big patches with round holes (bubbles)
float cells(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float m = 9.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hs(i + g), hs(i + g + 7.3));
      m = min(m, length(g + o - f));
    }
  }
  return m;
}
float dSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec2 safeNorm2(vec2 v) { float l = length(v); return l > 1e-5 ? v / l : vec2(1.0, 0.0); }
vec3 safeNorm3(vec3 v, vec3 fb) { float l = length(v); return l > 1e-5 ? v / l : fb; }
float powPos(float x, float e) { return x > 1e-5 ? pow(x, e) : 0.0; }

void main() {
  float fogFar = max(uFD.y, uFD.x + 1e-3);
  float fo = smoothstep(uFD.x, fogFar, vDist);
  if (fo >= 0.999) {
    gl_FragColor = vec4(uFog, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec2 p = vW.xz;
  vec2 pw = p - uDrift;
  float fade = 1.0 - smoothstep(120.0, 420.0, vDist);

  // normal: long waves (analytic) + fine ripple fading with distance before it aliases
  vec2 g = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 w = uWaveDir[i];
    vec2 ap = uWaveAmp[i];
    g += ap.x * w.z * w.xy * cos(w.z * dot(w.xy, pw) - w.w * uT + ap.y);
  }
  g *= fade;
  float rz = 1.0 - smoothstep(25.0, 140.0, vDist);
  if (rz > 0.01) {
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float a = fi * 2.399 + 0.6;
      vec2 d = vec2(cos(a), sin(a));
      float L = 0.55 + fi * 0.42;
      float k = 6.2831853 / L;
      g += 0.009 * k * d * cos(k * dot(d, pw) - sqrt(9.8 * k) * uT + fi * 1.3) * (0.35 + 0.65 * rz) * L * 0.6;
    }
  }

  vec3 N = safeNorm3(vec3(-g.x, 1.0, -g.y), vec3(0.0, 1.0, 0.0));
  vec3 V = safeNorm3(cameraPosition - vW, vec3(0.0, 1.0, 0.0));
  float cr = clamp(0.5 + 0.5 * (vW.y / 0.32), 0.0, 1.0); // 0 trough, 1 crest
  vec3 base = mix(uNear, uFar, smoothstep(8.0, 260.0, vDist));

  // subsurface crest glow towards the sun
  float tr = powPos(max(dot(-V, -uSun) * 0.5 + 0.5, 0.0), 3.0) * cr * fade;
  base = mix(base, uCrest, 0.35 * cr + 0.4 * tr);
  float dif = 0.72 + 0.36 * max(dot(N, uSun), 0.0);
  vec3 c = base * dif;

  // reflected sky (Fresnel)
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 sky = mix(uHor, uSky, powPos(clamp(R.y, 0.0, 1.0), 0.55));
  float F = 0.02 + 0.98 * powPos(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 5.0);
  c = mix(c, sky, clamp(F, 0.0, 0.16));

  // sun or moon path: narrow glint + wide glow
  float sd = max(dot(R, uSun), 0.0);
  c += uSunCol * uGlint * (2.2 * powPos(sd, 900.0) + 0.16 * powPos(sd, 60.0));

  // low sun (uWarm): water facing the sun warms up and draws a golden glitter path
  if (uWarm > 0.0) {
    vec2 vh = safeNorm2(vW.xz - cameraPosition.xz);
    vec2 sh = safeNorm2(uSun.xz);
    float az = max(dot(vh, sh), 0.0);
    float low = 1.0 - smoothstep(0.15, 0.6, uSun.y);
    float wm = uWarm * low * smoothstep(0.2, 0.97, az);
    c = mix(c, c * 0.7 + uSunCol * 0.2 + uHor * 0.05, wm * 0.4);
    float path = powPos(az, 260.0) * low * uWarm;
    float glit = path > 1e-4 ? smoothstep(0.6, 0.95, cr + 0.35 * fbm(pw * vec2(0.9, 2.6) + uT * 0.15)) : 0.0;
    c += uSunCol * uGlint * path * (0.06 + 0.55 * glit + 0.5 * powPos(sd, 40.0));
  }

  // stylized wave strokes: two distance-blended comma layers
  if (uStroke > 0.0 && vDist < 420.0) {
    vec2 d0 = uWaveDir[0].xy;
    vec2 t0 = vec2(-d0.y, d0.x);
    for (int layer = 0; layer < 2; layer++) {
      float sc = layer == 0 ? 1.0 : 0.34;
      float tz = uStroke * (layer == 0
        ? 1.0 - smoothstep(25.0, 110.0, vDist)
        : smoothstep(30.0, 80.0, vDist) * (1.0 - smoothstep(180.0, 420.0, vDist)));
      if (tz <= 0.001) continue;
      vec2 q = vec2(dot(pw, t0) * 0.32, dot(pw, d0) * 1.25) * sc + vec2(fbm(pw * 0.21 * sc) * 2.0, 0.0) + float(layer) * 17.3;
      vec2 ci = floor(q), cf = fract(q) - 0.5;
      float rnd = hs(ci);
      vec2 off = vec2(hs(ci + 3.1) - 0.5, hs(ci + 5.7) - 0.5) * 0.45;
      vec2 e = (cf - off) * vec2(1.0, 4.2);
      e.y += 0.25 * e.x * e.x * 3.0;
      float comma = 1.0 - smoothstep(0.16, 0.24, length(e) + 0.12 * abs(cf.x));
      float lite = comma * step(0.45, rnd) * smoothstep(0.38, 0.62, cr);
      float dark = comma * step(rnd, 0.38) * smoothstep(0.62, 0.36, cr);
      float white = lite * step(0.64, rnd) * (0.6 + 0.4 * sin(uT * 1.3 + rnd * 40.0));
      c = mix(c, uCrest * 1.35 + 0.08, lite * 0.85 * tz);
      c = mix(c, uFoam, clamp(white, 0.0, 1.0) * 0.95 * tz);
      c = mix(c, uNear * 0.5, dark * 0.75 * tz);
    }
  }

  // sun/moon glint sparks along the light lane
  if (uGlint > 0.0 && vDist < 260.0) {
    float lane = powPos(sd, 18.0) * (1.0 - smoothstep(20.0, 260.0, vDist));
    if (lane > 1e-4) {
      vec2 sc3 = floor(pw * 2.2);
      float on = hs(sc3 + floor(uT * 7.0 + hs(sc3) * 7.0) * 1.37);
      vec2 fc = fract(pw * 2.2) - 0.5;
      float pt = 1.0 - smoothstep(0.05, 0.2, length(fc));
      c += uSunCol * uGlint * step(0.93, on) * pt * lane * 2.4;
    }
  }

  // foam capsules (hulls, buoys, piers)
  float foam = 0.0;
  for (int i = 0; i < ${MAXE}; i++) {
    if (i >= uNE) break;
    vec4 e = uE[i];
    float d = dSeg(p, e.xy, e.zw) - uEk[i];
    if (d < 0.85 && d >= -0.4) {
      float ring = 1.0 - smoothstep(0.0, 0.55 + 0.25 * ns(p * 1.7 + uT), d);
      foam = max(foam, ring);
    }
  }

  float foamCr = 0.0;
  if (cr > 0.8 && fade > 0.001) {
    foamCr = smoothstep(0.8, 1.0, cr) * smoothstep(0.5, 0.7, fbm(pw * 0.9 + uT * 0.1)) * fade * 0.9;
  }

  float tex = 0.0;
  if (foam > 0.001 || foamCr > 0.001) {
    float cel = cells(pw * 2.3 + vec2(uT * 0.05, 0.0));
    float cel2 = cells(pw * 6.1 - vec2(0.0, uT * 0.08));
    tex = smoothstep(0.15, 0.55, cel) * (0.55 + 0.45 * smoothstep(0.1, 0.4, cel2));
  }

  // V-wakes per moving hull
  float wk = 0.0, churn = 0.0;
  if (uNK > 0) {
    float farT = smoothstep(35.0, 140.0, vDist);
    for (int i = 0; i < ${MAXK}; i++) {
      if (i >= uNK) break;
      vec4 k = uK[i], kd = uKd[i];
      float hL = max(kd.x, 1e-3), hB = kd.y, s = clamp(kd.z / 3.2, 0.0, 1.6), Lw = max(kd.w, 1.0);
      if (s <= 0.01) continue;
      vec2 d = p - k.xy;
      float u = dot(d, k.zw), av = abs(dot(d, vec2(-k.w, k.z)));
      float du = hL - u;
      if (du < -0.15 * hL - 1.0 || du > Lw * 4.0 + 2.0 * hL) continue;
      float ut = clamp(u / hL, -1.0, 1.0);
      float hw = hB * sqrt(clamp(1.0 - ut * ut, 0.04, 1.0));
      float bw = (0.35 + 0.15 * hB) * (0.6 + s) * (0.4 + 0.6 * smoothstep(-0.2 * hL, 0.9 * hL, u));
      float big = (1.0 - smoothstep(0.0, max(bw, 1e-3), av - hw)) * step(-0.3, av - hw) * smoothstep(-0.4 * hL, 0.6 * hL, u);
      float stem = (1.0 - smoothstep(0.0, 0.5 + 0.13 * hB, length(vec2(max(u - hL, 0.0), av)))) * step(0.85 * hL, u);
      float arm = abs(av - (0.25 * hB + 0.33 * du));
      float w = max(0.2 + 0.045 * du + 0.08 * hB, 1e-3);
      float fA = exp(-du / Lw) * smoothstep(0.15 * hL, 0.6 * hL, du);
      float armF = (1.0 - smoothstep(0.0, w, arm)) * fA * (0.55 + 0.45 * smoothstep(0.3, 0.7, fbm(pw * 0.6 + float(i) * 3.0)));
      float inside = smoothstep(0.0, 0.6 * w, (0.25 * hB + 0.33 * du) - av) * fA;
      float us = du - 2.0 * hL;
      float ww = max(hB * 0.8 + 0.07 * max(us, 0.0), 1e-3);
      float turb = (1.0 - smoothstep(ww * 0.45, ww, av)) * exp(-max(us, 0.0) / (0.9 * Lw)) * smoothstep(-0.5 * hL, 0.0, us);
      vec2 ql = vec2(dot(pw, k.zw) * 0.28, dot(pw, vec2(-k.w, k.z)) * 1.6);
      float tx = mix(
        smoothstep(0.1, 0.5, cells(ql)) * (0.55 + 0.45 * smoothstep(0.08, 0.4, cells(ql * 2.6 + 5.0))),
        0.55 + 0.45 * smoothstep(0.35, 0.65, fbm(pw * 0.35)),
        farT
      );
      wk = max(wk, s * max(max(big * 1.2, stem), max(armF, turb * 0.95)) * tx);
      churn = max(churn, s * max(turb, inside * 0.5));
    }
  }

  c = mix(c, uCrest * 1.15 + 0.04, clamp(churn, 0.0, 1.0) * 0.35 * (1.0 - fo));
  float E = clamp(foam * tex * 1.25 + foamCr * tex + wk * 1.35, 0.0, 1.0);
  c = mix(c, uFoam * (0.75 + 0.35 * max(dot(N, uSun), 0.0)), E);

  // distance fog
  c = mix(c, uFog, fo);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sea {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  foam: Foam[] = [];
  /** Flowing water offset (m, [x, z]) at time t; waves, foam and strokes drift with it. */
  drift: ((t: number) => [number, number]) | null = null;
  /** Hull wakes: c centre, dir bow direction, L length, B beam, vel m/s relative to water. */
  wakes: Wake[] = [];
  /** Multiplier on pitch/roll computed from wave slopes. */
  roll = 1;

  private packedWaves: PackedWave[];

  constructor(
    parent: THREE.Object3D,
    waves: Wave[] = WAVES,
    o: { rings?: number; sides?: number; radius?: number; doubleSide?: boolean } = {}
  ) {
    this.packedWaves = packWaves(waves);

    // Radial mesh centred on camera: dense nearby (~0.25 m rings) out to horizon
    const A = Math.max(4, o.rings ?? 260);
    const S = Math.max(8, o.sides ?? 256);
    const R = Math.max(10, o.radius ?? 3000);
    const pos: number[] = [];
    const idx: number[] = [];
    const rr = (i: number) => (i === 0 ? 0 : 0.25 * Math.pow(R / 0.25, i / A));
    for (let i = 0; i <= A; i++) {
      for (let j = 0; j < S; j++) {
        const a = (j / S) * Math.PI * 2;
        const r = rr(i);
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    }
    for (let i = 0; i < A; i++) {
      for (let j = 0; j < S; j++) {
        const a = i * S + j;
        const b = i * S + ((j + 1) % S);
        const c = (i + 1) * S + j;
        const d = (i + 1) * S + ((j + 1) % S);
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);

    const U: Record<string, THREE.IUniform> = {
      uT: { value: 0 },
      uCam: { value: new THREE.Vector2() },
      uWaveDir: { value: this.packedWaves.map((w) => new THREE.Vector4(w.dx, w.dz, w.k, w.omega)) },
      uWaveAmp: { value: this.packedWaves.map((w) => new THREE.Vector2(w.amp, w.phase)) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(1, 1, 1) },
      uNear: { value: new THREE.Color() },
      uFar: { value: new THREE.Color() },
      uCrest: { value: new THREE.Color() },
      uSky: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uFoam: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uStroke: { value: 1 },
      uGlint: { value: 1 },
      uWarm: { value: 0 },
      uFD: { value: new THREE.Vector2(200, 2000) },
      uE: { value: Array.from({ length: MAXE }, () => new THREE.Vector4()) },
      uEk: { value: new Array(MAXE).fill(0) },
      uNE: { value: 0 },
      uDrift: { value: new THREE.Vector2() },
      uK: { value: Array.from({ length: MAXK }, () => new THREE.Vector4()) },
      uKd: { value: Array.from({ length: MAXK }, () => new THREE.Vector4()) },
      uNK: { value: 0 },
    };

    this.mat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: o.doubleSide === false ? THREE.FrontSide : THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = -1;
    parent.add(this.mesh);
  }

  /** Wave elevation at (x, z) at time t (s), matching the vertex shader exactly. */
  height(x: number, z: number, t: number, driftOverride?: [number, number]): number {
    const dr = driftOverride ?? (this.drift ? this.drift(t) : null);
    const px = dr ? x - dr[0] : x;
    const pz = dr ? z - dr[1] : z;
    let h = 0;
    for (let i = 0; i < 4; i++) {
      const w = this.packedWaves[i];
      h += w.amp * Math.sin(w.k * (w.dx * px + w.dz * pz) - w.omega * t + w.phase);
    }
    return h;
  }

  /** Pitch and roll of a floating body of length L and beam B centred at (x, z) with heading ry. */
  floatHull(x: number, z: number, ry: number, L: number, B: number, t: number) {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const dr = this.drift ? this.drift(t) : undefined;
    const h = (dx: number, dz: number) => this.height(x + c * dx + s * dz, z - s * dx + c * dz, t, dr);
    const safeL = Math.max(L, 1e-3);
    const safeB = Math.max(B, 1e-3);
    const bow = h(safeL / 2, 0);
    const stern = h(-safeL / 2, 0);
    const stb = h(0, safeB / 2);
    const port = h(0, -safeB / 2);
    return {
      y: (bow + stern + stb + port) / 4,
      rz: this.roll * Math.atan2(bow - stern, safeL),
      rx: -this.roll * Math.atan2(stb - port, safeB),
    };
  }

  update(t: number, cam: THREE.Camera, o: SeaColors & { sun: THREE.Vector3; sunCol: THREE.Color | string }) {
    const U = this.mat.uniforms;
    U.uT.value = t;
    U.uCam.value.set(Math.round(cam.position.x / 4) * 4, Math.round(cam.position.z / 4) * 4);

    const sunVec = U.uSun.value as THREE.Vector3;
    sunVec.copy(o.sun);
    if (sunVec.lengthSq() > 1e-8) sunVec.normalize();
    else sunVec.set(0, 1, 0);

    (U.uSunCol.value as THREE.Color).set(o.sunCol as THREE.Color);
    (U.uNear.value as THREE.Color).set(o.near);
    (U.uFar.value as THREE.Color).set(o.far);
    (U.uCrest.value as THREE.Color).set(o.crest);
    (U.uSky.value as THREE.Color).set(o.sky);
    (U.uHor.value as THREE.Color).set(o.horizon);
    (U.uFoam.value as THREE.Color).set(o.foam);
    (U.uFog.value as THREE.Color).set(o.fog);

    U.uStroke.value = Math.max(o.stroke, 0);
    U.uGlint.value = Math.max(o.sunGlint, 0);
    U.uWarm.value = Math.max(o.warm ?? 0, 0);
    const nearFog = o.fogD[0];
    const farFog = Math.max(o.fogD[1], nearFog + 1e-3);
    U.uFD.value.set(nearFog, farFog);

    const dr = this.drift ? this.drift(t) : null;
    U.uDrift.value.set(dr ? dr[0] : 0, dr ? dr[1] : 0);

    const kCount = Math.min(this.wakes.length, MAXK);
    U.uNK.value = kCount;
    const uK = U.uK.value as THREE.Vector4[];
    const uKd = U.uKd.value as THREE.Vector4[];
    for (let i = 0; i < kCount; i++) {
      const k = this.wakes[i];
      const len = Math.hypot(k.dir[0], k.dir[1]);
      const dx = len > 1e-5 ? k.dir[0] / len : 1;
      const dz = len > 1e-5 ? k.dir[1] / len : 0;
      uK[i].set(k.c[0], k.c[1], dx, dz);
      uKd[i].set(Math.max(k.L, 0) / 2, Math.max(k.B, 0) / 2, k.vel, Math.max(6, k.L * 1.6));
    }

    const eCount = Math.min(this.foam.length, MAXE);
    U.uNE.value = eCount;
    const uE = U.uE.value as THREE.Vector4[];
    const uEk = U.uEk.value as number[];
    for (let i = 0; i < eCount; i++) {
      const e = this.foam[i];
      uE[i].set(e.a[0], e.a[1], e.b[0], e.b[1]);
      uEk[i] = Math.max(e.r, 0);
    }
  }

  /** Removes the sea mesh from its parent and frees GPU geometry/material resources. */
  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
