'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import PublicInfoLinks from '@/components/PublicInfoLinks';
import { useLocalizedCopy } from '@/lib/i18n';
import { PUBLIC_INFO_COPY } from '@/lib/v1-copy';

export default function PublicInfoLayout({ title, children }: { title: string; children: ReactNode }) {
  const { copy, lang } = useLocalizedCopy(PUBLIC_INFO_COPY);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white/95">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" data-ai-target="nav-public-home" data-ai-action="Return to KadaLink home" className="text-xl font-extrabold tracking-tight text-slate-900">
            Kada<span className="text-emerald-600">Link</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {lang !== 'en' && <p role="note" className="mb-4 text-sm text-slate-600">{copy.english}</p>}
        <article lang="en" dir="ltr" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-9 [&_h2]:mb-2 [&_h2]:mt-7 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_p]:my-3 [&_p]:leading-7 [&_p]:text-slate-700 [&_a]:break-words [&_a]:text-emerald-700 [&_a]:underline [&_ul]:ms-5 [&_ul]:list-disc [&_li]:my-2">
          <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
          {children}
        </article>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-6 text-sm sm:px-6"><PublicInfoLinks /></div>
      </footer>
    </div>
  );
}
