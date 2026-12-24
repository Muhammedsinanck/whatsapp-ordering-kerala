'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Store as StoreIcon,
  Trash2,
  Users,
  X,
} from 'lucide-react';

export interface AdminManagedUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  businessWhatsapp?: string;
  avatar?: string;
  locale?: string;
  role: 'admin' | 'seller';
  isProtectedAdmin: boolean;
  authType: 'google' | 'password';
  storeCount: number;
  createdAt?: string;
}

interface AdminUsersPanelProps {
  theme?: 'light' | 'dark';
  onUsersChanged?: (remainingCount: number, deletedStoresCount: number) => void;
}

/** Admin-only directory of all signed-up / logged-in users with safe account deletion. */
export default function AdminUsersPanel({
  theme = 'light',
  onUsersChanged,
}: AdminUsersPanelProps) {
  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [deletingUser, setDeletingUser] = useState<AdminManagedUser | null>(null);
  const [deleteOwnedStores, setDeleteOwnedStores] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/users', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not load login users.');
      }
      const data = (await res.json()) as { users?: AdminManagedUser[] };
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load login users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const onStoresChanged = () => {
      void loadUsers();
    };
    window.addEventListener('kadalink-stores-changed', onStoresChanged);
    return () => window.removeEventListener('kadalink-stores-changed', onStoresChanged);
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.businessWhatsapp || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        id: deletingUser.id,
        deleteStores: deleteOwnedStores ? 'true' : 'false',
      });
      const res = await fetch(`/api/admin/users?${qs.toString()}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = (await res.json()) as {
        error?: string;
        deletedStoresCount?: number;
      };
      if (!res.ok) {
        setError(data.error || 'Failed to delete user.');
        setDeletingUser(null);
        return;
      }

      const deletedStoresCount = data.deletedStoresCount || 0;
      const nextUsers = users.filter((u) => u.id !== deletingUser.id);
      setUsers(nextUsers);
      setStatusMessage(
        deletedStoresCount > 0
          ? `Deleted user "${deletingUser.email}" and ${deletedStoresCount} store(s).`
          : `Deleted user "${deletingUser.email}".`
      );
      setDeletingUser(null);
      setDeleteOwnedStores(false);

      if (deletedStoresCount > 0) {
        window.dispatchEvent(new CustomEvent('kadalink-stores-changed'));
      }
      onUsersChanged?.(nextUsers.length, deletedStoresCount);
      setTimeout(() => setStatusMessage(''), 5000);
    } catch {
      setError('Network error while deleting user.');
    } finally {
      setDeleting(false);
    }
  };

  const isDark = theme === 'dark';
  const ui = isDark
    ? {
        shell: 'bg-slate-900 border-slate-800 text-slate-100',
        card: 'bg-slate-950/70 border-slate-800 text-white',
        muted: 'text-slate-400',
        heading: 'text-white',
        input:
          'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500 focus:border-emerald-500',
        btnSecondary: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700',
        modal: 'bg-slate-900 border-rose-500/30 text-white',
      }
    : {
        shell: 'bg-white border-slate-200 text-slate-900',
        card: 'bg-slate-50/70 border-slate-200 text-slate-900',
        muted: 'text-slate-500',
        heading: 'text-slate-900',
        input:
          'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-600',
        btnSecondary: 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200',
        modal: 'bg-white border-slate-200 text-slate-900',
      };

  const adminCount = users.filter((u) => u.isProtectedAdmin).length;
  const sellerCount = users.length - adminCount;

  return (
    <section
      aria-label="Login Users Management"
      data-clarity-mask="true"
      className={`rounded-3xl border p-4 sm:p-6 shadow-xs space-y-4 min-w-0 ${ui.shell}`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isDark ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={`text-base sm:text-lg font-extrabold tracking-tight ${ui.heading}`}>
                Login Users ({users.length})
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {sellerCount} sellers · {adminCount} admins
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${ui.muted}`}>
              All registered Google & email login accounts. Remove inactive or test users safely.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60 min-w-0">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${ui.muted}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              className={`w-full pl-8 pr-3 py-2 border rounded-xl text-xs focus:outline-none ${ui.input}`}
            />
          </div>
          <button
            type="button"
            data-ai-target="btn-admin-users-refresh"
            data-ai-action="Refresh registered login users directory"
            onClick={() => void loadUsers()}
            aria-label="Refresh login users"
            className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${ui.btnSecondary}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-600 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </span>
          <button
            type="button"
            data-ai-target="btn-admin-users-dismiss-status"
            data-ai-action="Dismiss user directory status banner"
            onClick={() => setStatusMessage('')}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Users List */}
      {loading && users.length === 0 ? (
        <div className={`py-8 text-center text-xs ${ui.muted}`}>Loading login users…</div>
      ) : filteredUsers.length === 0 ? (
        <div className={`rounded-2xl border border-dashed py-8 text-center text-xs ${ui.card} ${ui.muted}`}>
          No users match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredUsers.map((u) => {
            const whatsapp = u.businessWhatsapp || u.phone;
            const joined = u.createdAt
              ? new Date(u.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '—';

            return (
              <div
                key={u.id}
                className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.card}`}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  {u.avatar ? (
                    <img
                      src={u.avatar}
                      alt={u.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-300/40 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black text-sm flex items-center justify-center shrink-0">
                      {(u.name || u.email).charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-xs sm:text-sm truncate">{u.name}</span>
                      {u.isProtectedAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 border border-rose-500/30 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" />
                          Admin
                        </span>
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isDark
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          Seller
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          isDark
                            ? 'bg-slate-800 text-slate-300 border-slate-700'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {u.authType === 'google' ? 'Google' : 'Email'}
                      </span>
                    </div>

                    <p className={`text-xs font-mono break-all ${ui.muted}`}>{u.email}</p>

                    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${ui.muted}`}>
                      <span className="inline-flex items-center gap-1">
                        <StoreIcon className="w-3 h-3" />
                        {u.storeCount} {u.storeCount === 1 ? 'store' : 'stores'}
                      </span>
                      {whatsapp && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3" />+{whatsapp}
                        </span>
                      )}
                      <span>Joined {joined}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  {u.isProtectedAdmin ? (
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                        isDark
                          ? 'bg-slate-800/70 border-slate-700 text-slate-400'
                          : 'bg-slate-100 border-slate-200 text-slate-500'
                      }`}
                      title="Protected admin account"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Protected</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-ai-target={`btn-admin-delete-user-${u.id}`}
                      data-ai-action={`Open confirmation dialog to delete user ${u.email}`}
                      data-ai-confirm="true"
                      onClick={() => {
                        setDeletingUser(u);
                        setDeleteOwnedStores(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/25 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete User</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className={`max-w-md w-full rounded-3xl border p-6 shadow-2xl space-y-4 ${ui.modal}`}>
            <div className="flex items-center gap-3 text-rose-500">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold">Delete User Account?</h3>
                <p className="text-xs opacity-80">This permanently removes the user login.</p>
              </div>
            </div>

            <div className={`rounded-2xl border p-3.5 text-xs space-y-1 ${ui.card}`}>
              <div>
                <strong>Name:</strong> {deletingUser.name}
              </div>
              <div className="break-all">
                <strong>Email:</strong> <span className="font-mono">{deletingUser.email}</span>
              </div>
              <div>
                <strong>Active Stores:</strong> {deletingUser.storeCount}
              </div>
            </div>

            {deletingUser.storeCount > 0 && (
              <label className="flex items-start gap-2.5 text-xs font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={deleteOwnedStores}
                  onChange={(e) => setDeleteOwnedStores(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-rose-600"
                />
                <span>
                  Also permanently close/remove {deletingUser.storeCount} store(s) owned by this user
                </span>
              </label>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-ai-target="btn-admin-delete-user-cancel"
                data-ai-action="Cancel user deletion and close modal"
                onClick={() => setDeletingUser(null)}
                disabled={deleting}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${ui.btnSecondary}`}
              >
                Cancel
              </button>
              <button
                type="button"
                data-ai-target="btn-admin-delete-user-confirm"
                data-ai-action="Permanently delete selected user account"
                data-ai-confirm="true"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete User'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
