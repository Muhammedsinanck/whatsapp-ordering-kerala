'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
  XCircle
} from 'lucide-react';
import type { AiChatAuditEntry } from '@/lib/ai-chat-logs';

export default function AdminAiLogsPanel() {
  const [logs, setLogs] = useState<AiChatAuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [fallbackCount, setFallbackCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [query, setQuery] = useState('');
  const [clearing, setClearing] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (onlyErrors) qs.set('onlyErrors', '1');
      if (query.trim()) qs.set('q', query.trim());
      const res = await fetch(`/api/admin/ai-logs?${qs.toString()}`, {
        credentials: 'include',
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      setLogs(Array.isArray(data.logs) ? data.logs : []);
      setTotal(Number(data.total || 0));
      setErrorCount(Number(data.errorCount || 0));
      setFallbackCount(Number(data.fallbackCount || 0));
    } finally {
      setLoading(false);
    }
  }, [onlyErrors, query]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleClear = async () => {
    if (!window.confirm('Clear all stored AI chat history & error logs?')) return;
    setClearing(true);
    try {
      const res = await fetch('/api/admin/ai-logs', {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        await loadLogs();
      }
    } finally {
      setClearing(false);
    }
  };

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-black text-white tracking-tight">
              AI Voice &amp; Chat Audit Logs
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold">
              {total} total
            </span>
            {errorCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                {errorCount} error{errorCount === 1 ? '' : 's'}
              </span>
            )}
            {fallbackCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                {fallbackCount} fallback
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Inspect customer voice transcripts, AI replies, route directives, confirmations, and chatbot errors for debugging.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-ai-target="btn-admin-logs-filter-errors"
            data-ai-action="Toggle filter to show only chatbot errors and fallbacks"
            onClick={() => setOnlyErrors((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              onlyErrors
                ? 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-750'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Errors &amp; Fallbacks Only</span>
          </button>

          <button
            type="button"
            data-ai-target="btn-admin-logs-refresh"
            data-ai-action="Reload recent AI voice and chat audit logs"
            onClick={() => void loadLogs()}
            title="Refresh AI chat logs"
            className="p-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-xl text-slate-300 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {total > 0 && (
            <button
              type="button"
              data-ai-target="btn-admin-logs-clear"
              data-ai-action="Clear all stored AI voice and chat audit logs"
              data-ai-confirm="true"
              disabled={clearing}
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1 px-3 py-2 bg-slate-800 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 rounded-xl text-xs font-bold text-slate-300 hover:text-rose-200 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{clearing ? 'Clearing...' : 'Clear'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by seller email, spoken transcript, route, or error message..."
          className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
        />
      </div>

      {logs.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
          {loading ? 'Loading AI audit logs…' : 'No matching AI chat or error logs recorded yet.'}
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
          {logs.map((entry) => {
            const isError =
              entry.status === 'error' ||
              entry.eventType === 'client_error' ||
              entry.eventType === 'server_error' ||
              Boolean(entry.errorMessage);
            const isFallback = entry.status === 'fallback';
            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                  isError
                    ? 'bg-rose-950/25 border-rose-500/40'
                    : isFallback
                    ? 'bg-amber-950/20 border-amber-500/35'
                    : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isError ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    <span className="font-bold text-white">{entry.userEmail}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold uppercase">
                      {entry.eventType} · {entry.status}
                    </span>
                    {entry.provider && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        {entry.provider}
                        {entry.model ? ` (${entry.model})` : ''}
                      </span>
                    )}
                    {entry.currentPath && (
                      <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">
                        page: {entry.currentPath}
                      </span>
                    )}
                    {typeof entry.latencyMs === 'number' && (
                      <span className="font-mono text-[10px] text-slate-500">{entry.latencyMs}ms</span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </div>

                {(entry.transcript || entry.userMessage) && (
                  <div className="text-slate-200">
                    <span className="text-slate-400 font-bold">User: </span>
                    {entry.transcript ? (
                      <span>
                        &ldquo;{entry.transcript}&rdquo;
                        {entry.userMessage && entry.userMessage !== entry.transcript && (
                          <span className="text-slate-500 ml-1">(hint: {entry.userMessage})</span>
                        )}
                      </span>
                    ) : (
                      <span>{entry.userMessage}</span>
                    )}
                  </div>
                )}

                {entry.assistantReply && (
                  <div className="text-emerald-200/90">
                    <span className="text-emerald-400 font-bold">Asha: </span>
                    <span>{entry.assistantReply}</span>
                  </div>
                )}

                {entry.uiDirectives && entry.uiDirectives.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {entry.uiDirectives.map((d, i) => (
                      <span
                        key={i}
                        className="font-mono text-[10px] px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-sky-300"
                      >
                        {d.type}
                        {d.path ? ` → ${d.path}` : ''}
                        {d.productName ? ` (${d.productName})` : ''}
                      </span>
                    ))}
                  </div>
                )}

                {entry.actions && entry.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {entry.actions.map((a, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-200"
                      >
                        [{a.type}] {a.summary}
                      </span>
                    ))}
                  </div>
                )}

                {entry.errorMessage && (
                  <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 font-mono text-[11px] break-all">
                    Error: {entry.errorMessage}
                  </div>
                )}
                {entry.debugDetail && (
                  <div className="text-[10px] font-mono text-slate-400 break-all">
                    Debug: {entry.debugDetail}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
