import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/jsm/controls/OrbitControls.js';
import { createStage } from './stage.js';
import {
  WORLD_ITEMS,
  CHARACTER_ITEMS,
  OBJECT_ITEMS,
  type CameraViewSpec,
  type CharacterRigHandle,
  type ObjectController,
  type ObjectItem,
  type TabKey,
  type WorldController,
} from './catalog';
import { inspectThreeRegion, type NormRect, type RegionInspection } from './regionInspect';
import {
  applyStyleToObjectTree,
  computeAssetMetrics,
  disposeStyleOverrides,
  resolveToneMapping,
  type AssetMetrics,
} from './applyStudioStyle';
import { setShimFrame, setShimVideoConfig } from './remotion-shim';
import {
  getAspectDimensions,
  getCssGradeFilter,
  stepTimeByCadence,
  type StyleProfile,
} from './styleProfile';

export interface ViewportMetrics extends AssetMetrics {
  minY?: number;
  error?: string | null;
}

export interface ViewportInspectHandle {
  inspectRegion: (rect: NormRect) => RegionInspection | null;
  resetCamera: () => void;
  setTime: (timeSec: number) => void;
  stepFrames: (deltaFrames: number) => void;
}

export interface ViewportProps {
  tab: TabKey;
  selectedId: string;
  label?: string;
  mood: string;
  camPreset: string;
  camResetTick?: number;
  playing: boolean;
  animSpeed?: number;
  showPlinth?: boolean;
  move: string;
  expression: string;
  viseme?: string;
  rightProp: string;
  leftProp: string;
  emotionTint: number;
  outlineScale: number;
  lineupMode: boolean;
  propStyle: 'clean' | 'match';
  propState: Record<string, any>;
  styleProfile?: StyleProfile;
  onTimeSample?: (timeSec: number) => void;
  onMetrics?: (m: ViewportMetrics) => void;
}

function computePresetCam(
  preset: string,
  center: THREE.Vector3,
  radius: number,
  aspect: number,
  defaultCam?: CameraViewSpec,
  boxSize?: THREE.Vector3,
  styleFov?: number,
) {
  const baseFov =
    typeof styleFov === 'number' && styleFov >= 24 && styleFov <= 113 ? styleFov : 38;
  const safeAspect = Math.max(0.45, aspect || 1);
  const fitDistance = (fovDeg: number, dir: THREE.Vector3, pad: number) => {
    const vFov = THREE.MathUtils.degToRad(fovDeg);
    const tanV = Math.max(0.05, Math.tan(vFov * 0.5));
    const tanH = Math.max(0.05, tanV * safeAspect);
    if (boxSize) {
      const upRef = Math.abs(dir.y) > 0.96 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(upRef, dir).normalize();
      const up = new THREE.Vector3().crossVectors(dir, right).normalize();
      const hx = boxSize.x * 0.5;
      const hy = boxSize.y * 0.5;
      const hz = boxSize.z * 0.5;
      const halfW = Math.abs(right.x) * hx + Math.abs(right.y) * hy + Math.abs(right.z) * hz;
      const halfH = Math.abs(up.x) * hx + Math.abs(up.y) * hy + Math.abs(up.z) * hz;
      const halfD = Math.abs(dir.x) * hx + Math.abs(dir.y) * hy + Math.abs(dir.z) * hz;
      return Math.max(1.2, Math.max(halfH / tanV, halfW / tanH) * pad + halfD);
    }
    return Math.max(1.8, Math.max(radius / tanV, radius / tanH) * pad);
  };

  if (preset === 'hero' && defaultCam?.pos && defaultCam?.target) {
    const fov = defaultCam.fov ?? baseFov;
    const target = new THREE.Vector3(...defaultCam.target);
    const pos = new THREE.Vector3(...defaultCam.pos);
    const dir = pos.clone().sub(target);
    const curDist = Math.max(0.5, dir.length());
    dir.normalize();
    const reqDist = fitDistance(fov, dir, 1.12);
    if (reqDist > curDist && (!boxSize || boxSize.length() < 30)) {
      pos.copy(target).addScaledVector(dir, reqDist);
    }
    return { pos, target, fov };
  }

  let dir = new THREE.Vector3(0.56, 0.48, 0.85).normalize();
  let fov = baseFov;
  let pad = 1.2;
  switch (preset) {
    case 'front': dir = new THREE.Vector3(0, 0.16, 1).normalize(); break;
    case 'side':  dir = new THREE.Vector3(1, 0.14, 0).normalize(); break;
    case 'back':  dir = new THREE.Vector3(0, 0.18, -1).normalize(); break;
    case 'top':   dir = new THREE.Vector3(0, 0.96, 0.28).normalize(); break;
    case 'close': dir = new THREE.Vector3(0.32, 0.28, 0.9).normalize(); fov = Math.max(24, baseFov - 10); pad = 0.78; break;
    default:      break;
  }
  const d = fitDistance(fov, dir, pad);
  return {
    pos: center.clone().addScaledVector(dir, d),
    target: center.clone(),
    fov,
  };
}

function computeContentBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    if (mesh.userData?.isStudioHelper === true) return;
    if (mesh.name === 'ReferenceGrid' || mesh.name.endsWith('_CreaseOutline')) return;
    tmp.setFromObject(mesh);
    if (!tmp.isEmpty()) box.union(tmp);
  });
  return box;
}

export const ThreeViewport = forwardRef<ViewportInspectHandle, ViewportProps>(
  function ThreeViewport(props, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const frameRef = useRef<HTMLDivElement | null>(null);
    const onTimeSampleRef = useRef(props.onTimeSample);
    onTimeSampleRef.current = props.onTimeSample;

    const [safeBoxSize, setSafeBoxSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isSwapping, setIsSwapping] = useState(false);
    const swapTokenRef = useRef(0);
    const animSpeedRef = useRef(props.animSpeed ?? 1);
    animSpeedRef.current = props.animSpeed ?? 1;

    const runtimeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      stage: ReturnType<typeof createStage>;
      plinthGroup: THREE.Group;
      plinthDisposables: Array<{ dispose: () => void }>;
      assetGroup: THREE.Group;
      activeWorld: WorldController | null;
      activeChars: CharacterRigHandle[];
      activeProp: ObjectController | null;
      activeObjMeta: ObjectItem | null;
      activeTab: TabKey;
      animTime: number;
      playing: boolean;
      activeMood: string;
      styleProfile?: StyleProfile;
      defaultCam?: CameraViewSpec;
      boundsCenter: THREE.Vector3;
      boundsSize: THREE.Vector3;
      boundsRadius: number;
      lastTimeEmitMs: number;
    } | null>(null);

    const evaluateCurrentPose = (rt: NonNullable<typeof runtimeRef.current>, dt = 0) => {
      const sp = rt.styleProfile;
      const fps = sp?.animation.targetFps ?? 30;
      const evalTime = sp
        ? stepTimeByCadence(rt.animTime, fps, sp.animation.cadence)
        : rt.animTime;
      setShimFrame(Math.floor(evalTime * fps + 1e-6));
      const worldStyle = sp && rt.activeMood
        ? ({ ...sp, lighting: { ...sp.lighting, mood: rt.activeMood } } as StyleProfile)
        : sp;
      try {
        rt.scene.userData.camera = rt.camera;
        if (rt.activeWorld?.update) rt.activeWorld.update(evalTime, dt, rt.camera, worldStyle);
        for (const c of rt.activeChars) c?.update?.(evalTime, dt, rt.camera.position);
        if (rt.activeProp?.update) rt.activeProp.update(evalTime, dt, worldStyle);
      } catch {
        // Keep render loop alive even if an individual asset update throws
      }
    };

    const applyCamPreset = (rt: NonNullable<typeof runtimeRef.current>, preset: string, tab: TabKey) => {
      const cam = computePresetCam(
        preset,
        rt.boundsCenter,
        rt.boundsRadius,
        rt.camera.aspect,
        rt.defaultCam,
        tab === 'worlds' ? undefined : rt.boundsSize,
        rt.styleProfile?.camera.defaultFov,
      );
      rt.camera.fov = cam.fov;
      if (tab === 'worlds') {
        rt.camera.near = rt.defaultCam?.near ?? 0.25;
        rt.camera.far = rt.defaultCam?.far ?? 6500;
      } else {
        rt.camera.near = rt.defaultCam?.near ?? 0.08;
        rt.camera.far = rt.defaultCam?.far ?? 120;
      }
      rt.camera.position.copy(cam.pos);
      rt.camera.updateProjectionMatrix();
      rt.controls.target.copy(cam.target);
      rt.controls.update();
    };

    useImperativeHandle(ref, () => ({
      inspectRegion: (rect: NormRect) => {
        const rt = runtimeRef.current;
        if (!rt) return null;
        return inspectThreeRegion(rt.camera, rt.controls.target, rt.assetGroup, rect);
      },
      resetCamera: () => {
        const rt = runtimeRef.current;
        if (!rt) return;
        applyCamPreset(rt, props.camPreset, rt.activeTab);
      },
      setTime: (timeSec: number) => {
        const rt = runtimeRef.current;
        if (!rt) return;
        rt.animTime = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0);
        evaluateCurrentPose(rt, 0);
        onTimeSampleRef.current?.(rt.animTime);
      },
      stepFrames: (deltaFrames: number) => {
        const rt = runtimeRef.current;
        if (!rt) return;
        const fps = rt.styleProfile?.animation.targetFps ?? 30;
        const stepSec = deltaFrames / Math.max(1, fps);
        rt.animTime = Math.max(0, rt.animTime + stepSec);
        evaluateCurrentPose(rt, stepSec);
        onTimeSampleRef.current?.(rt.animTime);
      },
    }));

    function clearAssets(rt: NonNullable<typeof runtimeRef.current>) {
      disposeStyleOverrides(rt.assetGroup);
      try { rt.activeWorld?.dispose?.(); } catch {}
      for (const c of rt.activeChars) { try { c?.dispose?.(); } catch {} }
      try { rt.activeProp?.dispose?.(); } catch {}
      rt.assetGroup.clear();
      rt.activeWorld = null;
      rt.activeChars = [];
      rt.activeProp = null;
      rt.activeObjMeta = null;
      rt.defaultCam = undefined;
    }

    function reportMetrics(rt: NonNullable<typeof runtimeRef.current>, minY?: number, error: string | null = null) {
      rt.renderer.render(rt.scene, rt.camera);
      const geomStats = computeAssetMetrics(rt.assetGroup, rt.renderer);
      props.onMetrics?.({ ...geomStats, minY, error });
    }

    useEffect(() => {
      const el = mountRef.current;
      if (!el) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(el.clientWidth || 800, el.clientHeight || 600);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap; // r187 removed PCFSoftShadowMap
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#181B24');
      scene.userData.camera = null;

      const camera = new THREE.PerspectiveCamera(40, (el.clientWidth || 800) / Math.max(1, el.clientHeight || 600), 0.08, 120);
      camera.position.set(1.8, 1.5, 3.8);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.target.set(0, 0.75, 0);
      controls.update();

      const stage = createStage(scene, renderer, { shadowMapSize: 1024 });

      const plinthGroup = new THREE.Group();
      plinthGroup.name = 'StudioPlinthGroup';
      plinthGroup.userData.isStudioHelper = true;

      const floorGeo = new THREE.PlaneGeometry(40, 40);
      const floorMat = new THREE.MeshStandardMaterial({ color: '#20242F', roughness: 0.96, metalness: 0.0 });
      const baseFloor = new THREE.Mesh(floorGeo, floorMat);
      baseFloor.name = 'StudioFloor';
      baseFloor.userData.isStudioHelper = true;
      baseFloor.userData.isGround = true;
      baseFloor.rotation.x = -Math.PI / 2;
      baseFloor.position.y = -0.06;
      baseFloor.receiveShadow = true;
      plinthGroup.add(baseFloor);

      const discGeo = new THREE.CylinderGeometry(2.3, 2.42, 0.06, 48);
      const discMat = new THREE.MeshStandardMaterial({ color: '#2F3545', roughness: 0.88, metalness: 0.04 });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.name = 'StudioPlinth';
      disc.userData.isStudioHelper = true;
      disc.userData.isGround = true;
      disc.position.y = -0.03;
      disc.receiveShadow = true;
      plinthGroup.add(disc);
      scene.add(plinthGroup);

      const assetGroup = new THREE.Group();
      scene.add(assetGroup);

      const rt = {
        renderer,
        scene,
        camera,
        controls,
        stage,
        plinthGroup,
        plinthDisposables: [floorGeo, floorMat, discGeo, discMat],
        assetGroup,
        activeWorld: null as WorldController | null,
        activeChars: [] as CharacterRigHandle[],
        activeProp: null as ObjectController | null,
        activeObjMeta: null as ObjectItem | null,
        activeTab: props.tab,
        animTime: 0,
        playing: props.playing,
        activeMood: props.mood || 'GoldenHour',
        styleProfile: props.styleProfile,
        defaultCam: undefined as CameraViewSpec | undefined,
        boundsCenter: new THREE.Vector3(0, 0.75, 0),
        boundsSize: new THREE.Vector3(1.8, 1.8, 1.8),
        boundsRadius: 1.4,
        lastTimeEmitMs: 0,
      };
      runtimeRef.current = rt;

      const ro = new ResizeObserver(() => {
        if (!el || !runtimeRef.current) return;
        const w = el.clientWidth || 1;
        const h = el.clientHeight || 1;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        setSafeBoxSize({ w, h });
      });
      ro.observe(el);

      let last = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (document.hidden) {
          last = now;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        if (rt.playing) {
          rt.animTime += dt * animSpeedRef.current;
          if (now - rt.lastTimeEmitMs >= 80) {
            rt.lastTimeEmitMs = now;
            onTimeSampleRef.current?.(rt.animTime);
          }
        }
        evaluateCurrentPose(rt, rt.playing ? dt * animSpeedRef.current : 0);
        controls.update();
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        clearAssets(rt);
        for (const d of rt.plinthDisposables) d.dispose();
        scene.remove(plinthGroup, assetGroup);
        stage.dispose();
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
        runtimeRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (runtimeRef.current) runtimeRef.current.playing = props.playing;
    }, [props.playing]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      rt.plinthGroup.visible = (props.showPlinth ?? true) && props.tab !== 'worlds';
    }, [props.showPlinth, props.tab]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      rt.styleProfile = props.styleProfile;
      rt.activeMood = props.mood || props.styleProfile?.lighting.mood || 'GoldenHour';
      if (props.styleProfile) {
        const { width, height } = getAspectDimensions(props.styleProfile.camera.aspect);
        setShimVideoConfig({ fps: props.styleProfile.animation.targetFps, width, height });
        rt.renderer.toneMapping = resolveToneMapping(props.styleProfile.lighting.toneMapping);
        applyStyleToObjectTree(
          rt.assetGroup,
          props.styleProfile,
          props.tab === 'editor' ? 'worlds' : props.tab,
        );
        if (!rt.playing) {
          evaluateCurrentPose(rt, 0);
        }
      }
      rt.stage.applyMood(props.mood || 'GoldenHour', {
        target: [rt.boundsCenter.x, rt.boundsCenter.y, rt.boundsCenter.z],
        exposureOffset: props.styleProfile?.lighting.exposureOffset ?? 0,
        fogScale: props.styleProfile?.lighting.fogScale ?? 1,
      });
    }, [props.mood, props.styleProfile, props.tab, props.selectedId, props.lineupMode]);

    // Decoupled live FOV update so dragging the FOV slider does NOT reset user's orbit angle
    useEffect(() => {
      const rt = runtimeRef.current;
      const fov = props.styleProfile?.camera.defaultFov;
      if (!rt || typeof fov !== 'number' || fov < 24 || fov > 113) return;
      if (rt.camera.fov !== fov) {
        rt.camera.fov = fov;
        rt.camera.updateProjectionMatrix();
      }
    }, [props.styleProfile?.camera.defaultFov]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;
      const token = ++swapTokenRef.current;
      setIsSwapping(true);

      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        if (token !== swapTokenRef.current) return;
        raf2 = requestAnimationFrame(() => {
          if (token !== swapTokenRef.current) return;
          clearAssets(rt);
          setLoadError(null);
          rt.animTime = 0;
          rt.activeTab = props.tab;
          onTimeSampleRef.current?.(0);

          try {
            if (props.tab === 'worlds') {
              const item = WORLD_ITEMS.find((w) => w.id === props.selectedId) || WORLD_ITEMS[0];
              if (!item) {
                rt.plinthGroup.visible = props.showPlinth ?? true;
                props.onMetrics?.({ triangles: 0, meshes: 0, materials: 0, textures: 0, minY: undefined, error: null });
                return;
              }
              rt.plinthGroup.visible = false;
              const w = item.create({ includeProps: true, styleProfile: props.styleProfile });
              rt.activeWorld = w;
              rt.assetGroup.add(w.group);
              rt.defaultCam = w.cam ?? w.anchors?.defaultCam ?? item.cam;
              const box = computeContentBounds(w.group);
              const size = new THREE.Vector3();
              box.getSize(size);
              if (rt.defaultCam?.target) {
                rt.boundsCenter.set(...rt.defaultCam.target);
              } else {
                rt.boundsCenter.set(0, 1.0, -0.4);
              }
              rt.boundsSize.copy(size);
              if (rt.defaultCam?.pos && rt.defaultCam?.target) {
                const dist = new THREE.Vector3(...rt.defaultCam.pos).distanceTo(
                  new THREE.Vector3(...rt.defaultCam.target),
                );
                rt.boundsRadius = Math.max(2.4, Math.min(28, dist * 0.68));
              } else {
                rt.boundsRadius = Math.max(1.8, Math.min(8.0, Math.max(size.x, size.y) * 0.42));
              }
              rt.activeMood = props.mood || item.mood;
              rt.stage.applyMood(rt.activeMood, {
                target: [rt.boundsCenter.x, rt.boundsCenter.y, rt.boundsCenter.z],
                exposureOffset: props.styleProfile?.lighting.exposureOffset ?? 0,
                fogScale: props.styleProfile?.lighting.fogScale ?? 1,
              });
              if (props.styleProfile) applyStyleToObjectTree(rt.assetGroup, props.styleProfile, 'worlds');
              applyCamPreset(rt, props.camPreset, 'worlds');
              reportMetrics(rt, box.isEmpty() ? undefined : Number(box.min.y.toFixed(3)));
            } else if (props.tab === 'characters') {
              rt.plinthGroup.visible = props.showPlinth ?? true;
              if (!CHARACTER_ITEMS.length) {
                props.onMetrics?.({ triangles: 0, meshes: 0, materials: 0, textures: 0, minY: undefined, error: null });
                return;
              }
              if (props.lineupMode) {
                const spacing = 1.08;
                const totalW = (CHARACTER_ITEMS.length - 1) * spacing;
                CHARACTER_ITEMS.forEach((item, idx) => {
                  const c = item.create({ move: props.move, styleProfile: props.styleProfile });
                  if (!c?.group) return;
                  c.group.position.set(-totalW / 2 + idx * spacing, 0, 0);
                  c.setOutlineScale?.(props.outlineScale);
                  rt.assetGroup.add(c.group);
                  rt.activeChars.push(c);
                });
                rt.boundsCenter.set(0, 0.85, 0);
                rt.boundsRadius = Math.max(2.2, CHARACTER_ITEMS.length * 0.45);
                rt.defaultCam = undefined;
              } else {
                const item = CHARACTER_ITEMS.find((c) => c.id === props.selectedId) || CHARACTER_ITEMS[0];
                if (!item) return;
                const c = item.create({ styleProfile: props.styleProfile });
                rt.assetGroup.add(c.group);
                rt.activeChars.push(c);
                c.setMove?.(props.move);
                c.setExpression?.(props.expression);
                c.setViseme?.(props.viseme ?? 'closed');
                c.setHandProps?.(props.rightProp, props.leftProp);
                c.setEmotionTint?.(props.emotionTint);
                c.setOutlineScale?.(props.outlineScale);
                c.update?.(0, 0, rt.camera.position);
                rt.boundsCenter.set(0, 1.55, 0);
                rt.boundsRadius = 2.15;
                rt.defaultCam = item.cam ?? c.cam;
              }
              if (props.styleProfile) applyStyleToObjectTree(rt.assetGroup, props.styleProfile, 'characters');
              const box = computeContentBounds(rt.assetGroup);
              const charSize = new THREE.Vector3();
              box.getSize(charSize);
              rt.boundsSize.copy(charSize);
              applyCamPreset(rt, props.camPreset, 'characters');
              reportMetrics(rt, box.isEmpty() ? undefined : Number(box.min.y.toFixed(3)));
            } else if (props.tab === 'objects') {
              rt.plinthGroup.visible = props.showPlinth ?? true;
              const item = OBJECT_ITEMS.find((o) => o.id === props.selectedId) || OBJECT_ITEMS[0];
              if (!item) {
                props.onMetrics?.({ triangles: 0, meshes: 0, materials: 0, textures: 0, minY: undefined, error: null });
                return;
              }
              const handle = item.creator({ styleProfile: props.styleProfile });
              rt.activeProp = handle;
              rt.activeObjMeta = item;
              const grp = handle?.group;
              if (grp) rt.assetGroup.add(grp);
              if (grp) item.setStyleMode?.(grp, props.propStyle);
              if (props.propState && Object.keys(props.propState).length && handle?.setState) {
                handle.setState(props.propState);
              }
              handle?.update?.(0.35, 0, props.styleProfile);
              if (props.styleProfile) applyStyleToObjectTree(rt.assetGroup, props.styleProfile, 'objects');
              const box = computeContentBounds(rt.assetGroup);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              box.getSize(size);
              box.getCenter(center);
              rt.boundsCenter.copy(center);
              rt.boundsSize.copy(size);
              rt.boundsRadius = Math.max(0.45, Math.max(size.x, size.y, size.z) * 0.72);
              rt.defaultCam = item.cam ?? handle?.cam;
              applyCamPreset(rt, props.camPreset, 'objects');
              reportMetrics(rt, box.isEmpty() ? undefined : Number(box.min.y.toFixed(3)));
            }
          } catch (e: any) {
            const msg = e?.message || String(e);
            setLoadError(msg);
            props.onMetrics?.({ triangles: 0, meshes: 0, materials: 0, textures: 0, error: msg });
          } finally {
            requestAnimationFrame(() => {
              if (token === swapTokenRef.current) setIsSwapping(false);
            });
          }
        });
      });

      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }, [props.tab, props.selectedId, props.lineupMode]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt || props.tab !== 'characters') return;
      for (const c of rt.activeChars) {
        c.setMove?.(props.move);
        c.setOutlineScale?.(props.outlineScale);
        if (!props.lineupMode) {
          c.setExpression?.(props.expression);
          c.setViseme?.(props.viseme ?? 'closed');
          c.setHandProps?.(props.rightProp, props.leftProp);
          c.setEmotionTint?.(props.emotionTint);
        }
        if (!rt.playing) {
          c.update?.(rt.animTime, 0, rt.camera.position);
        }
      }
    }, [
      props.move,
      props.expression,
      props.viseme,
      props.rightProp,
      props.leftProp,
      props.emotionTint,
      props.outlineScale,
      props.tab,
      props.lineupMode,
    ]);

    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt || props.tab !== 'objects' || !rt.activeProp) return;
      const grp = rt.activeProp?.group;
      if (grp) {
        try { rt.activeObjMeta?.setStyleMode?.(grp, props.propStyle); } catch {}
      }
      if (props.propState && Object.keys(props.propState).length && rt.activeProp?.setState) {
        try { rt.activeProp.setState(props.propState); } catch {}
      }
      if (props.styleProfile) {
        applyStyleToObjectTree(rt.assetGroup, props.styleProfile, 'objects');
      }
    }, [props.propStyle, props.propState, props.styleProfile, props.tab]);

    // Explicit cam preset change or reset click snaps camera to preset
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt || props.tab === 'audio') return;
      applyCamPreset(rt, props.camPreset, props.tab);
    }, [props.camPreset, props.camResetTick]);

    const sp = props.styleProfile;
    const gradeFilter = sp ? getCssGradeFilter(sp) : undefined;

    // Exact pixel safe-frame sizing from container dimensions (Safari-safe, zero clipping)
    const ratioNum = sp?.camera.aspect === '9:16' ? 9 / 16 : sp?.camera.aspect === '1:1' ? 1 : 16 / 9;
    const pad = 48;
    const availW = Math.max(0, safeBoxSize.w - pad);
    const availH = Math.max(0, safeBoxSize.h - pad);
    let safeW = availW;
    let safeH = ratioNum > 0 ? safeW / ratioNum : availH;
    if (safeH > availH) {
      safeH = availH;
      safeW = safeH * ratioNum;
    }

    return (
      <div className="w-full h-full p-3 bg-background-full">
        <div
          ref={frameRef}
          className="relative w-full h-full overflow-hidden rounded-[20px] bg-background-secondary-default shadow-md"
        >
          <div ref={mountRef} className="w-full h-full" style={gradeFilter ? { filter: gradeFilter } : undefined} />
        {sp && sp.post.vignette > 0.01 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at center, transparent 48%, rgba(0, 0, 0, ${sp.post.vignette}) 100%)`,
            }}
          />
        )}
        {sp && sp.post.grain > 0.01 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              opacity: sp.post.grain * 0.45,
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.22) 0.5px, transparent 0.5px), radial-gradient(rgba(0,0,0,0.22) 0.5px, transparent 0.5px)',
              backgroundSize: '3px 3px',
              backgroundPosition: '0 0, 1.5px 1.5px',
            }}
          />
        )}
        {sp?.camera.showSafeFrame && safeW > 20 && safeH > 20 && (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              style={{
                width: `${Math.round(safeW)}px`,
                height: `${Math.round(safeH)}px`,
                boxShadow: '0 0 0 1px rgba(255,255,255,0.42), 0 0 0 9999px rgba(0,0,0,0.24)',
              }}
            />
          </div>
        )}
        <div
          aria-hidden={!isSwapping}
          className={`pointer-events-none absolute inset-0 backdrop-blur-xl transition-opacity duration-200 ease-out ${
            isSwapping ? 'opacity-100 animate-pulse bg-background-secondary-default/70' : 'opacity-0 bg-background-secondary-default/0'
          }`}
        />
        {loadError && (
          <div className="absolute inset-x-6 top-6 rounded-xl bg-background-secondary-default px-4 py-3 text-body-regular text-text-primary shadow-md">
            Failed to render asset: <span className="text-text-secondary">{loadError}</span>
          </div>
        )}
        </div>
      </div>
    );
  },
);
