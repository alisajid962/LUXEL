import { removeBackground } from '@imgly/background-removal';

const cutoutCache = new Map<string, HTMLImageElement>();
const pendingCache = new Map<string, Promise<HTMLImageElement>>();

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode cutout blob'));
    };
    img.src = url;
  });
}

/**
 * Checks whether an image already has meaningful alpha transparency (> 5% transparent pixels).
 */
export function hasAlphaTransparency(img: HTMLImageElement): boolean {
  try {
    const w = Math.min(128, img.naturalWidth || img.width);
    const h = Math.min(128, img.naturalHeight || img.height);
    if (!w || !h) return false;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let transparentCount = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 240) transparentCount++;
    }
    return transparentCount / (w * h) > 0.05;
  } catch {
    return false;
  }
}

/**
 * Crops excess transparent padding around the garment so width/height match
 * the actual garment pixels during shoulder/hip proportion mapping.
 */
export function trimTransparentBounds(img: HTMLImageElement): Promise<HTMLImageElement> {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return Promise.resolve(img);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(img);

  ctx.drawImage(img, 0, 0);
  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return Promise.resolve(img);
  }

  const { data } = imageData;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return Promise.resolve(img);

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  // Skip cropping if bounding box is already >= 96% of image
  if (cropW >= w * 0.96 && cropH >= h * 0.96) return Promise.resolve(img);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return Promise.resolve(img);
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

  return new Promise((resolve) => {
    outCanvas.toBlob((blob) => {
      if (!blob) return resolve(img);
      blobToImage(blob).then(resolve).catch(() => resolve(img));
    }, 'image/png');
  });
}

/**
 * Fallback client-side BFS corner-flood + anti-aliased edge-feathering background removal.
 * Removes uniform studio/solid backgrounds from corners inward without cutting out garment interiors.
 */
export function stripBackgroundCornerFlood(img: HTMLImageElement, tolerance = 42): Promise<HTMLImageElement> {
  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(img);
  ctx.drawImage(img, 0, 0, w, h);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    return Promise.resolve(img);
  }

  const data = imageData.data;
  // Average color of the 4 image corners as background reference
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of corners) {
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= corners.length;
  bgG /= corners.length;
  bgB /= corners.length;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const colorDist = (pIdx: number) => {
    const i = pIdx * 4;
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  // Seed flood fill from all 4 outer edges
  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (colorDist(top) <= tolerance) { visited[top] = 1; queue[tail++] = top; }
    if (colorDist(bot) <= tolerance && !visited[bot]) { visited[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 0; y < h; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (colorDist(left) <= tolerance && !visited[left]) { visited[left] = 1; queue[tail++] = left; }
    if (colorDist(right) <= tolerance && !visited[right]) { visited[right] = 1; queue[tail++] = right; }
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = (curr - cx) / w;
    data[curr * 4 + 3] = 0;

    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < w - 1 ? curr + 1 : -1,
      cy > 0 ? curr - w : -1,
      cy < h - 1 ? curr + w : -1,
    ];
    for (const n of neighbors) {
      if (n >= 0 && !visited[n]) {
        const d = colorDist(n);
        if (d <= tolerance) {
          visited[n] = 1;
          queue[tail++] = n;
        } else if (d <= tolerance * 1.45) {
          // Soft feathering along boundary edges
          data[n * 4 + 3] = Math.round(((d - tolerance) / (tolerance * 0.45)) * 255);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return resolve(img);
      try {
        const stripped = await blobToImage(blob);
        resolve(await trimTransparentBounds(stripped));
      } catch {
        resolve(img);
      }
    }, 'image/png');
  });
}

/**
 * Resolves a clean, transparent-background PNG HTMLImageElement for AR garment rendering.
 * Priority:
 *  1. Pre-generated transparent cutout (e.g. /ar-assets/<slug>_cutout.png)
 *  2. Source image if it already contains an alpha channel
 *  3. Client-side AI segmentation via @imgly/background-removal
 *  4. Corner-flood alpha fallback if AI segmentation fails
 */
export async function getTransparentGarmentCutout(
  imageUrl: string,
  cutoutUrl?: string
): Promise<HTMLImageElement> {
  const cacheKey = cutoutUrl || imageUrl;
  const cached = cutoutCache.get(cacheKey);
  if (cached) return cached;

  const inflight = pendingCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    // 1. Check pre-processed transparent cutout PNG first
    if (cutoutUrl) {
      try {
        const preCut = await loadHtmlImage(cutoutUrl);
        if (hasAlphaTransparency(preCut)) {
          const trimmed = await trimTransparentBounds(preCut);
          cutoutCache.set(cacheKey, trimmed);
          return trimmed;
        }
      } catch {
        // Pre-processed cutout not present yet; fall through to runtime removal
      }
    }

    // 2. Load raw product image (fallback to CORS image proxy if remote host lacks ACAO headers)
    let effectiveUrl = imageUrl;
    let rawImg: HTMLImageElement;
    try {
      rawImg = await loadHtmlImage(imageUrl);
    } catch {
      if (/^https?:\/\//i.test(imageUrl)) {
        effectiveUrl = `/api/products/image-proxy?url=${encodeURIComponent(imageUrl)}`;
        rawImg = await loadHtmlImage(effectiveUrl);
      } else {
        throw new Error(`Failed to load image: ${imageUrl}`);
      }
    }

    if (hasAlphaTransparency(rawImg)) {
      const trimmed = await trimTransparentBounds(rawImg);
      cutoutCache.set(cacheKey, trimmed);
      return trimmed;
    }

    // 3. Client-side AI background removal (@imgly/background-removal)
    try {
      const resultBlob = await removeBackground(effectiveUrl, {
        output: { format: 'image/png' },
      });
      const aiImg = await blobToImage(resultBlob);
      const trimmed = await trimTransparentBounds(aiImg);
      cutoutCache.set(cacheKey, trimmed);
      return trimmed;
    } catch {
      // 4. Fallback corner-flood transparency removal
      const flooded = await stripBackgroundCornerFlood(rawImg);
      cutoutCache.set(cacheKey, flooded);
      return flooded;
    }
  })().finally(() => {
    pendingCache.delete(cacheKey);
  });

  pendingCache.set(cacheKey, promise);
  return promise;
}
