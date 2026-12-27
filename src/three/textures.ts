import * as THREE from 'three';

export type FabricPattern =
  | 'silk'
  | 'satin_dot'
  | 'stripe'
  | 'stars'
  | 'denim'
  | 'lace'
  | 'knit'
  | 'sequin';

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFabricMaps(
  baseHex: string,
  pattern: FabricPattern,
  maxAnisotropy = 4,
  repeatX = 2,
  repeatY = 2
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle base weave on every fabric
  if (pattern === 'silk' || pattern === 'satin_dot' || pattern === 'stripe' || pattern === 'stars') {
    for (let y = 0; y < size; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)';
      ctx.fillRect(0, y, size, 1);
      bCtx.fillStyle = y % 4 === 0 ? '#8c8c8c' : '#747474';
      bCtx.fillRect(0, y, size, 1);
    }
  }

  if (pattern === 'satin_dot') {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    bCtx.fillStyle = '#b4b4b4';
    const step = 64;
    for (let row = 0; row < size / step; row++) {
      for (let col = 0; col < size / step; col++) {
        const cx = col * step + (row % 2 === 0 ? step * 0.25 : step * 0.75);
        const cy = row * step + step * 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.fill();
        bCtx.beginPath();
        bCtx.arc(cx, cy, 9, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  } else if (pattern === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    bCtx.fillStyle = '#9a9a9a';
    for (let y = 0; y < size; y += 48) {
      ctx.fillRect(0, y + 10, size, 16);
      bCtx.fillRect(0, y + 10, size, 16);
    }
  } else if (pattern === 'stars') {
    const starPositions = [
      [38, 44, 15],
      [148, 36, 11],
      [212, 112, 16],
      [88, 138, 13],
      [172, 198, 14],
      [44, 214, 10],
    ];
    for (const [cx, cy, r] of starPositions) {
      drawStar(ctx, cx, cy, r, '#ffe27a');
      drawStar(bCtx, cx, cy, r, '#d6d6d6');
    }
  } else if (pattern === 'denim') {
    for (let i = -size; i < size * 2; i += 4) {
      ctx.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(20,32,60,0.13)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();

      bCtx.strokeStyle = i % 8 === 0 ? '#9c9c9c' : '#656565';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + size, size);
      bCtx.stroke();
    }
    // Subtle vertical denim slub
    for (let x = 0; x < size; x += 6) {
      const alpha = ((x * 37) % 10) * 0.008;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fillRect(x, 0, 2, size);
    }
  } else if (pattern === 'knit') {
    for (let x = 0; x < size; x += 16) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 2, 0, 6, size);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(x + 9, 0, 5, size);

      bCtx.fillStyle = '#c4c4c4';
      bCtx.fillRect(x + 1, 0, 7, size);
      bCtx.fillStyle = '#4c4c4c';
      bCtx.fillRect(x + 9, 0, 6, size);
    }
    for (let y = 0; y < size; y += 16) {
      ctx.strokeStyle = 'rgba(0,0,0,0.07)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x < size; x += 16) {
        ctx.lineTo(x + 8, y + 6);
        ctx.lineTo(x + 16, y);
      }
      ctx.stroke();
    }
  } else if (pattern === 'lace') {
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 2;
    bCtx.strokeStyle = '#cfcfcf';
    bCtx.lineWidth = 3;
    const step = 64;
    for (let r = 0; r < size / step; r++) {
      for (let c = 0; c < size / step; c++) {
        const cx = c * step + step / 2;
        const cy = r * step + step / 2;
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI * 2 * k) / 6;
          const px = cx + Math.cos(ang) * 14;
          const py = cy + Math.sin(ang) * 14;
          ctx.beginPath();
          ctx.arc(px, py, 9, 0, Math.PI * 2);
          ctx.stroke();
          bCtx.beginPath();
          bCtx.arc(px, py, 9, 0, Math.PI * 2);
          bCtx.stroke();
        }
        ctx.fillStyle = 'rgba(235,230,255,0.6)';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'sequin') {
    const baseColor = new THREE.Color(baseHex);
    const bright = baseColor.clone().offsetHSL(0, 0.05, 0.22).getStyle();
    const dark = baseColor.clone().offsetHSL(0, 0.04, -0.16).getStyle();
    const step = 24;
    for (let row = 0; row < size / step + 1; row++) {
      for (let col = 0; col < size / step + 1; col++) {
        const cx = col * step + (row % 2 === 0 ? 0 : step / 2);
        const cy = row * step;
        const pick = (row * 7 + col * 13) % 5;
        ctx.fillStyle = pick === 0 ? bright : pick === 1 ? dark : baseHex;
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.45, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();

        bCtx.fillStyle = pick === 0 ? '#e6e6e6' : '#a8a8a8';
        bCtx.beginPath();
        bCtx.arc(cx, cy, step * 0.52, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  return {
    map: configureTexture(colorCanvas, repeatX, repeatY, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false, maxAnisotropy),
  };
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string
) {
  const innerR = outerR * 0.45;
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (Math.PI * i) / 5 - Math.PI / 2;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export function createHairMaps(
  baseHex: string,
  highlightHex: string,
  maxAnisotropy = 4
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const dark = new THREE.Color(baseHex).multiplyScalar(0.72).getStyle();

  for (let x = 0; x < size; x += 2) {
    const hash = Math.sin(x * 12.9898) * 43758.5453;
    const frac = hash - Math.floor(hash);
    if (frac > 0.72) {
      ctx.fillStyle = highlightHex;
      ctx.globalAlpha = 0.28 + (frac - 0.72) * 0.9;
      ctx.fillRect(x, 0, 1.5, size);
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(x, 0, 1.5, size);
    } else if (frac < 0.3) {
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x, 0, 1.8, size);
      bCtx.fillStyle = '#4c4c4c';
      bCtx.fillRect(x, 0, 1.8, size);
    }
  }
  ctx.globalAlpha = 1;

  // Soft glossy horizontal hair sheen band
  const sheen = ctx.createLinearGradient(0, size * 0.2, 0, size * 0.55);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  return {
    map: configureTexture(colorCanvas, 2, 1, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 2, 1, false, maxAnisotropy),
  };
}

export function createIrisTexture(irisHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const cx = w / 2;
  const cy = h / 2;

  // Clean warm natural sclera
  ctx.fillStyle = '#faf6f4';
  ctx.fillRect(0, 0, w, h);

  // Soft natural upper eyelid cast shadow across sclera
  const lidShadow = ctx.createLinearGradient(0, cy - h * 0.28, 0, cy + h * 0.04);
  lidShadow.addColorStop(0, 'rgba(68, 48, 52, 0.26)');
  lidShadow.addColorStop(0.55, 'rgba(68, 48, 52, 0.08)');
  lidShadow.addColorStop(1, 'rgba(68, 48, 52, 0)');
  ctx.fillStyle = lidShadow;
  ctx.fillRect(0, 0, w, h);

  // Draw iris in scaled 1:1 local space so circles stay perfectly round on SphereGeometry
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.5, 1.0);

  const irisR = h * 0.268;

  // Soft feathered dark limbal ring
  const limbalGrad = ctx.createRadialGradient(0, 0, irisR * 0.78, 0, 0, irisR);
  const darkEdge = new THREE.Color(irisHex).multiplyScalar(0.28).getStyle();
  limbalGrad.addColorStop(0, new THREE.Color(irisHex).multiplyScalar(0.42).getStyle());
  limbalGrad.addColorStop(0.75, darkEdge);
  limbalGrad.addColorStop(1, 'rgba(42, 26, 22, 0.35)');
  ctx.fillStyle = limbalGrad;
  ctx.beginPath();
  ctx.arc(0, 0, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Rich radial iris gradient (darker top under lid, warmer lower bounce)
  const grad = ctx.createRadialGradient(0, irisR * 0.14, irisR * 0.18, 0, 0, irisR * 0.92);
  const bright = new THREE.Color(irisHex).offsetHSL(0.02, 0.08, 0.16).getStyle();
  const deep = new THREE.Color(irisHex).multiplyScalar(0.44).getStyle();
  grad.addColorStop(0, bright);
  grad.addColorStop(0.54, irisHex);
  grad.addColorStop(1, deep);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, irisR * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Subtle organic iris fibers (soft, natural texture instead of harsh starburst stripes)
  for (let i = 0; i < 48; i++) {
    const ang = (Math.PI * 2 * i) / 48;
    const lenJitter = 0.74 + ((i * 19) % 7) * 0.025;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,225,0.14)' : 'rgba(20,10,12,0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * irisR * 0.36, Math.sin(ang) * irisR * 0.36);
    ctx.lineTo(Math.cos(ang) * irisR * lenJitter, Math.sin(ang) * irisR * lenJitter);
    ctx.stroke();
  }

  // Soft warm translucent crescent bounce glow in lower iris
  const glow = ctx.createRadialGradient(0, irisR * 0.42, 2, 0, irisR * 0.42, irisR * 0.46);
  glow.addColorStop(0, 'rgba(255, 224, 185, 0.34)');
  glow.addColorStop(1, 'rgba(255, 224, 185, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, irisR * 0.42, irisR * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // Soft upper eyelid shadow across top of iris
  const irisLid = ctx.createLinearGradient(0, -irisR, 0, irisR * 0.05);
  irisLid.addColorStop(0, 'rgba(24, 14, 16, 0.36)');
  irisLid.addColorStop(1, 'rgba(24, 14, 16, 0)');
  ctx.fillStyle = irisLid;
  ctx.beginPath();
  ctx.arc(0, 0, irisR * 0.94, 0, Math.PI * 2);
  ctx.fill();

  // Balanced deep pupil
  ctx.fillStyle = '#140c10';
  ctx.beginPath();
  ctx.arc(0, 0, irisR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glossy natural catchlights
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.arc(-irisR * 0.27, -irisR * 0.27, irisR * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.beginPath();
  ctx.arc(irisR * 0.26, irisR * 0.25, irisR * 0.078, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(54, 24, 62, 0.42)');
  grad.addColorStop(0.55, 'rgba(54, 24, 62, 0.16)');
  grad.addColorStop(1, 'rgba(54, 24, 62, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPolkaBoxTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#a890e8';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      ctx.beginPath();
      ctx.arc(c * 44 + (r % 2) * 22, r * 44 + 14, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return configureTexture(canvas, 2, 3, true, 4);
}

/**
 * Generates soft collectible-doll cosmetic shading for the head sphere
 * (equirectangular UV centered at u=0.5, v=0.5 facing +Z after -90deg Y rotation).
 */
export function createFaceSkinTexture(skinHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);

  const base = new THREE.Color(skinHex);
  const softShadow = base.clone().multiplyScalar(0.84).getStyle();
  const softLight = base.clone().offsetHSL(0, -0.02, 0.08).getStyle();

  // Gentle jawline & temple contour shading
  const jawGrad = ctx.createRadialGradient(w * 0.5, h * 0.54, h * 0.16, w * 0.5, h * 0.56, h * 0.44);
  jawGrad.addColorStop(0, 'rgba(0,0,0,0)');
  jawGrad.addColorStop(1, softShadow);
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = jawGrad;
  ctx.fillRect(0, 0, w, h);

  // Forehead & bridge highlight
  ctx.globalAlpha = 0.4;
  const hiGrad = ctx.createRadialGradient(w * 0.5, h * 0.34, 4, w * 0.5, h * 0.34, h * 0.18);
  hiGrad.addColorStop(0, softLight);
  hiGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hiGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft diffused rosy cheekbones (equirectangular 1:2 scaled)
  ctx.globalAlpha = 0.36;
  for (const offset of [-0.048, 0.048]) {
    ctx.save();
    ctx.translate(w * (0.5 + offset), h * 0.59);
    ctx.scale(0.55, 1.0);
    const bl = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    bl.addColorStop(0, '#ff7d9e');
    bl.addColorStop(0.55, 'rgba(255,125,158,0.45)');
    bl.addColorStop(1, 'rgba(255,125,158,0)');
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle nose-tip warmth
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.translate(w * 0.5, h * 0.575);
  ctx.scale(0.55, 1.0);
  const nt = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
  nt.addColorStop(0, '#ff8ca4');
  nt.addColorStop(1, 'rgba(255,140,164,0)');
  ctx.fillStyle = nt;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Upper eye socket soft crease shadow
  ctx.globalAlpha = 0.22;
  for (const offset of [-0.036, 0.036]) {
    ctx.save();
    ctx.translate(w * (0.5 + offset), h * 0.455);
    ctx.scale(0.55, 0.5);
    const cr = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    cr.addColorStop(0, '#8a4c5e');
    cr.addColorStop(1, 'rgba(138,76,94,0)');
    ctx.fillStyle = cr;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMarblePodiumTexture(baseHex: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size * 0.52);
  grad.addColorStop(0, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(90,40,80,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Delicate luxury marble veins
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  for (let v = 0; v < 10; v++) {
    ctx.lineWidth = 1 + (v % 3) * 0.8;
    ctx.beginPath();
    let x = (v * 57) % size;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < size) {
      x += Math.sin(y * 0.025 + v) * 14 + 4;
      y += 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createStudioBackdropTexture(
  bgIdx: number,
  mood: 'studio' | 'sunset' | 'cool' | 'glamour' = 'studio'
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const studioMoodStops: Record<'studio' | 'sunset' | 'cool' | 'glamour', [string, string, string, string]> = {
    studio: ['#ebebee', '#f7f7f9', '#dedee3', 'rgba(255,255,255,0.48)'],
    sunset: ['#f2a679', '#ffd8b8', '#c77d9e', 'rgba(255,230,185,0.52)'],
    cool: ['#b8d7f5', '#e4f2ff', '#9ab4de', 'rgba(235,248,255,0.54)'],
    glamour: ['#231434', '#4d2b66', '#180e24', 'rgba(255,210,160,0.28)'],
  };

  const stops: [string, string, string][] = [
    ['#ebebee', '#f7f7f9', '#dedee3'], // 0 Studio
    ['#f7e2be', '#fff3dc', '#e5a9cb'], // 1 Palace
    ['#74c7f5', '#c8ecff', '#f3cfa0'], // 2 Beach
    ['#a9defc', '#e6f7ff', '#92ca7d'], // 3 Garden
    ['#18143b', '#332568', '#684ca8'], // 4 Night
  ];
  const [top, mid, bot] = bgIdx === 0 ? studioMoodStops[mood] : (stops[bgIdx] ?? stops[0]);
  const spotColor =
    bgIdx === 0
      ? studioMoodStops[mood][3]
      : bgIdx === 4
        ? 'rgba(180,155,255,0.28)'
        : 'rgba(255,255,255,0.48)';

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft photographic radial vignette spotlight behind doll
  const spot = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.44, w * 0.48);
  spot.addColorStop(0, spotColor);
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates soft light-gray heathered ribbed cotton texture matching the
 * attached character turnaround reference sheet's base tank top and shorts.
 */
export function createHeatherCottonTexture(
  baseHex = '#dcdfe4',
  maxAnisotropy = 4
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle vertical cotton knit ribbing
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(95,102,115,0.09)';
    ctx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = x % 8 === 0 ? '#9c9c9c' : '#666666';
    bCtx.fillRect(x, 0, 2, size);
  }

  // Soft heather cotton speckles
  for (let i = 0; i < 1800; i++) {
    const px = (i * 73) % size;
    const py = (i * 137 + Math.floor(i / 4) * 7) % size;
    const light = i % 2 === 0;
    ctx.fillStyle = light ? 'rgba(255,255,255,0.18)' : 'rgba(110,116,128,0.12)';
    ctx.fillRect(px, py, 2, 1);
  }

  return {
    map: configureTexture(cCanvas, 3, 2, true, maxAnisotropy),
    bumpMap: configureTexture(bCanvas, 3, 2, false, maxAnisotropy),
  };
}

