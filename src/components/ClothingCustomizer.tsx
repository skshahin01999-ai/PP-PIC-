import { AlertCircle } from 'lucide-react';
import {
  CLOTHING_COLOR_OPTIONS,
  CLOTHING_DESIGN_OPTIONS,
  CLOTHING_TYPE_OPTIONS,
} from '../data/clothingOptions';
import { ClothingConfig, OfficialPhotoSpec } from '../types/photo';

interface ClothingCustomizerProps {
  clothing: ClothingConfig;
  onChange: (next: ClothingConfig) => void;
  currentSpec: OfficialPhotoSpec | null;
}

/**
 * Step 4: পোশাক কাস্টমাইজ করুন — STRICTLY contains ONLY these four options:
 * 1. পোশাকের ধরন
 * 2. পোশাকের রং
 * 3. পোশাকের ডিজাইন
 * 4. নিজের পছন্দমতো পোশাক লিখুন
 */
export default function ClothingCustomizer({
  clothing,
  onChange,
  currentSpec,
}: ClothingCustomizerProps) {
  const isOriginal =
    clothing.type === 'original' && clothing.customText.trim() === '';
  const hasWhiteWarning =
    Boolean(currentSpec?.avoidWhiteClothing) &&
    !isOriginal &&
    (clothing.color === 'white' ||
      clothing.color === 'cream' ||
      clothing.customText.includes('সাদা'));

  return (
    <section
      aria-labelledby="clothing-heading"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <h2 id="clothing-heading" className="text-sm font-semibold text-slate-900">
        ৪. পোশাক কাস্টমাইজ করুন
      </h2>

      {/* 1. পোশাকের ধরন */}
      <div className="space-y-1.5">
        <label
          htmlFor="clothing-type-select"
          className="block text-xs font-medium text-slate-700"
        >
          পোশাকের ধরন
        </label>
        <select
          id="clothing-type-select"
          value={clothing.type}
          onChange={(e) =>
            onChange({
              ...clothing,
              type: e.target.value as ClothingConfig['type'],
            })
          }
          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
        >
          {CLOTHING_TYPE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.labelBn}
            </option>
          ))}
        </select>
      </div>

      {/* 2. পোশাকের রং */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">পোশাকের রং</span>
          <span className="text-slate-500">
            {CLOTHING_COLOR_OPTIONS.find((c) => c.id === clothing.color)?.labelBn}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="পোশাকের রং"
          className="grid grid-cols-3 gap-1.5"
        >
          {CLOTHING_COLOR_OPTIONS.map((col) => {
            const active = clothing.color === col.id;
            return (
              <button
                key={col.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ ...clothing, color: col.id })}
                className={`flex items-center gap-2 min-h-[40px] px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                  active
                    ? 'border-teal-700 bg-teal-50/70 text-teal-950 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-slate-300 shrink-0"
                  style={{ backgroundColor: col.hex }}
                  aria-hidden="true"
                />
                <span className="text-xs truncate">{col.labelBn}</span>
              </button>
            );
          })}
        </div>

        {hasWhiteWarning && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            <AlertCircle
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              সতর্কতা: এই দেশের সাদা পটভূমির সাথে সাদা পোশাক মিশে যেতে পারে; গাঢ় রং বেছে নেওয়া উত্তম।
            </span>
          </div>
        )}
      </div>

      {/* 3. পোশাকের ডিজাইন */}
      <div className="space-y-1.5">
        <label
          htmlFor="clothing-design-select"
          className="block text-xs font-medium text-slate-700"
        >
          পোশাকের ডিজাইন
        </label>
        <select
          id="clothing-design-select"
          value={clothing.design}
          onChange={(e) =>
            onChange({
              ...clothing,
              design: e.target.value as ClothingConfig['design'],
            })
          }
          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
        >
          {CLOTHING_DESIGN_OPTIONS.map((des) => (
            <option key={des.id} value={des.id}>
              {des.labelBn}
            </option>
          ))}
        </select>
      </div>

      {/* 4. নিজের পছন্দমতো পোশাক লিখুন */}
      <div className="space-y-1.5">
        <label
          htmlFor="custom-clothing-input"
          className="block text-xs font-medium text-slate-700"
        >
          নিজের পছন্দমতো পোশাক লিখুন
        </label>
        <input
          id="custom-clothing-input"
          type="text"
          value={clothing.customText}
          onChange={(e) => onChange({ ...clothing, customText: e.target.value })}
          placeholder="যেমন: বাদামি, লাল, কালো ও নীল চেক শার্ট; অথবা গাঢ় নেভি ব্লেজার"
          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
        />
      </div>
    </section>
  );
}
