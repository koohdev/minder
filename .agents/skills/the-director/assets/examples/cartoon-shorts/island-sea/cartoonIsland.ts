/**
 * Reusable Hero Little Cartoon Island (`prop_cartoon_island`).
 *
 * Exports deterministic `getIslandHeight(x, z)` matching the shoreline perturbation
 * in `src/fx/sea.ts` so waves, turquoise shallows, surf rings, shack stilts,
 * dock pilings, palms, rocks, campfire stones, shells, and bushes all seat flush
 * with zero floating gaps.
 */
import * as THREE from 'three';
import { createAnchorProvider, jitterValue, seededUnit } from '../../../scene/assetContracts';
import {
  makeFlameTexture,
  makeHarborSignTexture,
  makePainterlyGrainTexture,
  makeStripedTexture,
  makeWoodPlankTexture,
} from './paintedTextures';
import { buildCartoonPalm, type PalmHandle } from './cartoonPalm';

export const ISLAND_ZONE = { cx: 0, cz: 0, rx: 5.4, rz: 4.5 };

/** Exact coastline distance factor matching `src/fx/sea.ts` surf shader. */
export function getIslandCoastDist(x: number, z: number): number {
  const dx = (x - ISLAND_ZONE.cx) / ISLAND_ZONE.rx;
  const dz = (z - ISLAND_ZONE.cz) / ISLAND_ZONE.rz;
  const ang = Math.atan2(dz, dx);
  const perturb =
    0.07 * Math.sin(ang * 3.0 + 0.6) +
    0.05 * Math.cos(ang * 5.0 - 0.8) +
    0.03 * Math.sin(ang * 2.0 + 1.9);
  return Math.hypot(dx, dz) - perturb;
}

/** Smooth deterministic terrain elevation in metres (calm sea = 0.0). */
export function getIslandHeight(x: number, z: number): number {
  const ed = getIslandCoastDist(x, z);
  // Subtle sandy beach mound sloping down smoothly into seabed
  const beachT = THREE.MathUtils.clamp((1.0 - ed) / 0.96, -0.8, 1.0);
  let h = beachT >= 0
    ? Math.pow(beachT, 0.72) * 0.92
    : -Math.pow(-beachT / 0.8, 1.25) * 1.75;

  // Raised coastal sandstone bluff + grassy terrace on back-left (-X, -Z)
  const bx = (x + 1.55) / 2.9;
  const bz = (z + 1.05) / 2.45;
  const bDist = Math.hypot(bx, bz);
  if (bDist < 1.35) {
    const t = THREE.MathUtils.clamp(1.0 - bDist / 1.35, 0, 1);
    // Flat-ish plateau crest for cozy shack foundation
    const plateau = Math.min(1.0, Math.pow(t, 0.85) * 1.38);
    const smooth = plateau * plateau * (3 - 2 * plateau);
    h += smooth * 1.72;
  }

  // Gentle secondary sandy knoll on back-right for framing the hero palm
  const kx = (x - 1.75) / 1.95;
  const kz = (z + 1.45) / 1.8;
  const kDist = Math.hypot(kx, kz);
  if (kDist < 1.2) {
    const t = THREE.MathUtils.clamp(1.0 - kDist / 1.2, 0, 1);
    h += t * t * (3 - 2 * t) * 0.68;
  }

  // Gentle organic sand ripples & sculpting variation
  h += (Math.sin(x * 0.85 + 0.4) * Math.cos(z * 0.92 - 0.3)) * 0.06 * THREE.MathUtils.clamp(1.2 - ed, 0, 1);
  return h;
}

export interface IslandState {
  showWaterCollar?: boolean;
  nightGlow?: number; // 0..2.5 intensity multiplier for lantern/window/campfire
  campfireOn?: boolean;
  wind?: number;
  signText?: string; // 1–4 word painted dock sign (defaults to 'COVE')
}

export interface IslandHandle {
  group: THREE.Group;
  anchors: Record<string, [number, number, number]>;
  getAnchor: (name: string) => [number, number, number];
  setState: (partial: IslandState) => void;
  update: (t: number) => void;
  dispose: () => void;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number };
}

function buildIslandTerrainMesh(grainTex: THREE.CanvasTexture): {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  rawHeights: Float32Array;
} {
  const rings = 30;
  const segs = 68;
  const maxR = 1.42; // normalized ellipse radius extending cleanly under water

  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  const cDeepSand = new THREE.Color('#3b8a99');
  const cWetSand = new THREE.Color('#b68c5c');
  const cDrySand = new THREE.Color('#f0cf90');
  const cSunSand = new THREE.Color('#f7dfa8');
  const cRock = new THREE.Color('#8e6e60');
  const cRockShade = new THREE.Color('#6a4b52'); // warm plum-tinted cliff shadow tone
  const cGrassMid = new THREE.Color('#4f9e3e');
  const cGrassLit = new THREE.Color('#74c24a');
  const tmp = new THREE.Color();

  for (let i = 0; i <= rings; i++) {
    const rt = i / rings;
    const rn = rt * maxR;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * rn * ISLAND_ZONE.rx;
      const z = Math.sin(a) * rn * ISLAND_ZONE.rz;
      const y = getIslandHeight(x, z);
      pos.push(x, y, z);
      uv.push(x * 0.28 + 0.5, z * 0.28 + 0.5);

      // Compute approximate slope via tiny finite difference for rock cliff strata vs grass cap
      const hx = getIslandHeight(x + 0.18, z);
      const hz = getIslandHeight(x, z + 0.18);
      const slope = Math.hypot(hx - y, hz - y) / 0.18;

      if (y < -0.2) {
        tmp.copy(cDeepSand).lerp(cWetSand, THREE.MathUtils.clamp((y + 1.4) / 1.2, 0, 1));
      } else if (y < 0.18) {
        tmp.copy(cWetSand).lerp(cDrySand, THREE.MathUtils.clamp((y + 0.2) / 0.38, 0, 1));
      } else if (y < 1.15) {
        const sunMix = THREE.MathUtils.clamp((y - 0.18) / 0.9, 0, 1);
        tmp.copy(cDrySand).lerp(cSunSand, sunMix * 0.55);
        // Subtle lush grassy edge wrapping the secondary right knoll too
        const knollGrass = Math.hypot((x - 1.75) / 1.65, (z + 1.45) / 1.45);
        if (knollGrass < 0.95 && y > 0.72) {
          tmp.lerp(cGrassMid, THREE.MathUtils.clamp((0.95 - knollGrass) * 2.2, 0, 1));
        }
      } else {
        const steep = THREE.MathUtils.clamp((slope - 0.38) / 0.48, 0, 1);
        const bluffGrass = THREE.MathUtils.clamp((y - 1.48) / 0.48, 0, 1);
        const grassVar = cGrassMid.clone().lerp(cGrassLit, 0.35 + 0.45 * Math.sin(x * 1.4 + z * 1.1));
        const rockVar = cRock.clone().lerp(cRockShade, THREE.MathUtils.clamp((y - 1.0) * 0.15 + (0.5 - 0.5 * Math.sin(x * 2.1 - z * 1.7)) * 0.4, 0, 1));
        tmp.copy(rockVar).lerp(grassVar, Math.max(0, bluffGrass * (1 - steep * 0.85)));
      }

      // Deterministic subtle painterly value jitter
      const jit = (seededUnit(17, i * 101 + j) - 0.5) * 0.05;
      tmp.offsetHSL(jit * 0.25, 0, jit);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const row = segs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = (i + 1) * row + j;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: grainTex,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'IslandTerrain';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const rawHeights = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) rawHeights[i] = posAttr.getY(i);
  return { mesh, geo, mat, rawHeights };
}

function buildStylizedBoulderGeo(seed: number, radius: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      0.86 +
      0.16 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 - seed * 0.7) +
      0.08 * Math.sin(v.y * 4.5 + seed * 1.3);
    v.multiplyScalar(n);
    if (v.y < 0) v.y *= 0.65; // flattish seated bottom
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFernCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  seed: number,
  mat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
) {
  const grp = new THREE.Group();
  grp.position.set(x, y - 0.03, z);
  const leafCount = 7;
  const leafGeo = new THREE.ConeGeometry(0.16 * scale, 0.72 * scale, 4, 2);
  leafGeo.scale(1.0, 1.0, 0.28);
  leafGeo.translate(0, 0.36 * scale, 0);
  disposables.push(leafGeo);

  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2 + seededUnit(seed, i) * 0.5;
    const leaf = new THREE.Mesh(leafGeo, mat);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.62 + seededUnit(seed, i + 9) * 0.38;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    grp.add(leaf);
  }
  parent.add(grp);
}

function buildStarfish(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  colorHex: string,
  disposables: Array<{ dispose: () => void }>
) {
  const grp = new THREE.Group();
  grp.position.set(x, y + 0.025, z);
  grp.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72, metalness: 0.0 });
  const armGeo = new THREE.ConeGeometry(0.055, 0.24, 6);
  armGeo.scale(1, 1, 0.45);
  armGeo.rotateX(Math.PI / 2);
  armGeo.translate(0, 0, 0.1);
  disposables.push(mat, armGeo);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Mesh(armGeo, mat);
    arm.rotation.y = (i / 5) * Math.PI * 2;
    grp.add(arm);
  }
  parent.add(grp);
}

export function buildCartoonIsland(initialState: IslandState = {}): IslandHandle {
  const root = new THREE.Group();
  root.name = 'CartoonIslandRoot';

  const content = new THREE.Group();
  content.name = 'CartoonIsland';
  root.add(content);

  const disposables: Array<{ dispose: () => void }> = [];
  const palms: PalmHandle[] = [];

  // Shared painted textures
  const grainTex = makePainterlyGrainTexture(19);
  const shackWallTex = makeWoodPlankTexture('#4a8ea3', { planks: 5, seed: 101, horizontal: true });
  const deckWoodTex = makeWoodPlankTexture('#9a6941', { planks: 4, seed: 113, horizontal: true });
  const darkWoodTex = makeWoodPlankTexture('#66432b', { planks: 4, seed: 127, horizontal: false });
  const awningTex = makeStripedTexture('#e65840', '#fff4df', 7);
  const signTex = makeHarborSignTexture(initialState.signText ?? 'COVE');
  const flameTex = makeFlameTexture();
  disposables.push(grainTex, shackWallTex, deckWoodTex, darkWoodTex, awningTex, signTex, flameTex);

  // 1. Sculpted terrain mound
  const terrain = buildIslandTerrainMesh(grainTex);
  disposables.push(terrain.geo, terrain.mat);
  content.add(terrain.mesh);

  // 2. Standalone cutaway water collar for Studio Objects tab preview (hidden in live Sea world)
  const collarGroup = new THREE.Group();
  collarGroup.name = 'CutawayWaterCollar';
  const waterDiscGeo = new THREE.CylinderGeometry(7.2, 6.75, 0.44, 48);
  const waterDiscMat = new THREE.MeshStandardMaterial({
    color: '#22a8ba',
    roughness: 0.25,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const foamRingGeo = new THREE.TorusGeometry(5.15, 0.14, 10, 48);
  foamRingGeo.scale(1.06, 0.88, 0.55);
  foamRingGeo.rotateX(Math.PI / 2);
  const foamRingMat = new THREE.MeshStandardMaterial({
    color: '#f5fbff',
    roughness: 0.55,
    metalness: 0.0,
  });
  const seabedGeo = new THREE.CylinderGeometry(6.75, 6.3, 0.18, 48);
  const seabedMat = new THREE.MeshStandardMaterial({
    color: '#244f66',
    roughness: 0.92,
    metalness: 0.0,
  });
  disposables.push(waterDiscGeo, waterDiscMat, foamRingGeo, foamRingMat, seabedGeo, seabedMat);

  const seabed = new THREE.Mesh(seabedGeo, seabedMat);
  seabed.position.y = -0.52;
  seabed.receiveShadow = true;
  const waterDisc = new THREE.Mesh(waterDiscGeo, waterDiscMat);
  waterDisc.position.y = -0.22;
  waterDisc.receiveShadow = true;
  const foamRing = new THREE.Mesh(foamRingGeo, foamRingMat);
  foamRing.position.set(0.05, 0.02, 0.05);
  collarGroup.add(seabed, waterDisc, foamRing);
  content.add(collarGroup);

  // 3. Shared materials for props
  const woodMat = new THREE.MeshStandardMaterial({ map: deckWoodTex, roughness: 0.84, metalness: 0.0 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.88, metalness: 0.0 });
  const shackWallMat = new THREE.MeshStandardMaterial({ map: shackWallTex, roughness: 0.78, metalness: 0.0 });
  const creamTrimMat = new THREE.MeshStandardMaterial({ color: '#f7ebd2', roughness: 0.72, metalness: 0.0 });
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#373d4a', roughness: 0.52, metalness: 0.72 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#cfb07a', roughness: 0.92, metalness: 0.0 });
  const coralMat = new THREE.MeshStandardMaterial({ color: '#e5523d', roughness: 0.65, metalness: 0.02 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#8f7d74', roughness: 0.92, metalness: 0.0 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: '#4ea13b', roughness: 0.76, metalness: 0.0 });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe6ad',
    emissive: '#ffaa3d',
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.0,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffebb5',
    emissive: '#ffae3b',
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.0,
  });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: '#fff4dc',
    emissiveMap: signTex,
    emissiveIntensity: 0.16,
    roughness: 0.68,
    metalness: 0.0,
  });
  disposables.push(
    woodMat,
    darkWoodMat,
    shackWallMat,
    creamTrimMat,
    awningMat,
    ironMat,
    ropeMat,
    coralMat,
    stoneMat,
    foliageMat,
    windowGlowMat,
    lanternGlowMat,
    signFaceMat
  );

  // 4. Cozy Fisherman's Beach Shack perched on the grassy bluff
  const shackX = -1.45;
  const shackZ = -0.95;
  const shackGround = getIslandHeight(shackX, shackZ);
  const deckY = shackGround + 0.36;
  const shack = new THREE.Group();
  shack.name = 'BeachShack';
  shack.position.set(shackX, 0, shackZ);
  shack.rotation.y = 0.34;
  content.add(shack);

  // Timber stilts reaching well below sloping hilltop so zero gaps appear from any angle
  const stiltGeo = new THREE.CylinderGeometry(0.085, 0.1, 1.9, 8);
  disposables.push(stiltGeo);
  const stiltCoords: Array<[number, number]> = [
    [-0.92, -0.78], [0.92, -0.78], [-0.92, 0.88], [0.92, 0.88],
    [-0.92, 0.1], [0.92, 0.1],
  ];
  stiltCoords.forEach(([sx, sz], idx) => {
    const stilt = new THREE.Mesh(stiltGeo, darkWoodMat);
    stilt.name = `ShackStilt_${idx}`;
    stilt.position.set(sx, deckY - 0.92, sz);
    stilt.castShadow = true;
    stilt.receiveShadow = true;
    shack.add(stilt);
  });

  // Porch deck + wooden step
  const deckGeo = new THREE.BoxGeometry(2.25, 0.14, 2.05);
  const stepGeo = new THREE.BoxGeometry(0.86, 0.1, 0.34);
  disposables.push(deckGeo, stepGeo);
  const shackDeck = new THREE.Mesh(deckGeo, woodMat);
  shackDeck.name = 'ShackDeck';
  shackDeck.position.set(0, deckY, 0.06);
  shackDeck.castShadow = true;
  shackDeck.receiveShadow = true;
  shack.add(shackDeck);

  const step = new THREE.Mesh(stepGeo, woodMat);
  step.position.set(0, deckY - 0.18, 1.18);
  step.castShadow = true;
  shack.add(step);

  // Painted coastal blue plank cabin body + cream corner trims
  const bodyH = 1.48;
  const bodyGeo = new THREE.BoxGeometry(1.76, bodyH, 1.38);
  const postTrimGeo = new THREE.BoxGeometry(0.11, bodyH + 0.04, 0.11);
  disposables.push(bodyGeo, postTrimGeo);
  const body = new THREE.Mesh(bodyGeo, shackWallMat);
  body.name = 'ShackBody';
  body.position.set(0, deckY + 0.07 + bodyH * 0.5, -0.18);
  body.castShadow = true;
  body.receiveShadow = true;
  shack.add(body);

  for (const cx of [-0.88, 0.88]) {
    for (const cz of [-0.87, 0.51]) {
      const trim = new THREE.Mesh(postTrimGeo, creamTrimMat);
      trim.position.set(cx, deckY + 0.07 + bodyH * 0.5, cz);
      trim.castShadow = true;
      shack.add(trim);
    }
  }

  // Plank door + warm glowing paned window
  const doorGeo = new THREE.BoxGeometry(0.56, 1.06, 0.08);
  const frameGeo = new THREE.BoxGeometry(0.66, 1.12, 0.05);
  const winFrameGeo = new THREE.BoxGeometry(0.52, 0.48, 0.08);
  const winPaneGeo = new THREE.BoxGeometry(0.4, 0.36, 0.09);
  disposables.push(doorGeo, frameGeo, winFrameGeo, winPaneGeo);

  const doorFrame = new THREE.Mesh(frameGeo, creamTrimMat);
  doorFrame.position.set(-0.34, deckY + 0.63, 0.52);
  const door = new THREE.Mesh(doorGeo, darkWoodMat);
  door.position.set(-0.34, deckY + 0.6, 0.53);
  const winFrame = new THREE.Mesh(winFrameGeo, creamTrimMat);
  winFrame.position.set(0.42, deckY + 0.88, 0.52);
  const winPane = new THREE.Mesh(winPaneGeo, windowGlowMat);
  winPane.name = 'ShackWindow';
  winPane.position.set(0.42, deckY + 0.88, 0.525);
  // Cross muntin bars
  const mBarHGeo = new THREE.BoxGeometry(0.42, 0.035, 0.11);
  const mBarVGeo = new THREE.BoxGeometry(0.035, 0.38, 0.11);
  disposables.push(mBarHGeo, mBarVGeo);
  const mBarH = new THREE.Mesh(mBarHGeo, creamTrimMat);
  mBarH.position.set(0.42, deckY + 0.88, 0.53);
  const mBarV = new THREE.Mesh(mBarVGeo, creamTrimMat);
  mBarV.position.set(0.42, deckY + 0.88, 0.53);
  shack.add(doorFrame, door, winFrame, winPane, mBarH, mBarV);

  // Side window looking toward open sea
  const sideWinFrame = new THREE.Mesh(winFrameGeo, creamTrimMat);
  sideWinFrame.rotation.y = Math.PI / 2;
  sideWinFrame.position.set(0.89, deckY + 0.88, -0.18);
  const sideWinPane = new THREE.Mesh(winPaneGeo, windowGlowMat);
  sideWinPane.rotation.y = Math.PI / 2;
  sideWinPane.position.set(0.895, deckY + 0.88, -0.18);
  shack.add(sideWinFrame, sideWinPane);

  // Slightly quirky sloped striped awning roof overhanging the porch
  const roofGeo = new THREE.BoxGeometry(2.42, 0.14, 2.28);
  const ridgeGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8);
  ridgeGeo.rotateZ(Math.PI / 2);
  disposables.push(roofGeo, ridgeGeo);
  const roof = new THREE.Mesh(roofGeo, awningMat);
  roof.name = 'ShackRoof';
  roof.position.set(0, deckY + 1.66, 0.02);
  roof.rotation.x = 0.2;
  roof.rotation.z = -0.04; // whimsical cartoon tilt
  roof.castShadow = true;
  roof.receiveShadow = true;
  shack.add(roof);

  const ridge = new THREE.Mesh(ridgeGeo, darkWoodMat);
  ridge.position.set(0, deckY + 1.9, -0.96);
  ridge.rotation.z = -0.04;
  shack.add(ridge);

  // Front porch support posts under awning
  const porchPostGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.46, 8);
  disposables.push(porchPostGeo);
  for (const px of [-0.94, 0.94]) {
    const pp = new THREE.Mesh(porchPostGeo, creamTrimMat);
    pp.position.set(px, deckY + 0.78, 0.96);
    pp.castShadow = true;
    shack.add(pp);
  }

  // Cheerful red & cream life ring buoy hanging on shack front-right wall
  const ringGeo = new THREE.TorusGeometry(0.24, 0.072, 10, 22);
  const bandGeo = new THREE.TorusGeometry(0.24, 0.076, 8, 6, 0.52);
  disposables.push(ringGeo, bandGeo);
  const lifeRing = new THREE.Group();
  lifeRing.name = 'LifeRing';
  lifeRing.position.set(0.95, deckY + 0.78, 0.22);
  lifeRing.rotation.y = Math.PI / 2;
  const ringBase = new THREE.Mesh(ringGeo, creamTrimMat);
  ringBase.castShadow = true;
  lifeRing.add(ringBase);
  for (let b = 0; b < 4; b++) {
    const band = new THREE.Mesh(bandGeo, coralMat);
    band.rotation.z = (b / 4) * Math.PI * 2;
    lifeRing.add(band);
  }
  shack.add(lifeRing);

  // 5. Weathered Wooden Dock / Jetty extending into the front-right cove
  const dock = new THREE.Group();
  dock.name = 'WoodenDock';
  const dockX = 1.65;
  const dockY = 0.62;
  const dockStartZ = 2.05;
  const dockEndZ = 6.2;
  const dockW = 1.56;
  content.add(dock);

  // Two side longitudinal stringer beams
  const dockLen = dockEndZ - dockStartZ;
  const stringerGeo = new THREE.BoxGeometry(0.14, 0.16, dockLen);
  disposables.push(stringerGeo);
  for (const sx of [-dockW * 0.4, dockW * 0.4]) {
    const beam = new THREE.Mesh(stringerGeo, darkWoodMat);
    beam.position.set(dockX + sx, dockY - 0.12, (dockStartZ + dockEndZ) * 0.5);
    beam.castShadow = true;
    beam.receiveShadow = true;
    dock.add(beam);
  }

  // Individual jittered planks batched into 1 InstancedMesh (15 draw calls/mats -> 1!)
  const plankCount = 15;
  const plankGeo = new THREE.BoxGeometry(dockW, 0.068, 0.225);
  const plankInstMat = new THREE.MeshStandardMaterial({ map: deckWoodTex, roughness: 0.84, metalness: 0.0 });
  disposables.push(plankGeo, plankInstMat);
  const plankInst = new THREE.InstancedMesh(plankGeo, plankInstMat, plankCount);
  plankInst.name = 'DockPlanksInstanced';
  plankInst.castShadow = true;
  plankInst.receiveShadow = true;
  const dObj = new THREE.Object3D();
  const dCol = new THREE.Color();
  for (let i = 0; i < plankCount; i++) {
    const pz = dockStartZ + (i + 0.5) * (dockLen / plankCount);
    dObj.position.set(
      dockX + jitterValue(301, 0, 0.035, i * 5),
      dockY + jitterValue(301, 0, 0.012, i * 5 + 1),
      pz
    );
    dObj.rotation.set(0, jitterValue(301, 0, 0.035, i * 5 + 2), jitterValue(301, 0, 0.02, i * 5 + 3));
    dObj.scale.set(1, 1, 1);
    dObj.updateMatrix();
    plankInst.setMatrixAt(i, dObj.matrix);
    dCol.set('#ffffff').offsetHSL(
      jitterValue(301, 0, 0.015, i * 3),
      0,
      jitterValue(301, 0, 0.07, i * 3 + 1)
    );
    plankInst.setColorAt(i, dCol);
  }
  plankInst.instanceMatrix.needsUpdate = true;
  if (plankInst.instanceColor) plankInst.instanceColor.needsUpdate = true;
  dock.add(plankInst);

  // Sturdy barnacle-dusted dock pilings (dynamically trimmed in standalone cutaway mode so minY === 0.000)
  const pilingGeo = new THREE.CylinderGeometry(0.11, 0.135, 3.1, 10);
  const ropeWrapGeo = new THREE.TorusGeometry(0.125, 0.026, 7, 14);
  ropeWrapGeo.rotateX(Math.PI / 2);
  disposables.push(pilingGeo, ropeWrapGeo);

  const pilings: Array<{ mesh: THREE.Mesh; topY: number }> = [];
  const wrapMatrices: THREE.Matrix4[] = [];
  const pilingZ = [2.4, 3.9, 5.25, 6.08];
  pilingZ.forEach((pz, zi) => {
    for (const side of [-1, 1]) {
      const px = dockX + side * (dockW * 0.48);
      const isCorner = zi === pilingZ.length - 1;
      const topExtra = isCorner ? 0.34 : 0.18 + seededUnit(409, zi * 3 + side) * 0.14;
      const piling = new THREE.Mesh(pilingGeo, darkWoodMat);
      piling.name = `DockPiling_${zi}_${side > 0 ? 'R' : 'L'}`;
      const topY = dockY + topExtra;
      piling.position.set(px, topY - 1.55, pz);
      piling.rotation.z = jitterValue(409, 0, 0.035, zi * 7 + side);
      piling.castShadow = true;
      piling.receiveShadow = true;
      dock.add(piling);
      pilings.push({ mesh: piling, topY });

      if (isCorner) {
        for (let r = 0; r < 3; r++) {
          dObj.position.set(px, dockY + 0.1 + r * 0.048, pz);
          dObj.rotation.set(0, 0, 0);
          dObj.scale.set(1, 1, 1);
          dObj.updateMatrix();
          wrapMatrices.push(dObj.matrix.clone());
        }
      }
    }
  });
  if (wrapMatrices.length > 0) {
    const wrapInst = new THREE.InstancedMesh(ropeWrapGeo, ropeMat, wrapMatrices.length);
    wrapInst.name = 'DockRopeWrapsInstanced';
    wrapMatrices.forEach((m, i) => wrapInst.setMatrixAt(i, m));
    wrapInst.instanceMatrix.needsUpdate = true;
    dock.add(wrapInst);
  }

  // Coiled rope on dock near mooring bollard
  const coilGeo = new THREE.TorusGeometry(0.22, 0.035, 7, 20);
  coilGeo.rotateX(Math.PI / 2);
  disposables.push(coilGeo);
  for (let c = 0; c < 2; c++) {
    const coil = new THREE.Mesh(coilGeo, ropeMat);
    coil.position.set(dockX - 0.36, dockY + 0.055 + c * 0.038, 5.55);
    coil.scale.setScalar(1 - c * 0.24);
    coil.castShadow = true;
    dock.add(coil);
  }

  // Harbor Lantern Post at end right corner of dock
  const lampX = dockX + dockW * 0.48;
  const lampZ = 5.75;
  const lampPostGeo = new THREE.CylinderGeometry(0.05, 0.068, 2.25, 8);
  const armGeo = new THREE.BoxGeometry(0.46, 0.055, 0.055);
  const lanCapGeo = new THREE.ConeGeometry(0.16, 0.12, 6);
  const lanGlassGeo = new THREE.CylinderGeometry(0.095, 0.088, 0.22, 6);
  const lanBaseGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.05, 6);
  disposables.push(lampPostGeo, armGeo, lanCapGeo, lanGlassGeo, lanBaseGeo);

  const lampPost = new THREE.Mesh(lampPostGeo, darkWoodMat);
  lampPost.name = 'HarborLampPost';
  lampPost.position.set(lampX, dockY + 1.1, lampZ);
  lampPost.castShadow = true;
  dock.add(lampPost);

  const arm = new THREE.Mesh(armGeo, ironMat);
  arm.position.set(lampX - 0.2, dockY + 2.15, lampZ);
  arm.castShadow = true;
  dock.add(arm);

  const lanternHead = new THREE.Group();
  lanternHead.name = 'HarborLantern';
  lanternHead.position.set(lampX - 0.38, dockY + 1.92, lampZ);
  const lCap = new THREE.Mesh(lanCapGeo, ironMat);
  lCap.position.y = 0.15;
  const lGlass = new THREE.Mesh(lanGlassGeo, lanternGlowMat);
  const lBase = new THREE.Mesh(lanBaseGeo, ironMat);
  lBase.position.y = -0.13;
  lanternHead.add(lCap, lGlass, lBase);
  dock.add(lanternHead);

  // Short bold English wooden sign ("COVE") mounted on dock left post
  const signPostGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.45, 8);
  const signBoardGeo = new THREE.BoxGeometry(1.16, 0.44, 0.07);
  disposables.push(signPostGeo, signBoardGeo);

  const signPost = new THREE.Mesh(signPostGeo, darkWoodMat);
  signPost.position.set(dockX - 0.72, dockY + 0.68, 4.92);
  signPost.castShadow = true;
  dock.add(signPost);

  const signBoard = new THREE.Mesh(signBoardGeo, [
    darkWoodMat,
    darkWoodMat,
    darkWoodMat,
    darkWoodMat,
    signFaceMat,
    darkWoodMat,
  ]);
  signBoard.name = 'CoveSign';
  signBoard.position.set(dockX - 0.72, dockY + 1.24, 4.96);
  signBoard.rotation.y = 0.24;
  signBoard.rotation.z = -0.04;
  signBoard.castShadow = true;
  dock.add(signBoard);

  // 6. Beach Campfire Ring & Supply Crate/Barrel Cluster
  const fireX = -0.2;
  const fireZ = 1.95;
  const fireY = getIslandHeight(fireX, fireZ);
  const fireGroup = new THREE.Group();
  fireGroup.name = 'BeachCampfire';
  fireGroup.position.set(fireX, fireY, fireZ);
  content.add(fireGroup);

  const stoneGeo = buildStylizedBoulderGeo(511, 0.16);
  disposables.push(stoneGeo);
  const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, 8);
  stoneInst.name = 'CampfireStonesInstanced';
  stoneInst.receiveShadow = true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + jitterValue(511, 0, 0.12, i);
    const sx = fireX + Math.cos(a) * 0.46;
    const sz = fireZ + Math.sin(a) * 0.46;
    const sy = getIslandHeight(sx, sz);
    dObj.position.set(sx - fireX, sy - fireY + 0.04, sz - fireZ);
    dObj.rotation.set(0, a, 0);
    dObj.scale.setScalar(0.85 + seededUnit(511, i + 20) * 0.3);
    dObj.updateMatrix();
    stoneInst.setMatrixAt(i, dObj.matrix);
  }
  stoneInst.instanceMatrix.needsUpdate = true;
  fireGroup.add(stoneInst);

  const logGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.72, 7);
  const charMat = new THREE.MeshStandardMaterial({ color: '#3b2c26', roughness: 0.96, metalness: 0.0 });
  disposables.push(logGeo, charMat);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(logGeo, charMat);
    log.rotation.z = Math.PI / 2 - 0.32;
    log.rotation.y = (i / 3) * Math.PI * 2 + 0.4;
    log.position.y = 0.08;
    log.castShadow = true;
    fireGroup.add(log);
  }

  // Stylized crossed cel-banded cartoon flame cards + warm glowing ember mound
  const emberGeo = new THREE.SphereGeometry(0.24, 10, 6);
  emberGeo.scale(1, 0.3, 1);
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ff6624',
    emissive: '#ff4f14',
    emissiveIntensity: 1.5,
    roughness: 0.6,
  });
  const flameCardGeo = new THREE.PlaneGeometry(0.54, 0.78);
  flameCardGeo.translate(0, 0.34, 0);
  const flameCardMat = new THREE.MeshBasicMaterial({
    map: flameTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(emberGeo, emberMat, flameCardGeo, flameCardMat);

  const emberMound = new THREE.Mesh(emberGeo, emberMat);
  emberMound.position.y = 0.03;
  fireGroup.add(emberMound);

  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(flameCardGeo, flameCardMat);
    f.name = `CampFlame_${i}`;
    f.position.y = 0.06;
    f.rotation.y = (i * Math.PI) / 2 + 0.35;
    fireGroup.add(f);
    flames.push(f);
  }

  // Wooden supply crate & striped barrel nestled near dock entrance
  const crateX = 0.48;
  const crateZ = 0.95;
  const crateY = getIslandHeight(crateX, crateZ);
  const crateGeo = new THREE.BoxGeometry(0.62, 0.56, 0.62);
  const crateBraceGeo = new THREE.BoxGeometry(0.66, 0.08, 0.66);
  disposables.push(crateGeo, crateBraceGeo);
  const crateGrp = new THREE.Group();
  crateGrp.name = 'SupplyCrate';
  crateGrp.position.set(crateX, crateY + 0.24, crateZ);
  crateGrp.rotation.y = 0.45;
  const crateBox = new THREE.Mesh(crateGeo, woodMat);
  crateBox.castShadow = true;
  crateBox.receiveShadow = true;
  const braceT = new THREE.Mesh(crateBraceGeo, darkWoodMat);
  braceT.position.y = 0.24;
  const braceB = new THREE.Mesh(crateBraceGeo, darkWoodMat);
  braceB.position.y = -0.24;
  crateGrp.add(crateBox, braceT, braceB);
  content.add(crateGrp);

  const barrelX = -0.32;
  const barrelZ = 0.72;
  const barrelY = getIslandHeight(barrelX, barrelZ);
  const barrelGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.68, 12);
  const hoopGeo = new THREE.TorusGeometry(0.245, 0.018, 6, 16);
  hoopGeo.rotateX(Math.PI / 2);
  disposables.push(barrelGeo, hoopGeo);
  const barrelGrp = new THREE.Group();
  barrelGrp.name = 'CargoBarrel';
  barrelGrp.position.set(barrelX, barrelY + 0.3, barrelZ);
  const barrelMesh = new THREE.Mesh(barrelGeo, darkWoodMat);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  const hTop = new THREE.Mesh(hoopGeo, ironMat);
  hTop.position.y = 0.18;
  const hBot = new THREE.Mesh(hoopGeo, ironMat);
  hBot.position.y = -0.18;
  barrelGrp.add(barrelMesh, hTop, hBot);
  content.add(barrelGrp);

  // 7. Three Curved Coconut Palms (reusing `buildCartoonPalm` — zero duplicate code!)
  const palmConfigs = [
    { x: 1.78, z: -1.32, height: 5.5, baseRadius: 0.26, leanAngle: 0.44, leanDir: 0.92, frondCount: 9, coconutCount: 4, seed: 211 },
    { x: -3.05, z: -1.92, height: 4.65, baseRadius: 0.23, leanAngle: 0.36, leanDir: -2.45, frondCount: 8, coconutCount: 3, seed: 223 },
    { x: -3.45, z: 0.88, height: 3.45, baseRadius: 0.18, leanAngle: 0.48, leanDir: 2.38, frondCount: 7, coconutCount: 2, seed: 239 },
  ];
  for (const p of palmConfigs) {
    const inst = buildCartoonPalm(p);
    const gy = getIslandHeight(p.x, p.z);
    inst.group.position.set(p.x, gy - 0.12, p.z);
    content.add(inst.group);
    palms.push(inst);
  }

  // 8. Natural Set Dressing: coastal boulders, fern clusters, grass tufts, driftwood, starfish & shells
  const boulderSpecs: Array<[number, number, number, number]> = [
    [-3.75, -0.45, 0.95, 601],
    [-4.1, 0.22, 0.58, 602],
    [-2.55, 2.25, 0.62, 603],
    [3.2, -0.35, 0.86, 604],
    [3.75, 0.42, 0.52, 605],
    [0.65, -2.6, 0.78, 606],
    [1.35, -2.85, 0.45, 607],
    [-1.4, -3.1, 0.84, 608],
    [2.75, 1.45, 0.44, 609],
  ];
  const rockLightMat = new THREE.MeshStandardMaterial({ color: '#9c8a80', roughness: 0.92, metalness: 0.0 });
  const rockDarkMat = new THREE.MeshStandardMaterial({ color: '#786264', roughness: 0.94, metalness: 0.0 });
  disposables.push(rockLightMat, rockDarkMat);
  boulderSpecs.forEach(([bx, bz, br, seed], i) => {
    const g = buildStylizedBoulderGeo(seed, br);
    disposables.push(g);
    const m = new THREE.Mesh(g, i % 2 === 0 ? rockLightMat : rockDarkMat);
    m.name = `CoastalBoulder_${i}`;
    m.position.set(bx, getIslandHeight(bx, bz) + br * 0.14, bz);
    m.rotation.set(
      jitterValue(seed, 0, 0.18, 1),
      seededUnit(seed, 2) * Math.PI * 2,
      jitterValue(seed, 0, 0.18, 3)
    );
    m.castShadow = true;
    m.receiveShadow = true;
    content.add(m);
  });

  // Fern/tropical bush clusters batched into ONE InstancedMesh (56 leaf meshes -> 1 draw call!)
  const fernSpots: Array<[number, number, number, number]> = [
    [-2.55, -0.15, 1.08, 701],
    [0.18, -1.72, 1.0, 702],
    [-0.4, -2.42, 0.94, 703],
    [1.25, -0.65, 0.9, 704],
    [2.4, -1.85, 0.88, 705],
    [-2.25, -2.45, 1.12, 706],
    [-3.1, 0.45, 0.85, 707],
    [1.92, 0.25, 0.72, 708],
  ];
  const leavesPerFern = 7;
  const fernLeafGeo = new THREE.ConeGeometry(0.16, 0.72, 4, 2);
  fernLeafGeo.scale(1.0, 1.0, 0.28);
  fernLeafGeo.translate(0, 0.36, 0);
  disposables.push(fernLeafGeo);
  const fernInst = new THREE.InstancedMesh(fernLeafGeo, foliageMat, fernSpots.length * leavesPerFern);
  fernInst.name = 'FernLeavesInstanced';
  fernInst.castShadow = true;
  fernInst.receiveShadow = true;
  const fQuatA = new THREE.Quaternion();
  const fQuatB = new THREE.Quaternion();
  const fPos = new THREE.Vector3();
  const fScale = new THREE.Vector3();
  const fMat = new THREE.Matrix4();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);
  let fi = 0;
  for (const [fx, fz, sc, seed] of fernSpots) {
    const fy = getIslandHeight(fx, fz) - 0.03;
    for (let i = 0; i < leavesPerFern; i++) {
      const a = (i / leavesPerFern) * Math.PI * 2 + seededUnit(seed, i) * 0.5;
      const tilt = 0.62 + seededUnit(seed, i + 9) * 0.38;
      fQuatA.setFromAxisAngle(yAxis, a);
      fQuatB.setFromAxisAngle(xAxis, tilt);
      fQuatA.multiply(fQuatB);
      fPos.set(fx, fy, fz);
      fScale.set(sc, sc, sc);
      fMat.compose(fPos, fQuatA, fScale);
      fernInst.setMatrixAt(fi++, fMat);
    }
  }
  fernInst.instanceMatrix.needsUpdate = true;
  content.add(fernInst);

  // Driftwood log on left front beach
  const dwGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.55, 8);
  dwGeo.rotateZ(Math.PI / 2);
  disposables.push(dwGeo);
  const dwX = -1.65;
  const dwZ = 2.65;
  const driftwood = new THREE.Mesh(dwGeo, darkWoodMat);
  driftwood.name = 'BeachDriftwood';
  driftwood.position.set(dwX, getIslandHeight(dwX, dwZ) + 0.06, dwZ);
  driftwood.rotation.y = 0.52;
  driftwood.rotation.z = 0.08;
  driftwood.castShadow = true;
  driftwood.receiveShadow = true;
  content.add(driftwood);

  // Bright playful coral starfish (10 arms -> 1 InstancedMesh) & shells (5 -> 1 InstancedMesh)
  const starArmGeo = new THREE.ConeGeometry(0.055, 0.24, 6);
  starArmGeo.scale(1, 1, 0.45);
  starArmGeo.rotateX(Math.PI / 2);
  starArmGeo.translate(0, 0, 0.1);
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.0 });
  disposables.push(starArmGeo, starMat);
  const starSpecs: Array<[number, number, number, string]> = [
    [-0.88, 3.05, 0.4, '#f06348'],
    [2.72, 2.15, 1.9, '#ff8e53'],
  ];
  const starInst = new THREE.InstancedMesh(starArmGeo, starMat, starSpecs.length * 5);
  starInst.name = 'StarfishInstanced';
  let si = 0;
  for (const [sx, sz, rotY, hex] of starSpecs) {
    const sy = getIslandHeight(sx, sz) + 0.025;
    dCol.set(hex);
    for (let i = 0; i < 5; i++) {
      dObj.position.set(sx, sy, sz);
      dObj.rotation.set(0, rotY + (i / 5) * Math.PI * 2, 0);
      dObj.scale.set(1, 1, 1);
      dObj.updateMatrix();
      starInst.setMatrixAt(si, dObj.matrix);
      starInst.setColorAt(si, dCol);
      si++;
    }
  }
  starInst.instanceMatrix.needsUpdate = true;
  if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;
  content.add(starInst);

  const shellGeo = new THREE.SphereGeometry(0.08, 8, 6);
  shellGeo.scale(1.2, 0.55, 0.9);
  const shellMat = new THREE.MeshStandardMaterial({ color: '#ffead8', roughness: 0.55, metalness: 0.0 });
  disposables.push(shellGeo, shellMat);
  const shellSpots: Array<[number, number]> = [
    [-0.1, 3.15], [0.55, 2.88], [-2.1, 2.95], [3.05, 1.05], [0.95, 2.45],
  ];
  const shellInst = new THREE.InstancedMesh(shellGeo, shellMat, shellSpots.length);
  shellInst.name = 'ShellsInstanced';
  shellSpots.forEach(([sx, sz], i) => {
    dObj.position.set(sx, getIslandHeight(sx, sz) + 0.025, sz);
    dObj.rotation.set(0, i * 1.4, 0);
    dObj.scale.set(1, 1, 1);
    dObj.updateMatrix();
    shellInst.setMatrixAt(i, dObj.matrix);
  });
  shellInst.instanceMatrix.needsUpdate = true;
  content.add(shellInst);

  // State & standalone Studio grounding
  let showWaterCollar = initialState.showWaterCollar ?? true;
  let nightGlow = initialState.nightGlow ?? 0.9;
  let campfireOn = initialState.campfireOn ?? true;

  function syncPlacement() {
    collarGroup.visible = showWaterCollar;
    // In standalone Objects tab cutaway mode, stop pilings & submerged sand skirt inside seabed disc (minY === 0.000)
    const bottomY = showWaterCollar ? -0.58 : -2.1;
    for (const p of pilings) {
      const h = p.topY - bottomY;
      p.mesh.scale.set(1, h / 3.1, 1);
      p.mesh.position.y = bottomY + h * 0.5;
    }
    const posAttr = terrain.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const rawY = terrain.rawHeights[i];
      posAttr.setY(i, showWaterCollar ? Math.max(rawY, -0.56) : rawY);
    }
    posAttr.needsUpdate = true;
    terrain.geo.computeVertexNormals();
    terrain.geo.computeBoundingBox();
    terrain.geo.computeBoundingSphere();
    content.position.y = showWaterCollar ? 0.61 : 0.0;
  }

  function applyGlow(t = 0) {
    const flick = 1 + Math.sin(t * 9.3) * 0.04 + Math.cos(t * 17.1) * 0.02; // gentle ±4% flame flicker
    windowGlowMat.emissiveIntensity = Math.max(0.08, nightGlow * 0.95);
    lanternGlowMat.emissiveIntensity = Math.max(0.12, nightGlow * 1.25 * flick);
    emberMat.emissiveIntensity = campfireOn ? Math.max(0.35, nightGlow * 1.35 * flick) : 0.04;
    for (let i = 0; i < flames.length; i++) {
      flames[i].visible = campfireOn;
      if (campfireOn) {
        const s = 0.94 + 0.1 * Math.sin(t * 11.2 + i * 1.9);
        flames[i].scale.set(0.95 + 0.08 * Math.cos(t * 8.4 + i), s, 1);
      }
    }
  }

  syncPlacement();
  applyGlow(0);

  const anchors = createAnchorProvider({
    base: [0, 0, 0],
    dockBollard: [dockX - dockW * 0.48, dockY + 0.22, 6.08],
    harborLantern: [lampX - 0.38, dockY + 1.92, lampZ],
    campfire: [fireX, fireY + 0.35, fireZ],
    shackWindow: [shackX + 0.42, deckY + 0.88, shackZ + 0.54],
  });

  return {
    group: root,
    anchors: anchors.anchors,
    getAnchor: anchors.getAnchor,
    setState(partial) {
      if (typeof partial.showWaterCollar === 'boolean') {
        showWaterCollar = partial.showWaterCollar;
        syncPlacement();
      }
      if (typeof partial.nightGlow === 'number') nightGlow = Math.max(0, Math.min(3.5, partial.nightGlow));
      if (typeof partial.campfireOn === 'boolean') campfireOn = partial.campfireOn;
      if (typeof partial.wind === 'number') {
        for (const p of palms) p.setState({ wind: partial.wind });
      }
      applyGlow(0);
    },
    update(t) {
      for (const p of palms) p.update(t);
      lanternHead.rotation.z = Math.sin(t * 1.9) * 0.045;
      applyGlow(t);
    },
    dispose() {
      for (const p of palms) p.dispose();
      for (const d of disposables) d.dispose();
    },
    cam: { pos: [9.8, 6.2, 13.8], target: [-0.2, 1.5, 0.4], fov: 46 },
  };
}
