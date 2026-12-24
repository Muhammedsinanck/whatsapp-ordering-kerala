export type SupportedLanguage = 'en' | 'ml' | 'hi' | 'ar';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  flag: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr', flag: '🇬🇧' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr', flag: '🌴' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', flag: '🇮🇳' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', flag: '🇦🇪' }
];

export const TRANSLATIONS = {
  en: {
    // Navigation & Common
    appName: 'KadaLink',
    tagline: 'Instant WhatsApp Stores',
    builtFor: 'Free to start · 2-minute setup',
    heroTitlePrefix: 'Create Your Own Website. ',
    heroTitleHighlight: 'Get Orders Automatically on WhatsApp.',
    zeroCostBadge: 'Zero Cost',
    zeroCostHighlight: 'No coding needed',
    heroSubtitle:
      'Add your products and photos once — customers pick items on your website and their complete order lands automatically in your WhatsApp.',
    createStoreCta: 'Create your website',
    sellerLogin: 'Seller login',
    seeYourStores: 'See your stores',
    myStores: 'My Stores',
    exploreDemos: 'See themes',
    demoStoresTitle: 'Themes',
    demoStoresSubtitle:
      'Pick a theme below to preview live colors and see how customers order in seconds.',
    permanentLinkFeature: 'Create a permanent reserved website for your business',
    zeroCustomerLogin: 'Zero customer login needed',
    directWhatsAppOrders: 'Direct 1-click WhatsApp orders',
    howItWorks: 'How it works',
    how3Steps: 'From setup to WhatsApp order in 3 steps',
    howStep1Title: 'Create your website',
    howStep1Desc: 'Pick your store name, upload product photos, and set your prices in minutes.',
    howStep2Title: 'Share your link',
    howStep2Desc: 'Put your website URL in your Instagram bio, WhatsApp status, or chats.',
    howStep3Title: 'Receive auto WhatsApp orders',
    howStep3Desc: 'Customers order on your website — item list, total, and address arrive on WhatsApp.',
    templates: 'Themes',

    // Storefront & Cart
    chatOnWhatsApp: 'Chat on WhatsApp',
    viewCart: 'View Cart',
    itemsInCart: 'items in cart',
    addToCart: 'Add to Cart',
    soldOut: 'Sold Out',
    freeDelivery: 'FREE Delivery',
    flatDelivery: 'Flat delivery',
    deliveryToConfirm: 'Delivery to be confirmed in WhatsApp',
    orderTotal: 'Order Total',
    customerNameLabel: 'Your Name',
    customerNamePlaceholder: 'e.g. Rahul Sharma',
    phoneLabel: 'WhatsApp Contact',
    useSameNumber: 'Use the number I am messaging from',
    useDifferentNumber: 'Use a different contact number',
    deliveryAddressLabel: 'Delivery Street Address',
    deliveryAddressPlaceholder: 'House / Building, Street, Area, City',
    placeOrderOnWhatsApp: 'Place Order on WhatsApp',
    orderSummary: 'Order Summary',
    emptyCart: 'Your cart is empty',
    startShopping: 'Browse products to add',

    // Onboarding
    stepLangTitle: 'Which language would you like to use?',
    stepLangSubtitle: 'Choose your preferred language for managing your store',
    stepPhoneTitle: 'What is your business WhatsApp number?',
    stepPhoneSubtitle: 'Customer orders and chat inquiries will be sent directly to this WhatsApp number',
    stepStoreNameTitle: 'What is your store called?',
    stepStoreNameSubtitle: 'Pick a unique name for your business brand',
    stepCategoryTitle: 'What type of products do you sell?',
    stepCategorySubtitle: 'Select a theme and starter catalog matching your specialty',
    stepProductTitle: 'Add your first products',
    stepProductSubtitle: 'Start with at least one product. You can easily add more later.',
    stepPublishTitle: 'Preview & Launch Your Store',
    stepPublishSubtitle: 'Your permanent store web link will be reserved immediately upon publishing',
    publishBtn: 'Publish My Store Now',
    takePhoto: 'Take photo with camera',
    chooseGallery: 'Choose from gallery',
    next: 'Next',
    back: 'Back',
    saving: 'Saving...'
  },
  ml: {
    // Malayalam
    appName: 'KadaLink',
    tagline: 'ഇൻസ്റ്റന്റ് വാട്സാപ്പ് സ്റ്റോറുകൾ',
    builtFor: 'സൗജന്യമായി 2 മിനിറ്റിൽ തുടങ്ങാം',
    heroTitlePrefix: 'സ്വന്തം വെബ്സൈറ്റ് നിർമ്മിക്കൂ. ',
    heroTitleHighlight: 'ഓർഡറുകൾ നേരിട്ട് വാട്സാപ്പിൽ നേടൂ.',
    zeroCostBadge: 'ചെലവില്ല',
    zeroCostHighlight: 'കോഡിംഗ് ആവശ്യമില്ല',
    heroSubtitle:
      'ഉൽപ്പന്നങ്ങളും ഫോട്ടോയും ഒരിക്കൽ ചേർത്താൽ മതി — ഉപഭോക്താക്കൾ വെബ്സൈറ്റിലൂടെ ഓർഡർ ചെയ്യും, ഓർഡർ തനിയെ വാട്സാപ്പിലെത്തും.',
    createStoreCta: 'വെബ്സൈറ്റ് നിർമ്മിക്കൂ',
    sellerLogin: 'ലോഗിൻ',
    seeYourStores: 'നിങ്ങളുടെ സ്റ്റോറുകൾ കാണുക',
    myStores: 'എന്റെ സ്റ്റോറുകൾ',
    exploreDemos: 'തീമുകൾ കാണൂ',
    demoStoresTitle: 'തീമുകൾ',
    demoStoresSubtitle:
      'ഓരോ തീമും തിരഞ്ഞെടുത്ത് ഉപഭോക്താക്കൾ എങ്ങനെ ഓർഡർ ചെയ്യുന്നു എന്ന് കാണൂ.',
    permanentLinkFeature: 'നിങ്ങളുടെ ബിസിനസ്സിനായി ഒരു സ്ഥിര വെബ്സൈറ്റ് ലിങ്ക് സ്വന്തമാക്കൂ',
    zeroCustomerLogin: 'ഉപഭോക്താക്കൾക്ക് ലോഗിൻ ആവശ്യമില്ല',
    directWhatsAppOrders: 'നേരിട്ട് വാട്സാപ്പ് ഓർഡറുകൾ',
    howItWorks: 'പ്രവർത്തനം എങ്ങനെ',
    how3Steps: 'വെബ്സൈറ്റ് മുതൽ വാട്സാപ്പ് ഓർഡർ വരെ 3 ഘട്ടങ്ങൾ',
    howStep1Title: 'വെബ്സൈറ്റ് നിർമ്മിക്കൂ',
    howStep1Desc: 'മിനിറ്റുകൾക്കുള്ളിൽ സ്റ്റോർ പേരും ഫോട്ടോകളും വിലയും ചേർക്കൂ.',
    howStep2Title: 'ലിങ്ക് ഷെയർ ചെയ്യൂ',
    howStep2Desc: 'ഇൻസ്റ്റാഗ്രാം ബയോയിലും വാട്സാപ്പ് സ്റ്റാറ്റസിലും നിങ്ങളുടെ ലിങ്ക് നൽകൂ.',
    howStep3Title: 'വാട്സാപ്പ് ഓർഡർ നേടൂ',
    howStep3Desc: 'ഉപഭോക്താവ് വെബ്സൈറ്റിൽ ഓർഡർ നൽകുമ്പോൾ വിവരങ്ങൾ വാട്സാപ്പിലെത്തും.',
    templates: 'തീമുകൾ',

    // Storefront & Cart
    chatOnWhatsApp: 'വാട്സാപ്പിൽ സംസാരിക്കാം',
    viewCart: 'കാർട്ട് കാണുക',
    itemsInCart: 'ഉൽപ്പന്നങ്ങൾ കാർട്ടിലുണ്ട്',
    addToCart: 'കാർട്ടിലേക്ക് ചേർക്കൂ',
    soldOut: 'തീർന്നുപോയി',
    freeDelivery: 'സൗജന്യ ഡെലിവറി',
    flatDelivery: 'ഡെലിവറി നിരക്ക്',
    deliveryToConfirm: 'ഡെലിവറി ചാർജ് വാട്സാപ്പിൽ സ്ഥിരീകരിക്കും',
    orderTotal: 'ആകെ തുക',
    customerNameLabel: 'നിങ്ങളുടെ പേര്',
    customerNamePlaceholder: 'ഉദാ: രാഹുൽ',
    phoneLabel: 'വാട്സാപ്പ് നമ്പർ',
    useSameNumber: 'ഞാൻ മെസ്സേജ് അയക്കുന്ന ഇതേ വാട്സാപ്പ് നമ്പർ ഉപയോഗിക്കുക',
    useDifferentNumber: 'മറ്റൊരു ഫോൺ നമ്പർ നൽകുക',
    deliveryAddressLabel: 'ഡെലിവറി വിലാസം',
    deliveryAddressPlaceholder: 'വീട്ടുപേര്, സ്ഥലം, പിൻകോഡ്',
    placeOrderOnWhatsApp: 'വാട്സാപ്പിൽ ഓർഡർ അയക്കൂ',
    orderSummary: 'ഓർഡർ വിവരങ്ങൾ',
    emptyCart: 'കാർട്ട് ശൂന്യമാണ്',
    startShopping: 'ഉൽപ്പന്നങ്ങൾ കാണുക',

    // Onboarding
    stepLangTitle: 'ഏത് ഭാഷയാണ് താങ്കൾ തിരഞ്ഞെടുക്കുന്നത്?',
    stepLangSubtitle: 'സ്റ്റോർ നിർമ്മിക്കാനും നിയന്ത്രിക്കാനും സൗകര്യപ്രദമായ ഭാഷ തിരഞ്ഞെടുക്കൂ',
    stepPhoneTitle: 'നിങ്ങളുടെ ബിസിനസ്സ് വാട്സാപ്പ് നമ്പർ ഏതാണ്?',
    stepPhoneSubtitle: 'ഉപഭോക്താക്കളുടെ ഓർഡറുകൾ ലഭിക്കേണ്ട വാട്സാപ്പ് നമ്പർ നൽകുക',
    stepStoreNameTitle: 'നിങ്ങളുടെ സ്റ്റോറിന്റെ പേരെന്താണ്?',
    stepStoreNameSubtitle: 'മറ്റുള്ളവർ എടുക്കാത്ത ഒരു പ്രത്യേക പേര് നൽകുക',
    stepCategoryTitle: 'താങ്കൾ എന്ത് ഉൽപ്പന്നങ്ങളാണ് വിൽക്കുന്നത്?',
    stepCategorySubtitle: 'നിങ്ങളുടെ ബിസിനസ്സിന് അനുയോജ്യമായ വിഭാഗം തിരഞ്ഞെടുക്കൂ',
    stepProductTitle: 'ആദ്യത്തെ ഉൽപ്പന്നങ്ങൾ ചേർക്കൂ',
    stepProductSubtitle: 'കുറഞ്ഞത് ഒരു ഉൽപ്പന്നം നൽകി തുടങ്ങാം, ബാക്കി പിന്നീട് ചേർക്കാം',
    stepPublishTitle: 'സ്റ്റോർ ലൈവ് ആക്കൂ',
    stepPublishSubtitle: 'പബ്ലിഷ് ചെയ്യുമ്പോൾ നിങ്ങളുടെ സ്ഥിര വെബ്സൈറ്റ് ലിങ്ക് റിസർവ്വ് ചെയ്യപ്പെടും',
    publishBtn: 'എന്റെ സ്റ്റോർ പബ്ലിഷ് ചെയ്യൂ',
    takePhoto: 'ക്യാമറ വഴി ഫോട്ടോ എടുക്കുക',
    chooseGallery: 'ഗാലറിയിൽ നിന്ന് തിരഞ്ഞെടുക്കുക',
    next: 'അടുത്തത്',
    back: 'തിരികെ',
    saving: 'സേവ് ചെയ്യുന്നു...'
  },
  hi: {
    // Hindi
    appName: 'KadaLink',
    tagline: 'इंस्टेंट व्हाट्सएप स्टोर्स',
    builtFor: '2 मिनट में मुफ़्त शुरू करें',
    heroTitlePrefix: 'अपनी वेबसाइट बनाएं। ',
    heroTitleHighlight: 'WhatsApp पर अपने-आप ऑर्डर पाएं।',
    zeroCostBadge: 'शून्य शुल्क',
    zeroCostHighlight: 'बिना कोडिंग के',
    heroSubtitle:
      'एक बार अपने प्रोडक्ट्स और फ़ोटो जोड़ें — ग्राहक वेबसाइट से ऑर्डर करेंगे और पूरा ऑर्डर सीधा WhatsApp पर आएगा।',
    createStoreCta: 'अपनी वेबसाइट बनाएं',
    sellerLogin: 'लॉग इन',
    seeYourStores: 'अपने स्टोर्स देखें',
    myStores: 'मेरे स्टोर्स',
    exploreDemos: 'थीम्स देखें',
    demoStoresTitle: 'थीम्स',
    demoStoresSubtitle:
      'अपनी पसंद की थीम चुनें और देखें कि ग्राहक ऑर्डर कैसे करते हैं।',
    permanentLinkFeature: 'अपने व्यवसाय के लिए स्थायी वेबसाइट लिंक पाएं',
    zeroCustomerLogin: 'ग्राहकों के लिए किसी लॉगिन की आवश्यकता नहीं',
    directWhatsAppOrders: 'सीधे व्हाट्सएप ऑर्डर्स',
    howItWorks: 'यह कैसे काम करता है',
    how3Steps: 'वेबसाइट से WhatsApp ऑर्डर तक 3 आसान चरण',
    howStep1Title: 'अपनी वेबसाइट बनाएं',
    howStep1Desc: 'कुछ मिनटों में स्टोर का नाम, फ़ोटो और कीमतें जोड़ें।',
    howStep2Title: 'अपना लिंक शेयर करें',
    howStep2Desc: 'इंस्टाग्राम बायो, WhatsApp स्टेटस या चैट पर लिंक साझा करें।',
    howStep3Title: 'ऑटो WhatsApp ऑर्डर पाएं',
    howStep3Desc: 'ग्राहक वेबसाइट पर चुनते हैं और सीधा ऑर्डर मैसेज WhatsApp पर आता है।',
    templates: 'थीम्स',

    // Storefront & Cart
    chatOnWhatsApp: 'व्हाट्सएप पर बात करें',
    viewCart: 'कार्ट देखें',
    itemsInCart: 'आइटम कार्ट में हैं',
    addToCart: 'कार्ट में जोड़ें',
    soldOut: 'स्टॉक खत्म',
    freeDelivery: 'मुफ्त डिलीवरी',
    flatDelivery: 'डिलीवरी शुल्क',
    deliveryToConfirm: 'डिलीवरी शुल्क व्हाट्सएप पर तय होगा',
    orderTotal: 'कुल राशि',
    customerNameLabel: 'आपका नाम',
    customerNamePlaceholder: 'उदा. राहुल शर्मा',
    phoneLabel: 'व्हाट्सएप नंबर',
    useSameNumber: 'उसी नंबर का उपयोग करें जिससे मैं मैसेज कर रहा हूँ',
    useDifferentNumber: 'दूसरा संपर्क नंबर दर्ज करें',
    deliveryAddressLabel: 'डिलीवरी का पता',
    deliveryAddressPlaceholder: 'मकान / फ्लैट नंबर, सड़क, शहर, पिन कोड',
    placeOrderOnWhatsApp: 'व्हाट्सएप पर ऑर्डर भेजें',
    orderSummary: 'ऑर्डर का विवरण',
    emptyCart: 'आपकी कार्ट खाली है',
    startShopping: 'उत्पाद देखें',

    // Onboarding
    stepLangTitle: 'आप कौन सी भाषा चुनना चाहते हैं?',
    stepLangSubtitle: 'स्टोर बनाने और प्रबंधित करने के लिए अपनी पसंदीदा भाषा चुनें',
    stepPhoneTitle: 'आपका व्यावसायिक व्हाट्सएप नंबर क्या है?',
    stepPhoneSubtitle: 'ग्राहकों के सभी ऑर्डर्स इसी व्हाट्सएप नंबर पर भेजे जाएंगे',
    stepStoreNameTitle: 'आपके स्टोर का क्या नाम है?',
    stepStoreNameSubtitle: 'अपने व्यवसाय के लिए एक अनोखा नाम चुनें',
    stepCategoryTitle: 'आप किस प्रकार के उत्पाद बेचते हैं?',
    stepCategorySubtitle: 'अपनी श्रेणी चुनें',
    stepProductTitle: 'अपने उत्पाद जोड़ें',
    stepProductSubtitle: 'कम से कम एक उत्पाद के साथ शुरुआत करें, बाकी बाद में जोड़ सकते हैं',
    stepPublishTitle: 'अपना स्टोर लाइव करें',
    stepPublishSubtitle: 'पब्लिश होते ही आपका परमानेंट वेब लिंक एक्टिव हो जाएगा',
    publishBtn: 'मेरा स्टोर लाइव करें',
    takePhoto: 'कैमरे से फोटो लें',
    chooseGallery: 'गैलरी से चुनें',
    next: 'आगे बढ़ें',
    back: 'पीछे जाएं',
    saving: 'सहेज रहे हैं...'
  },
  ar: {
    // Arabic (RTL)
    appName: 'KadaLink',
    tagline: 'متاجر واتساب فورية',
    builtFor: 'ابدأ مجاناً خلال دقيقتين',
    heroTitlePrefix: 'أنشئ موقعك الإلكتروني. ',
    heroTitleHighlight: 'استلم الطلبات تلقائياً عبر واتساب.',
    zeroCostBadge: 'مجاناً',
    zeroCostHighlight: 'بدون أي برمجة',
    heroSubtitle:
      'أضف منتجاتك وصورها مرة واحدة — يطلب العملاء من موقعك وتصلك الطلبات تلقائياً في محادثة واتساب.',
    createStoreCta: 'أنشئ موقعك الآن',
    sellerLogin: 'دخول البائع',
    seeYourStores: 'عرض متاجرك',
    myStores: 'متاجري',
    exploreDemos: 'عرض القوالب',
    demoStoresTitle: 'القوالب',
    demoStoresSubtitle:
      'اختر القالب وشاهد مباشرة كيف يتصفح العملاء ويطلبون عبر واتساب.',
    permanentLinkFeature: 'احصل على موقع إلكتروني دائم ومحجوز لنشاطك التجاري',
    zeroCustomerLogin: 'الطلب فوري دون الحاجة لتسجيل دخول العميل',
    directWhatsAppOrders: 'طلبات مباشرة بنقرة واحدة عبر واتساب',
    howItWorks: 'كيف يعمل',
    how3Steps: 'من إنشاء الموقع إلى طلب واتساب في 3 خطوات',
    howStep1Title: 'أنشئ موقعك',
    howStep1Desc: 'اختر اسم المتجر وأضف صور المنتجات وأسعارها خلال دقائق.',
    howStep2Title: 'شارك رابطك',
    howStep2Desc: 'ضع رابط موقعك في بايو إنستغرام أو حالة واتساب.',
    howStep3Title: 'استلم طلبات واتساب تلقائياً',
    howStep3Desc: 'يطلب العملاء عبر موقعك وتصلك تفاصيل الطلب مباشرة في واتساب.',
    templates: 'القوالب',

    // Storefront & Cart
    chatOnWhatsApp: 'محادثة عبر واتساب',
    viewCart: 'عرض السلة',
    itemsInCart: 'منتجات في السلة',
    addToCart: 'أضف إلى السلة',
    soldOut: 'نفدت الكمية',
    freeDelivery: 'توصيل مجاني',
    flatDelivery: 'رسوم التوصيل',
    deliveryToConfirm: 'يتم تأكيد التوصيل عبر واتساب',
    orderTotal: 'إجمالي الطلب',
    customerNameLabel: 'الاسم الكامل',
    customerNamePlaceholder: 'مثال: أحمد محمد',
    phoneLabel: 'رقم الواتساب',
    useSameNumber: 'استخدم نفس الرقم الذي أراسلكم منه',
    useDifferentNumber: 'استخدم رقم هاتف آخر',
    deliveryAddressLabel: 'عنوان التوصيل',
    deliveryAddressPlaceholder: 'المنطقة، الشارع، المبنى، المدينة',
    placeOrderOnWhatsApp: 'إرسال الطلب عبر واتساب',
    orderSummary: 'ملخص الطلب',
    emptyCart: 'سلة المشتريات فارغة',
    startShopping: 'تصفح المنتجات',

    // Onboarding
    stepLangTitle: 'ما هي اللغة التي تفضل استخدامها؟',
    stepLangSubtitle: 'اختر لغتك المفضلة لإدارة المتجر وإنشائه',
    stepPhoneTitle: 'ما هو رقم واتساب الخاص بنشاطك التجاري؟',
    stepPhoneSubtitle: 'سيتم استلام جميع طلبات واستفسارات العملاء على هذا الرقم مباشرة',
    stepStoreNameTitle: 'ما هو اسم متجرك؟',
    stepStoreNameSubtitle: 'اختر اسماً مميزاً لعلامتك التجارية',
    stepCategoryTitle: 'ما هي طبيعة المنتجات التي تبيعها؟',
    stepCategorySubtitle: 'اختر القالب والمجموعة المناسبة لمنتجاتك',
    stepProductTitle: 'أضف أول منتج إلى متجرك',
    stepProductSubtitle: 'ابدأ بمنتج واحد، ويمكنك إضافة المزيد في أي وقت',
    stepPublishTitle: 'معاينة وإطلاق المتجر',
    stepPublishSubtitle: 'سيتم حجز رابط موقعك الدائم فور النشر',
    publishBtn: 'انشر متجري الآن',
    takePhoto: 'التقط صورة بالكاميرا',
    chooseGallery: 'اختر من المعرض',
    next: 'التالي',
    back: 'رجوع',
    saving: 'جاري الحفظ...'
  }
};

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export type LocalizedDict<T> = Record<SupportedLanguage, T>;

/** Compile-time verified localized dictionary requiring all SupportedLanguage keys. */
export function defineCopy<T>(dict: LocalizedDict<T>): LocalizedDict<T> {
  return dict;
}

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return LANGUAGES.some((l) => l.code === value);
}

/** Interpolates `{var}` placeholders safely in any language's word order. */
export function formatCopy(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    key in vars ? String(vars[key]) : `{${key}}`
  );
}

export function syncDocumentLanguage(lang: SupportedLanguage): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function getSavedClientLanguage(): SupportedLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem('kadalink_lang');
    if (isSupportedLanguage(saved)) {
      return saved;
    }
  } catch {}
  return null;
}

export function getClientLanguage(): SupportedLanguage {
  return getSavedClientLanguage() ?? DEFAULT_LANGUAGE;
}

import { useEffect, useSyncExternalStore } from 'react';

let currentClientLang: SupportedLanguage = DEFAULT_LANGUAGE;
let clientLangInitialized = false;
const languageListeners = new Set<() => void>();

function notifyLanguageListeners(): void {
  for (const listener of Array.from(languageListeners)) {
    listener();
  }
}

function getLanguageClientSnapshot(): SupportedLanguage {
  if (!clientLangInitialized && typeof window !== 'undefined') {
    currentClientLang = getClientLanguage();
    clientLangInitialized = true;
    syncDocumentLanguage(currentClientLang);
  }
  return currentClientLang;
}

function getLanguageServerSnapshot(): SupportedLanguage {
  return DEFAULT_LANGUAGE;
}

export function subscribeClientLanguage(listener: () => void): () => void {
  languageListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      languageListeners.delete(listener);
    };
  }

  const handleLangChange = (e: Event) => {
    const customEvent = e as CustomEvent<SupportedLanguage>;
    const resolved = isSupportedLanguage(customEvent.detail)
      ? customEvent.detail
      : getClientLanguage();
    if (!clientLangInitialized || currentClientLang !== resolved) {
      currentClientLang = resolved;
      clientLangInitialized = true;
      syncDocumentLanguage(resolved);
      listener();
    }
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key !== 'kadalink_lang') return;
    const resolved = isSupportedLanguage(e.newValue) ? e.newValue : DEFAULT_LANGUAGE;
    if (!clientLangInitialized || currentClientLang !== resolved) {
      currentClientLang = resolved;
      clientLangInitialized = true;
      syncDocumentLanguage(resolved);
      listener();
    }
  };

  window.addEventListener('language-change', handleLangChange);
  window.addEventListener('storage', handleStorage);
  return () => {
    languageListeners.delete(listener);
    window.removeEventListener('language-change', handleLangChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export function setClientLanguage(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('kadalink_lang', lang);
  } catch {}
  currentClientLang = lang;
  clientLangInitialized = true;
  syncDocumentLanguage(lang);
  notifyLanguageListeners();
  try {
    window.dispatchEvent(new CustomEvent('language-change', { detail: lang }));
  } catch {}
}

export function useLanguage() {
  const lang = useSyncExternalStore(
    subscribeClientLanguage,
    getLanguageClientSnapshot,
    getLanguageServerSnapshot
  );

  useEffect(() => {
    syncDocumentLanguage(lang);
  }, [lang]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const currentLangConfig = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  return { lang, setLanguage: setClientLanguage, t, isRTL: currentLangConfig.dir === 'rtl' };
}

/** Zero-boilerplate hook for modular localized copy dictionaries created via `defineCopy`. */
export function useLocalizedCopy<T>(dict: LocalizedDict<T>) {
  const langState = useLanguage();
  const copy = dict[langState.lang] || dict.en;
  return { ...langState, copy };
}
