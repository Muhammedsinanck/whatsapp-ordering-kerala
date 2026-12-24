import type { SupportedLanguage } from '@/lib/i18n';
import type { Store } from '@/types';

/**
 * Generates short, spoken-friendly, store-specific business tips to play aloud
 * while AI studio product images are being generated (keeps non-technical sellers
 * engaged and teaches proven WhatsApp-commerce habits with zero extra LLM cost).
 */

export type StoreVertical =
  | 'bakery_food'
  | 'fashion_handloom'
  | 'jewellery'
  | 'beauty_wellness'
  | 'art_crafts'
  | 'general';

export function detectStoreVertical(input: {
  storeName?: string;
  productNames?: string[];
  category?: string;
}): StoreVertical {
  const hay = `${input.storeName || ''} ${(input.productNames || []).join(' ')} ${input.category || ''}`.toLowerCase();
  if (
    /\b(?:pizza|biryani|biriyani|cake|bake|bakery|brownie|cookie|snack|pickle|achar|chips|kitchen|food|spice|masala|sweet|mithai|meal|tiffin|pastry|cafe|tea|coffee|unnakaya|pazham)\b/.test(
      hay
    )
  ) {
    return 'bakery_food';
  }
  if (
    /\b(?:saree|sari|handloom|kurti|kurta|cotton|silk|fabric|dress|abaya|boutique|cloth|textile|dupatta|shirt|apparel|fashion|tote|bag|sling)\b/.test(
      hay
    )
  ) {
    return 'fashion_handloom';
  }
  if (/\b(?:jewel|jhumka|bangle|earring|necklace|ring|gold|zari|bracelet|pendant|anklet)\b/.test(hay)) {
    return 'jewellery';
  }
  if (/\b(?:soap|serum|cream|skin|hair|oil|herbal|botanica|organic|ayurved|mask|balm|perfume|attar)\b/.test(hay)) {
    return 'beauty_wellness';
  }
  if (/\b(?:art|paint|canvas|craft|macrame|pottery|terracotta|decor|candle|gift|basket|handmade|mural)\b/.test(hay)) {
    return 'art_crafts';
  }
  return 'general';
}

const TIPS_EN: Record<StoreVertical, string[]> = {
  bakery_food: [
    'Quick tip for your food store: post your store link on your WhatsApp Status around 4 PM, right when families decide evening snacks and dinner!',
    'Customers order faster when you mention portion size, spice level, or fresh-made timing right in your product details.',
    'Try offering a weekend combo or family pack and sharing it in your apartment and family WhatsApp groups for super quick repeat orders!',
    'Fun growth trick: send a quick thank-you voice note after each delivery — happy buyers love forwarding your store link to friends.',
    'Keep your top two bestsellers right at the top of your catalog so hungry shoppers can tap and order in seconds.'
  ],
  fashion_handloom: [
    'Quick tip for your boutique: mention fabric type, length, and available sizes so buyers feel confident ordering on WhatsApp right away!',
    'Sharing your new arrivals on WhatsApp Status every Friday evening brings strong weekend enquiries from friends and repeat customers.',
    'Keep your best-selling saree or outfit right at the top of your catalog, and pop your store link into your Instagram bio too!',
    'Buyers love knowing styling or occasion ideas — adding one short line like "perfect for festive wear" can double WhatsApp enquiries.',
    'Pin your store link in your WhatsApp Business greeting so anyone who messages you can browse the whole collection right away!'
  ],
  jewellery: [
    'Quick tip for your jewellery store: mention whether pieces are lightweight, skin-friendly, or festive wear so buyers trust the quality right away!',
    'Short video clips on WhatsApp Status paired with your KadaLink store link convert twice as many enquiries into orders.',
    'Highlight festive or gifting sets right before weddings and holidays to get much bigger basket sizes!',
    'Adding care tips like "store in a dry pouch" shows craftsmanship and makes first-time shoppers feel confident ordering.',
    'Share close-up sparkle shots on WhatsApp Status and invite friends to tap your store link to check prices instantly!'
  ],
  beauty_wellness: [
    'Quick tip for your skincare store: list the key natural ingredients and skin type for each item so buyers pick the right product easily!',
    'Share simple usage tips on your WhatsApp Status along with your store link to build instant trust with first-time customers.',
    'Small trial packs or gift combos encourage new customers to place their very first WhatsApp order with you!',
    'Sharing a quick before-and-after or customer feedback screenshot on your Status drives lots of curious clicks to your store.',
    'Keep product names clear and benefit-focused so shoppers immediately see what each item helps with!'
  ],
  art_crafts: [
    'Quick tip for your handmade store: share how long each piece takes to craft or if custom colors are available — buyers love personal touches!',
    'Post behind-the-scenes photos on WhatsApp Status with your store link so friends can browse and order directly.',
    'Mention approximate dimensions and gift-wrapping availability to make custom orders completely effortless!',
    'Limited-edition or festival-special pieces create excitement — let buyers know when only a few handmade pieces are left.',
    'Pop your KadaLink store link into your WhatsApp profile and Instagram bio so admirers can order the moment they see your work!'
  ],
  general: [
    'Quick tip: once your store is live, put your link on WhatsApp Status and share it with 10 close friends to get your very first orders!',
    'Clear prices and one-line descriptions help customers place WhatsApp orders without having to ask basic questions first.',
    'Keep your catalog fresh by marking sold-out items quickly — customers love knowing everything shown is ready to order right now!',
    'You can ask me anytime to update prices, swap themes, or generate studio photos just by talking to me!',
    'Sharing your store QR code on parcels or packaging turns every single buyer into a repeat WhatsApp customer.'
  ]
};

const TIPS_ML: Record<StoreVertical, string[]> = {
  bakery_food: [
    'ഒരു ചെറിയ ടിപ്പ്: വൈകുന്നേരം നാലു മണിക്ക് നിങ്ങളുടെ സ്റ്റോർ ലിങ്ക് വാട്സാപ്പ് സ്റ്റാറ്റസിൽ ഇട്ടാൽ വൈകുന്നേരത്തെ ഓർഡറുകൾ വേഗത്തിൽ ലഭിക്കും.',
    'ഓരോ വിഭവത്തിന്റെയും അളവും പുതുമയും ചേർത്താൽ ഉപഭോക്താക്കൾക്ക് ധൈര്യമായി ഓർഡർ ചെയ്യാം.',
    'വീക്കെൻഡ് കോംബോ ഓഫറുകൾ കുടുംബ വാട്സാപ്പ് ഗ്രൂപ്പുകളിൽ പങ്കുവെച്ചാൽ കൂടുതൽ ഓർഡറുകൾ ലഭിക്കും!'
  ],
  fashion_handloom: [
    'ഒരു ചെറിയ ടിപ്പ്: തുണിയുടെ തരവും സൈസും വ്യക്തമായി ചേർത്താൽ വാട്സാപ്പ് ഓർഡറുകൾ ഇരട്ടിയാകും.',
    'പുതിയ കളക്ഷൻ വരുമ്പോൾ സ്റ്റോർ ലിങ്ക് വാട്സാപ്പ് സ്റ്റാറ്റസിൽ പങ്കുവെക്കാൻ മറക്കരുത്.',
    'ഏറ്റവും കൂടുതൽ വിറ്റഴിയുന്ന സാരികളും വസ്ത്രങ്ങളും ലിസ്റ്റിന്റെ മുകളിൽ തന്നെ വെക്കൂ!'
  ],
  jewellery: [
    'ഒരു ചെറിയ ടിപ്പ്: ആഭരണങ്ങളുടെ ഭാരവും ഉത്സവ ഓഫറുകളും സ്റ്റാറ്റസിൽ സ്റ്റോർ ലിങ്കിനൊപ്പം പങ്കുവെക്കൂ.',
    'വിവാഹ സീസണിൽ ഗിഫ്റ്റ് സെറ്റുകൾ പ്രത്യേകമായി കാണിച്ചാൽ ഓർഡറുകൾ കൂടും!'
  ],
  beauty_wellness: [
    'ഒരു ചെറിയ ടിപ്പ്: പ്രധാന ചേരുവകളും ഉപയോഗിക്കേണ്ട വിധവും ചേർത്താൽ ഉപഭോക്താക്കൾക്ക് കൂടുതൽ വിശ്വാസം തോന്നും.',
    'ചെറിയ ട്രയൽ പാക്കുകൾ ചേർത്താൽ പുതിയ ഉപഭോക്താക്കൾ വേഗത്തിൽ ഓർഡർ ചെയ്യും!'
  ],
  art_crafts: [
    'ഒരു ചെറിയ ടിപ്പ്: കൈകൊണ്ട് നിർമ്മിച്ച ഉൽപ്പന്നങ്ങളുടെ വലുപ്പവും കസ്റ്റം ഓപ്ഷനുകളും ചേർക്കുന്നത് ഓർഡറുകൾ വർദ്ധിപ്പിക്കും.',
    'ഉൽപ്പന്നങ്ങൾ ഉണ്ടാക്കുന്ന ചെറിയ വീഡിയോകൾ സ്റ്റാറ്റസിൽ ലിങ്കിനൊപ്പം പങ്കുവെക്കൂ!'
  ],
  general: [
    'ഒരു ചെറിയ ടിപ്പ്: സ്റ്റോർ ലൈവ് ആയാൽ ഉടൻ തന്നെ വാട്സാപ്പ് സ്റ്റാറ്റസിലും സുഹൃത്തുക്കൾക്കും ലിങ്ക് ഷെയർ ചെയ്യൂ.',
    'വ്യക്തമായ വിലയും ഫോട്ടോയും ഉണ്ടെങ്കിൽ ഉപഭോക്താക്കൾ വേഗത്തിൽ ഓർഡർ ചെയ്യും.',
    'എപ്പോൾ വേണമെങ്കിലും വില മാറ്റാനോ പുതിയ ഉൽപ്പന്നം ചേർക്കാനോ എന്നോട് പറഞ്ഞാൽ മതി!'
  ]
};

const TIPS_HI: Record<StoreVertical, string[]> = {
  bakery_food: [
    'एक छोटी सी टिप: शाम चार बजे अपना स्टोर लिंक व्हाट्सएप स्टेटस पर लगाएं, उस समय खाने के ऑर्डर सबसे ज़्यादा आते हैं।',
    'हर आइटम के साथ ताज़गी और क्वांटिटी लिखने से ग्राहक जल्दी ऑर्डर करते हैं।',
    'वीकेंड कॉम्बो ऑफर बनाकर अपने लोकल और फैमिली ग्रुप में शेयर करें, ऑर्डर तेज़ी से बढ़ेंगे!'
  ],
  fashion_handloom: [
    'एक छोटी सी टिप: कपड़े का फैब्रिक और साइज़ साफ लिखने से व्हाट्सएप पर ऑर्डर तेज़ी से बढ़ते हैं।',
    'हर नए कलेक्शन के साथ अपना स्टोर लिंक व्हाट्सएप स्टेटस पर ज़रूर शेयर करें।',
    'अपने बेस्टसेलर आउटफिट्स को कैटलॉग में सबसे ऊपर रखें!'
  ],
  jewellery: [
    'एक छोटी सी टिप: त्योहारों और शादी के लिए गिफ्ट सेट्स अपने स्टोर लिंक के साथ व्हाट्सएप स्टेटस पर शेयर करें।',
    'लाइटवेट या स्किन-फ्रेंडली जैसी जानकारी लिखने से ग्राहकों का भरोसा तुरंत बढ़ता है!'
  ],
  beauty_wellness: [
    'एक छोटी सी टिप: प्रोडक्ट के मुख्य प्राकृतिक तत्व लिखने से ग्राहकों का भरोसा बढ़ता है।',
    'छोटे ट्रायल पैक या गिफ्ट कॉम्बो से नए ग्राहक जल्दी पहला ऑर्डर करते हैं!'
  ],
  art_crafts: [
    'एक छोटी सी टिप: हैंडमेड आइटम्स के साइज और कस्टम ऑप्शन बताने से ज़्यादा ऑर्डर मिलते हैं।',
    'बनाने की छोटी झलक अपने स्टेटस पर स्टोर लिंक के साथ शेयर करें!'
  ],
  general: [
    'एक छोटी सी टिप: स्टोर लाइव होते ही अपना लिंक व्हाट्सएप स्टेटस पर लगाएं और दोस्तों के साथ शेयर करें।',
    'साफ़ फोटो और कीमत होने से ग्राहक बिना झिझक व्हाट्सएप पर ऑर्डर करते हैं।',
    'आप कभी भी बोलकर मुझसे कीमत बदलवा सकते हैं या नई फोटो बनवा सकते हैं!'
  ]
};

const TIPS_AR: Record<StoreVertical, string[]> = {
  bakery_food: [
    'نصيحة سريعة لمتجرك: شارك رابط متجرك على حالة واتساب قبل المساء لتحصل على طلبات سريعة من العائلات والأصدقاء.',
    'ذكر حجم الوجبة وموعد التحضير الطازج يشجع العملاء على الطلب فوراً عبر واتساب!'
  ],
  fashion_handloom: [
    'نصيحة سريعة: ذكر نوع القماش والمقاسات المتوفرة يساعد العملاء على الطلب فوراً عبر واتساب.',
    'شارك أحدث التصاميم مع رابط المتجر على حالة واتساب في نهاية الأسبوع لجذب المزيد من الطلبات!'
  ],
  jewellery: [
    'نصيحة سريعة: مشاركة صور واضحة للمجوهرات مع رابط متجرك على حالة واتساب تزيد الطلبات بسرعة.',
    'عرض أطقم الهدايا للمناسبات يرفع قيمة الطلبات بشكل رائع!'
  ],
  beauty_wellness: [
    'نصيحة سريعة: توضيح المكونات الطبيعية وطريقة الاستخدام يبني ثقة أكبر مع العملاء الجدد.',
    'تقديم عبوات تجريبية صغيرة يشجع العملاء الجدد على تجربة منتجاتك!'
  ],
  art_crafts: [
    'نصيحة سريعة: اذكر إمكانية التخصيص والهدايا لجذب المزيد من الطلبات اليدوية.',
    'مشاركة صور من كواليس العمل اليدوي مع رابط المتجر تجذب اهتمام الأصدقاء والعملاء!'
  ],
  general: [
    'نصيحة سريعة: بمجرد إطلاق متجرك، ضع الرابط في حالة واتساب وشاركه مع أصدقائك لبدء استقبال الطلبات.',
    'الأسعار الواضحة والصور الجميلة تجعل الطلب عبر واتساب أسرع وأسهل بكثير!'
  ]
};

export function getStoreImageGenerationTips(opts: {
  storeName?: string;
  productNames?: string[];
  category?: string;
  locale?: SupportedLanguage;
}): string[] {
  const vertical = detectStoreVertical(opts);
  const lang = opts.locale || 'en';
  if (lang === 'ml') return TIPS_ML[vertical] || TIPS_ML.general;
  if (lang === 'hi') return TIPS_HI[vertical] || TIPS_HI.general;
  if (lang === 'ar') return TIPS_AR[vertical] || TIPS_AR.general;
  return TIPS_EN[vertical] || TIPS_EN.general;
}

export type ProgressIntent = 'delete' | 'search' | 'create' | 'photo' | 'update' | 'share' | 'general';

export function detectProgressIntent(text: string): ProgressIntent {
  const lower = text.trim().toLowerCase();
  if (!lower) return 'general';
  if (/\b(?:delete|remove|close)\b/.test(lower)) return 'delete';
  if (/\b(?:photos?|images?|pictures?|generate\s+.*images?|studio)\b/.test(lower)) return 'photo';
  if (/\b(?:create|new\s+store|build|launch|publish|setup|set\s*up)\b/.test(lower)) return 'create';
  if (/\b(?:share|status|qr|link)\b/.test(lower)) return 'share';
  if (/\b(?:open|find|search|show|where|dashboard|live|go\s+to|stores?)\b/.test(lower)) return 'search';
  if (/\b(?:price|rename|add|update|change|sold\s*out|in\s*stock|theme|edit)\b/.test(lower)) return 'update';
  return 'general';
}

const PROGRESS_COPY: Record<SupportedLanguage, Record<ProgressIntent, [string, string]>> = {
  en: {
    delete: [
      'On it! Pulling up that store right now so we can delete it cleanly.',
      'Almost done getting that ready for you — just a second!'
    ],
    search: [
      'Sure thing! Finding your store right now.',
      'Opening the right screen for you in just a moment!'
    ],
    create: [
      'Ooh, exciting! Putting your new store together right on screen now.',
      'Still adding the finishing touches to your store — almost ready!'
    ],
    photo: [
      'Creating a gorgeous studio image for your product right now — watch your screen!',
      'Adding the final studio lighting to your product photo — almost done!'
    ],
    update: [
      'Got it! Getting those updates lined up on your screen right now.',
      'Almost ready with your changes — just a second!'
    ],
    share: [
      'Getting your store link and WhatsApp share card ready for you!',
      'Almost ready to share your store with everyone!'
    ],
    general: [
      'On it! Taking a quick look at your store right now.',
      'Almost ready with your answer — thanks for waiting!'
    ]
  },
  ml: {
    delete: ['ഒരു നിമിഷം, ഞാൻ ആ സ്റ്റോർ ഡിലീറ്റ് ചെയ്യാൻ തയ്യാറാക്കുകയാണ്.', 'ഇപ്പോൾ തന്നെ പൂർത്തിയാകും, ഒരു നിമിഷം.'],
    search: ['ഒരു നിമിഷം, ഞാൻ നിങ്ങളുടെ സ്റ്റോർ തിരയുകയാണ്.', 'ഇതാ തുറക്കുകയാണ്, ഒരു നിമിഷം.'],
    create: ['ഒരു നിമിഷം, നിങ്ങളുടെ പുതിയ സ്റ്റോർ തയ്യാറാക്കുകയാണ്.', 'ഏകദേശം തയ്യാറായി, ഒരു നിമിഷം.'],
    photo: ['ഒരു നിമിഷം കാത്തിരിക്കൂ, ഉൽപ്പന്നത്തിന്റെ ഫോട്ടോ തയ്യാറാകുകയാണ്.', 'ഫോട്ടോ ഇപ്പോൾ തന്നെ തയ്യാറാകും.'],
    update: ['ഒരു നിമിഷം, നിങ്ങളുടെ മാറ്റങ്ങൾ തയ്യാറാക്കുകയാണ്.', 'ഏകദേശം കഴിഞ്ഞു, ഒരു നിമിഷം.'],
    share: ['നിങ്ങളുടെ സ്റ്റോർ ലിങ്കും വാട്സാപ്പ് ഷെയർ ഓപ്ഷനും തയ്യാറാക്കുകയാണ്.', 'ഇപ്പോൾ തന്നെ തുറക്കാം.'],
    general: ['കേട്ടു — ഒരു നിമിഷം, ഞാൻ പരിശോധിക്കുകയാണ്.', 'ഇപ്പോൾ തന്നെ മറുപടി തരാം, ഒരു നിമിഷം.']
  },
  hi: {
    delete: ['एक पल रुकिए, मैं स्टोर हटाने की तैयारी कर रही हूँ।', 'बस थोड़ा और, अभी पूरा हो रहा है।'],
    search: ['एक सेकंड रुकिए, मैं आपका स्टोर खोज रही हूँ।', 'बस अभी सही पेज खोल रही हूँ।'],
    create: ['एक पल रुकिए, मैं आपका नया स्टोर तैयार कर रही हूँ।', 'लगभग तैयार है, बस एक पल।'],
    photo: ['थोड़ा इंतज़ार कीजिए, प्रोडक्ट की फोटो बन रही है।', 'फोटो अभी तैयार हो रही है, धन्यवाद।'],
    update: ['एक सेकंड, मैं आपके बदलाव तैयार कर रही हूँ।', 'बस एक पल, लगभग तैयार है।'],
    share: ['आपका स्टोर लिंक और व्हाट्सएप शेयर ऑप्शन तैयार कर रही हूँ।', 'बस अभी तैयार है।'],
    general: ['जी, सुन लिया — एक पल रुकिए, मैं चेक कर रही हूँ।', 'बस एक सेकंड और, जवाब तैयार है।']
  },
  ar: {
    delete: ['لحظة من فضلك، أقوم بتجهيز حذف المتجر الآن.', 'ثوانٍ قليلة وسننتهي.'],
    search: ['لحظة واحدة، أبحث عن متجرك الآن.', 'أوشكت على فتح الصفحة لك.'],
    create: ['لحظة من فضلك، أقوم بإعداد متجرك الآن.', 'أوشكنا على الانتهاء.'],
    photo: ['انتظر قليلاً، يتم الآن إنشاء صورة المنتج.', 'الصورة قيد التجهيز، شكراً لصبرك.'],
    update: ['لحظة واحدة، أقوم بتجهيز التعديلات الآن.', 'أوشكت التعديلات على الانتهاء.'],
    share: ['أقوم بتجهيز رابط متجرك وخيارات المشاركة عبر واتساب.', 'جاهز خلال لحظات.'],
    general: ['حسناً، لحظة من فضلك بينما أتحقق من تفاصيل متجرك.', 'أعمل على طلبك، لحظة واحدة.']
  }
};

/** Returns [firstCheckIn, secondCheckIn] short spoken cues when a turn takes more than ~2 seconds. */
export function getInteractiveProgressMessages(opts: {
  text?: string;
  intent?: ProgressIntent;
  locale?: SupportedLanguage;
}): [string, string] {
  const intent = opts.intent || detectProgressIntent(opts.text || '');
  const lang = opts.locale || 'en';
  const table = PROGRESS_COPY[lang] || PROGRESS_COPY.en;
  return table[intent] || table.general;
}

const LIVE_ENCOURAGEMENTS: Record<SupportedLanguage, string[]> = {
  en: [
    'Still right here with you — putting the finishing touches on this step!',
    'Almost ready to show you on screen — thanks for hanging tight!',
    'Working smoothly in the background so your store looks super sharp!'
  ],
  ml: [
    'ഞാൻ കൂടെയുണ്ട് — ഇതാ അവസാന മിനുക്കുപണികൾ പൂർത്തിയാക്കുകയാണ്!',
    'ഏകദേശം റെഡിയായി, ഇപ്പോൾ തന്നെ സ്ക്രീനിൽ കാണാം!'
  ],
  hi: [
    'मैं यहीं हूँ — बस आखिरी टच दे रही हूँ, अभी स्क्रीन पर दिखेगा!',
    'लगभग तैयार है, बस एक छोटा सा पल और!'
  ],
  ar: [
    'ما زلت معك — أضع اللمسات الأخيرة الآن وستظهر النتيجة على الشاشة!',
    'أوشكنا على الانتهاء، شكراً لانتظارك!'
  ]
};

let narratorRotationCursor = 0;

/**
 * Generates unique, store-specific business tips weaving in the seller's real shop name and
 * product names whenever available, rotating across calls so it never feels repetitive.
 */
function buildPersonalizedStoreTips(opts: {
  storeName?: string;
  productNames?: string[];
  vertical: StoreVertical;
  locale: SupportedLanguage;
}): string[] {
  const cleanStore = (opts.storeName || '').trim();
  const cleanProducts = (opts.productNames || []).map((p) => p.trim()).filter(Boolean);
  const firstProd = cleanProducts[0];
  const secondProd = cleanProducts[1];
  const out: string[] = [];

  if (opts.locale === 'en') {
    if (cleanStore && firstProd) {
      if (opts.vertical === 'bakery_food') {
        out.push(
          `For ${cleanStore}, posting a photo of ${firstProd} on WhatsApp Status around 4 PM is the best time to catch evening cravings!`
        );
      } else if (opts.vertical === 'fashion_handloom') {
        out.push(
          `Buyers checking ${cleanStore} love seeing fabric and size details right under ${firstProd} so they can order in one tap!`
        );
      } else {
        out.push(
          `Tip for ${cleanStore}: spotlight ${firstProd} on your WhatsApp Status today with your store link to spark your first enquiries!`
        );
      }
    }
    if (cleanStore && firstProd && secondProd) {
      out.push(
        `Try bundling ${firstProd} and ${secondProd} as a combo offer in ${cleanStore} — combo packs easily boost WhatsApp order sizes!`
      );
    } else if (cleanStore) {
      out.push(
        `Once ${cleanStore} is ready, pin your store link in your WhatsApp profile and share it with 10 close friends for quick word-of-mouth orders!`
      );
    }
  } else if (opts.locale === 'ml' && cleanStore) {
    out.push(
      firstProd
        ? `${cleanStore}-ലെ ${firstProd} വാട്സാപ്പ് സ്റ്റാറ്റസിൽ സ്റ്റോർ ലിങ്കിനൊപ്പം പങ്കുവെച്ചാൽ വേഗത്തിൽ ഓർഡറുകൾ ലഭിക്കും!`
        : `${cleanStore} തയ്യാറായാൽ ഉടൻ വാട്സാപ്പ് സ്റ്റാറ്റസിലും കുടുംബ ഗ്രൂപ്പുകളിലും ലിങ്ക് ഷെയർ ചെയ്യൂ!`
    );
  } else if (opts.locale === 'hi' && cleanStore) {
    out.push(
      firstProd
        ? `${cleanStore} में ${firstProd} की फोटो और स्टोर लिंक व्हाट्सएप स्टेटस पर लगाएं — ग्राहक तुरंत ऑर्डर करेंगे!`
        : `${cleanStore} लाइव होते ही लिंक व्हाट्सएप स्टेटस और दोस्तों के साथ शेयर करें!`
    );
  } else if (opts.locale === 'ar' && cleanStore) {
    out.push(
      firstProd
        ? `نصيحة لمتجر ${cleanStore}: شارك صورة ${firstProd} مع رابط المتجر على حالة واتساب لجذب الطلبات بسرعة!`
        : `بمجرد جاهزية ${cleanStore}، شارك الرابط في حالة واتساب مع الأصدقاء والعائلة!`
    );
  }

  return out;
}

/**
 * Builds an ordered, non-repeating spoken narration feed for Asha's 7-second live companion loop:
 * interleaves what she is doing right now with unique, store-personalized WhatsApp selling tips.
 */
export function buildLiveNarratorFeed(opts: {
  text?: string;
  intent?: ProgressIntent;
  storeName?: string;
  productNames?: string[];
  category?: string;
  locale?: SupportedLanguage;
}): string[] {
  const lang = opts.locale || 'en';
  const vertical = detectStoreVertical(opts);
  const [firstCue, secondCue] = getInteractiveProgressMessages({
    text: opts.text,
    intent: opts.intent,
    locale: lang
  });
  const personalized = buildPersonalizedStoreTips({
    storeName: opts.storeName,
    productNames: opts.productNames,
    vertical,
    locale: lang
  });
  const tips = getStoreImageGenerationTips({
    storeName: opts.storeName,
    productNames: opts.productNames,
    category: opts.category,
    locale: lang
  });
  const extraTips = lang === 'en' ? TIPS_EN.general : lang === 'ml' ? TIPS_ML.general : lang === 'hi' ? TIPS_HI.general : TIPS_AR.general;
  const encouragements = LIVE_ENCOURAGEMENTS[lang] || LIVE_ENCOURAGEMENTS.en;

  const baseTips = Array.from(new Set([...tips, ...extraTips]));
  const offset = baseTips.length > 0 ? narratorRotationCursor % baseTips.length : 0;
  narratorRotationCursor = (narratorRotationCursor + 1) % 1000;
  const rotatedTips = [...personalized, ...baseTips.slice(offset), ...baseTips.slice(0, offset)];

  const feed: string[] = [];
  const pushUnique = (line?: string) => {
    const clean = (line || '').trim();
    if (clean && !feed.includes(clean)) feed.push(clean);
  };

  pushUnique(firstCue);
  pushUnique(rotatedTips[0]);
  pushUnique(secondCue);
  for (let i = 1; i < rotatedTips.length; i++) {
    pushUnique(rotatedTips[i]);
    if (encouragements[i - 1]) pushUnique(encouragements[i - 1]);
  }
  for (const e of encouragements) pushUnique(e);
  return feed;
}

export interface StoreImprovementPlan {
  headline: string;
  tips: string[];
  spokenSummary: string;
  quickReplies: string[];
}

/**
 * Inspects a newly launched (or existing) store and returns concrete, personalized
 * improvement tips tailored to what is actually missing or can boost WhatsApp orders.
 */
export function analyzeStoreImprovements(
  store: Pick<Store, 'name' | 'tagline' | 'description' | 'products' | 'templateId'>,
  locale: SupportedLanguage = 'en'
): StoreImprovementPlan {
  const products = store.products || [];
  const missingPhotos = products.filter((p) => !p.imageUrl);
  const missingDetails = products.filter((p) => !p.description?.trim() && !p.unit?.trim());
  const vertical = detectStoreVertical({
    storeName: store.name,
    productNames: products.map((p) => p.name),
    category: products[0]?.category
  });

  const tips: string[] = [];
  const quickReplies: string[] = ['Share on WhatsApp status'];

  if (missingPhotos.length > 0) {
    const sample = missingPhotos.slice(0, 2).map((p) => `"${p.name}"`).join(' and ');
    tips.push(
      `Add real camera or studio photos for ${sample} — items with clear photos get 2x more WhatsApp orders.`
    );
    quickReplies.push(`Add photo for ${missingPhotos[0].name}`);
  }
  if (products.length < 3) {
    tips.push(
      `Add 2–3 more popular items or a combo pack to "${store.name}" so buyers have more choices in one order.`
    );
    quickReplies.push('Add another product');
  }
  if (!store.tagline?.trim() || !store.description?.trim()) {
    tips.push(
      `Add a short tagline or delivery note for "${store.name}" (like delivery timing or home-made promise) to build instant buyer trust.`
    );
    quickReplies.push('Write a catchy tagline');
  }
  if (missingDetails.length > 0 && tips.length < 3) {
    tips.push(
      `Add portion size, weight, or fabric detail to "${missingDetails[0].name}" so shoppers order without needing to ask first.`
    );
  }
  if (tips.length < 3) {
    const verticalTip = (TIPS_EN[vertical] || TIPS_EN.general)[0];
    if (verticalTip) tips.push(verticalTip);
  }
  if (!quickReplies.includes('Try another theme')) {
    quickReplies.push('Try another theme');
  }

  const finalTips = tips.slice(0, 3);
  const headline = `Ways to get even more WhatsApp orders on "${store.name}":`;

  if (locale === 'ml') {
    return {
      headline: `"${store.name}" കൂടുതൽ ഓർഡറുകൾ നേടാനുള്ള നിർദ്ദേശങ്ങൾ:`,
      tips: finalTips,
      spokenSummary: `${store.name} ഇപ്പോൾ ലൈവാണ്! കൂടുതൽ ഓർഡറുകൾക്കായി ${
        missingPhotos.length > 0
          ? `${missingPhotos[0].name}-ന് ഫോട്ടോ ചേർക്കാം`
          : products.length < 3
          ? 'രണ്ടു ഉൽപ്പന്നങ്ങൾ കൂടി ചേർക്കാം'
          : 'ഇപ്പോൾ തന്നെ വാട്സാപ്പ് സ്റ്റാറ്റസിൽ ഷെയർ ചെയ്യാം'
      }.`,
      quickReplies: quickReplies.slice(0, 4)
    };
  }
  if (locale === 'hi') {
    return {
      headline: `"${store.name}" पर ज़्यादा व्हाट्सएप ऑर्डर पाने के सुझाव:`,
      tips: finalTips,
      spokenSummary: `${store.name} अब लाइव है! ज़्यादा ऑर्डर के लिए ${
        missingPhotos.length > 0
          ? `${missingPhotos[0].name} की फोटो जोड़ें`
          : products.length < 3
          ? 'दो और प्रोडक्ट जोड़ें'
          : 'अभी व्हाट्सएप स्टेटस पर शेयर करें'
      }।`,
      quickReplies: quickReplies.slice(0, 4)
    };
  }

  const spokenHighlight = finalTips[0]
    ? `Quick tip to boost orders on ${store.name}: ${finalTips[0].replace(/"/g, '')}`
    : `Share ${store.name} on your WhatsApp Status today to get your first orders!`;

  return {
    headline,
    tips: finalTips,
    spokenSummary: spokenHighlight,
    quickReplies: quickReplies.slice(0, 4)
  };
}
