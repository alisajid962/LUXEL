import { FilesetResolver, PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

export type GarmentSlot = 'top' | 'bottom' | 'footwear';

export interface ARConfig {
  cutoutUrl?: string;
  slot: GarmentSlot;
  widthScale: number;
  heightScale: number;
  yOffset: number; // fraction of torso height (negative shifts collar upward)
  opacity: number; // 0..1
}

export interface ARProduct {
  id: string;
  title: string;
  slug: string;
  base_price: number | string;
  primary_image?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  brand_name?: string | null;
  arConfig?: Partial<ARConfig>;
}

export interface UserAdjustments {
  scale: number;   // multiplier around 1.0 (e.g. 0.6 .. 1.6)
  yOffset: number; // normalized vertical offset (-0.3 .. +0.3)
  opacity: number; // 0.3 .. 1.0
}

export interface GarmentTransform {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  rotationRad: number;
  opacity: number;
  confidence: number;
}

// MediaPipe Pose Landmark Indices
export const POSE_IDX = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

export function classifyGarmentSlot(product: Pick<ARProduct, 'title' | 'category_name' | 'category_slug'>): GarmentSlot {
  const text = `${product.title || ''} ${product.category_name || ''} ${product.category_slug || ''}`.toLowerCase();
  if (/pant|cargo|jean|trouser|short|jogger|chino/.test(text)) return 'bottom';
  if (/shoe|sneaker|runner|loafer|boot|footwear|high-top|nitro|pulse|sandal/.test(text)) return 'footwear';
  return 'top';
}

export function getProductARConfig(product: ARProduct): ARConfig {
  const slot = product.arConfig?.slot || classifyGarmentSlot(product);
  const titleLower = (product.title || '').toLowerCase();

  let defaults: ARConfig;
  if (slot === 'bottom') {
    defaults = {
      slot: 'bottom',
      widthScale: 1.55,
      heightScale: 1.4,
      yOffset: -0.05,
      opacity: 0.95,
    };
  } else if (slot === 'footwear') {
    defaults = {
      slot: 'footwear',
      widthScale: 0.78,
      heightScale: 0.42,
      yOffset: 0.0,
      opacity: 0.95,
    };
  } else if (/hoodie|jacket|windbreaker|coat|sweater|oversized/.test(titleLower)) {
    defaults = {
      slot: 'top',
      widthScale: 1.84,
      heightScale: 1.28,
      yOffset: -0.04,
      opacity: 0.96,
    };
  } else if (/oxford|button|flannel|overshirt|long-sleeve|dress shirt/.test(titleLower)) {
    defaults = {
      slot: 'top',
      widthScale: 1.82,
      heightScale: 1.26,
      yOffset: -0.04,
      opacity: 0.97,
    };
  } else {
    defaults = {
      slot: 'top',
      widthScale: 1.68,
      heightScale: 1.18,
      yOffset: -0.04,
      opacity: 0.96,
    };
  }

  return {
    ...defaults,
    ...product.arConfig,
    cutoutUrl: product.arConfig?.cutoutUrl || `/ar-assets/${product.slug}_cutout.png`,
  };
}

/**
 * Initializes a MediaPipe PoseLandmarker in either 'VIDEO' or 'IMAGE' running mode.
 * Loads local WASM & model from /mediapipe-wasm and /models/pose_landmarker_lite.task
 * with automatic CPU delegate fallback if GPU WebGL initialization fails.
 */
export async function createPoseLandmarker(
  runningMode: 'VIDEO' | 'IMAGE',
  forceCpu = false
): Promise<PoseLandmarker> {
  let vision;
  try {
    vision = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
  } catch {
    vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
    );
  }

  const baseOpts = {
    runningMode,
    numPoses: 1,
    minPoseDetectionConfidence: 0.32,
    minPosePresenceConfidence: 0.32,
    minTrackingConfidence: 0.32,
  };

  if (!forceCpu) {
    try {
      return await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/pose_landmarker_lite.task',
          delegate: 'GPU',
        },
        ...baseOpts,
      });
    } catch {
      // Fall through cleanly to CPU WASM SIMD delegate
    }
  }

  return await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: '/models/pose_landmarker_lite.task',
      delegate: 'CPU',
    },
    ...baseOpts,
  });
}

/**
 * Exponential Moving Average (EMA) landmark smoother to eliminate frame-to-frame jitter.
 */
export class LandmarkSmoother {
  private prev: NormalizedLandmark[] | null = null;
  private readonly alpha: number;

  constructor(alpha = 0.35) {
    this.alpha = alpha;
  }

  reset() {
    this.prev = null;
  }

  smooth(next: NormalizedLandmark[] | undefined): NormalizedLandmark[] | null {
    if (!next || next.length === 0) {
      return this.prev;
    }
    if (!this.prev || this.prev.length !== next.length) {
      this.prev = next.map((lm) => ({ ...lm }));
      return this.prev;
    }
    const a = this.alpha;
    this.prev = next.map((lm, i) => {
      const p = this.prev![i];
      return {
        x: a * lm.x + (1 - a) * p.x,
        y: a * lm.y + (1 - a) * p.y,
        z: a * lm.z + (1 - a) * p.z,
        visibility: lm.visibility ?? p.visibility,
      };
    });
    return this.prev;
  }
}

function toCanvasPoint(
  lm: NormalizedLandmark,
  width: number,
  height: number,
  mirrored: boolean
): { x: number; y: number; visibility: number } {
  return {
    x: (mirrored ? 1 - lm.x : lm.x) * width,
    y: lm.y * height,
    visibility: lm.visibility ?? 1,
  };
}

/**
 * Computes dynamic 2D canvas garment position, dimensions, and tilt angle
 * from smoothed MediaPipe pose landmarks.
 */
export function computeGarmentTransform(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  mirrored: boolean,
  arConfig: ARConfig,
  adjustments: UserAdjustments,
  imageAspectRatio = 1
): GarmentTransform | null {
  if (!landmarks || landmarks.length < 25) return null;

  const lShoulderRaw = landmarks[POSE_IDX.LEFT_SHOULDER];
  const rShoulderRaw = landmarks[POSE_IDX.RIGHT_SHOULDER];
  const lHipRaw = landmarks[POSE_IDX.LEFT_HIP];
  const rHipRaw = landmarks[POSE_IDX.RIGHT_HIP];
  const lWristRaw = landmarks[POSE_IDX.LEFT_WRIST];
  const rWristRaw = landmarks[POSE_IDX.RIGHT_WRIST];
  const lElbowRaw = landmarks[POSE_IDX.LEFT_ELBOW];
  const rElbowRaw = landmarks[POSE_IDX.RIGHT_ELBOW];
  const lKneeRaw = landmarks[POSE_IDX.LEFT_KNEE];
  const rKneeRaw = landmarks[POSE_IDX.RIGHT_KNEE];
  const lAnkleRaw = landmarks[POSE_IDX.LEFT_ANKLE];
  const rAnkleRaw = landmarks[POSE_IDX.RIGHT_ANKLE];

  const lShoulder = toCanvasPoint(lShoulderRaw, canvasWidth, canvasHeight, mirrored);
  const rShoulder = toCanvasPoint(rShoulderRaw, canvasWidth, canvasHeight, mirrored);
  const lHip = toCanvasPoint(lHipRaw, canvasWidth, canvasHeight, mirrored);
  const rHip = toCanvasPoint(rHipRaw, canvasWidth, canvasHeight, mirrored);

  const shoulderVisibility = Math.min(lShoulder.visibility, rShoulder.visibility);
  if (shoulderVisibility < 0.2) return null;

  // Order shoulders strictly left-to-right on screen so atan2 stays upright (0 rad when level)
  const leftScreenShoulder = lShoulder.x < rShoulder.x ? lShoulder : rShoulder;
  const rightScreenShoulder = lShoulder.x < rShoulder.x ? rShoulder : lShoulder;

  const shoulderDx = rightScreenShoulder.x - leftScreenShoulder.x;
  const shoulderDy = rightScreenShoulder.y - leftScreenShoulder.y;
  const shoulderDist = Math.hypot(shoulderDx, shoulderDy);
  if (shoulderDist < 12) return null;

  const tiltAngle = Math.atan2(shoulderDy, shoulderDx);

  const shoulderMidX = (lShoulder.x + rShoulder.x) / 2;
  const shoulderMidY = (lShoulder.y + rShoulder.y) / 2;

  const hipsVisible = Math.min(lHip.visibility, rHip.visibility) > 0.35 && lHip.y < canvasHeight * 1.15;
  const hipMidX = hipsVisible ? (lHip.x + rHip.x) / 2 : shoulderMidX;
  const hipMidY = hipsVisible ? (lHip.y + rHip.y) / 2 : shoulderMidY + shoulderDist * 1.45;
  const torsoHeight = Math.max(shoulderDist * 1.15, Math.hypot(hipMidX - shoulderMidX, hipMidY - shoulderMidY));

  if (arConfig.slot === 'bottom') {
    if (!hipsVisible) return null;
    const leftScreenHip = lHip.x < rHip.x ? lHip : rHip;
    const rightScreenHip = lHip.x < rHip.x ? rHip : lHip;
    const hipWidth = Math.max(shoulderDist * 0.72, Math.hypot(rightScreenHip.x - leftScreenHip.x, rightScreenHip.y - leftScreenHip.y));
    const hipAngle = Math.atan2(rightScreenHip.y - leftScreenHip.y, rightScreenHip.x - leftScreenHip.x);

    const anklesVisible = lAnkleRaw && rAnkleRaw && Math.min(lAnkleRaw.visibility ?? 0, rAnkleRaw.visibility ?? 0) > 0.3;
    const kneesVisible = lKneeRaw && rKneeRaw && Math.min(lKneeRaw.visibility ?? 0, rKneeRaw.visibility ?? 0) > 0.3;

    let legHeight = torsoHeight * 1.35;
    if (anklesVisible) {
      const lAnkle = toCanvasPoint(lAnkleRaw, canvasWidth, canvasHeight, mirrored);
      const rAnkle = toCanvasPoint(rAnkleRaw, canvasWidth, canvasHeight, mirrored);
      legHeight = Math.max(torsoHeight, ((lAnkle.y + rAnkle.y) / 2) - hipMidY);
    } else if (kneesVisible) {
      const lKnee = toCanvasPoint(lKneeRaw, canvasWidth, canvasHeight, mirrored);
      const rKnee = toCanvasPoint(rKneeRaw, canvasWidth, canvasHeight, mirrored);
      legHeight = Math.max(torsoHeight, (((lKnee.y + rKnee.y) / 2) - hipMidY) * 1.85);
    }

    const width = hipWidth * arConfig.widthScale * adjustments.scale;
    const height = legHeight * arConfig.heightScale * adjustments.scale;
    const centerX = hipMidX;
    const centerY = hipMidY + height * 0.44 + (arConfig.yOffset + adjustments.yOffset) * torsoHeight;

    return {
      centerX,
      centerY,
      width,
      height,
      rotationRad: hipAngle,
      opacity: Math.min(1, Math.max(0.1, arConfig.opacity * adjustments.opacity)),
      confidence: Math.min(lHip.visibility, rHip.visibility),
    };
  }

  if (arConfig.slot === 'footwear') {
    if (!lAnkleRaw || !rAnkleRaw) return null;
    const lAnkle = toCanvasPoint(lAnkleRaw, canvasWidth, canvasHeight, mirrored);
    const rAnkle = toCanvasPoint(rAnkleRaw, canvasWidth, canvasHeight, mirrored);
    if (Math.min(lAnkle.visibility, rAnkle.visibility) < 0.25) return null;

    const width = shoulderDist * arConfig.widthScale * adjustments.scale;
    const height = width / Math.max(0.4, imageAspectRatio);
    return {
      centerX: (lAnkle.x + rAnkle.x) / 2,
      centerY: (lAnkle.y + rAnkle.y) / 2 + (arConfig.yOffset + adjustments.yOffset) * torsoHeight,
      width,
      height,
      rotationRad: 0,
      opacity: Math.min(1, Math.max(0.1, arConfig.opacity * adjustments.opacity)),
      confidence: Math.min(lAnkle.visibility, rAnkle.visibility),
    };
  }

  // Topwear (Hoodies, Shirts, Jackets)
  // Expand width subtly if elbows/wrists are raised outward for sleeve fit
  let effectiveShoulderSpan = shoulderDist;
  if (lElbowRaw && rElbowRaw && Math.min(lElbowRaw.visibility ?? 0, rElbowRaw.visibility ?? 0) > 0.4) {
    const lElbow = toCanvasPoint(lElbowRaw, canvasWidth, canvasHeight, mirrored);
    const rElbow = toCanvasPoint(rElbowRaw, canvasWidth, canvasHeight, mirrored);
    const elbowSpan = Math.hypot(rElbow.x - lElbow.x, rElbow.y - lElbow.y);
    if (elbowSpan > shoulderDist && elbowSpan < shoulderDist * 1.9) {
      effectiveShoulderSpan = shoulderDist * 0.8 + elbowSpan * 0.2;
    }
  }
  if (lWristRaw && rWristRaw && Math.min(lWristRaw.visibility ?? 0, rWristRaw.visibility ?? 0) > 0.5) {
    const lWrist = toCanvasPoint(lWristRaw, canvasWidth, canvasHeight, mirrored);
    const rWrist = toCanvasPoint(rWristRaw, canvasWidth, canvasHeight, mirrored);
    const wristSpan = Math.hypot(rWrist.x - lWrist.x, rWrist.y - lWrist.y);
    if (wristSpan > effectiveShoulderSpan && wristSpan < shoulderDist * 1.8) {
      effectiveShoulderSpan = effectiveShoulderSpan * 0.9 + wristSpan * 0.1;
    }
  }

  const width = effectiveShoulderSpan * arConfig.widthScale * adjustments.scale;
  const aspectHeight = width / Math.max(0.45, Math.min(1.6, imageAspectRatio));
  const torsoBasedHeight = torsoHeight * arConfig.heightScale * adjustments.scale;
  // Blend torso span with natural garment aspect ratio so sleeves/torso keep realistic proportions
  const height = torsoBasedHeight * 0.45 + aspectHeight * 0.55;

  // Anchor topwear directly to the neck/shoulder collar line so shirts drape accurately
  // even when only the upper body is visible in a laptop webcam
  const collarTopY = shoulderMidY - shoulderDist * 0.26;
  const totalYOffset = (arConfig.yOffset + adjustments.yOffset) * torsoHeight;

  // Shift centerX slightly down the rotated spine axis when leaning sideways
  const bodyCenterOffset = height * 0.5 + totalYOffset;
  const sinT = Math.sin(tiltAngle);
  const cosT = Math.cos(tiltAngle);

  return {
    centerX: shoulderMidX - sinT * bodyCenterOffset,
    centerY: collarTopY + cosT * bodyCenterOffset,
    width,
    height,
    rotationRad: tiltAngle,
    opacity: Math.min(1, Math.max(0.1, arConfig.opacity * adjustments.opacity)),
    confidence: shoulderVisibility,
  };
}

/**
 * Draws the transparent garment cutout onto the 2D canvas without mirroring logos/text.
 */
export function drawGarmentOnCanvas(
  ctx: CanvasRenderingContext2D,
  cutoutImg: HTMLImageElement,
  transform: GarmentTransform
) {
  ctx.save();
  ctx.globalAlpha = transform.opacity;
  ctx.translate(transform.centerX, transform.centerY);
  ctx.rotate(transform.rotationRad);
  ctx.drawImage(
    cutoutImg,
    -transform.width / 2,
    -transform.height / 2,
    transform.width,
    transform.height
  );
  ctx.restore();
}

/**
 * Optional diagnostic overlay showing detected shoulder/hip/arm landmarks.
 */
export function drawPoseDebugOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  mirrored: boolean
) {
  const keyIndices = [
    POSE_IDX.LEFT_SHOULDER,
    POSE_IDX.RIGHT_SHOULDER,
    POSE_IDX.LEFT_ELBOW,
    POSE_IDX.RIGHT_ELBOW,
    POSE_IDX.LEFT_WRIST,
    POSE_IDX.RIGHT_WRIST,
    POSE_IDX.LEFT_HIP,
    POSE_IDX.RIGHT_HIP,
  ];
  const pairs: [number, number][] = [
    [POSE_IDX.LEFT_SHOULDER, POSE_IDX.RIGHT_SHOULDER],
    [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_HIP],
    [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_HIP],
    [POSE_IDX.LEFT_HIP, POSE_IDX.RIGHT_HIP],
    [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW],
    [POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST],
    [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW],
    [POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST],
  ];

  ctx.save();
  ctx.strokeStyle = 'rgba(28, 195, 227, 0.75)';
  ctx.lineWidth = 2;
  for (const [a, b] of pairs) {
    const pa = landmarks[a];
    const pb = landmarks[b];
    if (!pa || !pb || Math.min(pa.visibility ?? 0, pb.visibility ?? 0) < 0.3) continue;
    const p1 = toCanvasPoint(pa, canvasWidth, canvasHeight, mirrored);
    const p2 = toCanvasPoint(pb, canvasWidth, canvasHeight, mirrored);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  ctx.fillStyle = '#1cc3e3';
  for (const idx of keyIndices) {
    const lm = landmarks[idx];
    if (!lm || (lm.visibility ?? 0) < 0.3) continue;
    const p = toCanvasPoint(lm, canvasWidth, canvasHeight, mirrored);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
