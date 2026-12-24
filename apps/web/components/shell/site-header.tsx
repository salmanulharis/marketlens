'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Brief' },
  { href: '/watchlist', label: 'Watchlist' },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded font-semibold text-brand">
          <BrandMark />
          MarketLens
        </Link>
        <nav aria-label="Main" className="flex h-full gap-1">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className="flex items-center border-b-2 border-transparent px-2 text-sm font-medium text-muted hover:text-ink aria-[current=page]:border-brand aria-[current=page]:text-brand sm:px-3"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** A lens over a price line. The same drawing is used for the tab icon in app/icon.svg. */
function BrandMark() {
  return (
    <svg aria-hidden viewBox="0 0 28 28" fill="none" className="size-7">
      <rect width="28" height="28" rx="7" fill="currentColor" />
      <g stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="13" r="7" />
        <path d="M18.2 18.2 22 22M9.8 14.6l2.2-2.2 1.8 1.6 2.4-2.8" />
      </g>
    </svg>
  );
}
