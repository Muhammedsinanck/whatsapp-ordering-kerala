'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatPrice, normalizePhone } from '@/lib/commerce';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { TRANSLATIONS, type SupportedLanguage } from '@/lib/i18n';
import type { CartItem, Store } from '@/types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  store: Store;
  locale: SupportedLanguage;
  testOrder: boolean;
  catalogueNotice?: string;
  onUpdateQuantity: (productId: string, quantity: number) => void;
}

type Stage = 'cart' | 'checkout' | 'message';
type Fulfillment = 'pickup' | 'delivery';
const control = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-3 text-sm font-semibold';
const primary = 'inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3 text-center font-bold text-white hover:bg-emerald-800';
const field = 'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 p-3 text-base';

export default function CartDrawer({ isOpen, onClose, cart, store, locale, testOrder, catalogueNotice, onUpdateQuantity }: Props) {
  const [stage,setStage] = useState<Stage>('cart');
  const [fulfillment,setFulfillment] = useState<Fulfillment>('delivery');
  const [name,setName] = useState('');
  const [address,setAddress] = useState('');
  const [payment,setPayment] = useState<'upi' | 'cod' | 'chat'>('chat');
  const [notes,setNotes] = useState('');
  const [error,setError] = useState('');
  const [opened,setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const t = CHECKOUT_COPY[locale];
  const common = TRANSLATIONS[locale];
  const settings = store.deliverySettings;
  const options: Fulfillment[] = settings.method === 'both' ? ['delivery','pickup'] : [settings.method || 'delivery'];
  const method = options.includes(fulfillment) ? fulfillment : options[0];
  const payments = settings.paymentMethods?.length ? settings.paymentMethods : store.upiId ? ['upi','cod'] as const : ['chat'] as const;
  const pay = payments.some(value=>value===payment) ? payment : payments[0];
  const subtotal = cart.reduce((sum,item)=>sum+item.product.price*item.quantity,0);
  const deliveryUnknown = method==='delivery' && settings.feeMode==='chat';
  const free = settings.feeMode==='free' || settings.freeAboveThreshold>0 && subtotal>=settings.freeAboveThreshold;
  const deliveryFee = method==='delivery' && cart.length && !deliveryUnknown && !free ? settings.flatFee : 0;
  const money = (amount: number) => formatPrice(amount,{currency:store.currency,locale});
  const contact = normalizePhone(store.whatsappNumber);

  useEffect(()=>{
    const element=dialog.current;
    if (isOpen && element && !element.open) { element.showModal(); }
    if (!isOpen && element?.open) { element.close(); }
    if (!isOpen) {setStage('cart');setError('');setOpened(false);}
  },[isOpen]);
  useEffect(()=>{ if (isOpen) heading.current?.focus(); },[stage,isOpen]);

  function go(next: Stage) {
    setError(''); setOpened(false); setStage(next);
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || (method === 'delivery' && !address.trim())) return;
    go('message');
  }

  const message = [
    t.orderFor+' '+store.name,
    ...cart.map(({product,quantity})=>quantity+' × '+product.name+(product.unit?' ('+product.unit+')':'')+' — '+money(product.price*quantity)),
    method==='pickup' ? t.pickup+' · '+t.total+' '+money(subtotal) :
      deliveryUnknown ? t.subtotal+' '+money(subtotal)+' · '+t.delivery+' '+t.feeUnknown :
        t.delivery+' '+money(deliveryFee)+' · '+t.total+' '+money(subtotal+deliveryFee),
    name.trim(),
    method==='delivery' ? t.deliverTo+' '+address.trim().replace(/\s+/g,' ') : t.pickupInfo,
    pay!=='chat' ? t.payment+' '+t[pay] : '',
    notes.trim() ? t.noteLabel+' · '+notes.trim().replace(/\s+/g,' ') : ''
  ].filter(Boolean).join('\n');

  const prices = (includeDelivery: boolean) => <dl className="grid gap-2 rounded-xl bg-slate-50 p-4 text-sm">
    <div className="flex flex-wrap justify-between gap-2"><dt>{t.subtotal}</dt><dd><bdi>{money(subtotal)}</bdi></dd></div>
    {includeDelivery && method==='delivery' && <div className="flex flex-wrap justify-between gap-2"><dt>{t.delivery}</dt>
      <dd>{deliveryUnknown?t.feeUnknown:<bdi>{money(deliveryFee)}</bdi>}</dd></div>}
    {includeDelivery && !deliveryUnknown && <div className="flex flex-wrap justify-between gap-2 border-t pt-2 font-bold"><dt>{t.total}</dt><dd><bdi>{money(subtotal+deliveryFee)}</bdi></dd></div>}
    {!includeDelivery && <p className="text-slate-600">{t.feesLater}</p>}
  </dl>;
  const title = stage==='cart'?t.cart:stage==='checkout'?t.checkout:t.review;

  return (
    <dialog ref={dialog} aria-labelledby="cart-title" dir={locale==='ar'?'rtl':'ltr'} lang={locale}
      onCancel={event=>{event.preventDefault();onClose();}}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[min(88dvh,780px)] w-full max-w-full rounded-t-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/50 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-2xl">
      <div className="grid min-w-0 gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <header className="flex items-center justify-between gap-3 border-b pb-2">
          <h2 id="cart-title" ref={heading} tabIndex={-1} className="min-w-0 break-words text-xl font-extrabold">{title}</h2>
          <button type="button" className={control+' shrink-0'} aria-label={t.close} onClick={onClose}><X size={20}/></button>
        </header>
        {catalogueNotice && <p className="rounded-lg bg-amber-50 p-2 text-sm" role="status">{catalogueNotice}</p>}
        {!cart.length ? <><p>{common.emptyCart}</p><button type="button" className={primary} onClick={onClose}>{t.keep}</button></> :
        stage==='cart' ? <>
          <ul className="grid gap-1">
            {cart.map(({product,quantity})=><li key={product.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-2">
              <div className="min-w-0 flex-1 break-words"><p className="font-semibold">{product.name}</p><bdi className="text-sm">{money(product.price*quantity)}</bdi></div>
              <div className="inline-flex shrink-0 items-center gap-2">
                <button type="button" className={control} aria-label={t.remove+' '+product.name}
                  onClick={()=>{onUpdateQuantity(product.id,quantity-1);if (cart.length===1 && quantity===1) onClose();}}><Minus size={16}/></button>
                <span>{quantity}</span>
                <button type="button" className={control} aria-label={t.add+' '+product.name} onClick={()=>onUpdateQuantity(product.id,quantity+1)}><Plus size={16}/></button>
              </div>
            </li>)}
          </ul>{prices(options.length===1)}
          <button type="button" className={primary} onClick={()=>go('checkout')}>{t.continue}</button>
          <button type="button" className={control} onClick={onClose}>{t.keep}</button>
        </> : stage==='checkout' ? <>
          <button type="button" className={control+' justify-self-start'} onClick={()=>go('cart')}>{t.back}</button>
          <form onSubmit={review} className="grid min-w-0 gap-4">
            <label className="grid gap-1 text-sm font-semibold">{t.name}<input className={field} data-clarity-mask="true" autoComplete="name" maxLength={100} value={name} onChange={e=>setName(e.target.value)} required/></label>
            {options.length>1 && <fieldset className="flex flex-wrap gap-2">
              {options.map(value=><label key={value} className={control+' gap-2'}><input type="radio" name="fulfillment" checked={method===value} onChange={()=>setFulfillment(value)}/>{t[value]}</label>)}
            </fieldset>}
            {method==='delivery' ? <label className="grid gap-1 text-sm font-semibold">{t.address}
              <textarea className={field} data-clarity-mask="true" placeholder={t.addressHint} autoComplete="street-address" maxLength={300} rows={2} value={address} onChange={e=>setAddress(e.target.value)} required/>
            </label> : <p className="text-sm text-slate-600">{t.pickupInfo}</p>}
            {payments.length>1 ? <label className="grid gap-1 text-sm font-semibold">{t.payment}
              <select className={field} value={pay} onChange={e=>setPayment(e.target.value as typeof payment)}>
                {payments.map(value=><option key={value} value={value}>{value==='chat'?t.payChat:t[value]}</option>)}
              </select>
            </label> : <p className="text-sm"><strong>{t.payment}</strong> · {pay==='chat'?t.payChat:t[pay]}</p>}
            <details><summary className="min-h-11 cursor-pointer py-2 font-semibold text-emerald-800">{t.note}</summary>
              <label className="grid gap-1 text-sm font-semibold">{t.noteLabel}<textarea className={field} rows={2} maxLength={300} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
            </details>
            {prices(true)}
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button type="submit" className={primary}>{t.reviewButton}</button>
          </form>
        </> : <>
          <button type="button" className={control+' justify-self-start'} onClick={()=>go('checkout')}>{t.back}</button>
          <p className="break-words text-sm text-slate-600">{t.recipient} {store.name} {contact&&<bdi dir="ltr">+{contact}</bdi>}</p>
          <pre data-clarity-mask="true" className="whitespace-pre-wrap break-words rounded-xl bg-emerald-50 p-4 font-sans text-sm leading-relaxed">{message}</pre>
          {testOrder ? <p className="rounded-xl border bg-slate-50 p-3 text-sm">{t.demo}</p> :
            contact ? <><p className="text-sm">{t.send}</p><a className={primary} href={'https://wa.me/'+contact+'?text='+encodeURIComponent(message)}
              target="_blank" rel="noopener noreferrer" onClick={()=>setOpened(true)}>{t.opens}</a></> : <p className="text-sm text-rose-700">{t.noNumber}</p>}
          {opened && <p role="status" className="text-sm">{t.send}</p>}
        </>}
      </div>
    </dialog>
  );
}
