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
  makeFlameTexture,
  makeHarborSignTexture,
  makeWoodPlankTexture,
} from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/paintedTextures';
import type { EditorPropKind } from './projectSchema';

export interface EditorPropHandle {
  group: THREE.Group;
  setState: (state: Record<string, any>) => void;
  update: (t: number) => void;
  dispose: () => void;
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
  disposables.push(woodMat, darkWoodMat, ironMat, goldMat, coralMat, creamMat);

  let lidPivot: THREE.Group | null = null;
  let glowMat: THREE.MeshStandardMaterial | null = null;
  let flameMesh: THREE.Mesh | null = null;
  let signMesh: THREE.Mesh | null = null;
  let currentSignTex: THREE.CanvasTexture | null = null;
  let isLit = Boolean(initialState.lit ?? true);
  let isOpen = Boolean(initialState.open ?? false);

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
    trimB.position.y = 0.05;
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
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 6), glowMat);
    glass.position.set(0.38, 1.92, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 6), ironMat);
    cap.position.set(0.38, 2.08, 0);
    disposables.push(post.geometry, arm.geometry, glass.geometry, cap.geometry, glowMat);
    group.add(post, arm, glass, cap);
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
    const stoneGeo = new THREE.DodecahedronGeometry(0.14, 0);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#8a7a72', roughness: 0.92 });
    disposables.push(stoneGeo, stoneMat);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const st = new THREE.Mesh(stoneGeo, stoneMat);
      st.position.set(Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42);
      st.castShadow = true;
      group.add(st);
    }
    const logGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.65, 7);
    const charMat = new THREE.MeshStandardMaterial({ color: '#3b2b25', roughness: 0.95 });
    disposables.push(logGeo, charMat);
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(logGeo, charMat);
      log.position.y = 0.09;
      log.rotation.z = Math.PI / 2 - 0.3;
      log.rotation.y = (i / 3) * Math.PI * 2;
      group.add(log);
    }
    const flameTex = makeFlameTexture();
    const fMat = new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const fGeo = new THREE.PlaneGeometry(0.5, 0.72);
    fGeo.translate(0, 0.34, 0);
    flameMesh = new THREE.Mesh(fGeo, fMat);
    flameMesh.position.y = 0.08;
    flameMesh.visible = isLit;
    disposables.push(flameTex, fMat, fGeo);
    group.add(flameMesh);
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
    const bGeo = new THREE.DodecahedronGeometry(0.62, 1);
    bGeo.scale(1.2, 0.72, 1.0);
    const bMat = new THREE.MeshStandardMaterial({ color: '#8f7d76', roughness: 0.92 });
    const rock = new THREE.Mesh(bGeo, bMat);
    rock.position.y = 0.34;
    rock.castShadow = true;
    rock.receiveShadow = true;
    disposables.push(bGeo, bMat);
    group.add(rock);
  }

  return {
    group,
    setState(state) {
      if (typeof state.lit === 'boolean') {
        isLit = state.lit;
        if (glowMat) glowMat.emissiveIntensity = isLit ? 2.1 : 0.06;
        if (flameMesh) flameMesh.visible = isLit;
      }
      if (typeof state.open === 'boolean') {
        isOpen = state.open;
        if (lidPivot) lidPivot.rotation.x = isOpen ? -1.15 : 0;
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
      if (glowMat && isLit) glowMat.emissiveIntensity = 2.05 * flick;
      if (flameMesh && isLit) {
        flameMesh.scale.set(0.95 + Math.sin(t * 10.2) * 0.06, 0.94 + Math.cos(t * 12.1) * 0.09, 1);
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
