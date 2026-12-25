import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStage } from '../stage.js';
import { WORLD_ITEMS } from '../catalog';
import { createCartoonIslandSeaWorld } from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIslandSea';
import { getIslandHeight } from '../../../.agents/skills/the-director/assets/examples/cartoon-shorts/island-sea/cartoonIsland';
import {
  addCameraDrift,
  lerpPose,
  orbit,
  pan,
  pullBack,
  pushIn,
  zoomHit,
  type CameraPose,
} from '../../../.agents/skills/the-director/assets/camera/cameraMoves';
import { getCssGradeFilter, stepTimeByCadence, type StyleProfile } from '../styleProfile';
import { inspectThreeRegion, type NormRect, type RegionInspection } from '../regionInspect';
import { buildCartoonCharacter, type EditableCharacterHandle } from './cartoonCharacter';
import { buildEditorProp, type EditorPropHandle } from './editorProps';
import {
  computeShotRanges,
  type SceneActorInstance,
  type ScenePropInstance,
  type ShotConfig,
  type ShotRange,
  type StudioProject,
} from './projectSchema';

export interface SelectionRef {
  type: 'actor' | 'prop';
  uid: string;
}

export interface VideoEditorHandle {
  inspectRegion: (rect: NormRect) => RegionInspection | null;
  getCurrentCameraPose: () => CameraPose | null;
  captureFrameBlob: (opts: {
    timeSec: number;
    width: number;
    height: number;
    withCaptions: boolean;
  }) => Promise<Blob>;
  restoreViewportSize: () => void;
}

export interface VideoEditorViewportProps {
  project: StudioProject;
  styleProfile: StyleProfile;
  currentTimeSec: number;
  animSpeed?: number;
  playing: boolean;
  freeCam: boolean;
  selection: SelectionRef | null;
  annotating: boolean;
  onSelect: (sel: SelectionRef | null) => void;
  onEnterFreeCam: () => void;
  onMoveEntity: (sel: SelectionRef, pos: [number, number, number]) => void;
  onMetrics?: (m: { triangles: number; meshes: number; drawCalls?: number; shotTitle: string; mood: string }) => void;
}

function evaluateShotCamera(shot: ShotConfig, localFrame: number, totalShotFrames: number, fps: number): CameraPose {
  const start = shot.camStart;
  const end = shot.camEnd;
  const endF = Math.max(1, totalShotFrames - 1);
  let pose: CameraPose;

  switch (shot.cameraMove) {
    case 'hold':
      pose = { pos: [...start.pos], target: [...start.target], fov: start.fov };
      break;
    case 'pushIn':
      pose = lerpPose(start, end, localFrame, 0, endF, shot.easing);
      pose = pushIn(pose, 0.08, localFrame, 0, endF, shot.easing);
      break;
    case 'pullBack':
      pose = lerpPose(start, end, localFrame, 0, endF, shot.easing);
      pose = pullBack(pose, 0.06, localFrame, 0, endF, shot.easing);
      break;
    case 'orbit': {
      const sVec = new THREE.Vector3(start.pos[0] - start.target[0], 0, start.pos[2] - start.target[2]);
      const eVec = new THREE.Vector3(end.pos[0] - end.target[0], 0, end.pos[2] - end.target[2]);
      const r = Math.max(2, (sVec.length() + eVec.length()) * 0.5);
      const a0 = Math.atan2(sVec.x, sVec.z);
      const a1 = Math.atan2(eVec.x, eVec.z);
      const h = (start.pos[1] - start.target[1] + end.pos[1] - end.target[1]) * 0.5;
      pose = orbit(start.target, r, h, a0, a1, start.fov, localFrame, 0, endF, shot.easing);
      break;
    }
    case 'pan':
      pose = pan(start.pos, start.target, end.target, start.fov, localFrame, 0, endF, shot.easing);
      break;
    case 'zoomHit': {
      pose = lerpPose(start, end, localFrame, 0, endF, shot.easing);
      const hitF = Math.round(endF * 0.45);
      pose = zoomHit(pose, 10, localFrame, hitF, 12);
      break;
    }
    default:
      pose = lerpPose(start, end, localFrame, 0, endF, shot.easing);
  }

  return addCameraDrift(pose, localFrame, fps, shot.driftAmount ?? 0.3);
}

/** Word-by-word cartoon-shorts caption picker synced cleanly to shot progress. */
export function getCaptionWord(shot: ShotConfig, localFrame: number, durationFrames: number, mode: StyleProfile['post']['captions']): string {
  if (!shot.showCaptions || mode === 'none' || !shot.vo?.trim()) return '';
  const text = shot.vo.trim();
  if (mode === 'clean-subtitles') return text;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const progress = Math.max(0, Math.min(0.9999, localFrame / Math.max(1, durationFrames)));
  const idx = Math.floor(progress * words.length);
  return words[idx] ?? '';
}

function drawCaptionOnCtx(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number,
  placement: StyleProfile['post']['captionStyle'] = 'lower-third',
) {
  if (!text) return;
  const yPct = placement === 'center' ? 0.52 : placement === 'bottom' ? 0.86 : 0.7;
  const fontSize = Math.round(Math.max(18, Math.min(w, h) * 0.092));
  ctx.save();
  ctx.font = `900 ${fontSize}px "Montserrat", "Inter", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.22));
  ctx.strokeStyle = '#18101c';
  ctx.fillStyle = '#ffffff';

  const maxW = w * 0.84;
  if (ctx.measureText(text).width <= maxW) {
    ctx.strokeText(text, w * 0.5, h * yPct);
    ctx.fillText(text, w * 0.5, h * yPct);
  } else {
    // Simple wrap for clean-subtitles mode
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const wd of words) {
      const next = cur ? `${cur} ${wd}` : wd;
      if (ctx.measureText(next).width > maxW && cur) {
        lines.push(cur);
        cur = wd;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    const lh = fontSize * 1.12;
    const startY = h * yPct - ((lines.length - 1) * lh) * 0.5;
    lines.forEach((ln, i) => {
      ctx.strokeText(ln, w * 0.5, startY + i * lh);
      ctx.fillText(ln, w * 0.5, startY + i * lh);
    });
  }
  ctx.restore();
}

function tagSelectable(obj: THREE.Object3D, type: 'actor' | 'prop', uid: string) {
  obj.traverse((child) => {
    child.userData.editorType = type;
    child.userData.editorUid = uid;
  });
}

export const VideoEditorViewport = forwardRef<VideoEditorHandle, VideoEditorViewportProps>(
  function VideoEditorViewport(props, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const boxRef = useRef<HTMLDivElement | null>(null);
    const captionCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const [safeSize, setSafeSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const [draggingHint, setDraggingHint] = useState(false);

    const propsRef = useRef(props);
    propsRef.current = props;

    const rtRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      stage: ReturnType<typeof createStage>;
      worldRoot: THREE.Group;
      entitiesRoot: THREE.Group;
      selectionRing: THREE.Mesh;
      activeLocationId: string | null;
      lastMoodKey: string;
      liveTimeSec: number;
      lastNowMs: number;
      lastCaptionKey: string;
      lastFov: number;
      cachedShotsRef: ShotConfig[] | null;
      cachedFps: number;
      cachedRanges: { ranges: ShotRange[]; totalSec: number; totalFrames: number } | null;
      cachedStyleRef: StyleProfile | null;
      cachedStyleMood: string;
      cachedShotStyle: StyleProfile | null;
      activeWorld: {
        group: THREE.Object3D;
        update?: (t: number, dt?: number, camera?: THREE.Camera, styleProfile?: StyleProfile) => void;
        dispose?: () => void;
      } | null;
      actorMap: Map<string, { handle: EditableCharacterHandle; specRef: SceneActorInstance['spec'] }>;
      propMap: Map<string, { handle: EditorPropHandle; kind: string; stateRef: ScenePropInstance['state'] }>;
      raycaster: THREE.Raycaster;
      ndc: THREE.Vector2;
      dragPlane: THREE.Plane;
      dragHit: THREE.Vector3;
      dragOffset: THREE.Vector3;
      dragging: { sel: SelectionRef; obj: THREE.Object3D; snap: boolean; fixedY: number } | null;
      lastMetricsEmit: number;
      renderBusy: boolean;
      savedSize: { w: number; h: number };
      lastFrameSig: {
        timeSec: number;
        project: StudioProject | null;
        styleProfile: StyleProfile | null;
        selType: string;
        selUid: string;
        freeCam: boolean;
        w: number;
        h: number;
      };
    } | null>(null);

    const ensureWorld = (rt: NonNullable<typeof rtRef.current>, locationId: ShotConfig['locationId'], mood: string) => {
      if (rt.activeLocationId === locationId && rt.activeWorld) return;
      if (rt.activeWorld) {
        rt.worldRoot.remove(rt.activeWorld.group);
        try { rt.activeWorld.dispose?.(); } catch {}
        rt.activeWorld = null;
      }
      const worldEntry = WORLD_ITEMS.find((w) => w.id === locationId);
      const next = worldEntry
        ? worldEntry.create({ mood, styleProfile: propsRef.current.styleProfile })
        : createCartoonIslandSeaWorld({ mood, styleProfile: propsRef.current.styleProfile });
      rt.worldRoot.add(next.group);
      rt.activeWorld = next;
      rt.activeLocationId = locationId;
    };

    const syncActors = (rt: NonNullable<typeof rtRef.current>, actors: SceneActorInstance[], shot: ShotConfig, tEval: number, sp: StyleProfile) => {
      const keep = new Set<string>();
      const isOpenSea = shot.locationId === 'loc_cartoon_open_sea';
      for (const a of actors) {
        keep.add(a.uid);
        let entry = rt.actorMap.get(a.uid);
        if (!entry) {
          const handle = buildCartoonCharacter(a.spec);
          tagSelectable(handle.group, 'actor', a.uid);
          rt.entitiesRoot.add(handle.group);
          entry = { handle, specRef: a.spec };
          rt.actorMap.set(a.uid, entry);
        } else if (entry.specRef !== a.spec) {
          entry.handle.setSpec(a.spec);
          tagSelectable(entry.handle.group, 'actor', a.uid);
          entry.specRef = a.spec;
        }
        entry.handle.group.visible = true;
        const ov = shot.actorOverrides?.[a.uid];
        const pos = ov?.pos ?? a.pos;
        const y = a.snapToGround ? (isOpenSea ? 0 : getIslandHeight(pos[0], pos[2])) : pos[1];
        entry.handle.group.position.set(pos[0], y, pos[2]);
        entry.handle.group.rotation.y = ov?.rotY ?? a.rotY;
        entry.handle.group.scale.setScalar(a.scale);
        entry.handle.setMove?.(ov?.move ?? a.defaultMove);
        entry.handle.setExpression?.(ov?.expression ?? a.defaultExpression);
        // Narrator discipline: force mouth closed during narrator lines!
        const spokenViseme =
          shot.speaker === 'narrator' || shot.speaker === null
            ? 'closed'
            : ov?.viseme ?? a.defaultViseme;
        entry.handle.setViseme?.(spokenViseme);
        entry.handle.setOutlineScale?.(sp.outline.mode === 'none' ? 0 : sp.outline.scale);
        entry.handle.update?.(tEval, 0, rt.camera.position);
      }
      for (const [uid, entry] of rt.actorMap.entries()) {
        if (!keep.has(uid)) {
          rt.entitiesRoot.remove(entry.handle.group);
          entry.handle.dispose?.();
          rt.actorMap.delete(uid);
        }
      }
    };

    const syncProps = (rt: NonNullable<typeof rtRef.current>, propsList: ScenePropInstance[], shot: ShotConfig, tEval: number) => {
      const keep = new Set<string>();
      const isOpenSea = shot.locationId === 'loc_cartoon_open_sea';
      for (const p of propsList) {
        keep.add(p.uid);
        let entry = rt.propMap.get(p.uid);
        if (!entry || entry.kind !== p.kind) {
          if (entry) {
            rt.entitiesRoot.remove(entry.handle.group);
            entry.handle.dispose();
          }
          const handle = buildEditorProp(p.kind, p.state);
          tagSelectable(handle.group, 'prop', p.uid);
          rt.entitiesRoot.add(handle.group);
          entry = { handle, kind: p.kind, stateRef: p.state };
          rt.propMap.set(p.uid, entry);
        } else if (entry.stateRef !== p.state) {
          entry.handle.setState(p.state);
          entry.stateRef = p.state;
        }
        entry.handle.group.visible = true;
        const y = p.snapToGround ? (isOpenSea ? 0 : getIslandHeight(p.pos[0], p.pos[2])) : p.pos[1];
        entry.handle.group.position.set(p.pos[0], y, p.pos[2]);
        entry.handle.group.rotation.y = p.rotY;
        entry.handle.group.scale.setScalar(p.scale);
        entry.handle.update(tEval);
      }
      for (const [uid, entry] of rt.propMap.entries()) {
        if (!keep.has(uid)) {
          rt.entitiesRoot.remove(entry.handle.group);
          entry.handle.dispose();
          rt.propMap.delete(uid);
        }
      }
    };

    const getActiveFast = (rt: NonNullable<typeof rtRef.current>, project: StudioProject, timeSec: number) => {
      if (rt.cachedShotsRef !== project.shots || rt.cachedFps !== project.fps || !rt.cachedRanges) {
        rt.cachedShotsRef = project.shots;
        rt.cachedFps = project.fps;
        rt.cachedRanges = computeShotRanges(project.shots, project.fps);
      }
      const { ranges, totalSec, totalFrames } = rt.cachedRanges;
      const clampedSec = Math.max(0, Math.min(totalSec - 1e-4, Number.isFinite(timeSec) ? timeSec : 0));
      const globalFrame = Math.min(totalFrames - 1, Math.max(0, Math.floor(clampedSec * project.fps + 1e-6)));
      let hit = ranges[ranges.length - 1];
      for (let i = 0; i < ranges.length; i++) {
        const r = ranges[i];
        if (globalFrame >= r.startFrame && globalFrame < r.endFrame) {
          hit = r;
          break;
        }
      }
      const localFrame = Math.max(0, globalFrame - hit.startFrame);
      return { range: hit, localFrame, globalFrame, totalSec, totalFrames, ranges };
    };

    const evaluateScene = (
      rt: NonNullable<typeof rtRef.current>,
      timeSec: number,
      allowFreeCam: boolean,
    ) => {
      const { project, styleProfile, selection } = propsRef.current;
      const active = getActiveFast(rt, project, timeSec);
      const { range, localFrame, globalFrame } = active;
      const shot = range.shot;
      const fps = project.fps;
      const tRaw = globalFrame / Math.max(1, fps);
      const tEval = stepTimeByCadence(tRaw, fps, styleProfile.animation.cadence);

      ensureWorld(rt, shot.locationId, shot.mood);

      // Update camera deterministically without OrbitControls damping fighting it
      if (!allowFreeCam) {
        const pose = evaluateShotCamera(shot, localFrame, range.durationFrames, fps);
        rt.controls.enableDamping = false;
        rt.camera.position.set(...pose.pos);
        if (Math.abs(rt.lastFov - pose.fov) > 0.01) {
          rt.lastFov = pose.fov;
          rt.camera.fov = pose.fov;
          rt.camera.updateProjectionMatrix();
        }
        rt.controls.target.set(...pose.target);
        rt.camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
      } else {
        rt.controls.enableDamping = true;
      }

      // Only call stage.applyMood when mood / exposure / fog / shot actually changes (prevents light/shadow thrash)
      const moodKey = `${shot.id}|${shot.mood}|${styleProfile.lighting.exposureOffset}|${styleProfile.lighting.fogScale}`;
      if (rt.lastMoodKey !== moodKey) {
        rt.lastMoodKey = moodKey;
        rt.stage.applyMood(shot.mood, {
          target: [rt.controls.target.x, rt.controls.target.y, rt.controls.target.z],
          exposureOffset: styleProfile.lighting.exposureOffset,
          fogScale: styleProfile.lighting.fogScale,
        });
      }

      if (rt.cachedStyleRef !== styleProfile || rt.cachedStyleMood !== shot.mood || !rt.cachedShotStyle) {
        rt.cachedStyleRef = styleProfile;
        rt.cachedStyleMood = shot.mood;
        rt.cachedShotStyle = {
          ...styleProfile,
          lighting: { ...styleProfile.lighting, mood: shot.mood },
        };
      }
      const shotStyle = rt.cachedShotStyle;

      rt.activeWorld?.update?.(tEval, 0, rt.camera, shotStyle);
      syncActors(rt, project.actors, shot, tEval, shotStyle);
      syncProps(rt, project.props, shot, tEval);

      // Keep selection ring anchored steadily without re-triggering layout
      if (selection && !rt.renderBusy) {
        const target =
          selection.type === 'actor'
            ? rt.actorMap.get(selection.uid)?.handle.group
            : rt.propMap.get(selection.uid)?.handle.group;
        if (target && target.visible) {
          rt.selectionRing.visible = true;
          rt.selectionRing.position.set(target.position.x, target.position.y + 0.04, target.position.z);
          const s = selection.type === 'actor' ? 0.56 : 0.78;
          rt.selectionRing.scale.setScalar(s + Math.sin(tRaw * 3.5) * 0.03);
        } else {
          rt.selectionRing.visible = false;
        }
      } else {
        rt.selectionRing.visible = false;
      }

      return { active, shotStyle };
    };

    const drawPreviewCaption = (timeSec: number) => {
      const rt = rtRef.current;
      const cv = captionCanvasRef.current;
      const box = boxRef.current;
      if (!rt || !cv || !box) return;
      const w = Math.max(1, box.clientWidth);
      const h = Math.max(1, box.clientHeight);

      const { project, styleProfile } = propsRef.current;
      const active = getActiveFast(rt, project, timeSec);
      const txt = getCaptionWord(active.range.shot, active.localFrame, active.range.durationFrames, styleProfile.post.captions);
      const capKey = `${txt}|${w}|${h}|${styleProfile.post.captionStyle}|${styleProfile.camera.aspect}`;
      // Skip 2D canvas clear/stroke/fill ~57 out of 60 frames when caption word is unchanged!
      if (rt.lastCaptionKey === capKey) return;
      rt.lastCaptionKey = capKey;

      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      if (!txt) return;

      // Compute safe-frame rectangle inside viewport so caption sits identically to export
      const ratioNum = styleProfile.camera.aspect === '9:16' ? 9 / 16 : styleProfile.camera.aspect === '1:1' ? 1 : 16 / 9;
      const pad = 28;
      let sw = Math.max(20, w - pad);
      let sh = sw / ratioNum;
      if (sh > Math.max(20, h - pad)) {
        sh = Math.max(20, h - pad);
        sw = sh * ratioNum;
      }
      const ox = (w - sw) * 0.5;
      const oy = (h - sh) * 0.5;
      ctx.save();
      ctx.translate(ox, oy);
      drawCaptionOnCtx(ctx, txt, sw, sh, styleProfile.post.captionStyle);
      ctx.restore();
    };

    useImperativeHandle(ref, () => ({
      inspectRegion: (rect: NormRect) => {
        const rt = rtRef.current;
        if (!rt) return null;
        return inspectThreeRegion(rt.camera, rt.controls.target, rt.entitiesRoot, rect) ??
          inspectThreeRegion(rt.camera, rt.controls.target, rt.worldRoot, rect);
      },
      getCurrentCameraPose: () => {
        const rt = rtRef.current;
        if (!rt) return null;
        return {
          pos: [
            Number(rt.camera.position.x.toFixed(2)),
            Number(rt.camera.position.y.toFixed(2)),
            Number(rt.camera.position.z.toFixed(2)),
          ],
          target: [
            Number(rt.controls.target.x.toFixed(2)),
            Number(rt.controls.target.y.toFixed(2)),
            Number(rt.controls.target.z.toFixed(2)),
          ],
          fov: Number(rt.camera.fov.toFixed(1)),
        };
      },
      async captureFrameBlob({ timeSec, width, height, withCaptions }) {
        const rt = rtRef.current;
        if (!rt) throw new Error('Editor viewport not mounted');
        if (!rt.renderBusy) {
          rt.savedSize = {
            w: mountRef.current?.clientWidth || 800,
            h: mountRef.current?.clientHeight || 600,
          };
        }
        rt.renderBusy = true;

        rt.renderer.setPixelRatio(1);
        rt.camera.aspect = width / Math.max(1, height);
        rt.camera.updateProjectionMatrix();
        rt.renderer.setSize(width, height, false);

        const { active, shotStyle } = evaluateScene(rt, timeSec, false);
        rt.renderer.render(rt.scene, rt.camera);

        // Composite WebGL + CSS grade + vignette + optional cartoon caption into 2D canvas
        const outCanvas = document.createElement('canvas');
        outCanvas.width = width;
        outCanvas.height = height;
        const ctx = outCanvas.getContext('2d')!;
        ctx.filter = getCssGradeFilter(shotStyle);
        ctx.drawImage(rt.renderer.domElement, 0, 0, width, height);
        ctx.filter = 'none';

        if (shotStyle.post.vignette > 0.01) {
          const grad = ctx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            Math.min(width, height) * 0.34,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.72,
          );
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, `rgba(0,0,0,${shotStyle.post.vignette})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, width, height);
        }

        if (withCaptions) {
          const txt = getCaptionWord(
            active.range.shot,
            active.localFrame,
            active.range.durationFrames,
            shotStyle.post.captions,
          );
          drawCaptionOnCtx(ctx, txt, width, height, shotStyle.post.captionStyle);
        }

        return await new Promise<Blob>((resolve, reject) => {
          outCanvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode frame'))),
            'image/jpeg',
            0.9,
          );
        });
      },
      restoreViewportSize() {
        const rt = rtRef.current;
        if (!rt) return;
        rt.renderBusy = false;
        const w = Math.max(1, mountRef.current?.clientWidth || rt.savedSize.w);
        const h = Math.max(1, mountRef.current?.clientHeight || rt.savedSize.h);
        rt.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        rt.camera.aspect = w / h;
        rt.camera.updateProjectionMatrix();
        rt.renderer.setSize(w, h, true);
      },
    }));

    useEffect(() => {
      const el = mountRef.current;
      if (!el) return;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(el.clientWidth || 800, el.clientHeight || 600);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.05;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#181b24');
      const camera = new THREE.PerspectiveCamera(87.7, (el.clientWidth || 800) / Math.max(1, el.clientHeight || 600), 0.25, 6500);
      camera.position.set(4.8, 3.6, 13.8);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.target.set(0.6, 1.5, 2.2);
      controls.update();

      const stage = createStage(scene, renderer, { shadowMapSize: 1024 });
      const worldRoot = new THREE.Group();
      worldRoot.name = 'EditorWorldRoot';
      const entitiesRoot = new THREE.Group();
      entitiesRoot.name = 'EditorEntitiesRoot';
      scene.add(worldRoot, entitiesRoot);

      const ringGeo = new THREE.RingGeometry(0.62, 0.78, 36);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#3392ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      });
      const selectionRing = new THREE.Mesh(ringGeo, ringMat);
      selectionRing.name = 'SelectionRing';
      selectionRing.userData.isStudioHelper = true;
      selectionRing.renderOrder = 20;
      selectionRing.visible = false;
      scene.add(selectionRing);

      const rt = {
        renderer,
        scene,
        camera,
        controls,
        stage,
        worldRoot,
        entitiesRoot,
        selectionRing,
        activeLocationId: null as string | null,
        lastMoodKey: '',
        liveTimeSec: propsRef.current.currentTimeSec,
        lastNowMs: performance.now(),
        lastCaptionKey: '',
        lastFov: 87.7,
        cachedShotsRef: null as ShotConfig[] | null,
        cachedFps: 30,
        cachedRanges: null as { ranges: ShotRange[]; totalSec: number; totalFrames: number } | null,
        cachedStyleRef: null as StyleProfile | null,
        cachedStyleMood: '',
        cachedShotStyle: null as StyleProfile | null,
        activeWorld: null as any,
        actorMap: new Map<string, { handle: EditableCharacterHandle; specRef: SceneActorInstance['spec'] }>(),
        propMap: new Map<string, { handle: EditorPropHandle; kind: string; stateRef: ScenePropInstance['state'] }>(),
        raycaster: new THREE.Raycaster(),
        ndc: new THREE.Vector2(),
        dragPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
        dragHit: new THREE.Vector3(),
        dragOffset: new THREE.Vector3(),
        dragging: null as { sel: SelectionRef; obj: THREE.Object3D; snap: boolean; fixedY: number } | null,
        lastMetricsEmit: 0,
        renderBusy: false,
        savedSize: { w: el.clientWidth || 800, h: el.clientHeight || 600 },
        lastFrameSig: {
          timeSec: -1,
          project: null as StudioProject | null,
          styleProfile: null as StyleProfile | null,
          selType: '',
          selUid: '',
          freeCam: false,
          w: 0,
          h: 0,
        },
      };
      rtRef.current = rt;

      // Free-cam detection when user orbits/zooms
      const onControlStart = () => {
        if (!rt.dragging && !propsRef.current.freeCam && !propsRef.current.playing) {
          propsRef.current.onEnterFreeCam();
        }
      };
      controls.addEventListener('start', onControlStart);

      // Raycast click-to-select & horizontal drag-to-reposition directly inside canvas
      const setNdc = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        rt.ndc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        rt.ndc.y = -(((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      };

      const onPointerDown = (ev: PointerEvent) => {
        if (ev.button !== 0 || propsRef.current.annotating || rt.renderBusy) return;
        setNdc(ev);
        rt.raycaster.setFromCamera(rt.ndc, rt.camera);
        const hits = rt.raycaster.intersectObjects(rt.entitiesRoot.children, true);
        const hit = hits.find((h) => h.object.userData?.editorType && h.object.userData?.editorUid);
        if (!hit) return;

        const sel: SelectionRef = {
          type: hit.object.userData.editorType,
          uid: hit.object.userData.editorUid,
        };
        const obj =
          sel.type === 'actor'
            ? rt.actorMap.get(sel.uid)?.handle.group
            : rt.propMap.get(sel.uid)?.handle.group;
        if (!obj) return;

        propsRef.current.onSelect(sel);
        const record =
          sel.type === 'actor'
            ? propsRef.current.project.actors.find((a) => a.uid === sel.uid)
            : propsRef.current.project.props.find((p) => p.uid === sel.uid);
        if (!record) return;

        // Prepare drag plane at current height so dragging feels locked under the cursor
        rt.dragPlane.set(new THREE.Vector3(0, 1, 0), -obj.position.y);
        if (rt.raycaster.ray.intersectPlane(rt.dragPlane, rt.dragHit)) {
          rt.dragOffset.set(obj.position.x - rt.dragHit.x, 0, obj.position.z - rt.dragHit.z);
          rt.dragging = { sel, obj, snap: record.snapToGround, fixedY: obj.position.y };
          controls.enabled = false;
          setDraggingHint(true);
          renderer.domElement.setPointerCapture(ev.pointerId);
        }
      };

      const onPointerMove = (ev: PointerEvent) => {
        if (!rt.dragging) return;
        setNdc(ev);
        rt.raycaster.setFromCamera(rt.ndc, rt.camera);
        if (rt.raycaster.ray.intersectPlane(rt.dragPlane, rt.dragHit)) {
          const nx = Math.max(-10, Math.min(10, rt.dragHit.x + rt.dragOffset.x));
          const nz = Math.max(-10, Math.min(10, rt.dragHit.z + rt.dragOffset.z));
          const isOpenSea = rt.activeLocationId === 'loc_cartoon_open_sea';
          const ny = rt.dragging.snap ? (isOpenSea ? 0 : getIslandHeight(nx, nz)) : rt.dragging.fixedY;
          rt.dragging.obj.position.set(nx, ny, nz);
        }
      };

      const onPointerUp = (ev: PointerEvent) => {
        if (!rt.dragging) return;
        const { sel, obj } = rt.dragging;
        rt.dragging = null;
        controls.enabled = true;
        setDraggingHint(false);
        try {
          renderer.domElement.releasePointerCapture(ev.pointerId);
        } catch {}
        propsRef.current.onMoveEntity(sel, [
          Number(obj.position.x.toFixed(2)),
          Number(obj.position.y.toFixed(2)),
          Number(obj.position.z.toFixed(2)),
        ]);
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const ro = new ResizeObserver(() => {
        if (rt.renderBusy) return;
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w < 2 || h < 2) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        setSafeSize({ w, h });
        // Immediate redraw prevents blank black frame on resize/mount
        evaluateScene(rt, propsRef.current.playing ? rt.liveTimeSec : propsRef.current.currentTimeSec, propsRef.current.freeCam && !propsRef.current.playing);
        renderer.render(scene, camera);
      });
      ro.observe(el);

      // Immediate initial frame render so Editor never boots blank dark
      const initW = el.clientWidth || 800;
      const initH = el.clientHeight || 600;
      setSafeSize({ w: initW, h: initH });
      evaluateScene(rt, propsRef.current.currentTimeSec, false);
      renderer.render(scene, camera);
      drawPreviewCaption(propsRef.current.currentTimeSec);

      let raf = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (rt.renderBusy || document.hidden) {
          rt.lastNowMs = now;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - rt.lastNowMs) / 1000));
        rt.lastNowMs = now;
        // Keep local 60fps clock smooth between throttled React timecode updates; snap on seeks/loops
        if (propsRef.current.playing) {
          if (Math.abs(propsRef.current.currentTimeSec - rt.liveTimeSec) > 0.25) {
            rt.liveTimeSec = propsRef.current.currentTimeSec;
          } else {
            rt.liveTimeSec += dt * (propsRef.current.animSpeed ?? 1);
          }
        } else {
          rt.liveTimeSec = propsRef.current.currentTimeSec;
        }
        const curTime = propsRef.current.playing ? rt.liveTimeSec : propsRef.current.currentTimeSec;
        const allowFreeCam = propsRef.current.freeCam && !propsRef.current.playing;
        const curSel = propsRef.current.selection;
        const sig = rt.lastFrameSig;
        const cw = el.clientWidth || 800;
        const ch = el.clientHeight || 600;
        const needsWork =
          propsRef.current.playing ||
          allowFreeCam ||
          Boolean(rt.dragging) ||
          sig.timeSec !== curTime ||
          sig.project !== propsRef.current.project ||
          sig.styleProfile !== propsRef.current.styleProfile ||
          sig.selType !== (curSel?.type ?? '') ||
          sig.selUid !== (curSel?.uid ?? '') ||
          sig.freeCam !== allowFreeCam ||
          sig.w !== cw ||
          sig.h !== ch;

        if (!needsWork) return;

        sig.timeSec = curTime;
        sig.project = propsRef.current.project;
        sig.styleProfile = propsRef.current.styleProfile;
        sig.selType = curSel?.type ?? '';
        sig.selUid = curSel?.uid ?? '';
        sig.freeCam = allowFreeCam;
        sig.w = cw;
        sig.h = ch;

        const { active } = evaluateScene(rt, curTime, allowFreeCam);
        if (allowFreeCam) {
          controls.update();
        }
        renderer.render(scene, camera);
        drawPreviewCaption(curTime);

        if (now - rt.lastMetricsEmit > 1000) {
          rt.lastMetricsEmit = now;
          propsRef.current.onMetrics?.({
            triangles: renderer.info.render.triangles,
            meshes: rt.entitiesRoot.children.length + 1,
            drawCalls: renderer.info.render.calls,
            shotTitle: active.range.shot.title,
            mood: active.range.shot.mood,
          });
        }
      };
      raf = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        if (rt.activeWorld) {
          try { rt.activeWorld.dispose(); } catch {}
        }
        for (const a of rt.actorMap.values()) a.handle.dispose?.();
        for (const p of rt.propMap.values()) p.handle.dispose();
        ringGeo.dispose();
        ringMat.dispose();
        stage.dispose();
        controls.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
        rtRef.current = null;
      };
    }, []);

    const sp = props.styleProfile;
    const gradeFilter = getCssGradeFilter(sp);
    const ratioNum = sp.camera.aspect === '9:16' ? 9 / 16 : sp.camera.aspect === '1:1' ? 1 : 16 / 9;
    const pad = safeSize.w < 480 ? 12 : 28;
    let sw = Math.max(0, safeSize.w - pad);
    let sh = ratioNum > 0 ? sw / ratioNum : safeSize.h;
    if (sh > Math.max(0, safeSize.h - pad)) {
      sh = Math.max(0, safeSize.h - pad);
      sw = sh * ratioNum;
    }

    return (
      <div
        ref={boxRef}
        className="relative w-full h-full overflow-hidden rounded-[12px] sm:rounded-[20px] bg-background-secondary-default shadow-md"
      >
        <div ref={mountRef} className="w-full h-full touch-none" style={{ filter: gradeFilter }} />
        {sp.post.vignette > 0.01 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at center, transparent 48%, rgba(0, 0, 0, ${sp.post.vignette}) 100%)`,
            }}
          />
        )}
        <canvas ref={captionCanvasRef} className="pointer-events-none absolute inset-0 w-full h-full" />
        {sp.camera.showSafeFrame && sw > 20 && sh > 20 && (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="rounded-[6px]"
              style={{
                width: `${Math.round(sw)}px`,
                height: `${Math.round(sh)}px`,
                boxShadow: '0 0 0 1px rgba(255,255,255,0.42), 0 0 0 9999px rgba(0,0,0,0.22)',
              }}
            />
          </div>
        )}
        <div aria-live="polite" className="pointer-events-none absolute left-2.5 top-2.5 sm:left-3 sm:top-3 flex items-center gap-1.5 max-w-[calc(100%-20px)]">
          {props.freeCam && !props.playing && (
            <span className="rounded-lg bg-black/65 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-amber-200 truncate">
              Free Cam — drag to orbit, then set start/end
            </span>
          )}
          {draggingHint && (
            <span className="rounded-lg bg-accent-600/90 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-white truncate">
              Dragging — release to save position
            </span>
          )}
        </div>
      </div>
    );
  },
);
