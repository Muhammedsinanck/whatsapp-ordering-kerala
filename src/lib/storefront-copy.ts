import type { SupportedLanguage } from './i18n';

const en = {
  search: 'Search products',
  all: 'All',
  empty: 'No products found',
  trySearch: 'Try another search or category.',
  powered: 'Powered by',
  test: 'Test store preview',
  storeLanguage: 'Store language',
  editStore: 'Edit Website',
  sellerBarNote: 'You own this store',
  ownThisStore: 'Own this store?',
  signInToEdit: 'Edit Store'
};

export const STOREFRONT_COPY: Record<SupportedLanguage, Record<keyof typeof en, string>> = {
  en,
  ml: {
    search: 'ഉൽപ്പന്നങ്ങൾ തിരയുക',
    all: 'എല്ലാം',
    empty: 'ഉൽപ്പന്നങ്ങൾ കണ്ടെത്തിയില്ല',
    trySearch: 'മറ്റൊരു തിരച്ചിലോ വിഭാഗമോ പരീക്ഷിക്കുക.',
    powered: 'സഹായം നൽകുന്നത്',
    test: 'പരീക്ഷണ കടയുടെ പ്രിവ്യൂ',
    storeLanguage: 'കടയുടെ ഭാഷ',
    editStore: 'വെബ്സൈറ്റ് എഡിറ്റ് ചെയ്യൂ',
    sellerBarNote: 'ഇത് നിങ്ങളുടെ കടയാണ്',
    ownThisStore: 'ഇത് നിങ്ങളുടെ കടയാണോ?',
    signInToEdit: 'സ്റ്റോർ എഡിറ്റ് ചെയ്യൂ'
  },
  hi: {
    search: 'प्रोडक्ट खोजें',
    all: 'सभी',
    empty: 'कोई प्रोडक्ट नहीं मिला',
    trySearch: 'दूसरा शब्द या श्रेणी चुनें।',
    powered: 'से संचालित',
    test: 'टेस्ट स्टोर का प्रीव्यू',
    storeLanguage: 'दुकान की भाषा',
    editStore: 'वेबसाइट एडिट करें',
    sellerBarNote: 'यह आपका स्टोर है',
    ownThisStore: 'क्या यह आपका स्टोर है?',
    signInToEdit: 'स्टोर एडिट करें'
  },
  ar: {
    search: 'ابحث عن المنتجات',
    all: 'الكل',
    empty: 'لم يتم العثور على منتجات',
    trySearch: 'جرّب بحثًا أو فئة أخرى.',
    powered: 'مدعوم من',
    test: 'معاينة المتجر التجريبي',
    storeLanguage: 'لغة المتجر',
    editStore: 'تعديل المتجر',
    sellerBarNote: 'أنت مالك هذا المتجر',
    ownThisStore: 'هل أنت صاحب المتجر؟',
    signInToEdit: 'تعديل المتجر'
  }
};
