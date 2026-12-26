import * as THREE from 'three';

export interface SpriteAsset {
  texture: THREE.CanvasTexture;
  aspect: number; // width / height
}

export interface DinoSpriteAtlas {
  bimoFront: SpriteAsset;
  bimoRun: SpriteAsset;
  bimoBack: SpriteAsset;
  bimoJump: SpriteAsset;
  trexRoar: SpriteAsset;
  trexChase: SpriteAsset;
  trexPanting: SpriteAsset;
  ptero: SpriteAsset;
  log: SpriteAsset;
  boulder: SpriteAsset;
  egg: SpriteAsset;
  goldenEgg: SpriteAsset;
  shield: SpriteAsset;
  magnet: SpriteAsset;
}

interface CropRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  keepLargestOnly?: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Crops a region from a Nano Banana white-background sheet, removes exterior white
 * via border flood-fill (preserving interior whites like eyes & teeth), optionally
 * drops tiny neighbor-edge slivers, trims padding, and returns a crisp THREE.CanvasTexture.
 */
function extractSprite(img: HTMLImageElement, rect: CropRect): SpriteAsset {
  const sx = Math.floor(rect.x0 * img.naturalWidth);
  const sy = Math.floor(rect.y0 * img.naturalHeight);
  const sw = Math.max(1, Math.floor((rect.x1 - rect.x0) * img.naturalWidth));
  const sh = Math.max(1, Math.floor((rect.y1 - rect.y0) * img.naturalHeight));

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const ctx = work.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const total = sw * sh;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number) => {
    const o = idx * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return minC >= 224 && maxC - minC <= 26;
  };

  const pushIfWhite = (x: number, y: number) => {
    const idx = y * sw + x;
    if (!isBg[idx] && isNearWhite(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed flood-fill from all 4 outer edges
  for (let x = 0; x < sw; x++) {
    pushIfWhite(x, 0);
    pushIfWhite(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    pushIfWhite(0, y);
    pushIfWhite(sw - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;
    if (x > 0) pushIfWhite(x - 1, y);
    if (x + 1 < sw) pushIfWhite(x + 1, y);
    if (y > 0) pushIfWhite(x, y - 1);
    if (y + 1 < sh) pushIfWhite(x, y + 1);
  }

  // Optionally drop tiny disconnected slivers at crop borders (neighboring pose tail/hand)
  if (rect.keepLargestOnly) {
    const comp = new Int32Array(total);
    let compId = 0;
    let bestId = 0;
    let bestSize = 0;
    const bfs = new Int32Array(total);

    for (let i = 0; i < total; i++) {
      if (isBg[i] || comp[i]) continue;
      compId++;
      let qh = 0;
      let qt = 0;
      comp[i] = compId;
      bfs[qt++] = i;
      while (qh < qt) {
        const cur = bfs[qh++];
        const x = cur % sw;
        const y = (cur - x) / sw;
        const neighbors = [
          x > 0 ? cur - 1 : -1,
          x + 1 < sw ? cur + 1 : -1,
          y > 0 ? cur - sw : -1,
          y + 1 < sh ? cur + sw : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !isBg[n] && !comp[n]) {
            comp[n] = compId;
            bfs[qt++] = n;
          }
        }
      }
      if (qt > bestSize) {
        bestSize = qt;
        bestId = compId;
      }
    }

    if (bestId > 0) {
      for (let i = 0; i < total; i++) {
        if (!isBg[i] && comp[i] !== bestId) {
          // Keep secondary components if they are sizeable (e.g. sweat drops/sparkles >= 0.4% of main)
          isBg[i] = 1;
        }
      }
    }
  }

  // Apply alpha + soft 1px anti-alias fringe removal on bright border pixels
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (isBg[i]) {
      d[o + 3] = 0;
      continue;
    }
    const x = i % sw;
    const y = (i - x) / sw;
    // Soften white halo pixels directly adjacent to removed background
    const touchesBg =
      (x > 0 && isBg[i - 1]) ||
      (x + 1 < sw && isBg[i + 1]) ||
      (y > 0 && isBg[i - sw]) ||
      (y + 1 < sh && isBg[i + sw]);
    if (touchesBg) {
      const lum = (d[o] + d[o + 1] + d[o + 2]) / 3;
      if (lum > 205) {
        d[o + 3] = Math.max(0, Math.round((245 - lum) * 6));
      }
    }
    if (d[o + 3] > 20) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Trim to tight bounding box with 4px breathing room
  const pad = 4;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.max(1, Math.min(sw - cx, maxX - minX + 1 + pad * 2));
  const ch = Math.max(1, Math.min(sh - cy, maxY - minY + 1 + pad * 2));

  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  const tctx = trimmed.getContext('2d')!;
  tctx.drawImage(work, cx, cy, cw, ch, 0, 0, cw, ch);

  const texture = new THREE.CanvasTexture(trimmed);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  return { texture, aspect: cw / ch };
}

export async function loadDinoSprites(): Promise<DinoSpriteAtlas> {
  const [bimoImg, trexImg, assetsImg] = await Promise.all([
    loadImage('/art/bimo.jpg'),
    loadImage('/art/pak-trex.jpg'),
    loadImage('/art/assets.jpg'),
  ]);

  return {
    bimoFront: extractSprite(bimoImg, { x0: 0.02, y0: 0.14, x1: 0.26, y1: 0.88, keepLargestOnly: true }),
    bimoRun: extractSprite(bimoImg, { x0: 0.22, y0: 0.14, x1: 0.525, y1: 0.88, keepLargestOnly: true }),
    bimoBack: extractSprite(bimoImg, { x0: 0.525, y0: 0.14, x1: 0.78, y1: 0.88, keepLargestOnly: true }),
    bimoJump: extractSprite(bimoImg, { x0: 0.725, y0: 0.12, x1: 0.99, y1: 0.88, keepLargestOnly: true }),

    trexRoar: extractSprite(trexImg, { x0: 0.02, y0: 0.12, x1: 0.31, y1: 0.92, keepLargestOnly: true }),
    trexChase: extractSprite(trexImg, { x0: 0.30, y0: 0.12, x1: 0.70, y1: 0.92, keepLargestOnly: true }),
    trexPanting: extractSprite(trexImg, { x0: 0.70, y0: 0.15, x1: 0.98, y1: 0.92, keepLargestOnly: true }),

    ptero: extractSprite(assetsImg, { x0: 0.01, y0: 0.05, x1: 0.36, y1: 0.48, keepLargestOnly: true }),
    log: extractSprite(assetsImg, { x0: 0.35, y0: 0.05, x1: 0.66, y1: 0.48, keepLargestOnly: true }),
    boulder: extractSprite(assetsImg, { x0: 0.65, y0: 0.05, x1: 0.98, y1: 0.48, keepLargestOnly: true }),
    egg: extractSprite(assetsImg, { x0: 0.05, y0: 0.52, x1: 0.172, y1: 0.95, keepLargestOnly: true }),
    goldenEgg: extractSprite(assetsImg, { x0: 0.172, y0: 0.50, x1: 0.32, y1: 0.95, keepLargestOnly: true }),
    shield: extractSprite(assetsImg, { x0: 0.35, y0: 0.50, x1: 0.66, y1: 0.95 }),
    magnet: extractSprite(assetsImg, { x0: 0.66, y0: 0.50, x1: 0.98, y1: 0.95 }),
  };
}
