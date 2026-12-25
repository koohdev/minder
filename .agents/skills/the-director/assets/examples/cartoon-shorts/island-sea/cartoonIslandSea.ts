/**
 * Complete Hero World: Cartoon Island, Sea & Reflected Sky (`loc_cartoon_island_sea`).
 *
 * Combines:
 *   - Camera-centered procedural painted sky dome (gradient, drifting puffy clouds, sun/moon, stars)
 *   - Procedural `Sea` shader reflecting the exact sky/clouds/sun, turquoise shallows & lapping surf rings
 *   - Sculpted Little Cartoon Island (bluff, beach shack, "COVE" dock, campfire, palms, rocks, starfish)
 *   - Floating painted wooden Rowboat tethered by a catenary mooring rope (`sea.floatHull()`)
 *   - Striped red & cream Channel Buoy with gentle blinking beacon + foam capsule
 *   - 4 circling articulated Cartoon Seagulls soaring above the island
 *   - Warm local PointLights for lantern, shack window, and campfire (cool/warm night contrast!)
 */
import * as THREE from 'three';
import { Sea, WAVES } from './cartoonSea';
import { buildCartoonIsland, ISLAND_ZONE } from './cartoonIsland';
import { buildCartoonRowboat } from './cartoonRowboat';
import { makeBuoyTexture } from './paintedTextures';
import type { StyleProfile } from '../../../style/styleProfile';
import { createCartoonSky } from './cartoonSky';
import { resolveSeaSkyTheme } from './moodPalette';

export interface IslandSeaWorldHandle {
  group: THREE.Group;
  update: (t: number, dt?: number, camera?: THREE.Camera, styleProfile?: StyleProfile) => void;
  dispose: () => void;
  mood: string;
  anchors: Record<string, [number, number, number]>;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number; near: number; far: number };
}

interface GullRig {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

function buildSeagulls(parent: THREE.Object3D, disposables: Array<{ dispose: () => void }>): GullRig[] {
  const bodyGeo = new THREE.CapsuleGeometry(0.08, 0.28, 4, 8);
  bodyGeo.rotateX(Math.PI / 2);
  const beakGeo = new THREE.ConeGeometry(0.032, 0.14, 5);
  beakGeo.rotateX(Math.PI / 2);
  const wingInGeo = new THREE.BoxGeometry(0.46, 0.025, 0.18);
  const wingOutGeo = new THREE.BoxGeometry(0.38, 0.02, 0.12);
  const tailGeo = new THREE.BoxGeometry(0.18, 0.02, 0.2);

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fcfaf2', roughness: 0.72, metalness: 0.0 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#3b4352', roughness: 0.8, metalness: 0.0 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f5a623', roughness: 0.65, metalness: 0.0 });
  disposables.push(bodyGeo, beakGeo, wingInGeo, wingOutGeo, tailGeo, whiteMat, tipMat, beakMat);

  const specs = [
    { radius: 6.4, height: 6.8, speed: 0.36, phase: 0.2, centerX: -0.6, centerZ: -0.8 },
    { radius: 7.8, height: 8.2, speed: 0.29, phase: 2.3, centerX: 0.8, centerZ: -1.6 },
    { radius: 5.1, height: 5.9, speed: 0.41, phase: 4.1, centerX: -1.2, centerZ: 0.5 },
    { radius: 9.2, height: 9.4, speed: 0.24, phase: 5.2, centerX: 0.2, centerZ: -2.4 },
  ];

  return specs.map((sp, i) => {
    const root = new THREE.Group();
    root.name = `Seagull_${i}`;

    const body = new THREE.Mesh(bodyGeo, whiteMat);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0.01, 0.24);
    const tail = new THREE.Mesh(tailGeo, whiteMat);
    tail.position.set(0, 0.02, -0.22);

    const makeWing = (side: -1 | 1) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(side * 0.07, 0.03, 0.02);
      const inner = new THREE.Mesh(wingInGeo, whiteMat);
      inner.position.set(side * 0.22, 0, 0);
      const outer = new THREE.Mesh(wingOutGeo, tipMat);
      outer.position.set(side * 0.58, -0.02, -0.03);
      outer.rotation.z = side * -0.18;
      outer.rotation.y = side * 0.14;
      wPivot.add(inner, outer);
      return wPivot;
    };

    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    root.add(body, beak, tail, leftWing, rightWing);
    parent.add(root);

    return { root, leftWing, rightWing, ...sp };
  });
}

export function createCartoonIslandSeaWorld(
  opts: { mood?: string; styleProfile?: StyleProfile; signText?: string } = {}
): IslandSeaWorldHandle {
  const group = new THREE.Group();
  group.name = 'CartoonIslandSeaWorld';
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Procedural painted cartoon sky dome (sun/moon, drifting puffy clouds, stars)
  const sky = createCartoonSky(group, 2600);

  // 2. Procedural Sea shader with full reflected cartoon sky, clouds & turquoise island shallows
  const sea = new Sea(group, WAVES, { rings: 120, sides: 128, radius: 2800, doubleSide: true });
  sea.islandZone = ISLAND_ZONE;
  sea.drift = (t) => [t * 0.26, t * 0.08];

  // 3. Sculpted Little Cartoon Island (hide standalone cutaway water collar!)
  const island = buildCartoonIsland({
    showWaterCollar: false,
    campfireOn: true,
    nightGlow: 0.9,
    signText: opts.signText,
  });
  group.add(island.group);

  // 4. Floating painted wooden Rowboat moored next to the dock
  const boat = buildCartoonRowboat({ lanternLit: true });
  const boatX = 3.95;
  const boatZ = 5.45;
  const boatHeading = -1.18;
  group.add(boat.group);

  // Dynamic sagging mooring rope connecting dock bollard <-> boat bow cleat (zero per-frame alloc)
  const ropeSamples = 18;
  const ropePosArr = new Float32Array((ropeSamples + 1) * 3);
  const ropeGeo = new THREE.BufferGeometry();
  const ropePosAttr = new THREE.BufferAttribute(ropePosArr, 3);
  ropeGeo.setAttribute('position', ropePosAttr);
  const ropeMat = new THREE.LineBasicMaterial({ color: '#d6ba84' });
  const ropeLine = new THREE.Line(ropeGeo, ropeMat);
  ropeLine.name = 'MooringRope';
  ropeLine.frustumCulled = false;
  group.add(ropeLine);
  disposables.push(ropeMat);

  // 5. Striped red & cream coastal channel buoy in left midground (FG/MG/BG depth layering!)
  const buoyTex = makeBuoyTexture();
  disposables.push(buoyTex);
  const buoy = new THREE.Group();
  buoy.name = 'ChannelBuoy';
  const buoyBodyGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.38, 16);
  const buoyConeGeo = new THREE.ConeGeometry(0.26, 0.72, 12);
  const buoyBeaconGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const buoyBodyMat = new THREE.MeshStandardMaterial({ map: buoyTex, roughness: 0.62, metalness: 0.06 });
  const buoyIronMat = new THREE.MeshStandardMaterial({ color: '#39414d', roughness: 0.48, metalness: 0.7 });
  const buoyBeaconMat = new THREE.MeshStandardMaterial({
    color: '#ffe082',
    emissive: '#ffaa22',
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  disposables.push(buoyBodyGeo, buoyConeGeo, buoyBeaconGeo, buoyBodyMat, buoyIronMat, buoyBeaconMat);
  const buoyBody = new THREE.Mesh(buoyBodyGeo, buoyBodyMat);
  buoyBody.position.y = 0.28;
  buoyBody.castShadow = true;
  const buoyMast = new THREE.Mesh(buoyConeGeo, buoyIronMat);
  buoyMast.position.y = 1.24;
  buoyMast.castShadow = true;
  const buoyBeacon = new THREE.Mesh(buoyBeaconGeo, buoyBeaconMat);
  buoyBeacon.position.y = 1.66;
  buoy.add(buoyBody, buoyMast, buoyBeacon);
  group.add(buoy);

  const buoyX = -8.4;
  const buoyZ = 3.1;

  // 6. Circling cartoon seagulls overhead
  const gulls = buildSeagulls(group, disposables);

  // 7. Practical warm lights anchored to harbor lantern, campfire, and shack window + sky bounce
  const lanternAnchor = island.getAnchor('harborLantern');
  const fireAnchor = island.getAnchor('campfire');
  const lanternLight = new THREE.PointLight('#ffbd63', 1.4, 10, 1.8);
  lanternLight.position.set(lanternAnchor[0], lanternAnchor[1], lanternAnchor[2]);
  const fireLight = new THREE.PointLight('#ff8c38', 1.8, 9, 1.7);
  fireLight.position.set(fireAnchor[0], fireAnchor[1] + 0.3, fireAnchor[2]);
  const bounceLight = new THREE.DirectionalLight('#ffd9a8', 0.48);
  bounceLight.position.set(6, 4.5, 11); // warm gentle sky-water bounce illuminating beach front cleanly
  group.add(lanternLight, fireLight, bounceLight);

  const initialMood = opts.mood ?? opts.styleProfile?.lighting.mood ?? 'GoldenHour';
  const bollardPos = new THREE.Vector3(...island.getAnchor('dockBollard'));
  const bowLocal = new THREE.Vector3(...boat.getAnchor('bowCleat'));
  const bowWorld = new THREE.Vector3();
  const midPt = new THREE.Vector3();

  // Pre-bake static rock/shore foam capsules once (MAXE = 8): dock pilings, rowboat, buoy, rocks
  const dockFoamEnd: [number, number] = [1.65, 6.08];
  const dockFoamStart: [number, number] = [1.65, 3.6];

  return {
    group,
    mood: initialMood,
    anchors: {
      islandCenter: [0, 1.5, 0],
      dockBollard: island.getAnchor('dockBollard'),
      rowboat: [boatX, 0.25, boatZ],
      buoy: [buoyX, 0.4, buoyZ],
    },
    cam: {
      pos: [4.8, 3.5, 14.5],
      target: [-0.6, 1.4, -1.8],
      fov: opts.styleProfile?.camera.defaultFov ?? 87.7,
      near: 0.25,
      far: 6500,
    },
    update(t, _dt, camera, styleProfile) {
      if (!camera) return;
      const mood = styleProfile?.lighting.mood ?? initialMood;
      const theme = resolveSeaSkyTheme(mood, styleProfile);

      // Update painted sky dome centered on camera
      sky.update(t, camera, theme.sky);

      // Update island glow, palms & campfire flame
      island.setState({ nightGlow: theme.lanternGlow });
      island.update(t);

      // Practical lights follow mood + subtle ±4% flame flicker
      const flick = 1 + Math.sin(t * 9.3) * 0.04;
      lanternLight.intensity = theme.lanternGlow * 1.9 * flick;
      fireLight.intensity = theme.fireGlow * 2.2 * flick;
      bounceLight.color.set(theme.bounceColor);
      bounceLight.intensity = theme.bounceIntensity;

      // Float wooden rowboat in cove via `sea.floatHull()`
      const boatDriftX = boatX + Math.sin(t * 0.42) * 0.14;
      const boatDriftZ = boatZ + Math.cos(t * 0.36) * 0.12;
      const boatRy = boatHeading + Math.sin(t * 0.32) * 0.06;
      const boatPose = sea.floatHull(boatDriftX, boatDriftZ, boatRy, boat.length, boat.beam, t);
      boat.group.position.set(boatDriftX, boatPose.y - boat.waterlineY, boatDriftZ);
      boat.group.rotation.set(boatPose.rx, boatRy, boatPose.rz);
      boat.setState({ lanternLit: theme.lanternGlow > 0.3 });
      boat.update(t);

      // Update catenary mooring rope between dock bollard & moving rowboat bow
      boat.group.updateMatrixWorld(true);
      bowWorld.copy(bowLocal).applyMatrix4(boat.group.matrixWorld);
      for (let i = 0; i <= ropeSamples; i++) {
        const u = i / ropeSamples;
        midPt.lerpVectors(bollardPos, bowWorld, u);
        midPt.y -= Math.sin(u * Math.PI) * 0.32;
        ropePosArr[i * 3 + 0] = midPt.x;
        ropePosArr[i * 3 + 1] = midPt.y;
        ropePosArr[i * 3 + 2] = midPt.z;
      }
      ropePosAttr.needsUpdate = true;

      // Float channel buoy out in left midground with gentle blink
      const buoyPose = sea.floatHull(buoyX, buoyZ, 0.4, 1.15, 1.15, t + 1.2);
      buoy.position.set(buoyX, buoyPose.y, buoyZ);
      buoy.rotation.set(buoyPose.rx * 1.4, 0.4 + Math.sin(t * 0.25) * 0.15, buoyPose.rz * 1.4);
      const blink = Math.sin(t * 2.8) > 0.35 ? 2.4 : 0.25;
      buoyBeaconMat.emissiveIntensity = theme.lanternGlow > 0.4 ? blink : blink * 0.35;

      // Update seagulls gliding overhead
      for (const g of gulls) {
        const a = t * g.speed + g.phase;
        const gx = g.centerX + Math.cos(a) * g.radius;
        const gz = g.centerZ + Math.sin(a) * g.radius;
        const gy = g.height + Math.sin(t * 1.1 + g.phase) * 0.48;
        g.root.position.set(gx, gy, gz);
        // Face tangent along circular path + gentle inward bank
        g.root.rotation.set(0, -a, 0.22);
        const flap = Math.sin(t * 5.2 + g.phase * 2.1) * 0.42 + 0.12;
        g.leftWing.rotation.z = flap;
        g.rightWing.rotation.z = -flap;
      }

      // Capsule foam masks around boat, buoy, dock pilings & jutting rocks
      sea.foam = [
        { a: [boatDriftX - 0.85, boatDriftZ], b: [boatDriftX + 0.85, boatDriftZ], r: 0.65 },
        { a: [buoyX, buoyZ], b: [buoyX, buoyZ], r: 0.64 },
        { a: dockFoamStart, b: dockFoamEnd, r: 0.72 },
        { a: [-3.9, 0.0], b: [-3.6, 0.2], r: 0.9 },
        { a: [3.3, -0.2], b: [3.7, 0.4], r: 0.82 },
      ];

      // Update Sea shader with full reflected cartoon sky, clouds & island shallows
      sea.update(t, camera, {
        ...theme.sea,
        sun: sky.sunDir,
        sunCol: theme.sky.sunCol,
        skyPalette: theme.sky,
      });
    },
    dispose() {
      sky.dispose();
      sea.dispose();
      island.dispose();
      boat.dispose();
      ropeGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
