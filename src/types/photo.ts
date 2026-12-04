export type PhotoCategory = 'passport' | 'visa' | 'id';

export type ClothingTypeId =
  | 'original'
  | 'suit_tie'
  | 'blazer_shirt'
  | 'collared_shirt'
  | 'panjabi'
  | 'saree'
  | 'salwar_kameez'
  | 'hijab_modest';

export type ClothingColorId =
  | 'navy'
  | 'charcoal'
  | 'black'
  | 'royal_blue'
  | 'sky_blue'
  | 'maroon'
  | 'red'
  | 'brown'
  | 'emerald_dark'
  | 'cream'
  | 'white';

export type ClothingDesignId =
  | 'solid'
  | 'check_pattern'
  | 'pinstripe'
  | 'textured'
  | 'classic_collar'
  | 'mandarin_collar';

/**
 * Strictly contains ONLY the four allowed clothing customization properties:
 * 1. type (পোশাকের ধরন)
 * 2. color (পোশাকের রং)
 * 3. design (পোশাকের ডিজাইন)
 * 4. customText (নিজের পছন্দমতো পোশাক লেখার অপশন)
 */
export interface ClothingConfig {
  type: ClothingTypeId;
  color: ClothingColorId;
  design: ClothingDesignId;
  customText: string;
}

export interface OfficialPhotoSpec {
  widthMm: number;
  heightMm: number;
  widthInLabelBn: string;
  outputWidthPx: number;
  outputHeightPx: number;
  dpi: number;
  headHeightMinMm: number;
  headHeightMaxMm: number;
  targetHeadHeightRatio: number;
  eyeFromBottomMinRatio: number;
  eyeFromBottomMaxRatio: number;
  targetEyeFromBottomRatio: number;
  topClearanceMinRatio: number;
  backgroundHex: string;
  backgroundNameBn: string;
  avoidWhiteClothing: boolean;
  glassesAllowed: boolean;
  officialNoteBn: string;
  sourceName: string;
  sourceUrl: string;
}

export interface CountryProfile {
  id: string;
  nameBn: string;
  nameEn: string;
  regionBn: string;
  verified: boolean;
  unverifiedReasonBn?: string;
  specs: Partial<Record<PhotoCategory, OfficialPhotoSpec>>;
}

export interface DetectedFaceMetrics {
  leftEye: { x: number; y: number };
  rightEye: { x: number; y: number };
  noseTip: { x: number; y: number };
  chin: { x: number; y: number };
  crown: { x: number; y: number };
  faceLeftX: number;
  faceRightX: number;
  rollAngleDeg: number;
  engineUsed: 'mediapipe' | 'canvas_fallback';
  confidence: number;
  hasForegroundMask: boolean;
}

export interface PortraitLightingProfile {
  lightDirection: number; // -1 (left) to +1 (right)
  warmthShift: number; // subtle ambient tint balance
  exposureFactor: number; // 0.85 to 1.15
  detectedShoulderRatio: number; // relative to face width
}

export interface ComplianceCheckItem {
  id: string;
  labelBn: string;
  valueBn: string;
  status: 'pass' | 'warning';
}

export interface AutoFramingOutput {
  outputWidthPx: number;
  outputHeightPx: number;
  headHeightRatio: number;
  headHeightMm: number;
  eyeFromBottomRatio: number;
  eyeFromBottomMm: number;
  topClearanceRatio: number;
  topClearanceMm: number;
  visibleClothingAreaRatio: number;
  chinCanvasY: number;
  crownCanvasY: number;
  eyeCanvasY: number;
  faceCenterX: number;
  shoulderWidthPx: number;
  neckWidthPx: number;
  appliedTiltCorrectionDeg: number;
  checks: ComplianceCheckItem[];
}
