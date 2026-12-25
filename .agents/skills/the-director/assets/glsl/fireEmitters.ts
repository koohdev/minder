import * as THREE from "three";
import {
  EMBER_FRAGMENT_SHADER,
  EMBER_VERTEX_SHADER,
  FIRE_FRAGMENT_SHADER,
  FIRE_VERTEX_SHADER,
} from "./fireGlsl";

export type FireVariant = 0 | 1 | 2 | 3; // 0=blaze, 1=wide, 2=torch, 3=beacon

export interface FireEmitter {
  x: number;
  y: number;
  w: number;
  h: number;
  lean: number;
  tiltDeg: number;
  layer: 0 | 1;
  variant: FireVariant;
  seed: number;
}

export interface FireStyleInput {
  shaders?: { fireStyle?: number };
}

export interface GlslEffectHandle<T extends THREE.Object3D = THREE.Mesh> {
  object: T;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  update: (timeSec: number, overrides?: { intensity?: number; fireStyle?: number; scaleY?: number; pixelRatio?: number }) => void;
  dispose: () => void;
}

/**
 * Builds a single InstancedBufferGeometry containing all fire quads
 * so every flame renders in ONE WebGL draw call.
 */
export function buildFireInstancedGeometry(emitters: FireEmitter[]): THREE.InstancedBufferGeometry {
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
    meta[i * 4 + 2] = e.layer;
    meta[i * 4 + 3] = e.variant;

    seeds[i] = e.seed;
  });

  inst.setAttribute("aBounds", new THREE.InstancedBufferAttribute(bounds, 4));
  inst.setAttribute("aMeta", new THREE.InstancedBufferAttribute(meta, 4));
  inst.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  inst.instanceCount = count;

  return inst;
}

/** Deterministic PRNG for reproducible particle placement across frames. */
export function seededRand(seed: number): () => number {
  let s = Math.floor(seed) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds deterministic GPU ember spark particles distributed across the supplied fire emitters.
 * Returns an empty valid BufferGeometry if `emitters` is empty.
 */
export function buildEmberGeometry(
  emitters: FireEmitter[],
  opts: { count?: number; sceneHeight?: number; seed?: number; minSize?: number; maxSize?: number } = {}
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const nonTorch = emitters.filter((e) => e.variant !== 2);
  const sources = nonTorch.length > 0 ? nonTorch : emitters;

  if (sources.length === 0 || (opts.count ?? 44) <= 0) {
    geom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    geom.setAttribute("aEmber", new THREE.BufferAttribute(new Float32Array(0), 4));
    geom.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(0), 1));
    return geom;
  }

  const count = opts.count ?? 44;
  const sceneHeight = opts.sceneHeight ?? 1080;
  const minSize = opts.minSize ?? 2.6;
  const maxSize = opts.maxSize ?? 6.0;
  const rand = seededRand(opts.seed ?? 1337);

  const positions = new Float32Array(count * 3);
  const embers = new Float32Array(count * 4);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const src = sources[i % sources.length];
    const ox = src.x + (rand() - 0.5) * src.w * 0.9;
    const oy = src.y - rand() * src.h * 0.4;
    const speed = 0.65 + rand() * 0.85;
    const phase = rand();
    const size = minSize + rand() * (maxSize - minSize);

    positions[i * 3 + 0] = ox;
    positions[i * 3 + 1] = sceneHeight - oy;
    positions[i * 3 + 2] = 3;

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
 * Factory creating a ready-to-render instanced fire Mesh with ANGLE/SwiftShader-safe defaults
 * (`frustumCulled = false`, `transparent: true`, `depthWrite: false`) and `.dispose()`.
 */
export function createFireMesh(
  emitters: FireEmitter[],
  opts: {
    sceneHeight?: number;
    intensity?: number;
    fireStyle?: number;
    styleProfile?: FireStyleInput;
  } = {}
): GlslEffectHandle<THREE.Mesh> {
  const geometry = buildFireInstancedGeometry(emitters);
  const fireStyle = opts.fireStyle ?? opts.styleProfile?.shaders?.fireStyle ?? 0.1;
  const material = new THREE.ShaderMaterial({
    vertexShader: FIRE_VERTEX_SHADER,
    fragmentShader: FIRE_FRAGMENT_SHADER,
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
 * Factory creating a ready-to-render GPU ember Points layer with safe DPR/scale uniforms and `.dispose()`.
 */
export function createEmberPoints(
  emitters: FireEmitter[],
  opts: {
    count?: number;
    sceneHeight?: number;
    seed?: number;
    minSize?: number;
    maxSize?: number;
    intensity?: number;
    scaleY?: number;
    pixelRatio?: number;
    drift?: [number, number];
  } = {}
): GlslEffectHandle<THREE.Points> {
  const sceneHeight = opts.sceneHeight ?? 1080;
  const geometry = buildEmberGeometry(emitters, {
    count: opts.count,
    sceneHeight,
    seed: opts.seed,
    minSize: opts.minSize,
    maxSize: opts.maxSize,
  });
  const drift = opts.drift ?? [48, 115];

  const material = new THREE.ShaderMaterial({
    vertexShader: EMBER_VERTEX_SHADER,
    fragmentShader: EMBER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.max(opts.pixelRatio ?? 1, 0) },
      uIntensity: { value: Math.max(opts.intensity ?? 1.0, 0) },
      uScaleY: { value: Math.max(opts.scaleY ?? 1.0, 0) },
      uSceneHeight: { value: sceneHeight },
      uDrift: { value: new THREE.Vector2(drift[0], drift[1]) },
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
