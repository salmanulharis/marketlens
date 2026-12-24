'use client';

import { useEffect, useState, type ReactNode } from 'react';

const SLOW_AFTER_MS = 4_000;

/** Wraps a skeleton: announces loading and explains a long wait. */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div>
      <p role="status" className={isSlow ? 'mb-4 text-sm text-muted' : 'sr-only'}>
        {isSlow ? 'Still loading. The server can take a few seconds to wake up.' : label}
      </p>
      <div aria-hidden>{children}</div>
    </div>
  );
}

export function SkeletonBar({ className }: { className: string }) {
  return <div className={`rounded bg-line motion-safe:animate-pulse ${className}`} />;
}
