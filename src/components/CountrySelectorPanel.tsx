import { AlertTriangle, ExternalLink, ShieldCheck } from 'lucide-react';
import { COUNTRY_PROFILES, PHOTO_CATEGORY_LABELS } from '../data/countrySpecs';
import { CountryProfile, OfficialPhotoSpec, PhotoCategory } from '../types/photo';

interface CountrySelectorPanelProps {
  selectedCountryId: string;
  selectedCategory: PhotoCategory;
  onSelectCountry: (countryId: string) => void;
  onSelectCategory: (category: PhotoCategory) => void;
  currentCountry: CountryProfile;
  currentSpec: OfficialPhotoSpec | null;
}

const CATEGORIES: PhotoCategory[] = ['passport', 'visa', 'id'];

export default function CountrySelectorPanel({
  selectedCountryId,
  selectedCategory,
  onSelectCountry,
  onSelectCategory,
  currentCountry,
  currentSpec,
}: CountrySelectorPanelProps) {
  return (
    <section
      aria-labelledby="country-spec-heading"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Step 2: দেশের নাম নির্বাচন করুন */}
      <div className="space-y-1.5">
        <label
          id="country-spec-heading"
          htmlFor="country-select"
          className="block text-sm font-semibold text-slate-900"
        >
          ২. দেশের নাম নির্বাচন করুন
        </label>
        <select
          id="country-select"
          value={selectedCountryId}
          onChange={(e) => onSelectCountry(e.target.value)}
          className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-teal-700"
        >
          {COUNTRY_PROFILES.map((country) => (
            <option key={country.id} value={country.id}>
              {country.nameBn}
            </option>
          ))}
        </select>
      </div>

      {/* Step 3: ছবির ধরন নির্বাচন করুন */}
      <div className="space-y-1.5">
        <span className="block text-sm font-semibold text-slate-900">
          ৩. ছবির ধরন নির্বাচন করুন
        </span>
        <div
          role="group"
          aria-label="ছবির ধরন"
          className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`min-h-[40px] px-2 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PHOTO_CATEGORY_LABELS[cat].shortBn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Verified Spec Strip OR Honest Unverified Warning */}
      {!currentCountry.verified || !currentSpec ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 leading-relaxed"
        >
          <AlertTriangle
            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">সরকারি মাপ যাচাই করা যায়নি</p>
            <p className="mt-0.5">
              {currentCountry.unverifiedReasonBn ??
                'এই দেশের জন্য যাচাইকৃত সরকারি মাপ আমাদের ডাটাবেসে নেই।'}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>স্বয়ংক্রিয় সরকারি মাপ</span>
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {currentSpec.widthMm} × {currentSpec.heightMm} মিমি ·{' '}
              {currentSpec.outputWidthPx} × {currentSpec.outputHeightPx} পিক্সেল
            </span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            {currentSpec.officialNoteBn}
          </p>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-0.5">
            <span>পটভূমি: {currentSpec.backgroundNameBn}</span>
            <a
              href={currentSpec.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-teal-700 hover:underline shrink-0"
            >
              <span>সরকারি সূত্র</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
