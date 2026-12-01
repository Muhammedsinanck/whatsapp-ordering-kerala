import type { SupportedLanguage } from './i18n';

const en = {
  search: 'Search products',
  all: 'All',
  empty: 'No products found',
  trySearch: 'Try another search or category.',
  powered: 'Powered by',
  test: 'Test store preview',
  storeLanguage: 'Store language',
  editStore: 'Edit Store',
  sellerBarNote: 'Owner Mode · Update prices, items or settings',
  signInToEdit: 'Owner Sign In'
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
    editStore: 'സ്റ്റോർ എഡിറ്റ് ചെയ്യൂ',
    sellerBarNote: 'ഉടമ മോഡ് · ഉൽപ്പന്നങ്ങളും വിലയും വിവരങ്ങളും മാറ്റാം',
    signInToEdit: 'ഉടമ ലോഗിൻ'
  },
  hi: {
    search: 'प्रोडक्ट खोजें',
    all: 'सभी',
    empty: 'कोई प्रोडक्ट नहीं मिला',
    trySearch: 'दूसरा शब्द या श्रेणी चुनें।',
    powered: 'से संचालित',
    test: 'टेस्ट स्टोर का प्रीव्यू',
    storeLanguage: 'दुकान की भाषा',
    editStore: 'स्टोर एडिट करें',
    sellerBarNote: 'ओनर मोड · आइटम, कीमतें और सेटिंग्स बदलें',
    signInToEdit: 'ओनर लॉगिन'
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
    sellerBarNote: 'وضع المالك · عدّل المنتجات والأسعار والإعدادات',
    signInToEdit: 'دخول المالك'
  }
};
