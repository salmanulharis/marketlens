import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/shell/site-header';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Morning Brief · MarketLens', template: '%s · MarketLens' },
  description: 'A short, fact-only morning brief for the stocks you follow.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body className="flex min-h-dvh flex-col font-sans">
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-line">
          <p className="mx-auto max-w-[1200px] px-4 py-4 text-sm text-muted sm:px-6">
            Fictional sample data. MarketLens reports facts, not investment advice.
          </p>
        </footer>
      </body>
    </html>
  );
}
