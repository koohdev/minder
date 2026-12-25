/**
 * Reusable procedural GLSL shaders for instanced multi-variant flames
 * (blaze, roof/surface fire, torch, beacon) and rising wind-blown ember sparks.
 *
 * Uses top-left viewport coords mapped into an OrthographicCamera via `uSceneHeight`.
 * Requires `noiseGlsl.ts` (inlined into `FIRE_FRAGMENT_SHADER`).
 */

import { SIMPLEX_FBM_GLSL } from "./noiseGlsl";

export const FIRE_VERTEX_SHADER = /* glsl */ `
attribute vec4 aBounds; // (x, y, width, height) in top-left scene coords
attribute vec4 aMeta;   // (leanPx, tiltRad, layer [0=back, 1=front], variant [0=blaze, 1=wide, 2=torch, 3=beacon])
attribute float aSeed;

uniform float uSceneHeight; // e.g. 1080.0 or 1920.0

varying vec2 vLocal;
varying vec4 vMeta;
varying float vSeed;

void main() {
  // Padded quad around flame base so wind lean, curling tips, wisps, and halos never clip
  float padW = aBounds.z * 2.1 + abs(aMeta.x) * 1.1;
  float padH = aBounds.w * 1.95;

  float localX = position.x * padW + aMeta.x * 0.42;
  float localY = -(position.y + 0.34) * padH;

  // Base-centered normalized coords: vLocal.x = 0 center, ±1 half-width; vLocal.y = 0 base, 1 nominal height
  vLocal = vec2(localX / max(aBounds.z * 0.5, 1.0), -localY / max(aBounds.w, 1.0));
  vMeta = aMeta;
  vSeed = aSeed;

  float c = cos(aMeta.y);
  float s = sin(aMeta.y);
  vec2 rotated = vec2(
    localX * c - localY * s,
    localX * s + localY * c
  );

  vec2 scenePos = aBounds.xy + rotated;
  vec3 worldPos = vec3(scenePos.x, uSceneHeight - scenePos.y, aMeta.z * 2.0 + aSeed * 0.01);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

export const FIRE_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uStyle; // 0.0 = banded cel-glow, 1.0 = smooth volumetric

varying vec2 vLocal;
varying vec4 vMeta;
varying float vSeed;

${SIMPLEX_FBM_GLSL}

void main() {
  float intensity = max(uIntensity, 0.0);
  float style = clamp(uStyle, 0.0, 1.0);
  float leanPx  = vMeta.x;
  float variant = vMeta.w;

  vec2 q = vLocal;

  // Variant flags: 0=blaze, 1=wide, 2=torch, 3=beacon
  float isWide   = step(0.5, variant) * (1.0 - step(1.5, variant));
  float isTorch  = step(1.5, variant) * (1.0 - step(2.5, variant));
  float isBeacon = step(2.5, variant);

  float speed = mix(2.4, 3.6, isTorch) * (0.9 + 0.22 * intensity);
  float t = uTime * speed + vSeed * 19.73;

  // Smooth wind shear (pow-safe across WebGL / ANGLE / SwiftShader)
  float windStrength = clamp(leanPx / 34.0, -0.85, 0.85) * (1.0 - 0.52 * isTorch);
  float hClamped = max(q.y, 0.0);
  float windCurve = hClamped * sqrt(hClamped + 0.001);
  float gust = sin(t * 0.78 + vSeed * 5.0) * 0.08;

  vec2 p = q;
  p.x -= (windStrength + gust) * windCurve;
  p.x *= mix(1.0, 1.42, isTorch);
  p.x *= mix(1.0, 0.90, isWide);

  // Domain-warped turbulent advection
  vec2 nCoord = vec2(p.x * 2.05, p.y * 1.80 - t * 0.72);
  vec2 warp = vec2(
    fbm(nCoord + vec2(vSeed * 3.1, 0.0)),
    fbm(nCoord * 1.25 + vec2(-2.4, t * 0.18 + vSeed * 5.7))
  );

  // High-frequency curling licks near upper tips
  float fine = fbm(vec2(p.x * 4.2 - warp.x * 1.1, p.y * 3.6 - t * 1.18) + vSeed * 7.3);
  float curlStrength = mix(0.24, 0.44, smoothstep(0.08, 0.95, hClamped));
  vec2 warped = p + vec2(warp.x * curlStrength + fine * 0.13, warp.y * 0.16);

  // Multi-tongue flame envelope
  float taper = mix(0.90, 0.16, smoothstep(0.0, 1.15, hClamped));
  float tongues = 0.14 * sin(warped.x * 5.0 + vSeed * 4.0) * (1.0 - isTorch) * smoothstep(0.06, 0.72, hClamped);
  float radial = abs(warped.x) / max(taper, 0.08);

  float baseCurve = smoothstep(-0.20, 0.10, q.y + 0.08 * max(0.0, 1.0 - radial * radial));
  float heightScale = max(0.25, (0.94 + 0.20 * intensity) * mix(1.0, 1.12, isBeacon));
  float verticalFade = 1.0 - smoothstep(0.08, 1.22 * heightScale, q.y + tongues - warp.y * 0.24);

  float nField = 0.5 + 0.5 * fbm(vec2(warped.x * 2.4, warped.y * 2.05 - t * 0.88) + vSeed * 11.1);
  float bodyShape = (1.0 - smoothstep(0.18, 1.04, radial)) * verticalFade * baseCurve;

  float heat = bodyShape * (0.64 + 0.62 * nField + 0.20 * fine);
  float dy = p.y - 0.16;
  float coreBoost = exp(-(p.x * p.x * 5.8 + dy * dy * 8.2));
  heat = clamp(heat + coreBoost * 0.34 * baseCurve * min(intensity, 1.25), 0.0, 1.15);

  // Detached rising wisp tongues near upper edge
  float wispZone = smoothstep(0.50, 0.90, q.y) * (1.0 - smoothstep(0.92, 1.40, q.y))
                 * (1.0 - smoothstep(0.18, 0.88, abs(p.x - 0.06)));
  float wisp = smoothstep(0.56, 0.78, nField + 0.18 * fine) * wispZone * 0.62;
  heat = max(heat, wisp);

  vec3 fireColor = shadeFlameColor(heat, style);

  float edgeLow  = mix(0.20, 0.11, style);
  float edgeHigh = mix(0.30, 0.42, style);
  float flameAlpha = smoothstep(edgeLow, edgeHigh, heat);

  // Soft warm atmospheric glow halo
  vec2 haloP = vec2((q.x - windStrength * 0.28) * 0.68, (q.y - 0.36) * 0.78);
  float haloDist = length(haloP);
  float flicker = 0.92 + 0.08 * sin(t * 2.4 + vSeed * 13.0) * cos(t * 1.7 + vSeed * 7.0);
  float halo = exp(-haloDist * haloDist * 2.55) * 0.44 * intensity * flicker;
  vec3 haloColor = mix(vec3(0.94, 0.36, 0.08), vec3(1.0, 0.68, 0.20), clamp(1.0 - haloDist, 0.0, 1.0));

  float outAlpha = clamp(flameAlpha + halo * (1.0 - flameAlpha), 0.0, 1.0);
  vec3 outColor = (fireColor * flameAlpha + haloColor * halo * (1.0 - flameAlpha * 0.85))
                / max(outAlpha, 0.0001);

  outColor = min(outColor * (0.94 + 0.08 * intensity), vec3(1.0, 0.98, 0.86));

  if (outAlpha < 0.004) discard;
  gl_FragColor = vec4(outColor, outAlpha);
}
`;

export const EMBER_VERTEX_SHADER = /* glsl */ `
attribute vec4 aEmber; // (originX, originY, speed, phase)
attribute float aSize;

uniform float uTime;
uniform float uPixelRatio;
uniform float uIntensity;
uniform float uScaleY;
uniform float uSceneHeight;
uniform vec2 uDrift; // e.g. vec2(48.0, 115.0) horizontal wind & vertical rise

varying float vLife;
varying float vTwinkle;

void main() {
  float intensity = max(uIntensity, 0.0);
  float life = fract(uTime * aEmber.z * 0.22 + aEmber.w);
  vLife = life;

  float sway = sin(life * 9.0 + aEmber.w * 24.0) * 7.5 * life;
  float rise = life * (uDrift.y + 45.0 * intensity);
  float driftX = life * (uDrift.x + 18.0 * intensity) + sway;

  vec2 scenePos = vec2(aEmber.x + driftX, aEmber.y - rise);
  vTwinkle = 0.65 + 0.35 * sin(uTime * 11.0 + aEmber.w * 41.0);

  vec3 worldPos = vec3(scenePos.x, uSceneHeight - scenePos.y, 3.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);

  float shrink = 1.0 - life * 0.65;
  gl_PointSize = clamp(aSize * shrink * max(uScaleY, 0.0) * max(uPixelRatio, 0.0) * (0.85 + 0.25 * intensity), 0.0, 128.0);
}
`;

export const EMBER_FRAGMENT_SHADER = /* glsl */ `
varying float vLife;
varying float vTwinkle;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  mat2 rot = mat2(0.91, -0.41, 0.41, 0.91);
  vec2 p = rot * uv;
  p.x *= 1.45;

  float d = length(p);
  float core = smoothstep(0.65, 0.0, d);
  float glow = exp(-d * d * 3.8);

  float fadeIn = smoothstep(0.0, 0.12, vLife);
  float fadeOut = 1.0 - smoothstep(0.55, 1.0, vLife);
  float alpha = clamp((core * 0.95 + glow * 0.55) * fadeIn * fadeOut * vTwinkle, 0.0, 1.0);

  vec3 col = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.94, 0.62), core);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;
