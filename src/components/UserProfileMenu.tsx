'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { GoogleUser } from '@/types';
import { isPlatformAdmin } from '@/lib/auth';
import { TRANSLATIONS, SupportedLanguage } from '@/lib/i18n';
import { DASHBOARD_COPY } from '@/lib/dashboard-copy';
import { Store, Plus, Shield, LogOut, ChevronDown, User, ClipboardList } from 'lucide-react';

interface UserProfileMenuProps {
  user: GoogleUser;
  lang: SupportedLanguage;
  onLogout: () => void | Promise<void>;
  onOpenStores?: () => void;
}

export default function UserProfileMenu({
  user,
  lang,
  onLogout,
  onOpenStores
}: UserProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isAdmin = isPlatformAdmin(user);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const d = DASHBOARD_COPY[lang] || DASHBOARD_COPY.en;
  const initial = (user.name || user.email || 'U').trim().charAt(0).toUpperCase();

  useEffect(() => {
    setImgError(false);
  }, [user.avatar]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  return (
    <div className="relative text-start shrink-0">
      <button
        type="button"
        data-ai-target="nav-account"
        data-ai-action="Open account menu to access Your Stores, Create Store, or Sign Out"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={user.name || 'Account menu'}
        aria-expanded={isOpen}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 p-0.5 pe-1.5 shadow-2xs transition-all cursor-pointer"
      >
        {user.avatar && !imgError ? (
          <img
            src={user.avatar}
            alt={user.name || 'Profile'}
            onError={() => setImgError(true)}
            className="w-8 h-8 rounded-full object-cover border border-emerald-200 shrink-0"
          />
        ) : (
          <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black shrink-0">
            {initial || <User className="w-4 h-4" />}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-emerald-700' : ''
          }`}
        />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute end-0 mt-2 w-60 max-w-[calc(100vw-1rem)] rounded-2xl bg-white shadow-xl border border-slate-200 py-1.5 z-50 animate-scaleUp text-slate-900">
            <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center gap-2.5">
              {user.avatar && !imgError ? (
                <img
                  src={user.avatar}
                  alt={user.name || 'Profile'}
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <span className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center text-sm font-black shrink-0">
                  {initial}
                </span>
              )}
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900 truncate">{user.name}</div>
                <div className="text-[10px] text-slate-500 truncate font-mono">{user.email}</div>
              </div>
            </div>

            <div className="p-1.5 space-y-0.5 text-xs font-bold">
              {onOpenStores ? (
                <button
                  type="button"
                  data-ai-target="btn-menu-my-stores"
                  data-ai-action="Open list of my stores"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenStores();
                  }}
                  className="w-full text-start px-3 py-2 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.seeYourStores}</span>
                </button>
              ) : (
                <Link
                  href="/dashboard"
                  data-ai-target="nav-dashboard"
                  data-ai-action="Open My Stores dashboard"
                  onClick={() => setIsOpen(false)}
                  className="w-full px-3 py-2 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition-colors"
                >
                  <Store className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.seeYourStores}</span>
                </Link>
              )}

              <Link
                href="/dashboard?view=orders"
                data-ai-target="nav-menu-orders"
                data-ai-action="Open Unified Orders Dashboard across all stores"
                onClick={() => setIsOpen(false)}
                className="w-full px-3 py-2 rounded-xl text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition-colors"
              >
                <ClipboardList className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{d.ordersDashboard}</span>
              </Link>

              <Link
                href="/onboarding"
                data-ai-target="nav-menu-create-store"
                data-ai-action="Go to Create New Store wizard"
                onClick={() => setIsOpen(false)}
                className="w-full px-3 py-2 rounded-xl text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{d.createNewStore}</span>
              </Link>

              {isAdmin && (
                <Link
                  href="/admin"
                  data-ai-target="nav-menu-admin"
                  data-ai-action="Open Admin console"
                  onClick={() => setIsOpen(false)}
                  className="w-full px-3 py-2 rounded-xl text-rose-700 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Admin</span>
                </Link>
              )}

              <div className="my-1 border-t border-slate-100" />

              <button
                type="button"
                data-ai-target="btn-menu-sign-out"
                data-ai-action="Sign out of KadaLink account"
                onClick={() => {
                  setIsOpen(false);
                  void onLogout();
                }}
                className="w-full text-start px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{d.signOut}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
