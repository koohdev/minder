import * as THREE from "three";
import {
  HEARTH_EMBER_FRAGMENT_SHADER,
  HEARTH_EMBER_VERTEX_SHADER,
  HEARTH_FIRE_FRAGMENT_SHADER,
  HEARTH_FIRE_VERTEX_SHADER,
  SNOW_FRAGMENT_SHADER,
  SNOW_VERTEX_SHADER,
} from "./campGlsl";
import { seededRand, type FireStyleInput, type GlslEffectHandle } from "./fireEmitters";

export type HearthFireVariant = 0 | 1 | 2; // 0=main hearth, 1=side tongue, 2=lantern flame

export interface HearthFireEmitter {
  x: number;
  y: number;
  w: number;
  h: number;
  lean: number;
  tiltDeg: number;
  variant: HearthFireVariant;
  seed: number;
}

/**
 * Builds an InstancedBufferGeometry for hearth/lantern flames in one WebGL draw call.
 */
export function buildHearthFireInstancedGeometry(
  emitters: HearthFireEmitter[]
): THREE.InstancedBufferGeometry {
  const basePlane = new THREE.PlaneGeometry(1, 1, 1, 1);
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = basePlane.index;
  inst.attributes.position = basePlane.attributes.position;
  inst.attributes.uv = basePlane.attributes.uv;
  basePlane.dispose();

  const count = emitters.length;
  const bounds = new Float32Array(count * 4);
  const meta = new Float32Array(count * 4);
  const seeds = new Float32Array(count);

  emitters.forEach((e, i) => {
    bounds[i * 4 + 0] = e.x;
    bounds[i * 4 + 1] = e.y;
    bounds[i * 4 + 2] = e.w;
    bounds[i * 4 + 3] = e.h;

    meta[i * 4 + 0] = e.lean;
    meta[i * 4 + 1] = (e.tiltDeg * Math.PI) / 180;
    meta[i * 4 + 2] = e.variant === 2 ? 0.45 : 1.0;
    meta[i * 4 + 3] = e.variant;

    seeds[i] = e.seed;
  });

  inst.setAttribute("aBounds", new THREE.InstancedBufferAttribute(bounds, 4));
  inst.setAttribute("aMeta", new THREE.InstancedBufferAttribute(meta, 4));
  inst.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  inst.instanceCount = count;

  return inst;
}

/**
 * Builds deterministic swirling embers anchored at `(originX, originY)`.
 */
export function buildHearthEmberGeometry(opts: {
  originX: number;
  originY: number;
  spreadX?: number;
  spreadY?: number;
  count?: number;
  sceneHeight?: number;
  seed?: number;
}): THREE.BufferGeometry {
  const count = Math.max(0, opts.count ?? 36);
  const spreadX = opts.spreadX ?? 44;
  const spreadY = opts.spreadY ?? 18;
  const sceneHeight = opts.sceneHeight ?? 1080;
  const rand = seededRand(opts.seed ?? 2026);

  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const embers = new Float32Array(count * 4);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const ox = opts.originX + (rand() - 0.5) * spreadX;
    const oy = opts.originY - rand() * spreadY;
    const speed = 0.55 + rand() * 0.85;
    const phase = rand();
    const size = 2.4 + rand() * 3.0;

    positions[i * 3 + 0] = ox;
    positions[i * 3 + 1] = sceneHeight - oy;
    positions[i * 3 + 2] = 2;

    embers[i * 4 + 0] = ox;
    embers[i * 4 + 1] = oy;
    embers[i * 4 + 2] = speed;
    embers[i * 4 + 3] = phase;

    sizes[i] = size;
  }

  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("aEmber", new THREE.BufferAttribute(embers, 4));
  geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geom;
}

/**
 * Builds deterministic depth-layered snowfall across `(sceneWidth, sceneHeight)`.
 */
export function buildSnowGeometry(opts: {
  sceneWidth: number;
  sceneHeight: number;
  count?: number;
  seed?: number;
}): THREE.BufferGeometry {
  const count = Math.max(0, opts.count ?? 135);
  const sceneWidth = Math.max(opts.sceneWidth, 1);
  const sceneHeight = Math.max(opts.sceneHeight, 1);
  const rand = seededRand(opts.seed ?? 7741);

  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const flakes = new Float32Array(count * 4);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const ox = rand() * sceneWidth;
    const oy = rand() * sceneHeight;
    const depth = rand(); // 0 = far tiny, 1 = near soft bokeh
    const speed = 0.24 + depth * 0.48;
    const phase = rand();
    const size = 2.0 + depth * 4.4;

    positions[i * 3 + 0] = ox;
    positions[i * 3 + 1] = sceneHeight - oy;
    positions[i * 3 + 2] = 3;

    flakes[i * 4 + 0] = ox;
    flakes[i * 4 + 1] = oy;
    flakes[i * 4 + 2] = speed;
    flakes[i * 4 + 3] = phase;

    sizes[i] = size;
  }

  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("aFlake", new THREE.BufferAttribute(flakes, 4));
  geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geom;
}

/**
 * Factory creating an instanced hearth/lantern flame Mesh with safe WebGL defaults and `.dispose()`.
 */
export function createHearthFireMesh(
  emitters: HearthFireEmitter[],
  opts: {
    sceneHeight?: number;
    intensity?: number;
    fireStyle?: number;
    styleProfile?: FireStyleInput;
  } = {}
): GlslEffectHandle<THREE.Mesh> {
  const geometry = buildHearthFireInstancedGeometry(emitters);
  const fireStyle = opts.fireStyle ?? opts.styleProfile?.shaders?.fireStyle ?? 0.1;
  const material = new THREE.ShaderMaterial({
    vertexShader: HEARTH_FIRE_VERTEX_SHADER,
    fragmentShader: HEARTH_FIRE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: Math.max(opts.intensity ?? 1.0, 0) },
      uStyle: { value: Math.max(0, Math.min(1, fireStyle)) },
      uSceneHeight: { value: opts.sceneHeight ?? 1080 },
    },
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    object: mesh,
    geometry,
    material,
    update(timeSec, overrides) {
      material.uniforms.uTime.value = timeSec;
      if (overrides?.intensity !== undefined) {
        material.uniforms.uIntensity.value = Math.max(overrides.intensity, 0);
      }
      if (overrides?.fireStyle !== undefined) {
        material.uniforms.uStyle.value = Math.max(0, Math.min(1, overrides.fireStyle));
      }
    },
    dispose() {
      mesh.parent?.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Factory creating swirling hearth ember Points with safe uniforms and `.dispose()`.
 */
export function createHearthEmberPoints(opts: {
  originX: number;
  originY: number;
  spreadX?: number;
  spreadY?: number;
  count?: number;
  sceneHeight?: number;
  seed?: number;
  intensity?: number;
  scaleY?: number;
  pixelRatio?: number;
}): GlslEffectHandle<THREE.Points> {
  const sceneHeight = opts.sceneHeight ?? 1080;
  const geometry = buildHearthEmberGeometry({
    originX: opts.originX,
    originY: opts.originY,
    spreadX: opts.spreadX,
    spreadY: opts.spreadY,
    count: opts.count,
    sceneHeight,
    seed: opts.seed,
  });

  const material = new THREE.ShaderMaterial({
    vertexShader: HEARTH_EMBER_VERTEX_SHADER,
    fragmentShader: HEARTH_EMBER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.max(opts.pixelRatio ?? 1, 0) },
      uIntensity: { value: Math.max(opts.intensity ?? 1.0, 0) },
      uScaleY: { value: Math.max(opts.scaleY ?? 1.0, 0) },
      uSceneHeight: { value: sceneHeight },
    },
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return {
    object: points,
    geometry,
    material,
    update(timeSec, overrides) {
      material.uniforms.uTime.value = timeSec;
      if (overrides?.intensity !== undefined) {
        material.uniforms.uIntensity.value = Math.max(overrides.intensity, 0);
      }
      if (overrides?.scaleY !== undefined) {
        material.uniforms.uScaleY.value = Math.max(overrides.scaleY, 0);
      }
      if (overrides?.pixelRatio !== undefined) {
        material.uniforms.uPixelRatio.value = Math.max(overrides.pixelRatio, 0);
      }
    },
    dispose() {
      points.parent?.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Factory creating depth-layered snowfall Points with warm proximity light and `.dispose()`.
 */
export function createSnowPoints(opts: {
  sceneWidth: number;
  sceneHeight: number;
  count?: number;
  seed?: number;
  snowIntensity?: number;
  scaleY?: number;
  pixelRatio?: number;
  heatOrigin?: [number, number];
  heatRadius?: number;
}): GlslEffectHandle<THREE.Points> {
  const sceneWidth = Math.max(opts.sceneWidth, 1);
  const sceneHeight = Math.max(opts.sceneHeight, 1);
  const heatOrigin = opts.heatOrigin ?? [sceneWidth * 0.5, sceneHeight * 0.75];

  const geometry = buildSnowGeometry({
    sceneWidth,
    sceneHeight,
    count: opts.count,
    seed: opts.seed,
  });

  const material = new THREE.ShaderMaterial({
    vertexShader: SNOW_VERTEX_SHADER,
    fragmentShader: SNOW_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.max(opts.pixelRatio ?? 1, 0) },
      uSnowIntensity: { value: Math.max(opts.snowIntensity ?? 0.8, 0) },
      uScaleY: { value: Math.max(opts.scaleY ?? 1.0, 0) },
      uSceneSize: { value: new THREE.Vector2(sceneWidth, sceneHeight) },
      uHeatOrigin: { value: new THREE.Vector2(heatOrigin[0], heatOrigin[1]) },
      uHeatRadius: { value: Math.max(opts.heatRadius ?? 24000, 1) },
    },
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return {
    object: points,
    geometry,
    material,
    update(timeSec, overrides) {
      material.uniforms.uTime.value = timeSec;
      if (overrides?.intensity !== undefined) {
        material.uniforms.uSnowIntensity.value = Math.max(overrides.intensity, 0);
      }
      if (overrides?.scaleY !== undefined) {
        material.uniforms.uScaleY.value = Math.max(overrides.scaleY, 0);
      }
      if (overrides?.pixelRatio !== undefined) {
        material.uniforms.uPixelRatio.value = Math.max(overrides.pixelRatio, 0);
      }
    },
    dispose() {
      points.parent?.remove(points);
      geometry.dispose();
      material.dispose();
    },
  };
}
