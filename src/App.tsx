import { Check, ImagePlus, Info, Sparkles, Upload } from 'lucide-react';
import { ChangeEvent, DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import sampleFemalePortrait from './assets/images/sample_portrait_female_1796388263027.jpg';
import sampleMalePortrait from './assets/images/sample_portrait_male_1796388263743.jpg';
import ClothingCustomizer from './components/ClothingCustomizer';
import CountrySelectorPanel from './components/CountrySelectorPanel';
import PhotoPreviewStage from './components/PhotoPreviewStage';
import { COUNTRY_PROFILES } from './data/countrySpecs';
import {
  AutoFramingOutput,
  ClothingConfig,
  PhotoCategory,
} from './types/photo';
import { composeOfficialPhoto, composePrintSheet } from './utils/photoComposer';
import { analyzePortraitImage, VisionAnalysisResult } from './utils/visionEngine';

const SAMPLE_PORTRAITS = [
  {
    id: 'male',
    labelBn: 'নমুনা ছবি (পুরুষ)',
    url: sampleMalePortrait,
    defaultClothingType: 'suit_tie' as const,
  },
  {
    id: 'female',
    labelBn: 'নমুনা ছবি (নারী)',
    url: sampleFemalePortrait,
    defaultClothingType: 'saree' as const,
  },
];

const DEFAULT_CLOTHING: ClothingConfig = {
  type: 'suit_tie',
  color: 'navy',
  design: 'solid',
  customText: '',
};

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedCountryId, setSelectedCountryId] = useState<string>('bd');
  const [selectedCategory, setSelectedCategory] = useState<PhotoCategory>('passport');
  const [clothing, setClothing] = useState<ClothingConfig>(DEFAULT_CLOTHING);

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [analysis, setAnalysis] = useState<VisionAnalysisResult | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [framing, setFraming] = useState<AutoFramingOutput | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const currentCountry = useMemo(
    () =>
      COUNTRY_PROFILES.find((c) => c.id === selectedCountryId) ??
      COUNTRY_PROFILES[0],
    [selectedCountryId]
  );

  const currentSpec = useMemo(() => {
    if (!currentCountry.verified) return null;
    return currentCountry.specs[selectedCategory] ?? null;
  }, [currentCountry, selectedCategory]);

  const loadPortraitFromUrl = useCallback(
    (url: string, suggestedClothing?: ClothingConfig['type']) => {
      setErrorMessage(null);
      setStatusNotice(null);
      setIsAnalyzing(true);
      setSourceUrl(url);

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = async () => {
        try {
          setSourceImage(img);
          if (suggestedClothing) {
            setClothing((prev) => ({ ...prev, type: suggestedClothing }));
          }
          const visionRes = await analyzePortraitImage(img);
          setAnalysis(visionRes);
        } catch {
          setErrorMessage('ছবি বিশ্লেষণে সমস্যা হয়েছে। অনুগ্রহ করে স্পষ্ট সামনের দিকের ছবি দিন।');
        } finally {
          setIsAnalyzing(false);
        }
      };
      img.onerror = () => {
        setIsAnalyzing(false);
        setErrorMessage('ছবি লোড করা যায়নি। সঠিক JPG বা PNG ফাইল ব্যবহার করুন।');
      };
      img.src = url;
    },
    []
  );

  useEffect(() => {
    loadPortraitFromUrl(
      SAMPLE_PORTRAITS[0].url,
      SAMPLE_PORTRAITS[0].defaultClothingType
    );
  }, [loadPortraitFromUrl]);

  const runComposition = useCallback(() => {
    if (!sourceImage || !analysis || !currentSpec) {
      setPreviewDataUrl(null);
      setFraming(null);
      latestCanvasRef.current = null;
      return;
    }

    setIsComposing(true);
    try {
      const { canvas, framing: computedFraming } = composeOfficialPhoto(
        sourceImage,
        analysis,
        currentSpec,
        clothing
      );
      latestCanvasRef.current = canvas;
      setFraming(computedFraming);
      setPreviewDataUrl(canvas.toDataURL('image/png'));
    } catch {
      setErrorMessage('ছবি প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setIsComposing(false);
    }
  }, [sourceImage, analysis, currentSpec, clothing]);

  useEffect(() => {
    runComposition();
  }, [runComposition]);

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMessage('শুধুমাত্র JPG, PNG অথবা WebP ফরম্যাটের ছবি আপলোড করুন।');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage('ছবির আকার ১৫ মেগাবাইটের কম হতে হবে।');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    loadPortraitFromUrl(objectUrl);
  };

  const handleInputFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileSelected(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelected(e.dataTransfer.files?.[0]);
  };

  const handleGenerateClick = () => {
    if (!sourceImage) {
      setErrorMessage('প্রথমে একটি ছবি আপলোড করুন অথবা নমুনা ছবি বেছে নিন।');
      return;
    }
    if (!currentCountry.verified || !currentSpec) {
      setErrorMessage('নির্বাচিত দেশের সরকারি মাপ যাচাইকৃত নয়।');
      return;
    }
    runComposition();
    setStatusNotice('সরকারি মাপ ও পোশাক অনুযায়ী ছবি প্রস্তুত হয়েছে।');
    const previewEl = document.getElementById('preview-stage-anchor');
    if (previewEl && window.innerWidth < 1024) {
      previewEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const triggerDownload = (
    canvas: HTMLCanvasElement,
    filename: string,
    mime: 'image/png' | 'image/jpeg'
  ) => {
    const dataUrl = canvas.toDataURL(mime, mime === 'image/jpeg' ? 0.96 : 1);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSingle = (format: 'png' | 'jpeg') => {
    if (!latestCanvasRef.current || !currentSpec) return;
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const filename = `${currentCountry.id}-${selectedCategory}-${currentSpec.widthMm}x${currentSpec.heightMm}mm.${ext}`;
    triggerDownload(latestCanvasRef.current, filename, mime);
    setStatusNotice(`ছবি (${ext.toUpperCase()}) ডাউনলোড শুরু হয়েছে।`);
  };

  const handleDownloadPrintSheet = (sheetType: '4r' | 'a4') => {
    if (!latestCanvasRef.current || !currentSpec) return;
    const { canvas, copiesCount } = composePrintSheet(
      latestCanvasRef.current,
      currentSpec,
      sheetType
    );
    const filename = `${currentCountry.id}-${selectedCategory}-${sheetType}-${copiesCount}copies.jpg`;
    triggerDownload(canvas, filename, 'image/jpeg');
    setStatusNotice(`${sheetType.toUpperCase()} প্রিন্ট শিট (${copiesCount} কপি) ডাউনলোড শুরু হয়েছে।`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Compact Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <h1 className="text-base sm:text-lg font-display font-bold text-slate-900 whitespace-nowrap truncate">
            পাসপোর্ট ও ভিসা ফটো স্টুডিও
          </h1>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs sm:text-sm font-semibold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>ছবি আপলোড করুন</span>
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputFileChange}
        className="sr-only"
        aria-label="ছবি আপলোড করুন"
      />

      {/* Compact Single-Screen 6-Step Studio */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs sm:text-sm text-red-900 flex items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold text-red-800 hover:underline shrink-0"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            className="rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs sm:text-sm text-teal-900 flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <Check className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              {statusNotice}
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-xs font-semibold text-teal-800 hover:underline shrink-0"
            >
              ঠিক আছে
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Steps 1 to 5 */}
          <div className="lg:col-span-6 space-y-4">
            {/* Step 1: ছবি আপলোড করুন */}
            <section
              aria-labelledby="upload-heading"
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
            >
              <h2
                id="upload-heading"
                className="text-sm font-semibold text-slate-900"
              >
                ১. ছবি আপলোড করুন
              </h2>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-lg border-2 border-dashed p-4 text-center transition-colors ${
                  isDragging
                    ? 'border-teal-600 bg-teal-50/70'
                    : 'border-slate-300 bg-slate-50/70 hover:border-teal-600'
                }`}
              >
                <ImagePlus
                  className="w-6 h-6 text-teal-700 mx-auto mb-1.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm font-medium text-slate-800">
                  ছবি এখানে দিন অথবা ক্লিক করে ফাইল বেছে নিন
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  JPG, PNG বা WebP · মুখ সোজা ও পরিষ্কার আলোয় তোলা
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_PORTRAITS.map((sample) => {
                  const active = sourceUrl === sample.url;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() =>
                        loadPortraitFromUrl(sample.url, sample.defaultClothingType)
                      }
                      className={`flex items-center gap-2.5 p-1.5 rounded-lg border text-left transition-colors min-h-[44px] ${
                        active
                          ? 'border-teal-700 bg-teal-50/70 text-teal-950'
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                      }`}
                    >
                      <img
                        src={sample.url}
                        alt={sample.labelBn}
                        referrerPolicy="no-referrer"
                        className="w-8 h-10 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <span className="text-xs font-medium truncate">
                        {sample.labelBn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Steps 2 & 3: দেশের নাম ও ছবির ধরন */}
            <CountrySelectorPanel
              selectedCountryId={selectedCountryId}
              selectedCategory={selectedCategory}
              onSelectCountry={setSelectedCountryId}
              onSelectCategory={setSelectedCategory}
              currentCountry={currentCountry}
              currentSpec={currentSpec}
            />

            {/* Step 4: পোশাক কাস্টমাইজ করুন (ONLY 4 options) */}
            <ClothingCustomizer
              clothing={clothing}
              onChange={setClothing}
              currentSpec={currentSpec}
            />

            {/* Step 5: ছবি তৈরি করুন */}
            <button
              type="button"
              onClick={handleGenerateClick}
              disabled={isAnalyzing || !currentCountry.verified || !currentSpec}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm sm:text-base font-semibold hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isAnalyzing ? 'বিশ্লেষণ চলছে...' : '৫. ছবি তৈরি করুন'}
              </span>
            </button>
          </div>

          {/* Right Column: Live Preview & Step 6 Download */}
          <div
            id="preview-stage-anchor"
            className="lg:col-span-6 lg:sticky lg:top-6 space-y-4"
          >
            <PhotoPreviewStage
              previewDataUrl={previewDataUrl}
              isProcessing={isAnalyzing || isComposing}
              hasSourceImage={Boolean(sourceImage)}
              currentCountry={currentCountry}
              currentSpec={currentSpec}
              framing={framing}
              onDownloadSingle={handleDownloadSingle}
              onDownloadPrintSheet={handleDownloadPrintSheet}
            />

            {/* Honest Free API & Face Identity Preservation Notice */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
              <Info
                className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold text-slate-800">
                  ১০০% বিনামূল্যে প্রসেসিং ও আসল চেহারা সুরক্ষা
                </p>
                <p>
                  আপনার আসল মুখমণ্ডল, চোখ, চুল ও ত্বকের স্বাভাবিক টেক্সচার হুবহু অপরিবর্তিত রাখা হয়। কোনো পেইড ক্লাউড এপিআই বা বিলিং ছাড়াই সম্পূর্ণ কাজ আপনার ব্রাউজারে সম্পন্ন হয়।
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 mt-4">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center text-xs text-slate-500">
          পাসপোর্ট ও ভিসা ফটো স্টুডিও · সম্পূর্ণ বাংলায় স্বয়ংক্রিয় সরকারি মাপ ও বিনামূল্যে ব্রাউজার প্রসেসিং
        </div>
      </footer>
    </div>
  );
}
