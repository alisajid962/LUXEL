import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import {
  ARProduct,
  LandmarkSmoother,
  UserAdjustments,
  classifyGarmentSlot,
  computeGarmentTransform,
  createPoseLandmarker,
  drawGarmentOnCanvas,
  drawPoseDebugOverlay,
  getProductARConfig,
} from '../utils/arPose';
import { getTransparentGarmentCutout } from '../utils/bgRemoval';

export type ARTryOnMode = 'camera' | 'upload';

interface ARTryOnModalProps {
  show?: boolean;
  onHide?: () => void;
  initialProduct?: ARProduct | null;
  products: ARProduct[];
  embedded?: boolean;
}

const DEFAULT_ADJUSTMENTS: UserAdjustments = {
  scale: 1.0,
  yOffset: 0,
  opacity: 1.0,
};

function getCameraErrorMessage(err: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    const host = window.location.hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') {
      return 'Live camera requires HTTPS on mobile or remote devices. Open this site over HTTPS or switch to "Upload Photo" mode below.';
    }
  }
  const e = err as { name?: string; message?: string };
  switch (e?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission was denied. Please allow camera access in your browser address bar, or switch to "Upload Photo" mode.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No webcam or camera device was detected on this device. You can still use "Upload Photo" mode.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera is currently busy in another application. Close the other app and retry, or use "Upload Photo" mode.';
    case 'OverconstrainedError':
      return 'Camera resolution constraints could not be met on this device. Try retrying or using "Upload Photo" mode.';
    default:
      return e?.message || 'Unable to start camera stream. Switch to "Upload Photo" mode to try on garments.';
  }
}

function toSafeStudioThumbUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) return url;
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname.includes('unsplash.com') ||
      parsed.hostname.includes('cloudinary.com') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return url;
    }
    return `/api/products/image-proxy?url=${encodeURIComponent(url)}`;
  } catch {
    return url;
  }
}

export const ARTryOnModal: React.FC<ARTryOnModalProps> = ({
  show = true,
  onHide,
  initialProduct = null,
  products,
  embedded = false,
}) => {
  const isOpen = embedded ? true : show;

  const [mode, setMode] = useState<ARTryOnMode>('camera');
  const [selectedProduct, setSelectedProduct] = useState<ARProduct | null>(
    () =>
      initialProduct ||
      products.find((p) => classifyGarmentSlot(p) === 'top') ||
      products[0] ||
      null
  );
  const [slotFilter, setSlotFilter] = useState<'all' | 'top' | 'bottom' | 'footwear'>('all');
  const [adjustments, setAdjustments] = useState<UserAdjustments>(DEFAULT_ADJUSTMENTS);
  const [showSkeleton, setShowSkeleton] = useState(false);

  // Model & camera status
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [poseDetected, setPoseDetected] = useState(false);
  const [confidencePct, setConfidencePct] = useState<number>(0);

  // Cutout pipeline status
  const [cutoutImg, setCutoutImg] = useState<HTMLImageElement | null>(null);
  const [cutoutLoading, setCutoutLoading] = useState(false);
  const [cutoutError, setCutoutError] = useState<string | null>(null);

  // Upload photo state
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);
  const [uploadedLandmarks, setUploadedLandmarks] = useState<NormalizedLandmark[] | null>(null);
  const [uploadAnalyzing, setUploadAnalyzing] = useState(false);
  const [uploadPoseWarning, setUploadPoseWarning] = useState<string | null>(null);

  // Snapshot toast
  const [snapshotSaved, setSnapshotSaved] = useState(false);

  // Refs for cleanup without stale closures
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const landmarkerModeRef = useRef<'VIDEO' | 'IMAGE' | null>(null);
  const smootherRef = useRef<LandmarkSmoother>(new LandmarkSmoother(0.4));
  const lastDetectTsRef = useRef<number>(0);
  const gpuFallbackDoneRef = useRef<boolean>(false);
  const detectFailCountRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const sessionSeqRef = useRef(0);
  const cutoutSeqRef = useRef(0);

  // Mutable live-loop refs so switching garments/sliders NEVER restarts the camera
  const cutoutImgRef = useRef<HTMLImageElement | null>(null);
  const selectedProductRef = useRef<ARProduct | null>(selectedProduct);
  const adjustmentsRef = useRef<UserAdjustments>(adjustments);
  const showSkeletonRef = useRef<boolean>(showSkeleton);
  const lastUiPoseRef = useRef<{ detected: boolean; conf: number }>({ detected: false, conf: 0 });

  useEffect(() => {
    cutoutImgRef.current = cutoutImg;
  }, [cutoutImg]);

  useEffect(() => {
    selectedProductRef.current = selectedProduct;
  }, [selectedProduct]);

  useEffect(() => {
    adjustmentsRef.current = adjustments;
  }, [adjustments]);

  useEffect(() => {
    showSkeletonRef.current = showSkeleton;
  }, [showSkeleton]);

  // Sync ONLY when initialProduct prop explicitly changes to a new product (never override user clicks!)
  const lastInitialIdRef = useRef<string | null>(initialProduct?.id ?? null);
  useEffect(() => {
    if (initialProduct && initialProduct.id !== lastInitialIdRef.current) {
      lastInitialIdRef.current = initialProduct.id;
      setSelectedProduct(initialProduct);
    } else if (!selectedProduct && products.length > 0) {
      const firstTop = products.find((p) => classifyGarmentSlot(p) === 'top');
      setSelectedProduct(initialProduct || firstTop || products[0]);
    }
  }, [initialProduct, products, selectedProduct]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Filtered product carousel list
  const carouselProducts = useMemo(() => {
    const base = products.length > 0 ? products : selectedProduct ? [selectedProduct] : [];
    if (slotFilter === 'all') return base;
    return base.filter((p) => classifyGarmentSlot(p) === slotFilter);
  }, [products, selectedProduct, slotFilter]);

  // Cleanup camera stream + RAF loop
  const stopCameraResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    smootherRef.current.reset();
    lastDetectTsRef.current = 0;
    detectFailCountRef.current = 0;
    setCameraReady(false);
    setPoseDetected(false);
    setConfidencePct(0);
  }, []);

  // Close PoseLandmarker instance cleanly
  const closeLandmarker = useCallback(() => {
    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {
        // ignore double-close
      }
      landmarkerRef.current = null;
      landmarkerModeRef.current = null;
    }
  }, []);

  // Full cleanup when modal closes or component unmounts
  useEffect(() => {
    if (!isOpen) {
      sessionSeqRef.current += 1;
      stopCameraResources();
      closeLandmarker();
    }
    return () => {
      sessionSeqRef.current += 1;
      stopCameraResources();
      closeLandmarker();
    };
  }, [isOpen, stopCameraResources, closeLandmarker]);

  // Revoke object URLs created for uploaded photos
  useEffect(() => {
    return () => {
      if (uploadedPhotoUrl) {
        URL.revokeObjectURL(uploadedPhotoUrl);
      }
    };
  }, [uploadedPhotoUrl]);

  // Load transparent cutout whenever selectedProduct changes (without restarting camera!)
  useEffect(() => {
    if (!isOpen || !selectedProduct) return;

    const imageUrl = selectedProduct.primary_image;
    const cutoutUrl =
      selectedProduct.arConfig?.cutoutUrl ||
      (selectedProduct.slug ? `/ar-assets/${selectedProduct.slug}_cutout.png` : undefined);

    if (!imageUrl && !cutoutUrl) {
      setCutoutImg(null);
      setCutoutError('No product image available for AR try-on.');
      return;
    }

    const seq = ++cutoutSeqRef.current;
    setCutoutLoading(true);
    setCutoutError(null);

    getTransparentGarmentCutout(imageUrl || cutoutUrl!, cutoutUrl)
      .then((img) => {
        if (!mountedRef.current || seq !== cutoutSeqRef.current) return;
        setCutoutImg(img);
        setCutoutLoading(false);
      })
      .catch((err) => {
        if (!mountedRef.current || seq !== cutoutSeqRef.current) return;
        setCutoutImg(null);
        setCutoutError(err?.message || 'Failed to prepare transparent garment cutout.');
        setCutoutLoading(false);
      });
  }, [isOpen, selectedProduct]);

  // Ensure MediaPipe PoseLandmarker is loaded for requested mode ('VIDEO' or 'IMAGE')
  const ensureLandmarker = useCallback(
    async (targetMode: 'VIDEO' | 'IMAGE', seq: number, forceCpu = false): Promise<PoseLandmarker | null> => {
      if (!forceCpu && landmarkerRef.current && landmarkerModeRef.current === targetMode) {
        return landmarkerRef.current;
      }

      closeLandmarker();
      setModelLoading(true);
      setModelError(null);

      try {
        const instance = await createPoseLandmarker(targetMode, forceCpu);
        if (!mountedRef.current || seq !== sessionSeqRef.current) {
          instance.close();
          return null;
        }
        landmarkerRef.current = instance;
        landmarkerModeRef.current = targetMode;
        lastDetectTsRef.current = 0;
        detectFailCountRef.current = 0;
        setModelLoading(false);
        return instance;
      } catch (err) {
        if (mountedRef.current && seq === sessionSeqRef.current) {
          setModelLoading(false);
          setModelError(
            (err as Error)?.message ||
              'Failed to initialize MediaPipe Pose AI model. Check network or browser WebGL/WASM support.'
          );
        }
        return null;
      }
    },
    [closeLandmarker]
  );

  // Start Live Camera + MediaPipe VIDEO loop
  const startLiveCamera = useCallback(async () => {
    const seq = ++sessionSeqRef.current;
    stopCameraResources();
    setCameraError(null);

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      const host = window.location.hostname;
      if (host !== 'localhost' && host !== '127.0.0.1') {
        setCameraError(getCameraErrorMessage(null));
        return;
      }
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Browser does not support live webcam access (getUserMedia). Please switch to Upload Photo mode.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (err) {
      if (mountedRef.current && seq === sessionSeqRef.current) {
        setCameraError(getCameraErrorMessage(err));
      }
      return;
    }

    if (!mountedRef.current || seq !== sessionSeqRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) {
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      return;
    }

    video.srcObject = stream;
    try {
      await video.play();
    } catch {
      // autoplay might still settle on loadedmetadata
    }

    const landmarker = await ensureLandmarker('VIDEO', seq);
    if (!landmarker || !mountedRef.current || seq !== sessionSeqRef.current) {
      return;
    }

    setCameraReady(true);

    const renderFrame = () => {
      if (!mountedRef.current || seq !== sessionSeqRef.current) return;
      const vid = videoRef.current;
      const canvas = canvasRef.current;
      const lm = landmarkerRef.current;

      if (!vid || !canvas || !lm) {
        rafRef.current = requestAnimationFrame(renderFrame);
        return;
      }

      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;

          // 1. Draw horizontally mirrored webcam feed so it behaves like a real mirror
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(vid, 0, 0, w, h);
          ctx.restore();

          // 2. Run MediaPipe PoseLandmarker with guaranteed strictly-increasing integer timestamp (~30fps)
          const rawNow = Math.floor(performance.now());
          if (rawNow - lastDetectTsRef.current >= 28) {
            const monotonicTs = Math.max(lastDetectTsRef.current + 1, rawNow);
            lastDetectTsRef.current = monotonicTs;
            try {
              const result = lm.detectForVideo(vid, monotonicTs);
              detectFailCountRef.current = 0;
              const rawPose = result.landmarks?.[0];
              if (rawPose && rawPose.length > 0) {
                smootherRef.current.smooth(rawPose);
              }
            } catch {
              detectFailCountRef.current += 1;
              if (detectFailCountRef.current >= 6 && !gpuFallbackDoneRef.current) {
                gpuFallbackDoneRef.current = true;
                ensureLandmarker('VIDEO', seq, true).catch(() => {});
              }
            }
          }

          const smoothed = smootherRef.current.smooth(undefined);

          const updatePoseUi = (detected: boolean, conf: number) => {
            const rounded = Math.round(conf * 100);
            if (
              lastUiPoseRef.current.detected !== detected ||
              Math.abs(lastUiPoseRef.current.conf - rounded) >= 4
            ) {
              lastUiPoseRef.current = { detected, conf: rounded };
              setPoseDetected(detected);
              setConfidencePct(rounded);
            }
          };

          if (smoothed && smoothed.length >= 25) {
            if (showSkeletonRef.current) {
              drawPoseDebugOverlay(ctx, smoothed, w, h, true);
            }

            const prod = selectedProductRef.current;
            const garment = cutoutImgRef.current;
            if (prod) {
              const arCfg = getProductARConfig(prod);
              const aspect =
                garment && garment.naturalHeight > 0
                  ? garment.naturalWidth / garment.naturalHeight
                  : 1;
              const transform = computeGarmentTransform(
                smoothed,
                w,
                h,
                true,
                arCfg,
                adjustmentsRef.current,
                aspect
              );

              if (transform) {
                updatePoseUi(true, transform.confidence);
                if (garment) {
                  // Drawn after ctx.restore() so garment logos/text are NOT mirrored
                  drawGarmentOnCanvas(ctx, garment, transform);
                }
              } else {
                updatePoseUi(false, 0);
              }
            }
          } else {
            updatePoseUi(false, 0);
          }
        }
      }

      rafRef.current = requestAnimationFrame(renderFrame);
    };

    rafRef.current = requestAnimationFrame(renderFrame);
  }, [ensureLandmarker, stopCameraResources]);

  // Switch between Camera and Upload modes cleanly
  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'camera') {
      startLiveCamera();
    } else {
      sessionSeqRef.current += 1;
      stopCameraResources();
    }
  }, [isOpen, mode, startLiveCamera, stopCameraResources]);

  // Process uploaded user photo through MediaPipe IMAGE PoseLandmarker
  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const seq = ++sessionSeqRef.current;
    setUploadAnalyzing(true);
    setUploadPoseWarning(null);
    setUploadedLandmarks(null);

    if (uploadedPhotoUrl) {
      URL.revokeObjectURL(uploadedPhotoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setUploadedPhotoUrl(nextUrl);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Could not decode the uploaded image file.'));
        image.src = nextUrl;
      });

      if (!mountedRef.current || seq !== sessionSeqRef.current) return;
      setUploadedImg(img);

      const landmarker = await ensureLandmarker('IMAGE', seq);
      if (!landmarker || !mountedRef.current || seq !== sessionSeqRef.current) {
        setUploadAnalyzing(false);
        return;
      }

      const result = landmarker.detect(img);
      const pose = result.landmarks?.[0] || null;
      setUploadedLandmarks(pose);
      if (!pose) {
        setUploadPoseWarning(
          'No clear body pose detected in this photo. Upload a front-facing upper-body or full-body photo for accurate AR auto-fit.'
        );
      }
    } catch (err) {
      if (mountedRef.current && seq === sessionSeqRef.current) {
        setUploadPoseWarning((err as Error)?.message || 'Failed to analyze uploaded photo.');
      }
    } finally {
      if (mountedRef.current && seq === sessionSeqRef.current) {
        setUploadAnalyzing(false);
      }
    }
  };

  // Render Photo Upload Canvas whenever uploaded photo, landmarks, cutout, or sliders change
  useEffect(() => {
    if (!isOpen || mode !== 'upload' || !uploadedImg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const w = uploadedImg.naturalWidth || uploadedImg.width;
    const h = uploadedImg.naturalHeight || uploadedImg.height;
    if (!w || !h) return;

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(uploadedImg, 0, 0, w, h);

    if (uploadedLandmarks && uploadedLandmarks.length >= 25) {
      if (showSkeleton) {
        drawPoseDebugOverlay(ctx, uploadedLandmarks, w, h, false);
      }
      if (selectedProduct && cutoutImg) {
        const arCfg = getProductARConfig(selectedProduct);
        const aspect = cutoutImg.naturalHeight > 0 ? cutoutImg.naturalWidth / cutoutImg.naturalHeight : 1;
        const transform = computeGarmentTransform(
          uploadedLandmarks,
          w,
          h,
          false,
          arCfg,
          adjustments,
          aspect
        );
        if (transform) {
          setPoseDetected(true);
          setConfidencePct(Math.round(transform.confidence * 100));
          drawGarmentOnCanvas(ctx, cutoutImg, transform);
          return;
        }
      }
    }

    setPoseDetected(false);
    setConfidencePct(0);
  }, [isOpen, mode, uploadedImg, uploadedLandmarks, selectedProduct, cutoutImg, adjustments, showSkeleton]);

  // Capture combined canvas snapshot as transparent-composite PNG download
  const handleCaptureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return;

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const slug = selectedProduct?.slug || 'outfit';
      link.download = `luxel-ar-${slug}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      setSnapshotSaved(true);
      setTimeout(() => {
        if (mountedRef.current) setSnapshotSaved(false);
      }, 2400);
    } catch {
      setCutoutError('Unable to export canvas snapshot due to image CORS restrictions.');
    }
  };

  if (!isOpen) return null;

  const studioContent = (
    <div
      className="luxel-ar-studio"
      style={{
        backgroundColor: '#ffffff',
        color: '#111827',
        borderRadius: embedded ? 16 : 18,
        border: '1px solid #e5e7eb',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        maxHeight: embedded ? 'none' : '92vh',
      }}
    >
      {/* Top Studio Header Bar (#1cc3e3 brand bar + white text) */}
      <div
        style={{
          backgroundColor: '#1cc3e3',
          color: '#ffffff',
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div className="d-flex align-items-center gap-2">
          <i className="bi bi-camera-video-fill" style={{ fontSize: '1.15rem' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', lineHeight: 1.2 }}>
              LUXEL Real-Time AR Fitting Studio
            </div>
            <div style={{ fontSize: '0.75rem', opacity: 0.92 }}>
              MediaPipe Pose Tracking + Transparent AI Cutouts
            </div>
          </div>
        </div>

        {/* Mode Toggle: Live Camera vs Upload Photo */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Try-on mode toggle"
            style={{
              display: 'inline-flex',
              backgroundColor: 'rgba(255,255,255,0.2)',
              borderRadius: 999,
              padding: 3,
            }}
          >
            <button
              type="button"
              id="ar-mode-camera-btn"
              onClick={() => setMode('camera')}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '6px 14px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: mode === 'camera' ? '#ffffff' : 'transparent',
                color: mode === 'camera' ? '#0891b2' : '#ffffff',
              }}
            >
              <i className="bi bi-webcam me-1" />Live Camera
            </button>
            <button
              type="button"
              id="ar-mode-upload-btn"
              onClick={() => setMode('upload')}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '6px 14px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: mode === 'upload' ? '#ffffff' : 'transparent',
                color: mode === 'upload' ? '#0891b2' : '#ffffff',
              }}
            >
              <i className="bi bi-upload me-1" />Upload Photo
            </button>
          </div>

          {!embedded && onHide && (
            <button
              type="button"
              id="ar-close-modal-btn"
              aria-label="Close AR Studio"
              onClick={onHide}
              style={{
                border: '1px solid rgba(255,255,255,0.5)',
                backgroundColor: 'rgba(255,255,255,0.16)',
                color: '#ffffff',
                borderRadius: 999,
                width: 34,
                height: 34,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontWeight: 700,
              }}
            >
              <i className="bi bi-x-lg" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split Body: Canvas Viewport + Controls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 0,
          overflowY: embedded ? 'visible' : 'auto',
        }}
      >
        {/* Left/Center: Live Canvas Stage */}
        <div
          style={{
            backgroundColor: '#0f172a',
            position: 'relative',
            minHeight: 460,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          {/* Hidden video stream element fed into canvas & MediaPipe */}
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              opacity: 0,
              pointerEvents: 'none',
            }}
          />

          {/* Top Canvas Status Badges */}
          <div
            style={{
              position: 'absolute',
              top: 14,
              left: 14,
              right: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              zIndex: 4,
              pointerEvents: 'none',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                backgroundColor: poseDetected ? 'rgba(16, 185, 129, 0.9)' : 'rgba(15, 23, 42, 0.8)',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 999,
                padding: '4px 12px',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              {poseDetected
                ? `Pose Locked (${confidencePct}%)`
                : mode === 'camera'
                ? cameraReady
                  ? 'Step back slightly so shoulders & torso are visible'
                  : 'Waiting for camera...'
                : uploadedImg
                ? 'Photo Ready'
                : 'Upload a photo to detect body pose'}
            </span>

            {cutoutLoading && (
              <span
                style={{
                  backgroundColor: 'rgba(28, 195, 227, 0.95)',
                  color: '#ffffff',
                  borderRadius: 999,
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}
              >
                Extracting transparent garment cutout...
              </span>
            )}
          </div>

          {/* Interactive HTML5 AR Canvas */}
          {(mode === 'camera' && !cameraError) || (mode === 'upload' && uploadedImg) ? (
            <canvas
              ref={canvasRef}
              id="ar-tryon-canvas"
              style={{
                maxWidth: '100%',
                maxHeight: '62vh',
                width: 'auto',
                height: 'auto',
                borderRadius: 12,
                backgroundColor: '#020617',
                boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
              }}
            />
          ) : (
            <canvas
              ref={canvasRef}
              id="ar-tryon-canvas"
              style={{ display: 'none' }}
            />
          )}

          {/* MediaPipe WASM Initializing Overlay */}
          {(modelLoading || uploadAnalyzing) && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: 'rgba(15, 23, 42, 0.72)',
                color: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 5,
                gap: 10,
                textAlign: 'center',
                padding: 24,
              }}
            >
              <div className="spinner-border text-info" role="status" />
              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                {uploadAnalyzing
                  ? 'Detecting body pose landmarks in uploaded photo...'
                  : 'Initializing MediaPipe Pose Tracking (WASM)...'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                Runs locally in your browser — no video is uploaded to external servers.
              </div>
            </div>
          )}

          {/* Camera Error / Denied / Missing / Non-HTTPS State */}
          {mode === 'camera' && cameraError && (
            <div
              style={{
                backgroundColor: '#ffffff',
                color: '#111827',
                borderRadius: 14,
                padding: 24,
                maxWidth: 440,
                textAlign: 'center',
                zIndex: 6,
                boxShadow: '0 12px 28px rgba(0,0,0,0.35)',
              }}
            >
              <i
                className="bi bi-camera-video-off"
                style={{ fontSize: '2rem', color: '#dc2626', display: 'block', marginBottom: 8 }}
              />
              <h5 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 8 }}>
                Live Camera Unavailable
              </h5>
              <p style={{ fontSize: '0.86rem', color: '#4b5563', marginBottom: 16 }}>
                {cameraError}
              </p>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={startLiveCamera}
                  style={{
                    backgroundColor: '#1cc3e3',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '8px 14px',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  Retry Camera
                </button>
                <button
                  type="button"
                  onClick={() => setMode('upload')}
                  style={{
                    backgroundColor: '#111827',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 8,
                    padding: '8px 14px',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  Use Photo Upload Instead
                </button>
              </div>
            </div>
          )}

          {/* Photo Upload Dropzone when no photo uploaded yet */}
          {mode === 'upload' && !uploadedImg && (
            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: '2px dashed #1cc3e3',
                borderRadius: 16,
                padding: '38px 28px',
                textAlign: 'center',
                color: '#ffffff',
                backgroundColor: 'rgba(28, 195, 227, 0.08)',
                cursor: 'pointer',
                maxWidth: 420,
              }}
            >
              <i
                className="bi bi-person-bounding-box"
                style={{ fontSize: '2.4rem', color: '#1cc3e3', display: 'block', marginBottom: 10 }}
              />
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>
                Upload a Front-Facing Photo
              </div>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1', marginBottom: 14 }}>
                MediaPipe Pose AI detects your shoulders &amp; hips and fits transparent garment cutouts automatically.
              </div>
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: '#1cc3e3',
                  color: '#ffffff',
                  borderRadius: 999,
                  padding: '8px 18px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                Choose Photo
              </span>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            id="ar-photo-upload-input"
            type="file"
            accept="image/*"
            onChange={handlePhotoFileChange}
            style={{ display: 'none' }}
          />

          {/* Bottom Canvas Quick Action Bar */}
          <div
            style={{
              marginTop: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            {mode === 'upload' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid #334155',
                  borderRadius: 999,
                  padding: '7px 14px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <i className="bi bi-image me-1" />
                {uploadedImg ? 'Change Photo' : 'Select Photo'}
              </button>
            )}

            <button
              type="button"
              id="ar-toggle-skeleton-btn"
              onClick={() => setShowSkeleton((v) => !v)}
              style={{
                backgroundColor: showSkeleton ? '#1cc3e3' : '#1e293b',
                color: '#ffffff',
                border: '1px solid #334155',
                borderRadius: 999,
                padding: '7px 14px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <i className="bi bi-diagram-3 me-1" />
              {showSkeleton ? 'Hide Pose Landmarks' : 'Show Pose Landmarks'}
            </button>

            <button
              type="button"
              id="ar-capture-snapshot-btn"
              onClick={handleCaptureSnapshot}
              disabled={(mode === 'camera' && !cameraReady) || (mode === 'upload' && !uploadedImg)}
              style={{
                backgroundColor: '#1cc3e3',
                color: '#ffffff',
                border: 'none',
                borderRadius: 999,
                padding: '7px 18px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor:
                  (mode === 'camera' && !cameraReady) || (mode === 'upload' && !uploadedImg)
                    ? 'not-allowed'
                    : 'pointer',
                opacity:
                  (mode === 'camera' && !cameraReady) || (mode === 'upload' && !uploadedImg)
                    ? 0.55
                    : 1,
              }}
            >
              <i className="bi bi-camera me-1" />
              {snapshotSaved ? 'Saved PNG!' : 'Capture Snapshot'}
            </button>
          </div>
        </div>

        {/* Right Panel: Garment Carousel & Fit Sliders */}
        <div
          style={{
            backgroundColor: '#ffffff',
            color: '#111827',
            padding: 20,
            borderLeft: '1px solid #e5e7eb',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {/* Errors / Warnings */}
          {(modelError || cutoutError || uploadPoseWarning) && (
            <div
              style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                borderRadius: 10,
                padding: '10px 12px',
                fontSize: '0.8rem',
              }}
            >
              {modelError || cutoutError || uploadPoseWarning}
            </div>
          )}

          {/* Active Garment Card */}
          {selectedProduct && (
            <div
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: 12,
                padding: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                backgroundColor: '#f8fafc',
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 8,
                  backgroundColor: '#ffffff',
                  border: '1px solid #e5e7eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                  backgroundImage:
                    'linear-gradient(45deg, #f3f4f6 25%, transparent 25%), linear-gradient(-45deg, #f3f4f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f4f6 75%), linear-gradient(-45deg, transparent 75%, #f3f4f6 75%)',
                  backgroundSize: '12px 12px',
                  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                }}
              >
                {cutoutImg ? (
                  <img
                    src={cutoutImg.src}
                    alt={selectedProduct.title}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                ) : selectedProduct.primary_image ? (
                  <img
                    src={toSafeStudioThumbUrl(selectedProduct.primary_image)}
                    alt={selectedProduct.title}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                ) : null}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#0891b2',
                  }}
                >
                  Active {classifyGarmentSlot(selectedProduct)} • Transparent PNG
                </div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {selectedProduct.title}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#4b5563' }}>
                  PKR {Number(selectedProduct.base_price || 0).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Fine-Tune Adjustment Sliders */}
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 14 }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Fit Adjustments</span>
              <button
                type="button"
                onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#0891b2',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Reset Fit
              </button>
            </div>

            <div className="mb-2">
              <div className="d-flex justify-content-between" style={{ fontSize: '0.78rem' }}>
                <span>Size Scale</span>
                <strong>{Math.round(adjustments.scale * 100)}%</strong>
              </div>
              <input
                type="range"
                id="ar-scale-slider"
                className="form-range"
                min={0.6}
                max={1.6}
                step={0.02}
                value={adjustments.scale}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, scale: parseFloat(e.target.value) }))
                }
              />
            </div>

            <div className="mb-2">
              <div className="d-flex justify-content-between" style={{ fontSize: '0.78rem' }}>
                <span>Vertical Offset</span>
                <strong>{adjustments.yOffset >= 0 ? `+${adjustments.yOffset.toFixed(2)}` : adjustments.yOffset.toFixed(2)}</strong>
              </div>
              <input
                type="range"
                id="ar-offset-slider"
                className="form-range"
                min={-0.3}
                max={0.3}
                step={0.01}
                value={adjustments.yOffset}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, yOffset: parseFloat(e.target.value) }))
                }
              />
            </div>

            <div>
              <div className="d-flex justify-content-between" style={{ fontSize: '0.78rem' }}>
                <span>Opacity</span>
                <strong>{Math.round(adjustments.opacity * 100)}%</strong>
              </div>
              <input
                type="range"
                id="ar-opacity-slider"
                className="form-range"
                min={0.3}
                max={1}
                step={0.02}
                value={adjustments.opacity}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, opacity: parseFloat(e.target.value) }))
                }
              />
            </div>
          </div>

          {/* Real-Time Garment Switcher Carousel */}
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 14 }}>
            <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                Switch Outfit ({carouselProducts.length})
              </span>
              <div className="d-flex gap-1">
                {(['all', 'top', 'bottom', 'footwear'] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSlotFilter(slot)}
                    style={{
                      border: '1px solid #e5e7eb',
                      borderRadius: 999,
                      padding: '2px 9px',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      textTransform: 'capitalize',
                      cursor: 'pointer',
                      backgroundColor: slotFilter === slot ? '#1cc3e3' : '#ffffff',
                      color: slotFilter === slot ? '#ffffff' : '#374151',
                    }}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                gap: 10,
                overflowX: 'auto',
                paddingBottom: 6,
              }}
            >
              {carouselProducts.map((item) => {
                const active = selectedProduct?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProduct(item)}
                    style={{
                      minWidth: 112,
                      maxWidth: 112,
                      borderRadius: 10,
                      border: active ? '2px solid #1cc3e3' : '1px solid #e5e7eb',
                      backgroundColor: active ? '#ecfeff' : '#ffffff',
                      padding: 8,
                      textAlign: 'left',
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        height: 68,
                        borderRadius: 6,
                        backgroundColor: '#f8fafc',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        marginBottom: 6,
                      }}
                    >
                      {item.primary_image ? (
                        <img
                          src={toSafeStudioThumbUrl(item.primary_image)}
                          alt={item.title}
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (!target.dataset.fallback) {
                              target.dataset.fallback = '1';
                              target.style.display = 'none';
                            }
                          }}
                          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        />
                      ) : (
                        <i className="bi bi-bag" style={{ color: '#9ca3af' }} />
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        color: '#111827',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#6b7280', textTransform: 'uppercase' }}>
                      {classifyGarmentSlot(item)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return studioContent;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LUXEL AR Virtual Try-On Modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1060,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && onHide) onHide();
      }}
    >
      <div style={{ width: '100%', maxWidth: 1060 }}>{studioContent}</div>
    </div>
  );
};

export default ARTryOnModal;
