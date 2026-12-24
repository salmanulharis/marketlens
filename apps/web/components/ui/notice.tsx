import type { ReactNode } from 'react';

interface NoticeProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  /** Announces the notice to screen readers straight away. */
  isError?: boolean;
}

/** A compact panel for empty and error states. */
export function Notice({ title, children, action, isError = false }: NoticeProps) {
  return (
    <section
      role={isError ? 'alert' : undefined}
      className="rounded-card border border-line bg-surface p-6"
    >
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 max-w-prose text-sm text-muted">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}
