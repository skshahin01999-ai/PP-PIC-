import { CLOTHING_COLOR_OPTIONS } from '../data/clothingOptions';
import {
  AutoFramingOutput,
  ClothingConfig,
  ComplianceCheckItem,
  DetectedFaceMetrics,
  OfficialPhotoSpec,
  PortraitLightingProfile,
} from '../types/photo';
import {
  applyIdentitySafeFaceRetouch,
  refineAlphaBoundaryAndRemoveHalo,
} from './faceRetoucher';
import { renderCustomClothingLayer } from './garmentRenderer';
import { VisionAnalysisResult } from './visionEngine';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

/**
 * Samples lighting direction, warmth, exposure, and real shoulder silhouette ratio
 * directly from the uploaded photograph so clothing integration matches naturally.
 */
function samplePortraitLightingAndShoulders(
  sourceImage: HTMLImageElement,
  analysis: VisionAnalysisResult
): PortraitLightingProfile {
  const sw = sourceImage.naturalWidth;
  const sh = sourceImage.naturalHeight;
  const canvas = document.createElement('canvas');
  const w = 160;
  const h = Math.max(80, Math.round((sh / sw) * 160));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return {
      lightDirection: 0,
      warmthShift: 0,
      exposureFactor: 1,
      detectedShoulderRatio: 2.15,
    };
  }

  ctx.drawImage(sourceImage, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;

  const m = analysis.metrics;
  const leftCheekX = Math.round(Math.max(4, Math.min(w - 5, m.faceLeftX * w + w * 0.04)));
  const rightCheekX = Math.round(Math.max(4, Math.min(w - 5, m.faceRightX * w - w * 0.04)));
  const cheekY = Math.round(
    Math.max(4, Math.min(h - 5, ((m.leftEye.y + m.chin.y) / 2) * h))
  );

  const sampleRegion = (cx: number, cy: number) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const px = Math.max(0, Math.min(w - 1, cx + dx));
        const py = Math.max(0, Math.min(h - 1, cy + dy));
        const idx = (py * w + px) * 4;
        r += img[idx];
        g += img[idx + 1];
        b += img[idx + 2];
        count++;
      }
    }
    return { r: r / count, g: g / count, b: b / count };
  };

  const leftSample = sampleRegion(leftCheekX, cheekY);
  const rightSample = sampleRegion(rightCheekX, cheekY);

  const leftLum = 0.299 * leftSample.r + 0.587 * leftSample.g + 0.114 * leftSample.b;
  const rightLum = 0.299 * rightSample.r + 0.587 * rightSample.g + 0.114 * rightSample.b;
  const avgLum = (leftLum + rightLum) / 2;

  const lightDirection = Math.max(
    -1,
    Math.min(1, (rightLum - leftLum) / 36)
  );
  const avgR = (leftSample.r + rightSample.r) / 2;
  const avgB = (leftSample.b + rightSample.b) / 2;
  const warmthShift = Math.max(-1, Math.min(1, (avgR - avgB - 25) / 60));
  const exposureFactor = Math.max(0.86, Math.min(1.14, avgLum / 150));

  // Measure real shoulder span in foreground alphaMask below chin
  let shoulderRatio = 2.18;
  const mw = analysis.maskWidth;
  const mh = analysis.maskHeight;
  const shoulderRow = Math.min(
    mh - 2,
    Math.round((m.chin.y + (m.chin.y - m.crown.y) * 0.36) * mh)
  );
  if (shoulderRow > 0 && shoulderRow < mh) {
    let leftEdge = mw;
    let rightEdge = 0;
    for (let x = 0; x < mw; x++) {
      if (analysis.alphaMask[shoulderRow * mw + x] > 0.5) {
        if (x < leftEdge) leftEdge = x;
        if (x > rightEdge) rightEdge = x;
      }
    }
    const faceWidthNorm = Math.max(0.12, m.faceRightX - m.faceLeftX);
    if (rightEdge > leftEdge) {
      const measuredNorm = (rightEdge - leftEdge) / mw;
      shoulderRatio = Math.max(1.85, Math.min(2.65, measuredNorm / faceWidthNorm));
    }
  }

  return {
    lightDirection,
    warmthShift,
    exposureFactor,
    detectedShoulderRatio: shoulderRatio,
  };
}

export function computeAutoFraming(
  spec: OfficialPhotoSpec,
  metrics: DetectedFaceMetrics,
  clothing: ClothingConfig,
  shoulderRatio = 2.18
): AutoFramingOutput {
  const W = spec.outputWidthPx;
  const H = spec.outputHeightPx;

  const targetHeadRatio = Math.min(0.8, Math.max(0.42, spec.targetHeadHeightRatio));
  const headHeightPx = targetHeadRatio * H;

  const targetEyeFromTopRatio = 1 - spec.targetEyeFromBottomRatio;
  const eyeCanvasY = Math.max(
    H * 0.2,
    Math.min(H * 0.65, targetEyeFromTopRatio * H)
  );

  const srcEyeY = (metrics.leftEye.y + metrics.rightEye.y) / 2;
  const srcHeadSpan = Math.max(0.15, metrics.chin.y - metrics.crown.y);
  const srcCrownToEyeFraction = Math.max(
    0.32,
    Math.min(0.58, (srcEyeY - metrics.crown.y) / srcHeadSpan)
  );

  let crownCanvasY = eyeCanvasY - headHeightPx * srcCrownToEyeFraction;
  let chinCanvasY = crownCanvasY + headHeightPx;

  const minCrownY = spec.topClearanceMinRatio * H;
  if (crownCanvasY < minCrownY) {
    const delta = minCrownY - crownCanvasY;
    crownCanvasY += delta;
    chinCanvasY += delta;
  }

  const finalEyeCanvasY = crownCanvasY + headHeightPx * srcCrownToEyeFraction;
  const eyeFromBottomRatio = Math.max(0, Math.min(1, (H - finalEyeCanvasY) / H));
  const topClearanceRatio = Math.max(0, crownCanvasY / H);
  const visibleClothingAreaRatio = Math.max(0, (H - chinCanvasY) / H);

  const headHeightMm = targetHeadRatio * spec.heightMm;
  const eyeFromBottomMm = eyeFromBottomRatio * spec.heightMm;
  const topClearanceMm = topClearanceRatio * spec.heightMm;

  const faceCenterX = W * 0.5;

  const srcFaceRatio = Math.max(0.12, metrics.faceRightX - metrics.faceLeftX);
  const faceAspect = srcFaceRatio / srcHeadSpan;
  const faceWidthPx = Math.max(
    W * 0.24,
    Math.min(W * 0.62, headHeightPx * faceAspect)
  );
  const neckWidthPx = faceWidthPx * 0.55;
  const shoulderWidthPx = Math.max(W * 0.78, faceWidthPx * shoulderRatio);

  const headPass =
    headHeightMm >= spec.headHeightMinMm - 0.8 &&
    headHeightMm <= spec.headHeightMaxMm + 0.8;
  const eyePass =
    eyeFromBottomRatio >= spec.eyeFromBottomMinRatio - 0.02 &&
    eyeFromBottomRatio <= spec.eyeFromBottomMaxRatio + 0.02;
  const clearancePass = topClearanceRatio >= spec.topClearanceMinRatio - 0.01;

  const selectedColor = CLOTHING_COLOR_OPTIONS.find((c) => c.id === clothing.color);
  const customLower = clothing.customText.toLowerCase();
  const hasWhiteRisk =
    spec.avoidWhiteClothing &&
    clothing.type !== 'original' &&
    (clothing.color === 'white' ||
      clothing.color === 'cream' ||
      customLower.includes('সাদা') ||
      customLower.includes('white'));

  const checks: ComplianceCheckItem[] = [
    {
      id: 'dimensions',
      labelBn: 'সরকারি ছবির মাপ',
      valueBn: `${spec.widthMm} × ${spec.heightMm} মিমি (${W} × ${H} পিক্সেল)`,
      status: 'pass',
    },
    {
      id: 'head_size',
      labelBn: 'মাথার উচ্চতা (চিবুক–তালু)',
      valueBn: `${headHeightMm.toFixed(1)} মিমি (${Math.round(targetHeadRatio * 100)}%)`,
      status: headPass ? 'pass' : 'warning',
    },
    {
      id: 'eye_pos',
      labelBn: 'চোখের অবস্থান (নিচ থেকে)',
      valueBn: `${eyeFromBottomMm.toFixed(1)} মিমি (${Math.round(eyeFromBottomRatio * 100)}%)`,
      status: eyePass ? 'pass' : 'warning',
    },
    {
      id: 'top_clearance',
      labelBn: 'উপরের ফাঁকা জায়গা',
      valueBn: `${topClearanceMm.toFixed(1)} মিমি (${Math.round(topClearanceRatio * 100)}%)`,
      status: clearancePass ? 'pass' : 'warning',
    },
    {
      id: 'clothing_area',
      labelBn: 'স্বয়ংক্রিয় পোশাক ও কাঁধের অংশ',
      valueBn: `${Math.round(visibleClothingAreaRatio * 100)}% (দেশের মাপ অনুযায়ী নির্ধারিত)`,
      status: hasWhiteRisk ? 'warning' : 'pass',
    },
    {
      id: 'contrast',
      labelBn: 'পটভূমি ও কনট্রাস্ট',
      valueBn: hasWhiteRisk
        ? `${selectedColor?.labelBn ?? 'হালকা'} পোশাক সাদা পটভূমির সাথে মিশে যেতে পারে — গাঢ় রং বেছে নিন`
        : `${spec.backgroundNameBn} পটভূমি প্রস্তুত`,
      status: hasWhiteRisk ? 'warning' : 'pass',
    },
  ];

  return {
    outputWidthPx: W,
    outputHeightPx: H,
    headHeightRatio: targetHeadRatio,
    headHeightMm,
    eyeFromBottomRatio,
    eyeFromBottomMm,
    topClearanceRatio,
    topClearanceMm,
    visibleClothingAreaRatio,
    chinCanvasY,
    crownCanvasY,
    eyeCanvasY: finalEyeCanvasY,
    faceCenterX,
    shoulderWidthPx,
    neckWidthPx,
    appliedTiltCorrectionDeg: -metrics.rollAngleDeg,
    checks,
  };
}

function buildCutoutSubjectCanvas(
  sourceImage: HTMLImageElement,
  analysis: VisionAnalysisResult
): HTMLCanvasElement {
  const sw = sourceImage.naturalWidth;
  const sh = sourceImage.naturalHeight;

  const subjectCanvas = document.createElement('canvas');
  subjectCanvas.width = sw;
  subjectCanvas.height = sh;
  const sCtx = subjectCanvas.getContext('2d');
  if (!sCtx) return subjectCanvas;

  // Draw original photo and apply identity-safe studio skin cleaning (preserves eyes, nose, lips, pores & hair)
  sCtx.drawImage(sourceImage, 0, 0, sw, sh);
  applyIdentitySafeFaceRetouch(subjectCanvas, analysis.metrics);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = analysis.maskWidth;
  maskCanvas.height = analysis.maskHeight;
  const mCtx = maskCanvas.getContext('2d');
  if (mCtx) {
    const maskImg = mCtx.createImageData(analysis.maskWidth, analysis.maskHeight);
    for (let i = 0; i < analysis.alphaMask.length; i++) {
      const a = Math.round(analysis.alphaMask[i] * 255);
      maskImg.data[i * 4] = 255;
      maskImg.data[i * 4 + 1] = 255;
      maskImg.data[i * 4 + 2] = 255;
      maskImg.data[i * 4 + 3] = a;
    }
    mCtx.putImageData(maskImg, 0, 0);

    sCtx.save();
    sCtx.globalCompositeOperation = 'destination-in';
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(maskCanvas, 0, 0, sw, sh);
    sCtx.restore();

    refineAlphaBoundaryAndRemoveHalo(subjectCanvas);
  }

  return subjectCanvas;
}

export function composeOfficialPhoto(
  sourceImage: HTMLImageElement,
  analysis: VisionAnalysisResult,
  spec: OfficialPhotoSpec,
  clothing: ClothingConfig
): { canvas: HTMLCanvasElement; framing: AutoFramingOutput } {
  const lighting = samplePortraitLightingAndShoulders(sourceImage, analysis);
  const framing = computeAutoFraming(
    spec,
    analysis.metrics,
    clothing,
    lighting.detectedShoulderRatio
  );
  const W = framing.outputWidthPx;
  const H = framing.outputHeightPx;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return { canvas: outCanvas, framing };

  // 1. Official Background Color
  const [bgR, bgG, bgB] = hexToRgb(spec.backgroundHex);
  ctx.fillStyle = `rgb(${bgR}, ${bgG}, ${bgB})`;
  ctx.fillRect(0, 0, W, H);

  // 2. Align source face coordinates automatically to official country geometry
  const sw = sourceImage.naturalWidth;
  const sh = sourceImage.naturalHeight;
  const srcHeadPx = Math.max(40, (analysis.metrics.chin.y - analysis.metrics.crown.y) * sh);
  const targetHeadPx = framing.chinCanvasY - framing.crownCanvasY;
  const drawScale = targetHeadPx / srcHeadPx;

  const srcEyeCenterX =
    ((analysis.metrics.leftEye.x + analysis.metrics.rightEye.x) / 2) * sw;
  const srcEyeCenterY =
    ((analysis.metrics.leftEye.y + analysis.metrics.rightEye.y) / 2) * sh;

  const cutout = buildCutoutSubjectCanvas(sourceImage, analysis);
  const needsCustomClothing =
    clothing.type !== 'original' || clothing.customText.trim().length > 0;

  if (!needsCustomClothing) {
    ctx.save();
    ctx.translate(framing.faceCenterX, framing.eyeCanvasY);
    ctx.rotate((framing.appliedTiltCorrectionDeg * Math.PI) / 180);
    ctx.scale(drawScale, drawScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cutout, -srcEyeCenterX, -srcEyeCenterY);
    ctx.restore();
  } else {
    const headPlusNeckCanvas = document.createElement('canvas');
    headPlusNeckCanvas.width = W;
    headPlusNeckCanvas.height = H;
    const hCtx = headPlusNeckCanvas.getContext('2d');
    if (hCtx) {
      hCtx.save();
      hCtx.translate(framing.faceCenterX, framing.eyeCanvasY);
      hCtx.rotate((framing.appliedTiltCorrectionDeg * Math.PI) / 180);
      hCtx.scale(drawScale, drawScale);
      hCtx.imageSmoothingEnabled = true;
      hCtx.imageSmoothingQuality = 'high';
      hCtx.drawImage(cutout, -srcEyeCenterX, -srcEyeCenterY);
      hCtx.restore();

      const neckCutTop = framing.chinCanvasY + targetHeadPx * 0.14;
      const neckCutBottom = framing.chinCanvasY + targetHeadPx * 0.34;
      const eraseGrad = hCtx.createLinearGradient(0, neckCutTop, 0, neckCutBottom);
      eraseGrad.addColorStop(0, 'rgba(0,0,0,0)');
      eraseGrad.addColorStop(1, 'rgba(0,0,0,1)');

      hCtx.save();
      hCtx.globalCompositeOperation = 'destination-out';
      hCtx.fillStyle = eraseGrad;
      hCtx.fillRect(0, neckCutTop, W, neckCutBottom - neckCutTop);
      hCtx.fillStyle = 'rgba(0,0,0,1)';
      hCtx.fillRect(0, neckCutBottom, W, H - neckCutBottom);
      hCtx.restore();

      ctx.drawImage(headPlusNeckCanvas, 0, 0);
      renderCustomClothingLayer(ctx, clothing, framing, lighting);

      const chinOverlapCanvas = document.createElement('canvas');
      chinOverlapCanvas.width = W;
      chinOverlapCanvas.height = H;
      const cCtx = chinOverlapCanvas.getContext('2d');
      if (cCtx) {
        cCtx.drawImage(headPlusNeckCanvas, 0, 0);
        const chinFadeStart = framing.chinCanvasY - targetHeadPx * 0.02;
        const chinFadeEnd = framing.chinCanvasY + targetHeadPx * 0.17;
        const chinMaskGrad = cCtx.createLinearGradient(0, chinFadeStart, 0, chinFadeEnd);
        chinMaskGrad.addColorStop(0, 'rgba(0,0,0,0)');
        chinMaskGrad.addColorStop(1, 'rgba(0,0,0,1)');
        cCtx.save();
        cCtx.globalCompositeOperation = 'destination-out';
        cCtx.fillStyle = chinMaskGrad;
        cCtx.fillRect(0, chinFadeStart, W, chinFadeEnd - chinFadeStart);
        cCtx.fillStyle = 'rgba(0,0,0,1)';
        cCtx.fillRect(0, chinFadeEnd, W, H - chinFadeEnd);
        cCtx.restore();
        ctx.drawImage(chinOverlapCanvas, 0, 0);
      }
    }
  }

  return { canvas: outCanvas, framing };
}

export function composePrintSheet(
  photoCanvas: HTMLCanvasElement,
  spec: OfficialPhotoSpec,
  sheetType: '4r' | 'a4'
): { canvas: HTMLCanvasElement; copiesCount: number } {
  const DPI = 300;
  const sheetW = sheetType === '4r' ? 1800 : 2480;
  const sheetH = sheetType === '4r' ? 1200 : 3508;

  const photoW = Math.round((spec.widthMm / 25.4) * DPI);
  const photoH = Math.round((spec.heightMm / 25.4) * DPI);
  const gap = 36;
  const margin = 60;

  const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (photoW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - margin * 2 + gap) / (photoH + gap)));

  const gridW = cols * photoW + (cols - 1) * gap;
  const gridH = rows * photoH + (rows - 1) * gap;
  const startX = Math.round((sheetW - gridW) / 2);
  const startY = Math.round((sheetH - gridH) / 2);

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) return { canvas: sheetCanvas, copiesCount: 0 };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheetW, sheetH);

  let count = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (photoW + gap);
      const y = startY + r * (photoH + gap);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(photoCanvas, x, y, photoW, photoH);

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, photoW, photoH);

      const tick = 14;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - tick, y);
      ctx.lineTo(x - 3, y);
      ctx.moveTo(x, y - tick);
      ctx.lineTo(x, y - 3);
      ctx.moveTo(x + photoW + 3, y + photoH);
      ctx.lineTo(x + photoW + tick, y + photoH);
      ctx.moveTo(x + photoW, y + photoH + 3);
      ctx.lineTo(x + photoW, y + photoH + tick);
      ctx.stroke();

      count++;
    }
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '24px "Noto Sans Bengali", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${spec.widthMm} × ${spec.heightMm} মিমি অফিসিয়াল প্রিন্ট শিট (${count} কপি · 300 DPI)`,
    sheetW / 2,
    sheetH - 22
  );

  return { canvas: sheetCanvas, copiesCount: count };
}
