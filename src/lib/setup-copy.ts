import type { SupportedLanguage } from './i18n';

const en = {
  account: 'Create your account', google: 'Continue with Google', emailAction: 'Use email',
  email: 'What’s your email address?', password: 'Create a password', passwordHelp: 'Use at least 8 characters.',
  country: 'Where is your business based?', countryLabel: 'Business country', currency: 'Which currency do you sell in?',
  fulfillment: 'How will customers get their orders?', pickup: 'Pickup', delivery: 'Delivery', both: 'Pickup and delivery',
  fee: 'What should delivery cost?', free: 'Free delivery', flat: 'Set a flat fee', chat: 'Confirm in WhatsApp',
  feeAmount: 'What’s your delivery fee?', products: 'Add your first 3 product pictures and details',
  productIntro: 'Start with one. You can add more later.', startProduct: 'Add a product', another: 'Add another product',
  productName: 'What’s the product called?', productPrice: 'How much does it cost?', productPhoto: 'Add a picture?',
  photoHelp: 'Add a picture from your phone. You can also skip this and add one later.', photo: 'Choose a picture',
  takePhoto: 'Take photo with camera', chooseGallery: 'Choose from gallery',
  skipPhoto: 'Skip picture', saveProduct: 'Save product', preview: 'Preview store', product: 'Product',
  saved: 'Draft saved', finish: 'Finish later', resume: 'Continue setup', starting: 'Getting your setup ready…',
  number: 'Business WhatsApp number', name: 'Store name', price: 'Price', language: 'Change language',
  invalid: 'Please check your answer and try again.', error: 'We couldn’t save that. Please try again.',
  photoError: 'Couldn’t add the picture. Try another picture or skip this step.',
  live: 'Your store is live', copy: 'Copy link', copied: 'Link copied', open: 'Open store',
  test: 'Try a test order', address: 'Your website link', reserved: 'Your link is reserved when you publish.',
  select: 'Choose one', firstProduct: 'Add one product to publish your store.'
};
type Copy = Record<keyof typeof en,string>;
export const SETUP_COPY: Record<SupportedLanguage, Copy> = {
  en,
  ml: {
    account:'അക്കൗണ്ട് ഉണ്ടാക്കുക',google:'Google ഉപയോഗിച്ച് തുടരുക',emailAction:'ഇമെയിൽ ഉപയോഗിക്കുക',email:'നിങ്ങളുടെ ഇമെയിൽ വിലാസം എന്താണ്?',password:'പാസ്‌വേഡ് ഉണ്ടാക്കുക',passwordHelp:'കുറഞ്ഞത് 8 അക്ഷരങ്ങൾ ഉപയോഗിക്കുക.',
    country:'നിങ്ങളുടെ ബിസിനസ് ഏത് രാജ്യത്താണ്?',countryLabel:'ബിസിനസിന്റെ രാജ്യം',currency:'ഏത് കറൻസിയിലാണ് നിങ്ങൾ വിൽക്കുന്നത്?',
    fulfillment:'ഓർഡറുകൾ എങ്ങനെ ഉപഭോക്താക്കൾക്ക് ലഭിക്കും?',pickup:'നേരിട്ട് വാങ്ങൽ',delivery:'ഡെലിവറി',both:'നേരിട്ട് വാങ്ങലും ഡെലിവറിയും',
    fee:'ഡെലിവറിക്ക് എത്ര ചെലവ് വരും?',free:'സൗജന്യ ഡെലിവറി',flat:'സ്ഥിര നിരക്ക്',chat:'WhatsApp വഴി സ്ഥിരീകരിക്കുക',feeAmount:'ഡെലിവറി നിരക്ക് എത്രയാണ്?',
    products:'ആദ്യത്തെ 3 ഉൽപ്പന്നങ്ങളുടെ ചിത്രങ്ങളും വിവരങ്ങളും ചേർക്കുക',productIntro:'ഒരെണ്ണത്തിൽ തുടങ്ങാം. ബാക്കിയുള്ളവ പിന്നീട് ചേർക്കാം.',startProduct:'ഉൽപ്പന്നം ചേർക്കുക',another:'മറ്റൊരു ഉൽപ്പന്നം ചേർക്കുക',
    productName:'ഉൽപ്പന്നത്തിന്റെ പേര് എന്താണ്?',productPrice:'ഇതിന്റെ വില എത്രയാണ്?',productPhoto:'ഒരു ചിത്രം ചേർക്കണോ?',photoHelp:'ഫോണിൽ നിന്ന് ചിത്രം ചേർക്കുക. വേണമെങ്കിൽ പിന്നീട് ചേർക്കാം.',photo:'ചിത്രം തിരഞ്ഞെടുക്കുക',takePhoto:'ക്യാമറ വഴി ഫോട്ടോ എടുക്കുക',chooseGallery:'ഗാലറിയിൽ നിന്ന് തിരഞ്ഞെടുക്കുക',skipPhoto:'ചിത്രം ഒഴിവാക്കുക',saveProduct:'ഉൽപ്പന്നം സംരക്ഷിക്കുക',preview:'കടയുടെ പ്രിവ്യൂ',product:'ഉൽപ്പന്നം',
    saved:'ഡ്രാഫ്റ്റ് സംരക്ഷിച്ചു',finish:'പിന്നീട് പൂർത്തിയാക്കാം',resume:'സജ്ജീകരണം തുടരുക',starting:'സജ്ജീകരണം തയ്യാറാക്കുന്നു…',number:'ബിസിനസ് WhatsApp നമ്പർ',name:'കടയുടെ പേര്',price:'വില',language:'ഭാഷ മാറ്റുക',
    invalid:'വിവരം പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',error:'സംരക്ഷിക്കാൻ കഴിഞ്ഞില്ല. വീണ്ടും ശ്രമിക്കുക.',photoError:'ചിത്രം ചേർക്കാനായില്ല. മറ്റൊരു ചിത്രം തിരഞ്ഞെടുക്കുക അല്ലെങ്കിൽ ഒഴിവാക്കുക.',
    live:'നിങ്ങളുടെ കട തുറന്നു',copy:'ലിങ്ക് പകർത്തുക',copied:'ലിങ്ക് പകർത്തി',open:'കട തുറക്കുക',test:'പരീക്ഷണ ഓർഡർ നോക്കുക',address:'നിങ്ങളുടെ വെബ്സൈറ്റ് ലിങ്ക്',reserved:'പ്രസിദ്ധീകരിക്കുമ്പോൾ ലിങ്ക് നിങ്ങൾക്കായി മാറ്റിവയ്ക്കും.',select:'ഒരെണ്ണം തിരഞ്ഞെടുക്കുക',firstProduct:'കട പ്രസിദ്ധീകരിക്കാൻ ഒരു ഉൽപ്പന്നം ചേർക്കുക.'
  },
  hi: {
    account:'अपना खाता बनाएँ',google:'Google से आगे बढ़ें',emailAction:'ईमेल इस्तेमाल करें',email:'आपका ईमेल पता क्या है?',password:'पासवर्ड बनाएँ',passwordHelp:'कम से कम 8 अक्षर इस्तेमाल करें।',
    country:'आपका कारोबार किस देश में है?',countryLabel:'कारोबार का देश',currency:'आप किस मुद्रा में बेचते हैं?',
    fulfillment:'ग्राहकों को ऑर्डर कैसे मिलेंगे?',pickup:'पिकअप',delivery:'डिलीवरी',both:'पिकअप और डिलीवरी',fee:'डिलीवरी का शुल्क कितना होगा?',free:'मुफ़्त डिलीवरी',flat:'तय शुल्क रखें',chat:'WhatsApp पर तय करें',feeAmount:'डिलीवरी शुल्क कितनी है?',
    products:'अपने पहले 3 प्रोडक्ट की तस्वीरें और जानकारी जोड़ें',productIntro:'एक से शुरू करें। बाकी बाद में जोड़ सकते हैं।',startProduct:'प्रोडक्ट जोड़ें',another:'एक और प्रोडक्ट जोड़ें',
    productName:'प्रोडक्ट का नाम क्या है?',productPrice:'इसकी कीमत कितनी है?',productPhoto:'तस्वीर जोड़ना चाहेंगे?',photoHelp:'फ़ोन से तस्वीर चुनें। आप इसे बाद में भी जोड़ सकते हैं।',photo:'तस्वीर चुनें',takePhoto:'कैमरे से फोटो लें',chooseGallery:'गैलरी से चुनें',skipPhoto:'तस्वीर छोड़ें',saveProduct:'प्रोडक्ट सेव करें',preview:'दुकान का प्रीव्यू देखें',product:'प्रोडक्ट',
    saved:'ड्राफ़्ट सेव हो गया',finish:'बाद में पूरा करें',resume:'सेटअप जारी रखें',starting:'आपका सेटअप तैयार हो रहा है…',number:'कारोबार का WhatsApp नंबर',name:'दुकान का नाम',price:'कीमत',language:'भाषा बदलें',
    invalid:'अपना जवाब जाँचें और फिर से कोशिश करें।',error:'सेव नहीं हो पाया। फिर से कोशिश करें।',photoError:'तस्वीर नहीं जुड़ पाई। दूसरी तस्वीर चुनें या इस चरण को छोड़ दें।',
    live:'आपकी दुकान खुल गई है',copy:'लिंक कॉपी करें',copied:'लिंक कॉपी हो गया',open:'दुकान खोलें',test:'एक टेस्ट ऑर्डर आज़माएँ',address:'आपकी वेबसाइट का लिंक',reserved:'प्रकाशित करते समय आपका लिंक तय होगा।',select:'एक विकल्प चुनें',firstProduct:'दुकान प्रकाशित करने से पहले एक प्रोडक्ट जोड़ें।'
  },
  ar: {
    account:'أنشئ حسابك',google:'تابع باستخدام Google',emailAction:'استخدم البريد الإلكتروني',email:'ما بريدك الإلكتروني؟',password:'أنشئ كلمة مرور',passwordHelp:'استخدم 8 أحرف على الأقل.',
    country:'في أي بلد يقع نشاطك التجاري؟',countryLabel:'بلد النشاط التجاري',currency:'بأي عملة تبيع؟',
    fulfillment:'كيف سيستلم العملاء طلباتهم؟',pickup:'استلام',delivery:'توصيل',both:'استلام وتوصيل',fee:'كم تبلغ رسوم التوصيل؟',free:'توصيل مجاني',flat:'حدد رسومًا ثابتة',chat:'تأكيد الرسوم عبر واتساب',feeAmount:'كم تبلغ رسوم التوصيل؟',
    products:'أضف صور وتفاصيل أول 3 منتجات',productIntro:'ابدأ بمنتج واحد. يمكنك إضافة المزيد لاحقًا.',startProduct:'أضف منتجًا',another:'أضف منتجًا آخر',
    productName:'ما اسم المنتج؟',productPrice:'كم سعره؟',productPhoto:'هل تريد إضافة صورة؟',photoHelp:'اختر صورة من هاتفك أو أضفها لاحقًا.',photo:'اختر صورة',takePhoto:'التقط صورة بالكاميرا',chooseGallery:'اختر من المعرض',skipPhoto:'تخطّ الصورة',saveProduct:'احفظ المنتج',preview:'عاين المتجر',product:'المنتج',
    saved:'تم حفظ المسودة',finish:'أكمل لاحقًا',resume:'تابع الإعداد',starting:'جارٍ تجهيز الإعداد…',number:'رقم واتساب للنشاط التجاري',name:'اسم المتجر',price:'السعر',language:'غيّر اللغة',
    invalid:'تحقق من الإجابة وحاول مرة أخرى.',error:'تعذر الحفظ. حاول مرة أخرى.',photoError:'تعذر إضافة الصورة. اختر صورة أخرى أو تخطّ هذه الخطوة.',
    live:'متجرك متاح الآن',copy:'انسخ الرابط',copied:'تم نسخ الرابط',open:'افتح المتجر',test:'جرّب طلبًا تجريبيًا',address:'رابط موقعك',reserved:'يتم حجز الرابط عند النشر.',select:'اختر أحد الخيارات',firstProduct:'أضف منتجًا قبل نشر المتجر.'
  }
};
