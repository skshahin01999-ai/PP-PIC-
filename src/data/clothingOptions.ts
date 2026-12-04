import {
  ClothingColorId,
  ClothingDesignId,
  ClothingTypeId,
} from '../types/photo';

export interface ClothingTypeOption {
  id: ClothingTypeId;
  labelBn: string;
  descBn: string;
}

export interface ClothingColorOption {
  id: ClothingColorId;
  labelBn: string;
  hex: string;
  secondaryHex: string;
  isLight: boolean;
}

export interface ClothingDesignOption {
  id: ClothingDesignId;
  labelBn: string;
}

export const CLOTHING_TYPE_OPTIONS: ClothingTypeOption[] = [
  {
    id: 'original',
    labelBn: 'আসল পোশাক রাখুন',
    descBn: 'ছবিতে থাকা পোশাকই রাখবে',
  },
  {
    id: 'suit_tie',
    labelBn: 'ফর্মাল স্যুট ও টাই',
    descBn: 'অফিসিয়াল ব্লেজার, শার্ট ও টাই',
  },
  {
    id: 'blazer_shirt',
    labelBn: 'ব্লেজার ও শার্ট',
    descBn: 'টাই ছাড়া মার্জিত ব্লেজার ও শার্ট',
  },
  {
    id: 'collared_shirt',
    labelBn: 'ফর্মাল কলার শার্ট',
    descBn: 'পরিপাটি বাটন-আপ কলার শার্ট',
  },
  {
    id: 'panjabi',
    labelBn: 'মার্জিত পাঞ্জাবি',
    descBn: 'ব্যান্ড কলার ঐতিহ্যবাহী পাঞ্জাবি',
  },
  {
    id: 'saree',
    labelBn: 'ফর্মাল শাড়ি ও ব্লাউজ',
    descBn: 'শালীন আঁচলসহ ক্লাসিক শাড়ি',
  },
  {
    id: 'salwar_kameez',
    labelBn: 'সালোয়ার কামিজ ও ওড়না',
    descBn: 'ফর্মাল গলার ডিজাইন ও ওড়না',
  },
  {
    id: 'hijab_modest',
    labelBn: 'হিজাব ও শালীন পোশাক',
    descBn: 'মুখমণ্ডল স্পষ্ট রেখে শালীন পরিধান',
  },
];

export const CLOTHING_COLOR_OPTIONS: ClothingColorOption[] = [
  {
    id: 'navy',
    labelBn: 'গাঢ় নেভি ব্লু',
    hex: '#172554',
    secondaryHex: '#0F172A',
    isLight: false,
  },
  {
    id: 'charcoal',
    labelBn: 'চারকোল ধূসর',
    hex: '#334155',
    secondaryHex: '#1E293B',
    isLight: false,
  },
  {
    id: 'black',
    labelBn: 'ক্লাসিক কালো',
    hex: '#18181B',
    secondaryHex: '#09090B',
    isLight: false,
  },
  {
    id: 'royal_blue',
    labelBn: 'রয়্যাল নীল',
    hex: '#1D4ED8',
    secondaryHex: '#1E3A8A',
    isLight: false,
  },
  {
    id: 'sky_blue',
    labelBn: 'হালকা আকাশী',
    hex: '#60A5FA',
    secondaryHex: '#2563EB',
    isLight: true,
  },
  {
    id: 'maroon',
    labelBn: 'গাঢ় মেরুন',
    hex: '#7F1D1D',
    secondaryHex: '#450A0A',
    isLight: false,
  },
  {
    id: 'red',
    labelBn: 'লাল',
    hex: '#B91C1C',
    secondaryHex: '#7F1D1D',
    isLight: false,
  },
  {
    id: 'brown',
    labelBn: 'বাদামি',
    hex: '#6D3B24',
    secondaryHex: '#432213',
    isLight: false,
  },
  {
    id: 'emerald_dark',
    labelBn: 'গাঢ় সবুজ',
    hex: '#064E3B',
    secondaryHex: '#022C22',
    isLight: false,
  },
  {
    id: 'cream',
    labelBn: 'ক্রিম / অফ-হোয়াইট',
    hex: '#E7E5E4',
    secondaryHex: '#D6D3D1',
    isLight: true,
  },
  {
    id: 'white',
    labelBn: 'সাদা',
    hex: '#F8FAFC',
    secondaryHex: '#E2E8F0',
    isLight: true,
  },
];

export const CLOTHING_DESIGN_OPTIONS: ClothingDesignOption[] = [
  { id: 'solid', labelBn: 'সলিড (এক রঙা)' },
  { id: 'check_pattern', labelBn: 'ফর্মাল চেক ডিজাইন' },
  { id: 'pinstripe', labelBn: 'সূক্ষ্ম পিনস্ট্রাইপ' },
  { id: 'textured', labelBn: 'ম্যাটেরিয়াল টেক্সচার্ড' },
  { id: 'classic_collar', labelBn: 'ক্লাসিক পয়েন্ট কলার' },
  { id: 'mandarin_collar', labelBn: 'ব্যান্ড / ম্যান্ডারিন কলার' },
];
