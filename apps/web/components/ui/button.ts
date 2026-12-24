const BASE =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control px-4 text-sm font-medium whitespace-nowrap transition-colors motion-reduce:transition-none aria-disabled:cursor-default aria-disabled:opacity-60 [&_svg]:shrink-0';

/** Class names shared by buttons and links that look like buttons. */
export const buttonStyles = {
  primary: `${BASE} bg-brand text-white hover:bg-brand-hover`,
  secondary: `${BASE} border border-line bg-surface text-ink hover:border-muted`,
};
