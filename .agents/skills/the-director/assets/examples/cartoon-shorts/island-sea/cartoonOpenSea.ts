/**
 * Open Sea & Reflected Cartoon Sky World (`loc_cartoon_open_sea`).
 * Lets you preview the procedural `Sea` shader with the exact painted sky gradient,
 * drifting cumulus clouds, sun/moon disc, stars, golden glitter lane, and wave strokes
 * in isolation across all 12 Studio moods.
 */
import * as THREE from 'three';
import { Sea, WAVES } from './cartoonSea';
import type { StyleProfile } from '../../../style/styleProfile';
import { createCartoonSky } from './cartoonSky';
import { resolveSeaSkyTheme } from './moodPalette';

export interface OpenSeaWorldHandle {
  group: THREE.Group;
  update: (t: number, dt?: number, camera?: THREE.Camera, styleProfile?: StyleProfile) => void;
  dispose: () => void;
  mood: string;
  cam: { pos: [number, number, number]; target: [number, number, number]; fov: number; near: number; far: number };
}

export function createCartoonOpenSeaWorld(opts: { mood?: string; styleProfile?: StyleProfile } = {}): OpenSeaWorldHandle {
  const group = new THREE.Group();
  group.name = 'CartoonOpenSeaWorld';

  const sky = createCartoonSky(group, 2600);
  const sea = new Sea(group, WAVES, { rings: 120, sides: 128, radius: 2800, doubleSide: true });
  sea.drift = (t) => [t * 0.35, t * 0.12];

  // Subtle floating wooden bobber/buoy in the midground so wave height & scale read clearly
  const buoyGeo = new THREE.CylinderGeometry(0.45, 0.56, 1.35, 16);
  const buoyMat = new THREE.MeshStandardMaterial({ color: '#e5523d', roughness: 0.58, metalness: 0.05 });
  const stripeGeo = new THREE.CylinderGeometry(0.49, 0.51, 0.32, 16);
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#fff3d9', roughness: 0.6, metalness: 0.0 });
  const buoy = new THREE.Group();
  buoy.name = 'ScaleReferenceBuoy';
  const body = new THREE.Mesh(buoyGeo, buoyMat);
  body.position.y = 0.25;
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.y = 0.48;
  buoy.add(body, stripe);
  group.add(buoy);

  const initialMood = opts.mood ?? opts.styleProfile?.lighting.mood ?? 'GoldenHour';
  let activeTheme = resolveSeaSkyTheme(initialMood, opts.styleProfile);

  return {
    group,
    mood: initialMood,
    cam: {
      pos: [0, 4.2, 14.5],
      target: [-3.5, 2.2, -32.0],
      fov: opts.styleProfile?.camera.defaultFov ?? 87.7,
      near: 0.25,
      far: 6500,
    },
    update(t, _dt, camera, styleProfile) {
      if (!camera) return;
      activeTheme = resolveSeaSkyTheme(styleProfile?.lighting.mood ?? initialMood, styleProfile);
      sky.update(t, camera, activeTheme.sky);

      const bx = -4.5;
      const bz = -10.0;
      const pose = sea.floatHull(bx, bz, 0.2, 1.1, 1.1, t);
      buoy.position.set(bx, pose.y, bz);
      buoy.rotation.set(pose.rx, 0.25, pose.rz);
      sea.foam = [{ a: [bx, bz], b: [bx, bz], r: 0.62 }];

      sea.update(t, camera, {
        ...activeTheme.sea,
        sun: sky.sunDir,
        sunCol: activeTheme.sky.sunCol,
        skyPalette: activeTheme.sky,
      });
    },
    dispose() {
      sky.dispose();
      sea.dispose();
      buoyGeo.dispose();
      buoyMat.dispose();
      stripeGeo.dispose();
      stripeMat.dispose();
    },
  };
}
