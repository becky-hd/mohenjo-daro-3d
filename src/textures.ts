import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context for procedural textures');
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp tileable Indus 1:2:4 baked-brick albedo + bump maps.
 */
export function createBrickTextures(
  baseRgb: [number, number, number],
  altRgb: [number, number, number],
  mortarRgb: [number, number, number],
  seed: number,
  repeat = 1.6
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const rng = mulberry32(seed);
  const [cCol, ctx] = makeCanvas(size);
  const [cBump, bctx] = makeCanvas(size);

  // Fill mortar background
  ctx.fillStyle = `rgb(${mortarRgb[0]},${mortarRgb[1]},${mortarRgb[2]})`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = 'rgb(42,42,42)';
  bctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 3;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const mix = rng();
      const jitter = (rng() - 0.5) * 24;
      const rr = Math.max(0, Math.min(255, Math.round(baseRgb[0] * (1 - mix) + altRgb[0] * mix + jitter)));
      const gg = Math.max(0, Math.min(255, Math.round(baseRgb[1] * (1 - mix) + altRgb[1] * mix + jitter * 0.75)));
      const bb = Math.max(0, Math.min(255, Math.round(baseRgb[2] * (1 - mix) + altRgb[2] * mix + jitter * 0.55)));

      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);

      const bv = Math.round(175 + rng() * 65);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + mortar * 0.5, y + mortar * 0.5, colW - mortar, rowH - mortar);
    }
  }

  // Subtle kiln-dust speckle for tactile masonry realism
  for (let i = 0; i < 4500; i++) {
    const px = Math.floor(rng() * size);
    const py = Math.floor(rng() * size);
    const dark = rng() > 0.5;
    ctx.fillStyle = dark ? 'rgba(28,16,8,0.09)' : 'rgba(235,205,165,0.07)';
    ctx.fillRect(px, py, 2, 2);
    bctx.fillStyle = dark ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.10)';
    bctx.fillRect(px, py, 2, 2);
  }

  return {
    map: finalizeTexture(cCol, repeat, repeat, true),
    bumpMap: finalizeTexture(cBump, repeat, repeat, false),
  };
}

/**
 * Generates weathered sandy mudbrick / alluvial earth / cloth grain textures.
 */
export function createPlasterTextures(
  c1: [number, number, number],
  c2: [number, number, number],
  seed: number,
  repeat = 1.0,
  streaks = true
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const rng = mulberry32(seed);
  const [cCol, ctx] = makeCanvas(size);
  const [cBump, bctx] = makeCanvas(size);

  ctx.fillStyle = `rgb(${c1[0]},${c1[1]},${c1[2]})`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = 'rgb(128,128,128)';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 360; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 10 + rng() * 34;
    const alpha = 0.06 + rng() * 0.11;
    ctx.fillStyle = `rgba(${c2[0]},${c2[1]},${c2[2]},${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const bv = rng() > 0.5 ? 168 : 92;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.16)`;
    bctx.beginPath();
    bctx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }

  if (streaks) {
    for (let i = 0; i < 180; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(62,38,20,0.06)' : 'rgba(235,204,158,0.05)';
      ctx.fillRect(x, y, 2 + rng() * 3, 18 + rng() * 44);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(30,18,8,0.07)' : 'rgba(255,235,200,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(cCol, repeat, repeat, true),
    bumpMap: finalizeTexture(cBump, repeat, repeat, false),
  };
}

/**
 * Generates a natural, non-grid multi-angle tileable ripple normal map for river & bath water.
 */
export function createWaterNormalMap(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Incommensurate wave harmonics so ripples look organic with zero diagonal banding
  const waves: Array<[number, number, number, number]> = [
    [1, 2, 0.30, 0.4],
    [2, -1, 0.24, 1.7],
    [3, 1, 0.16, 2.9],
    [-2, 4, 0.14, 0.9],
    [5, -3, 0.10, 4.1],
    [4, 6, 0.08, 2.2],
    [-7, 3, 0.06, 5.0],
  ];

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const ty = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const tx = (x / size) * Math.PI * 2;
      let h = 0;
      for (let i = 0; i < waves.length; i++) {
        const [fx, fy, amp, phase] = waves[i];
        h += Math.sin(tx * fx + ty * fy + phase) * amp;
      }
      heights[y * size + x] = h;
    }
  }

  const strength = 1.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, repeatX, repeatY, false);
}

/**
 * Generates furrowed crop row texture for the irrigated Indus farmlands.
 */
export function createCropTexture(
  c1: [number, number, number],
  c2: [number, number, number],
  seed: number
): THREE.CanvasTexture {
  const size = 256;
  const rng = mulberry32(seed);
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = `rgb(${c1[0]},${c1[1]},${c1[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = `rgba(${c2[0]},${c2[1]},${c2[2]},0.45)`;
    ctx.fillRect(0, y, size, 4);
  }
  for (let i = 0; i < 3200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(25,20,10,0.12)' : 'rgba(240,220,150,0.10)';
    ctx.fillRect(x, y, 2, 3);
  }
  return finalizeTexture(canvas, 3.0, 3.0, true);
}

/**
 * Generates a high-contrast 3D sprite pin texture (warm parchment pill with terracotta ring & number).
 */
export function createPinSpriteTexture(labelIndex: number, isSelected = false): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);

  // Drop shadow
  ctx.beginPath();
  ctx.arc(64, 68, 42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 12, 6, 0.38)';
  ctx.fill();

  // Outer brass/terracotta badge
  ctx.beginPath();
  ctx.arc(64, 62, 42, 0, Math.PI * 2);
  ctx.fillStyle = isSelected ? '#b94e32' : '#faf5eb';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = isSelected ? '#faf5eb' : '#b94e32';
  ctx.stroke();

  // Crisp numeral
  ctx.font = 'bold 46px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isSelected ? '#fffdf8' : '#1e1c1a';
  ctx.fillText(String(labelIndex), 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
