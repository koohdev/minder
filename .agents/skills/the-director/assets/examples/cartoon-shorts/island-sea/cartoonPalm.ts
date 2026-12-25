/**
 * Reusable Curved Cartoon Coconut Palm Template (`prop_island_palm`).
 * Built from segmented ringed bark, crownshaft collar, coconut cluster, and
 * arched V-folded alpha-cutout feathered frond blades with deterministic wind sway.
 * Grounded cleanly at local y = 0.
 */
import * as THREE from 'three';
import { createAnchorProvider, jitterValue, seededUnit } from '../../../scene/assetContracts';
import { makeBarkTexture, makePalmFrondTexture } from './paintedTextures';

export interface PalmConfig {
  height?: number;
  baseRadius?: number;
  leanAngle?: number; // radians lean offset
  leanDir?: number; // azimuth radians
  frondCount?: number;
  coconutCount?: number;
  seed?: number;
}

export interface PalmHandle {
  group: THREE.Group;
  anchors: Record<string, [number, number, number]>;
  getAnchor: (name: string) => [number, number, number];
  setState: (state: { wind?: number }) => void;
  update: (t: number) => void;
  dispose: () => void;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number };
}

function buildCurvedFrondGeo(length: number, width: number): THREE.BufferGeometry {
  const segs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 base -> 1 tip
    // Arched upward then drooping gracefully downward
    const z = t * length;
    const y = Math.sin(t * Math.PI * 0.85) * length * 0.24 - t * t * length * 0.42;
    const hw = width * 0.5 * (0.65 + 0.5 * Math.sin(t * Math.PI));
    const vDroop = hw * 0.28; // crisp V-section crease so frond reads 3D from every angle

    // left edge, center ridge, right edge
    positions.push(-hw, y - vDroop, z);
    positions.push(0, y + 0.04, z);
    positions.push(hw, y - vDroop, z);

    uvs.push(0, t);
    uvs.push(0.5, t);
    uvs.push(1, t);

    if (i < segs) {
      const r = i * 3;
      const n = (i + 1) * 3;
      indices.push(r + 0, n + 0, r + 1, r + 1, n + 0, n + 1);
      indices.push(r + 1, n + 1, r + 2, r + 2, n + 1, n + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCartoonPalm(cfg: PalmConfig = {}): PalmHandle {
  const seed = cfg.seed ?? 101;
  const height = cfg.height ?? 4.9;
  const baseR = cfg.baseRadius ?? 0.25;
  const leanAmt = cfg.leanAngle ?? 0.38;
  const leanDir = cfg.leanDir ?? 0.55;
  const frondCount = cfg.frondCount ?? 8;
  const coconutCount = cfg.coconutCount ?? 4;

  const group = new THREE.Group();
  group.name = 'CartoonPalm';

  const disposables: Array<{ dispose: () => void }> = [];
  const barkTex = makeBarkTexture(seed);
  const frondTex = makePalmFrondTexture(seed + 7);
  disposables.push(barkTex, frondTex);

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
  });
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#5b8a34',
    roughness: 0.8,
    metalness: 0.0,
  });
  disposables.push(barkMat, frondMat, crownMat);

  // Build curved ringed trunk as 1 InstancedMesh (11 segments -> 1 draw call!)
  const segCount = 11;
  const segPoints: THREE.Vector3[] = [];
  const lx = Math.cos(leanDir);
  const lz = Math.sin(leanDir);
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const curve = Math.sin(t * Math.PI * 0.72) * leanAmt * height * 0.52 + t * t * leanAmt * height * 0.12;
    segPoints.push(new THREE.Vector3(lx * curve, t * height, lz * curve));
  }

  const unitTrunkGeo = new THREE.CylinderGeometry(0.86, 1.0, 1.12, 8);
  disposables.push(unitTrunkGeo);
  const trunkInst = new THREE.InstancedMesh(unitTrunkGeo, barkMat, segCount);
  trunkInst.name = 'PalmTrunkInstanced';
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  const upVec = new THREE.Vector3(0, 1, 0);
  const segDir = new THREE.Vector3();
  const segPos = new THREE.Vector3();
  const segQuat = new THREE.Quaternion();
  const segScale = new THREE.Vector3();
  const segMat = new THREE.Matrix4();
  for (let i = 0; i < segCount; i++) {
    const p0 = segPoints[i];
    const p1 = segPoints[i + 1];
    const t0 = i / segCount;
    segDir.subVectors(p1, p0);
    const len = segDir.length();
    const rBot = THREE.MathUtils.lerp(baseR, baseR * 0.42, t0) * (i === 0 ? 1.24 : 1.08);
    segPos.copy(p0).addScaledVector(segDir, 0.5);
    segQuat.setFromUnitVectors(upVec, segDir.normalize());
    segScale.set(rBot, len, rBot);
    segMat.compose(segPos, segQuat, segScale);
    trunkInst.setMatrixAt(i, segMat);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst);

  // Crown group placed at top tip of trunk so whole crown gently sways in breeze
  const top = segPoints[segCount];
  const crown = new THREE.Group();
  crown.name = 'PalmCrown';
  crown.position.copy(top);
  group.add(crown);

  const collarGeo = new THREE.SphereGeometry(baseR * 0.78, 12, 10);
  collarGeo.scale(1.0, 0.78, 1.0);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, crownMat);
  collar.name = 'CrownCollar';
  collar.position.y = 0.04;
  collar.castShadow = true;
  crown.add(collar);

  // Clustered coconuts under fronds as 1 InstancedMesh (N coconuts -> 1 draw call, 1 material!)
  if (coconutCount > 0) {
    const cocoGeo = new THREE.SphereGeometry(0.14, 9, 7);
    cocoGeo.scale(0.92, 1.08, 0.92);
    const cocoMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68, metalness: 0.02 });
    disposables.push(cocoGeo, cocoMat);
    const cocoInst = new THREE.InstancedMesh(cocoGeo, cocoMat, coconutCount);
    cocoInst.name = 'CoconutsInstanced';
    cocoInst.castShadow = true;
    const m4 = new THREE.Matrix4();
    const cTmp = new THREE.Color();
    for (let i = 0; i < coconutCount; i++) {
      const a = (i / Math.max(1, coconutCount)) * Math.PI * 2 + seededUnit(seed, i + 30) * 0.7;
      m4.makeTranslation(
        Math.cos(a) * (baseR * 0.68),
        -0.1 - seededUnit(seed, i + 40) * 0.08,
        Math.sin(a) * (baseR * 0.68)
      );
      cocoInst.setMatrixAt(i, m4);
      cTmp.set('#7a5328').offsetHSL(
        jitterValue(seed, 0.0, 0.02, i * 3 + 1),
        0,
        jitterValue(seed, 0.0, 0.07, i * 3 + 2)
      );
      cocoInst.setColorAt(i, cTmp);
    }
    cocoInst.instanceMatrix.needsUpdate = true;
    if (cocoInst.instanceColor) cocoInst.instanceColor.needsUpdate = true;
    crown.add(cocoInst);
  }

  // Sculpted arched fronds radiating around crown (two tiers for lush silhouette)
  const fronds: Array<{ pivot: THREE.Group; baseRx: number; baseRz: number; phase: number; amp: number }> = [];
  const mainFrondGeo = buildCurvedFrondGeo(height * 0.56, height * 0.24);
  const upperFrondGeo = buildCurvedFrondGeo(height * 0.42, height * 0.19);
  disposables.push(mainFrondGeo, upperFrondGeo);

  for (let i = 0; i < frondCount; i++) {
    const isUpper = i % 3 === 0;
    const az = (i / frondCount) * Math.PI * 2 + jitterValue(seed, 0, 0.18, i * 5 + 1);
    const pivot = new THREE.Group();
    pivot.name = `FrondPivot_${i}`;
    pivot.position.y = isUpper ? 0.18 : 0.08;
    pivot.rotation.y = az;
    const baseRx = isUpper ? -0.44 + jitterValue(seed, 0, 0.1, i * 5 + 2) : 0.12 + jitterValue(seed, 0, 0.16, i * 5 + 3);
    const baseRz = jitterValue(seed, 0, 0.12, i * 5 + 4);
    pivot.rotation.x = baseRx;
    pivot.rotation.z = baseRz;

    const leaf = new THREE.Mesh(isUpper ? upperFrondGeo : mainFrondGeo, frondMat);
    leaf.name = `FrondBlade_${i}`;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    crown.add(pivot);
    fronds.push({
      pivot,
      baseRx,
      baseRz,
      phase: seededUnit(seed, i * 11 + 7) * Math.PI * 2,
      amp: 0.055 + seededUnit(seed, i * 11 + 8) * 0.04,
    });
  }

  let windStrength = 1.0;
  const anchorProvider = createAnchorProvider({
    base: [0, 0, 0],
    crown: [top.x, top.y, top.z],
  });

  return {
    group,
    anchors: anchorProvider.anchors,
    getAnchor: anchorProvider.getAnchor,
    setState(state) {
      if (typeof state.wind === 'number') windStrength = Math.max(0, Math.min(2.5, state.wind));
    },
    update(t) {
      crown.rotation.z = Math.sin(t * 1.15 + seed * 0.3) * 0.025 * windStrength;
      crown.rotation.x = Math.cos(t * 0.85 + seed * 0.5) * 0.02 * windStrength;
      for (const f of fronds) {
        f.pivot.rotation.x = f.baseRx + Math.sin(t * 2.1 + f.phase) * f.amp * windStrength;
        f.pivot.rotation.z = f.baseRz + Math.cos(t * 1.55 + f.phase * 1.3) * f.amp * 0.55 * windStrength;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
    cam: { pos: [height * 0.88, height * 0.65, height * 1.15], target: [top.x * 0.5, height * 0.56, top.z * 0.5], fov: 42 },
  };
}
