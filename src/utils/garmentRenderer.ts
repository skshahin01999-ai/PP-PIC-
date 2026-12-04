import { CLOTHING_COLOR_OPTIONS } from '../data/clothingOptions';
import {
  AutoFramingOutput,
  ClothingColorId,
  ClothingConfig,
  ClothingDesignId,
  ClothingTypeId,
  PortraitLightingProfile,
} from '../types/photo';

interface ParsedClothingIntent {
  effectiveType: ClothingTypeId;
  primaryHex: string;
  secondaryHex: string;
  effectiveDesign: ClothingDesignId;
  tieHex: string;
  shirtHex: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff];
}

function rgbToHex(r: number, g: number, b: number): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return `#${((1 << 24) + (cr << 16) + (cg << 8) + cb).toString(16).slice(1)}`;
}

function adjustHexWithLighting(
  hex: string,
  delta: number,
  lighting?: PortraitLightingProfile
): string {
  const [r, g, b] = hexToRgb(hex);
  const exp = lighting ? lighting.exposureFactor : 1;
  const warmth = lighting ? lighting.warmthShift : 0;
  return rgbToHex(
    r * exp + delta + warmth * 6,
    g * exp + delta,
    b * exp + delta - warmth * 6
  );
}

/**
 * Parses custom Bengali/English text from "নিজের পছন্দমতো পোশাক লিখুন"
 * without ever altering official framing dimensions or clothing length.
 */
function resolveClothingIntent(config: ClothingConfig): ParsedClothingIntent {
  const colorEntry =
    CLOTHING_COLOR_OPTIONS.find((c) => c.id === config.color) ??
    CLOTHING_COLOR_OPTIONS[0];

  let effectiveType: ClothingTypeId = config.type;
  let primaryHex = colorEntry.hex;
  let secondaryHex = colorEntry.secondaryHex;
  let effectiveDesign: ClothingDesignId = config.design;
  let tieHex = '#881337';
  let shirtHex = '#F8FAFC';

  const text = config.customText.trim().toLowerCase();
  if (text.length > 0) {
    if (
      text.includes('স্যুট') ||
      text.includes('কোট') ||
      text.includes('suit') ||
      text.includes('টাই') ||
      text.includes('tie')
    ) {
      effectiveType =
        text.includes('টাই ছাড়া') || text.includes('no tie')
          ? 'blazer_shirt'
          : 'suit_tie';
    } else if (text.includes('ব্লেজার') || text.includes('blazer')) {
      effectiveType = 'blazer_shirt';
    } else if (text.includes('পাঞ্জাবি') || text.includes('panjabi')) {
      effectiveType = 'panjabi';
    } else if (text.includes('শাড়ি') || text.includes('শাড়ি') || text.includes('saree')) {
      effectiveType = 'saree';
    } else if (
      text.includes('সালোয়ার') ||
      text.includes('কামিজ') ||
      text.includes('salwar')
    ) {
      effectiveType = 'salwar_kameez';
    } else if (text.includes('হিজাব') || text.includes('hijab')) {
      effectiveType = 'hijab_modest';
    } else if (text.includes('শার্ট') || text.includes('shirt')) {
      effectiveType = 'collared_shirt';
    } else if (effectiveType === 'original') {
      effectiveType = 'collared_shirt';
    }

    const colorMap: Array<[string[], ClothingColorId]> = [
      [['বাদামি', 'খয়েরি', 'brown'], 'brown'],
      [['লাল', 'red'], 'red'],
      [['কালো', 'black'], 'black'],
      [['নেভি', 'navy', 'গাঢ় নীল'], 'navy'],
      [['চারকোল', 'ধূসর', 'ছাই', 'grey', 'gray', 'charcoal'], 'charcoal'],
      [['রয়্যাল', 'নীল', 'blue'], 'royal_blue'],
      [['আকাশী', 'হালকা নীল', 'sky'], 'sky_blue'],
      [['মেরুন', 'maroon'], 'maroon'],
      [['সবুজ', 'green', 'emerald'], 'emerald_dark'],
      [['ক্রিম', 'বেইজ', 'cream', 'beige'], 'cream'],
      [['সাদা', 'white'], 'white'],
    ];
    for (const [keywords, colorId] of colorMap) {
      if (keywords.some((kw) => text.includes(kw))) {
        const matched = CLOTHING_COLOR_OPTIONS.find((c) => c.id === colorId);
        if (matched) {
          primaryHex = matched.hex;
          secondaryHex = matched.secondaryHex;
        }
        break;
      }
    }

    if (text.includes('লাল টাই') || text.includes('red tie')) tieHex = '#991B1B';
    if (text.includes('নীল টাই') || text.includes('blue tie')) tieHex = '#1E3A8A';
    if (text.includes('কালো টাই') || text.includes('black tie')) tieHex = '#18181B';
    if (text.includes('সবুজ টাই') || text.includes('green tie')) tieHex = '#064E3B';

    if (
      text.includes('চেক') ||
      text.includes('check') ||
      text.includes('plaid') ||
      text.includes('tartan')
    ) {
      effectiveDesign = 'check_pattern';
    } else if (
      text.includes('স্ট্রাইপ') ||
      text.includes('পিনস্ট্রাইপ') ||
      text.includes('stripe')
    ) {
      effectiveDesign = 'pinstripe';
    } else if (
      text.includes('টেক্সচার') ||
      text.includes('খাদি') ||
      text.includes('texture')
    ) {
      effectiveDesign = 'textured';
    } else if (
      text.includes('ব্যান্ড') ||
      text.includes('ম্যান্ডারিন') ||
      text.includes('band')
    ) {
      effectiveDesign = 'mandarin_collar';
    }

    if (text.includes('হালকা নীল শার্ট') || text.includes('blue shirt')) {
      shirtHex = '#E0F2FE';
    }
  }

  return {
    effectiveType,
    primaryHex,
    secondaryHex,
    effectiveDesign,
    tieHex,
    shirtHex,
  };
}

/**
 * Renders an interwoven formal check weave (Brown, Red, Black, Blue threads)
 * or fine pinstripe/twill micro-weave + photographic grain inside clipped fabric.
 */
function applyPhotorealisticFabricTexture(
  ctx: CanvasRenderingContext2D,
  design: ClothingDesignId,
  primaryHex: string,
  x: number,
  y: number,
  w: number,
  h: number,
  lighting: PortraitLightingProfile
) {
  ctx.save();

  if (design === 'check_pattern') {
    // Elegant interwoven formal check pattern using Brown, Red, Black, and Blue threads
    const cell = Math.max(16, Math.round(w * 0.068));
    const brownThread = adjustHexWithLighting('#6D3B24', 0, lighting);
    const redThread = adjustHexWithLighting('#9E2A2B', 0, lighting);
    const blueThread = adjustHexWithLighting('#1E3A8A', 0, lighting);
    const blackThread = adjustHexWithLighting('#18181B', 0, lighting);

    // Subtle warp (vertical) woven bands
    for (let px = x - cell; px < x + w + cell; px += cell) {
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = blueThread;
      ctx.fillRect(px, y, Math.round(cell * 0.44), h);

      ctx.globalAlpha = 0.32;
      ctx.fillStyle = brownThread;
      ctx.fillRect(px + Math.round(cell * 0.44), y, Math.round(cell * 0.34), h);

      ctx.globalAlpha = 0.45;
      ctx.fillStyle = blackThread;
      ctx.fillRect(px + Math.round(cell * 0.78), y, Math.max(2, Math.round(cell * 0.14)), h);

      // Fine red accent overcheck thread
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = redThread;
      ctx.fillRect(px + Math.round(cell * 0.2), y, Math.max(1.5, Math.round(cell * 0.08)), h);
    }

    // Interwoven weft (horizontal) bands creating realistic cross-thread intersections
    for (let py = y - cell; py < y + h + cell; py += cell) {
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = brownThread;
      ctx.fillRect(x, py, w, Math.round(cell * 0.42));

      ctx.globalAlpha = 0.30;
      ctx.fillStyle = blueThread;
      ctx.fillRect(x, py + Math.round(cell * 0.42), w, Math.round(cell * 0.36));

      ctx.globalAlpha = 0.42;
      ctx.fillStyle = blackThread;
      ctx.fillRect(x, py + Math.round(cell * 0.78), w, Math.max(2, Math.round(cell * 0.14)));

      // Fine red accent overcheck cross-thread
      ctx.globalAlpha = 0.46;
      ctx.fillStyle = redThread;
      ctx.fillRect(x, py + Math.round(cell * 0.2), w, Math.max(1.5, Math.round(cell * 0.08)));
    }
  } else if (design === 'pinstripe') {
    ctx.strokeStyle = adjustHexWithLighting(primaryHex, 42, lighting);
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = Math.max(1, w * 0.003);
    const step = Math.max(8, w * 0.032);
    for (let px = x; px < x + w; px += step) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
    }
  }

  // Fine diagonal cotton/wool twill micro-weave across all garments
  ctx.strokeStyle = adjustHexWithLighting(primaryHex, 24, lighting);
  ctx.globalAlpha = design === 'textured' ? 0.14 : 0.06;
  ctx.lineWidth = 1;
  const weaveStep = design === 'textured' ? 4 : 5;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += weaveStep) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h * 0.35, y + h);
  }
  ctx.stroke();

  // Subtle organic camera grain
  const seedCanvas = document.createElement('canvas');
  seedCanvas.width = 96;
  seedCanvas.height = 96;
  const sCtx = seedCanvas.getContext('2d');
  if (sCtx) {
    const img = sCtx.createImageData(96, 96);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 0xff) > 128 ? 255 : 0;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 10;
    }
    sCtx.putImageData(img, 0, 0);
    const pattern = ctx.createPattern(seedCanvas, 'repeat');
    if (pattern) {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = pattern;
      ctx.fillRect(x, y, w, h);
    }
  }

  ctx.restore();
}

function applyDirectionalShoulderLightingAndFolds(
  ctx: CanvasRenderingContext2D,
  cx: number,
  shoulderTopY: number,
  bottomY: number,
  shoulderW: number,
  headH: number,
  lighting: PortraitLightingProfile
) {
  ctx.save();
  const lightSideX = cx + lighting.lightDirection * shoulderW * 0.25;
  const highlightGrad = ctx.createRadialGradient(
    lightSideX,
    shoulderTopY + headH * 0.12,
    shoulderW * 0.05,
    lightSideX,
    shoulderTopY + headH * 0.35,
    shoulderW * 0.55
  );
  highlightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
  highlightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = highlightGrad;
  ctx.fillRect(
    cx - shoulderW,
    shoulderTopY - 20,
    shoulderW * 2,
    bottomY - shoulderTopY + 30
  );

  ctx.filter = `blur(${Math.max(2, Math.round(shoulderW * 0.015))}px)`;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = Math.max(2, shoulderW * 0.018);

  ctx.beginPath();
  ctx.moveTo(cx - shoulderW * 0.32, shoulderTopY + headH * 0.24);
  ctx.quadraticCurveTo(
    cx - shoulderW * 0.26,
    shoulderTopY + headH * 0.5,
    cx - shoulderW * 0.29,
    bottomY
  );
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + shoulderW * 0.32, shoulderTopY + headH * 0.24);
  ctx.quadraticCurveTo(
    cx + shoulderW * 0.26,
    shoulderTopY + headH * 0.5,
    cx + shoulderW * 0.29,
    bottomY
  );
  ctx.stroke();
  ctx.restore();
}

export function renderCustomClothingLayer(
  ctx: CanvasRenderingContext2D,
  config: ClothingConfig,
  framing: AutoFramingOutput,
  lighting: PortraitLightingProfile
): boolean {
  const intent = resolveClothingIntent(config);
  if (intent.effectiveType === 'original') {
    return false;
  }

  const W = framing.outputWidthPx;
  const H = framing.outputHeightPx;
  const cx = framing.faceCenterX;
  const chinY = framing.chinCanvasY;
  const neckW = framing.neckWidthPx;
  const shoulderW = framing.shoulderWidthPx;

  const headH = framing.chinCanvasY - framing.crownCanvasY;
  const neckTopY = chinY + headH * 0.05;
  const shoulderTopY = chinY + headH * 0.21;
  const collarCenterY = neckTopY + headH * 0.16;

  const bottomY = H + 6;
  const leftShoulderX = Math.max(-W * 0.18, cx - shoulderW * 0.55);
  const rightShoulderX = Math.min(W * 1.18, cx + shoulderW * 0.55);
  const neckLeftX = cx - neckW * 0.52;
  const neckRightX = cx + neckW * 0.52;

  const litPrimary = adjustHexWithLighting(intent.primaryHex, 4, lighting);
  const litSecondary = adjustHexWithLighting(intent.secondaryHex, -8, lighting);
  const litLapel = adjustHexWithLighting(intent.primaryHex, 14, lighting);
  const litShirt = adjustHexWithLighting(intent.shirtHex, -4, lighting);

  ctx.save();

  if (
    intent.effectiveType === 'suit_tie' ||
    intent.effectiveType === 'blazer_shirt'
  ) {
    const shirtGrad = ctx.createLinearGradient(0, neckTopY, 0, bottomY);
    shirtGrad.addColorStop(0, adjustHexWithLighting(litShirt, -14, lighting));
    shirtGrad.addColorStop(0.28, litShirt);
    shirtGrad.addColorStop(1, adjustHexWithLighting(litShirt, -10, lighting));

    ctx.fillStyle = shirtGrad;
    ctx.beginPath();
    ctx.moveTo(neckLeftX - 4, neckTopY);
    ctx.lineTo(neckRightX + 4, neckTopY);
    ctx.lineTo(cx + neckW * 0.68, bottomY);
    ctx.lineTo(cx - neckW * 0.68, bottomY);
    ctx.closePath();
    ctx.fill();

    if (intent.effectiveType === 'suit_tie') {
      const knotTopY = collarCenterY + 2;
      const knotW = neckW * 0.24;
      const knotH = headH * 0.095;

      ctx.save();
      ctx.filter = 'blur(3px)';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.beginPath();
      ctx.moveTo(cx - knotW * 0.58, knotTopY + 3);
      ctx.lineTo(cx + knotW * 0.62, knotTopY + 3);
      ctx.lineTo(cx + knotW * 0.96, bottomY);
      ctx.lineTo(cx - knotW * 0.86, bottomY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const tieGrad = ctx.createLinearGradient(
        cx - knotW,
        knotTopY,
        cx + knotW,
        bottomY
      );
      tieGrad.addColorStop(0, adjustHexWithLighting(intent.tieHex, 12, lighting));
      tieGrad.addColorStop(0.5, intent.tieHex);
      tieGrad.addColorStop(1, adjustHexWithLighting(intent.tieHex, -22, lighting));
      ctx.fillStyle = tieGrad;
      ctx.beginPath();
      ctx.moveTo(cx - knotW * 0.54, knotTopY + knotH * 0.78);
      ctx.lineTo(cx + knotW * 0.54, knotTopY + knotH * 0.78);
      ctx.lineTo(cx + knotW * 0.9, bottomY);
      ctx.lineTo(cx - knotW * 0.9, bottomY);
      ctx.closePath();
      ctx.fill();

      const knotGrad = ctx.createLinearGradient(
        cx - knotW,
        knotTopY,
        cx + knotW,
        knotTopY + knotH
      );
      knotGrad.addColorStop(0, adjustHexWithLighting(intent.tieHex, 20, lighting));
      knotGrad.addColorStop(1, adjustHexWithLighting(intent.tieHex, -16, lighting));
      ctx.fillStyle = knotGrad;
      ctx.beginPath();
      ctx.moveTo(cx - knotW * 0.72, knotTopY);
      ctx.lineTo(cx + knotW * 0.72, knotTopY);
      ctx.lineTo(cx + knotW * 0.5, knotTopY + knotH);
      ctx.lineTo(cx - knotW * 0.5, knotTopY + knotH);
      ctx.closePath();
      ctx.fill();
    }

    ctx.save();
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.20)';
    ctx.beginPath();
    ctx.moveTo(neckLeftX - 3, neckTopY + 3);
    ctx.lineTo(cx, collarCenterY + 10);
    ctx.lineTo(neckRightX + 3, neckTopY + 3);
    ctx.lineTo(neckRightX + neckW * 0.16, shoulderTopY + 4);
    ctx.lineTo(cx, collarCenterY + headH * 0.17);
    ctx.lineTo(neckLeftX - neckW * 0.16, shoulderTopY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = litShirt;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = Math.max(1, W * 0.002);

    ctx.beginPath();
    ctx.moveTo(neckLeftX - 3, neckTopY);
    ctx.lineTo(cx - 1, collarCenterY + 6);
    ctx.lineTo(cx - neckW * 0.44, collarCenterY + headH * 0.14);
    ctx.lineTo(neckLeftX - neckW * 0.16, shoulderTopY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(neckRightX + 3, neckTopY);
    ctx.lineTo(cx + 1, collarCenterY + 6);
    ctx.lineTo(cx + neckW * 0.44, collarCenterY + headH * 0.14);
    ctx.lineTo(neckRightX + neckW * 0.16, shoulderTopY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const suitGrad = ctx.createLinearGradient(
      leftShoulderX,
      shoulderTopY,
      rightShoulderX,
      bottomY
    );
    suitGrad.addColorStop(0, litPrimary);
    suitGrad.addColorStop(0.5, intent.primaryHex);
    suitGrad.addColorStop(1, litSecondary);

    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.08, neckTopY + 2);
    ctx.quadraticCurveTo(
      cx - shoulderW * 0.32,
      shoulderTopY - headH * 0.03,
      leftShoulderX,
      shoulderTopY + headH * 0.28
    );
    ctx.lineTo(leftShoulderX, bottomY);
    ctx.lineTo(cx, bottomY);
    ctx.lineTo(cx, collarCenterY + headH * 0.46);
    ctx.closePath();

    ctx.moveTo(neckRightX + neckW * 0.08, neckTopY + 2);
    ctx.quadraticCurveTo(
      cx + shoulderW * 0.32,
      shoulderTopY - headH * 0.03,
      rightShoulderX,
      shoulderTopY + headH * 0.28
    );
    ctx.lineTo(rightShoulderX, bottomY);
    ctx.lineTo(cx, bottomY);
    ctx.lineTo(cx, collarCenterY + headH * 0.46);
    ctx.closePath();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = suitGrad;
    ctx.fillRect(0, neckTopY, W, bottomY - neckTopY);
    applyPhotorealisticFabricTexture(
      ctx,
      intent.effectiveDesign,
      intent.primaryHex,
      0,
      neckTopY,
      W,
      bottomY - neckTopY,
      lighting
    );
    applyDirectionalShoulderLightingAndFolds(
      ctx,
      cx,
      shoulderTopY,
      bottomY,
      shoulderW,
      headH,
      lighting
    );
    ctx.restore();

    ctx.save();
    ctx.filter = 'blur(3.5px)';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.08, neckTopY + 4);
    ctx.lineTo(cx - neckW * 0.59, shoulderTopY + headH * 0.16);
    ctx.lineTo(cx - 2, collarCenterY + headH * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(neckRightX + neckW * 0.08, neckTopY + 4);
    ctx.lineTo(cx + neckW * 0.59, shoulderTopY + headH * 0.16);
    ctx.lineTo(cx + 2, collarCenterY + headH * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = litLapel;
    ctx.strokeStyle = adjustHexWithLighting(litSecondary, -14, lighting);
    ctx.lineWidth = Math.max(1, W * 0.0022);

    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.08, neckTopY + 2);
    ctx.lineTo(cx - neckW * 0.56, shoulderTopY + headH * 0.14);
    ctx.lineTo(cx - neckW * 0.36, shoulderTopY + headH * 0.18);
    ctx.lineTo(cx - neckW * 0.48, shoulderTopY + headH * 0.24);
    ctx.lineTo(cx - 2, collarCenterY + headH * 0.48);
    ctx.lineTo(cx - neckW * 0.12, collarCenterY + headH * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(neckRightX + neckW * 0.08, neckTopY + 2);
    ctx.lineTo(cx + neckW * 0.56, shoulderTopY + headH * 0.14);
    ctx.lineTo(cx + neckW * 0.36, shoulderTopY + headH * 0.18);
    ctx.lineTo(cx + neckW * 0.48, shoulderTopY + headH * 0.24);
    ctx.lineTo(cx + 2, collarCenterY + headH * 0.48);
    ctx.lineTo(cx + neckW * 0.12, collarCenterY + headH * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (
    intent.effectiveType === 'collared_shirt' ||
    intent.effectiveType === 'panjabi'
  ) {
    const isBandCollar =
      intent.effectiveType === 'panjabi' ||
      intent.effectiveDesign === 'mandarin_collar';

    const bodyGrad = ctx.createLinearGradient(
      leftShoulderX,
      shoulderTopY,
      rightShoulderX,
      bottomY
    );
    bodyGrad.addColorStop(0, litPrimary);
    bodyGrad.addColorStop(0.5, intent.primaryHex);
    bodyGrad.addColorStop(1, litSecondary);

    ctx.beginPath();
    ctx.moveTo(neckLeftX, neckTopY);
    ctx.quadraticCurveTo(
      cx - shoulderW * 0.31,
      shoulderTopY - headH * 0.03,
      leftShoulderX,
      shoulderTopY + headH * 0.26
    );
    ctx.lineTo(leftShoulderX, bottomY);
    ctx.lineTo(rightShoulderX, bottomY);
    ctx.lineTo(rightShoulderX, shoulderTopY + headH * 0.26);
    ctx.quadraticCurveTo(
      cx + shoulderW * 0.31,
      shoulderTopY - headH * 0.03,
      neckRightX,
      neckTopY
    );
    ctx.quadraticCurveTo(cx, collarCenterY + headH * 0.08, neckLeftX, neckTopY);
    ctx.closePath();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, neckTopY - 4, W, bottomY - neckTopY + 8);
    applyPhotorealisticFabricTexture(
      ctx,
      intent.effectiveDesign,
      intent.primaryHex,
      0,
      neckTopY,
      W,
      bottomY - neckTopY,
      lighting
    );
    applyDirectionalShoulderLightingAndFolds(
      ctx,
      cx,
      shoulderTopY,
      bottomY,
      shoulderW,
      headH,
      lighting
    );
    ctx.restore();

    // Tailored front button placket with fine edge stitching
    const placketW = neckW * 0.16;
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      cx - placketW / 2,
      collarCenterY + 2,
      placketW,
      bottomY - collarCenterY
    );
    ctx.clip();
    ctx.fillStyle = adjustHexWithLighting(intent.primaryHex, -8, lighting);
    ctx.fillRect(
      cx - placketW / 2,
      collarCenterY + 2,
      placketW,
      bottomY - collarCenterY
    );
    if (intent.effectiveDesign === 'check_pattern') {
      applyPhotorealisticFabricTexture(
        ctx,
        'check_pattern',
        intent.primaryHex,
        cx - placketW / 2,
        collarCenterY + 2,
        placketW,
        bottomY - collarCenterY,
        lighting
      );
    }
    ctx.restore();

    // Topstitching lines on placket edges
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = Math.max(1, W * 0.0018);
    ctx.beginPath();
    ctx.moveTo(cx - placketW / 2 + 2, collarCenterY + 4);
    ctx.lineTo(cx - placketW / 2 + 2, bottomY);
    ctx.moveTo(cx + placketW / 2 - 2, collarCenterY + 4);
    ctx.lineTo(cx + placketW / 2 - 2, bottomY);
    ctx.stroke();
    ctx.restore();

    // Realistic pearlescent buttons with cross-stitch dots
    for (let i = 1; i <= 3; i++) {
      const by = collarCenterY + headH * (0.125 * i);
      if (by < H - 4) {
        const br = Math.max(2.6, W * 0.0075);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(cx + 0.8, by + 1, br, 0, Math.PI * 2);
        ctx.fill();

        const btnGrad = ctx.createRadialGradient(cx - br * 0.3, by - br * 0.3, 0.5, cx, by, br);
        btnGrad.addColorStop(0, '#F8FAFC');
        btnGrad.addColorStop(1, '#94A3B8');
        ctx.fillStyle = btnGrad;
        ctx.beginPath();
        ctx.arc(cx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (isBandCollar) {
      ctx.fillStyle = litLapel;
      ctx.strokeStyle = adjustHexWithLighting(litSecondary, -14, lighting);
      ctx.lineWidth = Math.max(1, W * 0.0022);
      ctx.beginPath();
      ctx.moveTo(neckLeftX - 2, neckTopY - 2);
      ctx.quadraticCurveTo(cx, collarCenterY + 6, neckRightX + 2, neckTopY - 2);
      ctx.lineTo(neckRightX + 5, neckTopY + headH * 0.11);
      ctx.quadraticCurveTo(
        cx,
        collarCenterY + headH * 0.13,
        neckLeftX - 5,
        neckTopY + headH * 0.11
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Soft collar cast shadow onto shirt chest
      ctx.save();
      ctx.filter = 'blur(3px)';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.moveTo(neckLeftX - 3, neckTopY + 3);
      ctx.lineTo(cx, collarCenterY + 8);
      ctx.lineTo(neckRightX + 3, neckTopY + 3);
      ctx.lineTo(neckRightX + neckW * 0.14, shoulderTopY + 4);
      ctx.lineTo(cx + neckW * 0.42, collarCenterY + headH * 0.15);
      ctx.lineTo(cx, collarCenterY + 10);
      ctx.lineTo(cx - neckW * 0.42, collarCenterY + headH * 0.15);
      ctx.lineTo(neckLeftX - neckW * 0.14, shoulderTopY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const drawCollarFlap = (isLeft: boolean) => {
        const sign = isLeft ? -1 : 1;
        const outerX = isLeft ? neckLeftX : neckRightX;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(outerX + sign * 2, neckTopY - 1);
        ctx.lineTo(cx + sign * 1, collarCenterY + 4);
        ctx.lineTo(cx + sign * neckW * 0.43, collarCenterY + headH * 0.135);
        ctx.lineTo(outerX + sign * neckW * 0.14, shoulderTopY);
        ctx.closePath();
        ctx.clip();

        ctx.fillStyle = litLapel;
        ctx.fillRect(0, neckTopY - 4, W, shoulderTopY - neckTopY + 40);
        if (intent.effectiveDesign === 'check_pattern') {
          applyPhotorealisticFabricTexture(
            ctx,
            'check_pattern',
            intent.primaryHex,
            0,
            neckTopY - 4,
            W,
            shoulderTopY - neckTopY + 40,
            lighting
          );
        }
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.lineWidth = Math.max(1.2, W * 0.0024);
        ctx.stroke();
        ctx.restore();
      };

      drawCollarFlap(true);
      drawCollarFlap(false);
    }
  } else if (
    intent.effectiveType === 'saree' ||
    intent.effectiveType === 'salwar_kameez'
  ) {
    const neckDepthY = collarCenterY + headH * 0.16;
    const bodyGrad = ctx.createLinearGradient(
      leftShoulderX,
      shoulderTopY,
      rightShoulderX,
      bottomY
    );
    bodyGrad.addColorStop(0, litPrimary);
    bodyGrad.addColorStop(0.5, intent.primaryHex);
    bodyGrad.addColorStop(1, litSecondary);

    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.12, neckTopY + 4);
    ctx.quadraticCurveTo(cx, neckDepthY, neckRightX + neckW * 0.12, neckTopY + 4);
    ctx.quadraticCurveTo(
      cx + shoulderW * 0.34,
      shoulderTopY - headH * 0.02,
      rightShoulderX,
      shoulderTopY + headH * 0.25
    );
    ctx.lineTo(rightShoulderX, bottomY);
    ctx.lineTo(leftShoulderX, bottomY);
    ctx.lineTo(leftShoulderX, shoulderTopY + headH * 0.25);
    ctx.quadraticCurveTo(
      cx - shoulderW * 0.34,
      shoulderTopY - headH * 0.02,
      neckLeftX - neckW * 0.12,
      neckTopY + 4
    );
    ctx.closePath();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, neckTopY, W, bottomY - neckTopY);
    applyPhotorealisticFabricTexture(
      ctx,
      intent.effectiveDesign,
      intent.primaryHex,
      0,
      neckTopY,
      W,
      bottomY - neckTopY,
      lighting
    );
    applyDirectionalShoulderLightingAndFolds(
      ctx,
      cx,
      shoulderTopY,
      bottomY,
      shoulderW,
      headH,
      lighting
    );
    ctx.restore();

    ctx.save();
    ctx.filter = 'blur(4px)';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.12, neckTopY + 6);
    ctx.lineTo(cx + shoulderW * 0.19, bottomY);
    ctx.lineTo(cx - shoulderW * 0.1, bottomY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const drapeGrad = ctx.createLinearGradient(
      leftShoulderX,
      shoulderTopY,
      cx + neckW * 0.3,
      bottomY
    );
    drapeGrad.addColorStop(0, adjustHexWithLighting(intent.primaryHex, 24, lighting));
    drapeGrad.addColorStop(1, litSecondary);

    ctx.fillStyle = drapeGrad;
    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.14, neckTopY + 4);
    ctx.quadraticCurveTo(
      cx - shoulderW * 0.26,
      shoulderTopY,
      leftShoulderX + shoulderW * 0.16,
      shoulderTopY + headH * 0.08
    );
    ctx.lineTo(cx + shoulderW * 0.18, bottomY);
    ctx.lineTo(cx - shoulderW * 0.12, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = adjustHexWithLighting(intent.primaryHex, 52, lighting);
    ctx.lineWidth = Math.max(2, W * 0.007);
    ctx.beginPath();
    ctx.moveTo(neckLeftX - neckW * 0.06, neckTopY + 6);
    ctx.lineTo(cx + shoulderW * 0.16, bottomY);
    ctx.stroke();
  } else if (intent.effectiveType === 'hijab_modest') {
    const hijabGrad = ctx.createLinearGradient(
      cx - shoulderW * 0.4,
      chinY,
      cx + shoulderW * 0.4,
      bottomY
    );
    hijabGrad.addColorStop(0, litPrimary);
    hijabGrad.addColorStop(0.5, intent.primaryHex);
    hijabGrad.addColorStop(1, litSecondary);

    ctx.beginPath();
    ctx.moveTo(cx - neckW * 0.92, chinY - headH * 0.12);
    ctx.quadraticCurveTo(
      cx,
      chinY + headH * 0.12,
      cx + neckW * 0.92,
      chinY - headH * 0.12
    );
    ctx.quadraticCurveTo(
      cx + shoulderW * 0.38,
      shoulderTopY,
      rightShoulderX,
      shoulderTopY + headH * 0.28
    );
    ctx.lineTo(rightShoulderX, bottomY);
    ctx.lineTo(leftShoulderX, bottomY);
    ctx.lineTo(leftShoulderX, shoulderTopY + headH * 0.28);
    ctx.quadraticCurveTo(
      cx - shoulderW * 0.38,
      shoulderTopY,
      cx - neckW * 0.92,
      chinY - headH * 0.12
    );
    ctx.closePath();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = hijabGrad;
    ctx.fillRect(0, chinY - headH * 0.2, W, bottomY - (chinY - headH * 0.2));
    applyPhotorealisticFabricTexture(
      ctx,
      intent.effectiveDesign,
      intent.primaryHex,
      0,
      chinY,
      W,
      bottomY - chinY,
      lighting
    );
    ctx.restore();

    ctx.save();
    ctx.filter = 'blur(2px)';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = Math.max(2, W * 0.006);
    ctx.beginPath();
    ctx.moveTo(cx - neckW * 0.68, chinY + headH * 0.14);
    ctx.quadraticCurveTo(cx, chinY + headH * 0.36, cx + neckW * 0.68, chinY + headH * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.filter = 'blur(4px)';
  const neckShadowGrad = ctx.createLinearGradient(0, chinY, 0, shoulderTopY + 14);
  neckShadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
  neckShadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = neckShadowGrad;
  ctx.fillRect(cx - neckW * 0.72, chinY, neckW * 1.44, shoulderTopY - chinY + 14);
  ctx.restore();

  ctx.restore();
  return true;
}
