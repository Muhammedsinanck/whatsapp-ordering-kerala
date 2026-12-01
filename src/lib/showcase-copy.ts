import type { SupportedLanguage } from './i18n';

export const SHOWCASE_COPY: Record<
  SupportedLanguage,
  {
    badge: string;
    heading: string;
    subheading: string;
    themeSuffix: string;
    demoSuffix: string;
    flowTitle: string;
    tapProductHint: string;
    visitStorePrefix: string;
    visitStoreSuffix: string;
    createStore: string;
    previous: string;
    next: string;
    addBtn: string;
    addedBtn: string;
    viewCart: string;
    quickCheckout: string;
    noLoginNeeded: string;
    yourName: string;
    deliveryLocation: string;
    subtotal: string;
    placeOrderWhatsapp: string;
    orderFor: string;
    whatsappOnline: string;
    typingConfirmed: string;
    orderReceivedSeller: string;
    thanksReplyPrefix: string;
    confirmedTapPay: string;
    upiPayLabel: string;
    paidLabel: string;
    paymentDoneWhatsapp: string;
    googleOneClick: string;
    footerDesc: string;
    steps: [string, string, string, string, string];
    categories: Record<string, string>;
  }
> = {
  en: {
    badge: 'Crafted Themes & Live Customer Experience',
    heading: 'Watch How Customers Order on Mobile',
    subheading:
      'Real-time mobile simulation across home bakes, dresses, paintings, crafts, jewellery, bags, skincare & homemade food.',
    themeSuffix: 'Theme',
    demoSuffix: 'Demo',
    flowTitle: 'LIVE CUSTOMER FLOW SIMULATION',
    tapProductHint: 'Products inside this demo (tap to test in phone):',
    visitStorePrefix: 'Visit',
    visitStoreSuffix: 'Live Store',
    createStore: 'Create Store',
    previous: 'Previous',
    next: 'Next',
    addBtn: 'Add',
    addedBtn: 'Added',
    viewCart: 'View Cart →',
    quickCheckout: 'Quick Checkout',
    noLoginNeeded: 'No Login Needed',
    yourName: 'Your Name',
    deliveryLocation: 'Delivery Location',
    subtotal: 'Subtotal',
    placeOrderWhatsapp: 'Place Order on WhatsApp',
    orderFor: 'Order for',
    whatsappOnline: 'WhatsApp Business · Online',
    typingConfirmed: 'typing / confirmed ✓',
    orderReceivedSeller: "Order received on seller's WhatsApp!",
    thanksReplyPrefix: 'Thanks for your order, Ayesha! 🙏',
    confirmedTapPay: 'Confirmed! Tap below to pay via UPI / WhatsApp:',
    upiPayLabel: 'WhatsApp / UPI Pay',
    paidLabel: 'Paid',
    paymentDoneWhatsapp: 'Payment done on WhatsApp ✓',
    googleOneClick: 'Google 1-Click Login',
    footerDesc: 'Instant WhatsApp Stores for Home Bakers, Boutiques & Local Makers.',
    steps: ['1. Scroll Store', '2. Add to Cart', '3. Checkout', '4. Order Sent', '5. Reply & Pay'],
    categories: {
      'sweet-tooth-bakery': 'Home Bakes',
      'aira-boutique': 'Dresses',
      'canvas-backwaters': 'Paintings',
      'hands-loom-crafts': 'Crafts',
      'zari-handmade-jewels': 'Jewellery',
      'jumping-cliff': 'Bags',
      'flawless-organics': 'Skincare',
      'malabar-heritage-kitchen': 'Pickles & Spices'
    }
  },
  ml: {
    badge: 'മനോഹരമായ തീമുകളും ലൈവ് ഡെമോയും',
    heading: 'ഉപഭോക്താക്കൾ മൊബൈലിൽ ഓർഡർ ചെയ്യുന്ന രീതി കാണൂ',
    subheading:
      'ഹോം ബേക്കിംഗ്, വസ്ത്രങ്ങൾ, പെയിന്റിംഗ്, കരകൗശലം, ആഭരണങ്ങൾ, ബാഗുകൾ, സ്കിൻകെയർ, അച്ചാറുകൾ എന്നിവയ്ക്കുള്ള ലൈവ് ഡെമോ.',
    themeSuffix: 'തീം',
    demoSuffix: 'ഡെമോ',
    flowTitle: 'ലൈവ് ഓർഡറിംഗ് സിമുലേഷൻ',
    tapProductHint: 'ഈ ഡെമോയിലെ ഉൽപ്പന്നങ്ങൾ (ഫോണിൽ കാണാൻ ടാപ്പ് ചെയ്യൂ):',
    visitStorePrefix: '',
    visitStoreSuffix: 'ലൈവ് സ്റ്റോർ കാണൂ',
    createStore: 'സ്റ്റോർ തുടങ്ങൂ',
    previous: 'മുൻപത്തേത്',
    next: 'അടുത്തത്',
    addBtn: 'ചേർക്കുക',
    addedBtn: 'ചേർത്തു',
    viewCart: 'കാർട്ട് കാണുക →',
    quickCheckout: 'വേഗത്തിലുള്ള ചെക്കൗട്ട്',
    noLoginNeeded: 'ലോഗിൻ ആവശ്യമില്ല',
    yourName: 'നിങ്ങളുടെ പേര്',
    deliveryLocation: 'ഡെലിവറി വിലാസം',
    subtotal: 'ആകെ തുക',
    placeOrderWhatsapp: 'WhatsApp വഴി ഓർഡർ ചെയ്യൂ',
    orderFor: 'ഓർഡർ:',
    whatsappOnline: 'WhatsApp ബിസിനസ് · ഓൺലൈൻ',
    typingConfirmed: 'സ്ഥിരീകരിച്ചു ✓',
    orderReceivedSeller: 'ഓർഡർ വിൽപ്പനക്കാരന്റെ WhatsApp-ൽ എത്തി!',
    thanksReplyPrefix: 'ഓർഡറിന് നന്ദി, ആയിഷ! 🙏',
    confirmedTapPay: 'സ്ഥിരീകരിച്ചു! താഴെ ക്ലിക്ക് ചെയ്ത് UPI / WhatsApp വഴി പണം അയക്കാം:',
    upiPayLabel: 'WhatsApp / UPI പേയ്‌മെന്റ്',
    paidLabel: 'അടച്ചു',
    paymentDoneWhatsapp: 'WhatsApp വഴി പണമടച്ചു ✓',
    googleOneClick: 'Google 1-ക്ലിക്ക് ലോഗിൻ',
    footerDesc: 'ഹോം ബേക്കർമാർക്കും ചെറുകിട സംരംഭകർക്കുമുള്ള ഇൻസ്റ്റന്റ് WhatsApp സ്റ്റോറുകൾ.',
    steps: ['1. സ്റ്റോർ കാണാം', '2. കാർട്ടിൽ ഇടാം', '3. ചെക്കൗട്ട്', '4. WhatsApp ഓർഡർ', '5. മറുപടിയും പേയ്‌മെന്റും'],
    categories: {
      'sweet-tooth-bakery': 'ഹോം ബേക്കിംഗ്',
      'aira-boutique': 'വസ്ത്രങ്ങൾ',
      'canvas-backwaters': 'പെയിന്റിംഗ്',
      'hands-loom-crafts': 'കരകൗശലം',
      'zari-handmade-jewels': 'ആഭരണങ്ങൾ',
      'jumping-cliff': 'ബാഗുകൾ',
      'flawless-organics': 'സ്കിൻകെയർ',
      'malabar-heritage-kitchen': 'അച്ചാറുകൾ'
    }
  },
  hi: {
    badge: 'बेहतरीन थीम और लाइव कस्टमर अनुभव',
    heading: 'देखें ग्राहक मोबाइल पर ऑर्डर कैसे करते हैं',
    subheading:
      'होम बेकर्स, ड्रेस बुटीक, पेंटिंग, क्राफ्ट्स, ज्वेलरी, बैग्स, स्किनकेयर और अचार-मसालों के लिए लाइव डेमो।',
    themeSuffix: 'थीम',
    demoSuffix: 'डेमो',
    flowTitle: 'लाइव ऑर्डरिंग सिमुलेशन',
    tapProductHint: 'इस डेमो के प्रोडक्ट्स (फ़ोन में देखने के लिए टैप करें):',
    visitStorePrefix: '',
    visitStoreSuffix: 'लाइव स्टोर देखें',
    createStore: 'स्टोर बनाएँ',
    previous: 'पिछला',
    next: 'अगला',
    addBtn: 'जोड़ें',
    addedBtn: 'जोड़ा गया',
    viewCart: 'कार्ट देखें →',
    quickCheckout: 'त्वरित चेकआउट',
    noLoginNeeded: 'लॉगिन की ज़रूरत नहीं',
    yourName: 'आपका नाम',
    deliveryLocation: 'डिलीवरी का पता',
    subtotal: 'कुल राशि',
    placeOrderWhatsapp: 'WhatsApp पर ऑर्डर भेजें',
    orderFor: 'ऑर्डर:',
    whatsappOnline: 'WhatsApp बिज़नेस · ऑनलाइन',
    typingConfirmed: 'कन्फ़र्म हुआ ✓',
    orderReceivedSeller: 'ऑर्डर विक्रेता के WhatsApp पर पहुँच गया!',
    thanksReplyPrefix: 'आपके ऑर्डर के लिए धन्यवाद, आयशा! 🙏',
    confirmedTapPay: 'कन्फ़र्म! UPI / WhatsApp से भुगतान करने के लिए नीचे टैप करें:',
    upiPayLabel: 'WhatsApp / UPI भुगतान',
    paidLabel: 'भुगतान हुआ',
    paymentDoneWhatsapp: 'WhatsApp पर भुगतान पूरा ✓',
    googleOneClick: 'Google 1-क्लिक लॉगिन',
    footerDesc: 'होम बेकर्स, बुटीक और स्थानीय विक्रेताओं के लिए तुरंत WhatsApp स्टोर।',
    steps: ['1. स्टोर देखें', '2. कार्ट में जोड़ें', '3. चेकआउट', '4. WhatsApp ऑर्डर', '5. जवाब और पेमेंट'],
    categories: {
      'sweet-tooth-bakery': 'होम बेकरी',
      'aira-boutique': 'कपड़े और बुटीक',
      'canvas-backwaters': 'पेंटिंग्स',
      'hands-loom-crafts': 'हस्तशिल्प',
      'zari-handmade-jewels': 'ज्वेलरी',
      'jumping-cliff': 'बैग्स',
      'flawless-organics': 'स्किनकेयर',
      'malabar-heritage-kitchen': 'अचार और मसाले'
    }
  },
  ar: {
    badge: 'قوالب مميزة وتجربة عملاء مباشرة',
    heading: 'شاهد كيف يطلب العملاء عبر الجوال',
    subheading:
      'محاكاة مباشرة للمخبوزات المنزلية، الفساتين، اللوحات، الحرف اليدوية، المجوهرات، الحقائب، العناية بالبشرة والمأكولات.',
    themeSuffix: 'تصميم',
    demoSuffix: 'نموذج',
    flowTitle: 'محاكاة رحلة العميل المباشرة',
    tapProductHint: 'المنتجات في هذا العرض (اضغط للتجربة على الهاتف):',
    visitStorePrefix: 'افتح متجر',
    visitStoreSuffix: 'المباشر',
    createStore: 'أنشئ متجرك',
    previous: 'السابق',
    next: 'التالي',
    addBtn: 'أضف',
    addedBtn: 'تمت الإضافة',
    viewCart: 'عرض السلة ←',
    quickCheckout: 'إتمام سريع',
    noLoginNeeded: 'بدون تسجيل دخول',
    yourName: 'الاسم',
    deliveryLocation: 'عنوان التوصيل',
    subtotal: 'المجموع',
    placeOrderWhatsapp: 'إرسال الطلب عبر واتساب',
    orderFor: 'طلب لـ',
    whatsappOnline: 'واتساب للأعمال · متصل',
    typingConfirmed: 'تم التأكيد ✓',
    orderReceivedSeller: 'وصل الطلب إلى واتساب البائع!',
    thanksReplyPrefix: 'شكرًا لطلبك يا عائشة! 🙏',
    confirmedTapPay: 'تم تأكيد الطلب! اضغط أدناه للدفع عبر واتساب / UPI:',
    upiPayLabel: 'الدفع عبر واتساب',
    paidLabel: 'مدفوع',
    paymentDoneWhatsapp: 'تم الدفع عبر واتساب ✓',
    googleOneClick: 'دخول سريع عبر Google',
    footerDesc: 'متاجر واتساب فورية للمشاريع المنزلية والأزياء والحرفيين.',
    steps: ['1. تصفح المتجر', '2. أضف للسلة', '3. إتمام الطلب', '4. إرسال للواتساب', '5. الرد والدفع'],
    categories: {
      'sweet-tooth-bakery': 'مخبوزات منزلية',
      'aira-boutique': 'فساتين وأزياء',
      'canvas-backwaters': 'لوحات فنية',
      'hands-loom-crafts': 'حرف يدوية',
      'zari-handmade-jewels': 'مجوهرات',
      'jumping-cliff': 'حقائب',
      'flawless-organics': 'عناية بالبشرة',
      'malabar-heritage-kitchen': 'بهارات ومأكولات'
    }
  }
};
