/**
 * Shared procedural GLSL noise utilities for instanced fire, hearth, and atmosphere shaders.
 * Copy alongside `fireGlsl.ts` and/or `campGlsl.ts`.
 */

export const SIMPLEX_FBM_GLSL = /* glsl */ `
// --- Fast, artifact-free 2D Simplex Noise ---
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
   -0.577350269189626,
    0.024390243902439
  );
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);

  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;

  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));

  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;

  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

  vec3 g;
  g.x  = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// 4-octave fractal Brownian motion
float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.54;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * snoise(p);
    p = rot * p * 2.08 + vec2(1.7, -3.1);
    amp *= 0.5;
  }
  return value;
}

// Shared blackbody flame palette blending banded cel-glow (uStyle=0) and smooth volumetric (uStyle=1)
vec3 shadeFlameColor(float heat, float uStyle) {
  vec3 cDeepRed  = vec3(0.81, 0.175, 0.05);
  vec3 cOrange   = vec3(0.975, 0.415, 0.085);
  vec3 cAmber    = vec3(1.00, 0.665, 0.15);
  vec3 cYellow   = vec3(1.00, 0.88, 0.35);
  vec3 cCreamHot = vec3(1.00, 0.965, 0.77);

  vec3 bandedCol = cDeepRed;
  bandedCol = mix(bandedCol, cOrange,   smoothstep(0.18, 0.30, heat));
  bandedCol = mix(bandedCol, cAmber,    smoothstep(0.36, 0.50, heat));
  bandedCol = mix(bandedCol, cYellow,   smoothstep(0.58, 0.74, heat));
  bandedCol = mix(bandedCol, cCreamHot, smoothstep(0.84, 1.04, heat));

  vec3 smoothCol = mix(cDeepRed * 0.89, cOrange,   smoothstep(0.10, 0.38, heat));
  smoothCol      = mix(smoothCol,       cAmber,    smoothstep(0.32, 0.60, heat));
  smoothCol      = mix(smoothCol,       cYellow,   smoothstep(0.56, 0.84, heat));
  smoothCol      = mix(smoothCol,       cCreamHot, smoothstep(0.82, 1.10, heat));

  return mix(bandedCol, smoothCol, clamp(uStyle, 0.0, 1.0));
}
`;
