import { DetectedFaceMetrics } from '../types/photo';

/**
 * Identity-Safe Natural Studio Face Retouching (100% Browser Canvas):
 * - Preserves 100% of facial structure, eyes, eyebrows, nostrils, lips, hairline, and expression.
 * - Uses Frequency Separation + YCbCr skin gating to gently remove temporary blemishes
 *   and soften uneven shadows while preserving natural skin pores and texture.
 * - Never reshapes features or applies plastic/beauty-filter distortion.
 */
export function applyIdentitySafeFaceRetouch(
  sourceCanvas: HTMLCanvasElement,
  metrics: DetectedFaceMetrics
): void {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx || w < 40 || h < 40) return;

  const origData = ctx.getImageData(0, 0, w, h);
  const src = origData.data;

  // Build low-frequency skin-tone smooth reference via offscreen blur
  const blurCanvas = document.createElement('canvas');
  blurCanvas.width = w;
  blurCanvas.height = h;
  const bCtx = blurCanvas.getContext('2d');
  if (!bCtx) return;

  const faceWidthPx = Math.max(40, (metrics.faceRightX - metrics.faceLeftX) * w);
  const blurRadius = Math.max(2, Math.min(7, Math.round(faceWidthPx * 0.022)));
  bCtx.filter = `blur(${blurRadius}px)`;
  bCtx.drawImage(sourceCanvas, 0, 0, w, h);
  bCtx.filter = 'none';
  const lowData = bCtx.getImageData(0, 0, w, h).data;

  // Facial geometry for strict exclusion of eyes, eyebrows, nose tip, lips, and hair
  const lx = metrics.leftEye.x * w;
  const ly = metrics.leftEye.y * h;
  const rx = metrics.rightEye.x * w;
  const ry = metrics.rightEye.y * h;
  const eyeDist = Math.max(18, Math.hypot(rx - lx, ry - ly));

  const faceCx = ((metrics.faceLeftX + metrics.faceRightX) / 2) * w;
  const faceCy = ((metrics.crown.y + metrics.chin.y) / 2) * h;
  const faceRx = faceWidthPx * 0.48;
  const faceRy = Math.max(30, (metrics.chin.y - metrics.crown.y) * h * 0.46);

  const mouthCx = metrics.noseTip.x * w;
  const mouthCy = (metrics.noseTip.y + (metrics.chin.y - metrics.noseTip.y) * 0.42) * h;

  // Compute average face skin luminance for gentle shadow balancing
  let lumSum = 0;
  let lumCount = 0;
  for (let y = Math.floor(ly); y < Math.min(h, Math.floor(metrics.chin.y * h)); y += 3) {
    for (
      let x = Math.max(0, Math.floor(metrics.faceLeftX * w));
      x < Math.min(w, Math.floor(metrics.faceRightX * w));
      x += 3
    ) {
      const idx = (y * w + x) * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (cb >= 75 && cb <= 130 && cr >= 132 && cr <= 178) {
        lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
        lumCount++;
      }
    }
  }
  const avgSkinLum = lumCount > 20 ? lumSum / lumCount : 148;
  // Subtle exposure lift only if photo is slightly underexposed
  const exposureLift = avgSkinLum < 138 ? Math.min(1.07, 142 / Math.max(85, avgSkinLum)) : 1.01;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Only operate inside face & neck skin bounds
      const fdx = (x - faceCx) / faceRx;
      const fdy = (y - faceCy) / faceRy;
      if (fdx * fdx + fdy * fdy > 1.25) continue;

      // Strict exclusion: Left & Right Eye + Eyebrow ellipses
      const leDx = (x - lx) / (eyeDist * 0.36);
      const leDy = (y - (ly - eyeDist * 0.06)) / (eyeDist * 0.28);
      if (leDx * leDx + leDy * leDy < 1) continue;

      const reDx = (x - rx) / (eyeDist * 0.36);
      const reDy = (y - (ry - eyeDist * 0.06)) / (eyeDist * 0.28);
      if (reDx * reDx + reDy * reDy < 1) continue;

      // Strict exclusion: Lips / Mouth region
      const mDx = (x - mouthCx) / (eyeDist * 0.44);
      const mDy = (y - mouthCy) / (eyeDist * 0.24);
      if (mDx * mDx + mDy * mDy < 1) continue;

      // Strict exclusion: Nostrils
      const nDx = (x - metrics.noseTip.x * w) / (eyeDist * 0.24);
      const nDy = (y - metrics.noseTip.y * h) / (eyeDist * 0.16);
      if (nDx * nDx + nDy * nDy < 1) continue;

      const idx = (y * w + x) * 4;
      const r = src[idx];
      const g = src[idx + 1];
      const b = src[idx + 2];

      // Gate strictly on skin chrominance so facial hair / eyebrows / glasses / clothes stay crisp
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (cb < 76 || cb > 129 || cr < 132 || cr > 177) continue;

      const lr = lowData[idx];
      const lg = lowData[idx + 1];
      const lb = lowData[idx + 2];

      const origLum = 0.299 * r + 0.587 * g + 0.114 * b;
      const lowLum = 0.299 * lr + 0.587 * lg + 0.114 * lb;
      const lumDiff = origLum - lowLum;
      const rednessSpike = (r - g) - (lr - lg);

      // Blemish / pimple suppression: dark or red spot spike relative to local skin average
      let smoothMix = 0.24; // Preserve 76% of natural skin pores by default
      if (lumDiff < -8 || rednessSpike > 7) {
        smoothMix = 0.68; // Gently attenuate temporary blemish while keeping natural micro-texture
      }

      let outR = r * (1 - smoothMix) + lr * smoothMix;
      let outG = g * (1 - smoothMix) + lg * smoothMix;
      let outB = b * (1 - smoothMix) + lb * smoothMix;

      // Gentle shadow lift for harsh facial shadows without washing out skin tone
      if (origLum < avgSkinLum * 0.88) {
        const lift = 1 + (avgSkinLum * 0.88 - origLum) * 0.0014;
        outR *= lift;
        outG *= lift;
        outB *= lift;
      }

      src[idx] = Math.max(0, Math.min(255, Math.round(outR * exposureLift)));
      src[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * exposureLift)));
      src[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * exposureLift)));
    }
  }

  ctx.putImageData(origData, 0, 0);
}

/**
 * Decontaminates semi-transparent hair and shoulder boundary pixels so no colored wall halo
 * appears when placed onto a pure white (#FFFFFF) or uniform official background.
 */
export function refineAlphaBoundaryAndRemoveHalo(
  subjectCanvas: HTMLCanvasElement
): void {
  const w = subjectCanvas.width;
  const h = subjectCanvas.height;
  const ctx = subjectCanvas.getContext('2d');
  if (!ctx) return;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a > 12 && a < 215) {
      // Slightly tighten fringe alpha and darken warm wall fringes on dark hair strands
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum > 140 && a < 140) {
        d[i + 3] = Math.max(0, Math.round(a * 0.72));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}
