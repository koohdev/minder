/**
 * Reusable procedural GLSL shaders for hearth/lantern flames, swirling embers,
 * and depth-layered snowfall with warm proximity lighting.
 *
 * Uses top-left viewport coords mapped into an OrthographicCamera via `uSceneSize`.
 * Requires `noiseGlsl.ts` (inlined into `HEARTH_FIRE_FRAGMENT_SHADER`).
 */

import { SIMPLEX_FBM_GLSL } from "./noiseGlsl";

export const HEARTH_FIRE_VERTEX_SHADER = /* glsl */ `
attribute vec4 aBounds; // (x, y, width, height) in top-left scene coords
attribute vec4 aMeta;   // (leanPx, tiltRad, haloBoost, variant [0=main, 1=side, 2=lantern])
attribute float aSeed;

uniform float uSceneHeight;

varying vec2 vLocal;
varying vec4 vMeta;
varying float vSeed;

void main() {
  float padW = aBounds.z * 2.25 + abs(aMeta.x) * 1.1;
  float padH = aBounds.w * 2.05;

  float localX = position.x * padW + aMeta.x * 0.35;
  float localY = -(position.y + 0.34) * padH;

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
  vec3 worldPos = vec3(scenePos.x, uSceneHeight - scenePos.y, 1.0 + aSeed * 0.01);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

export const HEARTH_FIRE_FRAGMENT_SHADER = /* glsl */ `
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
  float haloMul = vMeta.z;
  float variant = vMeta.w;

  float isLantern = step(1.5, variant);
  float isSide    = step(0.5, variant) * (1.0 - isLantern);

  float speed = mix(2.7, 3.8, isLantern) * (0.88 + 0.24 * intensity);
  float t = uTime * speed + vSeed * 17.31;

  vec2 q = vLocal;
  float hClamped = max(q.y, 0.0);
  float windStrength = clamp(leanPx / 38.0, -0.45, 0.45) * (1.0 - 0.5 * isLantern);
  float sway = sin(t * 0.92 + vSeed * 4.0) * (0.09 + 0.05 * isSide);

  vec2 p = q;
  p.x -= (windStrength + sway) * hClamped * sqrt(hClamped + 0.001);
  p.x *= mix(1.0, 1.35, isLantern);

  vec2 nCoord = vec2(p.x * 2.15, p.y * 1.85 - t * 0.78);
  vec2 warp = vec2(
    fbm(nCoord + vec2(vSeed * 2.7, 0.0)),
    fbm(nCoord * 1.25 + vec2(-2.1, t * 0.22 + vSeed * 5.1))
  );

  float fine = fbm(vec2(p.x * 4.4 - warp.x * 1.0, p.y * 3.8 - t * 1.25) + vSeed * 6.9);
  float curlStrength = mix(0.22, 0.42, smoothstep(0.08, 0.95, hClamped));
  vec2 warped = p + vec2(warp.x * curlStrength + fine * 0.12, warp.y * 0.16);

  float taper = mix(0.92, 0.15, smoothstep(0.0, 1.12, hClamped));
  float tongues = 0.13 * sin(warped.x * 5.4 + vSeed * 3.2) * (1.0 - isLantern) * smoothstep(0.08, 0.72, hClamped);
  float radial = abs(warped.x) / max(taper, 0.08);

  float baseCurve = smoothstep(-0.22, 0.08, q.y + 0.10 * max(0.0, 1.0 - radial * radial));
  float heightScale = max(0.25, (0.86 + 0.26 * intensity) * mix(1.0, 0.92, isSide));
  float verticalFade = 1.0 - smoothstep(0.06, 1.18 * heightScale, q.y + tongues - warp.y * 0.22);

  float nField = 0.5 + 0.5 * fbm(vec2(warped.x * 2.5, warped.y * 2.1 - t * 0.92) + vSeed * 9.3);
  float bodyShape = (1.0 - smoothstep(0.18, 1.02, radial)) * verticalFade * baseCurve;

  float heat = bodyShape * (0.66 + 0.60 * nField + 0.18 * fine);
  float dy = p.y - 0.18;
  float coreBoost = exp(-(p.x * p.x * 5.2 + dy * dy * 7.8));
  heat = clamp(heat + coreBoost * 0.36 * baseCurve * min(intensity, 1.3), 0.0, 1.18);

  // Detached curling tip licks
  float wispZone = smoothstep(0.55, 0.92, q.y) * (1.0 - smoothstep(0.95, 1.42, q.y))
                 * (1.0 - smoothstep(0.16, 0.84, abs(p.x)));
  float wisp = smoothstep(0.58, 0.79, nField + 0.16 * fine) * wispZone * 0.58 * (1.0 - isLantern);
  heat = max(heat, wisp);

  vec3 fireColor = shadeFlameColor(heat, style);

  float edgeLow  = mix(0.20, 0.11, style);
  float edgeHigh = mix(0.30, 0.42, style);
  float flameAlpha = smoothstep(edgeLow, edgeHigh, heat);

  vec2 haloP = vec2(q.x * 0.64, (q.y - 0.34) * 0.76);
  float haloDist = length(haloP);
  float flicker = 0.92 + 0.08 * sin(t * 2.3 + vSeed * 11.0) * cos(t * 1.6 + vSeed * 5.0);
  float halo = exp(-haloDist * haloDist * 2.4) * 0.46 * haloMul * intensity * flicker;
  vec3 haloColor = mix(vec3(0.96, 0.39, 0.09), vec3(1.0, 0.72, 0.24), clamp(1.0 - haloDist, 0.0, 1.0));

  float outAlpha = clamp(flameAlpha + halo * (1.0 - flameAlpha), 0.0, 1.0);
  vec3 outColor = (fireColor * flameAlpha + haloColor * halo * (1.0 - flameAlpha * 0.85))
                / max(outAlpha, 0.0001);

  outColor = min(outColor * (0.95 + 0.07 * intensity), vec3(1.0, 0.98, 0.88));
  if (outAlpha < 0.004) discard;
  gl_FragColor = vec4(outColor, outAlpha);
}
`;

export const HEARTH_EMBER_VERTEX_SHADER = /* glsl */ `
attribute vec4 aEmber; // (originX, originY, speed, phase)
attribute float aSize;

uniform float uTime;
uniform float uPixelRatio;
uniform float uIntensity;
uniform float uScaleY;
uniform float uSceneHeight;

varying float vLife;
varying float vTwinkle;

void main() {
  float intensity = max(uIntensity, 0.0);
  float life = fract(uTime * aEmber.z * 0.21 + aEmber.w);
  vLife = life;

  float sway = sin(life * 8.5 + aEmber.w * 28.0) * 12.0 * life;
  float rise = life * (150.0 + 55.0 * intensity);
  float driftX = life * 26.0 + sway;

  vec2 scenePos = vec2(aEmber.x + driftX, aEmber.y - rise);
  vTwinkle = 0.62 + 0.38 * sin(uTime * 10.5 + aEmber.w * 37.0);

  vec3 worldPos = vec3(scenePos.x, uSceneHeight - scenePos.y, 2.5);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);

  float shrink = 1.0 - life * 0.62;
  gl_PointSize = clamp(aSize * shrink * max(uScaleY, 0.0) * max(uPixelRatio, 0.0) * (0.85 + 0.28 * intensity), 0.0, 128.0);
}
`;

export const HEARTH_EMBER_FRAGMENT_SHADER = /* glsl */ `
varying float vLife;
varying float vTwinkle;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = length(uv);
  float core = smoothstep(0.62, 0.0, d);
  float glow = exp(-d * d * 3.6);

  float fadeIn = smoothstep(0.0, 0.14, vLife);
  float fadeOut = 1.0 - smoothstep(0.55, 1.0, vLife);
  float alpha = clamp((core * 0.95 + glow * 0.52) * fadeIn * fadeOut * vTwinkle, 0.0, 1.0);

  vec3 col = mix(vec3(1.0, 0.50, 0.12), vec3(1.0, 0.95, 0.68), core);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

export const SNOW_VERTEX_SHADER = /* glsl */ `
attribute vec4 aFlake; // (originX, originY, speed, phase)
attribute float aSize;

uniform float uTime;
uniform float uPixelRatio;
uniform float uSnowIntensity;
uniform float uScaleY;
uniform vec2 uSceneSize;  // e.g. vec2(1920.0, 1080.0)
uniform vec2 uHeatOrigin; // world point that warms nearby flakes (e.g. fire position)
uniform float uHeatRadius; // falloff variance in px^2 (e.g. 24000.0)

varying float vAlpha;
varying float vWarmth;

void main() {
  float snow = max(uSnowIntensity, 0.0);
  float sceneW = max(uSceneSize.x, 1.0);
  float sceneH = max(uSceneSize.y, 1.0);
  float fallSpeed = aFlake.z * (0.55 + 0.65 * snow);
  float y = mod(aFlake.y + uTime * fallSpeed * 42.0, sceneH + 12.0) - 6.0;
  float sway = sin(uTime * (0.75 + aFlake.z) + aFlake.w * 31.4) * (10.0 + aSize * 2.2);
  float x = mod(aFlake.x + uTime * 7.5 + sway + sceneW, sceneW);

  vec3 worldPos = vec3(x, sceneH - y, 3.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);

  float distHeat = length(vec2(x, y) - uHeatOrigin);
  vWarmth = exp(-distHeat * distHeat / max(uHeatRadius, 1.0));

  float edgeFade = smoothstep(-6.0, 16.0, y) * (1.0 - smoothstep(sceneH - 24.0, sceneH + 6.0, y));
  vAlpha = clamp(snow * 0.72, 0.0, 0.92) * (0.48 + 0.52 * (aSize / 6.4)) * edgeFade;

  gl_PointSize = clamp(aSize * max(uScaleY, 0.0) * max(uPixelRatio, 0.0), 0.0, 128.0);
}
`;

export const SNOW_FRAGMENT_SHADER = /* glsl */ `
varying float vAlpha;
varying float vWarmth;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = length(uv);
  float flake = smoothstep(0.95, 0.18, d);
  float alpha = flake * vAlpha;
  if (alpha < 0.01) discard;

  vec3 coolSnow = vec3(0.91, 0.95, 1.0);
  vec3 warmSnow = vec3(1.0, 0.87, 0.66);
  vec3 col = mix(coolSnow, warmSnow, vWarmth * 0.65);

  gl_FragColor = vec4(col, alpha);
}
`;
