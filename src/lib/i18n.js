import { moreEn, moreBn } from './i18n-more';

// All text in English and Bangla. Used by server pages AND browser components.
// Usage: t(lang, 'takenOf', { taken: 2, total: 3 })  ->  "2 of 3 taken" / "৩টির মধ্যে ২টি খাওয়া হয়েছে"

const en = {
  familyToday: 'Family today',
  needsAttention: 'Needs attention',
  everyone: 'Everyone',
  takenOf: '{taken} of {total} taken',
  noMedsToday: 'No medicines today',
  runningOut: 'Running out',
  stockLine: '{days} days left ({stock} units)',
  missedCount: '{n} missed',
  nextAt: 'Next {time}',
  scan: 'Scan prescription',
  addMedicine: 'Add medicine',
  addMember: 'Add member',
  disclaimer: 'MedFam helps you remember. It does not replace a doctor or pharmacist.',
  loading: 'Loading',
  // status
  taken: 'Taken',
  done: 'All done',
  skipped: 'Skipped',
  missed: 'Missed',
  due: 'Due now',
  upcoming: 'Upcoming',
  none: 'No medicines',
  // dose page
  back: 'Back',
  readAloud: 'Read aloud',
  iTookIt: 'I took it',
  later: 'Later',
  skip: 'Skip',
  saving: 'Saving…',
  markedTaken: 'Marked as taken',
  markedSkipped: 'Marked as skipped',
  atTime: 'at {time}',
  backToFamily: 'Back to family',
  undo: 'Undo (pressed by mistake)',
  undoing: 'Undoing…',
  notToday: 'This medicine is not scheduled for today.',
  laterNote: "Okay. We'll remind you again at {time}.",
  // medicine words
  tablet: 'tablet',
  tablets: 'tablets',
  capsule: 'capsule',
  capsules: 'capsules',
  syrup: 'spoon of syrup',
  syrups: 'spoons of syrup',
  injection: 'injection',
  injections: 'injections',
  drops: 'drops',
  after_meal: 'After meal',
  before_meal: 'Before meal',
  anytime: 'Any time',
  // header
  reminders: 'Reminders',
  skipToContent: 'Skip to main content',
  switchLang: 'বাংলা',
  switchLangLabel: 'Switch to Bangla',
};

const bn = {
  familyToday: 'আজ পরিবারের ওষুধ',
  needsAttention: 'এখনই দেখুন',
  everyone: 'সবাই',
  takenOf: '{total}টির মধ্যে {taken}টি খাওয়া হয়েছে',
  noMedsToday: 'আজ কোনো ওষুধ নেই',
  runningOut: 'ফুরিয়ে যাচ্ছে',
  stockLine: 'আর {days} দিন চলবে ({stock}টি আছে)',
  missedCount: '{n}টি বাদ পড়েছে',
  nextAt: 'পরের ডোজ {time}',
  scan: 'প্রেসক্রিপশন স্ক্যান করুন',
  addMedicine: 'ওষুধ যোগ করুন',
  addMember: 'সদস্য যোগ করুন',
  disclaimer: 'মেডফ্যাম শুধু মনে করিয়ে দেয়। এটি ডাক্তার বা ফার্মাসিস্টের বিকল্প নয়।',
  loading: 'লোড হচ্ছে',
  taken: 'খাওয়া হয়েছে',
  done: 'সব খাওয়া হয়েছে',
  skipped: 'বাদ দেওয়া হয়েছে',
  missed: 'বাদ পড়েছে',
  due: 'এখন খাওয়ার সময়',
  upcoming: 'পরে',
  none: 'কোনো ওষুধ নেই',
  back: 'ফিরে যান',
  readAloud: 'পড়ে শোনান',
  iTookIt: 'খেয়েছি',
  later: 'পরে',
  skip: 'বাদ দিন',
  saving: 'সংরক্ষণ হচ্ছে…',
  markedTaken: 'খাওয়া হয়েছে হিসেবে লেখা হলো',
  markedSkipped: 'বাদ দেওয়া হিসেবে লেখা হলো',
  atTime: '{time}-এ',
  backToFamily: 'পরিবারের পাতায় ফিরুন',
  undo: 'ফেরত নিন (ভুল করে চাপলে)',
  undoing: 'ফেরত নেওয়া হচ্ছে…',
  notToday: 'আজ এই ওষুধ খাওয়ার কথা নয়।',
  laterNote: 'ঠিক আছে। {time}-এ আবার মনে করিয়ে দেব।',
  tablet: 'টি ট্যাবলেট',
  tablets: 'টি ট্যাবলেট',
  capsule: 'টি ক্যাপসুল',
  capsules: 'টি ক্যাপসুল',
  syrup: ' চামচ সিরাপ',
  syrups: ' চামচ সিরাপ',
  injection: 'টি ইনজেকশন',
  injections: 'টি ইনজেকশন',
  drops: ' ফোঁটা',
  after_meal: 'খাবারের পরে',
  before_meal: 'খাবারের আগে',
  anytime: 'যেকোনো সময়',
  reminders: 'রিমাইন্ডার',
  skipToContent: 'মূল অংশে যান',
  switchLang: 'English',
  switchLangLabel: 'ইংরেজিতে দেখুন',
};

const DICT = { en: { ...en, ...moreEn }, bn: { ...bn, ...moreBn } };
export const LANGS = ['en', 'bn'];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
export function bnDigits(value) {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[d]);
}

// Translate a key, fill in {placeholders}. Numbers become Bangla digits in Bangla.
export function t(lang, key, vars = {}) {
  let text = DICT[lang]?.[key] ?? DICT.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, lang === 'bn' && typeof v === 'number' ? bnDigits(v) : v);
  }
  return text;
}

// '14:30' -> '2:30 pm' (en)  /  'দুপুর ২:৩০' (bn)
export function formatTime(lang, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, '0');
  if (lang !== 'bn') return `${h12}:${mm} ${h >= 12 ? 'pm' : 'am'}`;
  // How people in Bangladesh say the time of day
  const part = h >= 4 && h < 6 ? 'ভোর' : h < 12 && h >= 6 ? 'সকাল' : h >= 12 && h < 15 ? 'দুপুর' : h >= 15 && h < 18 ? 'বিকাল' : h >= 18 && h < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${part} ${bnDigits(`${h12}:${mm}`)}`;
}

// "1 tablet" / "১টি ট্যাবলেট"
export function formatAmount(lang, dose, form) {
  const n = Number(dose);
  const num = n % 1 === 0 ? String(n) : n.toFixed(1);
  const key = n > 1 ? `${form}s` : form;
  if (lang === 'bn') return `${bnDigits(num)}${t('bn', key)}`;
  return `${num} ${t('en', form === 'drops' ? 'drops' : key)}`;
}

export function formatDate(lang, date = new Date()) {
  return date.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

// Plain medicine type name: "Tablet" / "ট্যাবলেট"
export const formName = (lang, form) => t(lang, `f_${form}`);
// Role name: "caregiver" / "দেখাশোনাকারী"
export const roleName = (lang, role) => t(lang, `role_${role}`);
// Numbers in Bangla digits when the page is in Bangla
export const num = (lang, n) => (lang === 'bn' ? bnDigits(n) : String(n));
