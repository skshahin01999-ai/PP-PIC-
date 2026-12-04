import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import { DetectedFaceMetrics } from '../types/photo';

const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const SELFIE_SEGMENTER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

let faceLandmarkerPromise: Promise<FaceLandmarker | null> | null = null;
let imageSegmenterPromise: Promise<ImageSegmenter | null> | null = null;
let stderrFilterInstalled = false;

/**
 * MediaPipe's C++ WASM runtime logs informational messages (like
 * "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.") to stderr/console.error.
 * Route only those benign TFLite/absl info lines to console.debug before WASM loads,
 * while preserving all real errors on console.error.
 */
function installMediaPipeStderrFilter(): void {
  if (stderrFilterInstalled || typeof window === 'undefined') return;
  stderrFilterInstalled = true;

  const originalError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const first = args[0];
    if (
      typeof first === 'string' &&
      (first.startsWith('INFO: Created TensorFlow Lite') ||
        first.startsWith('WARNING: All log messages before absl::InitializeLog') ||
        /^I\d{4}\s/.test(first) ||
        /^W\d{4}\s/.test(first))
    ) {
      console.debug(...args);
      return;
    }
    originalError(...args);
  };
}

installMediaPipeStderrFilter();

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Model initialization timed out'));
    }, ms);
    promise
      .then((res) => {
        window.clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

function getWasmBaseUrl(): string {
  if (typeof window === 'undefined') return './wasm';
  if (import.meta.env.DEV) {
    return new URL('/wasm', window.location.origin).href;
  }
  // In production build, bundled JS lives in dist/assets/index-*.js so ../wasm resolves cleanly
  // on both root domains and GitHub Pages subpaths (/repo-name/ or /repo-name).
  return new URL('../wasm', import.meta.url).href;
}

async function getFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = (async () => {
      try {
        const { FaceLandmarker: FL, FilesetResolver } = await import(
          '@mediapipe/tasks-vision'
        );
        const vision = await withTimeout(
          FilesetResolver.forVisionTasks(getWasmBaseUrl()),
          7000
        );
        return await withTimeout(
          FL.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: FACE_LANDMARKER_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'IMAGE',
            numFaces: 1,
            minFaceDetectionConfidence: 0.45,
            minFacePresenceConfidence: 0.45,
          }),
          9000
        );
      } catch {
        return null;
      }
    })();
  }
  return faceLandmarkerPromise;
}

async function getImageSegmenter(): Promise<ImageSegmenter | null> {
  if (!imageSegmenterPromise) {
    imageSegmenterPromise = (async () => {
      try {
        const { ImageSegmenter: IS, FilesetResolver } = await import(
          '@mediapipe/tasks-vision'
        );
        const vision = await withTimeout(
          FilesetResolver.forVisionTasks(getWasmBaseUrl()),
          7000
        );
        return await withTimeout(
          IS.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: SELFIE_SEGMENTER_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'IMAGE',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          }),
          9000
        );
      } catch {
        return null;
      }
    })();
  }
  return imageSegmenterPromise;
}

/**
 * Pure-browser deterministic foreground alpha mask fallback when WASM/model download
 * is unavailable or offline. Samples studio perimeter colors and preserves the centered portrait.
 */
function buildFallbackForegroundMask(
  canvas: HTMLCanvasElement
): Float32Array {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  const mask = new Float32Array(width * height);
  if (!ctx) {
    mask.fill(1);
    return mask;
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Sample perimeter border pixels (top-left, top-center, top-right, mid-left, mid-right)
  const sampleCoords: Array<[number, number]> = [];
  for (let x = 2; x < width - 2; x += Math.max(4, Math.floor(width / 20))) {
    sampleCoords.push([x, 3], [x, 8]);
  }
  for (let y = 4; y < Math.floor(height * 0.6); y += Math.max(4, Math.floor(height / 18))) {
    sampleCoords.push([3, y], [width - 4, y]);
  }

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * width + sx) * 4;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  const n = Math.max(1, sampleCoords.length);
  bgR /= n;
  bgG /= n;
  bgB /= n;

  // Measure border color variance to adapt threshold safely
  let varianceSum = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (sy * width + sx) * 4;
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    varianceSum += Math.sqrt(dr * dr + dg * dg + db * db);
  }
  const borderStd = varianceSum / n;
  const lowThresh = Math.max(18, borderStd * 1.45 + 14);
  const highThresh = lowThresh + 26;

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const dist = Math.sqrt(
        (r - bgR) * (r - bgR) + (g - bgG) * (g - bgG) + (b - bgB) * (b - bgB)
      );

      // Center portrait bias so skin/eyes inside the central face ellipse never drop out
      const dx = (nx - 0.5) / 0.24;
      const dy = (ny - 0.44) / 0.34;
      const centerDist = dx * dx + dy * dy;

      let alpha = 0;
      if (dist >= highThresh) {
        alpha = 1;
      } else if (dist > lowThresh) {
        alpha = (dist - lowThresh) / (highThresh - lowThresh);
      }

      if (centerDist < 0.72) {
        alpha = Math.max(alpha, 0.96);
      } else if (ny > 0.72 && Math.abs(nx - 0.5) < 0.32) {
        alpha = Math.max(alpha, 0.85);
      }

      mask[y * width + x] = Math.min(1, Math.max(0, alpha));
    }
  }

  return mask;
}

/**
 * Pure-browser skin-tone + luminance eye/head locator fallback when MediaPipe model is unreachable.
 */
function detectFaceFallback(canvas: HTMLCanvasElement): DetectedFaceMetrics {
  const { width, height } = canvas;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return getDefaultMetrics('canvas_fallback', false);
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  let skinCount = 0;
  let sumX = 0;

  // Scan central 70% horizontally and top 80% vertically for skin-tone cluster
  const xStart = Math.floor(width * 0.18);
  const xEnd = Math.floor(width * 0.82);
  const yStart = Math.floor(height * 0.08);
  const yEnd = Math.floor(height * 0.78);

  for (let y = yStart; y < yEnd; y += 2) {
    for (let x = xStart; x < xEnd; x += 2) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Standard YCbCr skin-tone heuristic supporting diverse South Asian & global skin tones
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const isSkin =
        r > 45 &&
        g > 30 &&
        b > 20 &&
        r > b &&
        cb >= 77 &&
        cb <= 128 &&
        cr >= 132 &&
        cr <= 176;

      if (isSkin) {
        skinCount++;
        sumX += x;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (skinCount < 60 || maxY <= minY || maxX <= minX) {
    return getDefaultMetrics('canvas_fallback', true);
  }

  const centerX = sumX / skinCount / width;
  const skinTopNorm = minY / height;
  const skinBottomNorm = Math.min(0.82, maxY / height);
  const faceW = (maxX - minX) / width;

  // Estimate chin and crown (hair adds ~18% of face height above forehead skin top)
  const faceSpan = Math.max(0.22, skinBottomNorm - skinTopNorm);
  const crownY = Math.max(0.03, skinTopNorm - faceSpan * 0.24);
  // Chin sits near bottom of facial skin cluster (excluding neck if neck got merged)
  const estimatedChinY = Math.min(0.85, crownY + Math.min(0.62, faceW * 1.48));
  const eyeY = crownY + (estimatedChinY - crownY) * 0.47;
  const halfEyeSpan = Math.max(0.055, faceW * 0.24);

  return {
    leftEye: { x: centerX - halfEyeSpan, y: eyeY },
    rightEye: { x: centerX + halfEyeSpan, y: eyeY },
    noseTip: { x: centerX, y: eyeY + (estimatedChinY - eyeY) * 0.38 },
    chin: { x: centerX, y: estimatedChinY },
    crown: { x: centerX, y: crownY },
    faceLeftX: Math.max(0.1, centerX - faceW * 0.52),
    faceRightX: Math.min(0.9, centerX + faceW * 0.52),
    rollAngleDeg: 0,
    engineUsed: 'canvas_fallback',
    confidence: 0.72,
    hasForegroundMask: true,
  };
}

function getDefaultMetrics(
  engineUsed: 'mediapipe' | 'canvas_fallback',
  hasForegroundMask: boolean
): DetectedFaceMetrics {
  return {
    leftEye: { x: 0.42, y: 0.41 },
    rightEye: { x: 0.58, y: 0.41 },
    noseTip: { x: 0.5, y: 0.5 },
    chin: { x: 0.5, y: 0.66 },
    crown: { x: 0.5, y: 0.14 },
    faceLeftX: 0.31,
    faceRightX: 0.69,
    rollAngleDeg: 0,
    engineUsed,
    confidence: 0.6,
    hasForegroundMask,
  };
}

export interface VisionAnalysisResult {
  metrics: DetectedFaceMetrics;
  alphaMask: Float32Array;
  maskWidth: number;
  maskHeight: number;
}

export async function analyzePortraitImage(
  image: HTMLImageElement
): Promise<VisionAnalysisResult> {
  // Process on a normalized analysis canvas (max 720px on longest side for fast browser inference)
  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(image.naturalWidth, image.naturalHeight));
  const w = Math.max(120, Math.round(image.naturalWidth * scale));
  const h = Math.max(120, Math.round(image.naturalHeight * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(image, 0, 0, w, h);
  }

  let metrics: DetectedFaceMetrics | null = null;
  let alphaMask: Float32Array | null = null;

  try {
    const [landmarker, segmenter] = await Promise.all([
      getFaceLandmarker(),
      getImageSegmenter(),
    ]);

    if (landmarker) {
      const faceRes = landmarker.detect(workCanvas);
      if (faceRes.faceLandmarks && faceRes.faceLandmarks.length > 0) {
        const lm = faceRes.faceLandmarks[0];
        // MediaPipe FaceLandmarker key indices:
        // Left eye inner/outer average: 33 & 133 (or iris 468), Right eye: 362 & 263 (or iris 473)
        // Forehead top: 10, Chin: 152, Nose tip: 1, Left cheek: 234, Right cheek: 454
        const leftEyeLm = lm[468] ?? {
          x: (lm[33].x + lm[133].x) / 2,
          y: (lm[33].y + lm[133].y) / 2,
        };
        const rightEyeLm = lm[473] ?? {
          x: (lm[362].x + lm[263].x) / 2,
          y: (lm[362].y + lm[263].y) / 2,
        };
        const foreheadLm = lm[10];
        const chinLm = lm[152];
        const noseLm = lm[1];
        const leftCheekLm = lm[234];
        const rightCheekLm = lm[454];

        const dx = (rightEyeLm.x - leftEyeLm.x) * w;
        const dy = (rightEyeLm.y - leftEyeLm.y) * h;
        const rollAngleDeg = Math.max(
          -15,
          Math.min(15, (Math.atan2(dy, dx) * 180) / Math.PI)
        );

        // Estimate hair crown above landmark 10 (top of forehead hairline)
        const foreheadToChin = Math.max(0.15, chinLm.y - foreheadLm.y);
        const estimatedCrownY = Math.max(0.015, foreheadLm.y - foreheadToChin * 0.25);

        metrics = {
          leftEye: { x: leftEyeLm.x, y: leftEyeLm.y },
          rightEye: { x: rightEyeLm.x, y: rightEyeLm.y },
          noseTip: { x: noseLm.x, y: noseLm.y },
          chin: { x: chinLm.x, y: chinLm.y },
          crown: { x: (foreheadLm.x + chinLm.x) / 2, y: estimatedCrownY },
          faceLeftX: leftCheekLm.x,
          faceRightX: rightCheekLm.x,
          rollAngleDeg,
          engineUsed: 'mediapipe',
          confidence: 0.96,
          hasForegroundMask: false,
        };
      }
    }

    if (segmenter) {
      const segRes = segmenter.segment(workCanvas);
      const confMask = segRes.confidenceMasks?.[0];
      if (confMask) {
        const rawFloat = confMask.getAsFloat32Array();
        const copied = new Float32Array(rawFloat.length);
        // Refine mask slightly so hair & shoulder edges stay crisp without halo
        for (let i = 0; i < rawFloat.length; i++) {
          const v = rawFloat[i];
          copied[i] = v < 0.22 ? 0 : v > 0.72 ? 1 : (v - 0.22) / 0.5;
        }
        alphaMask = copied;
        if (metrics) {
          metrics.hasForegroundMask = true;
        }
      }
      segRes.close();
    }
  } catch {
    // Graceful fallback handled below
  }

  if (!metrics) {
    metrics = detectFaceFallback(workCanvas);
  }
  if (!alphaMask) {
    alphaMask = buildFallbackForegroundMask(workCanvas);
    metrics.hasForegroundMask = true;
  }

  return {
    metrics,
    alphaMask,
    maskWidth: w,
    maskHeight: h,
  };
}
