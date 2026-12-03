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
    builtFor: 'Built for home entrepreneurs',
    heroTitlePrefix: 'Turn Your WhatsApp & Instagram Into An ',
    heroTitleHighlight: 'Instant Ordering Store',
    zeroCostBadge: 'Zero Cost',
    zeroCostHighlight: 'Start your store at zero cost',
    heroSubtitle:
      'Stop replying to "Price please DM" messages all day. Give your customers a clean permanent website link with instant WhatsApp checkout and automatic delivery calculation. Zero coding required.',
    createStoreCta: 'Create your store',
    sellerLogin: 'Seller login',
    seeYourStores: 'See your stores',
    myStores: 'My Stores',
    exploreDemos: 'Explore our demo stores',
    demoStoresTitle: 'Explore our demo stores',
    demoStoresSubtitle:
      'Tap any live store to see how customers browse, add to cart, and send structured orders directly to WhatsApp.',
    permanentLinkFeature: 'Create a permanent reserved website for your business',
    zeroCustomerLogin: 'Zero customer login needed',
    directWhatsAppOrders: 'Direct 1-click WhatsApp orders',
    howItWorks: 'How it works',
    how3Steps: 'How it works: 3 Simple Steps',
    howStep1Title: 'Create Your Website in Few Clicks',
    howStep1Desc: 'Pick your store name and add products with photos in minutes — no coding needed',
    howStep2Title: 'Share Your Website Link With Customers',
    howStep2Desc: 'Put your store link in your Instagram bio, WhatsApp status, or chats',
    howStep3Title: 'Receive Orders Through WhatsApp',
    howStep3Desc: 'Customers browse and send complete orders straight to your WhatsApp',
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
    builtFor: 'ചെറുകിട സംരംഭകർക്കായി രൂപകൽപ്പന ചെയ്തത്',
    heroTitlePrefix: 'നിങ്ങളുടെ വാട്സാപ്പും ഇൻസ്റ്റാഗ്രാമും ഒരു ',
    heroTitleHighlight: 'ഇൻസ്റ്റന്റ് ഓർഡറിംഗ് സ്റ്റോറാക്കൂ',
    zeroCostBadge: 'ചെലവില്ല',
    zeroCostHighlight: 'യാതൊരു ചെലവുമില്ലാതെ നിങ്ങളുടെ സ്റ്റോർ ആരംഭിക്കൂ',
    heroSubtitle:
      'ദിവസവും വരുന്ന "Price please DM" മെസ്സേജുകൾക്ക് മറുപടി അയച്ച് സമയം കളയേണ്ടതില്ല. ഉപഭോക്താക്കൾക്ക് ഉൽപ്പന്നങ്ങൾ കാണാനും വാട്സാപ്പിലൂടെ നേരിട്ട് ഓർഡർ ചെയ്യാനും ഒരു സ്ഥിര വെബ് ലിങ്ക് നേടൂ. കോഡിംഗ് ആവശ്യമില്ല.',
    createStoreCta: 'നിങ്ങളുടെ സ്റ്റോർ ആരംഭിക്കൂ',
    sellerLogin: 'ലോഗിൻ',
    seeYourStores: 'നിങ്ങളുടെ സ്റ്റോറുകൾ കാണുക',
    myStores: 'എന്റെ സ്റ്റോറുകൾ',
    exploreDemos: 'ഞങ്ങളുടെ ഡെമോ സ്റ്റോറുകൾ കാണൂ',
    demoStoresTitle: 'ഞങ്ങളുടെ ഡെമോ സ്റ്റോറുകൾ കാണൂ',
    demoStoresSubtitle:
      'ഉപഭോക്താക്കൾ എങ്ങനെയാണ് ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുത്ത് വാട്സാപ്പിൽ ഓർഡർ നൽകുന്നത് എന്ന് നേരിട്ട് കാണുക.',
    permanentLinkFeature: 'നിങ്ങളുടെ ബിസിനസ്സിനായി ഒരു സ്ഥിര വെബ്സൈറ്റ് ലിങ്ക് സ്വന്തമാക്കൂ',
    zeroCustomerLogin: 'ഉപഭോക്താക്കൾക്ക് ലോഗിൻ ആവശ്യമില്ല',
    directWhatsAppOrders: 'നേരിട്ട് വാട്സാപ്പ് ഓർഡറുകൾ',
    howItWorks: 'പ്രവർത്തനം എങ്ങനെ',
    how3Steps: 'പ്രവർത്തനം എങ്ങനെ: 3 ലളിതമായ ഘട്ടങ്ങൾ',
    howStep1Title: 'ഏതാനും ക്ലിക്കുകളിൽ നിങ്ങളുടെ വെബ്സൈറ്റ് നിർമ്മിക്കൂ',
    howStep1Desc: 'സ്റ്റോറിന്റെ പേരും ഉൽപ്പന്നങ്ങളുടെ ഫോട്ടോയും വിലയും മിനിറ്റുകൾക്കുള്ളിൽ ചേർക്കൂ',
    howStep2Title: 'വെബ്സൈറ്റ് ലിങ്ക് ഉപഭോക്താക്കൾക്ക് ഷെയർ ചെയ്യൂ',
    howStep2Desc: 'ഇൻസ്റ്റാഗ്രാം ബയോയിലും വാട്സാപ്പ് സ്റ്റാറ്റസിലും നിങ്ങളുടെ സ്റ്റോർ ലിങ്ക് നൽകൂ',
    howStep3Title: 'വാട്സാപ്പിലൂടെ ഓർഡറുകൾ സ്വീകരിക്കൂ',
    howStep3Desc: 'ഉപഭോക്താക്കൾ ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുത്ത് നേരിട്ട് നിങ്ങളുടെ വാട്സാപ്പിൽ ഓർഡർ അയക്കും',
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
    builtFor: 'घरेलू उद्यमियों और छोटे व्यापारियों के लिए',
    heroTitlePrefix: 'अपने व्हाट्सएप और इंस्टाग्राम को बनाएं एक ',
    heroTitleHighlight: 'इंस्टेंट ऑर्डरिंग स्टोर',
    zeroCostBadge: 'शून्य शुल्क',
    zeroCostHighlight: 'बिना किसी खर्च के अपना स्टोर शुरू करें',
    heroSubtitle:
      'हर दिन दर्जनों "Price please DM" मैसेजेस का जवाब देने से छुटकारा पाएं। ग्राहकों को अपनी आधिकारिक ऑनलाइन वेबसाइट का एक स्थायी लिंक दें, जहां वे सीधे व्हाट्सएप पर ऑर्डर दे सकें। बिना किसी कोडिंग के।',
    createStoreCta: 'अपना स्टोर बनाएं',
    sellerLogin: 'लॉग इन',
    seeYourStores: 'अपने स्टोर्स देखें',
    myStores: 'मेरे स्टोर्स',
    exploreDemos: 'हमारे डेमो स्टोर्स देखें',
    demoStoresTitle: 'हमारे डेमो स्टोर्स देखें',
    demoStoresSubtitle:
      'देखें कि ग्राहक कैसे आसानी से उत्पाद चुनते हैं और सीधे व्हाट्सएप पर ऑर्डर भेजते हैं।',
    permanentLinkFeature: 'अपने व्यवसाय के लिए स्थायी वेबसाइट लिंक पाएं',
    zeroCustomerLogin: 'ग्राहकों के लिए किसी लॉगिन की आवश्यकता नहीं',
    directWhatsAppOrders: 'सीधे व्हाट्सएप ऑर्डर्स',
    howItWorks: 'यह कैसे काम करता है',
    how3Steps: 'यह कैसे काम करता है: 3 आसान चरण',
    howStep1Title: 'कुछ ही क्लिक में अपनी वेबसाइट बनाएँ',
    howStep1Desc: 'कुछ ही मिनटों में अपने स्टोर का नाम, फोटो और प्रोडक्ट की कीमतें जोड़ें',
    howStep2Title: 'ग्राहकों के साथ वेबसाइट लिंक शेयर करें',
    howStep2Desc: 'अपना स्टोर लिंक इंस्टाग्राम बायो, व्हाट्सएप स्टेटस या चैट पर भेजें',
    howStep3Title: 'व्हाट्सएप के ज़रिए ऑर्डर प्राप्त करें',
    howStep3Desc: 'ग्राहक आइटम चुनकर सीधा और पूरा ऑर्डर आपके व्हाट्सएप पर भेजते हैं',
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
    builtFor: 'مُصمم لأصحاب المشاريع المنزلية',
    heroTitlePrefix: 'حوّل حسابك في واتساب وإنستغرام إلى ',
    heroTitleHighlight: 'متجر طلبات فوري',
    zeroCostBadge: 'بدون تكلفة',
    zeroCostHighlight: 'ابدأ متجرك بدون أي تكلفة',
    heroSubtitle:
      'توقف عن الرد على رسائل "السعر خاص" طوال اليوم. وفّر لعملائك رابطاً ثابتاً وسريعاً لموقعك مع إمكانية الطلب المباشر عبر واتساب وحساب التوصيل تلقائياً بدون أي برمجة.',
    createStoreCta: 'أنشئ متجرك الآن',
    sellerLogin: 'دخول البائع',
    seeYourStores: 'عرض متاجرك',
    myStores: 'متاجري',
    exploreDemos: 'استكشف المتاجر التجريبية',
    demoStoresTitle: 'استكشف المتاجر التجريبية',
    demoStoresSubtitle:
      'شاهد كيف يتصفح العملاء ويضيفون المنتجات إلى السلة ويرسلون الطلب مباشرة إلى واتساب.',
    permanentLinkFeature: 'احصل على موقع إلكتروني دائم ومحجوز لنشاطك التجاري',
    zeroCustomerLogin: 'الطلب فوري دون الحاجة لتسجيل دخول العميل',
    directWhatsAppOrders: 'طلبات مباشرة بنقرة واحدة عبر واتساب',
    howItWorks: 'كيف يعمل',
    how3Steps: 'كيف يعمل: 3 خطوات بسيطة',
    howStep1Title: 'أنشئ موقعك الإلكتروني بنقرات قليلة',
    howStep1Desc: 'أضف اسم متجرك وصور المنتجات وأسعارها خلال دقائق بدون أي برمجة',
    howStep2Title: 'شارك رابط موقعك مع العملاء',
    howStep2Desc: 'ضع رابط متجرك في بايو إنستغرام أو حالة واتساب أو محادثات العملاء',
    howStep3Title: 'استلم الطلبات عبر واتساب',
    howStep3Desc: 'يتصفح العملاء منتجاتك ويرسلون الطلب كاملاً مباشرة إلى واتسابك',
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

export function getClientLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  try {
    const saved = localStorage.getItem('kadalink_lang') as SupportedLanguage;
    if (saved && (saved === 'en' || saved === 'ml' || saved === 'hi' || saved === 'ar')) {
      return saved;
    }
  } catch {}
  return DEFAULT_LANGUAGE;
}

export function setClientLanguage(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('kadalink_lang', lang);
    window.dispatchEvent(new CustomEvent('language-change', { detail: lang }));
  } catch {}
}

import { useState, useEffect } from 'react';

export function useLanguage() {
  const [lang, setLang] = useState<SupportedLanguage>('en');

  useEffect(() => {
    setLang(getClientLanguage());

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<SupportedLanguage>;
      if (customEvent.detail) {
        setLang(customEvent.detail);
      } else {
        setLang(getClientLanguage());
      }
    };

    window.addEventListener('language-change', handleLangChange);
    return () => window.removeEventListener('language-change', handleLangChange);
  }, []);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const currentLangConfig = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  const changeLanguage = (newLang: SupportedLanguage) => {
    setClientLanguage(newLang);
    setLang(newLang);
  };

  return { lang, setLanguage: changeLanguage, t, isRTL: currentLangConfig.dir === 'rtl' };
}
