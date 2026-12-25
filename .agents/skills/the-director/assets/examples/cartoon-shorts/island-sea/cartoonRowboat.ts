/**
 * Reusable Painted Wooden Rowboat Template (`prop_island_rowboat`).
 * Parametric curved lapstrake hull with flared gunwales, rub rail, 3 thwart benches,
 * brass oarlocks, 2 resting wooden oars, and an optional bow lantern (`setState`).
 * Local keel rests cleanly at y = 0; `waterlineY = 0.22` aligns hull draft in `Sea`.
 */
import * as THREE from 'three';
import { createAnchorProvider } from '../../../scene/assetContracts';
import { makeWoodPlankTexture } from './paintedTextures';

export interface RowboatHandle {
  group: THREE.Group;
  waterlineY: number;
  length: number;
  beam: number;
  anchors: Record<string, [number, number, number]>;
  getAnchor: (name: string) => [number, number, number];
  setState: (state: { lanternLit?: boolean; hullColor?: string }) => void;
  update: (t: number) => void;
  dispose: () => void;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number };
}

function buildHullShell(L: number, B: number, depth: number, thickness: number): {
  outer: THREE.BufferGeometry;
  inner: THREE.BufferGeometry;
  stripe: THREE.BufferGeometry;
  rail: THREE.BufferGeometry;
} {
  const stations = 20;
  const profiles = 8; // even so j = profiles/2 hits exact keel (y = 0.000)

  const widthAt = (u: number) => {
    // u in [-1 stern, +1 bow]; curved wider midship, pointed bow, slightly squared stern
    if (u >= 0) return (B * 0.5) * Math.pow(Math.max(0, 1 - u * u), 0.56);
    const t = -u;
    return (B * 0.5) * (0.58 + 0.42 * Math.sqrt(Math.max(0, 1 - t * t)));
  };
  const sheerY = (u: number) => depth + (u * u * 0.14) + (u > 0 ? u * 0.08 : 0);
  const keelY = (u: number) => Math.max(0, (Math.abs(u) - 0.52)) * 0.34;

  const makeSurface = (inset: number, flip: boolean, vMin = 0, vMax = 1) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i <= stations; i++) {
      const st = i / stations;
      const u = st * 2 - 1;
      const x = u * (L * 0.5);
      const hw = Math.max(0.015, widthAt(u) - inset);
      const ky = keelY(u) + inset * 0.45;
      const sy = sheerY(u);

      for (let j = 0; j <= profiles; j++) {
        const vt = j / profiles; // 0 = port sheer, 0.5 = keel, 1 = starboard sheer
        const s = Math.abs(vt * 2 - 1); // 0 keel -> 1 sheer
        const vv = vMin + (vMax - vMin) * s;
        const sideSign = vt < 0.5 ? -1 : 1;
        const z = sideSign * hw * Math.pow(vv, 0.62);
        const y = ky + (sy - ky) * Math.pow(vv, 1.48);
        pos.push(x, y, z);
        uv.push(st * 2, s);
      }
    }

    const row = profiles + 1;
    for (let i = 0; i < stations; i++) {
      for (let j = 0; j < profiles; j++) {
        const a = i * row + j;
        const b = a + 1;
        const c = (i + 1) * row + j;
        const d = c + 1;
        if (flip) idx.push(a, b, c, b, d, c);
        else idx.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };

  // Gunwale rub-rail curved strip around both sides
  const railPtsL: THREE.Vector3[] = [];
  const railPtsR: THREE.Vector3[] = [];
  for (let i = 0; i <= stations; i++) {
    const u = (i / stations) * 2 - 1;
    const x = u * (L * 0.5);
    const hw = Math.max(0.02, widthAt(u));
    const y = sheerY(u) + 0.015;
    railPtsL.push(new THREE.Vector3(x, y, -hw));
    railPtsR.push(new THREE.Vector3(x, y, hw));
  }
  const railPath = new THREE.CatmullRomCurve3([...railPtsL, ...railPtsR.reverse()], true);
  const rail = new THREE.TubeGeometry(railPath, 42, 0.036, 7, true);

  return {
    outer: makeSurface(0, false, 0, 1),
    inner: makeSurface(thickness, true, 0, 1),
    stripe: makeSurface(-0.018, false, 0.58, 0.88),
    rail,
  };
}

export function buildCartoonRowboat(
  opts: { hullColor?: string; stripeColor?: string; lanternLit?: boolean } = {}
): RowboatHandle {
  const L = 3.2;
  const B = 1.28;
  const depth = 0.52;
  const group = new THREE.Group();
  group.name = 'CartoonRowboat';

  const disposables: Array<{ dispose: () => void }> = [];
  const hullTex = makeWoodPlankTexture(opts.hullColor ?? '#fff0d4', { planks: 5, seed: 53 });
  const benchTex = makeWoodPlankTexture('#a86e42', { planks: 3, seed: 61 });
  disposables.push(hullTex, benchTex);

  const outerMat = new THREE.MeshStandardMaterial({
    map: hullTex,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: '#c99568',
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: opts.stripeColor ?? '#e2533e',
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#5c3b28',
    roughness: 0.78,
    metalness: 0.02,
  });
  const benchMat = new THREE.MeshStandardMaterial({
    map: benchTex,
    roughness: 0.8,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4a34a',
    roughness: 0.32,
    metalness: 0.78,
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe3a3',
    emissive: '#ffaa38',
    emissiveIntensity: opts.lanternLit ? 1.8 : 0.05,
    roughness: 0.25,
    metalness: 0.0,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#343a44',
    roughness: 0.55,
    metalness: 0.68,
  });
  disposables.push(outerMat, innerMat, stripeMat, trimMat, benchMat, brassMat, lanternGlassMat, ironMat);

  const { outer, inner, stripe, rail } = buildHullShell(L, B, depth, 0.055);
  disposables.push(outer, inner, stripe, rail);

  const outerMesh = new THREE.Mesh(outer, outerMat);
  outerMesh.name = 'HullOuter';
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  const innerMesh = new THREE.Mesh(inner, innerMat);
  innerMesh.name = 'HullInner';
  innerMesh.receiveShadow = true;
  group.add(innerMesh);

  const stripeMesh = new THREE.Mesh(stripe, stripeMat);
  stripeMesh.name = 'HullStripe';
  stripeMesh.castShadow = false;
  stripeMesh.receiveShadow = true;
  group.add(stripeMesh);

  const railMesh = new THREE.Mesh(rail, trimMat);
  railMesh.name = 'GunwaleRail';
  railMesh.castShadow = true;
  group.add(railMesh);

  // Squared painted wooden transom cap at stern (-X)
  const transomGeo = new THREE.BoxGeometry(0.08, depth * 0.9, B * 0.62);
  disposables.push(transomGeo);
  const transom = new THREE.Mesh(transomGeo, stripeMat);
  transom.name = 'SternTransom';
  transom.position.set(-L * 0.49, depth * 0.66, 0);
  transom.castShadow = true;
  group.add(transom);

  // Interior bottom duckboard slats
  for (let i = -2; i <= 2; i++) {
    const slatGeo = new THREE.BoxGeometry(L * 0.64, 0.028, 0.11);
    disposables.push(slatGeo);
    const slat = new THREE.Mesh(slatGeo, benchMat);
    slat.name = `FloorSlat_${i + 2}`;
    slat.position.set(-0.08, 0.11, i * 0.13);
    slat.receiveShadow = true;
    group.add(slat);
  }

  // Three thwart benches
  const benchSpecs: Array<[number, number, number]> = [
    [-0.95, 0.88, 0.44],
    [0.0, 1.12, 0.46],
    [0.82, 0.84, 0.48],
  ];
  benchSpecs.forEach(([bx, bw, by], idx) => {
    const bGeo = new THREE.BoxGeometry(0.28, 0.045, bw);
    disposables.push(bGeo);
    const bench = new THREE.Mesh(bGeo, benchMat);
    bench.name = `ThwartBench_${idx}`;
    bench.position.set(bx, by, 0);
    bench.castShadow = true;
    bench.receiveShadow = true;
    group.add(bench);
  });

  // Two resting wooden oars with painted coral blades
  const shaftGeo = new THREE.CylinderGeometry(0.024, 0.028, 1.85, 8);
  const bladeGeo = new THREE.BoxGeometry(0.024, 0.42, 0.13);
  disposables.push(shaftGeo, bladeGeo);
  for (const side of [-1, 1]) {
    const oar = new THREE.Group();
    oar.name = side < 0 ? 'PortOar' : 'StarboardOar';
    oar.position.set(-0.1, 0.56, side * 0.36);
    oar.rotation.set(0, side * 0.12, Math.PI / 2 - 0.08);
    const shaft = new THREE.Mesh(shaftGeo, benchMat);
    shaft.castShadow = true;
    const blade = new THREE.Mesh(bladeGeo, stripeMat);
    blade.position.y = 0.88;
    blade.castShadow = true;
    oar.add(shaft, blade);
    group.add(oar);

    // Brass oarlock pin on gunwale
    const lockGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8);
    disposables.push(lockGeo);
    const lock = new THREE.Mesh(lockGeo, brassMat);
    lock.position.set(0.06, depth + 0.05, side * (B * 0.49));
    group.add(lock);
  }

  // Tiny bow brass ring + short iron hook holding warm bow lantern
  const bowPostGeo = new THREE.CylinderGeometry(0.024, 0.03, 0.46, 8);
  disposables.push(bowPostGeo);
  const bowPost = new THREE.Mesh(bowPostGeo, ironMat);
  bowPost.name = 'BowLanternPost';
  bowPost.position.set(L * 0.44, depth + 0.35, 0);
  bowPost.rotation.z = -0.18;
  bowPost.castShadow = true;
  group.add(bowPost);

  const lanternGroup = new THREE.Group();
  lanternGroup.name = 'BowLantern';
  lanternGroup.position.set(L * 0.49, depth + 0.46, 0);
  const capGeo = new THREE.ConeGeometry(0.09, 0.07, 6);
  const coreGeo = new THREE.CylinderGeometry(0.052, 0.048, 0.1, 6);
  const baseGeo = new THREE.CylinderGeometry(0.065, 0.07, 0.03, 6);
  disposables.push(capGeo, coreGeo, baseGeo);
  const cap = new THREE.Mesh(capGeo, ironMat);
  cap.position.y = 0.08;
  const core = new THREE.Mesh(coreGeo, lanternGlassMat);
  const base = new THREE.Mesh(baseGeo, ironMat);
  base.position.y = -0.06;
  lanternGroup.add(cap, core, base);
  group.add(lanternGroup);

  let lit = Boolean(opts.lanternLit);
  const anchors = createAnchorProvider({
    base: [0, 0, 0],
    bowCleat: [L * 0.48, depth + 0.18, 0],
    lantern: [L * 0.49, depth + 0.46, 0],
  });

  return {
    group,
    waterlineY: 0.22,
    length: L,
    beam: B,
    anchors: anchors.anchors,
    getAnchor: anchors.getAnchor,
    setState(state) {
      if (typeof state.lanternLit === 'boolean') {
        lit = state.lanternLit;
        lanternGlassMat.emissiveIntensity = lit ? 1.85 : 0.05;
      }
      if (typeof state.hullColor === 'string') {
        outerMat.color.set(state.hullColor);
      }
    },
    update(t) {
      lanternGroup.rotation.z = Math.sin(t * 2.4) * 0.06;
      if (lit) {
        lanternGlassMat.emissiveIntensity = 1.78 + Math.sin(t * 8.1) * 0.07; // ±4% gentle flame pulse
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
    cam: { pos: [3.8, 2.3, 4.4], target: [0, 0.35, 0], fov: 40 },
  };
}
