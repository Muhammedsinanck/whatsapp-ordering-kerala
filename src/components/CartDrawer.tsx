'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { formatPrice, generateOrderNumber, normalizePhone } from '@/lib/commerce';
import { COUNTRIES, getCallingCodeForCountry } from '@/lib/countries';
import { CHECKOUT_COPY } from '@/lib/checkout-copy';
import { TRANSLATIONS, type SupportedLanguage } from '@/lib/i18n';
import { registerOpenOverlay } from '@/lib/ui-window-manager';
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
  onClearCart?: () => void;
}

type Stage = 'cart' | 'checkout';
type Fulfillment = 'pickup' | 'delivery';
const control =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-3 text-sm font-semibold';
const primary =
  'inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-3 text-center font-bold text-white hover:bg-emerald-800 cursor-pointer';
const field = 'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 p-3 text-base';

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  store,
  locale,
  testOrder,
  catalogueNotice,
  onUpdateQuantity,
  onClearCart
}: Props) {
  const [stage, setStage] = useState<Stage>('cart');
  const [fulfillment, setFulfillment] = useState<Fulfillment>('delivery');
  const [name, setName] = useState('');
  const [callingCode, setCallingCode] = useState(() => getCallingCodeForCountry(store.country || 'IN'));
  const [phoneDigits, setPhoneDigits] = useState('');
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState<'upi' | 'cod' | 'chat'>('chat');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(false);
  const [orderNumber, setOrderNumber] = useState(() => generateOrderNumber());
  const [savedOrderNumber, setSavedOrderNumber] = useState<string | null>(null);
  const submittedOrderRef = useRef<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const t = CHECKOUT_COPY[locale];
  const common = TRANSLATIONS[locale];
  const settings = store.deliverySettings;
  const options: Fulfillment[] =
    settings.method === 'both' ? ['delivery', 'pickup'] : [settings.method || 'delivery'];
  const method = options.includes(fulfillment) ? fulfillment : options[0];
  const payments = settings.paymentMethods?.length
    ? settings.paymentMethods
    : store.upiId
    ? (['upi', 'cod'] as const)
    : (['chat'] as const);
  const pay = payments.some((value) => value === payment) ? payment : payments[0];
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryUnknown = method === 'delivery' && settings.feeMode === 'chat';
  const free =
    settings.feeMode === 'free' ||
    (settings.freeAboveThreshold > 0 && subtotal >= settings.freeAboveThreshold);
  const deliveryFee =
    method === 'delivery' && cart.length && !deliveryUnknown && !free ? settings.flatFee : 0;
  const money = (amount: number) => formatPrice(amount, { currency: store.currency, locale });
  const contact = normalizePhone(store.whatsappNumber);
  const buyerFullPhone = normalizePhone(callingCode + phoneDigits.replace(/\D/g, ''));

  useEffect(() => {
    setCallingCode(getCallingCodeForCountry(store.country || 'IN'));
  }, [store.country]);

  useEffect(() => {
    const element = dialog.current;
    if (isOpen && element && !element.open) {
      element.showModal();
    }
    if (!isOpen && element?.open) {
      element.close();
    }
    if (!isOpen) {
      setStage('cart');
      setError('');
      setOpened(false);
      setSavedOrderNumber(null);
      submittedOrderRef.current = null;
      setOrderNumber(generateOrderNumber());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    return registerOpenOverlay('cart_drawer', 'Shopping cart drawer', onClose);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) heading.current?.focus();
  }, [stage, isOpen]);

  function go(next: Stage) {
    setError('');
    setOpened(false);
    setStage(next);
  }

  function handlePlaceOrder(event: FormEvent) {
    event.preventDefault();
    const cleanDigits = phoneDigits.replace(/\D/g, '');
    if (!name.trim()) return;
    if (cleanDigits.length < 6 || !buyerFullPhone) {
      setError(t.phoneInvalid);
      return;
    }
    if (method === 'delivery' && !address.trim()) return;
    if (testOrder) {
      setOpened(true);
      return;
    }
    if (!contact) {
      setError(t.noNumber);
      return;
    }
    submitOrderNonBlocking();
    const waUrl = 'https://wa.me/' + contact + '?text=' + encodeURIComponent(message);
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  function submitOrderNonBlocking() {
    setOpened(true);
    if (testOrder || !buyerFullPhone || cart.length === 0) return;
    if (submittedOrderRef.current === orderNumber) return;

    submittedOrderRef.current = orderNumber;
    setSavedOrderNumber(orderNumber);

    const payload = {
      storeSlug: store.slug,
      customerName: name.trim() || 'WhatsApp Customer',
      customerPhone: buyerFullPhone,
      fulfillment: method,
      address: method === 'delivery' ? address.trim() : undefined,
      notes: notes.trim() || undefined,
      paymentMethod: pay,
      orderNumber,
      items: cart.map(({ product, quantity }) => ({
        productId: product.id,
        quantity
      }))
    };

    void fetch('/api/orders', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  const message = [
    `${t.orderFor} ${store.name} (#${orderNumber})`,
    ...cart.map(
      ({ product, quantity }) =>
        quantity +
        ' × ' +
        product.name +
        (product.unit ? ' (' + product.unit + ')' : '') +
        ' — ' +
        money(product.price * quantity)
    ),
    method === 'pickup'
      ? t.pickup + ' · ' + t.total + ' ' + money(subtotal)
      : deliveryUnknown
      ? t.subtotal + ' ' + money(subtotal) + ' · ' + t.delivery + ' ' + t.feeUnknown
      : t.delivery + ' ' + money(deliveryFee) + ' · ' + t.total + ' ' + money(subtotal + deliveryFee),
    name.trim(),
    buyerFullPhone ? `Phone: +${buyerFullPhone}` : '',
    method === 'delivery' ? t.deliverTo + ' ' + address.trim().replace(/\s+/g, ' ') : t.pickupInfo,
    pay !== 'chat' ? t.payment + ' ' + t[pay] : '',
    notes.trim() ? t.noteLabel + ' · ' + notes.trim().replace(/\s+/g, ' ') : ''
  ]
    .filter(Boolean)
    .join('\n');

  const prices = (includeDelivery: boolean) => (
    <dl className="grid gap-2 rounded-xl bg-slate-50 p-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <dt>{t.subtotal}</dt>
        <dd>
          <bdi>{money(subtotal)}</bdi>
        </dd>
      </div>
      {includeDelivery && method === 'delivery' && (
        <div className="flex flex-wrap justify-between gap-2">
          <dt>{t.delivery}</dt>
          <dd>{deliveryUnknown ? t.feeUnknown : <bdi>{money(deliveryFee)}</bdi>}</dd>
        </div>
      )}
      {includeDelivery && !deliveryUnknown && (
        <div className="flex flex-wrap justify-between gap-2 border-t pt-2 font-bold">
          <dt>{t.total}</dt>
          <dd>
            <bdi>{money(subtotal + deliveryFee)}</bdi>
          </dd>
        </div>
      )}
      {!includeDelivery && <p className="text-slate-600">{t.feesLater}</p>}
    </dl>
  );
  const title = stage === 'cart' ? t.cart : t.checkout;
  const waHref = contact ? 'https://wa.me/' + contact + '?text=' + encodeURIComponent(message) : '';

  return (
    <dialog
      ref={dialog}
      aria-labelledby="cart-title"
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      lang={locale}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[min(88dvh,780px)] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/50 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-2xl"
    >
      <div className="grid min-w-0 gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
        <header className="flex items-center justify-between gap-3 border-b pb-2">
          <h2 id="cart-title" ref={heading} tabIndex={-1} className="min-w-0 break-words text-xl font-extrabold">
            {title}
          </h2>
          <button
            type="button"
            data-ai-target="btn-cart-close"
            data-ai-action="Close shopping cart drawer"
            className={control + ' shrink-0 cursor-pointer'}
            aria-label={t.close}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {catalogueNotice && (
          <p className="rounded-lg bg-amber-50 p-2 text-sm" role="status">
            {catalogueNotice}
          </p>
        )}
        {!cart.length ? (
          <>
            <p>{common.emptyCart}</p>
            <button
              type="button"
              data-ai-target="btn-cart-keep-shopping-empty"
              data-ai-action="Close empty cart and continue browsing"
              className={primary}
              onClick={onClose}
            >
              {t.keep}
            </button>
          </>
        ) : stage === 'cart' ? (
          <>
            <ul className="grid gap-1">
              {cart.map(({ product, quantity }) => (
                <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-2">
                  <div className="min-w-0 flex-1 break-words">
                    <p className="font-semibold">{product.name}</p>
                    <bdi className="text-sm">{money(product.price * quantity)}</bdi>
                  </div>
                  <div className="inline-flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      data-ai-target={`btn-cart-dec-${product.id}`}
                      data-ai-action={`Decrease quantity of ${product.name} in cart`}
                      className={control + ' cursor-pointer'}
                      aria-label={t.remove + ' ' + product.name}
                      onClick={() => {
                        onUpdateQuantity(product.id, quantity - 1);
                        if (cart.length === 1 && quantity === 1) onClose();
                      }}
                    >
                      <Minus size={16} />
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      data-ai-target={`btn-cart-inc-${product.id}`}
                      data-ai-action={`Increase quantity of ${product.name} in cart`}
                      className={control + ' cursor-pointer'}
                      aria-label={t.add + ' ' + product.name}
                      onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                    >
                      <Plus size={16} />
                    </button>
                    <button
                      type="button"
                      data-ai-target={`btn-cart-remove-${product.id}`}
                      data-ai-action={`Remove ${product.name} completely from cart`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 text-rose-700 cursor-pointer"
                      aria-label={t.remove + ' ' + product.name}
                      onClick={() => {
                        onUpdateQuantity(product.id, 0);
                        if (cart.length === 1) onClose();
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {prices(options.length === 1)}
            <button
              type="button"
              data-ai-target="btn-cart-checkout"
              data-ai-action="Continue to delivery and payment checkout"
              className={primary}
              onClick={() => go('checkout')}
            >
              {t.continue}
            </button>
            <button
              type="button"
              data-ai-target="btn-cart-keep-shopping"
              data-ai-action="Close cart and keep shopping"
              className={control + ' cursor-pointer'}
              onClick={onClose}
            >
              {t.keep}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              data-ai-target="btn-checkout-back"
              data-ai-action="Go back to cart items list"
              className={control + ' justify-self-start cursor-pointer'}
              onClick={() => go('cart')}
            >
              {t.back}
            </button>
            <form onSubmit={handlePlaceOrder} className="grid min-w-0 gap-4">
              <label className="grid gap-1 text-sm font-semibold">
                {t.name}
                <input
                  className={field}
                  data-clarity-mask="true"
                  autoComplete="name"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>

              <div className="grid gap-1 text-sm font-semibold">
                <label htmlFor="buyer-phone-input">{t.phoneLabel} *</label>
                <div className="flex min-w-0 gap-2" dir="ltr">
                  <select
                    aria-label="Country calling code"
                    value={callingCode}
                    onChange={(e) => setCallingCode(e.target.value)}
                    className="min-h-12 w-24 shrink-0 rounded-xl border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.callingCode}>
                        {c.flag} {c.callingCode}
                      </option>
                    ))}
                  </select>
                  <input
                    id="buyer-phone-input"
                    type="tel"
                    data-ai-target="input-buyer-phone"
                    data-clarity-mask="true"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    maxLength={15}
                    placeholder="9876543210"
                    value={phoneDigits}
                    onChange={(e) => {
                      setError('');
                      setPhoneDigits(e.target.value.replace(/[^0-9]/g, ''));
                    }}
                    className={field + ' flex-1 font-mono'}
                  />
                </div>
                <span className="text-xs font-normal text-slate-500">{t.phoneHint}</span>
              </div>

              {options.length > 1 && (
                <fieldset className="flex flex-wrap gap-2">
                  {options.map((value) => (
                    <label key={value} className={control + ' gap-2 cursor-pointer'}>
                      <input
                        type="radio"
                        name="fulfillment"
                        checked={method === value}
                        onChange={() => setFulfillment(value)}
                      />
                      {t[value]}
                    </label>
                  ))}
                </fieldset>
              )}
              {method === 'delivery' ? (
                <label className="grid gap-1 text-sm font-semibold">
                  {t.address}
                  <textarea
                    className={field}
                    data-clarity-mask="true"
                    placeholder={t.addressHint}
                    autoComplete="street-address"
                    maxLength={300}
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </label>
              ) : (
                <p className="text-sm text-slate-600">{t.pickupInfo}</p>
              )}
              {payments.length > 1 ? (
                <label className="grid gap-1 text-sm font-semibold">
                  {t.payment}
                  <select
                    className={field}
                    value={pay}
                    onChange={(e) => setPayment(e.target.value as typeof payment)}
                  >
                    {payments.map((value) => (
                      <option key={value} value={value}>
                        {value === 'chat' ? t.payChat : t[value]}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="text-sm">
                  <strong>{t.payment}</strong> · {pay === 'chat' ? t.payChat : t[pay]}
                </p>
              )}
              <details>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-emerald-800">{t.note}</summary>
                <label className="grid gap-1 text-sm font-semibold">
                  {t.noteLabel}
                  <textarea
                    className={field}
                    rows={2}
                    maxLength={300}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
              </details>
              {prices(true)}
              {error && (
                <p role="alert" className="text-sm font-semibold text-rose-700">
                  {error}
                </p>
              )}
              <button
                type="submit"
                data-ai-target="btn-checkout-place-order"
                data-ai-action="Place order and open WhatsApp with prepared order message"
                className={primary}
              >
                {common.placeOrderOnWhatsApp}
              </button>
            </form>

            {testOrder && opened && <p className="rounded-xl border bg-slate-50 p-3 text-sm">{t.demo}</p>}

            {savedOrderNumber && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  {t.orderRefLabel} #{savedOrderNumber} · {t.orderSaved}
                </span>
              </div>
            )}

            {opened && !testOrder && waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                data-ai-target="link-cart-open-whatsapp"
                data-ai-action="Open WhatsApp order chat again"
                className={control + ' w-full cursor-pointer'}
              >
                {t.orderViaWhatsapp}
              </a>
            )}

            {opened && onClearCart && (
              <button
                type="button"
                data-ai-target="btn-cart-done-clear"
                data-ai-action="Clear cart after placing WhatsApp order"
                onClick={() => {
                  onClearCart();
                  onClose();
                }}
                className={control + ' w-full cursor-pointer'}
              >
                {t.clearCart}
              </button>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
