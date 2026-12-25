import * as THREE from 'three';
import type { StyleProfile, ToneMappingMode } from './styleProfile';

const originalMaterials = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
const derivedMaterials = new WeakMap<THREE.Mesh, THREE.Material[]>();
const creaseOverlays = new WeakMap<THREE.Mesh, THREE.LineSegments>();
const toonRampCache = new Map<number, THREE.DataTexture>();

const STUDIO_HELPER_NAMES = new Set(['SkyDome', 'ReferenceGrid', 'StudioFloor', 'StudioPlinth']);
const GROUND_EXACT_NAMES = new Set(['StudioFloor', 'StudioPlinth']);

export interface AssetMetrics {
  triangles: number;
  meshes: number;
  materials: number;
  textures: number;
  drawCalls?: number;
}

function isHelperObject(obj: THREE.Object3D): boolean {
  if (obj.userData?.isStudioHelper === true) return true;
  const name = obj.name || '';
  return (
    STUDIO_HELPER_NAMES.has(name) ||
    name.endsWith('_CreaseOutline') ||
    name.endsWith('_Outline')
  );
}

function isGroundObject(obj: THREE.Object3D): boolean {
  if (obj.userData?.isGround === true) return true;
  const name = obj.name || '';
  if (GROUND_EXACT_NAMES.has(name)) return true;
  const lower = name.toLowerCase();
  return lower === 'floor' || lower === 'ground' || lower === 'plinth';
}

function isShaderMat(mat: THREE.Material | undefined | null): mat is THREE.ShaderMaterial {
  return Boolean((mat as THREE.ShaderMaterial | undefined)?.isShaderMaterial);
}

function syncShaderUniforms(mat: THREE.ShaderMaterial, style: StyleProfile): void {
  if (mat.uniforms?.uStyle) mat.uniforms.uStyle.value = style.shaders.fireStyle;
  if (mat.uniforms?.uStroke) mat.uniforms.uStroke.value = style.shaders.seaStroke;
  if (mat.uniforms?.uWarm) mat.uniforms.uWarm.value = style.shaders.seaWarm;
}

function disposeDerived(mesh: THREE.Mesh): void {
  const prev = derivedMaterials.get(mesh);
  if (!prev) return;
  for (const m of prev) {
    if (!m.userData?.__isOriginalRef) m.dispose();
  }
  derivedMaterials.delete(mesh);
}

function disposeCrease(mesh: THREE.Mesh): void {
  const line = creaseOverlays.get(mesh);
  if (!line) return;
  line.geometry.dispose();
  (line.material as THREE.Material).dispose();
  line.parent?.remove(line);
  creaseOverlays.delete(mesh);
}

function getToonGradient(steps: number): THREE.DataTexture {
  const clamped = Math.max(2, Math.min(6, Math.round(steps)));
  const cached = toonRampCache.get(clamped);
  if (cached) return cached;

  const data = new Uint8Array(clamped * 4);
  for (let i = 0; i < clamped; i++) {
    const v = Math.round((i / (clamped - 1)) * 255);
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, clamped, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  toonRampCache.set(clamped, tex);
  return tex;
}

export function resolveToneMapping(mode: ToneMappingMode): THREE.ToneMapping {
  switch (mode) {
    case 'ACESFilmic':
      return THREE.ACESFilmicToneMapping;
    case 'Neutral':
      return THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
    case 'Linear':
      return THREE.LinearToneMapping;
    case 'None':
      return THREE.NoToneMapping;
    default:
      return THREE.ACESFilmicToneMapping;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function derivePreviewMaterial(base: THREE.Material, style: StyleProfile): THREE.Material {
  if (isShaderMat(base)) {
    syncShaderUniforms(base, style);
    return base;
  }
  const std = base as THREE.MeshStandardMaterial;
  const color = std.color ? std.color.clone() : new THREE.Color('#cbd5e1');
  const finish = style.render.finish;

  if (finish === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      color: style.outline.color || style.palette.accent,
      wireframe: true,
      transparent: true,
      opacity: 0.92,
    });
  }

  if (finish === 'clay-matte') {
    return new THREE.MeshStandardMaterial({
      color: color.clone().lerp(new THREE.Color('#d6d3ce'), 0.45),
      roughness: 0.92,
      metalness: 0.0,
      map: null,
    });
  }

  if (finish === 'cel-banded') {
    return new THREE.MeshToonMaterial({
      color,
      map: std.map ?? null,
      gradientMap: getToonGradient(style.render.toonSteps),
    });
  }

  // 'pbr' finish override with roughness/metalness bias
  const cloned = base.clone() as THREE.MeshStandardMaterial;
  if (typeof cloned.roughness === 'number') {
    cloned.roughness = clamp01(cloned.roughness + style.render.roughnessBias);
  }
  if (typeof cloned.metalness === 'number') {
    cloned.metalness = clamp01(cloned.metalness + style.render.metalnessBias);
  }
  return cloned;
}

function outlineAllowedForTab(style: StyleProfile, tab?: 'objects' | 'worlds' | 'characters' | 'audio'): boolean {
  const scope = style.outline.scope ?? 'all';
  if (scope === 'all' || !tab) return true;
  if (scope === 'characters') return tab === 'characters';
  if (scope === 'world') return tab === 'worlds' || tab === 'objects';
  return true;
}

function syncCreaseOverlay(
  mesh: THREE.Mesh,
  style: StyleProfile,
  tab?: 'objects' | 'worlds' | 'characters' | 'audio',
): void {
  const showCrease =
    style.outline.scale > 0.01 &&
    (style.outline.mode === 'crease-edge' || style.outline.mode === 'both') &&
    outlineAllowedForTab(style, tab);

  // Guard high-poly meshes so EdgesGeometry never stalls the browser tab
  const posAttr = mesh.geometry?.attributes?.position;
  if (!showCrease || !posAttr || posAttr.count > 15000) {
    disposeCrease(mesh);
    return;
  }

  let line = creaseOverlays.get(mesh);
  if (!line || line.userData?.sourceGeometryUuid !== mesh.geometry.uuid) {
    disposeCrease(mesh);
    const edges = new THREE.EdgesGeometry(mesh.geometry, 28);
    const mat = new THREE.LineBasicMaterial({
      color: style.outline.color || '#1b1d24',
      transparent: true,
      opacity: clamp01(0.35 + style.outline.scale * 0.28),
    });
    line = new THREE.LineSegments(edges, mat);
    line.name = `${mesh.name || 'mesh'}_CreaseOutline`;
    line.userData.isStudioHelper = true;
    line.userData.sourceGeometryUuid = mesh.geometry.uuid;
    line.renderOrder = 2;
    mesh.add(line);
    creaseOverlays.set(mesh, line);
  } else {
    const mat = line.material as THREE.LineBasicMaterial;
    mat.color.set(style.outline.color || '#1b1d24');
    mat.opacity = clamp01(0.35 + style.outline.scale * 0.28);
  }
}

/**
 * Computes geometry & material counts for live Studio diagnostics.
 */
export function computeAssetMetrics(
  root: THREE.Object3D,
  renderer?: THREE.WebGLRenderer,
): AssetMetrics {
  let triangles = 0;
  let meshes = 0;
  const matSet = new Set<string>();
  const texSet = new Set<string>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible || isHelperObject(mesh)) return;
    meshes++;

    const geo = mesh.geometry;
    if (geo) {
      const instanceCount = (mesh as THREE.InstancedMesh).isInstancedMesh
        ? (mesh as THREE.InstancedMesh).count
        : 1;
      const triCount = geo.index
        ? geo.index.count / 3
        : (geo.attributes?.position?.count ?? 0) / 3;
      triangles += Math.round(triCount * Math.max(1, instanceCount));
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      matSet.add(mat.uuid);
      const std = mat as THREE.MeshStandardMaterial;
      for (const tex of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap]) {
        if (tex) texSet.add(tex.uuid);
      }
    }
  });

  return {
    triangles,
    meshes,
    materials: matSet.size,
    textures: texSet.size,
    drawCalls: renderer?.info?.render?.calls,
  };
}

/**
 * Releases all derived preview materials and crease-edge overlays created for an asset tree.
 * Call before removing/clearing assets to avoid GPU memory leaks.
 */
export function disposeStyleOverrides(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    disposeDerived(mesh);
    disposeCrease(mesh);
  });
}

/**
 * Non-destructively applies the active StyleProfile's finish override,
 * crease outlines, shadow policy, and shared shader uniforms inside Studio.
 * Switching back to `as-authored` restores cached original materials intact.
 */
export function applyStyleToObjectTree(
  root: THREE.Object3D,
  style: StyleProfile,
  tab?: 'objects' | 'worlds' | 'characters' | 'audio',
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || isHelperObject(mesh)) return;

    if (!originalMaterials.has(mesh)) {
      originalMaterials.set(mesh, mesh.material);
    }
    const orig = originalMaterials.get(mesh)!;

    // Preserve custom GLSL ShaderMaterials intact (including inside multi-material arrays)
    const origList = Array.isArray(orig) ? orig : [orig];
    let hasShader = false;
    let allShaders = origList.length > 0;
    for (const m of origList) {
      if (isShaderMat(m)) {
        hasShader = true;
        syncShaderUniforms(m, style);
      } else {
        allShaders = false;
      }
    }
    if (allShaders && hasShader) {
      return;
    }

    if (!isGroundObject(mesh)) {
      mesh.castShadow = style.characters.castShadows;
    }
    mesh.receiveShadow = true;

    syncCreaseOverlay(mesh, style, tab);

    if (style.render.finish === 'as-authored') {
      disposeDerived(mesh);
      mesh.material = orig;
      return;
    }

    disposeDerived(mesh);
    if (Array.isArray(orig)) {
      const owned: THREE.Material[] = [];
      const next = orig.map((m) => {
        if (isShaderMat(m)) return m;
        const derived = derivePreviewMaterial(m, style);
        if (derived !== m) owned.push(derived);
        return derived;
      });
      derivedMaterials.set(mesh, owned);
      mesh.material = next;
    } else {
      const next = derivePreviewMaterial(orig, style);
      if (next !== orig) derivedMaterials.set(mesh, [next]);
      mesh.material = next;
    }
  });
}
