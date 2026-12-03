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
    stepDetails: [
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string }
    ];
    categories: Record<string, string>;
  }
> = {
  en: {
    badge: 'Live Customer Journey',
    heading: 'Watch How Customers Order Through Your Website',
    subheading:
      'Step-by-step look at how a customer visits your store link, picks products, and sends a clean order right to your WhatsApp.',
    themeSuffix: 'Theme',
    demoSuffix: 'Demo',
    flowTitle: 'HOW AN ORDER HAPPENS',
    tapProductHint: 'Products inside this demo (tap to test in phone):',
    visitStorePrefix: 'Open',
    visitStoreSuffix: 'Demo Store',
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
    steps: ['1. Open Store', '2. Add to Cart', '3. Checkout', '4. Send Order', '5. Confirm & Pay'],
    stepDetails: [
      {
        title: 'Customer opens your website link',
        desc: 'They browse your products, photos, and clear prices right on their phone — no app download or "DM for price".'
      },
      {
        title: 'Adds items with one tap',
        desc: 'Tapping Add updates their cart bar immediately so they can pick multiple items in seconds.'
      },
      {
        title: 'Enters delivery details with zero login',
        desc: 'No password or account needed — just their name and address, with the total calculated automatically.'
      },
      {
        title: 'Clean order arrives on your WhatsApp',
        desc: 'You receive a neat WhatsApp message listing items, price, customer name, and delivery address.'
      },
      {
        title: 'You confirm and collect payment',
        desc: 'Reply inside the same WhatsApp chat to confirm delivery and share your UPI or payment link.'
      }
    ],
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
    badge: 'ലൈവ് ഓർഡർ അനുഭവം',
    heading: 'നിങ്ങളുടെ വെബ്സൈറ്റ് വഴി ഉപഭോക്താക്കൾ എങ്ങനെ ഓർഡർ ചെയ്യുന്നു എന്ന് കാണൂ',
    subheading:
      'ഒരു ഉപഭോക്താവ് നിങ്ങളുടെ വെബ്സൈറ്റ് തുറന്ന് ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുത്ത് വാട്സാപ്പിലേക്ക് ഓർഡർ അയക്കുന്ന ഓരോ ഘട്ടവും കാണാം.',
    themeSuffix: 'തീം',
    demoSuffix: 'ഡെമോ',
    flowTitle: 'ഓർഡർ നടക്കുന്ന ഘട്ടങ്ങൾ',
    tapProductHint: 'ഈ ഡെമോയിലെ ഉൽപ്പന്നങ്ങൾ:',
    visitStorePrefix: '',
    visitStoreSuffix: 'ലൈവ് ഡെമോ കാണൂ',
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
    steps: ['1. സ്റ്റോർ തുറക്കാം', '2. കാർട്ടിൽ ചേർക്കാം', '3. ചെക്കൗട്ട്', '4. വാട്സാപ്പ് ഓർഡർ', '5. മറുപടിയും പേയ്‌മെന്റും'],
    stepDetails: [
      {
        title: 'ഉപഭോക്താവ് നിങ്ങളുടെ വെബ്സൈറ്റ് തുറക്കുന്നു',
        desc: 'ഫോട്ടോകളും വിലകളും വ്യക്തമായി കാണാം — ആപ്പ് ഡൗൺലോഡോ "Price please" മെസ്സേജുകളോ വേണ്ട.'
      },
      {
        title: 'ഒറ്റ ടാപ്പിൽ കാർട്ടിലേക്ക് ചേർക്കുന്നു',
        desc: 'ആവശ്യമുള്ള ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുക്കുമ്പോൾ താഴെ കാർട്ട് ബാർ ഉടൻ അപ്ഡേറ്റ് ആകുന്നു.'
      },
      {
        title: 'ലോഗിൻ ഇല്ലാതെ വിലാസം നൽകുന്നു',
        desc: 'പാസ്‌വേഡോ സൈൻ അപ്പോ ഇല്ലാതെ പേരും വിലാസവും മാത്രം നൽകി ആകെ തുക കാണുന്നു.'
      },
      {
        title: 'വ്യക്തമായ ഓർഡർ നിങ്ങളുടെ വാട്സാപ്പിൽ എത്തുന്നു',
        desc: 'ഉൽപ്പന്നങ്ങൾ, തുക, വിലാസം എന്നിവ അടങ്ങിയ റെഡി ഓർഡർ മെസ്സേജ് നേരിട്ട് വാട്സാപ്പിൽ ലഭിക്കുന്നു.'
      },
      {
        title: 'നിങ്ങൾ മറുപടി നൽകി പേയ്‌മെന്റ് സ്വീകരിക്കുന്നു',
        desc: 'അതേ വാട്സാപ്പ് ചാറ്റിൽ തന്നെ ഓർഡർ ഉറപ്പാക്കി UPI അല്ലെങ്കിൽ പേയ്‌മെന്റ് ലിങ്ക് അയക്കാം.'
      }
    ],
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
    badge: 'लाइव ऑर्डर अनुभव',
    heading: 'देखें ग्राहक आपकी वेबसाइट से ऑर्डर कैसे करते हैं',
    subheading:
      'आसान चरणों में देखें कि ग्राहक आपकी वेबसाइट खोलकर आइटम चुनते हैं और सीधा ऑर्डर आपके WhatsApp पर कैसे भेजते हैं।',
    themeSuffix: 'थीम',
    demoSuffix: 'डेमो',
    flowTitle: 'ऑर्डर की प्रक्रिया',
    tapProductHint: 'इस डेमो के प्रोडक्ट्स:',
    visitStorePrefix: '',
    visitStoreSuffix: 'लाइव डेमो देखें',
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
    steps: ['1. स्टोर खोलें', '2. कार्ट में जोड़ें', '3. चेकआउट', '4. ऑर्डर भेजें', '5. कन्फ़र्म व पेमेंट'],
    stepDetails: [
      {
        title: 'ग्राहक आपकी वेबसाइट का लिंक खोलता है',
        desc: 'बिना किसी ऐप डाउनलोड या "DM for price" के आपके प्रोडक्ट्स की फोटो और कीमतें देखता है।'
      },
      {
        title: 'एक टैप में आइटम कार्ट में जोड़ता है',
        desc: 'Add पर टैप करते ही कार्ट और कुल कीमत नीचे तुरंत अपडेट हो जाती है।'
      },
      {
        title: 'बिना लॉगिन के नाम और पता भरता है',
        desc: 'किसी पासवर्ड या साइन-अप की ज़रूरत नहीं — कुल बिल अपने-आप जुड़ जाता है।'
      },
      {
        title: 'साफ़-सुथरा ऑर्डर आपके WhatsApp पर आता है',
        desc: 'आइटम लिस्ट, कुल राशि और डिलीवरी पता सीधे आपके WhatsApp चैट में पहुँचता है।'
      },
      {
        title: 'आप कन्फ़र्म करके पेमेंट लेते हैं',
        desc: 'उसी चैट में जवाब देकर ऑर्डर पक्का करें और UPI से आसानी से पेमेंट लें।'
      }
    ],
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
    badge: 'تجربة الطلب المباشرة',
    heading: 'شاهد كيف يطلب العملاء عبر موقعك الإلكتروني',
    subheading:
      'تابع خطوة بخطوة كيف يتصفح العميل رابط موقعك، ويضيف المنتجات للسلة، ويرسل طلباً مرتباً مباشرة إلى واتساب.',
    themeSuffix: 'تصميم',
    demoSuffix: 'نموذج',
    flowTitle: 'مراحل إتمام الطلب',
    tapProductHint: 'المنتجات في هذا العرض:',
    visitStorePrefix: 'افتح متجر',
    visitStoreSuffix: 'التجريبي',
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
    steps: ['1. فتح المتجر', '2. إضافة للسلة', '3. إتمام الطلب', '4. إرسال للواتساب', '5. التأكيد والدفع'],
    stepDetails: [
      {
        title: 'يفتح العميل رابط موقعك',
        desc: 'يتصفح منتجاتك وصورها وأسعارها بوضوح على هاتفه بدون تحميل تطبيقات أو سؤال عن السعر.'
      },
      {
        title: 'يضيف المنتجات بلمسة واحدة',
        desc: 'يتحدث شريط السلة فوراً أسفل الشاشة ليختار أكثر من منتج بسهولة.'
      },
      {
        title: 'يدخل بياناته بدون تسجيل دخول',
        desc: 'لا حاجة لحساب أو كلمة مرور — فقط الاسم وعنوان التوصيل مع حساب المجموع تلقائياً.'
      },
      {
        title: 'يصل الطلب مرتباً إلى واتسابك',
        desc: 'تستلم رسالة واضحة تتضمن المنتجات والأسعار واسم العميل وعنوان التوصيل.'
      },
      {
        title: 'تؤكد الطلب وتستلم الدفع',
        desc: 'ترد في نفس محادثة واتساب لتأكيد الطلب ومشاركة رابط الدفع مع العميل.'
      }
    ],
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
