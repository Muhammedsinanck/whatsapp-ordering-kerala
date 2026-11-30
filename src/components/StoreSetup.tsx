'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowLeft, Camera, ImagePlus, Package, Plus } from 'lucide-react';
import { setStoredUser } from '@/lib/auth';
import { availableStoreSlug, formatPrice, normalizePhone } from '@/lib/commerce';
import { COUNTRIES, getCurrencyForCountry, getCountryByCallingCode, splitPhoneNumber, getCallingCodeForCountry } from '@/lib/countries';
import { LANGUAGES, TRANSLATIONS, getClientLanguage, setClientLanguage, type SupportedLanguage } from '@/lib/i18n';
import { SETUP_COPY } from '@/lib/setup-copy';
import type { OnboardingDraft, OnboardingStep, Store } from '@/types';

const countries = Object.fromEntries(COUNTRIES.map(c => [c.code, c.currency]));
const currencies = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency')
  : [...new Set(Object.values(countries).filter(Boolean))].sort();
const callingCodes = ['+91','+971','+966','+968','+974','+973','+965','+44','+1','+61','+49','+33',
  '+65','+60','+62','+63','+27','+234','+254','+92','+880','+94'];
const phoneLabels = {
  en:['Country calling code','Enter full number'],
  ml:['രാജ്യത്തിന്റെ ഫോൺ കോഡ്','മുഴുവൻ നമ്പർ നൽകുക'],
  hi:['देश का डायलिंग कोड','पूरा नंबर डालें'],
  ar:['مفتاح الدولة','أدخل الرقم كاملاً']
};
const groups: OnboardingStep[][] = [
  ['language'], ['account'], ['phone'], ['name'], ['country','currency'],
  ['fulfillment','fee','feeAmount'], ['products','productName','productPrice','productPhoto'], ['review']
];
const inputClass = 'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 px-3.5 py-3 text-base focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700';
const primary = 'inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3 text-center font-semibold text-white hover:bg-emerald-800 disabled:opacity-55';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-4 py-3 text-center font-semibold hover:bg-slate-50';

function newDraft(locale: SupportedLanguage): OnboardingDraft {
  return {
    id: 'store-' + crypto.randomUUID(), step:'language', locale, whatsappNumber:'', name:'',
    country:'', currency:'', method:'both', feeMode:'chat', fee:'', products:[],
    productName:'', productPrice:'', productPhoto:''
  };
}

export default function StoreSetup() {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [published, setPublished] = useState<Store | null>(null);
  const [copied, setCopied] = useState(false);
  const [callingCode, setCallingCode] = useState('+91');
  const [nationalPhone, setNationalPhone] = useState('');
  const [suggestedSlug, setSuggestedSlug] = useState('');
  const [languageReturn, setLanguageReturn] = useState<OnboardingStep | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const locale = draft?.locale || 'en';
  const copy = SETUP_COPY[locale];
  const t = TRANSLATIONS[locale];

  useEffect(() => {
    let active = true;
    async function loadDraft() {
      const fresh = newDraft(getClientLanguage());
      try {
        const response = await fetch('/api/onboarding', { cache:'no-store' });
        if (!active) return;
        if (response.status === 401) { setDraft(fresh); return; }
        if (!response.ok) throw new Error('Could not load setup');
        const result = await response.json();
        if (!active) return;
        setSignedIn(true);
        const bizWhatsapp = result.businessWhatsapp ? '+' + result.businessWhatsapp : '';
        if (bizWhatsapp) {
          const split = splitPhoneNumber(bizWhatsapp);
          setCallingCode(split.callingCode);
          setNationalPhone(split.nationalNumber);
        } else {
          setCallingCode('+91');
          setNationalPhone('');
        }
        setDraft({
          ...fresh,
          id: 'store-' + crypto.randomUUID(),
          step: localStorage.getItem('kadalink_lang') ? 'phone' : 'language',
          whatsappNumber: bizWhatsapp
        });
      } catch {
        if (active) { setDraft(fresh); setError(SETUP_COPY[fresh.locale].error); }
      }
    }
    void loadDraft();
    return () => { active=false; };
  }, []);

  useEffect(() => { heading.current?.focus({ preventScroll:true }); }, [draft?.step, published]);

  async function persist(next: OnboardingDraft) {
    const response = await fetch('/api/onboarding', {
      method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(next)
    });
    if (!response.ok) throw new Error('Could not save setup');
    const { suggestedSlug } = await response.json();
    setSuggestedSlug(suggestedSlug || '');
    setSaved(true);
  }

  async function go(step: OnboardingStep, changes: Partial<OnboardingDraft> = {}, authenticated = signedIn) {
    if (!draft || busy) return;
    setError('');
    const next = { ...draft, ...changes, step };
    if (step==='phone' && next.whatsappNumber && !next.whatsappNumber.startsWith('+')) {
      next.whatsappNumber='+'+next.whatsappNumber;
    }
    if (!authenticated) {
      setDraft(next);
      return;
    }
    setBusy(true);
    try {
      await persist(next);
      setDraft(next);
    } catch {
      setError(copy.error);
    } finally {
      setBusy(false);
    }
  }

  function patch(changes: Partial<OnboardingDraft>) {
    setDraft(previous => previous && ({ ...previous, ...changes }));
    setSaved(false);
  }

  async function upload(file?: File) {
    if (!file || !draft || busy) return;
    const data = new FormData();
    data.set('file',file);
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/upload', { method:'POST', body:data });
      if (!res.ok) throw new Error('Picture upload failed');
      const { url } = await res.json();
      const next = { ...draft, productPhoto:url };
      await persist(next);
      setDraft(next);
    } catch { setError(copy.photoError); } finally { setBusy(false); }
  }

  async function publish() {
    if (!draft || busy || !draft.products.length) return;
    setBusy(true);
    setError('');
    try {
      await persist(draft);
      const res = await fetch('/api/stores', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ draftId:draft.id })
      });
      if (!res.ok) throw new Error('Could not publish');
      setPublished(await res.json());
    } catch { setError(copy.error); } finally { setBusy(false); }
  }

  if (!draft) return <main className="mx-auto max-w-md p-8" role="status">{copy.starting}</main>;

  const button = (text: string, action: () => void, style = primary) => (
    <button type="button" disabled={busy} onClick={action} className={style}>{text}</button>
  );
  const form = (fields: ReactNode, action: () => void, label = t.next) => (
    <form className="grid gap-4" onSubmit={(event: FormEvent) => { event.preventDefault(); action(); }}>
      {fields}<button type="submit" disabled={busy} className={primary}>{busy ? t.saving : label}</button>
    </form>
  );
  const field = (label: string, value: string, onChange: (value:string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="grid min-w-0 gap-1.5 text-sm font-semibold">{label}
      <input {...props} value={value} onChange={event=>onChange(event.target.value)} className={inputClass}/>
    </label>
  );
  const choice = (label: string, action: () => void) => button(label,action,secondary+' w-full justify-start');
  const productProgress = <p className="text-sm text-emerald-800">{copy.product} <bdi>{Math.min(3,draft.products.length+1)} / 3</bdi></p>;
  const regions = new Intl.DisplayNames([locale], { type:'region' });
  const money = (price: number) => formatPrice(price,{ locale, currency:draft.currency });
  const products = draft.products.map(product=>(
    <li key={product.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3">
      {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover"/> :
        <Package aria-hidden="true" className="h-8 w-8 shrink-0 text-emerald-700"/>}
      <div className="min-w-0 break-words"><p className="font-semibold">{product.name}</p><bdi className="text-sm text-slate-600">{money(product.price)}</bdi></div>
    </li>
  ));
  const addProduct = () => void go('productName');
  function saveProduct(photo: string) {
    const price = Number(draft!.productPrice);
    if (!draft!.productName.trim() || !Number.isFinite(price) || price <= 0) {
      setError(copy.invalid);
      return;
    }
    const product = { id:crypto.randomUUID(), name:draft!.productName.trim(), price, imageUrl:photo, inStock:true, description:'', unit:'' };
    void go('products', { products:[...draft!.products,product], productName:'', productPrice:'', productPhoto:'' });
  }

  let title = '';
  let body: ReactNode;
  let back: OnboardingStep | undefined;
  switch (draft.step) {
    case 'language':
      title = TRANSLATIONS.en.stepLangTitle;
      body = LANGUAGES.map(language=>(
        <button key={language.code} lang={language.code} disabled={busy} className={secondary+' w-full justify-start'}
          onClick={()=>{
            setClientLanguage(language.code);
            void go(languageReturn || (signedIn?'phone':'account'),{locale:language.code});
            setLanguageReturn(null);
          }}>
          {language.nativeName}
        </button>
      ));
      break;
    case 'account':
    case 'email':
    case 'password': {
      title = copy.account;
      back = 'language';
      body = (
        <div className="grid gap-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            {locale === 'ml'
              ? 'നിങ്ങളുടെ സ്റ്റോർ സുരക്ഷിതമായി സജ്ജീകരിക്കാൻ Google അക്കൗണ്ട് ഉപയോഗിച്ച് തുടരുക.'
              : locale === 'hi'
              ? 'अपना स्टोर सुरक्षित रूप से सेटअप करने के लिए Google से जारी रखें।'
              : locale === 'ar'
              ? 'تابع باستخدام حساب Google لإعداد متجرك بأمان.'
              : 'Sign in with your Google account to create and securely manage your WhatsApp store.'}
          </p>
          <a
            className="flex items-center justify-center gap-3 min-h-12 w-full rounded-xl bg-white border-2 border-slate-200 hover:border-emerald-600 px-4 py-3 text-center font-bold text-slate-800 shadow-xs hover:shadow-md hover:bg-slate-50 transition-all cursor-pointer"
            href="/api/auth/google"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{copy.google || 'Continue with Google'}</span>
          </a>
          <p className="text-center text-xs text-slate-400">
            🔒 Fast 1-click verification. No email or password needed.
          </p>
          <Link href="/login" className="justify-self-center p-2 text-sm font-semibold text-emerald-800 underline">
            {t.sellerLogin}
          </Link>
        </div>
      );
      break;
    }
    case 'phone': {
      title = t.stepPhoneTitle;
      const currentCode = callingCode || '+91';

      body = (
        <>
          <p className="text-slate-600">{t.stepPhoneSubtitle}</p>
          {form(
            <div className="grid min-w-0 gap-2">
              <label className="text-sm font-semibold">{copy.number}</label>
              <div className="flex gap-2">
                <select
                  aria-label="Country calling code"
                  className="min-h-12 w-36 sm:w-44 shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-3 text-xs sm:text-sm font-semibold focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                  dir="ltr"
                  value={currentCode}
                  onChange={(event) => {
                    const code = event.target.value;
                    setCallingCode(code);
                    const matched = getCountryByCallingCode(code);
                    if (matched) {
                      patch({
                        country: matched.code,
                        currency: matched.currency
                      });
                    }
                  }}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.callingCode}>
                      {c.flag} {c.callingCode} ({c.name})
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  autoComplete="tel"
                  dir="ltr"
                  required
                  maxLength={15}
                  placeholder="9876543210"
                  value={nationalPhone}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/[^0-9]/g, '');
                    setNationalPhone(digits);
                    patch({ whatsappNumber: currentCode + digits });
                  }}
                  className="min-h-12 w-full min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-base font-mono focus:border-emerald-700 focus:outline-2 focus:outline-emerald-700"
                />
              </div>
              <p className="text-xs text-slate-500">
                {currentCode === '+971'
                  ? '🇦🇪 UAE WhatsApp number. Store currency automatically presets to AED.'
                  : currentCode === '+91'
                  ? '🇮🇳 India WhatsApp number. Store currency automatically presets to INR.'
                  : currentCode === '+966'
                  ? '🇸🇦 Saudi WhatsApp number. Store currency automatically presets to SAR.'
                  : `Calling code ${currentCode}. Currency presets to ${getCountryByCallingCode(currentCode)?.currency || 'local currency'}.`}
              </p>
            </div>,
            () => {
              const entered = nationalPhone.replace(/[^0-9]/g, '');
              if (!entered || entered.length < 5) {
                setError(copy.invalid);
                return;
              }
              const phone = normalizePhone(currentCode + entered);
              if (!phone) {
                setError(copy.invalid);
                return;
              }
              const matched = getCountryByCallingCode(currentCode);
              const presetCountry = matched ? matched.code : (draft.country || 'IN');
              const presetCurrency = matched ? matched.currency : (draft.currency || 'INR');
              void go('name', {
                whatsappNumber: phone,
                country: draft.country || presetCountry,
                currency: draft.currency || presetCurrency
              });
            }
          )}
        </>
      );
      break;
    }
    case 'name':
      title=t.stepStoreNameTitle; back='phone';
      body=form(field(copy.name,draft.name,value=>patch({name:value}),{required:true,maxLength:100}),()=>{
        if (!draft.name.trim()) {setError(copy.invalid);return;}
        void go('country',{name:draft.name.trim()});
      });
      break;
    case 'country': {
      title = copy.country;
      back = 'name';
      const selectedCountry = draft.country || (callingCode ? getCountryByCallingCode(callingCode)?.code : 'IN') || 'IN';
      const presetCurrency = draft.currency || getCurrencyForCountry(selectedCountry);
      body = form(
        <>
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.countryLabel}
            <select
              className={inputClass}
              required
              value={selectedCountry}
              onChange={(event) => {
                const country = event.target.value;
                const currency = getCurrencyForCountry(country);
                patch({ country, currency });
              }}
            >
              <option value="">{copy.select}</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {regions.of(c.code) || c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">{copy.currency} (preset based on country)</span>
              <span className="font-extrabold text-slate-900 text-base">
                {presetCurrency} ({COUNTRIES.find((c) => c.code === selectedCountry)?.symbol || presetCurrency})
              </span>
            </div>
            <button
              type="button"
              className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950"
              onClick={() => void go('currency')}
            >
              Change Currency
            </button>
          </div>
        </>,
        () => void go('fulfillment', { country: selectedCountry, currency: presetCurrency })
      );
      break;
    }
    case 'currency': {
      title = copy.currency;
      back = 'country';
      const currentCur = draft.currency || getCurrencyForCountry(draft.country);
      body = form(
        <label className="grid gap-1.5 text-sm font-semibold">
          {copy.currency}
          <select
            className={inputClass}
            required
            value={currentCur}
            onChange={(event) => patch({ currency: event.target.value })}
          >
            <option value="">{copy.select}</option>
            {currencies.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>,
        () => void go('fulfillment')
      );
      break;
    }
    case 'fulfillment':
      title=copy.fulfillment; back='country';
      body=(['pickup','delivery','both'] as const).map(method=>(
        <div key={method}>{choice(copy[method],()=>void go(method==='pickup'?'products':'fee',{method}))}</div>
      ));
      break;
    case 'fee':
      title=copy.fee; back='fulfillment';
      body=(['free','flat','chat'] as const).map(feeMode=>(
        <div key={feeMode}>{choice(copy[feeMode],()=>void go(feeMode==='flat'?'feeAmount':'products',{feeMode}))}</div>
      ));
      break;
    case 'feeAmount':
      title=copy.feeAmount; back='fee';
      body=form(field(copy.feeAmount+' · '+draft.currency,draft.fee,value=>patch({fee:value}),{
        type:'number',inputMode:'decimal',min:0,max:100000000,step:'0.01',required:true
      }),()=>void go('products'));
      break;
    case 'products':
      title=copy.products; back=draft.method==='pickup'?'fulfillment':draft.feeMode==='flat'?'feeAmount':'fee';
      body=<>{!draft.products.length ? <><p className="text-slate-600">{copy.productIntro}</p>{button(copy.startProduct,addProduct)}</> :
        <><ul className="grid gap-2">{products}</ul>{button(copy.preview,()=>void go('review'))}
          {draft.products.length<3 && button(copy.another,addProduct,secondary)}</>}</>;
      break;
    case 'productName':
      title=copy.productName; back='products';
      body=<>{productProgress}{form(field(copy.product,draft.productName,value=>patch({productName:value}),{required:true,maxLength:100}),()=>{
        if (!draft.productName.trim()) {setError(copy.invalid);return;}
        void go('productPrice');
      })}</>;
      break;
    case 'productPrice':
      title=copy.productPrice; back='productName';
      body=<>{productProgress}{form(field(copy.price+' · '+draft.currency,draft.productPrice,value=>patch({productPrice:value}),{
        type:'number',inputMode:'decimal',step:'0.01',min:'0.01',max:100000000,required:true
      }),()=>void go('productPhoto'))}</>;
      break;
    case 'productPhoto':
      title=copy.productPhoto; back='productPrice';
      body=<>{productProgress}<p className="text-slate-600">{copy.photoHelp}</p>
        {draft.productPhoto && (
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
            <img src={draft.productPhoto} alt="" className="h-44 w-full rounded-xl object-contain"/>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className={`flex items-center justify-center gap-2.5 min-h-12 rounded-xl border border-emerald-600 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800 cursor-pointer hover:bg-emerald-100 transition-colors shadow-sm text-sm ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
            <Camera className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>{busy ? t.saving : copy.takePhoto}</span>
            <input className="sr-only" type="file" accept="image/*" capture="environment" disabled={busy}
              onChange={event=>{ void upload(event.currentTarget.files?.[0]);event.currentTarget.value=''; }}/>
          </label>
          <label className={`flex items-center justify-center gap-2.5 min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 cursor-pointer hover:bg-slate-50 transition-colors shadow-sm text-sm ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
            <ImagePlus className="w-5 h-5 text-slate-600 shrink-0" />
            <span>{busy ? t.saving : copy.chooseGallery}</span>
            <input className="sr-only" type="file" accept="image/*" disabled={busy}
              onChange={event=>{ void upload(event.currentTarget.files?.[0]);event.currentTarget.value=''; }}/>
          </label>
        </div>
        {draft.productPhoto && button(copy.saveProduct,()=>saveProduct(draft.productPhoto))}
        {button(copy.skipPhoto,()=>saveProduct(''),secondary)}
      </>;
      break;
    case 'review':
      title=t.stepPublishTitle; back='products';
      body=<><div className="grid min-w-0 gap-3 rounded-xl bg-emerald-50 p-4">
        <p className="break-words text-lg font-bold">{draft.name}</p>
        <p className="text-sm">{copy.number} <bdi dir="ltr">+{draft.whatsappNumber}</bdi></p>
        <p className="break-all text-sm"><span className="block font-semibold">{copy.address}</span><bdi dir="ltr">/store/{suggestedSlug || availableStoreSlug(draft.name,draft.id,[])}</bdi></p>
        <p className="text-sm text-slate-600">{copy.reserved}</p>
      </div><ul className="grid gap-2">{products}</ul>
        {draft.products.length ? button(busy?t.saving:t.publishBtn,()=>void publish()) : <p>{copy.firstProduct}</p>}</>;
      break;
  }

  if (published) {
    const path='/store/'+published.slug;
    title=copy.live;
    body=<><bdi dir="ltr" className="block break-all rounded-xl bg-emerald-50 p-4 text-sm">{window.location.origin}{path}</bdi>
      {button(copied?copy.copied:copy.copy,()=>{
        navigator.clipboard.writeText(window.location.origin+path).then(()=>setCopied(true),()=>setError(copy.error));
      })}
      <Link className={secondary} href={path}>{copy.open}</Link>
      <Link className={secondary} href={path+'?test=1'}>{copy.test}</Link>
      <Link className="justify-self-center text-sm text-emerald-800 underline" href="/dashboard">{t.seeYourStores}</Link></>;
  }

  const step = groups.findIndex(group=>group.includes(draft.step))+1;
  return (
    <main lang={locale} dir={locale==='ar'?'rtl':'ltr'} className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold"><span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-700 text-white">K</span>KadaLink</Link>
          {draft.step!=='language'&&!published && <button type="button" disabled={busy} onClick={()=>{
            setLanguageReturn(draft.step);
            setDraft({...draft,step:'language'});
          }}
            className="min-h-11 text-sm font-semibold text-emerald-800">{copy.language}</button>}
        </div>
      </header>
      <section className="mx-auto max-w-lg p-4 sm:py-12">
        <div className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-7">
          {draft.step!=='language'&&!published && <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
            {back ? <button type="button" disabled={busy} className="inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-800"
              onClick={()=>void go(back!)}>{locale==='ar'?<ArrowDownLeft size={18}/>:<ArrowLeft size={18}/>} {t.back}</button> : <span/>}
            <progress aria-label="Setup progress" value={step} max={groups.length} className="h-2 w-24 accent-emerald-700"/>
          </div>}
          <h1 ref={heading} tabIndex={-1} className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          {body}
          {error && <p role="alert" className="break-words text-sm text-rose-700">{error}</p>}
          {signedIn&&!published&&draft.step!=='language' && <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm">
            <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-emerald-800">← Back to my stores</Link>
          </div>}
        </div>
      </section>
    </main>
  );
}
