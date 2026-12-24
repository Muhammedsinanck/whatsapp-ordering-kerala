'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Coins,
  Cpu,
  Image as ImageIcon,
  RefreshCw,
  Sparkles,
  Store as StoreIcon,
  Zap,
} from 'lucide-react';
import type { AiProviderId, AiUsageAnalysis, DailyUsageBucket } from '@/lib/ai-usage';

interface AiTokenUsagePanelProps {
  defaultScope?: 'mine' | 'all';
  allowScopeToggle?: boolean;
  storeSlugFilter?: string;
  theme?: 'light' | 'dark';
  title?: string;
  subtitle?: string;
}

type RangeDays = '7' | '30' | 'all';

const PROVIDER_META: Record<
  AiProviderId,
  { label: string; badgeLight: string; badgeDark: string; accent: string }
> = {
  kado: {
    label: 'Kado AI',
    badgeLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    accent: 'bg-indigo-500',
  },
  gemini: {
    label: 'Google Gemini',
    badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
    badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    accent: 'bg-sky-500',
  },
  groq: {
    label: 'Groq Llama 3.3',
    badgeLight: 'bg-violet-50 text-violet-800 border-violet-200',
    badgeDark: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    accent: 'bg-violet-500',
  },
  'built-in': {
    label: 'Built-in Copilot',
    badgeLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    accent: 'bg-emerald-500',
  },
  'cloudflare-flux': {
    label: 'Cloudflare Flux',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    accent: 'bg-amber-500',
  },
  'pollinations-flux': {
    label: 'Pollinations Flux',
    badgeLight: 'bg-teal-50 text-teal-800 border-teal-200',
    badgeDark: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    accent: 'bg-teal-500',
  },
};

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('en-IN');
}

function formatInr(inr: number): string {
  if (inr === 0) return '₹0.00';
  if (inr < 0.01) return `₹${inr.toFixed(4)}`;
  return `₹${inr.toFixed(2)}`;
}

function formatUsd(usd: number): string {
  if (usd === 0) return '$0.00';
  if (usd < 0.001) return `$${usd.toFixed(5)}`;
  return `$${usd.toFixed(4)}`;
}

/** Responsive AI token, image, latency, and INR/USD cost analysis dashboard panel. */
export default function AiTokenUsagePanel({
  defaultScope = 'mine',
  allowScopeToggle = false,
  storeSlugFilter = 'all',
  theme = 'light',
  title = 'AI Token & Cost Analysis',
  subtitle = 'Live tokens, latency & estimated ₹ cost across Seller Assistant and AI Photo generation',
}: AiTokenUsagePanelProps) {
  const [scope, setScope] = useState<'mine' | 'all'>(defaultScope);
  const [days, setDays] = useState<RangeDays>('30');
  const [activeStore, setActiveStore] = useState<string>(storeSlugFilter);
  const [analysis, setAnalysis] = useState<AiUsageAnalysis | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState<DailyUsageBucket | null>(null);
  const [showRates, setShowRates] = useState(false);

  useEffect(() => {
    setActiveStore(storeSlugFilter);
  }, [storeSlugFilter]);

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        scope,
        days,
        storeSlug: activeStore || 'all',
      });
      const res = await fetch(`/api/ai/usage?${qs.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not load AI usage analytics.');
      }
      const data = (await res.json()) as {
        scope: 'mine' | 'all';
        isAdmin: boolean;
        analysis: AiUsageAnalysis;
      };
      setIsAdmin(Boolean(data.isAdmin));
      setAnalysis(data.analysis);
      const nonZeroOrLatest =
        [...data.analysis.daily].reverse().find((d) => d.totalTokens > 0 || d.requests > 0) ||
        data.analysis.daily[data.analysis.daily.length - 1] ||
        null;
      setSelectedDay(nonZeroOrLatest);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI usage metrics.');
    } finally {
      setLoading(false);
    }
  }, [scope, days, activeStore]);

  useEffect(() => {
    void fetchUsage();
  }, [fetchUsage]);

  useEffect(() => {
    const onUsageChanged = () => {
      void fetchUsage();
    };
    window.addEventListener('kadalink-ai-usage-changed', onUsageChanged);
    return () => window.removeEventListener('kadalink-ai-usage-changed', onUsageChanged);
  }, [fetchUsage]);

  const isDark = theme === 'dark';
  const ui = isDark
    ? {
        shell: 'bg-slate-900 border-slate-800 text-slate-100',
        card: 'bg-slate-950/70 border-slate-800 text-white',
        subCard: 'bg-slate-950/50 border-slate-800/90',
        muted: 'text-slate-400',
        heading: 'text-white',
        pillGroup: 'bg-slate-950 border-slate-800',
        pillActive: 'bg-emerald-500 text-slate-950',
        pillIdle: 'text-slate-300 hover:text-white',
        divider: 'border-slate-800',
        barTrack: 'bg-slate-800',
        btnSecondary: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700',
      }
    : {
        shell: 'bg-white border-slate-200 text-slate-900',
        card: 'bg-slate-50/80 border-slate-200 text-slate-900',
        subCard: 'bg-white border-slate-200',
        muted: 'text-slate-500',
        heading: 'text-slate-900',
        pillGroup: 'bg-slate-100 border-slate-200',
        pillActive: 'bg-slate-900 text-white',
        pillIdle: 'text-slate-600 hover:text-slate-900',
        divider: 'border-slate-200',
        barTrack: 'bg-slate-100',
        btnSecondary: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200',
      };

  const maxDailyTokens = useMemo(() => {
    if (!analysis?.daily?.length) return 1;
    return Math.max(1, ...analysis.daily.map((d) => d.totalTokens));
  }, [analysis?.daily]);

  const maxDailyRequests = useMemo(() => {
    if (!analysis?.daily?.length) return 1;
    return Math.max(1, ...analysis.daily.map((d) => d.requests));
  }, [analysis?.daily]);

  const summary = analysis?.summary;
  const promptPct =
    summary && summary.totalTokens > 0
      ? Math.round((summary.promptTokens / summary.totalTokens) * 100)
      : 0;
  const outputPct = summary && summary.totalTokens > 0 ? Math.max(0, 100 - promptPct) : 0;

  return (
    <section
      aria-label="AI Token Usage Analysis"
      className={`rounded-3xl border p-4 sm:p-6 shadow-xs space-y-5 min-w-0 ${ui.shell}`}
    >
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <Cpu className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={`text-base sm:text-lg font-extrabold tracking-tight ${ui.heading}`}>
                {title}
              </h2>
              {summary && summary.todayTokens > 0 && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    isDark
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  Today: {formatCompact(summary.todayTokens)} tok
                </span>
              )}
            </div>
            <p className={`text-xs mt-0.5 ${ui.muted}`}>{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allowScopeToggle && isAdmin && (
            <div className={`inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold ${ui.pillGroup}`}>
              <button
                type="button"
                data-ai-target="btn-ai-usage-scope-mine"
                data-ai-action="Show AI usage statistics for my account only"
                onClick={() => setScope('mine')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  scope === 'mine' ? ui.pillActive : ui.pillIdle
                }`}
              >
                My Usage
              </button>
              <button
                type="button"
                data-ai-target="btn-ai-usage-scope-all"
                data-ai-action="Show platform-wide AI usage across all sellers"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  scope === 'all' ? ui.pillActive : ui.pillIdle
                }`}
              >
                All Sellers
              </button>
            </div>
          )}

          {storeSlugFilter !== 'all' && (
            <button
              type="button"
              data-ai-target="btn-ai-usage-toggle-store"
              data-ai-action="Toggle AI usage filter between current store and all stores"
              onClick={() =>
                setActiveStore((prev) => (prev === 'all' ? storeSlugFilter : 'all'))
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${ui.btnSecondary}`}
            >
              {activeStore === 'all' ? 'All Stores' : `Store: ${activeStore}`}
            </button>
          )}

          <div className={`inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold ${ui.pillGroup}`}>
            {(['7', '30', 'all'] as const).map((r) => (
              <button
                key={r}
                type="button"
                data-ai-target={`btn-ai-usage-range-${r}`}
                data-ai-action={`Filter AI usage history to ${r === 'all' ? 'all time' : `last ${r} days`}`}
                onClick={() => setDays(r)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  days === r ? ui.pillActive : ui.pillIdle
                }`}
              >
                {r === 'all' ? 'All' : `${r}D`}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-ai-target="btn-ai-usage-refresh"
            data-ai-action="Refresh AI token usage and cost data"
            onClick={() => void fetchUsage()}
            aria-label="Refresh AI usage"
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${ui.btnSecondary}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 min-w-0 ${ui.card}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${ui.muted}`}>
            <span>Total Tokens</span>
            <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            {loading && !summary ? '—' : formatCompact(summary?.totalTokens || 0)}
          </div>
          <div className={`text-[11px] truncate ${ui.muted}`}>
            In {formatCompact(summary?.promptTokens || 0)} · Out{' '}
            {formatCompact(summary?.completionTokens || 0)}
          </div>
        </div>

        <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 min-w-0 ${ui.card}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${ui.muted}`}>
            <span>AI Calls</span>
            <Bot className="w-3.5 h-3.5 text-violet-500 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            {loading && !summary ? '—' : (summary?.totalRequests || 0).toLocaleString('en-IN')}
          </div>
          <div className={`text-[11px] truncate ${ui.muted}`}>
            {summary?.assistantRequests || 0} chat · {summary?.imageRequests || 0} photos
          </div>
        </div>

        <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 min-w-0 ${ui.card}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${ui.muted}`}>
            <span>Est. Cost (INR)</span>
            <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            {loading && !summary ? '—' : formatInr(summary?.estimatedInr || 0)}
          </div>
          <div className={`text-[11px] truncate ${ui.muted}`}>
            {formatUsd(summary?.estimatedUsd || 0)} · ~{summary?.avgTokensPerAssistantRequest || 0} tok/chat
          </div>
        </div>

        <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-1 min-w-0 ${ui.card}`}>
          <div className={`flex items-center justify-between text-[11px] font-bold uppercase tracking-wider ${ui.muted}`}>
            <span>Efficiency</span>
            <Zap className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            {loading && !summary ? '—' : `${summary?.avgLatencyMs || 0} ms`}
          </div>
          <div className={`text-[11px] truncate ${ui.muted}`}>
            {summary?.zeroCostRequests || 0} zero-cost · {summary?.customKeyRequests || 0} BYOK
          </div>
        </div>
      </div>

      {/* Empty State Banner when 0 recorded AI calls yet */}
      {!loading && summary && summary.totalRequests === 0 && (
        <div className={`rounded-2xl border border-dashed p-5 text-center space-y-2.5 ${ui.card}`}>
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className={`text-sm font-bold ${ui.heading}`}>No AI usage recorded yet for this window</p>
            <p className={`text-xs max-w-md mx-auto ${ui.muted}`}>
              Chat with Asha (bottom-right helper) to add products or create stores, or generate a product studio photo. Every token and estimated ₹ cost appears here automatically.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              data-ai-target="btn-ai-usage-open-chat"
              data-ai-action="Open Asha voice assistant drawer"
              onClick={() => window.dispatchEvent(new CustomEvent('open-seller-chatbot'))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Try Asha Assistant</span>
            </button>
          )}
        </div>
      )}

      {/* Daily Trend + Prompt/Output Ratio & Provider Breakdown */}
      {analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Daily Token Usage Trend */}
          <div className={`lg:col-span-7 rounded-2xl border p-4 space-y-3 min-w-0 ${ui.subCard}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={`text-xs font-extrabold uppercase tracking-wider ${ui.heading}`}>
                  Daily Token Trend ({analysis.daily.length}D)
                </h3>
                <p className={`text-[11px] ${ui.muted}`}>
                  Tap any day bar to inspect input vs output tokens
                </p>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Input ({promptPct}%)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-violet-500" />
                  Output ({outputPct}%)
                </span>
              </div>
            </div>

            {/* Stacked Vertical Bars */}
            <div className="h-32 sm:h-36 flex items-end gap-1 sm:gap-1.5 pt-2">
              {analysis.daily.map((day) => {
                const useRequestHeight = summary && summary.totalTokens === 0 && day.requests > 0;
                const totalHeightPct = useRequestHeight
                  ? Math.max(12, Math.round((day.requests / maxDailyRequests) * 100))
                  : day.totalTokens > 0
                  ? Math.max(10, Math.round((day.totalTokens / maxDailyTokens) * 100))
                  : 4;
                const inShare =
                  day.totalTokens > 0 ? Math.round((day.promptTokens / day.totalTokens) * 100) : 100;
                const isSelected = selectedDay?.date === day.date;

                return (
                  <button
                    key={day.date}
                    type="button"
                    data-ai-target={`btn-ai-usage-day-${day.date}`}
                    data-ai-action={`Inspect AI token breakdown for ${day.label}`}
                    onClick={() => setSelectedDay(day)}
                    title={`${day.label}: ${day.totalTokens.toLocaleString()} tokens (${day.requests} calls)`}
                    className={`flex-1 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none min-w-0`}
                  >
                    <div
                      className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-all ${
                        isSelected ? 'ring-2 ring-emerald-500 ring-offset-1' : 'opacity-85 group-hover:opacity-100'
                      }`}
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {day.totalTokens > 0 ? (
                        <>
                          <div
                            className="w-full bg-violet-500"
                            style={{ height: `${Math.max(0, 100 - inShare)}%` }}
                          />
                          <div
                            className="w-full bg-emerald-500"
                            style={{ height: `${inShare}%` }}
                          />
                        </>
                      ) : day.requests > 0 ? (
                        <div className="w-full h-full bg-teal-500" />
                      ) : (
                        <div className={`w-full h-full ${ui.barTrack}`} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Axis Labels */}
            <div className={`flex items-center justify-between text-[10px] font-medium ${ui.muted}`}>
              <span>{analysis.daily[0]?.label}</span>
              {analysis.daily.length > 4 && (
                <span>{analysis.daily[Math.floor(analysis.daily.length / 2)]?.label}</span>
              )}
              <span>{analysis.daily[analysis.daily.length - 1]?.label}</span>
            </div>

            {/* Selected Day Inspector */}
            {selectedDay && (
              <div
                className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] ${ui.card}`}
              >
                <span className="font-extrabold">{selectedDay.label}</span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                  <span>In: {selectedDay.promptTokens.toLocaleString('en-IN')}</span>
                  <span>Out: {selectedDay.completionTokens.toLocaleString('en-IN')}</span>
                  <span>
                    {selectedDay.assistantRequests}c/{selectedDay.imageRequests}img
                  </span>
                  <span className="font-bold text-emerald-600">{formatInr(selectedDay.estimatedInr)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Provider Breakdown */}
          <div className={`lg:col-span-5 rounded-2xl border p-4 space-y-3 min-w-0 ${ui.subCard}`}>
            <div>
              <h3 className={`text-xs font-extrabold uppercase tracking-wider ${ui.heading}`}>
                Provider & Model Breakdown
              </h3>
              <p className={`text-[11px] ${ui.muted}`}>
                Distribution across LLMs, local fallback & image models
              </p>
            </div>

            {analysis.byProvider.length === 0 ? (
              <div className={`py-8 text-center text-xs ${ui.muted}`}>
                Provider metrics appear after your first AI chat or photo request.
              </div>
            ) : (
              <div className="space-y-2.5">
                {analysis.byProvider.map((item) => {
                  const meta = PROVIDER_META[item.provider];
                  const barPct =
                    summary && summary.totalTokens > 0
                      ? item.tokenSharePct
                      : summary && summary.totalRequests > 0
                      ? Math.round((item.requests / summary.totalRequests) * 100)
                      : 0;

                  return (
                    <div
                      key={`${item.provider}-${item.model}-${item.kind}`}
                      className={`rounded-xl border p-2.5 space-y-1.5 ${ui.card}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                              isDark ? meta.badgeDark : meta.badgeLight
                            }`}
                          >
                            {meta.label}
                          </span>
                          <span className={`text-[11px] font-mono truncate ${ui.muted}`}>
                            {item.model}
                          </span>
                        </div>
                        <span className="text-[11px] font-extrabold shrink-0">
                          {formatInr(item.estimatedInr)}
                        </span>
                      </div>

                      <div className={`h-1.5 w-full rounded-full overflow-hidden ${ui.barTrack}`}>
                        <div
                          className={`h-full rounded-full ${meta.accent}`}
                          style={{ width: `${Math.max(4, barPct)}%` }}
                        />
                      </div>

                      <div className={`flex flex-wrap items-center justify-between gap-2 text-[10px] ${ui.muted}`}>
                        <span>
                          {item.requests} calls ·{' '}
                          {item.kind === 'image'
                            ? `${item.images} images`
                            : `${formatCompact(item.totalTokens)} tok (${formatCompact(item.promptTokens)}/${formatCompact(item.completionTokens)})`}
                        </span>
                        <span>{item.avgLatencyMs} ms avg</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Per-Store Usage + Recent Requests */}
      {analysis && (analysis.byStore.length > 0 || analysis.recent.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Per-store chips */}
          <div className={`lg:col-span-5 rounded-2xl border p-4 space-y-2.5 min-w-0 ${ui.subCard}`}>
            <div className="flex items-center gap-1.5">
              <StoreIcon className="w-3.5 h-3.5 text-emerald-500" />
              <h3 className={`text-xs font-extrabold uppercase tracking-wider ${ui.heading}`}>
                Usage by Store
              </h3>
            </div>
            <div className="space-y-2">
              {analysis.byStore.slice(0, 6).map((s) => (
                <div
                  key={s.storeSlug}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${ui.card}`}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate font-mono text-[11px]">
                      {s.storeSlug === 'general-workspace' ? 'New Store / Drafts' : `/${s.storeSlug}`}
                    </div>
                    <div className={`text-[10px] ${ui.muted}`}>
                      {s.assistantRequests} chats · {s.imageRequests} images
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="font-extrabold text-[11px]">
                      {formatCompact(s.totalTokens)} tok
                    </div>
                    <div className={`text-[10px] ${ui.muted}`}>{formatInr(s.estimatedInr)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent AI Log */}
          <div className={`lg:col-span-7 rounded-2xl border p-4 space-y-2.5 min-w-0 ${ui.subCard}`}>
            <h3 className={`text-xs font-extrabold uppercase tracking-wider ${ui.heading}`}>
              Recent AI Calls
            </h3>
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
              {analysis.recent.slice(0, 8).map((ev) => {
                const meta = PROVIDER_META[ev.provider];
                const timeStr = new Date(ev.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dateStr = new Date(ev.createdAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                });
                return (
                  <div
                    key={ev.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${ui.card}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          ev.kind === 'image'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'bg-emerald-500/15 text-emerald-600'
                        }`}
                      >
                        {ev.kind === 'image' ? (
                          <ImageIcon className="w-3.5 h-3.5" />
                        ) : (
                          <Bot className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold truncate">{meta.label}</span>
                          {ev.keySource === 'custom' && (
                            <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-600 text-[9px] font-bold">
                              BYOK
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] truncate ${ui.muted}`}>
                          {dateStr} {timeStr}
                          {ev.storeSlug ? ` · /${ev.storeSlug}` : ''} · {ev.latencyMs}ms
                        </div>
                      </div>
                    </div>

                    <div className="text-end font-mono shrink-0">
                      <div className="font-bold">
                        {ev.kind === 'image'
                          ? '1 photo'
                          : `${ev.totalTokens.toLocaleString('en-IN')} tok`}
                      </div>
                      <div className={`text-[10px] ${ui.muted}`}>
                        {ev.kind === 'assistant' && ev.totalTokens > 0
                          ? `${ev.promptTokens}→${ev.completionTokens} · `
                          : ''}
                        {formatInr(ev.estimatedInr)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Pricing Reference Footer */}
      {analysis && (
        <div className={`pt-2 border-t ${ui.divider}`}>
          <button
            type="button"
            data-ai-target="btn-ai-usage-toggle-rates"
            data-ai-action="Expand or collapse AI model pricing reference table"
            onClick={() => setShowRates((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer ${ui.muted} hover:underline`}
          >
            {showRates ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              Token & Image Cost Reference (1 USD = ₹{analysis.pricingRef.usdToInr})
            </span>
          </button>

          {showRates && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {analysis.pricingRef.models.map((m) => (
                <div key={m.id} className={`rounded-xl border p-2.5 text-[11px] space-y-0.5 ${ui.card}`}>
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span>{m.label}</span>
                    <span className="font-mono text-[10px]">{m.unit}</span>
                  </div>
                  <p className={`text-[10px] ${ui.muted}`}>{m.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
