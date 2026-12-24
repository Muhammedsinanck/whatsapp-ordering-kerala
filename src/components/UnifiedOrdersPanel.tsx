'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ClipboardList,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  StickyNote,
  Store as StoreIcon,
  Trash2,
  Truck,
  X
} from 'lucide-react';
import { filterOrdersByDateRange, formatPrice } from '@/lib/commerce';
import { formatCopy, useLocalizedCopy, type SupportedLanguage } from '@/lib/i18n';
import { ORDERS_COPY } from '@/lib/v1-copy';
import type { Order, OrderStatus, Store } from '@/types';

interface UnifiedOrdersPanelProps {
  stores: Store[];
  initialStoreSlug?: string;
  onGoToStores?: () => void;
  onSummaryChange?: (summary: { total: number; pending: number; delivered: number; cancelled: number }) => void;
}

type DatePreset = 'all' | 'today' | '7d' | 'month' | 'custom';

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  delivered: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  cancelled: 'bg-rose-100 text-rose-800 border-rose-200'
};

const STATUS_BORDER: Record<OrderStatus, string> = {
  pending: 'border-s-4 border-s-amber-400',
  delivered: 'border-s-4 border-s-emerald-500',
  cancelled: 'border-s-4 border-s-rose-400'
};

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatRelativeDate(
  iso: string,
  locale: SupportedLanguage,
  copy: { justNow: string; minutesAgo: string; hoursAgo: string }
): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.round((Date.now() - ts) / 60000);
  if (diffMin < 1) return copy.justNow;
  if (diffMin < 60) return formatCopy(copy.minutesAgo, { n: diffMin });
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return formatCopy(copy.hoursAgo, { n: diffHr });
  return new Date(ts).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export default function UnifiedOrdersPanel({
  stores,
  initialStoreSlug = '',
  onGoToStores,
  onSummaryChange
}: UnifiedOrdersPanelProps) {
  const { lang, isRTL, copy } = useLocalizedCopy(ORDERS_COPY);
  const statusLabel: Record<OrderStatus, string> = {
    pending: copy.pending,
    delivered: copy.delivered,
    cancelled: copy.cancelled
  };

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storeFilter, setStoreFilter] = useState<string>(initialStoreSlug);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Seller inline note editor state
  const [editingNoteOrderId, setEditingNoteOrderId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [noteErrorId, setNoteErrorId] = useState<string | null>(null);

  // Order deletion state
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setStoreFilter(initialStoreSlug || '');
  }, [initialStoreSlug]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load orders');
      const data = (await res.json()) as { orders?: Order[] };
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setError(copy.loadError);
    } finally {
      setLoading(false);
    }
  }, [copy.loadError]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset === 'custom') return;
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    const now = new Date();
    const todayStr = toLocalYmd(now);
    if (preset === 'today') {
      setDateFrom(todayStr);
      setDateTo(todayStr);
      return;
    }
    if (preset === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      setDateFrom(toLocalYmd(start));
      setDateTo(todayStr);
      return;
    }
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    setDateFrom(toLocalYmd(monthStart));
    setDateTo(todayStr);
  };

  const clearAllFilters = () => {
    setStoreFilter('');
    setStatusFilter('all');
    setSearchQuery('');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
  };

  const dateFilteredOrders = useMemo(
    () => filterOrdersByDateRange(orders, { from: dateFrom, to: dateTo }),
    [orders, dateFrom, dateTo]
  );

  const summary = useMemo(() => {
    let pending = 0;
    let delivered = 0;
    let cancelled = 0;
    for (const o of dateFilteredOrders) {
      if (o.status === 'delivered') delivered += 1;
      else if (o.status === 'cancelled') cancelled += 1;
      else pending += 1;
    }
    return { total: dateFilteredOrders.length, pending, delivered, cancelled };
  }, [dateFilteredOrders]);

  // Keep parent dashboard Orders badge synced with all orders
  useEffect(() => {
    if (!onSummaryChange) return;
    let pending = 0;
    let delivered = 0;
    let cancelled = 0;
    for (const o of orders) {
      if (o.status === 'delivered') delivered += 1;
      else if (o.status === 'cancelled') cancelled += 1;
      else pending += 1;
    }
    onSummaryChange({ total: orders.length, pending, delivered, cancelled });
  }, [orders, onSummaryChange]);

  const storeOptions = useMemo(() => {
    const bySlug = new Map<string, string>();
    for (const s of stores) bySlug.set(s.slug, s.name);
    for (const o of orders) {
      if (!bySlug.has(o.storeSlug)) bySlug.set(o.storeSlug, o.storeName);
    }
    return Array.from(bySlug.entries()).map(([slug, name]) => ({ slug, name }));
  }, [stores, orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateFilteredOrders.filter((o) => {
      if (storeFilter && o.storeSlug !== storeFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.storeName.toLowerCase().includes(q) ||
        (o.sellerNote || '').toLowerCase().includes(q)
      );
    });
  }, [dateFilteredOrders, storeFilter, statusFilter, searchQuery]);

  const filteredSalesDisplay = useMemo(() => {
    const active = filteredOrders.filter((o) => o.status !== 'cancelled');
    if (!active.length) return '';
    const currencies = new Set(active.map((o) => o.currency));
    if (currencies.size !== 1) return '';
    const sum = active.reduce((acc, o) => acc + o.total, 0);
    return formatPrice(sum, { currency: active[0].currency, locale: lang });
  }, [filteredOrders, lang]);

  const hasActiveFilters = Boolean(storeFilter || statusFilter !== 'all' || searchQuery.trim() || dateFrom || dateTo);

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus || updatingId === order.id) return;
    const prevOrders = orders;
    setUpdatingId(order.id);
    setOrders((curr) =>
      curr.map((item) =>
        item.id === order.id ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() } : item
      )
    );
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) throw new Error('Update failed');
      const data = (await res.json()) as { order?: Order };
      if (data.order) {
        setOrders((curr) => curr.map((item) => (item.id === order.id ? data.order! : item)));
      }
    } catch {
      setOrders(prevOrders);
      setError(copy.updateError);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStartEditNote = (order: Order) => {
    setNoteErrorId(null);
    setEditingNoteOrderId(order.id);
    setNoteDraft(order.sellerNote || '');
  };

  const handleSaveSellerNote = async (order: Order) => {
    if (savingNoteId === order.id) return;
    setSavingNoteId(order.id);
    setNoteErrorId(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sellerNote: noteDraft })
      });
      if (!res.ok) throw new Error('Note save failed');
      const data = (await res.json()) as { order?: Order };
      if (data.order) {
        setOrders((curr) => curr.map((item) => (item.id === order.id ? data.order! : item)));
      }
      setEditingNoteOrderId(null);
      setNoteDraft('');
    } catch {
      setNoteErrorId(order.id);
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleDeleteOrder = async (target: Order) => {
    if (deletingBusy) return;
    setDeletingBusy(true);
    setDeleteError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(target.id)}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || copy.deleteError);
      }
      setOrders((curr) => curr.filter((o) => o.id !== target.id));
      setDeletingOrder(null);
    } catch (err) {
      setDeleteError(err instanceof Error && err.message ? err.message : copy.deleteError);
    } finally {
      setDeletingBusy(false);
    }
  };

  const statusCounts: Record<'all' | OrderStatus, number> = {
    all: summary.total,
    pending: summary.pending,
    delivered: summary.delivered,
    cancelled: summary.cancelled
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="space-y-3.5 sm:space-y-4">
      {/* Compact Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900">{copy.title}</h2>
            {filteredSalesDisplay && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-900">
                {copy.filteredSales}: {filteredSalesDisplay}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          data-ai-target="btn-orders-refresh"
          data-ai-action="Refresh orders list"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{copy.refresh}</span>
        </button>
      </div>

      {/* Single Clean Filter Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5 shadow-2xs space-y-2.5">
        {/* 1. Primary Status Tabs with live counts */}
        <div
          data-ai-target="orders-status-filter"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {(['all', 'pending', 'delivered', 'cancelled'] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                data-ai-target={`btn-orders-filter-${status}`}
                data-ai-action={`Filter orders by ${status}`}
                onClick={() => setStatusFilter(status)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? status === 'pending'
                      ? 'bg-amber-400 text-slate-950'
                      : status === 'delivered'
                      ? 'bg-emerald-700 text-white'
                      : status === 'cancelled'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{status === 'all' ? copy.allFilter : statusLabel[status]}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none ${
                    active ? 'bg-black/15 text-current' : 'bg-white text-slate-600'
                  }`}
                >
                  {statusCounts[status]}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. Search + Store selector (only when seller has >1 store) */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full min-h-10 rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-xs font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {storeOptions.length > 1 && (
            <select
              aria-label={copy.filterByStoreAria}
              data-ai-target="orders-store-filter"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="min-h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none sm:w-52"
            >
              <option value="">{formatCopy(copy.allStoresOption, { count: storeOptions.length })}</option>
              {storeOptions.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 3. Compact 1-row Date Range chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0 me-0.5" />
          {([
            { id: 'all', label: copy.dateAll },
            { id: 'today', label: copy.dateToday },
            { id: '7d', label: copy.date7Days },
            { id: 'month', label: copy.dateThisMonth },
            { id: 'custom', label: copy.dateCustom }
          ] as const).map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-ai-target={`btn-orders-date-${preset.id}`}
              data-ai-action={`Filter orders by date preset: ${preset.id}`}
              onClick={() => applyDatePreset(preset.id)}
              className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                datePreset === preset.id
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Progressive disclosure: From / To pickers appear only for Custom date */}
        {datePreset === 'custom' && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600">
              <span className="shrink-0">{copy.dateFrom}</span>
              <input
                type="date"
                aria-label={copy.dateFrom}
                data-ai-target="input-orders-date-from"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600">
              <span className="shrink-0">{copy.dateTo}</span>
              <input
                type="date"
                aria-label={copy.dateTo}
                data-ai-target="input-orders-date-to"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
              />
            </label>
          </div>
        )}

        {hasActiveFilters && (
          <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
            <span>{formatCopy(copy.showingCount, { shown: filteredOrders.length, total: orders.length })}</span>
            <button
              type="button"
              data-ai-target="btn-orders-clear-filters"
              data-ai-action="Clear all order filters"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-slate-800 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>{copy.clearFilters}</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-500">{copy.loading}</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-extrabold text-slate-900">
            {orders.length === 0 ? copy.emptyTitle : copy.emptyFilteredTitle}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {orders.length === 0 ? copy.emptyDesc : copy.emptyFilteredDesc}
          </p>
          {orders.length === 0 && onGoToStores ? (
            <button
              type="button"
              data-ai-target="btn-orders-empty-share"
              data-ai-action="Go to My Stores list to share your store link"
              onClick={onGoToStores}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <StoreIcon className="w-4 h-4" />
              <span>{copy.shareStoreLink}</span>
            </button>
          ) : hasActiveFilters ? (
            <button
              type="button"
              data-ai-target="btn-orders-empty-clear-filters"
              data-ai-action="Clear all order filters"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{copy.clearFilters}</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const followUpText = encodeURIComponent(
              formatCopy(copy.followUpMsg, {
                name: order.customerName,
                orderNumber: order.orderNumber,
                storeName: order.storeName,
                status: statusLabel[order.status]
              })
            );
            const isEditingNote = editingNoteOrderId === order.id;

            return (
              <article
                key={order.id}
                className={`rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 ${STATUS_BORDER[order.status]}`}
              >
                {/* Row 1: #Order + Store badge (if multi-store) | Total Price + Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="font-mono text-sm font-black text-slate-900">#{order.orderNumber}</span>
                    {storeOptions.length > 1 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        <StoreIcon className="w-3 h-3 text-emerald-700 shrink-0" />
                        <span className="truncate max-w-[130px]">{order.storeName}</span>
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-slate-400">
                      · {formatRelativeDate(order.createdAt, lang, copy)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-black text-slate-900">
                      {formatPrice(order.total, { currency: order.currency, locale: lang })}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
                        STATUS_BADGE[order.status]
                      }`}
                    >
                      {statusLabel[order.status]}
                    </span>
                  </div>
                </div>

                {/* Row 2: Buyer Info + 1-Tap Call & WhatsApp */}
                <div className="rounded-2xl bg-slate-50 p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 truncate">{order.customerName}</div>
                      <div dir="ltr" className="font-mono text-[11px] font-semibold text-slate-600">
                        +{order.customerPhone}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={`tel:+${order.customerPhone}`}
                        data-ai-target={`orders-call-${order.id}`}
                        data-ai-action={`Call buyer ${order.customerName}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-800"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{copy.callBuyer}</span>
                      </a>
                      <a
                        href={`https://wa.me/${order.customerPhone}?text=${followUpText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-ai-target={`orders-whatsapp-${order.id}`}
                        data-ai-action={`Message ${order.customerName} on WhatsApp about order #${order.orderNumber}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-[#25D366] hover:bg-[#1fb958] px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-white" />
                        <span>{copy.messageBuyer}</span>
                      </a>
                    </div>
                  </div>

                  {/* Delivery / Pickup & Buyer Address/Notes */}
                  <div className="pt-2 border-t border-slate-200/70 space-y-0.5">
                    <div className="inline-flex items-center gap-1 font-bold text-slate-700">
                      <Truck className="w-3.5 h-3.5 text-emerald-700" />
                      <span>{order.fulfillment === 'pickup' ? copy.pickup : copy.delivery}</span>
                    </div>
                    {order.address && <p className="text-slate-600 break-words">{order.address}</p>}
                    {order.notes && (
                      <p className="text-slate-600 italic break-words">
                        <span className="font-semibold not-italic">{copy.buyerNotePrefix}:</span> {order.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Row 3: Items & Delivery Breakdown */}
                <div className="space-y-1 text-xs">
                  <ul className="divide-y divide-slate-100">
                    {order.items.map((item, idx) => (
                      <li key={`${item.productId}-${idx}`} className="py-1 flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">
                          {item.quantity} × {item.name}
                          {item.unit ? <span className="text-slate-400"> ({item.unit})</span> : null}
                        </span>
                        <span className="font-bold text-slate-900 shrink-0">
                          {formatPrice(item.price * item.quantity, { currency: order.currency, locale: lang })}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {order.deliveryFeeMode === 'chat' && order.fulfillment === 'delivery'
                      ? copy.deliveryChatConfirm
                      : order.deliveryFee > 0
                      ? formatCopy(copy.includesDelivery, {
                          fee: formatPrice(order.deliveryFee, { currency: order.currency, locale: lang })
                        })
                      : copy.freeDeliveryPickup}
                  </div>
                </div>

                {/* Row 4: Inline Seller Note */}
                <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-2.5 sm:p-3 text-xs">
                  {isEditingNote ? (
                    <div className="space-y-2">
                      <label className="block font-bold text-amber-950">{copy.sellerNoteLabel}</label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder={copy.notePlaceholder}
                        className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                      />
                      {noteErrorId === order.id && (
                        <p role="alert" className="text-[11px] font-semibold text-rose-700">
                          {copy.noteSaveError}
                        </p>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          data-ai-target={`btn-order-note-cancel-${order.id}`}
                          data-ai-action={`Cancel editing note on order #${order.orderNumber}`}
                          disabled={savingNoteId === order.id}
                          onClick={() => {
                            setEditingNoteOrderId(null);
                            setNoteErrorId(null);
                          }}
                          className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          {copy.cancel}
                        </button>
                        <button
                          type="button"
                          data-ai-target={`btn-order-note-save-${order.id}`}
                          data-ai-action={`Save note on order #${order.orderNumber}`}
                          disabled={savingNoteId === order.id}
                          onClick={() => void handleSaveSellerNote(order)}
                          className="rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-[11px] font-extrabold text-white cursor-pointer disabled:opacity-50"
                        >
                          {savingNoteId === order.id ? copy.savingNote : copy.saveNote}
                        </button>
                      </div>
                    </div>
                  ) : order.sellerNote ? (
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="font-extrabold text-amber-950">{copy.sellerNoteLabel}: </span>
                          <span className="text-slate-800 break-words">{order.sellerNote}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-ai-target={`btn-order-note-edit-${order.id}`}
                        data-ai-action={`Edit note on order #${order.orderNumber}`}
                        onClick={() => handleStartEditNote(order)}
                        className="inline-flex items-center gap-1 shrink-0 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/70 px-2 py-1 text-[11px] font-bold text-amber-950 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{copy.editNote}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-ai-target={`btn-order-note-add-${order.id}`}
                      data-ai-action={`Add seller note on order #${order.orderNumber}`}
                      onClick={() => handleStartEditNote(order)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 hover:text-emerald-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{copy.addNote}</span>
                    </button>
                  )}
                </div>

                {/* Row 5: Status Selector + Subtle Delete Button */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div
                    data-ai-target={`orders-status-${order.id}`}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1"
                  >
                    {(['pending', 'delivered', 'cancelled'] as OrderStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        data-ai-target={`btn-order-${order.id}-${st}`}
                        data-ai-action={`Mark order #${order.orderNumber} as ${statusLabel[st]}`}
                        disabled={updatingId === order.id}
                        onClick={() => void handleStatusChange(order, st)}
                        className={`min-h-8 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                          order.status === st
                            ? st === 'delivered'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : st === 'cancelled'
                              ? 'bg-rose-600 text-white shadow-2xs'
                              : 'bg-amber-400 text-slate-950 shadow-2xs'
                            : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        {statusLabel[st]}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-ai-target={`btn-order-delete-${order.id}`}
                    data-ai-action={`Delete order #${order.orderNumber}`}
                    onClick={() => {
                      setDeleteError('');
                      setDeletingOrder(order);
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{copy.deleteOrder}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Delete Order Confirmation Modal */}
      {deletingOrder && (
        <div
          dir={isRTL ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={formatCopy(copy.deleteOrderTitle, { orderNumber: deletingOrder.orderNumber })}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-black text-slate-900">
                  {formatCopy(copy.deleteOrderTitle, { orderNumber: deletingOrder.orderNumber })}
                </h3>
                <p className="text-xs font-bold text-slate-700 mt-0.5 truncate">{deletingOrder.customerName}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{copy.deleteOrderDesc}</p>
              </div>
            </div>

            {deleteError && (
              <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                {deleteError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-ai-target="btn-order-delete-cancel"
                data-ai-action="Cancel deleting order"
                disabled={deletingBusy}
                onClick={() => {
                  setDeletingOrder(null);
                  setDeleteError('');
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                {copy.cancel}
              </button>
              <button
                type="button"
                data-ai-target="btn-order-delete-confirm"
                data-ai-action={`Confirm permanently deleting order #${deletingOrder.orderNumber}`}
                data-ai-confirm="true"
                disabled={deletingBusy}
                onClick={() => void handleDeleteOrder(deletingOrder)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingBusy ? copy.deletingOrder : copy.deleteOrder}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
