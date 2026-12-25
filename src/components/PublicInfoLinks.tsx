'use client';

import Link from 'next/link';
import { useLocalizedCopy } from '@/lib/i18n';
import { PUBLIC_INFO_COPY } from '@/lib/v1-copy';

export default function PublicInfoLinks() {
  const { copy } = useLocalizedCopy(PUBLIC_INFO_COPY);
  const links = [
    { path: '/chatgpt', label: copy.plugin, target: 'chatgpt' },
    { path: '/privacy', label: copy.privacy, target: 'privacy' },
    { path: '/terms', label: copy.terms, target: 'terms' },
    { path: '/support', label: copy.support, target: 'support' },
  ];
  return (
    <nav aria-label="KadaLink" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {links.map(({ path, label, target }) => (
        <Link key={path} href={path} data-ai-target={`nav-public-${target}`} data-ai-action={`Open ${target} page`} className="font-medium text-slate-600 hover:text-emerald-700 hover:underline">
          {label}
        </Link>
      ))}
    </nav>
  );
}
