import type { SupportedLanguage } from './i18n';

const en = {
  cart:'Your cart', checkout:'Checkout', review:'Review your order message', continue:'Continue to checkout',
  reviewButton:'Review WhatsApp message', keep:'Keep shopping', back:'Back', close:'Close', subtotal:'Items subtotal',
  pickup:'Pickup', delivery:'Delivery', pickupInfo:'The seller will share pickup details in WhatsApp.',
  recipient:'To', name:'Your name', address:'Delivery address', addressHint:'Street, building, city, and postal code where applicable',
  different:'Use a different contact number', number:'Contact number, including the country code',
  same:'The seller can reply in the WhatsApp chat you send from.', payment:'Payment', cod:'Cash on delivery', upi:'UPI', payChat:'Confirm in WhatsApp',
  note:'Add a note', noteLabel:'Note for the seller', opens:'Open WhatsApp', send:'Tap Send in WhatsApp to share your order.',
  copy:'Copy order details', copied:'Order details copied.', copyManual:'Select and copy the message above.',
  invalid:'Enter a valid contact number, including the country code.',
  orderFor:'Order for', contactChat:'Contact via this WhatsApp chat', deliverTo:'Deliver to', total:'Total', feeUnknown:'To be confirmed',
  demo:'Test order preview. You can review the message and recipient here.',
  noNumber:'This store has not set a valid WhatsApp ordering number.', feesLater:'Select pickup or delivery at checkout.',
  remove:'Remove one', add:'Add one', catalogueChanged:'Prices or availability have changed. Please review your cart.',
  phoneLabel:'Your WhatsApp / Phone number', phoneHint:'So the seller can track & confirm your order',
  phoneInvalid:'Enter a valid phone number', orderViaWhatsapp:'Order via WhatsApp',
  orderSaved:'Order saved! Opening WhatsApp…', clearCart:'Done & clear cart', orderRefLabel:'Order ID'
};
type Copy = Record<keyof typeof en,string>;

export const CHECKOUT_COPY: Record<SupportedLanguage,Copy> = {
  en,
  ml: {
    cart:'നിങ്ങളുടെ കാർട്ട്',checkout:'ചെക്ക്ഔട്ട്',review:'ഓർഡർ സന്ദേശം പരിശോധിക്കുക',continue:'ചെക്ക്ഔട്ടിലേക്ക് പോകുക',reviewButton:'WhatsApp സന്ദേശം പരിശോധിക്കുക',keep:'ഷോപ്പിംഗ് തുടരുക',back:'പിന്നോട്ട്',close:'അടയ്ക്കുക',subtotal:'ഉൽപ്പന്നങ്ങളുടെ ആകെ വില',
    pickup:'നേരിട്ട് വാങ്ങൽ',delivery:'ഡെലിവറി',pickupInfo:'എവിടെ നിന്ന് വാങ്ങാമെന്ന് വിൽപ്പനക്കാരൻ WhatsApp വഴി അറിയിക്കും.',recipient:'സ്വീകർത്താവ്',name:'നിങ്ങളുടെ പേര്',address:'ഡെലിവറി വിലാസം',addressHint:'തെരുവ്, കെട്ടിടം, നഗരം, പിൻകോഡ്',
    different:'മറ്റൊരു ബന്ധപ്പെടാനുള്ള നമ്പർ നൽകുക',number:'രാജ്യത്തിന്റെ കോഡ് ഉൾപ്പെടെയുള്ള നമ്പർ',same:'നിങ്ങൾ സന്ദേശം അയയ്ക്കുന്ന WhatsApp ചാറ്റിൽ വിൽപ്പനക്കാരന് മറുപടി നൽകാം.',payment:'പണമടയ്ക്കൽ',cod:'ഡെലിവറി സമയത്ത് പണം',upi:'UPI',payChat:'WhatsApp വഴി സ്ഥിരീകരിക്കുക',
    note:'ഒരു കുറിപ്പ് ചേർക്കുക',noteLabel:'വിൽപ്പനക്കാരനുള്ള കുറിപ്പ്',opens:'WhatsApp തുറക്കുക',send:'ഓർഡർ പങ്കിടാൻ WhatsApp-ൽ അയയ്ക്കുക അമർത്തുക.',copy:'ഓർഡർ വിവരങ്ങൾ പകർത്തുക',copied:'ഓർഡർ വിവരങ്ങൾ പകർത്തി.',copyManual:'മുകളിലെ സന്ദേശം തിരഞ്ഞെടുത്ത് പകർത്തുക.',invalid:'രാജ്യത്തിന്റെ കോഡ് ഉൾപ്പെടുത്തി ശരിയായ നമ്പർ നൽകുക.',
    orderFor:'ഓർഡർ',contactChat:'ഈ WhatsApp ചാറ്റിലൂടെ ബന്ധപ്പെടുക',deliverTo:'ഡെലിവറി വിലാസം',total:'ആകെ',feeUnknown:'സ്ഥിരീകരിക്കാനുണ്ട്',demo:'ഇത് പരീക്ഷണ ഓർഡറാണ്. സന്ദേശവും സ്വീകർത്താവും ഇവിടെ പരിശോധിക്കാം.',noNumber:'കടയുടെ WhatsApp നമ്പർ നിലവിൽ ലഭ്യമല്ല.',feesLater:'ചെക്ക്ഔട്ടിൽ ഒരു ഡെലിവറി രീതി തിരഞ്ഞെടുക്കുക.',remove:'ഒരെണ്ണം കുറയ്ക്കുക',add:'ഒരെണ്ണം ചേർക്കുക',catalogueChanged:'വിലയിലോ ലഭ്യതയിലോ മാറ്റമുണ്ട്. കാർട്ട് പരിശോധിക്കുക.',
    phoneLabel:'നിങ്ങളുടെ WhatsApp / ഫോൺ നമ്പർ',phoneHint:'ഓർഡർ വിവരങ്ങൾ ട്രാക്ക് ചെയ്യാനും സ്ഥിരീകരിക്കാനും',phoneInvalid:'ശരിയായ ഫോൺ നമ്പർ നൽകുക',orderViaWhatsapp:'WhatsApp വഴി ഓർഡർ ചെയ്യുക',
    orderSaved:'ഓർഡർ സേവ് ചെയ്തു! WhatsApp തുറക്കുന്നു…',clearCart:'പൂർത്തിയായി, കാർട്ട് ഒഴിവാക്കുക',orderRefLabel:'ഓർഡർ നമ്പർ'
  },
  hi: {
    cart:'आपकी कार्ट',checkout:'चेकआउट',review:'अपना ऑर्डर संदेश देखें',continue:'चेकआउट पर जाएँ',reviewButton:'WhatsApp संदेश देखें',keep:'खरीदारी जारी रखें',back:'वापस',close:'बंद करें',subtotal:'सामान की कुल कीमत',
    pickup:'पिकअप',delivery:'डिलीवरी',pickupInfo:'विक्रेता WhatsApp पर पिकअप की जानकारी देगा।',recipient:'प्राप्तकर्ता',name:'आपका नाम',address:'डिलीवरी का पता',addressHint:'सड़क, मकान, शहर और पिन कोड',different:'दूसरा संपर्क नंबर इस्तेमाल करें',number:'देश के कोड सहित संपर्क नंबर',same:'विक्रेता उसी WhatsApp चैट में जवाब दे सकता है जिससे आप संदेश भेजेंगे।',payment:'भुगतान',cod:'डिलीवरी पर नकद',upi:'UPI',payChat:'WhatsApp पर तय करें',
    note:'नोट जोड़ें',noteLabel:'विक्रेता के लिए नोट',opens:'WhatsApp खोलें',send:'ऑर्डर भेजने के लिए WhatsApp में भेजें दबाएँ।',copy:'ऑर्डर की जानकारी कॉपी करें',copied:'ऑर्डर की जानकारी कॉपी हो गई।',copyManual:'ऊपर दिया संदेश चुनकर कॉपी करें।',invalid:'देश के कोड सहित सही नंबर डालें।',
    orderFor:'ऑर्डर',contactChat:'इसी WhatsApp चैट में संपर्क करें',deliverTo:'डिलीवरी का पता',total:'कुल',feeUnknown:'बाद में तय होगा',demo:'यह एक टेस्ट ऑर्डर है। आप यहाँ संदेश और प्राप्तकर्ता देख सकते हैं।',noNumber:'इस स्टोर का WhatsApp नंबर उपलब्ध नहीं है।',feesLater:'चेकआउट पर पिकअप या डिलीवरी चुनें।',remove:'एक कम करें',add:'एक जोड़ें',catalogueChanged:'कीमत या उपलब्धता बदल गई है। कृपया कार्ट देखें।',
    phoneLabel:'आपका WhatsApp / फ़ोन नंबर',phoneHint:'ताकि विक्रेता आपका ऑर्डर ट्रैक और कन्फ़र्म कर सके',phoneInvalid:'सही फ़ोन नंबर दर्ज करें',orderViaWhatsapp:'WhatsApp से ऑर्डर करें',
    orderSaved:'ऑर्डर सेव हो गया! WhatsApp खुल रहा है…',clearCart:'पूर्ण, कार्ट साफ़ करें',orderRefLabel:'ऑर्डर आईडी'
  },
  ar: {
    cart:'سلة المشتريات',checkout:'إتمام الطلب',review:'راجع رسالة طلبك',continue:'تابع لإتمام الطلب',reviewButton:'راجع رسالة واتساب',keep:'تابع التسوق',back:'رجوع',close:'إغلاق',subtotal:'مجموع المنتجات',
    pickup:'استلام',delivery:'توصيل',pickupInfo:'سيشارك البائع تفاصيل الاستلام عبر واتساب.',recipient:'إلى',name:'اسمك',address:'عنوان التوصيل',addressHint:'الشارع والمبنى والمدينة والرمز البريدي عند الحاجة',different:'استخدم رقم اتصال آخر',number:'رقم الاتصال مع مفتاح الدولة',same:'يمكن للبائع الرد في المحادثة التي ترسل منها.',payment:'الدفع',cod:'الدفع عند الاستلام',upi:'UPI',payChat:'التأكيد عبر واتساب',
    note:'أضف ملاحظة',noteLabel:'ملاحظة للبائع',opens:'افتح واتساب',send:'اضغط إرسال في واتساب لمشاركة طلبك.',copy:'انسخ تفاصيل الطلب',copied:'تم نسخ تفاصيل الطلب.',copyManual:'حدد الرسالة أعلاه وانسخها.',invalid:'أدخل رقمًا صالحًا مع مفتاح الدولة.',
    orderFor:'طلب من',contactChat:'التواصل عبر محادثة واتساب هذه',deliverTo:'عنوان التوصيل',total:'الإجمالي',feeUnknown:'بانتظار التأكيد',demo:'معاينة طلب تجريبي. يمكنك مراجعة الرسالة والمستلم هنا.',noNumber:'رقم واتساب لهذا المتجر غير متاح.',feesLater:'اختر استلامًا أو توصيلًا عند إتمام الطلب.',remove:'أزل واحدة',add:'أضف واحدة',catalogueChanged:'تغير السعر أو التوفر. يرجى مراجعة السلة.',
    phoneLabel:'رقم واتساب / الهاتف الخاص بك',phoneHint:'ليتمكن البائع من متابعة طلبك وتأكيده',phoneInvalid:'أدخل رقم هاتف صحيحًا',orderViaWhatsapp:'اطلب عبر واتساب',
    orderSaved:'تم حفظ الطلب! جارٍ فتح واتساب…',clearCart:'تم، مسح السلة',orderRefLabel:'رقم الطلب'
  }
};
