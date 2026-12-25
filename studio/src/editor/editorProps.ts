/**
 * Reusable Swappable Scene Prop Factory for the Studio Video Editor.
 * Reuses `buildCartoonPalm`, `buildCartoonRowboat`, and `paintedTextures` from
 * `.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/`.
 * Every prop grounds cleanly at local `y = 0.000 m`.
 */
import * as THREE from 'three';
import { buildCartoonPalm } from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonPalm';
import { buildCartoonRowboat } from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonRowboat';
import {
  makeBuoyTexture,
  makeFlameTexture,
  makeHarborSignTexture,
  makeStripedTexture,
  makeWoodPlankTexture,
} from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/paintedTextures';
import { jitterValue, seededUnit } from '../../../.agents/skills/the-director/assets/scene/assetContracts';
import type { EditorPropKind } from './projectSchema';

export interface EditorPropHandle {
  group: THREE.Group;
  setState: (state: Record<string, any>) => void;
  update: (t: number) => void;
  dispose: () => void;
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
    if (v.y < 0) v.y *= 0.65;
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}

export function buildEditorProp(kind: EditorPropKind, initialState: Record<string, any> = {}): EditorPropHandle {
  const group = new THREE.Group();
  group.name = `EditorProp_${kind}`;

  if (kind === 'prop_island_palm') {
    const palm = buildCartoonPalm({ height: 4.3, leanAngle: 0.34, seed: 317 });
    palm.setState({ wind: Number(initialState.wind ?? 1.0) });
    group.add(palm.group);
    return {
      group,
      setState: (st) => palm.setState({ wind: Number(st.wind ?? 1.0) }),
      update: (t) => palm.update(t),
      dispose: () => palm.dispose(),
    };
  }

  if (kind === 'prop_island_rowboat') {
    const boat = buildCartoonRowboat({
      lanternLit: Boolean(initialState.lanternLit ?? true),
      hullColor: typeof initialState.hullColor === 'string' ? initialState.hullColor : '#fff0d4',
    });
    group.add(boat.group);
    return {
      group,
      setState: (st) => boat.setState(st),
      update: (t) => boat.update(t),
      dispose: () => boat.dispose(),
    };
  }

  const disposables: Array<{ dispose: () => void }> = [];
  const woodTex = makeWoodPlankTexture('#9a6941', { planks: 4, seed: 41 });
  const darkWoodTex = makeWoodPlankTexture('#5c3c26', { planks: 4, seed: 47 });
  disposables.push(woodTex, darkWoodTex);

  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.86 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#373e4c', roughness: 0.5, metalness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f2b84b', roughness: 0.35, metalness: 0.72 });
  const coralMat = new THREE.MeshStandardMaterial({ color: '#e5523d', roughness: 0.65 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff2d8', roughness: 0.7 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#cfb07a', roughness: 0.92, metalness: 0.0 });
  disposables.push(woodMat, darkWoodMat, ironMat, goldMat, coralMat, creamMat, ropeMat);

  let lidPivot: THREE.Group | null = null;
  let glowMat: THREE.MeshStandardMaterial | null = null;
  let windowGlowMat: THREE.MeshStandardMaterial | null = null;
  let emberMat: THREE.MeshStandardMaterial | null = null;
  let flameMesh: THREE.Mesh | null = null;
  const flameMeshes: THREE.Mesh[] = [];
  let lanternHead: THREE.Group | null = null;
  let dockLanternGrp: THREE.Group | null = null;
  let dockSignGrp: THREE.Group | null = null;
  let signMesh: THREE.Mesh | null = null;
  let currentSignTex: THREE.CanvasTexture | null = null;
  let buoyGroup: THREE.Group | null = null;
  let buoyBeaconMat: THREE.MeshStandardMaterial | null = null;
  let gullRoot: THREE.Group | null = null;
  let gullLeftWing: THREE.Group | null = null;
  let gullRightWing: THREE.Group | null = null;
  let gullFeet: THREE.Group | null = null;
  let fernLeaves: Array<{ mesh: THREE.Mesh; baseRotX: number; phase: number }> = [];
  let starMat: THREE.MeshStandardMaterial | null = null;

  let isLit = Boolean(initialState.lit ?? true);
  let isOpen = Boolean(initialState.open ?? false);
  let nightGlow = typeof initialState.nightGlow === 'number' ? initialState.nightGlow : 1.0;
  let isBob = Boolean(initialState.bob ?? true);
  let isFlying = Boolean(initialState.flying ?? true);
  let wind = typeof initialState.wind === 'number' ? initialState.wind : 1.0;

  if (kind === 'prop_treasure_chest') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.58), darkWoodMat);
    base.position.y = 0.22;
    base.castShadow = true;
    base.receiveShadow = true;
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.62), goldMat);
    bandL.position.set(-0.32, 0.23, 0);
    const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.62), goldMat);
    bandR.position.set(0.32, 0.23, 0);
    const goldPile = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), goldMat);
    goldPile.scale.set(1.15, 0.42, 0.7);
    goldPile.position.y = 0.38;
    disposables.push(base.geometry, bandL.geometry, goldPile.geometry);

    lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.44, -0.29);
    const lidGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.92, 12, 1, false, 0, Math.PI);
    lidGeo.rotateZ(Math.PI / 2);
    const lid = new THREE.Mesh(lidGeo, woodMat);
    lid.position.set(0, 0, 0.29);
    lid.castShadow = true;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), goldMat);
    clasp.position.set(0, 0.02, 0.58);
    disposables.push(lidGeo, clasp.geometry);
    lidPivot.add(lid, clasp);
    lidPivot.rotation.x = isOpen ? -1.15 : 0;

    group.add(base, bandL, bandR, goldPile, lidPivot);
  } else if (kind === 'prop_supply_crate') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.7, 0.76), woodMat);
    box.position.y = 0.35;
    box.castShadow = true;
    box.receiveShadow = true;
    const trimT = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.82), darkWoodMat);
    trimT.position.y = 0.66;
    const trimB = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.82), darkWoodMat);
    trimB.position.y = 0.045;
    disposables.push(box.geometry, trimT.geometry);
    group.add(box, trimT, trimB);
  } else if (kind === 'prop_cargo_barrel') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.86, 14), darkWoodMat);
    body.position.y = 0.43;
    body.castShadow = true;
    body.receiveShadow = true;
    const hGeo = new THREE.TorusGeometry(0.315, 0.024, 6, 18);
    hGeo.rotateX(Math.PI / 2);
    const h1 = new THREE.Mesh(hGeo, ironMat);
    h1.position.y = 0.64;
    const h2 = new THREE.Mesh(hGeo, ironMat);
    h2.position.y = 0.22;
    disposables.push(body.geometry, hGeo);
    group.add(body, h1, h2);
  } else if (kind === 'prop_lantern_post') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.25, 8), darkWoodMat);
    post.position.y = 1.125;
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.06), ironMat);
    arm.position.set(0.2, 2.15, 0);
    glowMat = new THREE.MeshStandardMaterial({
      color: '#ffebb5',
      emissive: '#ffaa38',
      emissiveIntensity: isLit ? 2.1 : 0.06,
      roughness: 0.2,
    });
    lanternHead = new THREE.Group();
    lanternHead.position.set(0.38, 1.92, 0);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 6), glowMat);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
    cap.position.y = 0.16;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 6), ironMat);
    base.position.y = -0.14;
    lanternHead.add(glass, cap, base);
    disposables.push(post.geometry, arm.geometry, glass.geometry, cap.geometry, base.geometry, glowMat);
    group.add(post, arm, lanternHead);
  } else if (kind === 'prop_tiki_torch') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.55, 8), darkWoodMat);
    pole.position.y = 0.775;
    pole.castShadow = true;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.22, 10), woodMat);
    cup.position.y = 1.55;
    const flameTex = makeFlameTexture();
    const fMat = new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const fGeo = new THREE.PlaneGeometry(0.36, 0.56);
    fGeo.translate(0, 0.24, 0);
    flameMesh = new THREE.Mesh(fGeo, fMat);
    flameMesh.position.y = 1.6;
    flameMesh.visible = isLit;
    flameMeshes.push(flameMesh);
    disposables.push(pole.geometry, cup.geometry, flameTex, fMat, fGeo);
    group.add(pole, cup, flameMesh);
  } else if (kind === 'prop_sign_board') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 1.48, 8), darkWoodMat);
    post.position.y = 0.74;
    post.castShadow = true;
    currentSignTex = makeHarborSignTexture(String(initialState.signText ?? 'AHOY'));
    const faceMat = new THREE.MeshStandardMaterial({
      map: currentSignTex,
      emissive: '#fff4dc',
      emissiveMap: currentSignTex,
      emissiveIntensity: 0.14,
      roughness: 0.68,
    });
    const boardGeo = new THREE.BoxGeometry(1.24, 0.46, 0.07);
    signMesh = new THREE.Mesh(boardGeo, [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, faceMat, darkWoodMat]);
    signMesh.position.set(0, 1.28, 0.03);
    signMesh.rotation.z = -0.04;
    signMesh.castShadow = true;
    disposables.push(post.geometry, boardGeo, faceMat, currentSignTex);
    group.add(post, signMesh);
  } else if (kind === 'prop_campfire') {
    const stoneGeo = buildStylizedBoulderGeo(511, 0.15);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#8f7d74', roughness: 0.92 });
    disposables.push(stoneGeo, stoneMat);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + jitterValue(511, 0, 0.12, i);
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44);
      st.rotation.y = a;
      st.scale.setScalar(0.85 + seededUnit(511, i + 20) * 0.3);
      st.castShadow = true;
      st.receiveShadow = true;
      group.add(st);
    }
    const logGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.68, 7);
    const charMat = new THREE.MeshStandardMaterial({ color: '#3b2b25', roughness: 0.95 });
    disposables.push(logGeo, charMat);
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(logGeo, charMat);
      log.position.y = 0.09;
      log.rotation.z = Math.PI / 2 - 0.32;
      log.rotation.y = (i / 3) * Math.PI * 2 + 0.4;
      log.castShadow = true;
      group.add(log);
    }
    const emberGeo = new THREE.SphereGeometry(0.24, 10, 6);
    emberGeo.scale(1, 0.3, 1);
    emberMat = new THREE.MeshStandardMaterial({
      color: '#ff6624',
      emissive: '#ff4f14',
      emissiveIntensity: isLit ? 1.4 : 0.04,
      roughness: 0.6,
    });
    const ember = new THREE.Mesh(emberGeo, emberMat);
    ember.position.y = 0.072;
    group.add(ember);

    const flameTex = makeFlameTexture();
    const fMat = new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const fGeo = new THREE.PlaneGeometry(0.54, 0.78);
    fGeo.translate(0, 0.34, 0);
    for (let i = 0; i < 2; i++) {
      const fm = new THREE.Mesh(fGeo, fMat);
      fm.position.y = 0.07;
      fm.rotation.y = (i * Math.PI) / 2 + 0.35;
      fm.visible = isLit;
      group.add(fm);
      flameMeshes.push(fm);
    }
    flameMesh = flameMeshes[0] ?? null;
    disposables.push(emberGeo, emberMat, flameTex, fMat, fGeo);
  } else if (kind === 'prop_life_ring') {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.32, 8), darkWoodMat);
    stand.position.y = 0.66;
    stand.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 22), creamMat);
    ring.position.set(0, 0.96, 0.08);
    ring.castShadow = true;
    const bandGeo = new THREE.TorusGeometry(0.32, 0.094, 8, 6, 0.52);
    for (let b = 0; b < 4; b++) {
      const band = new THREE.Mesh(bandGeo, coralMat);
      band.position.set(0, 0.96, 0.08);
      band.rotation.z = (b / 4) * Math.PI * 2;
      group.add(band);
    }
    disposables.push(stand.geometry, ring.geometry, bandGeo);
    group.add(stand, ring);
  } else if (kind === 'prop_coastal_boulder') {
    const bGeo = buildStylizedBoulderGeo(601, 0.68);
    const bMat = new THREE.MeshStandardMaterial({ color: '#9c8a80', roughness: 0.92 });
    const rock = new THREE.Mesh(bGeo, bMat);
    rock.castShadow = true;
    rock.receiveShadow = true;
    disposables.push(bGeo, bMat);
    group.add(rock);
  } else if (kind === 'prop_wooden_dock') {
    // Matches `WoodenDock` in cartoonIsland.ts, centered around origin and grounded at y = 0.000
    const dockY = 0.72;
    const dockLen = 4.15;
    const dockW = 1.56;
    const stringerGeo = new THREE.BoxGeometry(0.14, 0.16, dockLen);
    disposables.push(stringerGeo);
    for (const sx of [-dockW * 0.4, dockW * 0.4]) {
      const beam = new THREE.Mesh(stringerGeo, darkWoodMat);
      beam.position.set(sx, dockY - 0.12, 0);
      beam.castShadow = true;
      beam.receiveShadow = true;
      group.add(beam);
    }

    const plankCount = 15;
    const plankGeo = new THREE.BoxGeometry(dockW, 0.068, 0.225);
    const plankInstMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.84, metalness: 0.0 });
    disposables.push(plankGeo, plankInstMat);
    const plankInst = new THREE.InstancedMesh(plankGeo, plankInstMat, plankCount);
    plankInst.castShadow = true;
    plankInst.receiveShadow = true;
    const dObj = new THREE.Object3D();
    const dCol = new THREE.Color();
    for (let i = 0; i < plankCount; i++) {
      const pz = -dockLen * 0.5 + (i + 0.5) * (dockLen / plankCount);
      dObj.position.set(
        jitterValue(301, 0, 0.035, i * 5),
        dockY + jitterValue(301, 0, 0.012, i * 5 + 1),
        pz,
      );
      dObj.rotation.set(0, jitterValue(301, 0, 0.035, i * 5 + 2), jitterValue(301, 0, 0.02, i * 5 + 3));
      dObj.scale.set(1, 1, 1);
      dObj.updateMatrix();
      plankInst.setMatrixAt(i, dObj.matrix);
      dCol.set('#ffffff').offsetHSL(
        jitterValue(301, 0, 0.015, i * 3),
        0,
        jitterValue(301, 0, 0.07, i * 3 + 1),
      );
      plankInst.setColorAt(i, dCol);
    }
    plankInst.instanceMatrix.needsUpdate = true;
    if (plankInst.instanceColor) plankInst.instanceColor.needsUpdate = true;
    group.add(plankInst);

    const pilingBaseGeo = new THREE.CylinderGeometry(0.11, 0.135, 1.0, 10);
    pilingBaseGeo.translate(0, 0.5, 0);
    const ropeWrapGeo = new THREE.TorusGeometry(0.125, 0.026, 7, 14);
    ropeWrapGeo.rotateX(Math.PI / 2);
    disposables.push(pilingBaseGeo, ropeWrapGeo);

    const pilingZ = [-1.72, -0.22, 1.12, 1.95];
    const wrapMatrices: THREE.Matrix4[] = [];
    pilingZ.forEach((pz, zi) => {
      for (const side of [-1, 1]) {
        const px = side * (dockW * 0.48);
        const isCorner = zi === pilingZ.length - 1;
        const topY = dockY + (isCorner ? 0.34 : 0.18 + seededUnit(409, zi * 3 + side) * 0.14);
        const piling = new THREE.Mesh(pilingBaseGeo, darkWoodMat);
        piling.position.set(px, 0, pz);
        piling.scale.set(1, topY, 1);
        piling.castShadow = true;
        piling.receiveShadow = true;
        group.add(piling);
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
    const wrapInst = new THREE.InstancedMesh(ropeWrapGeo, ropeMat, wrapMatrices.length);
    wrapMatrices.forEach((m, i) => wrapInst.setMatrixAt(i, m));
    wrapInst.instanceMatrix.needsUpdate = true;
    group.add(wrapInst);

    // Coiled rope resting on deck
    const coilGeo = new THREE.TorusGeometry(0.22, 0.035, 7, 20);
    coilGeo.rotateX(Math.PI / 2);
    disposables.push(coilGeo);
    for (let c = 0; c < 2; c++) {
      const coil = new THREE.Mesh(coilGeo, ropeMat);
      coil.position.set(-0.36, dockY + 0.068 + c * 0.038, 1.42);
      coil.scale.setScalar(1 - c * 0.24);
      coil.castShadow = true;
      group.add(coil);
    }

    // Optional Harbor Lantern Post
    dockLanternGrp = new THREE.Group();
    const lx = dockW * 0.48;
    const lz = 1.62;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.068, 2.25, 8), darkWoodMat);
    lPost.position.set(lx, dockY + 1.125, lz);
    lPost.castShadow = true;
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.055), ironMat);
    lArm.position.set(lx - 0.2, dockY + 2.15, lz);
    glowMat = new THREE.MeshStandardMaterial({
      color: '#ffebb5',
      emissive: '#ffae3b',
      emissiveIntensity: isLit ? 1.85 : 0.06,
      roughness: 0.2,
    });
    lanternHead = new THREE.Group();
    lanternHead.position.set(lx - 0.38, dockY + 1.92, lz);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
    lCap.position.y = 0.15;
    const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.22, 6), glowMat);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 6), ironMat);
    lBase.position.y = -0.13;
    lanternHead.add(lCap, lGlass, lBase);
    dockLanternGrp.add(lPost, lArm, lanternHead);
    dockLanternGrp.visible = initialState.withLantern !== false;
    disposables.push(lPost.geometry, lArm.geometry, lCap.geometry, lGlass.geometry, lBase.geometry, glowMat);
    group.add(dockLanternGrp);

    // Optional Harbor Sign Board ("COVE")
    dockSignGrp = new THREE.Group();
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.45, 8), darkWoodMat);
    sPost.position.set(-0.72, dockY + 0.725, 0.8);
    sPost.castShadow = true;
    currentSignTex = makeHarborSignTexture(String(initialState.signText ?? 'COVE'));
    const sFaceMat = new THREE.MeshStandardMaterial({
      map: currentSignTex,
      emissive: '#fff4dc',
      emissiveMap: currentSignTex,
      emissiveIntensity: 0.16,
      roughness: 0.68,
    });
    const sBoardGeo = new THREE.BoxGeometry(1.16, 0.44, 0.07);
    signMesh = new THREE.Mesh(sBoardGeo, [darkWoodMat, darkWoodMat, darkWoodMat, darkWoodMat, sFaceMat, darkWoodMat]);
    signMesh.position.set(-0.72, dockY + 1.24, 0.84);
    signMesh.rotation.y = 0.24;
    signMesh.rotation.z = -0.04;
    signMesh.castShadow = true;
    dockSignGrp.add(sPost, signMesh);
    dockSignGrp.visible = initialState.withSign !== false;
    disposables.push(sPost.geometry, sBoardGeo, sFaceMat, currentSignTex);
    group.add(dockSignGrp);
  } else if (kind === 'prop_beach_shack') {
    // Matches `BeachShack` in cartoonIsland.ts, with stilts grounded cleanly at y = 0.000
    const deckY = 0.68;
    const shackWallTex = makeWoodPlankTexture('#4a8ea3', { planks: 5, seed: 101, horizontal: true });
    const awningTex = makeStripedTexture('#e65840', '#fff4df', 7);
    const shackWallMat = new THREE.MeshStandardMaterial({ map: shackWallTex, roughness: 0.78, metalness: 0.0 });
    const awningMat = new THREE.MeshStandardMaterial({
      map: awningTex,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe6ad',
      emissive: '#ffaa3d',
      emissiveIntensity: Math.max(0.08, nightGlow * 0.95),
      roughness: 0.22,
    });
    disposables.push(shackWallTex, awningTex, shackWallMat, awningMat, windowGlowMat);

    const stiltGeo = new THREE.CylinderGeometry(0.085, 0.1, deckY, 8);
    stiltGeo.translate(0, deckY * 0.5, 0);
    disposables.push(stiltGeo);
    const stiltCoords: Array<[number, number]> = [
      [-0.92, -0.78], [0.92, -0.78], [-0.92, 0.88], [0.92, 0.88],
      [-0.92, 0.1], [0.92, 0.1],
    ];
    for (const [sx, sz] of stiltCoords) {
      const stilt = new THREE.Mesh(stiltGeo, darkWoodMat);
      stilt.position.set(sx, 0, sz);
      stilt.castShadow = true;
      stilt.receiveShadow = true;
      group.add(stilt);
    }

    const deckGeo = new THREE.BoxGeometry(2.25, 0.14, 2.05);
    const stepGeo = new THREE.BoxGeometry(0.86, 0.1, 0.34);
    const shackDeck = new THREE.Mesh(deckGeo, woodMat);
    shackDeck.position.set(0, deckY, 0.06);
    shackDeck.castShadow = true;
    shackDeck.receiveShadow = true;
    const step = new THREE.Mesh(stepGeo, woodMat);
    step.position.set(0, deckY - 0.18, 1.18);
    step.castShadow = true;
    group.add(shackDeck, step);

    const bodyH = 1.48;
    const bodyGeo = new THREE.BoxGeometry(1.76, bodyH, 1.38);
    const postTrimGeo = new THREE.BoxGeometry(0.11, bodyH + 0.04, 0.11);
    const body = new THREE.Mesh(bodyGeo, shackWallMat);
    body.position.set(0, deckY + 0.07 + bodyH * 0.5, -0.18);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    for (const cx of [-0.88, 0.88]) {
      for (const cz of [-0.87, 0.51]) {
        const trim = new THREE.Mesh(postTrimGeo, creamMat);
        trim.position.set(cx, deckY + 0.07 + bodyH * 0.5, cz);
        trim.castShadow = true;
        group.add(trim);
      }
    }

    const doorGeo = new THREE.BoxGeometry(0.56, 1.06, 0.08);
    const frameGeo = new THREE.BoxGeometry(0.66, 1.12, 0.05);
    const winFrameGeo = new THREE.BoxGeometry(0.52, 0.48, 0.08);
    const winPaneGeo = new THREE.BoxGeometry(0.4, 0.36, 0.09);
    const mBarHGeo = new THREE.BoxGeometry(0.42, 0.035, 0.11);
    const mBarVGeo = new THREE.BoxGeometry(0.035, 0.38, 0.11);
    const doorFrame = new THREE.Mesh(frameGeo, creamMat);
    doorFrame.position.set(-0.34, deckY + 0.63, 0.52);
    const door = new THREE.Mesh(doorGeo, darkWoodMat);
    door.position.set(-0.34, deckY + 0.6, 0.53);
    const winFrame = new THREE.Mesh(winFrameGeo, creamMat);
    winFrame.position.set(0.42, deckY + 0.88, 0.52);
    const winPane = new THREE.Mesh(winPaneGeo, windowGlowMat);
    winPane.position.set(0.42, deckY + 0.88, 0.525);
    const mBarH = new THREE.Mesh(mBarHGeo, creamMat);
    mBarH.position.set(0.42, deckY + 0.88, 0.53);
    const mBarV = new THREE.Mesh(mBarVGeo, creamMat);
    mBarV.position.set(0.42, deckY + 0.88, 0.53);
    const sideWinFrame = new THREE.Mesh(winFrameGeo, creamMat);
    sideWinFrame.rotation.y = Math.PI / 2;
    sideWinFrame.position.set(0.89, deckY + 0.88, -0.18);
    const sideWinPane = new THREE.Mesh(winPaneGeo, windowGlowMat);
    sideWinPane.rotation.y = Math.PI / 2;
    sideWinPane.position.set(0.895, deckY + 0.88, -0.18);
    group.add(doorFrame, door, winFrame, winPane, mBarH, mBarV, sideWinFrame, sideWinPane);

    const roofGeo = new THREE.BoxGeometry(2.42, 0.14, 2.28);
    const ridgeGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8);
    ridgeGeo.rotateZ(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, awningMat);
    roof.position.set(0, deckY + 1.66, 0.02);
    roof.rotation.x = 0.2;
    roof.rotation.z = -0.04;
    roof.castShadow = true;
    roof.receiveShadow = true;
    const ridge = new THREE.Mesh(ridgeGeo, darkWoodMat);
    ridge.position.set(0, deckY + 1.9, -0.96);
    ridge.rotation.z = -0.04;
    group.add(roof, ridge);

    const porchPostGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.46, 8);
    for (const px of [-0.94, 0.94]) {
      const pp = new THREE.Mesh(porchPostGeo, creamMat);
      pp.position.set(px, deckY + 0.78, 0.96);
      pp.castShadow = true;
      group.add(pp);
    }

    const ringGeo = new THREE.TorusGeometry(0.24, 0.072, 10, 22);
    const bandGeo = new THREE.TorusGeometry(0.24, 0.076, 8, 6, 0.52);
    const lifeRing = new THREE.Group();
    lifeRing.position.set(0.95, deckY + 0.78, 0.22);
    lifeRing.rotation.y = Math.PI / 2;
    const ringBase = new THREE.Mesh(ringGeo, creamMat);
    ringBase.castShadow = true;
    lifeRing.add(ringBase);
    for (let b = 0; b < 4; b++) {
      const band = new THREE.Mesh(bandGeo, coralMat);
      band.rotation.z = (b / 4) * Math.PI * 2;
      lifeRing.add(band);
    }
    group.add(lifeRing);

    disposables.push(
      deckGeo, stepGeo, bodyGeo, postTrimGeo, doorGeo, frameGeo,
      winFrameGeo, winPaneGeo, mBarHGeo, mBarVGeo, roofGeo, ridgeGeo,
      porchPostGeo, ringGeo, bandGeo,
    );
  } else if (kind === 'prop_channel_buoy') {
    const buoyTex = makeBuoyTexture();
    const buoyBodyGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.38, 16);
    const buoyConeGeo = new THREE.ConeGeometry(0.26, 0.72, 12);
    const buoyBeaconGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const buoyBodyMat = new THREE.MeshStandardMaterial({ map: buoyTex, roughness: 0.62, metalness: 0.06 });
    buoyBeaconMat = new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ffaa22',
      emissiveIntensity: isLit ? 1.8 : 0.08,
      roughness: 0.2,
    });
    buoyGroup = new THREE.Group();
    const buoyBody = new THREE.Mesh(buoyBodyGeo, buoyBodyMat);
    buoyBody.position.y = 0.69;
    buoyBody.castShadow = true;
    buoyBody.receiveShadow = true;
    const buoyMast = new THREE.Mesh(buoyConeGeo, ironMat);
    buoyMast.position.y = 1.65;
    buoyMast.castShadow = true;
    const buoyBeacon = new THREE.Mesh(buoyBeaconGeo, buoyBeaconMat);
    buoyBeacon.position.y = 2.07;
    buoyGroup.add(buoyBody, buoyMast, buoyBeacon);
    group.add(buoyGroup);
    disposables.push(buoyTex, buoyBodyGeo, buoyConeGeo, buoyBeaconGeo, buoyBodyMat, buoyBeaconMat);
  } else if (kind === 'prop_seagull') {
    const bodyGeo = new THREE.CapsuleGeometry(0.08, 0.28, 4, 8);
    bodyGeo.rotateX(Math.PI / 2);
    const beakGeo = new THREE.ConeGeometry(0.032, 0.14, 5);
    beakGeo.rotateX(Math.PI / 2);
    const wingInGeo = new THREE.BoxGeometry(0.46, 0.025, 0.18);
    const wingOutGeo = new THREE.BoxGeometry(0.38, 0.02, 0.12);
    const tailGeo = new THREE.BoxGeometry(0.18, 0.02, 0.2);
    const legGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6);
    const footGeo = new THREE.BoxGeometry(0.055, 0.015, 0.075);

    const whiteMat = new THREE.MeshStandardMaterial({ color: '#fcfaf2', roughness: 0.72, metalness: 0.0 });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#3b4352', roughness: 0.8, metalness: 0.0 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#f5a623', roughness: 0.65, metalness: 0.0 });
    disposables.push(bodyGeo, beakGeo, wingInGeo, wingOutGeo, tailGeo, legGeo, footGeo, whiteMat, tipMat, beakMat);

    gullRoot = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, whiteMat);
    body.castShadow = true;
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0.01, 0.24);
    const tail = new THREE.Mesh(tailGeo, whiteMat);
    tail.position.set(0, 0.02, -0.22);

    const makeWing = (side: -1 | 1) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(side * 0.07, 0.03, 0.02);
      const inner = new THREE.Mesh(wingInGeo, whiteMat);
      inner.position.set(side * 0.22, 0, 0);
      inner.castShadow = true;
      const outer = new THREE.Mesh(wingOutGeo, tipMat);
      outer.position.set(side * 0.58, -0.02, -0.03);
      outer.rotation.z = side * -0.18;
      outer.rotation.y = side * 0.14;
      outer.castShadow = true;
      wPivot.add(inner, outer);
      return wPivot;
    };
    gullLeftWing = makeWing(-1);
    gullRightWing = makeWing(1);

    gullFeet = new THREE.Group();
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, beakMat);
      leg.position.set(side * 0.045, -0.13, -0.02);
      const foot = new THREE.Mesh(footGeo, beakMat);
      foot.position.set(side * 0.045, -0.195, 0.01);
      gullFeet.add(leg, foot);
    }

    gullRoot.add(body, beak, tail, gullLeftWing, gullRightWing, gullFeet);
    gullRoot.position.y = isFlying ? 0.55 : 0.203;
    gullFeet.visible = !isFlying;
    group.add(gullRoot);
  } else if (kind === 'prop_rope_coil') {
    const coilGeo = new THREE.TorusGeometry(0.26, 0.042, 8, 22);
    coilGeo.rotateX(Math.PI / 2);
    disposables.push(coilGeo);
    for (let c = 0; c < 3; c++) {
      const coil = new THREE.Mesh(coilGeo, ropeMat);
      const sc = 1 - c * 0.22;
      coil.position.y = 0.042 * sc + c * 0.048;
      coil.scale.setScalar(sc);
      coil.castShadow = true;
      coil.receiveShadow = true;
      group.add(coil);
    }
  } else if (kind === 'prop_mooring_bollard') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 1.08, 10), darkWoodMat);
    post.position.y = 0.54;
    post.castShadow = true;
    post.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.11, 0.06, 10), ironMat);
    cap.position.y = 1.06;
    const wrapGeo = new THREE.TorusGeometry(0.128, 0.028, 8, 18);
    wrapGeo.rotateX(Math.PI / 2);
    for (let r = 0; r < 3; r++) {
      const wrap = new THREE.Mesh(wrapGeo, ropeMat);
      wrap.position.y = 0.62 + r * 0.056;
      wrap.castShadow = true;
      group.add(wrap);
    }
    disposables.push(post.geometry, cap.geometry, wrapGeo);
    group.add(post, cap);
  } else if (kind === 'prop_island_fern') {
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#4ea13b', roughness: 0.76, metalness: 0.0 });
    const leafGeo = new THREE.ConeGeometry(0.16, 0.76, 4, 2);
    leafGeo.scale(1.0, 1.0, 0.28);
    leafGeo.translate(0, 0.38, 0);
    disposables.push(foliageMat, leafGeo);
    const leafCount = 7;
    fernLeaves = [];
    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2 + seededUnit(701, i) * 0.5;
      const baseRotX = 0.62 + seededUnit(701, i + 9) * 0.38;
      const leaf = new THREE.Mesh(leafGeo, foliageMat);
      leaf.rotation.y = a;
      leaf.rotation.x = baseRotX;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      group.add(leaf);
      fernLeaves.push({ mesh: leaf, baseRotX, phase: i * 0.9 });
    }
  } else if (kind === 'prop_driftwood') {
    const dwGeo = new THREE.CylinderGeometry(0.11, 0.16, 1.55, 8);
    dwGeo.rotateZ(Math.PI / 2);
    const log = new THREE.Mesh(dwGeo, darkWoodMat);
    log.position.y = 0.16;
    log.rotation.y = 0.32;
    log.castShadow = true;
    log.receiveShadow = true;
    const branchGeo = new THREE.CylinderGeometry(0.035, 0.06, 0.42, 6);
    const branch = new THREE.Mesh(branchGeo, darkWoodMat);
    branch.position.set(0.28, 0.26, 0.1);
    branch.rotation.set(0.55, 0.2, -0.65);
    branch.castShadow = true;
    disposables.push(dwGeo, branchGeo);
    group.add(log, branch);
  } else if (kind === 'prop_starfish') {
    const starColor = typeof initialState.color === 'string' ? initialState.color : '#f06348';
    starMat = new THREE.MeshStandardMaterial({ color: starColor, roughness: 0.72, metalness: 0.0 });
    const armGeo = new THREE.ConeGeometry(0.055, 0.24, 6);
    armGeo.scale(1, 1, 0.45);
    armGeo.rotateX(Math.PI / 2);
    armGeo.translate(0, 0, 0.1);
    disposables.push(starMat, armGeo);
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Mesh(armGeo, starMat);
      arm.position.y = 0.025;
      arm.rotation.y = (i / 5) * Math.PI * 2;
      arm.castShadow = true;
      arm.receiveShadow = true;
      group.add(arm);
    }
  } else if (kind === 'prop_seashell') {
    const shellGeo = new THREE.SphereGeometry(0.11, 12, 8);
    shellGeo.scale(1.2, 0.55, 0.92);
    const shellMat = new THREE.MeshStandardMaterial({ color: '#ffead8', roughness: 0.52, metalness: 0.0 });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.position.y = 0.0605;
    shell.castShadow = true;
    shell.receiveShadow = true;
    const ridgeGeo = new THREE.TorusGeometry(0.072, 0.014, 6, 12, Math.PI);
    ridgeGeo.rotateX(Math.PI / 2);
    const ridge = new THREE.Mesh(ridgeGeo, creamMat);
    ridge.position.set(0, 0.065, -0.02);
    disposables.push(shellGeo, shellMat, ridgeGeo);
    group.add(shell, ridge);
  }

  return {
    group,
    setState(state) {
      if (typeof state.lit === 'boolean') {
        isLit = state.lit;
        if (glowMat) glowMat.emissiveIntensity = isLit ? 2.0 : 0.06;
        if (emberMat) emberMat.emissiveIntensity = isLit ? 1.4 : 0.04;
        for (const fm of flameMeshes) fm.visible = isLit;
        if (buoyBeaconMat) buoyBeaconMat.emissiveIntensity = isLit ? 1.8 : 0.08;
      }
      if (typeof state.open === 'boolean') {
        isOpen = state.open;
        if (lidPivot) lidPivot.rotation.x = isOpen ? -1.15 : 0;
      }
      if (typeof state.nightGlow === 'number') {
        nightGlow = Math.max(0, Math.min(3.0, state.nightGlow));
        if (windowGlowMat) windowGlowMat.emissiveIntensity = Math.max(0.08, nightGlow * 0.95);
      }
      if (typeof state.withLantern === 'boolean' && dockLanternGrp) {
        dockLanternGrp.visible = state.withLantern;
      }
      if (typeof state.withSign === 'boolean' && dockSignGrp) {
        dockSignGrp.visible = state.withSign;
      }
      if (typeof state.bob === 'boolean') {
        isBob = state.bob;
      }
      if (typeof state.flying === 'boolean' && gullRoot) {
        isFlying = state.flying;
        gullRoot.position.y = isFlying ? 0.55 : 0.203;
        if (gullFeet) gullFeet.visible = !isFlying;
        if (!isFlying && gullLeftWing && gullRightWing) {
          gullLeftWing.rotation.z = -0.35;
          gullRightWing.rotation.z = 0.35;
          gullRoot.rotation.set(0, 0, 0);
        }
      }
      if (typeof state.wind === 'number') {
        wind = Math.max(0, Math.min(3.0, state.wind));
      }
      if (typeof state.color === 'string' && starMat) {
        starMat.color.set(state.color);
      }
      if (typeof state.signText === 'string' && signMesh) {
        const nextTex = makeHarborSignTexture(state.signText.slice(0, 14) || 'COVE');
        const mats = signMesh.material as THREE.MeshStandardMaterial[];
        mats[4].map = nextTex;
        mats[4].emissiveMap = nextTex;
        mats[4].needsUpdate = true;
        currentSignTex?.dispose();
        currentSignTex = nextTex;
        disposables.push(nextTex);
      }
    },
    update(t) {
      const flick = 1 + Math.sin(t * 9.5) * 0.05;
      if (glowMat && isLit) glowMat.emissiveIntensity = 1.95 * flick;
      if (emberMat && isLit) emberMat.emissiveIntensity = 1.35 * flick;
      if (lanternHead) lanternHead.rotation.z = Math.sin(t * 1.9) * 0.045;
      for (let i = 0; i < flameMeshes.length; i++) {
        if (!isLit) continue;
        flameMeshes[i].scale.set(
          0.95 + Math.sin(t * 10.2 + i * 1.5) * 0.06,
          0.94 + Math.cos(t * 12.1 + i * 1.8) * 0.09,
          1,
        );
      }
      if (buoyGroup) {
        if (isBob) {
          buoyGroup.rotation.z = Math.sin(t * 1.6) * 0.08;
          buoyGroup.rotation.x = Math.cos(t * 1.25) * 0.06;
        } else {
          buoyGroup.rotation.set(0, 0, 0);
        }
      }
      if (buoyBeaconMat && isLit) {
        buoyBeaconMat.emissiveIntensity = Math.sin(t * 2.8) > 0.35 ? 2.4 : 0.25;
      }
      if (gullRoot && gullLeftWing && gullRightWing) {
        if (isFlying) {
          const flap = Math.sin(t * 5.2) * 0.42 + 0.12;
          gullLeftWing.rotation.z = flap;
          gullRightWing.rotation.z = -flap;
          gullRoot.position.y = 0.55 + Math.sin(t * 2.2) * 0.08;
          gullRoot.rotation.z = Math.sin(t * 1.4) * 0.08;
        } else {
          gullLeftWing.rotation.z = -0.32 + Math.sin(t * 1.2) * 0.03;
          gullRightWing.rotation.z = 0.32 - Math.sin(t * 1.2) * 0.03;
        }
      }
      if (fernLeaves.length > 0) {
        for (const f of fernLeaves) {
          f.mesh.rotation.x = f.baseRotX + Math.sin(t * 1.9 + f.phase) * 0.045 * wind;
        }
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
