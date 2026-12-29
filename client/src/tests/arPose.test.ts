import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, cleanup, act } from '@testing-library/react';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  POSE_IDX,
  LandmarkSmoother,
  classifyGarmentSlot,
  computeGarmentTransform,
  getProductARConfig,
} from '../utils/arPose';

const mockTrackStop = vi.fn();
const mockLandmarkerClose = vi.fn();

vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: {
    forVisionTasks: vi.fn().mockResolvedValue({}),
  },
  PoseLandmarker: {
    createFromOptions: vi.fn().mockResolvedValue({
      detectForVideo: vi.fn().mockReturnValue({ landmarks: [] }),
      detect: vi.fn().mockReturnValue({ landmarks: [] }),
      close: (...args: unknown[]) => mockLandmarkerClose(...args),
    }),
  },
}));

vi.mock('@imgly/background-removal', () => ({
  removeBackground: vi.fn().mockResolvedValue(new Blob([], { type: 'image/png' })),
}));

import ARTryOnModal from '../components/ARTryOnModal';

function makeBlankLandmarks(): NormalizedLandmark[] {
  return Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.99,
  }));
}

describe('arPose pose math and EMA smoothing', () => {
  it('classifies tops, bottoms, and footwear accurately', () => {
    expect(classifyGarmentSlot({ title: 'Essential Heavyweight Hoodie', category_name: 'Apparel' })).toBe('top');
    expect(classifyGarmentSlot({ title: 'Utility Tapered Cargo Pants', category_name: 'Streetwear' })).toBe('bottom');
    expect(classifyGarmentSlot({ title: 'AeroStride Velocity X Nitro', category_name: 'Footwear' })).toBe('footwear');
  });

  it('builds distinct AR configs per garment type', () => {
    const hoodieCfg = getProductARConfig({
      id: '1',
      title: 'Oversized Fleece Hoodie',
      slug: 'hoodie',
      base_price: 4500,
    });
    const teeCfg = getProductARConfig({
      id: '2',
      title: 'Minimalist Crewneck Tee',
      slug: 'tee',
      base_price: 2200,
    });
    expect(hoodieCfg.widthScale).toBeGreaterThan(teeCfg.widthScale);
    expect(hoodieCfg.slot).toBe('top');
    expect(teeCfg.slot).toBe('top');
  });

  it('smooths landmarks using Exponential Moving Average (EMA)', () => {
    const smoother = new LandmarkSmoother(0.4);
    const frame1 = makeBlankLandmarks();
    frame1[POSE_IDX.LEFT_SHOULDER].x = 0.4;
    const s1 = smoother.smooth(frame1)!;
    expect(s1[POSE_IDX.LEFT_SHOULDER].x).toBeCloseTo(0.4, 5);

    const frame2 = makeBlankLandmarks();
    frame2[POSE_IDX.LEFT_SHOULDER].x = 0.6;
    const s2 = smoother.smooth(frame2)!;
    // 0.4 * 0.6 + 0.6 * 0.4 = 0.24 + 0.24 = 0.48
    expect(s2[POSE_IDX.LEFT_SHOULDER].x).toBeCloseTo(0.48, 5);

    smoother.reset();
    const s3 = smoother.smooth(frame2)!;
    expect(s3[POSE_IDX.LEFT_SHOULDER].x).toBeCloseTo(0.6, 5);
  });

  it('computes upright angle (0 rad) and proportional dimensions for both mirrored and non-mirrored frames', () => {
    const lms = makeBlankLandmarks();
    lms[POSE_IDX.LEFT_SHOULDER] = { x: 0.6, y: 0.3, z: 0, visibility: 0.95 };
    lms[POSE_IDX.RIGHT_SHOULDER] = { x: 0.4, y: 0.3, z: 0, visibility: 0.95 };
    lms[POSE_IDX.LEFT_HIP] = { x: 0.58, y: 0.6, z: 0, visibility: 0.95 };
    lms[POSE_IDX.RIGHT_HIP] = { x: 0.42, y: 0.6, z: 0, visibility: 0.95 };

    const cfg = getProductARConfig({ id: 'p1', title: 'Minimalist Tee', slug: 'tee', base_price: 2000 });
    const adj = { scale: 1, yOffset: 0, opacity: 1 };

    const mirroredTransform = computeGarmentTransform(lms, 1000, 1000, true, cfg, adj, 1);
    const unmirroredTransform = computeGarmentTransform(lms, 1000, 1000, false, cfg, adj, 1);

    expect(mirroredTransform).not.toBeNull();
    expect(unmirroredTransform).not.toBeNull();
    expect(Math.abs(mirroredTransform!.rotationRad)).toBeLessThan(0.001);
    expect(Math.abs(unmirroredTransform!.rotationRad)).toBeLessThan(0.001);
    // Shoulder span = 200px * widthScale(1.68) = 336px
    expect(mirroredTransform!.width).toBeCloseTo(336, 1);
    // Collar top anchors above shoulderMidY (300)
    const shirtTopY = mirroredTransform!.centerY - mirroredTransform!.height / 2;
    expect(shirtTopY).toBeLessThan(300);
    expect(shirtTopY).toBeGreaterThan(180);
  });

  it('tilts rotationRad dynamically when shoulders tilt', () => {
    const lms = makeBlankLandmarks();
    lms[POSE_IDX.LEFT_SHOULDER] = { x: 0.6, y: 0.4, z: 0, visibility: 0.95 };
    lms[POSE_IDX.RIGHT_SHOULDER] = { x: 0.4, y: 0.3, z: 0, visibility: 0.95 };
    lms[POSE_IDX.LEFT_HIP] = { x: 0.58, y: 0.65, z: 0, visibility: 0.95 };
    lms[POSE_IDX.RIGHT_HIP] = { x: 0.42, y: 0.6, z: 0, visibility: 0.95 };

    const cfg = getProductARConfig({ id: 'p1', title: 'Hoodie', slug: 'hoodie', base_price: 4000 });
    const transform = computeGarmentTransform(lms, 1000, 1000, true, cfg, { scale: 1, yOffset: 0, opacity: 1 }, 1);
    expect(transform).not.toBeNull();
    expect(Math.abs(transform!.rotationRad)).toBeGreaterThan(0.2);
  });
});

describe('ARTryOnModal resource cleanup', () => {
  beforeEach(() => {
    mockTrackStop.mockClear();
    mockLandmarkerClose.mockClear();

    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
      configurable: true,
      value: vi.fn(),
    });

    Object.defineProperty(globalThis.navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: mockTrackStop }],
        }),
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('stops MediaStream tracks and closes PoseLandmarker on unmount', async () => {
    const sampleProducts = [
      {
        id: '1',
        title: 'LUXEL Heavyweight Hoodie',
        slug: 'luxel-heavyweight-hoodie',
        base_price: 4999,
        primary_image: null,
      },
    ];

    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        React.createElement(ARTryOnModal, {
          show: true,
          onHide: vi.fn(),
          initialProduct: sampleProducts[0],
          products: sampleProducts,
        })
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    view.unmount();

    expect(mockTrackStop).toHaveBeenCalled();
    expect(mockLandmarkerClose).toHaveBeenCalled();
  });
});
