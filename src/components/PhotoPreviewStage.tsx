import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Printer,
} from 'lucide-react';
import { useState } from 'react';
import {
  AutoFramingOutput,
  CountryProfile,
  OfficialPhotoSpec,
} from '../types/photo';

interface PhotoPreviewStageProps {
  previewDataUrl: string | null;
  isProcessing: boolean;
  hasSourceImage: boolean;
  currentCountry: CountryProfile;
  currentSpec: OfficialPhotoSpec | null;
  framing: AutoFramingOutput | null;
  onDownloadSingle: (format: 'png' | 'jpeg') => void;
  onDownloadPrintSheet: (sheetType: '4r' | 'a4') => void;
}

export default function PhotoPreviewStage({
  previewDataUrl,
  isProcessing,
  hasSourceImage,
  currentCountry,
  currentSpec,
  framing,
  onDownloadSingle,
  onDownloadPrintSheet,
}: PhotoPreviewStageProps) {
  const [showGuides, setShowGuides] = useState(true);

  const aspectRatioStyle = currentSpec
    ? `${currentSpec.outputWidthPx} / ${currentSpec.outputHeightPx}`
    : '35 / 45';

  const crownPct = framing
    ? (framing.crownCanvasY / framing.outputHeightPx) * 100
    : 10;
  const eyePct = framing
    ? (framing.eyeCanvasY / framing.outputHeightPx) * 100
    : 40;
  const chinPct = framing
    ? (framing.chinCanvasY / framing.outputHeightPx) * 100
    : 70;

  return (
    <section
      aria-labelledby="preview-stage-heading"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div>
          <h2
            id="preview-stage-heading"
            className="text-sm font-semibold text-slate-900"
          >
            প্রিভিউ ও ৬. ছবি ডাউনলোড করুন
          </h2>
          {currentSpec ? (
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {currentCountry.nameBn} · {currentSpec.widthMm} ×{' '}
              {currentSpec.heightMm} মিমি · {currentSpec.outputWidthPx} ×{' '}
              {currentSpec.outputHeightPx} পিক্সেল
            </p>
          ) : (
            <p className="text-xs text-amber-700 mt-0.5">
              যাচাইকৃত দেশের মাপ নির্বাচন করুন
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowGuides((v) => !v)}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          {showGuides ? (
            <EyeOff className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          ) : (
            <Eye className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          )}
          <span>{showGuides ? 'গাইড লুকান' : 'গাইড দেখান'}</span>
        </button>
      </div>

      {/* Compact Studio Frame */}
      <div className="studio-checkerboard rounded-xl border border-slate-200 p-4 sm:p-6 flex flex-col items-center justify-center min-h-[320px]">
        {!currentCountry.verified || !currentSpec ? (
          <div className="max-w-xs text-center space-y-2 py-6">
            <AlertTriangle
              className="w-8 h-8 text-amber-600 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-900">
              যাচাইবিহীন দেশের মাপ পাওয়া যায়নি
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              অনুগ্রহ করে তালিকা থেকে যাচাইকৃত একটি দেশ নির্বাচন করুন।
            </p>
          </div>
        ) : !hasSourceImage ? (
          <div
            className="w-full max-w-[230px] bg-white border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center p-5 text-center"
            style={{ aspectRatio: aspectRatioStyle }}
          >
            <p className="text-xs font-medium text-slate-600">
              বাম দিক থেকে ছবি আপলোড করুন বা নমুনা ছবি বেছে নিন
            </p>
          </div>
        ) : (
          <div
            className="relative w-full max-w-[260px] bg-white shadow-md rounded-sm overflow-hidden border border-slate-300"
            style={{ aspectRatio: aspectRatioStyle }}
          >
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="স্বয়ংক্রিয় সরকারি পাসপোর্ট বা ভিসা ছবির প্রিভিউ"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block"
              />
            ) : (
              <div className="w-full h-full bg-slate-100 animate-pulse" />
            )}

            {showGuides && framing && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line
                  x1="50"
                  y1="0"
                  x2="50"
                  y2="100"
                  stroke="#0F766E"
                  strokeOpacity="0.4"
                  strokeWidth="0.45"
                  strokeDasharray="1.8 1.4"
                />
                <line
                  x1="6"
                  y1={crownPct}
                  x2="94"
                  y2={crownPct}
                  stroke="#0F766E"
                  strokeOpacity="0.8"
                  strokeWidth="0.55"
                />
                <line
                  x1="6"
                  y1={eyePct}
                  x2="94"
                  y2={eyePct}
                  stroke="#0369A1"
                  strokeOpacity="0.85"
                  strokeWidth="0.6"
                  strokeDasharray="2.2 1.2"
                />
                <line
                  x1="6"
                  y1={chinPct}
                  x2="94"
                  y2={chinPct}
                  stroke="#0F766E"
                  strokeOpacity="0.8"
                  strokeWidth="0.55"
                />
              </svg>
            )}

            {isProcessing && (
              <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center p-4 text-center">
                <div className="w-6 h-6 rounded-full border-2 border-teal-700 border-t-transparent animate-spin" />
                <p className="text-xs font-medium text-slate-800 mt-2">
                  প্রক্রিয়াকরণ চলছে...
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Biometric Status Summary */}
      {framing && currentSpec && hasSourceImage && (
        <ul className="space-y-1.5 text-xs bg-slate-50 rounded-lg border border-slate-200/80 p-3">
          {framing.checks.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                {item.status === 'pass' ? (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-amber-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{item.labelBn}</span>
              </span>
              <span
                className={`tabular-nums text-right ${
                  item.status === 'pass' ? 'text-slate-600' : 'text-amber-800'
                }`}
              >
                {item.valueBn}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Step 6: ছবি ডাউনলোড করুন (Minimal Download Controls) */}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          disabled={!previewDataUrl || !currentSpec}
          onClick={() => onDownloadSingle('jpeg')}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>ছবি ডাউনলোড করুন</span>
        </button>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={!previewDataUrl || !currentSpec}
            onClick={() => onDownloadSingle('png')}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-45"
          >
            PNG ফাইল
          </button>
          <button
            type="button"
            disabled={!previewDataUrl || !currentSpec}
            onClick={() => onDownloadPrintSheet('4r')}
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-45"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>4R শিট</span>
          </button>
          <button
            type="button"
            disabled={!previewDataUrl || !currentSpec}
            onClick={() => onDownloadPrintSheet('a4')}
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 disabled:opacity-45"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>A4 শিট</span>
          </button>
        </div>
      </div>
    </section>
  );
}
