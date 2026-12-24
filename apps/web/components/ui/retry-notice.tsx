import { RotateCw } from 'lucide-react';
import type { ApiError } from '@/lib/api';
import { buttonStyles } from './button';
import { Notice } from './notice';

export function RetryNotice({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: ApiError;
  onRetry: () => void;
}) {
  return (
    <Notice
      isError
      title={title}
      action={
        <button type="button" onClick={onRetry} className={buttonStyles.primary}>
          <RotateCw aria-hidden className="size-4" />
          Try again
        </button>
      }
    >
      {error.message}
    </Notice>
  );
}
