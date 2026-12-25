/**
 * Deterministic procedural gouache / painted-matte CanvasTexture builders
 * tuned for the `cartoon-shorts` style (soft brush grain, warm/cool value jitter,
 * crisp silhouette readability, zero external network fetches).
 */
import * as THREE from 'three';
import { seededUnit } from '../../../scene/assetContracts';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  { repeatX = 1, repeatY = 1, wrap = true, srgb = true } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Neutral gouache brushwork grain multiplied over vertex colors on the sculpted island. */
export function makePainterlyGrainTexture(seed = 11): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f1ede6';
  ctx.fillRect(0, 0, 256, 256);

  // Soft overlapping broad brush dabs
  for (let i = 0; i < 420; i++) {
    const x = seededUnit(seed, i * 5 + 1) * 256;
    const y = seededUnit(seed, i * 5 + 2) * 256;
    const rx = 8 + seededUnit(seed, i * 5 + 3) * 22;
    const ry = 3 + seededUnit(seed, i * 5 + 4) * 7;
    const ang = (seededUnit(seed, i * 5 + 5) - 0.5) * 0.65;
    const shade = Math.round(220 + (seededUnit(seed, i * 5 + 6) - 0.5) * 38);
    const warm = Math.round((seededUnit(seed, i * 5 + 7) - 0.5) * 14);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(${Math.min(255, shade + warm)}, ${shade}, ${Math.max(185, shade - warm)}, 0.24)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tiny subtle mineral / sand speckle dots
  for (let i = 0; i < 550; i++) {
    const x = seededUnit(seed + 9, i * 3 + 1) * 256;
    const y = seededUnit(seed + 9, i * 3 + 2) * 256;
    const r = 0.8 + seededUnit(seed + 9, i * 3 + 3) * 1.6;
    const dark = seededUnit(seed + 9, i * 3 + 4) > 0.45;
    ctx.fillStyle = dark ? 'rgba(90, 68, 56, 0.10)' : 'rgba(255, 252, 240, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTex(c, { repeatX: 3, repeatY: 3 });
}

/** Alternating warm/cool palm bark ring texture with fibrous vertical cracks. */
export function makeBarkTexture(seed = 23): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c6e46';
  ctx.fillRect(0, 0, 256, 256);

  const bands = 14;
  for (let b = 0; b < bands; b++) {
    const y = (b / bands) * 256;
    const h = 256 / bands;
    const lum = seededUnit(seed, b * 3 + 1);
    ctx.fillStyle = lum > 0.5 ? '#ae7d52' : '#8a5d3a';
    ctx.fillRect(0, y, 256, h);

    // Wavy ring crease
    ctx.strokeStyle = 'rgba(59, 34, 42, 0.36)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 2 + b * 0.9) * 2.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();

    // Sunlit bevel edge under crease
    ctx.strokeStyle = 'rgba(244, 212, 162, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + 3.2 + Math.sin((x / 256) * Math.PI * 2 + b * 0.9) * 2.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Fibrous vertical bark streaks
  for (let i = 0; i < 120; i++) {
    const x = seededUnit(seed + 4, i * 2 + 1) * 256;
    const y = seededUnit(seed + 4, i * 2 + 2) * 256;
    const len = 14 + seededUnit(seed + 4, i * 2 + 3) * 28;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(65, 38, 30, 0.22)' : 'rgba(235, 196, 145, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (seededUnit(seed + 4, i * 2 + 4) - 0.5) * 4, y + len);
    ctx.stroke();
  }

  return finalizeTex(c, { repeatX: 1, repeatY: 2 });
}

/** Weathered painted timber plank texture with plank seams, knots, grain & nail heads. */
export function makeWoodPlankTexture(
  baseHex = '#8e5e3c',
  { planks = 4, seed = 31, horizontal = true } = {}
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (!horizontal) {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(Math.PI / 2);
    ctx.translate(-128, -128);
  }

  const ph = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const tone = (seededUnit(seed, p * 7 + 1) - 0.5) * 0.14;
    const col = base.clone().offsetHSL((seededUnit(seed, p * 7 + 2) - 0.5) * 0.02, 0, tone);
    ctx.fillStyle = `#${col.getHexString()}`;
    ctx.fillRect(0, y, 256, ph);

    // Painted wood grain strokes
    for (let s = 0; s < 22; s++) {
      const sy = y + 3 + seededUnit(seed, p * 50 + s * 2 + 1) * (ph - 6);
      const sx = seededUnit(seed, p * 50 + s * 2 + 2) * 240;
      const len = 35 + seededUnit(seed, p * 50 + s * 2 + 3) * 110;
      ctx.strokeStyle = s % 3 === 0 ? 'rgba(255, 232, 198, 0.14)' : 'rgba(54, 30, 22, 0.2)';
      ctx.lineWidth = 1.2 + seededUnit(seed, p * 50 + s) * 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(sx + len * 0.35, sy + 2.2, sx + len * 0.65, sy - 2.0, sx + len, sy + 0.6);
      ctx.stroke();
    }

    // Occasional knot
    if (seededUnit(seed, p * 11 + 5) > 0.45) {
      const kx = 40 + seededUnit(seed, p * 11 + 6) * 176;
      const ky = y + ph * (0.35 + seededUnit(seed, p * 11 + 7) * 0.3);
      ctx.strokeStyle = 'rgba(52, 28, 22, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 7, 3.6, 0.1, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Seam shadow + subtle nail dots
    ctx.fillStyle = 'rgba(42, 24, 28, 0.5)';
    ctx.fillRect(0, y, 256, 2.4);
    ctx.fillStyle = 'rgba(255, 236, 206, 0.16)';
    ctx.fillRect(0, y + 2.4, 256, 1.4);

    for (const nx of [14, 242]) {
      ctx.fillStyle = 'rgba(48, 30, 32, 0.65)';
      ctx.beginPath();
      ctx.arc(nx, y + ph * 0.32, 2.2, 0, Math.PI * 2);
      ctx.arc(nx, y + ph * 0.72, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (!horizontal) ctx.restore();
  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

/** Alpha-cutout feathered cartoon palm frond with bright sunlit central midrib. */
export function makePalmFrondTexture(seed = 41): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);

  // Leaflets radiating downward from base (y=500) toward pointed tip (y=12)
  const pairs = 20;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const y = 478 - t * 442;
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.96) * 116 + 10;
    const bladeW = 14 * (1 - t * 0.38) + 3.5;

    for (const side of [-1, 1]) {
      const jit = (seededUnit(seed, i * 13 + side * 3) - 0.5) * 9;
      const tipX = 128 + side * (span + jit);
      const tipY = y - 16 - (1 - t) * 14 + jit * 0.4;
      const ctrlX = 128 + side * span * 0.58;
      const ctrlY = y - 12 - t * 6;

      // Painted lime-to-emerald gradient along each leaflet
      const grad = ctx.createLinearGradient(128, y, tipX, tipY);
      const darkBase = t < 0.28 ? '#3d7e30' : '#4a9836';
      const brightTip = seededUnit(seed, i * 7 + side) > 0.5 ? '#7bc843' : '#65b83f';
      grad.addColorStop(0, darkBase);
      grad.addColorStop(0.55, '#59aa3c');
      grad.addColorStop(1, brightTip);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(128, y + bladeW * 0.55);
      ctx.quadraticCurveTo(ctrlX, ctrlY + bladeW * 0.48, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX, ctrlY - bladeW * 0.52, 128, y - bladeW * 0.45);
      ctx.closePath();
      ctx.fill();

      // Subtle darker crease line along each leaflet center
      ctx.strokeStyle = 'rgba(34, 72, 32, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX * 0.96 + 128 * 0.04, tipY);
      ctx.stroke();
    }
  }

  // Sunlit central stem / rachis
  const stemGrad = ctx.createLinearGradient(128, 505, 128, 12);
  stemGrad.addColorStop(0, '#6a7c2e');
  stemGrad.addColorStop(0.5, '#89b43f');
  stemGrad.addColorStop(1, '#a9d652');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 508);
  ctx.lineTo(128, 18);
  ctx.stroke();

  return finalizeTex(c, { wrap: false });
}

/** Cheerful striped fabric texture for beach-hut awning & accents. */
export function makeStripedTexture(
  stripeA = '#e85842',
  stripeB = '#fff4de',
  stripes = 6
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * w, 0, w + 1, 256);
  }
  // Subtle woven canvas crosshatch + sunlit wear
  ctx.fillStyle = 'rgba(255, 248, 232, 0.1)';
  for (let y = 0; y < 256; y += 8) ctx.fillRect(0, y, 256, 2);
  ctx.fillStyle = 'rgba(65, 36, 40, 0.1)';
  for (let x = 0; x < 256; x += 6) ctx.fillRect(x, 0, 1, 256);
  return finalizeTex(c, { repeatX: 1, repeatY: 1 });
}

/** Bold red & cream painted coastal channel buoy bands. */
export function makeBuoyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e54f3c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fff2d8';
  ctx.fillRect(0, 74, 256, 52);
  ctx.fillRect(0, 166, 256, 30);
  // Subtle sea-salt paint weathering along bottom
  const salt = ctx.createLinearGradient(0, 195, 0, 256);
  salt.addColorStop(0, 'rgba(60, 102, 100, 0)');
  salt.addColorStop(1, 'rgba(48, 90, 82, 0.55)');
  ctx.fillStyle = salt;
  ctx.fillRect(0, 195, 256, 61);
  return finalizeTex(c, { wrap: false });
}

/** Bold crisp English wooden sign texture per `cartoon_shorts_rules.md` (1–4 words, bold legible). */
export function makeHarborSignTexture(text = 'COVE'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = '#f8e6c2';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle plank grain
  for (let i = 0; i < 36; i++) {
    const y = seededUnit(77, i * 2) * 192;
    ctx.strokeStyle = 'rgba(130, 88, 52, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y + (seededUnit(77, i * 2 + 1) - 0.5) * 6);
    ctx.stroke();
  }

  // Painted coral border frame inside the sign board
  ctx.strokeStyle = '#d94d3b';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 164);

  // Bold cartoon sign lettering
  ctx.font = '900 106px "Montserrat", "Arial Black", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#3b2235';
  ctx.strokeText(text, 256, 101);
  ctx.fillStyle = '#186480';
  ctx.fillText(text, 256, 98);

  return finalizeTex(c, { wrap: false });
}

/** Soft cel-banded radial flame card texture for stylized campfire & lantern glow. */
export function makeFlameTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.clearRect(0, 0, 128, 192);

  // Outer warm orange teardrop
  ctx.fillStyle = '#ff6b26';
  ctx.beginPath();
  ctx.moveTo(64, 16);
  ctx.bezierCurveTo(108, 72, 118, 134, 64, 178);
  ctx.bezierCurveTo(10, 134, 20, 72, 64, 16);
  ctx.fill();

  // Mid golden layer
  ctx.fillStyle = '#ffbe3b';
  ctx.beginPath();
  ctx.moveTo(64, 52);
  ctx.bezierCurveTo(96, 92, 98, 138, 64, 166);
  ctx.bezierCurveTo(30, 138, 32, 92, 64, 52);
  ctx.fill();

  // Bright cream-yellow core
  ctx.fillStyle = '#fff6c2';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.bezierCurveTo(80, 118, 82, 144, 64, 158);
  ctx.bezierCurveTo(46, 144, 48, 118, 64, 96);
  ctx.fill();

  return finalizeTex(c, { wrap: false });
}
