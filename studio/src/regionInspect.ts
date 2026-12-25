import * as THREE from 'three';

export interface NormRect {
  x0: number; // 0..1 left
  y0: number; // 0..1 top
  x1: number; // 0..1 right
  y1: number; // 0..1 bottom
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface InspectedPart {
  name: string;
  path: string;
  hits: number;
  totalRays: number;
  hitPoint: Vec3Tuple;
  distance: number;
  geometryType: string;
  materialType: string;
  colorHex?: string;
  boundsCenter: Vec3Tuple;
  boundsSize: Vec3Tuple;
  boundsMin: Vec3Tuple;
  boundsMax: Vec3Tuple;
}

export interface RegionInspection {
  rect: NormRect;
  cameraPos: Vec3Tuple;
  cameraTarget: Vec3Tuple;
  cameraFov: number;
  totalRays: number;
  totalHits: number;
  parts: InspectedPart[];
  nearbyParts: string[];
}

export interface RegionAnnotation {
  id: number;
  rect: NormRect;
  comment: string;
  inspection: RegionInspection | null;
}

export interface ReportMetrics {
  minY?: number;
  triangles?: number;
  meshes?: number;
  materials?: number;
  drawCalls?: number;
  textures?: number;
}

export interface ReportContext {
  assetTitle: string;
  assetId: string;
  tab: string;
  source: string;
  sourceFile?: string;
  cameraPreset: string;
  metrics?: ReportMetrics;
  stateSummary: Record<string, string | number | boolean | null | undefined>;
}

const r3 = (v: number): number => Number(v.toFixed(2));
const toVec = (v: THREE.Vector3): Vec3Tuple => ({ x: r3(v.x), y: r3(v.y), z: r3(v.z) });
const fmtVec = (v: Vec3Tuple): string => `[${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)}]`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;

const STUDIO_HELPER_EXACT_NAMES = new Set(['SkyDome', 'ReferenceGrid', 'StudioFloor', 'StudioPlinth']);

function isOutlineOrHelper(obj: THREE.Object3D): boolean {
  const mesh = obj as THREE.Mesh;
  if (!mesh.isMesh) return true;
  if (!obj.visible) return true;
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return true;
    if (cur.userData?.isStudioHelper === true) return true;
    const nm = cur.name || '';
    if (STUDIO_HELPER_EXACT_NAMES.has(nm) || nm.endsWith('_CreaseOutline') || nm.endsWith('_Outline')) {
      return true;
    }
    cur = cur.parent;
  }
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (mat && mat.side === THREE.BackSide) return true;
  if (mat && (mat as THREE.Material & { opacity?: number }).opacity === 0) return true;
  return false;
}

function getObjectLabel(obj: THREE.Object3D, stopAt?: THREE.Object3D): { name: string; path: string } {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    const clean = cur.name?.trim();
    if (clean && !/^Group\d*$/i.test(clean)) {
      parts.unshift(clean);
    }
    cur = cur.parent;
  }
  const rawGeo = (obj as THREE.Mesh).geometry?.type?.replace('Geometry', '') || 'Mesh';
  const geoType = rawGeo === 'Buffer' ? 'Mesh' : rawGeo;
  const userLabel = typeof obj.userData?.label === 'string' ? obj.userData.label.trim() : '';
  const leaf = obj.name?.trim() || userLabel || geoType;
  if (!parts.length) {
    const colorObj = ((Array.isArray((obj as THREE.Mesh).material)
      ? (obj as THREE.Mesh).material[0]
      : (obj as THREE.Mesh).material) as THREE.MeshStandardMaterial | undefined)?.color;
    const hex = colorObj && typeof colorObj.getHexString === 'function' ? `#${colorObj.getHexString()}` : '';
    parts.push(hex && leaf === 'Mesh' ? `Mesh (${hex})` : leaf);
  }
  const path = parts.slice(-4).join(' > ');
  // Prefer the most specific meaningful group/mesh name
  const name = parts.length >= 2 ? parts[parts.length - 1] : parts[0];
  return { name, path };
}

function getMaterialMeta(mesh: THREE.Mesh): { materialType: string; colorHex?: string } {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!mat) return { materialType: 'Unknown' };
  const colorObj = (mat as THREE.MeshStandardMaterial).color;
  const colorHex =
    colorObj && typeof colorObj.getHexString === 'function'
      ? `#${colorObj.getHexString()}`
      : undefined;
  return {
    materialType: mat.type || 'Material',
    colorHex,
  };
}

export function inspectThreeRegion(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  root: THREE.Object3D | null,
  rect: NormRect,
): RegionInspection {
  const x0 = Math.min(rect.x0, rect.x1);
  const y0 = Math.min(rect.y0, rect.y1);
  const x1 = Math.max(rect.x0, rect.x1);
  const y1 = Math.max(rect.y0, rect.y1);
  const cleanRect: NormRect = { x0, y0, x1, y1 };

  const area = (x1 - x0) * (y1 - y0);
  const gridN = area > 0.25 ? 9 : area > 0.06 ? 7 : 5;
  const totalRays = gridN * gridN;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  if (!root) {
    return {
      rect: cleanRect,
      cameraPos: toVec(camera.position),
      cameraTarget: toVec(target),
      cameraFov: Math.round(camera.fov),
      totalRays,
      totalHits: 0,
      parts: [],
      nearbyParts: [],
    };
  }

  camera.updateMatrixWorld(true);
  root.updateMatrixWorld(true);

  // Collect raycastable meshes once
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!isOutlineOrHelper(obj)) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  const stats = new Map<
    string,
    {
      name: string;
      path: string;
      hits: number;
      closestDist: number;
      closestPt: THREE.Vector3;
      mesh: THREE.Mesh;
    }
  >();

  let totalHits = 0;

  for (let iy = 0; iy < gridN; iy++) {
    const ty = gridN === 1 ? 0.5 : (iy + 0.5) / gridN;
    const sy = y0 + (y1 - y0) * ty;
    for (let ix = 0; ix < gridN; ix++) {
      const tx = gridN === 1 ? 0.5 : (ix + 0.5) / gridN;
      const sx = x0 + (x1 - x0) * tx;

      ndc.set(sx * 2 - 1, -(sy * 2 - 1));
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(meshes, false);
      const hit = hits.find((h) => !isOutlineOrHelper(h.object));
      if (!hit) continue;

      totalHits++;
      const mesh = hit.object as THREE.Mesh;
      const { name, path } = getObjectLabel(mesh, root);
      const key = `${path}::${mesh.uuid}`;
      const existing = stats.get(key);
      if (existing) {
        existing.hits++;
        if (hit.distance < existing.closestDist) {
          existing.closestDist = hit.distance;
          existing.closestPt.copy(hit.point);
        }
      } else {
        stats.set(key, {
          name,
          path,
          hits: 1,
          closestDist: hit.distance,
          closestPt: hit.point.clone(),
          mesh,
        });
      }
    }
  }

  // Group identical paths so repeated unnamed sub-meshes under one group roll up cleanly
  const byPath = new Map<
    string,
    {
      name: string;
      path: string;
      hits: number;
      closestDist: number;
      closestPt: THREE.Vector3;
      mesh: THREE.Mesh;
      box: THREE.Box3;
    }
  >();

  for (const entry of stats.values()) {
    const mBox = new THREE.Box3().setFromObject(entry.mesh);
    const existing = byPath.get(entry.path);
    if (existing) {
      existing.hits += entry.hits;
      existing.box.union(mBox);
      if (entry.closestDist < existing.closestDist) {
        existing.closestDist = entry.closestDist;
        existing.closestPt.copy(entry.closestPt);
        existing.mesh = entry.mesh;
      }
    } else {
      byPath.set(entry.path, {
        name: entry.name,
        path: entry.path,
        hits: entry.hits,
        closestDist: entry.closestDist,
        closestPt: entry.closestPt.clone(),
        mesh: entry.mesh,
        box: mBox,
      });
    }
  }

  const ranked = Array.from(byPath.values())
    .sort((a, b) => b.hits - a.hits || a.closestDist - b.closestDist)
    .slice(0, 6);

  const centerVec = new THREE.Vector3();
  const sizeVec = new THREE.Vector3();

  const parts: InspectedPart[] = ranked.map((entry) => {
    entry.box.getCenter(centerVec);
    entry.box.getSize(sizeVec);
    const { materialType, colorHex } = getMaterialMeta(entry.mesh);
    return {
      name: entry.name,
      path: entry.path,
      hits: entry.hits,
      totalRays,
      hitPoint: toVec(entry.closestPt),
      distance: r3(entry.closestDist),
      geometryType: (() => {
        const g = entry.mesh.geometry?.type?.replace('Geometry', '') || 'Mesh';
        return g === 'Buffer' ? 'Mesh' : g;
      })(),
      materialType,
      colorHex,
      boundsCenter: toVec(centerVec),
      boundsSize: toVec(sizeVec),
      boundsMin: toVec(entry.box.min),
      boundsMax: toVec(entry.box.max),
    };
  });

  // Fallback: if rays mostly hit empty space (e.g. highlighting a gap between parts),
  // find named direct children / sub-groups whose projected center sits near the box!
  const nearbySet = new Set<string>();
  const proj = new THREE.Vector3();
  const tmpBox = new THREE.Box3();
  const padX = Math.max(0.06, (x1 - x0) * 0.5);
  const padY = Math.max(0.06, (y1 - y0) * 0.5);
  for (const child of meshes) {
    if (nearbySet.size >= 6) break;
    tmpBox.setFromObject(child);
    if (tmpBox.isEmpty()) continue;
    tmpBox.getCenter(proj);
    proj.project(camera);
    if (proj.z < -1 || proj.z > 1) continue;
    const sx = (proj.x + 1) * 0.5;
    const sy = (1 - proj.y) * 0.5;
    if (sx >= x0 - padX && sx <= x1 + padX && sy >= y0 - padY && sy <= y1 + padY) {
      const { path } = getObjectLabel(child, root);
      if (!byPath.has(path)) nearbySet.add(path);
    }
  }

  return {
    rect: cleanRect,
    cameraPos: toVec(camera.position),
    cameraTarget: toVec(target),
    cameraFov: Math.round(camera.fov),
    totalRays,
    totalHits,
    parts,
    nearbyParts: Array.from(nearbySet),
  };
}

export function getDefaultSourceFile(assetId: string, tab: string): string {
  return `src/catalog.ts (${tab}:${assetId})`;
}

export function formatAiIssueReport(
  ctx: ReportContext,
  annotations: RegionAnnotation[],
): string {
  const lines: string[] = [];
  lines.push(`### 3D Studio Issue Report — ${ctx.assetTitle} (\`${ctx.assetId}\`)`);
  lines.push(`- **Tab:** \`${ctx.tab}\` | **Source:** \`${ctx.source}\` | **Camera preset:** \`${ctx.cameraPreset}\``);
  if (ctx.sourceFile) {
    lines.push(`- **File:** \`${ctx.sourceFile}\``);
  }

  const refIns = annotations.find((a) => a.inspection)?.inspection;
  if (refIns) {
    lines.push(
      `- **Camera:** pos \`${fmtVec(refIns.cameraPos)}\` → target \`${fmtVec(refIns.cameraTarget)}\`, fov \`${refIns.cameraFov}°\``,
    );
  }

  const statePairs = Object.entries(ctx.stateSummary)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `\`${k}=${v}\``);
  if (statePairs.length) {
    lines.push(`- **State:** ${statePairs.join(', ')}`);
  }

  if (ctx.metrics) {
    const m = ctx.metrics;
    const parts: string[] = [];
    if (m.minY !== undefined) parts.push(`minY \`${m.minY.toFixed(3)}m\``);
    if (m.triangles !== undefined) parts.push(`tris \`${m.triangles.toLocaleString()}\``);
    if (m.meshes !== undefined) parts.push(`meshes \`${m.meshes}\``);
    if (m.drawCalls !== undefined) parts.push(`calls \`${m.drawCalls}\``);
    if (parts.length) lines.push(`- **Metrics:** ${parts.join(' · ')}`);
  }

  annotations.forEach((ann, idx) => {
    const r = ann.rect;
    const cx = (r.x0 + r.x1) * 0.5;
    const cy = (r.y0 + r.y1) * 0.5;
    lines.push('');
    lines.push(
      `#### Region #${idx + 1} — screen box \`x: ${pct(r.x0)}–${pct(r.x1)}, y: ${pct(r.y0)}–${pct(r.y1)}\` (center \`${pct(cx)}, ${pct(cy)}\`)`,
    );
    lines.push(`- **Issue / Note:** ${ann.comment.trim() || '(no comment)'}`);

    const ins = ann.inspection;
    if (!ins) {
      lines.push('- **Hit info:** unavailable');
      return;
    }

    if (ins.parts.length > 0) {
      const p = ins.parts[0];
      const colorTag = p.colorHex ? `, color \`${p.colorHex}\`` : '';
      lines.push(
        `- **Primary part:** \`${p.path}\` (${p.hits}/${ins.totalRays} rays, \`${p.geometryType}\`, \`${p.materialType}\`${colorTag})`,
      );
      lines.push(`- **Hit point (world):** \`${fmtVec(p.hitPoint)}\` (dist \`${p.distance.toFixed(2)}m\`)`);
      lines.push(
        `- **Part bounds:** center \`${fmtVec(p.boundsCenter)}\`, size \`${fmtVec(p.boundsSize)}\` (min \`${fmtVec(p.boundsMin)}\`, max \`${fmtVec(p.boundsMax)}\`)`,
      );
      if (ins.parts.length > 1) {
        const others = ins.parts
          .slice(1)
          .map((o) => `\`${o.path}\` (${o.hits} hits${o.colorHex ? `, ${o.colorHex}` : ''})`)
          .join(', ');
        lines.push(`- **Other parts in box:** ${others}`);
      }
    } else {
      lines.push(`- **Primary part:** empty space / gap (0/${ins.totalRays} rays hit)`);
    }

    if (ins.nearbyParts.length > 0) {
      lines.push(`- **Nearby parts around box:** ${ins.nearbyParts.map((n) => `\`${n}\``).join(', ')}`);
    }
  });

  return lines.join('\n');
}
