import { defineCopy } from '@/lib/i18n';

export const TOUR_UI_COPY = defineCopy({
  en: {
    guideBadge: 'Guide',
    guideMe: 'Guide Me',
    stepOf: 'Tour · Step {current} of {total}',
    optional: 'Optional',
    back: 'Back',
    skip: 'Skip',
    next: 'Next',
    done: 'Done',
    closeAria: 'Close Guided Tour',
    startAria: 'Start Guided Tour'
  },
  ml: {
    guideBadge: 'ഗൈഡ്',
    guideMe: 'സഹായം',
    stepOf: 'ടൂർ · ഘട്ടം {current} / {total}',
    optional: 'ഐച്ഛികം',
    back: 'പിന്നിലേക്ക്',
    skip: 'ഒഴിവാക്കുക',
    next: 'അടുത്തത്',
    done: 'പൂർത്തിയായി',
    closeAria: 'ഗൈഡ് അടയ്ക്കുക',
    startAria: 'ഗൈഡ് ടൂർ തുടങ്ങുക'
  },
  hi: {
    guideBadge: 'गाइड',
    guideMe: 'गाइड करें',
    stepOf: 'टूर · चरण {current} / {total}',
    optional: 'वैकल्पिक',
    back: 'पीछे',
    skip: 'छोड़ें',
    next: 'अगला',
    done: 'हो गया',
    closeAria: 'गाइड बंद करें',
    startAria: 'गाइड टूर शुरू करें'
  },
  ar: {
    guideBadge: 'دليل',
    guideMe: 'أرشدني',
    stepOf: 'الجولة · الخطوة {current} من {total}',
    optional: 'اختياري',
    back: 'رجوع',
    skip: 'تخطي',
    next: 'التالي',
    done: 'تم',
    closeAria: 'إغلاق الجولة الإرشادية',
    startAria: 'بدء الجولة الإرشادية'
  }
});

export interface TourStepText {
  title: string;
  description: string;
}

export type TourStepId =
  | 'home-returning-dashboard'
  | 'home-returning-orders'
  | 'home-profile'
  | 'home-create-store'
  | 'home-login'
  | 'onb-done-wa'
  | 'onb-done-extras'
  | 'onb-done-dashboard'
  | 'onb-google'
  | 'onb-country'
  | 'onb-name'
  | 'onb-next'
  | 'onb-phone-modal'
  | 'onb-confirm-publish'
  | 'onb-preview-details'
  | 'onb-preview-publish'
  | 'onb-photo'
  | 'onb-prod-name'
  | 'onb-prod-price'
  | 'onb-prod-save'
  | 'dash-signin'
  | 'orders-store-filter'
  | 'orders-status-filter'
  | 'orders-update-status'
  | 'editor-tabs'
  | 'editor-add-product'
  | 'dash-quick-share'
  | 'dash-open-editor'
  | 'dash-orders-tab'
  | 'sf-add-to-cart'
  | 'sf-view-cart'
  | 'login-google'
  | 'login-new-store'
  | 'default-tour';

export const TOUR_STEPS_COPY = defineCopy<Record<TourStepId, TourStepText>>({
  en: {
    'home-returning-dashboard': {
      title: 'Manage or share your website',
      description: 'Tap here to open your stores list, copy your link, or edit products.'
    },
    'home-returning-orders': {
      title: 'Track customer orders',
      description: 'Check all WhatsApp orders across your stores in one Unified Orders Dashboard.'
    },
    'home-profile': {
      title: 'Your profile & quick menu',
      description: 'Access your stores, orders, or create another store anytime from the top-right profile icon.'
    },
    'home-create-store': {
      title: 'Start your WhatsApp store',
      description: 'Tap "Create your website" to launch your store in 2 minutes — zero coding needed.'
    },
    'home-login': {
      title: 'Already have a store?',
      description: 'Existing sellers can sign in from the top-right Seller Login button anytime.'
    },
    'onb-done-wa': {
      title: 'Share your website on WhatsApp',
      description: 'Tap here to forward your store link directly to customers or WhatsApp groups.'
    },
    'onb-done-extras': {
      title: 'Copy link or post WhatsApp Status',
      description: 'You can also copy your link or download a ready-made Status poster.'
    },
    'onb-done-dashboard': {
      title: 'Open your dashboard',
      description: 'Manage products, orders, and QR codes anytime from your Stores Dashboard.'
    },
    'onb-google': {
      title: 'Sign in with Google',
      description: 'One click saves your store securely so you can edit it anytime.'
    },
    'onb-country': {
      title: 'Choose your country (optional)',
      description: 'Pick where your shop is based to auto-set your currency, or skip to keep the default.'
    },
    'onb-name': {
      title: 'Enter your store name',
      description: 'Type your shop name here — your permanent store link is created automatically.'
    },
    'onb-next': {
      title: 'Continue to products',
      description: 'Tap Next to add your first 1–3 products.'
    },
    'onb-phone-modal': {
      title: 'Enter your WhatsApp number',
      description: 'Buyers will send their orders straight to this WhatsApp chat.'
    },
    'onb-confirm-publish': {
      title: 'Publish your website live',
      description: 'Tap here to reserve your store link and share it on WhatsApp.'
    },
    'onb-preview-details': {
      title: 'Edit details (optional)',
      description: 'Want to add a tagline or edit products? Tap here, or skip straight to publishing.'
    },
    'onb-preview-publish': {
      title: 'Publish your website',
      description: 'Happy with your store preview? Tap Publish at the bottom to enter your WhatsApp number.'
    },
    'onb-photo': {
      title: 'Add a product photo (optional)',
      description: 'Take a photo with your camera or upload from gallery — or skip to add without a photo.'
    },
    'onb-prod-name': {
      title: 'Type the product name',
      description: 'For example: Homemade Chocolate Cake or Cotton Saree.'
    },
    'onb-prod-price': {
      title: 'Set the price',
      description: 'Enter the selling price in your local currency.'
    },
    'onb-prod-save': {
      title: 'Save or preview your store',
      description: 'Save and add up to 3 items, or jump straight to your full-screen store preview.'
    },
    'dash-signin': {
      title: 'Sign in to view your stores',
      description: 'Log in with Google to manage your catalogs, share links, and track orders.'
    },
    'orders-store-filter': {
      title: 'Filter by store (optional)',
      description: 'View orders across all your stores at once, or pick a single store.'
    },
    'orders-status-filter': {
      title: 'Filter by order status (optional)',
      description: 'Quickly switch between Pending, Delivered, and Cancelled orders.'
    },
    'orders-update-status': {
      title: 'Update order status & follow up',
      description: 'Mark orders Pending, Delivered, or Cancelled, or message the buyer on WhatsApp.'
    },
    'editor-tabs': {
      title: 'Switch between Catalog, Share & Settings',
      description: 'Manage products in Catalog, get QR & Status posters in Share, or configure delivery in Settings.'
    },
    'editor-add-product': {
      title: 'Add or update products (optional)',
      description: 'Tap Upload New Product to add items, change prices, or toggle stock.'
    },
    'dash-quick-share': {
      title: '1-tap Copy Link or Share on WhatsApp',
      description: 'Copy your store URL or send it straight to customers on WhatsApp.'
    },
    'dash-open-editor': {
      title: 'Edit Catalog, Share QR, or Settings',
      description: 'Tap Manage Store to update prices, download QR codes, or set delivery charges.'
    },
    'dash-orders-tab': {
      title: 'Track all orders in one place (optional)',
      description: 'Switch to the Orders tab to see every WhatsApp order across all your stores.'
    },
    'sf-add-to-cart': {
      title: 'Pick your items',
      description: 'Tap + Add to add products to your cart — no customer login required.'
    },
    'sf-view-cart': {
      title: 'Order via WhatsApp',
      description: 'Open your cart, enter your phone number & address, and send your order on WhatsApp.'
    },
    'login-google': {
      title: 'Sign in with Google',
      description: 'Existing sellers tap Continue with Google to open their stores & orders.'
    },
    'login-new-store': {
      title: 'New to KadaLink? (optional)',
      description: 'Start creating a new WhatsApp ordering website in 2 minutes.'
    },
    'default-tour': {
      title: 'Need help navigating?',
      description: 'Tap the Guide helper in the bottom-right anytime for step-by-step highlights.'
    }
  },
  ml: {
    'home-returning-dashboard': {
      title: 'വെബ്സൈറ്റ് നിയന്ത്രിക്കൂ / ഷെയർ ചെയ്യൂ',
      description: 'സ്റ്റോറുകൾ കാണാനും ലിങ്ക് കോപ്പി ചെയ്യാനും ഉൽപ്പന്നങ്ങൾ മാറ്റാനും ഇവിടെ ടാപ്പ് ചെയ്യൂ.'
    },
    'home-returning-orders': {
      title: 'ഓർഡറുകൾ കാണുക',
      description: 'എല്ലാ സ്റ്റോറുകളിലെയും വാട്സാപ്പ് ഓർഡറുകൾ ഒരിടത്ത് പരിശോധിക്കൂ.'
    },
    'home-profile': {
      title: 'പ്രൊഫൈലും ക്വിക്ക് മെനുവും',
      description: 'സ്റ്റോറുകളിലേക്കോ പുതിയ സ്റ്റോർ തുടങ്ങുന്നതിനോ മുകളിലെ പ്രൊഫൈൽ ഐക്കൺ ഉപയോഗിക്കൂ.'
    },
    'home-create-store': {
      title: 'വാട്സാപ്പ് സ്റ്റോർ തുടങ്ങൂ',
      description: 'കോഡിംഗ് ഇല്ലാതെ 2 മിനിറ്റിൽ വെബ്സൈറ്റ് തുടങ്ങാൻ ഇവിടെ ടാപ്പ് ചെയ്യൂ.'
    },
    'home-login': {
      title: 'നേരത്തെ സ്റ്റോർ ഉണ്ടോ?',
      description: 'നിലവിലുള്ള വിൽപ്പനക്കാർക്ക് മുകളിൽ വലതുവശത്തുള്ള ലോഗിൻ വഴി പ്രവേശിക്കാം.'
    },
    'onb-done-wa': {
      title: 'വെബ്സൈറ്റ് വാട്സാപ്പിൽ ഷെയർ ചെയ്യൂ',
      description: 'ഉപഭോക്താക്കൾക്കും ഗ്രൂപ്പുകൾക്കും നിങ്ങളുടെ സ്റ്റോർ ലിങ്ക് അയക്കൂ.'
    },
    'onb-done-extras': {
      title: 'ലിങ്ക് കോപ്പി അല്ലെങ്കിൽ സ്റ്റാറ്റസ്',
      description: 'ലിങ്ക് കോപ്പി ചെയ്യാനോ വാട്സാപ്പ് സ്റ്റാറ്റസ് പോസ്റ്റർ ഡൗൺലോഡ് ചെയ്യാനോ ടാപ്പ് ചെയ്യൂ.'
    },
    'onb-done-dashboard': {
      title: 'ഡാഷ്ബോർഡ് തുറക്കുക',
      description: 'ഉൽപ്പന്നങ്ങളും ഓർഡറുകളും ക്യുആർ കോഡും ഡാഷ്ബോർഡിൽ നിയന്ത്രിക്കാം.'
    },
    'onb-google': {
      title: 'ഗൂഗിൾ വഴി സൈൻ ഇൻ ചെയ്യൂ',
      description: 'നിങ്ങളുടെ സ്റ്റോർ സുരക്ഷിതമായി സേവ് ചെയ്യാൻ ഒറ്റ ക്ലിക്കിൽ ലോഗിൻ ചെയ്യൂ.'
    },
    'onb-country': {
      title: 'രാജ്യം തിരഞ്ഞെടുക്കൂ (ഐച്ഛികം)',
      description: 'കറൻസി സജ്ജമാക്കാൻ രാജ്യം മാറ്റാം, അല്ലെങ്കിൽ അടുത്തതിലേക്ക് പോകാം.'
    },
    'onb-name': {
      title: 'കടയുടെ പേര് നൽകൂ',
      description: 'ഇവിടെ ഷോപ്പിന്റെ പേര് ടൈപ്പ് ചെയ്യൂ — നിങ്ങളുടെ സ്ഥിര ലിങ്ക് തനിയെ തയ്യാറാകും.'
    },
    'onb-next': {
      title: 'ഉൽപ്പന്നങ്ങളിലേക്ക് പോകാം',
      description: 'ആദ്യത്തെ 1–3 ഉൽപ്പന്നങ്ങൾ ചേർക്കാൻ അടുത്തത് ടാപ്പ് ചെയ്യൂ.'
    },
    'onb-phone-modal': {
      title: 'വാട്സാപ്പ് നമ്പർ നൽകൂ',
      description: 'ഉപഭോക്താക്കളുടെ ഓർഡറുകൾ നേരെ ഈ വാട്സാപ്പ് നമ്പറിലേക്ക് എത്തും.'
    },
    'onb-confirm-publish': {
      title: 'വെബ്സൈറ്റ് പബ്ലിഷ് ചെയ്യൂ',
      description: 'ലിങ്ക് തയ്യാറാക്കി വാട്സാപ്പിൽ ഷെയർ ചെയ്യാൻ ഇവിടെ ടാപ്പ് ചെയ്യൂ.'
    },
    'onb-preview-details': {
      title: 'വിവരങ്ങൾ മാറ്റാം (ഐച്ഛികം)',
      description: 'ടാഗ്‌ലൈനോ ഉൽപ്പന്നങ്ങളോ മാറ്റണമെങ്കിൽ ഇവിടെ ടാപ്പ് ചെയ്യൂ, അല്ലെങ്കിൽ പബ്ലിഷ് ചെയ്യാം.'
    },
    'onb-preview-publish': {
      title: 'വെബ്സൈറ്റ് പബ്ലിഷ് ചെയ്യൂ',
      description: 'പ്രിവ്യൂ ഇഷ്ടമായെങ്കിൽ വാട്സാപ്പ് നമ്പർ നൽകാൻ താഴെയുള്ള പബ്ലിഷ് ടാപ്പ് ചെയ്യൂ.'
    },
    'onb-photo': {
      title: 'ഉൽപ്പന്ന ഫോട്ടോ ചേർക്കൂ (ഐച്ഛികം)',
      description: 'ക്യാമറയിലൂടെയോ ഗാലറിയിലൂടെയോ ഫോട്ടോ ചേർക്കാം — അല്ലെങ്കിൽ ഒഴിവാക്കാം.'
    },
    'onb-prod-name': {
      title: 'ഉൽപ്പന്നത്തിന്റെ പേര് എഴുതൂ',
      description: 'ഉദാഹരണം: ഹോംമെയ്ഡ് ചോക്ലേറ്റ് കേക്ക് അല്ലെങ്കിൽ കോട്ടൺ സാരി.'
    },
    'onb-prod-price': {
      title: 'വില നൽകൂ',
      description: 'നിങ്ങളുടെ പ്രാദേശിക കറൻസിയിൽ വില എഴുതൂ.'
    },
    'onb-prod-save': {
      title: 'സേവ് ചെയ്യൂ അല്ലെങ്കിൽ പ്രിവ്യൂ കാണൂ',
      description: '3 ഉൽപ്പന്നങ്ങൾ വരെ ചേർക്കാം, അല്ലെങ്കിൽ നേരിട്ട് സ്റ്റോർ പ്രിവ്യൂ കാണൂ.'
    },
    'dash-signin': {
      title: 'സ്റ്റോറുകൾ കാണാൻ സൈൻ ഇൻ ചെയ്യൂ',
      description: 'കാറ്റലോഗും ലിങ്കുകളും ഓർഡറുകളും നിയന്ത്രിക്കാൻ ഗൂഗിൾ വഴി ലോഗിൻ ചെയ്യൂ.'
    },
    'orders-store-filter': {
      title: 'സ്റ്റോർ തിരഞ്ഞെടുക്കൂ (ഐച്ഛികം)',
      description: 'എല്ലാ സ്റ്റോറുകളുടെയും ഓർഡറുകളോ ഒരു സ്റ്റോറിന്റെയോ ഓർഡറുകൾ കാണാം.'
    },
    'orders-status-filter': {
      title: 'സ്റ്റാറ്റസ് ഫിൽട്ടർ (ഐച്ഛികം)',
      description: 'Pending, Delivered, Cancelled എന്നിവ വേഗത്തിൽ മാറ്റി നോക്കൂ.'
    },
    'orders-update-status': {
      title: 'ഓർഡർ സ്റ്റാറ്റസ് മാറ്റൂ',
      description: 'ഓർഡർ സ്റ്റാറ്റസ് അപ്‌ഡേറ്റ് ചെയ്യുകയോ വാട്സാപ്പിൽ മെസ്സേജ് അയക്കുകയോ ചെയ്യാം.'
    },
    'editor-tabs': {
      title: 'കാറ്റലോഗ്, ഷെയർ, സെറ്റിംഗ്സ്',
      description: 'ഉൽപ്പന്നങ്ങൾ, ക്യുആർ/സ്റ്റാറ്റസ് പോസ്റ്ററുകൾ, ഡെലിവറി എന്നിവ ഇവിടെ മാറ്റാം.'
    },
    'editor-add-product': {
      title: 'ഉൽപ്പന്നം ചേർക്കൂ / മാറ്റൂ (ഐച്ഛികം)',
      description: 'പുതിയ ഉൽപ്പന്നങ്ങൾ ചേർക്കാനോ വില/സ്റ്റോക്ക് മാറ്റാനോ ഇവിടെ ടാപ്പ് ചെയ്യൂ.'
    },
    'dash-quick-share': {
      title: '1-ടാപ്പ് ലിങ്ക് കോപ്പി / വാട്സാപ്പ് ഷെയർ',
      description: 'സ്റ്റോർ ലിങ്ക് കോപ്പി ചെയ്യുകയോ നേരെ ഉപഭോക്താക്കൾക്ക് അയക്കുകയോ ചെയ്യാം.'
    },
    'dash-open-editor': {
      title: 'കാറ്റലോഗ്, ക്യുആർ, സെറ്റിംഗ്സ്',
      description: 'വില മാറ്റാനും ക്യുആർ ഡൗൺലോഡ് ചെയ്യാനും സ്റ്റോർ നിയന്ത്രിക്കുക ടാപ്പ് ചെയ്യൂ.'
    },
    'dash-orders-tab': {
      title: 'എല്ലാ ഓർഡറുകളും ഒരിടത്ത് (ഐച്ഛികം)',
      description: 'നിങ്ങളുടെ എല്ലാ സ്റ്റോറുകളിലെയും ഓർഡറുകൾ കാണാൻ ഓർഡറുകൾ ടാബിലേക്ക് മാറൂ.'
    },
    'sf-add-to-cart': {
      title: 'ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുക്കൂ',
      description: 'ലോഗിൻ ഇല്ലാതെ തന്നെ കാർട്ടിലേക്ക് ചേർക്കാൻ + Add ടാപ്പ് ചെയ്യൂ.'
    },
    'sf-view-cart': {
      title: 'വാട്സാപ്പ് വഴി ഓർഡർ ചെയ്യൂ',
      description: 'കാർട്ട് തുറന്ന് ഫോൺ നമ്പറും വിലാസവും നൽകി വാട്സാപ്പിൽ ഓർഡർ അയക്കൂ.'
    },
    'login-google': {
      title: 'ഗൂഗിൾ വഴി സൈൻ ഇൻ ചെയ്യൂ',
      description: 'സ്റ്റോറുകളും ഓർഡറുകളും തുറക്കാൻ ഗൂഗിൾ വഴി തുടരുക ടാപ്പ് ചെയ്യൂ.'
    },
    'login-new-store': {
      title: 'KadaLink-ൽ പുതിയതാണോ? (ഐച്ഛികം)',
      description: '2 മിനിറ്റിൽ പുതിയ വാട്സാപ്പ് ഓർഡറിംഗ് വെബ്സൈറ്റ് തുടങ്ങാം.'
    },
    'default-tour': {
      title: 'സഹായം വേണോ?',
      description: 'ഓരോ ഘട്ടവും ഹൈലൈറ്റ് ചെയ്ത് കാണാൻ താഴെ വലതുവശത്തുള്ള ഗൈഡ് ബട്ടൺ ടാപ്പ് ചെയ്യൂ.'
    }
  },
  hi: {
    'home-returning-dashboard': {
      title: 'अपनी वेबसाइट प्रबंधित या शेयर करें',
      description: 'अपने स्टोर खोलने, लिंक कॉपी करने या प्रोडक्ट बदलने के लिए यहाँ टैप करें।'
    },
    'home-returning-orders': {
      title: 'ग्राहक ऑर्डर देखें',
      description: 'अपने सभी स्टोर के WhatsApp ऑर्डर एक ही डैशबोर्ड में देखें।'
    },
    'home-profile': {
      title: 'प्रोफ़ाइल और क्विक मेनू',
      description: 'ऊपर दाएँ प्रोफ़ाइल आइकन से स्टोर, ऑर्डर या नया स्टोर खोलें।'
    },
    'home-create-store': {
      title: 'अपना WhatsApp स्टोर शुरू करें',
      description: 'बिना कोडिंग के 2 मिनट में वेबसाइट शुरू करने के लिए यहाँ टैप करें।'
    },
    'home-login': {
      title: 'पहले से स्टोर है?',
      description: 'मौजूदा विक्रेता ऊपर दाएँ बटन से कभी भी लॉगिन कर सकते हैं।'
    },
    'onb-done-wa': {
      title: 'WhatsApp पर वेबसाइट शेयर करें',
      description: 'अपना स्टोर लिंक ग्राहकों या ग्रुप में भेजने के लिए टैप करें।'
    },
    'onb-done-extras': {
      title: 'लिंक कॉपी या स्टेटस पोस्टर',
      description: 'आप लिंक कॉपी कर सकते हैं या WhatsApp स्टेटस पोस्टर डाउनलोड कर सकते हैं।'
    },
    'onb-done-dashboard': {
      title: 'डैशबोर्ड खोलें',
      description: 'अपने स्टोर डैशबोर्ड से प्रोडक्ट, ऑर्डर और QR कोड मैनेज करें।'
    },
    'onb-google': {
      title: 'Google से साइन इन करें',
      description: 'एक क्लिक में अपना स्टोर सुरक्षित सेव करें ताकि कभी भी एडिट कर सकें।'
    },
    'onb-country': {
      title: 'अपना देश चुनें (वैकल्पिक)',
      description: 'मुद्रा सेट करने के लिए देश चुनें, या डिफ़ॉल्ट रखने के लिए छोड़ें।'
    },
    'onb-name': {
      title: 'अपने स्टोर का नाम लिखें',
      description: 'यहाँ दुकान का नाम लिखें — आपका स्थायी लिंक अपने-आप बन जाएगा।'
    },
    'onb-next': {
      title: 'प्रोडक्ट्स पर आगे बढ़ें',
      description: 'अपने पहले 1–3 प्रोडक्ट जोड़ने के लिए अगला टैप करें।'
    },
    'onb-phone-modal': {
      title: 'अपना WhatsApp नंबर लिखें',
      description: 'ग्राहकों के ऑर्डर सीधे इसी WhatsApp चैट पर आएंगे।'
    },
    'onb-confirm-publish': {
      title: 'अपनी वेबसाइट लाइव करें',
      description: 'अपना स्टोर लिंक पक्का करने और WhatsApp पर शेयर करने के लिए टैप करें।'
    },
    'onb-preview-details': {
      title: 'विवरण बदलें (वैकल्पिक)',
      description: 'टैगलाइन या प्रोडक्ट बदलना है? यहाँ टैप करें, या सीधे पब्लिश करें।'
    },
    'onb-preview-publish': {
      title: 'अपनी वेबसाइट पब्लिश करें',
      description: 'प्रिव्यू पसंद आया? WhatsApp नंबर डालने के लिए नीचे पब्लिश पर टैप करें।'
    },
    'onb-photo': {
      title: 'प्रोडक्ट फोटो जोड़ें (वैकल्पिक)',
      description: 'कैमरे से फोटो लें या गैलरी से चुनें — या बिना फोटो के आगे बढ़ें।'
    },
    'onb-prod-name': {
      title: 'प्रोडक्ट का नाम लिखें',
      description: 'उदाहरण: होममेड चॉकलेट केक या कॉटन साड़ी।'
    },
    'onb-prod-price': {
      title: 'कीमत लिखें',
      description: 'अपनी मुद्रा में बिक्री कीमत दर्ज करें।'
    },
    'onb-prod-save': {
      title: 'सेव करें या प्रिव्यू देखें',
      description: '3 तक आइटम सेव करें या सीधे पूरे स्टोर का प्रिव्यू देखें।'
    },
    'dash-signin': {
      title: 'स्टोर देखने के लिए साइन इन करें',
      description: 'कैटलॉग, लिंक और ऑर्डर मैनेज करने के लिए Google से लॉगिन करें।'
    },
    'orders-store-filter': {
      title: 'स्टोर से फ़िल्टर करें (वैकल्पिक)',
      description: 'सभी स्टोर के ऑर्डर साथ देखें या किसी एक स्टोर को चुनें।'
    },
    'orders-status-filter': {
      title: 'ऑर्डर स्टेटस फ़िल्टर (वैकल्पिक)',
      description: 'Pending, Delivered और Cancelled ऑर्डर के बीच तुरंत बदलें।'
    },
    'orders-update-status': {
      title: 'स्टेटस बदलें और संदेश भेजें',
      description: 'ऑर्डर का स्टेटस अपडेट करें या ग्राहक को WhatsApp पर मैसेज करें।'
    },
    'editor-tabs': {
      title: 'कैटलॉग, शेयर और सेटिंग्स बदलें',
      description: 'कैटलॉग में प्रोडक्ट, शेयर में QR/स्टेटस पोस्टर, और सेटिंग्स में डिलीवरी चुनें।'
    },
    'editor-add-product': {
      title: 'प्रोडक्ट जोड़ें या बदलें (वैकल्पिक)',
      description: 'नया आइटम जोड़ने, कीमत या स्टॉक बदलने के लिए यहाँ टैप करें।'
    },
    'dash-quick-share': {
      title: '1-टैप कॉपी या WhatsApp शेयर',
      description: 'स्टोर URL कॉपी करें या सीधे ग्राहकों को WhatsApp पर भेजें।'
    },
    'dash-open-editor': {
      title: 'कैटलॉग, QR या सेटिंग्स बदलें',
      description: 'कीमत बदलने, QR डाउनलोड करने या डिलीवरी शुल्क सेट करने के लिए मैनेज पर टैप करें।'
    },
    'dash-orders-tab': {
      title: 'सभी ऑर्डर एक जगह देखें (वैकल्पिक)',
      description: 'सभी स्टोर के WhatsApp ऑर्डर देखने के लिए ऑर्डर टैब पर जाएँ।'
    },
    'sf-add-to-cart': {
      title: 'अपने आइटम चुनें',
      description: 'कार्ट में जोड़ने के लिए + Add टैप करें — ग्राहक लॉगिन ज़रूरी नहीं है।'
    },
    'sf-view-cart': {
      title: 'WhatsApp से ऑर्डर करें',
      description: 'कार्ट खोलें, फ़ोन नंबर व पता लिखें और WhatsApp पर ऑर्डर भेजें।'
    },
    'login-google': {
      title: 'Google से साइन इन करें',
      description: 'मौजूदा विक्रेता अपने स्टोर और ऑर्डर खोलने के लिए Google से जारी रखें।'
    },
    'login-new-store': {
      title: 'KadaLink पर नए हैं? (वैकल्पिक)',
      description: '2 मिनट में नई WhatsApp ऑर्डरिंग वेबसाइट बनाना शुरू करें।'
    },
    'default-tour': {
      title: 'मदद चाहिए?',
      description: 'कदम-दर-कदम हाइलाइट्स के लिए नीचे दाएँ गाइड बटन पर टैप करें।'
    }
  },
  ar: {
    'home-returning-dashboard': {
      title: 'أدِر موقعك أو شاركه',
      description: 'اضغط هنا لفتح قائمة متاجرك أو نسخ الرابط أو تعديل المنتجات.'
    },
    'home-returning-orders': {
      title: 'تتبّع طلبات العملاء',
      description: 'راجع جميع طلبات واتساب عبر متاجرك في لوحة الطلبات الموحدة.'
    },
    'home-profile': {
      title: 'ملفك والقائمة السريعة',
      description: 'الوصول لمتاجرك وطلباتك أو إنشاء متجر جديد من أيقونة الملف الشخصي أعلى اليمين.'
    },
    'home-create-store': {
      title: 'ابدأ متجر واتساب الخاص بك',
      description: 'اضغط "إنشاء موقعك" لإطلاق متجرك خلال دقيقتين — بدون أي برمجة.'
    },
    'home-login': {
      title: 'هل لديك متجر بالفعل؟',
      description: 'يمكن للبائعين الحاليين تسجيل الدخول من الزر في الأعلى في أي وقت.'
    },
    'onb-done-wa': {
      title: 'شارك موقعك على واتساب',
      description: 'اضغط هنا لإرسال رابط متجرك مباشرة إلى العملاء أو مجموعات واتساب.'
    },
    'onb-done-extras': {
      title: 'انسخ الرابط أو انشر حالة واتساب',
      description: 'يمكنك أيضاً نسخ رابطك أو تنزيل ملصق جاهز لحالة واتساب.'
    },
    'onb-done-dashboard': {
      title: 'افتح لوحة التحكم',
      description: 'أدِر المنتجات والطلبات ورموز QR في أي وقت من لوحة متاجرك.'
    },
    'onb-google': {
      title: 'سجّل الدخول عبر Google',
      description: 'نقرة واحدة تحفظ متجرك بأمان لتتمكن من تعديله في أي وقت.'
    },
    'onb-country': {
      title: 'اختر بلدك (اختياري)',
      description: 'حدد بلد متجرك لضبط العملة تلقائياً، أو تخطَّ للاحتفاظ بالافتراضي.'
    },
    'onb-name': {
      title: 'أدخل اسم متجرك',
      description: 'اكتب اسم متجرك هنا — سيتم إنشاء رابطك الدائم تلقائياً.'
    },
    'onb-next': {
      title: 'انتقل إلى المنتجات',
      description: 'اضغط التالي لإضافة أول 1–3 منتجات.'
    },
    'onb-phone-modal': {
      title: 'أدخل رقم واتساب الخاص بك',
      description: 'سيرسل المشترون طلباتهم مباشرة إلى محادثة واتساب هذه.'
    },
    'onb-confirm-publish': {
      title: 'انشر موقعك مباشرة',
      description: 'اضغط هنا لحجز رابط متجرك ومشاركته على واتساب.'
    },
    'onb-preview-details': {
      title: 'عدّل التفاصيل (اختياري)',
      description: 'تريد إضافة شعار نصي أو تعديل المنتجات؟ اضغط هنا، أو انتقل مباشرة للنشر.'
    },
    'onb-preview-publish': {
      title: 'انشر موقعك',
      description: 'أعجبتك المعاينة؟ اضغط نشر بالأسفل لإدخال رقم واتساب الخاص بك.'
    },
    'onb-photo': {
      title: 'أضف صورة للمنتج (اختياري)',
      description: 'التقط صورة بالكاميرا أو ارفع من المعرض — أو تخطَّ للإضافة بدون صورة.'
    },
    'onb-prod-name': {
      title: 'اكتب اسم المنتج',
      description: 'مثال: كيك الشوكولاتة المنزلي أو ساري قطني.'
    },
    'onb-prod-price': {
      title: 'حدد السعر',
      description: 'أدخل سعر البيع بعملتك المحلية.'
    },
    'onb-prod-save': {
      title: 'احفظ أو عاين متجرك',
      description: 'احفظ وأضف حتى 3 منتجات، أو انتقل مباشرة لمعاينة المتجر.'
    },
    'dash-signin': {
      title: 'سجّل الدخول لعرض متاجرك',
      description: 'سجّل الدخول عبر Google لإدارة منتجاتك ومشاركة الروابط وتتبع الطلبات.'
    },
    'orders-store-filter': {
      title: 'تصفية حسب المتجر (اختياري)',
      description: 'اعرض طلبات كل متاجرك معاً، أو اختر متجراً واحداً.'
    },
    'orders-status-filter': {
      title: 'تصفية حسب الحالة (اختياري)',
      description: 'بدّل بسرعة بين الطلبات قيد الانتظار والمُسلّمة والملغاة.'
    },
    'orders-update-status': {
      title: 'تحديث الحالة والتواصل',
      description: 'حدّث حالة الطلب أو راسل المشتري مباشرة على واتساب.'
    },
    'editor-tabs': {
      title: 'التبديل بين الكتالوج والمشاركة والإعدادات',
      description: 'أدِر المنتجات، واحصل على رموز QR، أو اضبط إعدادات التوصيل.'
    },
    'editor-add-product': {
      title: 'إضافة أو تعديل المنتجات (اختياري)',
      description: 'اضغط لإضافة منتجات أو تعديل الأسعار أو حالة التوفر.'
    },
    'dash-quick-share': {
      title: 'نسخ الرابط أو المشاركة بنقرة واحدة',
      description: 'انسخ رابط متجرك أو أرسله مباشرة إلى العملاء عبر واتساب.'
    },
    'dash-open-editor': {
      title: 'تعديل الكتالوج أو QR أو الإعدادات',
      description: 'اضغط إدارة المتجر لتعديل الأسعار أو تنزيل QR أو تحديد رسوم التوصيل.'
    },
    'dash-orders-tab': {
      title: 'تتبع كل الطلبات في مكان واحد (اختياري)',
      description: 'انتقل إلى تبويب الطلبات لرؤية كل طلبات واتساب لمتاجرك.'
    },
    'sf-add-to-cart': {
      title: 'اختر منتجاتك',
      description: 'اضغط + إضافة لإضافة المنتجات إلى السلة — بدون تسجيل دخول.'
    },
    'sf-view-cart': {
      title: 'اطلب عبر واتساب',
      description: 'افتح سلتك وأدخل رقم هاتفك وعنوانك وأرسل الطلب على واتساب.'
    },
    'login-google': {
      title: 'سجّل الدخول عبر Google',
      description: 'اضغط المتابعة عبر Google لفتح متاجرك وطلباتك.'
    },
    'login-new-store': {
      title: 'جديد في KadaLink؟ (اختياري)',
      description: 'ابدأ إنشاء متجر طلبات واتساب جديد خلال دقيقتين.'
    },
    'default-tour': {
      title: 'تحتاج مساعدة في التنقل؟',
      description: 'اضغط على أيقونة الدليل أسفل اليمين في أي وقت للحصول على إرشادات خطوة بخطوة.'
    }
  }
});

export const DRAFT_BANNER_COPY = defineCopy({
  en: {
    resuming: 'Resuming your saved draft',
    startFresh: 'Start fresh'
  },
  ml: {
    resuming: 'പഴയ ഡ്രാഫ്റ്റ് തുടരുന്നു',
    startFresh: 'പുതുതായി തുടങ്ങുക'
  },
  hi: {
    resuming: 'सेव किया ड्राफ्ट जारी है',
    startFresh: 'नया शुरू करें'
  },
  ar: {
    resuming: 'استكمال المسودة المحفوظة',
    startFresh: 'ابدأ من جديد'
  }
});

export const ORDERS_COPY = defineCopy({
  en: {
    title: 'Unified Orders Dashboard',
    subtitle: 'All WhatsApp orders across your stores in one place — mark Pending, Delivered, or Cancelled anytime.',
    refresh: 'Refresh',
    allOrders: 'All Orders',
    pending: 'Pending',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    searchPlaceholder: 'Search order #, buyer name, or phone…',
    filterByStoreAria: 'Filter by store',
    allStoresOption: 'All Stores ({count})',
    allFilter: 'All',
    whatsappCheckout: 'WhatsApp Checkout',
    loading: 'Loading your orders…',
    emptyTitle: 'No WhatsApp orders yet',
    emptyFilteredTitle: 'No matching orders found',
    emptyDesc: 'When buyers enter their phone number and tap Order via WhatsApp on your storefront, orders appear here automatically.',
    emptyFilteredDesc: 'Try clearing your store, status, or search filter.',
    shareStoreLink: 'Share Your Store Link',
    pickup: 'Store Pickup',
    delivery: 'Delivery',
    notePrefix: 'Note',
    deliveryChatConfirm: 'Delivery fee to confirm in chat',
    includesDelivery: 'Includes delivery ({fee})',
    freeDeliveryPickup: 'Free delivery / pickup',
    totalLabel: 'Total',
    messageBuyer: 'Message Buyer on WhatsApp',
    loadError: 'Could not load your orders right now. Please try again.',
    updateError: 'Could not update order status. Please try again.',
    justNow: 'Just now',
    minutesAgo: '{n}m ago',
    hoursAgo: '{n}h ago',
    followUpMsg: 'Hi {name}, update on your order #{orderNumber} from {storeName}: Status is now {status}.',
    dateAll: 'All dates',
    dateToday: 'Today',
    date7Days: 'Last 7 days',
    dateThisMonth: 'This month',
    dateFrom: 'From',
    dateTo: 'To',
    clearFilters: 'Clear filters',
    showingCount: 'Showing {shown} of {total}',
    filteredSales: 'Sales in view',
    callBuyer: 'Call',
    buyerNotePrefix: 'Buyer note',
    sellerNoteLabel: 'Your note',
    addNote: 'Add note',
    editNote: 'Edit note',
    notePlaceholder: 'Add a note (e.g., Paid via UPI, deliver at 5 PM)…',
    saveNote: 'Save note',
    savingNote: 'Saving…',
    cancel: 'Cancel',
    noteSaveError: 'Could not save note. Please try again.',
    dateCustom: 'Custom date',
    deleteOrder: 'Delete',
    deleteOrderTitle: 'Delete order #{orderNumber}?',
    deleteOrderDesc: 'This permanently removes the order record from your dashboard.',
    deletingOrder: 'Deleting…',
    deleteError: 'Could not delete order. Please try again.'
  },
  ml: {
    title: 'ഓർഡറുകളുടെ ഡാഷ്ബോർഡ്',
    subtitle: 'നിങ്ങളുടെ എല്ലാ സ്റ്റോറുകളിലെയും വാട്സാപ്പ് ഓർഡറുകൾ ഒരിടത്ത് — എപ്പോൾ വേണമെങ്കിലും സ്റ്റാറ്റസ് മാറ്റാം.',
    refresh: 'റിഫ്രഷ്',
    allOrders: 'ആകെ ഓർഡറുകൾ',
    pending: 'കാത്തിരിക്കുന്നു',
    delivered: 'നൽകി',
    cancelled: 'റദ്ദാക്കി',
    searchPlaceholder: 'ഓർഡർ #, പേര്, അല്ലെങ്കിൽ ഫോൺ തിരയുക…',
    filterByStoreAria: 'സ്റ്റോർ തിരഞ്ഞെടുക്കുക',
    allStoresOption: 'എല്ലാ സ്റ്റോറുകളും ({count})',
    allFilter: 'എല്ലാം',
    whatsappCheckout: 'വാട്സാപ്പ് ചെക്ക്ഔട്ട്',
    loading: 'ഓർഡറുകൾ ലോഡ് ചെയ്യുന്നു…',
    emptyTitle: 'ഇതുവരെ വാട്സാപ്പ് ഓർഡറുകൾ ഇല്ല',
    emptyFilteredTitle: 'സമാനമായ ഓർഡറുകൾ ഒന്നും കണ്ടെത്തിയില്ല',
    emptyDesc: 'ഉപഭോക്താക്കൾ ഫോൺ നമ്പർ നൽകി വാട്സാപ്പ് വഴി ഓർഡർ ചെയ്യുമ്പോൾ അവ ഇവിടെ തനിയെ കാണാം.',
    emptyFilteredDesc: 'സ്റ്റോർ, സ്റ്റാറ്റസ്, അല്ലെങ്കിൽ തിരയൽ ഫിൽട്ടർ മാറ്റി നോക്കൂ.',
    shareStoreLink: 'സ്റ്റോർ ലിങ്ക് ഷെയർ ചെയ്യൂ',
    pickup: 'കടയിൽ നിന്ന് എടുക്കൽ',
    delivery: 'ഡെലിവറി',
    notePrefix: 'കുറിപ്പ്',
    deliveryChatConfirm: 'ഡെലിവറി ചാർജ് ചാറ്റിൽ ഉറപ്പിക്കും',
    includesDelivery: 'ഡെലിവറി ഉൾപ്പെടെ ({fee})',
    freeDeliveryPickup: 'സൗജന്യ ഡെലിവറി / പിക്കപ്പ്',
    totalLabel: 'ആകെ',
    messageBuyer: 'ഉപഭോക്താവിന് വാട്സാപ്പ് ചെയ്യൂ',
    loadError: 'ഓർഡറുകൾ ഇപ്പോൾ ലോഡ് ചെയ്യാനായില്ല. ദയവായി വീണ്ടും ശ്രമിക്കൂ.',
    updateError: 'ഓർഡർ സ്റ്റാറ്റസ് മാറ്റാനായില്ല. വീണ്ടും ശ്രമിക്കൂ.',
    justNow: 'ഇപ്പോൾ',
    minutesAgo: '{n} മിനിറ്റ് മുൻപ്',
    hoursAgo: '{n} മണിക്കൂർ മുൻപ്',
    followUpMsg: 'ഹായ് {name}, {storeName}-ൽ നിന്നുള്ള നിങ്ങളുടെ #{orderNumber} ഓർഡറിന്റെ പുതിയ സ്റ്റാറ്റസ്: {status}.',
    dateAll: 'എല്ലാ തീയതികളും',
    dateToday: 'ഇന്ന്',
    date7Days: 'കഴിഞ്ഞ 7 ദിവസം',
    dateThisMonth: 'ഈ മാസം',
    dateFrom: 'മുതൽ',
    dateTo: 'വരെ',
    clearFilters: 'ഫിൽട്ടറുകൾ മായ്ക്കുക',
    showingCount: '{total}-ൽ {shown} കാണിക്കുന്നു',
    filteredSales: 'ആകെ തുക',
    callBuyer: 'വിളിക്കുക',
    buyerNotePrefix: 'ഉപഭോക്താവിന്റെ കുറിപ്പ്',
    sellerNoteLabel: 'നിങ്ങളുടെ കുറിപ്പ്',
    addNote: 'കുറിപ്പ് ചേർക്കുക',
    editNote: 'കുറിപ്പ് മാറ്റുക',
    notePlaceholder: 'ഒരു കുറിപ്പ് ചേർക്കൂ (ഉദാ: UPI വഴി പണം നൽകി, 5 മണിക്ക് ഡെലിവറി)…',
    saveNote: 'സേവ് ചെയ്യുക',
    savingNote: 'സേവ് ചെയ്യുന്നു…',
    cancel: 'റദ്ദാക്കുക',
    noteSaveError: 'കുറിപ്പ് സേവ് ചെയ്യാനായില്ല. ദയവായി വീണ്ടും ശ്രമിക്കൂ.',
    dateCustom: 'മറ്റു തീയതി',
    deleteOrder: 'നീക്കം ചെയ്യുക',
    deleteOrderTitle: 'ഓർഡർ #{orderNumber} നീക്കം ചെയ്യണോ?',
    deleteOrderDesc: 'ഇത് നിങ്ങളുടെ ഡാഷ്ബോർഡിൽ നിന്ന് ഈ ഓർഡർ വിവരം സ്ഥിരമായി നീക്കം ചെയ്യും.',
    deletingOrder: 'നീക്കം ചെയ്യുന്നു…',
    deleteError: 'ഓർഡർ നീക്കം ചെയ്യാനായില്ല. ദയവായി വീണ്ടും ശ്രമിക്കൂ.'
  },
  hi: {
    title: 'यूनिफाइड ऑर्डर्स डैशबोर्ड',
    subtitle: 'आपके सभी स्टोर के WhatsApp ऑर्डर एक जगह — कभी भी Pending, Delivered या Cancelled चुनें।',
    refresh: 'रिफ्रेश',
    allOrders: 'कुल ऑर्डर',
    pending: 'पेंडिंग',
    delivered: 'डिलीवर हुए',
    cancelled: 'रद्द',
    searchPlaceholder: 'ऑर्डर #, खरीदार का नाम, या फ़ोन खोजें…',
    filterByStoreAria: 'स्टोर के अनुसार फ़िल्टर करें',
    allStoresOption: 'सभी स्टोर ({count})',
    allFilter: 'सभी',
    whatsappCheckout: 'WhatsApp चेकआउट',
    loading: 'आपके ऑर्डर लोड हो रहे हैं…',
    emptyTitle: 'अभी कोई WhatsApp ऑर्डर नहीं',
    emptyFilteredTitle: 'कोई मिलते ऑर्डर नहीं मिले',
    emptyDesc: 'जब ग्राहक फ़ोन नंबर डालकर आपके स्टोर से WhatsApp ऑर्डर करेंगे, वे यहाँ अपने-आप दिखेंगे।',
    emptyFilteredDesc: 'स्टोर, स्टेटस या खोज फ़िल्टर हटाकर देखें।',
    shareStoreLink: 'अपना स्टोर लिंक शेयर करें',
    pickup: 'स्टोर पिकअप',
    delivery: 'डिलीवरी',
    notePrefix: 'नोट',
    deliveryChatConfirm: 'डिलीवरी शुल्क चैट में तय होगा',
    includesDelivery: 'डिलीवरी सहित ({fee})',
    freeDeliveryPickup: 'मुफ्त डिलीवरी / पिकअप',
    totalLabel: 'कुल',
    messageBuyer: 'ग्राहक को WhatsApp करें',
    loadError: 'अभी ऑर्डर लोड नहीं हो सके। कृपया फिर से कोशिश करें।',
    updateError: 'ऑर्डर स्टेटस अपडेट नहीं हो सका। फिर कोशिश करें।',
    justNow: 'अभी-अभी',
    minutesAgo: '{n} मि पहले',
    hoursAgo: '{n} घं पहले',
    followUpMsg: 'नमस्ते {name}, {storeName} से आपके ऑर्डर #{orderNumber} का स्टेटस अब {status} है।',
    dateAll: 'सभी तिथियाँ',
    dateToday: 'आज',
    date7Days: 'पिछले 7 दिन',
    dateThisMonth: 'इस महीने',
    dateFrom: 'से',
    dateTo: 'तक',
    clearFilters: 'फ़िल्टर हटाएँ',
    showingCount: '{total} में से {shown} दिख रहे हैं',
    filteredSales: 'दिख रही बिक्री',
    callBuyer: 'कॉल करें',
    buyerNotePrefix: 'ग्राहक नोट',
    sellerNoteLabel: 'आपका नोट',
    addNote: 'नोट जोड़ें',
    editNote: 'नोट बदलें',
    notePlaceholder: 'नोट लिखें (जैसे: UPI से भुगतान हुआ, शाम 5 बजे डिलीवरी)…',
    saveNote: 'नोट सेव करें',
    savingNote: 'सेव हो रहा है…',
    cancel: 'रद्द करें',
    noteSaveError: 'नोट सेव नहीं हो सका। कृपया फिर कोशिश करें।',
    dateCustom: 'कस्टम तिथि',
    deleteOrder: 'हटाएँ',
    deleteOrderTitle: 'ऑर्डर #{orderNumber} हटाएँ?',
    deleteOrderDesc: 'यह आपके डैशबोर्ड से इस ऑर्डर रिकॉर्ड को स्थायी रूप से हटा देगा।',
    deletingOrder: 'हटाया जा रहा है…',
    deleteError: 'ऑर्डर हटाया नहीं जा सका। कृपया फिर कोशिश करें।'
  },
  ar: {
    title: 'لوحة الطلبات الموحدة',
    subtitle: 'جميع طلبات واتساب عبر متاجرك في مكان واحد — حدّث الحالة في أي وقت.',
    refresh: 'تحديث',
    allOrders: 'كل الطلبات',
    pending: 'قيد الانتظار',
    delivered: 'تم التوصيل',
    cancelled: 'ملغي',
    searchPlaceholder: 'ابحث برقم الطلب أو اسم المشتري أو الهاتف…',
    filterByStoreAria: 'تصفية حسب المتجر',
    allStoresOption: 'كل المتاجر ({count})',
    allFilter: 'الكل',
    whatsappCheckout: 'الدفع عبر واتساب',
    loading: 'جاري تحميل طلباتك…',
    emptyTitle: 'لا توجد طلبات واتساب بعد',
    emptyFilteredTitle: 'لم يتم العثور على طلبات مطابقة',
    emptyDesc: 'عندما يُدخل المشترون رقم هواتفهم ويطلبون عبر واتساب، ستظهر الطلبات هنا تلقائياً.',
    emptyFilteredDesc: 'جرّب مسح فلاتر المتجر أو الحالة أو البحث.',
    shareStoreLink: 'شارك رابط متجرك',
    pickup: 'استلام من المتجر',
    delivery: 'توصيل',
    notePrefix: 'ملاحظة',
    deliveryChatConfirm: 'تُؤكد رسوم التوصيل في المحادثة',
    includesDelivery: 'يشمل التوصيل ({fee})',
    freeDeliveryPickup: 'توصيل أو استلام مجاني',
    totalLabel: 'الإجمالي',
    messageBuyer: 'راسل المشتري على واتساب',
    loadError: 'تعذر تحميل طلباتك الآن. يرجى المحاولة مرة أخرى.',
    updateError: 'تعذر تحديث حالة الطلب. يرجى المحاولة مرة أخرى.',
    justNow: 'الآن',
    minutesAgo: 'منذ {n} د',
    hoursAgo: 'منذ {n} س',
    followUpMsg: 'مرحباً {name}، تحديث بخصوص طلبك #{orderNumber} من {storeName}: الحالة الآن {status}.',
    dateAll: 'كل التواريخ',
    dateToday: 'اليوم',
    date7Days: 'آخر 7 أيام',
    dateThisMonth: 'هذا الشهر',
    dateFrom: 'من',
    dateTo: 'إلى',
    clearFilters: 'مسح الفلاتر',
    showingCount: 'عرض {shown} من أصل {total}',
    filteredSales: 'المبيعات المعروضة',
    callBuyer: 'اتصال',
    buyerNotePrefix: 'ملاحظة المشتري',
    sellerNoteLabel: 'ملاحظتك',
    addNote: 'إضافة ملاحظة',
    editNote: 'تعديل الملاحظة',
    notePlaceholder: 'أضف ملاحظة (مثلاً: مدفوع UPI، التوصيل الساعة 5 مساءً)…',
    saveNote: 'حفظ الملاحظة',
    savingNote: 'جاري الحفظ…',
    cancel: 'إلغاء',
    noteSaveError: 'تعذر حفظ الملاحظة. يرجى المحاولة مرة أخرى.',
    dateCustom: 'تاريخ مخصص',
    deleteOrder: 'حذف',
    deleteOrderTitle: 'حذف الطلب #{orderNumber}؟',
    deleteOrderDesc: 'سيؤدي هذا إلى إزالة سجل الطلب نهائياً من لوحة التحكم.',
    deletingOrder: 'جاري الحذف…',
    deleteError: 'تعذر حذف الطلب. يرجى المحاولة مرة أخرى.'
  }
});

export const SHARE_TAB_COPY = defineCopy({
  en: {
    shareTitle: 'Share {storeName}',
    shareSubtitle: 'Send your store link on WhatsApp, Instagram bio, or print your QR code in-store.',
    openStore: 'Open Store',
    copyLink: 'Copy Link',
    copied: 'Copied',
    shareWhatsApp: 'Share on WhatsApp',
    copiedNote: 'Store link copied to clipboard.',
    copyFailedNote: 'Could not copy automatically. Long-press the link to copy.',
    shareSheetNote: 'Choose WhatsApp → My Status in the share menu.',
    savedStatusNote: 'WhatsApp Status image downloaded! Open WhatsApp → Status and select this image.',
    qrTitle: 'Store QR Code',
    qrDesc: 'Print for your shop counter, packaging box, or visiting card — customers scan to order.',
    downloadQr: 'Download QR Code (PNG)',
    statusTitle: 'WhatsApp Status',
    statusDesc: 'Shows your available products with a scannable QR card at the bottom. Download and post directly to WhatsApp Status.',
    downloadPhoto: 'Download WhatsApp Status',
    postStatus: 'Share to WhatsApp Status'
  },
  ml: {
    shareTitle: '{storeName} ഷെയർ ചെയ്യൂ',
    shareSubtitle: 'സ്റ്റോർ ലിങ്ക് വാട്സാപ്പിലും ഇൻസ്റ്റാഗ്രാം ബയോയിലും അയക്കൂ, അല്ലെങ്കിൽ ക്യുആർ കോഡ് പ്രിന്റ് ചെയ്യൂ.',
    openStore: 'സ്റ്റോർ കാണുക',
    copyLink: 'ലിങ്ക് കോപ്പി',
    copied: 'കോപ്പി ചെയ്തു',
    shareWhatsApp: 'വാട്സാപ്പിൽ ഷെയർ',
    copiedNote: 'സ്റ്റോർ ലിങ്ക് ക്ലിപ്പ്ബോർഡിലേക്ക് കോപ്പി ചെയ്തു.',
    copyFailedNote: 'തനിയെ കോപ്പി ചെയ്യാനായില്ല. ലിങ്കിൽ അമർത്തിപ്പിടിച്ച് കോപ്പി ചെയ്യൂ.',
    shareSheetNote: 'ഷെയർ മെനുവിൽ WhatsApp → My Status തിരഞ്ഞെടുക്കൂ.',
    savedStatusNote: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് ചിത്രം ഡൗൺലോഡ് ചെയ്തു! WhatsApp → Status തുറന്ന് ഈ ചിത്രം തിരഞ്ഞെടുക്കൂ.',
    qrTitle: 'സ്റ്റോർ ക്യുആർ കോഡ്',
    qrDesc: 'കടയുടെ കൗണ്ടറിലോ പാക്കേജിലോ പ്രിന്റ് ചെയ്യൂ — സ്കാൻ ചെയ്ത് ഓർഡർ ചെയ്യാം.',
    downloadQr: 'ക്യുആർ ഡൗൺലോഡ് (PNG)',
    statusTitle: 'വാട്സാപ്പ് സ്റ്റാറ്റസ്',
    statusDesc: 'സ്റ്റോറിൽ ലഭ്യമായ ഉൽപ്പന്നങ്ങളും താഴെ ക്യുആർ കാർഡും ഉൾപ്പെടുത്തിയ ചിത്രം. ഡൗൺലോഡ് ചെയ്ത് സ്റ്റാറ്റസ് ഇടൂ.',
    downloadPhoto: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് ഡൗൺലോഡ്',
    postStatus: 'വാട്സാപ്പ് സ്റ്റാറ്റസിലേക്ക് ഷെയർ'
  },
  hi: {
    shareTitle: '{storeName} शेयर करें',
    shareSubtitle: 'WhatsApp, Instagram बायो पर लिंक भेजें या दुकान पर QR कोड प्रिंट करें।',
    openStore: 'स्टोर खोलें',
    copyLink: 'लिंक कॉपी',
    copied: 'कॉपी हुआ',
    shareWhatsApp: 'WhatsApp पर शेयर करें',
    copiedNote: 'स्टोर लिंक क्लिपबोर्ड में कॉपी हो गया।',
    copyFailedNote: 'अपने-आप कॉपी नहीं हो सका। लिंक को दबाकर कॉपी करें।',
    shareSheetNote: 'शेयर मेनू में WhatsApp → My Status चुनें।',
    savedStatusNote: 'WhatsApp स्टेटस इमेज डाउनलोड हो गई! WhatsApp → Status खोलें और यह इमेज चुनें।',
    qrTitle: 'स्टोर QR कोड',
    qrDesc: 'दुकान के काउंटर, बॉक्स या कार्ड पर प्रिंट करें — ग्राहक स्कैन करके ऑर्डर करेंगे।',
    downloadQr: 'QR कोड डाउनलोड (PNG)',
    statusTitle: 'WhatsApp स्टेटस',
    statusDesc: 'आपके उपलब्ध प्रोडक्ट्स और नीचे स्कैन करने योग्य QR कार्ड के साथ इमेज। डाउनलोड करें और स्टेटस पर लगाएँ।',
    downloadPhoto: 'WhatsApp स्टेटस डाउनलोड करें',
    postStatus: 'WhatsApp स्टेटस पर शेयर करें'
  },
  ar: {
    shareTitle: 'شارك {storeName}',
    shareSubtitle: 'أرسل رابط متجرك على واتساب أو بايو إنستغرام أو اطبع رمز QR في متجرك.',
    openStore: 'فتح المتجر',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ',
    shareWhatsApp: 'مشاركة على واتساب',
    copiedNote: 'تم نسخ رابط المتجر.',
    copyFailedNote: 'تعذر النسخ تلقائياً. اضغط مطولاً على الرابط لنسخه.',
    shareSheetNote: 'اختر واتساب ← حالتي من قائمة المشاركة.',
    savedStatusNote: 'تم تنزيل صورة حالة واتساب! افتح واتساب ← الحالة واختر هذه الصورة.',
    qrTitle: 'رمز QR للمتجر',
    qrDesc: 'اطبعه لمحلك أو عبوات التغليف — يمسح العملاء الرمز للطلب.',
    downloadQr: 'تنزيل رمز QR (PNG)',
    statusTitle: 'حالة واتساب',
    statusDesc: 'يعرض منتجاتك المتاحة مع بطاقة QR بالأسفل. نزّل الصورة وانشرها مباشرة في حالة واتساب.',
    downloadPhoto: 'تنزيل حالة واتساب',
    postStatus: 'مشاركة في حالة واتساب'
  }
});

export const LOGIN_EXTRA_COPY = defineCopy({
  en: {
    googleVerifiedTitle: 'Google-Verified Merchant Authentication',
    googleVerifiedDesc: 'KadaLink uses official Google OAuth for merchant login. We never ask for or store passwords.',
    instantAccess: 'Instant 1-click access',
    secureControl: 'Secure store control',
    firstTime: 'First time creating a store?',
    createIn2Mins: 'Create your WhatsApp store in 2 mins →',
    footerText: '© 2026 KadaLink • WhatsApp Store Builder',
    loading: 'Loading...'
  },
  ml: {
    googleVerifiedTitle: 'ഗൂഗിൾ സുരക്ഷിത മർച്ചന്റ് ലോഗിൻ',
    googleVerifiedDesc: 'KadaLink ഔദ്യോഗിക Google OAuth ഉപയോഗിക്കുന്നു. ഞങ്ങൾ പാസ്‌വേഡുകൾ ചോദിക്കുകയോ സൂക്ഷിക്കുകയോ ഇല്ല.',
    instantAccess: '1-ക്ലിക്കിൽ പ്രവേശനം',
    secureControl: 'സുരക്ഷിത സ്റ്റോർ നിയന്ത്രണം',
    firstTime: 'ആദ്യമായി സ്റ്റോർ തുടങ്ങുകയാണോ?',
    createIn2Mins: '2 മിനിറ്റിൽ വാട്സാപ്പ് സ്റ്റോർ നിർമ്മിക്കൂ →',
    footerText: '© 2026 KadaLink • വാട്സാപ്പ് സ്റ്റോർ ബിൽഡർ',
    loading: 'ലോഡ് ചെയ്യുന്നു...'
  },
  hi: {
    googleVerifiedTitle: 'Google-सत्यापित मर्चेंट लॉगिन',
    googleVerifiedDesc: 'KadaLink आधिकारिक Google OAuth का उपयोग करता है। हम पासवर्ड नहीं मांगते और न सेव करते हैं।',
    instantAccess: '1-क्लिक तुरंत एक्सेस',
    secureControl: 'सुरक्षित स्टोर नियंत्रण',
    firstTime: 'पहली बार स्टोर बना रहे हैं?',
    createIn2Mins: '2 मिनट में WhatsApp स्टोर बनाएँ →',
    footerText: '© 2026 KadaLink • WhatsApp स्टोर बिल्डर',
    loading: 'लोड हो रहा है...'
  },
  ar: {
    googleVerifiedTitle: 'تسجيل دخول آمن للتاجر عبر Google',
    googleVerifiedDesc: 'يستخدم KadaLink مصادقة Google الرسمية. لا نطلب كلمات مرور ولا نحفظها أبداً.',
    instantAccess: 'دخول فوري بنقرة واحدة',
    secureControl: 'تحكم آمن بالمتجر',
    firstTime: 'أول مرة تنشئ متجراً؟',
    createIn2Mins: 'أنشئ متجر واتساب في دقيقتين →',
    footerText: '© 2026 KadaLink • منشئ متاجر واتساب',
    loading: 'جاري التحميل...'
  }
});

export const PAYMENT_SETTINGS_COPY = defineCopy({
  en: {
    heading: 'Payment Options',
    whatsappCheckout: 'WhatsApp Checkout',
    activeBadge: 'Active',
    description: 'Buyers send their order directly to your WhatsApp with zero commission. Choose which payment preferences buyers can pick:',
    methodChat: 'Confirm in WhatsApp',
    methodCod: 'Cash on Delivery',
    methodUpi: 'UPI'
  },
  ml: {
    heading: 'പേയ്‌മെന്റ് രീതികൾ',
    whatsappCheckout: 'വാട്സാപ്പ് ചെക്ക്ഔട്ട്',
    activeBadge: 'സജീവം',
    description: 'കമ്മീഷൻ ഇല്ലാതെ ഉപഭോക്താക്കൾ ഓർഡറുകൾ നേരെ വാട്സാപ്പിലേക്ക് അയക്കുന്നു. അനുവദിക്കേണ്ട പേയ്‌മെന്റ് രീതികൾ തിരഞ്ഞെടുക്കൂ:',
    methodChat: 'വാട്സാപ്പിൽ ഉറപ്പിക്കുക',
    methodCod: 'ക്യാഷ് ഓൺ ഡെലിവറി',
    methodUpi: 'UPI'
  },
  hi: {
    heading: 'भुगतान विकल्प',
    whatsappCheckout: 'WhatsApp चेकआउट',
    activeBadge: 'सक्रिय',
    description: 'ग्राहक बिना किसी कमीशन के ऑर्डर सीधे आपके WhatsApp पर भेजते हैं। चुनें कि ग्राहक कौन से भुगतान विकल्प चुन सकते हैं:',
    methodChat: 'WhatsApp में तय करें',
    methodCod: 'कैश ऑन डिलीवरी',
    methodUpi: 'UPI'
  },
  ar: {
    heading: 'خيارات الدفع',
    whatsappCheckout: 'الدفع عبر واتساب',
    activeBadge: 'مفعّل',
    description: 'يرسل المشترون طلباتهم مباشرة إلى واتساب بدون عمولة. اختر طرق الدفع المتاحة لهم:',
    methodChat: 'التأكيد في واتساب',
    methodCod: 'الدفع عند الاستلام',
    methodUpi: 'UPI'
  }
});

export const HOME_EXTRA_COPY = defineCopy({
  en: {
    liveStoreReady: '{count} live store ready to share',
    liveStoresReady: '{count} live stores ready to share'
  },
  ml: {
    liveStoreReady: '{count} സ്റ്റോർ ഷെയർ ചെയ്യാൻ തയ്യാറാണ്',
    liveStoresReady: '{count} സ്റ്റോറുകൾ ഷെയർ ചെയ്യാൻ തയ്യാറാണ്'
  },
  hi: {
    liveStoreReady: '{count} लाइव स्टोर शेयर करने के लिए तैयार है',
    liveStoresReady: '{count} लाइव स्टोर शेयर करने के लिए तैयार हैं'
  },
  ar: {
    liveStoreReady: 'متجر مباشر واحد ({count}) جاهز للمشاركة',
    liveStoresReady: '{count} متاجر مباشرة جاهزة للمشاركة'
  }
});

export const HOW_IT_WORKS_DEMO_COPY = defineCopy({
  en: {
    liveBadge: 'Live',
    shareBtn: 'Share',
    instagramBio: 'Instagram Bio',
    whatsappStatus: 'WhatsApp Status',
    autoWhatsAppOrder: 'Auto WhatsApp Order',
    justNow: 'Just now',
    demoCustomer: 'Customer: Rahul · Calicut'
  },
  ml: {
    liveBadge: 'ലൈവ്',
    shareBtn: 'ഷെയർ',
    instagramBio: 'ഇൻസ്റ്റാഗ്രാം ബയോ',
    whatsappStatus: 'വാട്സാപ്പ് സ്റ്റാറ്റസ്',
    autoWhatsAppOrder: 'തനിയെ വാട്സാപ്പ് ഓർഡർ',
    justNow: 'ഇപ്പോൾ',
    demoCustomer: 'ഉപഭോക്താവ്: രാഹുൽ · കോഴിക്കോട്'
  },
  hi: {
    liveBadge: 'लाइव',
    shareBtn: 'शेयर',
    instagramBio: 'Instagram बायो',
    whatsappStatus: 'WhatsApp स्टेटस',
    autoWhatsAppOrder: 'ऑटो WhatsApp ऑर्डर',
    justNow: 'अभी-अभी',
    demoCustomer: 'ग्राहक: राहुल · कालीकट'
  },
  ar: {
    liveBadge: 'مباشر',
    shareBtn: 'مشاركة',
    instagramBio: 'بايو إنستغرام',
    whatsappStatus: 'حالة واتساب',
    autoWhatsAppOrder: 'طلب واتساب تلقائي',
    justNow: 'الآن',
    demoCustomer: 'العميل: راهول · كاليكوت'
  }
});

export const STOREFRONT_EXTRA_COPY = defineCopy({
  en: {
    shareOnWhatsApp: 'Share on WhatsApp',
    whatsappStatus: 'WhatsApp Status',
    hideOwnerBarAria: 'Hide owner bar',
    generatingPhoto: 'Generating AI photo…',
    loadingStore: 'Loading store...',
    storeNotFound: 'Store Not Found',
    storeNotFoundDesc: 'This store could not be found or has not been published yet.',
    storeClosedDesc: 'This store has been closed by its owner.',
    checkLinkDesc: 'Please check the store link.',
    goHome: 'Go to KadaLink Home'
  },
  ml: {
    shareOnWhatsApp: 'വാട്സാപ്പിൽ ഷെയർ',
    whatsappStatus: 'വാട്സാപ്പ് സ്റ്റാറ്റസ്',
    hideOwnerBarAria: 'ബാർ മറയ്ക്കുക',
    generatingPhoto: 'AI ഫോട്ടോ തയ്യാറാക്കുന്നു…',
    loadingStore: 'സ്റ്റോർ തുറക്കുന്നു...',
    storeNotFound: 'സ്റ്റോർ കണ്ടെത്തിയില്ല',
    storeNotFoundDesc: 'ഈ സ്റ്റോർ കണ്ടെത്താനായില്ല അല്ലെങ്കിൽ ഇതുവരെ പബ്ലിഷ് ചെയ്തിട്ടില്ല.',
    storeClosedDesc: 'ഉടമ ഈ സ്റ്റോർ അടച്ചിരിക്കുന്നു.',
    checkLinkDesc: 'ദയവായി സ്റ്റോർ ലിങ്ക് പരിശോധിക്കൂ.',
    goHome: 'KadaLink ഹോമിലേക്ക് പോകുക'
  },
  hi: {
    shareOnWhatsApp: 'WhatsApp पर शेयर करें',
    whatsappStatus: 'WhatsApp स्टेटस',
    hideOwnerBarAria: 'ओनर बार छिपाएँ',
    generatingPhoto: 'AI फोटो तैयार हो रही है…',
    loadingStore: 'स्टोर लोड हो रहा है...',
    storeNotFound: 'स्टोर नहीं मिला',
    storeNotFoundDesc: 'यह स्टोर नहीं मिला या अभी तक पब्लिश नहीं हुआ है।',
    storeClosedDesc: 'यह स्टोर इसके मालिक द्वारा बंद कर दिया गया है।',
    checkLinkDesc: 'कृपया स्टोर लिंक जांचें।',
    goHome: 'KadaLink होम पर जाएँ'
  },
  ar: {
    shareOnWhatsApp: 'مشاركة على واتساب',
    whatsappStatus: 'حالة واتساب',
    hideOwnerBarAria: 'إخفاء شريط المالك',
    generatingPhoto: 'جاري إنشاء صورة بالذكاء الاصطناعي…',
    loadingStore: 'جاري تحميل المتجر...',
    storeNotFound: 'المتجر غير موجود',
    storeNotFoundDesc: 'تعذر العثور على هذا المتجر أو لم يتم نشره بعد.',
    storeClosedDesc: 'تم إغلاق هذا المتجر من قبل مالكه.',
    checkLinkDesc: 'يرجى التحقق من رابط المتجر.',
    goHome: 'العودة إلى رئيسية KadaLink'
  }
});

export const ONBOARDING_EXTRA_COPY = defineCopy({
  en: {
    putAsWhatsAppStatus: 'Download WhatsApp Status',
    editBtn: 'Edit',
    buildingLive: 'Building your store live',
    photosCount: '{done}/{total} photos',
    productsAdded: '{count} added'
  },
  ml: {
    putAsWhatsAppStatus: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് ഡൗൺലോഡ്',
    editBtn: 'മാറ്റം',
    buildingLive: 'നിങ്ങളുടെ സ്റ്റോർ നിർമ്മിക്കുന്നു',
    photosCount: '{done}/{total} ഫോട്ടോകൾ',
    productsAdded: '{count} ഉൽപ്പന്നങ്ങൾ'
  },
  hi: {
    putAsWhatsAppStatus: 'WhatsApp स्टेटस डाउनलोड करें',
    editBtn: 'बदलें',
    buildingLive: 'आपका स्टोर लाइव बन रहा है',
    photosCount: '{done}/{total} फोटो',
    productsAdded: '{count} जोड़े गए'
  },
  ar: {
    putAsWhatsAppStatus: 'تنزيل حالة واتساب',
    editBtn: 'تعديل',
    buildingLive: 'جاري بناء متجرك مباشرة',
    photosCount: '{done}/{total} صور',
    productsAdded: 'تمت إضافة {count}'
  }
});

export const SHARE_MODAL_COPY = defineCopy({
  en: {
    dialogAria: 'Share your store',
    shareTitle: 'Share “{storeName}”',
    closeAria: 'Close',
    statusCardReady: 'WhatsApp Status preview',
    linkCaptionCopied: 'Link & caption copied',
    postStatus: 'Download WhatsApp Status',
    shareStatusNative: 'Share to WhatsApp Status',
    sendFriends: 'Send to friends on WhatsApp',
    copyLink: 'Copy link',
    openStore: 'Open store',
    qrTip: 'Print or show this QR code in your shop — customers scan it to open your store.',
    copiedNote: 'Caption and link copied.',
    copyFailedNote: 'Could not copy automatically. Long-press the link to copy.',
    waOpenedNote: 'Opened WhatsApp with your store link and message ready to send!',
    popupBlockedNote: 'Your browser paused the automatic popup — tap "Send to friends on WhatsApp" once below!',
    statusSharedNote: 'Choose WhatsApp → My Status in the share menu.',
    statusSavedNote: 'WhatsApp Status image downloaded! Open WhatsApp → Status and select it.',
    linkCopiedNote: 'Store link copied — paste it anywhere!',
    voiceTip: 'Tip: you can also just say “share on my WhatsApp status” anytime.'
  },
  ml: {
    dialogAria: 'നിങ്ങളുടെ സ്റ്റോർ ഷെയർ ചെയ്യൂ',
    shareTitle: '“{storeName}” ഷെയർ ചെയ്യൂ',
    closeAria: 'അടയ്ക്കുക',
    statusCardReady: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് പ്രിവ്യൂ',
    linkCaptionCopied: 'ലിങ്കും ക്യാപ്ഷനും കോപ്പി ചെയ്തു',
    postStatus: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് ഡൗൺലോഡ്',
    shareStatusNative: 'വാട്സാപ്പ് സ്റ്റാറ്റസിലേക്ക് ഷെയർ',
    sendFriends: 'വാട്സാപ്പിൽ സുഹൃത്തുക്കൾക്ക് അയക്കൂ',
    copyLink: 'ലിങ്ക് കോപ്പി',
    openStore: 'സ്റ്റോർ തുറക്കുക',
    qrTip: 'ഈ ക്യുആർ കോഡ് കടയിൽ പ്രിന്റ് ചെയ്ത് വെക്കൂ — സ്കാൻ ചെയ്ത് സ്റ്റോർ തുറക്കാം.',
    copiedNote: 'ക്യാപ്ഷനും ലിങ്കും കോപ്പി ചെയ്തു.',
    copyFailedNote: 'തനിയെ കോപ്പി ചെയ്യാനായില്ല. ലിങ്കിൽ അമർത്തിപ്പിടിച്ച് കോപ്പി ചെയ്യൂ.',
    waOpenedNote: 'സ്റ്റോർ ലിങ്കും സന്ദേശവുമായി വാട്സാപ്പ് തുറന്നു!',
    popupBlockedNote: 'പോപ്പ്-അപ്പ് തടഞ്ഞു — താഴെയുള്ള "വാട്സാപ്പിൽ സുഹൃത്തുക്കൾക്ക് അയക്കൂ" ടാപ്പ് ചെയ്യൂ!',
    statusSharedNote: 'ഷെയർ മെനുവിൽ WhatsApp → My Status തിരഞ്ഞെടുക്കൂ.',
    statusSavedNote: 'വാട്സാപ്പ് സ്റ്റാറ്റസ് ചിത്രം ഡൗൺലോഡ് ചെയ്തു! WhatsApp → Status തുറന്ന് ഇത് തിരഞ്ഞെടുക്കൂ.',
    linkCopiedNote: 'സ്റ്റോർ ലിങ്ക് കോപ്പി ചെയ്തു — എവിടെയും പേസ്റ്റ് ചെയ്യാം!',
    voiceTip: 'ടിപ്പ്: എപ്പോൾ വേണമെങ്കിലും "വാട്സാപ്പ് സ്റ്റാറ്റസിൽ ഷെയർ ചെയ്യൂ" എന്ന് പറയാം.'
  },
  hi: {
    dialogAria: 'अपना स्टोर शेयर करें',
    shareTitle: '“{storeName}” शेयर करें',
    closeAria: 'बंद करें',
    statusCardReady: 'WhatsApp स्टेटस प्रिव्यू',
    linkCaptionCopied: 'लिंक और कैप्शन कॉपी हुआ',
    postStatus: 'WhatsApp स्टेटस डाउनलोड करें',
    shareStatusNative: 'WhatsApp स्टेटस पर शेयर करें',
    sendFriends: 'WhatsApp पर दोस्तों को भेजें',
    copyLink: 'लिंक कॉपी',
    openStore: 'स्टोर खोलें',
    qrTip: 'अपनी दुकान में यह QR कोड प्रिंट करें या दिखाएँ — ग्राहक स्कैन करके स्टोर खोलेंगे।',
    copiedNote: 'कैप्शन और लिंक कॉपी हो गया।',
    copyFailedNote: 'अपने-आप कॉपी नहीं हो सका। लिंक को दबाकर कॉपी करें।',
    waOpenedNote: 'आपके स्टोर लिंक और संदेश के साथ WhatsApp खुल गया!',
    popupBlockedNote: 'पॉप-अप रुका — नीचे एक बार भेजें बटन पर टैप करें!',
    statusSharedNote: 'शेयर मेनू में WhatsApp → My Status चुनें।',
    statusSavedNote: 'WhatsApp स्टेटस इमेज डाउनलोड हो गई! WhatsApp → Status खोलें और इसे चुनें।',
    linkCopiedNote: 'स्टोर लिंक कॉपी हुआ — कहीं भी पेस्ट करें!',
    voiceTip: 'सुझाव: आप कभी भी “WhatsApp स्टेटस पर शेयर करो” बोल सकते हैं।'
  },
  ar: {
    dialogAria: 'شارك متجرك',
    shareTitle: 'مشاركة “{storeName}”',
    closeAria: 'إغلاق',
    statusCardReady: 'معاينة حالة واتساب',
    linkCaptionCopied: 'تم نسخ الرابط والنص',
    postStatus: 'تنزيل حالة واتساب',
    shareStatusNative: 'مشاركة في حالة واتساب',
    sendFriends: 'إرسال للأصدقاء على واتساب',
    copyLink: 'نسخ الرابط',
    openStore: 'فتح المتجر',
    qrTip: 'اطبع رمز QR أو اعرضه في متجرك — يمسحه العملاء لفتح المتجر.',
    copiedNote: 'تم نسخ النص والرابط.',
    copyFailedNote: 'تعذر النسخ تلقائياً. اضغط مطولاً على الرابط لنسخه.',
    waOpenedNote: 'تم فتح واتساب مع رابط متجرك والرسالة جاهزة للإرسال!',
    popupBlockedNote: 'أوقف المتصفح النافذة المنبثقة — اضغط زر الإرسال بالأسفل مرة واحدة!',
    statusSharedNote: 'اختر واتساب ← حالتي من قائمة المشاركة.',
    statusSavedNote: 'تم تنزيل صورة حالة واتساب! افتح واتساب ← الحالة واخترها.',
    linkCopiedNote: 'تم نسخ رابط المتجر — الصقه في أي مكان!',
    voiceTip: 'تلميح: يمكنك أيضاً قول "شارك في حالة واتساب" في أي وقت.'
  }
});

export const CAMERA_MODAL_COPY = defineCopy({
  en: {
    photoForProduct: 'Photo for {productName}',
    takeProductPhoto: 'Take Product Photo',
    subtitle: 'Point camera at your product and tap Capture',
    closeAria: 'Close camera',
    startingCamera: 'Starting camera…',
    retake: 'Retake',
    useThisPhoto: 'Use This Photo',
    saving: 'Saving...',
    capturePhoto: 'Capture Photo',
    chooseOrTakePhoto: 'Choose / Take Photo from Device',
    uploading: 'Uploading...',
    unsupportedError: 'Live camera preview is not supported in this browser. Use Choose Photo below.',
    permissionError: 'Could not open camera automatically. Tap "Choose / Take Photo" below.'
  },
  ml: {
    photoForProduct: '{productName} ഫോട്ടോ',
    takeProductPhoto: 'ഉൽപ്പന്ന ഫോട്ടോ എടുക്കൂ',
    subtitle: 'ഉൽപ്പന്നത്തിലേക്ക് ക്യാമറ തിരിച്ച് ക്യാപ്ചർ ടാപ്പ് ചെയ്യൂ',
    closeAria: 'ക്യാമറ അടയ്ക്കുക',
    startingCamera: 'ക്യാമറ തുടങ്ങുന്നു…',
    retake: 'വീണ്ടും എടുക്കൂ',
    useThisPhoto: 'ഈ ഫോട്ടോ ഉപയോഗിക്കൂ',
    saving: 'സേവ് ചെയ്യുന്നു...',
    capturePhoto: 'ഫോട്ടോ എടുക്കൂ',
    chooseOrTakePhoto: 'ഫോണിൽ നിന്ന് ഫോട്ടോ തിരഞ്ഞെടുക്കൂ',
    uploading: 'അപ്‌ലോഡ് ചെയ്യുന്നു...',
    unsupportedError: 'ഈ ബ്രൗസറിൽ ലൈവ് ക്യാമറ പിന്തുണയില്ല. താഴെയുള്ള ഫോട്ടോ തിരഞ്ഞെടുക്കൽ ഉപയോഗിക്കൂ.',
    permissionError: 'ക്യാമറ തനിയെ തുറക്കാനായില്ല. താഴെ "ഫോണിൽ നിന്ന് ഫോട്ടോ തിരഞ്ഞെടുക്കൂ" ടാപ്പ് ചെയ്യൂ.'
  },
  hi: {
    photoForProduct: '{productName} की फोटो',
    takeProductPhoto: 'प्रोडक्ट फोटो लें',
    subtitle: 'अपने प्रोडक्ट पर कैमरा रखें और कैप्चर दबाएँ',
    closeAria: 'कैमरा बंद करें',
    startingCamera: 'कैमरा शुरू हो रहा है…',
    retake: 'फिर से लें',
    useThisPhoto: 'यह फोटो चुनें',
    saving: 'सेव हो रहा है...',
    capturePhoto: 'फोटो कैप्चर करें',
    chooseOrTakePhoto: 'डिवाइस से फोटो चुनें / लें',
    uploading: 'अपलोड हो रहा है...',
    unsupportedError: 'इस ब्राउज़र में लाइव कैमरा सपोर्ट नहीं है। नीचे से फोटो चुनें।',
    permissionError: 'कैमरा अपने-आप नहीं खुल सका। नीचे से फोटो चुनें / लें।'
  },
  ar: {
    photoForProduct: 'صورة {productName}',
    takeProductPhoto: 'التقط صورة للمنتج',
    subtitle: 'وجّه الكاميرا نحو المنتج واضغط التقاط',
    closeAria: 'إغلاق الكاميرا',
    startingCamera: 'جاري تشغيل الكاميرا…',
    retake: 'إعادة الالتقاط',
    useThisPhoto: 'استخدم هذه الصورة',
    saving: 'جاري الحفظ...',
    capturePhoto: 'التقاط صورة',
    chooseOrTakePhoto: 'اختر أو التقط صورة من الجهاز',
    uploading: 'جاري الرفع...',
    unsupportedError: 'معاينة الكاميرا غير مدعومة في هذا المتصفح. اختر صورة من الأسفل.',
    permissionError: 'تعذر فتح الكاميرا تلقائياً. اضغط "اختر أو التقط صورة" بالأسفل.'
  }
});

export const OAUTH_COPY = defineCopy({
  en: {
    title: 'Connect to KadaLink',
    subtitle: 'Review the access this AI assistant is requesting for your seller account.',
    requestingApp: 'Requesting app',
    callbackHost: 'Redirects to',
    signedInAs: 'Signed in as',
    permissionsHeading: 'This app will be able to',
    scopeReadTitle: 'View your stores & orders',
    scopeReadDesc: 'Read your store catalog, products, delivery settings, share links, and incoming orders.',
    scopeWriteTitle: 'Manage your stores & orders',
    scopeWriteDesc: 'Create or update stores, add/edit/remove products, update order statuses, and add seller notes.',
    allowBtn: 'Allow Access',
    allowingBtn: 'Authorizing...',
    denyBtn: 'Cancel',
    switchAccountBtn: 'Switch account',
    signInPrompt: 'Sign in with your KadaLink seller account to continue.',
    continueGoogle: 'Continue with Google',
    orEmailLogin: 'or sign in with email',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    signInBtn: 'Sign In',
    signingInBtn: 'Signing in...',
    invalidRequestTitle: 'Authorization Request Invalid',
    invalidRequestFallback: 'This authorization link is incomplete or uses an unverified callback URL.',
    actionFailed: 'Could not complete authorization. Please try again.',
    backHome: 'Back to Home'
  },
  ml: {
    title: 'KadaLink-ലേക്ക് കണക്റ്റ് ചെയ്യുക',
    subtitle: 'നിങ്ങളുടെ സെല്ലർ അക്കൗണ്ടിനായി ഈ AI അസിസ്റ്റന്റ് ചോദിക്കുന്ന അനുമതികൾ പരിശോധിക്കുക.',
    requestingApp: 'ആവശ്യപ്പെടുന്ന ആപ്പ്',
    callbackHost: 'തിരിച്ചുവിടുന്ന വിലാസം',
    signedInAs: 'സൈൻ ഇൻ ചെയ്തിരിക്കുന്നത്',
    permissionsHeading: 'ഈ ആപ്പിന് ചെയ്യാൻ കഴിയുന്ന കാര്യങ്ങൾ',
    scopeReadTitle: 'നിങ്ങളുടെ സ്റ്റോറുകളും ഓർഡറുകളും കാണുക',
    scopeReadDesc: 'സ്റ്റോർ കാറ്റലോഗ്, ഉൽപ്പന്നങ്ങൾ, ഡെലിവറി ക്രമീകരണങ്ങൾ, ഷെയർ ലിങ്കുകൾ, ഓർഡറുകൾ എന്നിവ വായിക്കുക.',
    scopeWriteTitle: 'സ്റ്റോറുകളും ഓർഡറുകളും കൈകാര്യം ചെയ്യുക',
    scopeWriteDesc: 'സ്റ്റോറുകൾ ഉണ്ടാക്കുകയോ മാറ്റുകയോ ചെയ്യുക, ഉൽപ്പന്നങ്ങൾ ചേർക്കുക/തിരുത്തുക/നീക്കം ചെയ്യുക, ഓർഡർ നില അപ്‌ഡേറ്റ് ചെയ്യുക.',
    allowBtn: 'അനുമതി നൽകുക',
    allowingBtn: 'അംഗീകരിക്കുന്നു...',
    denyBtn: 'റദ്ദാക്കുക',
    switchAccountBtn: 'അക്കൗണ്ട് മാറ്റുക',
    signInPrompt: 'തുടരാൻ നിങ്ങളുടെ KadaLink സെല്ലർ അക്കൗണ്ടിൽ സൈൻ ഇൻ ചെയ്യുക.',
    continueGoogle: 'Google വഴി തുടരുക',
    orEmailLogin: 'അല്ലെങ്കിൽ ഇമെയിൽ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക',
    emailLabel: 'ഇമെയിൽ',
    passwordLabel: 'പാസ്‌വേഡ്',
    signInBtn: 'സൈൻ ഇൻ',
    signingInBtn: 'സൈൻ ഇൻ ചെയ്യുന്നു...',
    invalidRequestTitle: 'അനുമതി അഭ്യർത്ഥന അസാധുവാണ്',
    invalidRequestFallback: 'ഈ ലിങ്ക് അപൂർണ്ണമാണ് അല്ലെങ്കിൽ അംഗീകരിക്കാത്ത കോൾബാക്ക് URL ആണ് ഉപയോഗിക്കുന്നത്.',
    actionFailed: 'അംഗീകാരം പൂർത്തിയാക്കാൻ കഴിഞ്ഞില്ല. വീണ്ടും ശ്രമിക്കുക.',
    backHome: 'ഹോം പേജിലേക്ക്'
  },
  hi: {
    title: 'KadaLink से कनेक्ट करें',
    subtitle: 'अपने सेलर अकाउंट के लिए यह AI असिस्टेंट जो अनुमति माँग रहा है, उसे जाँचें।',
    requestingApp: 'अनुरोध करने वाला ऐप',
    callbackHost: 'रीडायरेक्ट पता',
    signedInAs: 'साइन इन है',
    permissionsHeading: 'यह ऐप ये काम कर सकेगा',
    scopeReadTitle: 'आपके स्टोर और ऑर्डर देखें',
    scopeReadDesc: 'स्टोर कैटलॉग, प्रोडक्ट्स, डिलीवरी सेटिंग्स, शेयर लिंक और आने वाले ऑर्डर पढ़ें।',
    scopeWriteTitle: 'स्टोर और ऑर्डर मैनेज करें',
    scopeWriteDesc: 'स्टोर बनाएँ या बदलें, प्रोडक्ट जोड़ें/बदलें/हटाएँ, ऑर्डर स्टेटस अपडेट करें और नोट जोड़ें।',
    allowBtn: 'अनुमति दें',
    allowingBtn: 'कनेक्ट हो रहा है...',
    denyBtn: 'रद्द करें',
    switchAccountBtn: 'अकाउंट बदलें',
    signInPrompt: 'जारी रखने के लिए अपने KadaLink सेलर अकाउंट से साइन इन करें।',
    continueGoogle: 'Google से जारी रखें',
    orEmailLogin: 'या ईमेल से साइन इन करें',
    emailLabel: 'ईमेल',
    passwordLabel: 'पासवर्ड',
    signInBtn: 'साइन इन करें',
    signingInBtn: 'साइन इन हो रहा है...',
    invalidRequestTitle: 'अनुमति अनुरोध अमान्य है',
    invalidRequestFallback: 'यह लिंक अधूरा है या इसमें असत्यापित कॉलबैक URL है।',
    actionFailed: 'अनुमति पूरी नहीं हो सकी। कृपया फिर से प्रयास करें।',
    backHome: 'होम पर लौटें'
  },
  ar: {
    title: 'الاتصال بـ KadaLink',
    subtitle: 'راجع الصلاحيات التي يطلبها هذا المساعد الذكي لحساب البائع الخاص بك.',
    requestingApp: 'التطبيق الطالب',
    callbackHost: 'إعادة التوجيه إلى',
    signedInAs: 'تم تسجيل الدخول باسم',
    permissionsHeading: 'سيتمكن هذا التطبيق من',
    scopeReadTitle: 'عرض متاجرك وطلباتك',
    scopeReadDesc: 'قراءة كتالوج المتجر والمنتجات وإعدادات التوصيل وروابط المشاركة والطلبات الواردة.',
    scopeWriteTitle: 'إدارة متاجرك وطلباتك',
    scopeWriteDesc: 'إنشاء أو تحديث المتاجر، إضافة/تعديل/حذف المنتجات، وتحديث حالات الطلبات والملاحظات.',
    allowBtn: 'السماح بالوصول',
    allowingBtn: 'جارٍ التفويض...',
    denyBtn: 'إلغاء',
    switchAccountBtn: 'تبديل الحساب',
    signInPrompt: 'سجّل الدخول بحساب البائع في KadaLink للمتابعة.',
    continueGoogle: 'المتابعة باستخدام Google',
    orEmailLogin: 'أو سجّل الدخول بالبريد الإلكتروني',
    emailLabel: 'البريد الإلكتروني',
    passwordLabel: 'كلمة المرور',
    signInBtn: 'تسجيل الدخول',
    signingInBtn: 'جارٍ تسجيل الدخول...',
    invalidRequestTitle: 'طلب التفويض غير صالح',
    invalidRequestFallback: 'رابط التفويض غير مكتمل أو يستخدم عنوان إعادة توجيه غير موثوق.',
    actionFailed: 'تعذر إتمام التفويض. يرجى المحاولة مرة أخرى.',
    backHome: 'العودة للرئيسية'
  }
});

export const MCP_UPLOAD_COPY = defineCopy({
  en: {
    title: 'Upload Product Photos',
    subtitle: 'Drop or pick photos from your device. Each image saves straight to your live store.',
    storeLabel: 'Store',
    requestedHeading: 'Requested items',
    otherHeading: 'Other products',
    uploadBtn: 'Upload Photo',
    replaceBtn: 'Replace Photo',
    uploadingBtn: 'Uploading...',
    savedBadge: 'Saved',
    noPhoto: 'No photo yet',
    viewLiveStore: 'View Live Store',
    invalidTitle: 'Upload Link Expired or Invalid',
    invalidDesc: 'Ask your AI assistant (ChatGPT or Claude) to generate a fresh photo upload link for your store.',
    backHome: 'Back to Home',
    uploadFailed: 'Could not upload this photo. Please choose a JPG, PNG, WebP, or GIF under 4 MB.',
    linkExpires: 'This secure link works for your store only and expires automatically.'
  },
  ml: {
    title: 'ഉൽപ്പന്ന ഫോട്ടോകൾ അപ്‌ലോഡ് ചെയ്യുക',
    subtitle: 'നിങ്ങളുടെ ഫോണിൽ നിന്നോ കമ്പ്യൂട്ടറിൽ നിന്നോ ഫോട്ടോ തിരഞ്ഞെടുക്കൂ. ഉടൻ തന്നെ ലൈവ് സ്റ്റോറിൽ ചേർക്കും.',
    storeLabel: 'സ്റ്റോർ',
    requestedHeading: 'ആവശ്യപ്പെട്ട ഉൽപ്പന്നങ്ങൾ',
    otherHeading: 'മറ്റു ഉൽപ്പന്നങ്ങൾ',
    uploadBtn: 'ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക',
    replaceBtn: 'ഫോട്ടോ മാറ്റുക',
    uploadingBtn: 'അപ്‌ലോഡ് ചെയ്യുന്നു...',
    savedBadge: 'സേവ് ചെയ്തു',
    noPhoto: 'ഫോട്ടോ ഇല്ല',
    viewLiveStore: 'ലൈവ് സ്റ്റോർ കാണുക',
    invalidTitle: 'ലിങ്ക് കാലഹരണപ്പെട്ടു അല്ലെങ്കിൽ അസാധുവാണ്',
    invalidDesc: 'പുതിയ ഫോട്ടോ അപ്‌ലോഡ് ലിങ്കിനായി ChatGPT അല്ലെങ്കിൽ Claude-നോട് ചോദിക്കുക.',
    backHome: 'ഹോം പേജിലേക്ക്',
    uploadFailed: 'ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യാനായില്ല. 4 MB-യിൽ താഴെയുള്ള JPG, PNG, WebP, അല്ലെങ്കിൽ GIF തിരഞ്ഞെടുക്കുക.',
    linkExpires: 'ഈ സുരക്ഷിത ലിങ്ക് നിങ്ങളുടെ സ്റ്റോറിന് മാത്രമുള്ളതാണ്; സ്വയമേവ കാലഹരണപ്പെടും.'
  },
  hi: {
    title: 'प्रोडक्ट फोटो अपलोड करें',
    subtitle: 'अपने डिवाइस से फोटो चुनें। हर फोटो सीधे आपके लाइव स्टोर में सेव होगी।',
    storeLabel: 'स्टोर',
    requestedHeading: 'चुने गए प्रोडक्ट्स',
    otherHeading: 'अन्य प्रोडक्ट्स',
    uploadBtn: 'फोटो अपलोड करें',
    replaceBtn: 'फोटो बदलें',
    uploadingBtn: 'अपलोड हो रहा है...',
    savedBadge: 'सेव हो गया',
    noPhoto: 'अभी फोटो नहीं है',
    viewLiveStore: 'लाइव स्टोर देखें',
    invalidTitle: 'अपलोड लिंक अमान्य या समाप्त हो गया है',
    invalidDesc: 'नए फोटो अपलोड लिंक के लिए ChatGPT या Claude से पूछें।',
    backHome: 'होम पर लौटें',
    uploadFailed: 'फोटो अपलोड नहीं हो सकी। कृपया 4 MB से कम का JPG, PNG, WebP या GIF चुनें।',
    linkExpires: 'यह सुरक्षित लिंक केवल आपके स्टोर के लिए है और अपने-आप समाप्त हो जाएगा।'
  },
  ar: {
    title: 'رفع صور المنتجات',
    subtitle: 'اختر صوراً من جهازك. تُحفظ كل صورة مباشرة في متجرك المباشر.',
    storeLabel: 'المتجر',
    requestedHeading: 'المنتجات المطلوبة',
    otherHeading: 'منتجات أخرى',
    uploadBtn: 'رفع صورة',
    replaceBtn: 'استبدال الصورة',
    uploadingBtn: 'جارٍ الرفع...',
    savedBadge: 'تم الحفظ',
    noPhoto: 'لا توجد صورة بعد',
    viewLiveStore: 'عرض المتجر المباشر',
    invalidTitle: 'رابط الرفع غير صالح أو منتهي الصلاحية',
    invalidDesc: 'اطلب من المساعد الذكي (ChatGPT أو Claude) إنشاء رابط رفع جديد لمتجرك.',
    backHome: 'العودة للرئيسية',
    uploadFailed: 'تعذر رفع الصورة. اختر ملف JPG أو PNG أو WebP أو GIF أقل من 4 ميجابايت.',
    linkExpires: 'هذا الرابط الآمن مخصص لمتجرك فقط وتنتهي صلاحيته تلقائياً.'
  }
});

export const PUBLIC_INFO_COPY = defineCopy({
  en: { plugin: 'ChatGPT integration', privacy: 'Privacy', terms: 'Terms', support: 'Support', home: 'Home', english: 'Policy information is available in English.' },
  ml: { plugin: 'ChatGPT സംയോജനം', privacy: 'സ്വകാര്യത', terms: 'നിബന്ധനകൾ', support: 'സഹായം', home: 'ഹോം', english: 'നയ വിവരങ്ങൾ ഇംഗ്ലീഷിൽ ലഭ്യമാണ്.' },
  hi: { plugin: 'ChatGPT इंटीग्रेशन', privacy: 'गोपनीयता', terms: 'शर्तें', support: 'सहायता', home: 'होम', english: 'नीति संबंधी जानकारी अंग्रेज़ी में उपलब्ध है।' },
  ar: { plugin: 'تكامل ChatGPT', privacy: 'الخصوصية', terms: 'الشروط', support: 'الدعم', home: 'الرئيسية', english: 'معلومات السياسة متوفرة باللغة الإنجليزية.' },
});

export const CUSTOM_STOREFRONT_COPY = defineCopy({
  en: {
    customDesignActive: 'Custom Design Active',
    defaultDesignActive: 'KadaLink Default Active',
    switchToDefault: 'Use Default',
    switchToCustom: 'Use Custom',
    switchingMode: 'Switching...',
    designModeTitle: 'Storefront Design Mode',
    designModeSub: 'Switch anytime between your custom AI-designed storefront and KadaLink default templates without losing either.',
    useCustomBtn: 'Custom Design',
    useDefaultBtn: 'KadaLink Default',
    rollbackTitle: 'Saved Custom Revisions',
    rollbackSub: 'Restore a previous custom design in one tap.',
    rollbackBtn: 'Restore',
    noCustomYetHint: 'Ask ChatGPT (@kadalink) to clone or design ANY website style — full custom HTML/CSS/JS or curated D2C presets. Switch back to KadaLink default anytime.',
    customDesignSaved: 'Custom design saved',
    shopNow: 'Shop Now',
    allCategories: 'All',
    askOnWhatsApp: 'Order on WhatsApp',
    orderStepPrefix: 'Step',
    faqTitle: 'Frequently Asked Questions',
    searchPlaceholder: 'Search products...',
    noMatchingProducts: 'No products match your search.',
    clearFilters: 'Clear Filters',
    inStock: 'In Stock',
    saveTag: 'OFF'
  },
  ml: {
    customDesignActive: 'കസ്റ്റം ഡിസൈൻ സജീവം',
    defaultDesignActive: 'കടലിങ്ക് ഡിഫോൾട്ട് സജീവം',
    switchToDefault: 'ഡിഫോൾട്ട് ആക്കുക',
    switchToCustom: 'കസ്റ്റം ആക്കുക',
    switchingMode: 'മാറ്റുന്നു...',
    designModeTitle: 'സ്റ്റോർ ഡിസൈൻ മോഡ്',
    designModeSub: 'ഒന്നും നഷ്ടപ്പെടാതെ എപ്പോൾ വേണമെങ്കിലും കസ്റ്റം AI ഡിസൈനും കടലിങ്ക് ഡിഫോൾട്ട് തീമും തമ്മിൽ മാറ്റാം.',
    useCustomBtn: 'കസ്റ്റം ഡിസൈൻ',
    useDefaultBtn: 'കടലിങ്ക് ഡിഫോൾട്ട്',
    rollbackTitle: 'സേവ് ചെയ്ത പഴയ ഡിസൈനുകൾ',
    rollbackSub: 'മുമ്പത്തെ ഒരു കസ്റ്റം ഡിസൈൻ ഒറ്റ ടാപ്പിൽ തിരികെ കൊണ്ടുവരാം.',
    rollbackBtn: 'തിരികെ ആക്കുക',
    noCustomYetHint: 'ChatGPT (@kadalink) വഴി ലോകത്തെ ഏത് വെബ്‌സൈറ്റ് സ്റ്റൈലും ക്ലോൺ ചെയ്ത് നിങ്ങളുടെ കടയിൽ ഇടാം. എപ്പോൾ വേണമെങ്കിലും ഡിഫോൾട്ടിലേക്ക് തിരിച്ചുപോകാം.',
    customDesignSaved: 'കസ്റ്റം ഡിസൈൻ സേവ് ചെയ്തു',
    shopNow: 'ഇപ്പോൾ കാണൂ',
    allCategories: 'എല്ലാം',
    askOnWhatsApp: 'WhatsApp-ൽ ഓർഡർ',
    orderStepPrefix: 'ഘട്ടം',
    faqTitle: 'പതിവ് ചോദ്യങ്ങൾ',
    searchPlaceholder: 'ഉൽപ്പന്നങ്ങൾ തിരയൂ...',
    noMatchingProducts: 'തിരയലിന് യോജിച്ച ഉൽപ്പന്നങ്ങൾ ഇല്ല.',
    clearFilters: 'ഫിൽട്ടർ മാറ്റൂ',
    inStock: 'ലഭ്യമാണ്',
    saveTag: 'ഓഫ്'
  },
  hi: {
    customDesignActive: 'कस्टम डिज़ाइन सक्रिय',
    defaultDesignActive: 'KadaLink डिफ़ॉल्ट सक्रिय',
    switchToDefault: 'डिफ़ॉल्ट करें',
    switchToCustom: 'कस्टम करें',
    switchingMode: 'बदल रहे हैं...',
    designModeTitle: 'स्टोरफ्रंट डिज़ाइन मोड',
    designModeSub: 'बिना कुछ खोए कभी भी अपने कस्टम AI डिज़ाइन और KadaLink डिफ़ॉल्ट टेम्पलेट के बीच स्विच करें।',
    useCustomBtn: 'कस्टम डिज़ाइन',
    useDefaultBtn: 'KadaLink डिफ़ॉल्ट',
    rollbackTitle: 'सेव किए गए पुराने डिज़ाइन',
    rollbackSub: 'एक टैप में पिछला कस्टम डिज़ाइन वापस लाएँ।',
    rollbackBtn: 'रीस्टोर करें',
    noCustomYetHint: 'ChatGPT (@kadalink) से दुनिया की किसी भी वेबसाइट स्टाइल को क्लोन या डिज़ाइन करें। आप कभी भी डिफ़ॉल्ट पर वापस आ सकते हैं।',
    customDesignSaved: 'कस्टम डिज़ाइन सेव हुआ',
    shopNow: 'अभी देखें',
    allCategories: 'सभी',
    askOnWhatsApp: 'WhatsApp पर ऑर्डर',
    orderStepPrefix: 'स्टेप',
    faqTitle: 'अक्सर पूछे जाने वाले सवाल',
    searchPlaceholder: 'प्रोडक्ट खोजें...',
    noMatchingProducts: 'कोई प्रोडक्ट नहीं मिला।',
    clearFilters: 'फ़िल्टर हटाएँ',
    inStock: 'उपलब्ध',
    saveTag: 'छूट'
  },
  ar: {
    customDesignActive: 'التصميم المخصص مفعّل',
    defaultDesignActive: 'التصميم الافتراضي مفعّل',
    switchToDefault: 'استخدام الافتراضي',
    switchToCustom: 'استخدام المخصص',
    switchingMode: 'جارٍ التبديل...',
    designModeTitle: 'وضع تصميم المتجر',
    designModeSub: 'بدّل في أي وقت بين تصميمك المخصص بالذكاء الاصطناعي وقوالب KadaLink الافتراضية دون فقدان أي شيء.',
    useCustomBtn: 'التصميم المخصص',
    useDefaultBtn: 'KadaLink الافتراضي',
    rollbackTitle: 'الإصدارات السابقة المحفوظة',
    rollbackSub: 'استعد تصميماً مخصصاً سابقاً بضغطة واحدة.',
    rollbackBtn: 'استعادة',
    noCustomYetHint: 'اطلب من ChatGPT (@kadalink) نسخ أو تصميم أي ستايل موقع إلكتروني بالكامل، ويمكنك العودة للوضع الافتراضي في أي وقت.',
    customDesignSaved: 'تم حفظ التصميم المخصص',
    shopNow: 'تسوّق الآن',
    allCategories: 'الكل',
    askOnWhatsApp: 'اطلب عبر واتساب',
    orderStepPrefix: 'الخطوة',
    faqTitle: 'الأسئلة الشائعة',
    searchPlaceholder: 'ابحث عن المنتجات...',
    noMatchingProducts: 'لا توجد منتجات مطابقة.',
    clearFilters: 'مسح الفلاتر',
    inStock: 'متوفر',
    saveTag: 'خصم'
  }
});

export const STORE_TRUST_COPY = defineCopy({
  en: {
    independentSeller: 'Independent seller',
    poweredBy: 'Powered by',
    reportStore: 'Report webpage',
    modalTitle: 'Report this webpage',
    modalSubtitle: 'Help keep KadaLink safe. Our Trust & Safety team reviews every report.',
    reasonLabel: 'Why are you reporting this store?',
    reasonImpersonation: 'Fake clone / brand impersonation',
    reasonScam: 'Scam or payment fraud',
    reasonCounterfeit: 'Counterfeit or prohibited items',
    reasonInappropriate: 'Inappropriate or harmful content',
    reasonOther: 'Other issue',
    detailsLabel: 'Details (optional)',
    detailsPlaceholder: 'Share the real brand link, Instagram handle, or what happened...',
    contactLabel: 'Your email or WhatsApp (optional)',
    contactPlaceholder: 'So our team can follow up if needed',
    submitBtn: 'Submit Report',
    submittingBtn: 'Submitting...',
    cancelBtn: 'Cancel',
    closeBtn: 'Close',
    successTitle: 'Report received',
    successDesc: 'Thank you. KadaLink Trust & Safety has logged your report for review.',
    errorFallback: 'Could not submit your report right now. Please try again.',
    rateLimited: 'Too many reports submitted recently. Please try again later.',
    suspendedTitle: 'Store Suspended',
    suspendedDesc: 'This webpage has been suspended by KadaLink Trust & Safety and is currently unavailable.',
    suspendedHint: 'If you believe this is a mistake, contact KadaLink support.',
    backHome: 'Go to KadaLink Home'
  },
  ml: {
    independentSeller: 'സ്വതന്ത്ര വിൽപ്പനക്കാരൻ',
    poweredBy: 'പവർഡ് ബൈ',
    reportStore: 'പേജ് റിപ്പോർട്ട് ചെയ്യുക',
    modalTitle: 'ഈ വെബ്‌പേജ് റിപ്പോർട്ട് ചെയ്യുക',
    modalSubtitle: 'കടലിങ്ക് സുരക്ഷിതമായി നിലനിർത്താൻ സഹായിക്കൂ. ഞങ്ങളുടെ ടീം എല്ലാ റിപ്പോർട്ടുകളും പരിശോധിക്കും.',
    reasonLabel: 'എന്തുകൊണ്ടാണ് ഈ സ്റ്റോർ റിപ്പോർട്ട് ചെയ്യുന്നത്?',
    reasonImpersonation: 'വ്യാജ ക്ലോൺ / ബ്രാൻഡ് ആൾമാറാട്ടം',
    reasonScam: 'തട്ടിപ്പ് അല്ലെങ്കിൽ പേയ്‌മെന്റ് വഞ്ചന',
    reasonCounterfeit: 'വ്യാജ അല്ലെങ്കിൽ നിരോധിത ഉൽപ്പന്നങ്ങൾ',
    reasonInappropriate: 'അനുചിതമായതോ അപകടകരമായതോ ആയ ഉള്ളടക്കം',
    reasonOther: 'മറ്റു പ്രശ്നം',
    detailsLabel: 'വിശദാംശങ്ങൾ (ഐച്ഛികം)',
    detailsPlaceholder: 'യഥാർത്ഥ ബ്രാൻഡ് ലിങ്ക്, Instagram അക്കൗണ്ട് അല്ലെങ്കിൽ വിവരങ്ങൾ നൽകൂ...',
    contactLabel: 'നിങ്ങളുടെ ഇമെയിൽ അല്ലെങ്കിൽ WhatsApp (ഐച്ഛികം)',
    contactPlaceholder: 'ആവശ്യമെങ്കിൽ ഞങ്ങൾക്ക് ബന്ധപ്പെടാൻ',
    submitBtn: 'റിപ്പോർട്ട് സമർപ്പിക്കുക',
    submittingBtn: 'സമർപ്പിക്കുന്നു...',
    cancelBtn: 'റദ്ദാക്കുക',
    closeBtn: 'അടയ്ക്കുക',
    successTitle: 'റിപ്പോർട്ട് ലഭിച്ചു',
    successDesc: 'നന്ദി. കടലിങ്ക് ട്രസ്റ്റ് & സേഫ്റ്റി ടീം ഈ റിപ്പോർട്ട് പരിശോധിക്കുന്നതാണ്.',
    errorFallback: 'ഇപ്പോൾ റിപ്പോർട്ട് സമർപ്പിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.',
    rateLimited: 'അടുത്ത സമയത്ത് നിരവധി റിപ്പോർട്ടുകൾ അയച്ചിട്ടുണ്ട്. കുറച്ച് കഴിഞ്ഞ് ശ്രമിക്കൂ.',
    suspendedTitle: 'സ്റ്റോർ താൽക്കാലികമായി നിർത്തിവച്ചു',
    suspendedDesc: 'ഈ വെബ്‌പേജ് കടലിങ്ക് ട്രസ്റ്റ് & സേഫ്റ്റി നിർത്തിവച്ചിരിക്കുകയാണ്, ഇപ്പോൾ ലഭ്യമല്ല.',
    suspendedHint: 'ഇത് ഒരു തെറ്റാണെന്ന് കരുതുന്നുവെങ്കിൽ കടലിങ്ക് സപ്പോർട്ടുമായി ബന്ധപ്പെടൂ.',
    backHome: 'കടലിങ്ക് ഹോമിലേക്ക്'
  },
  hi: {
    independentSeller: 'स्वतंत्र विक्रेता',
    poweredBy: 'द्वारा संचालित',
    reportStore: 'वेबपेज रिपोर्ट करें',
    modalTitle: 'इस वेबपेज की रिपोर्ट करें',
    modalSubtitle: 'KadaLink को सुरक्षित रखने में मदद करें। हमारी टीम हर रिपोर्ट की समीक्षा करती है।',
    reasonLabel: 'आप इस स्टोर की रिपोर्ट क्यों कर रहे हैं?',
    reasonImpersonation: 'नकली क्लोन / ब्रांड की नकल',
    reasonScam: 'ठगी या पेमेंट धोखाधड़ी',
    reasonCounterfeit: 'नकली या प्रतिबंधित सामान',
    reasonInappropriate: 'अनुचित या हानिकारक सामग्री',
    reasonOther: 'अन्य समस्या',
    detailsLabel: 'विवरण (वैकल्पिक)',
    detailsPlaceholder: 'असली ब्रांड का लिंक, Instagram हैंडल या क्या हुआ लिखें...',
    contactLabel: 'आपका ईमेल या WhatsApp (वैकल्पिक)',
    contactPlaceholder: 'ताकि जरूरत पड़ने पर हम संपर्क कर सकें',
    submitBtn: 'रिपोर्ट भेजें',
    submittingBtn: 'भेजा जा रहा है...',
    cancelBtn: 'रद्द करें',
    closeBtn: 'बंद करें',
    successTitle: 'रिपोर्ट मिल गई',
    successDesc: 'धन्यवाद। KadaLink ट्रस्ट एंड सेफ्टी टीम ने आपकी रिपोर्ट दर्ज कर ली है।',
    errorFallback: 'अभी रिपोर्ट सबमिट नहीं हो सकी। कृपया फिर से प्रयास करें।',
    rateLimited: 'हाल ही में बहुत सारी रिपोर्ट भेजी गई हैं। कृपया थोड़ी देर बाद प्रयास करें।',
    suspendedTitle: 'स्टोर सस्पेंड किया गया है',
    suspendedDesc: 'यह वेबपेज KadaLink ट्रस्ट एंड सेफ्टी द्वारा सस्पेंड कर दिया गया है और अभी उपलब्ध नहीं है।',
    suspendedHint: 'अगर आपको लगता है कि यह गलती से हुआ है, तो KadaLink सपोर्ट से संपर्क करें।',
    backHome: 'KadaLink होम पर जाएँ'
  },
  ar: {
    independentSeller: 'بائع مستقل',
    poweredBy: 'مشغّل بواسطة',
    reportStore: 'الإبلاغ عن الصفحة',
    modalTitle: 'الإبلاغ عن هذه الصفحة',
    modalSubtitle: 'ساعد في إبقاء KadaLink آمناً. يراجع فريق الثقة والأمان كل بلاغ.',
    reasonLabel: 'لماذا تبلّغ عن هذا المتجر؟',
    reasonImpersonation: 'نسخة مزيفة / انتحال علامة تجارية',
    reasonScam: 'احتيال أو نصب في الدفع',
    reasonCounterfeit: 'منتجات مقلدة أو محظورة',
    reasonInappropriate: 'محتوى غير لائق أو ضار',
    reasonOther: 'مشكلة أخرى',
    detailsLabel: 'التفاصيل (اختياري)',
    detailsPlaceholder: 'أضف رابط العلامة الحقيقية أو حساب إنستغرام أو ما حدث...',
    contactLabel: 'بريدك الإلكتروني أو واتساب (اختياري)',
    contactPlaceholder: 'ليتمكن فريقنا من التواصل عند الحاجة',
    submitBtn: 'إرسال البلاغ',
    submittingBtn: 'جارٍ الإرسال...',
    cancelBtn: 'إلغاء',
    closeBtn: 'إغلاق',
    successTitle: 'تم استلام البلاغ',
    successDesc: 'شكراً لك. سجل فريق الثقة والأمان في KadaLink بلاغك للمراجعة.',
    errorFallback: 'تعذر إرسال البلاغ الآن. يرجى المحاولة مرة أخرى.',
    rateLimited: 'تم إرسال عدد كبير من البلاغات مؤخراً. يرجى المحاولة لاحقاً.',
    suspendedTitle: 'تم إيقاف المتجر',
    suspendedDesc: 'تم إيقاف هذه الصفحة من قبل فريق الثقة والأمان في KadaLink وهي غير متاحة حالياً.',
    suspendedHint: 'إذا كنت تعتقد أن هذا خطأ، تواصل مع دعم KadaLink.',
    backHome: 'العودة إلى رئيسية KadaLink'
  }
});
