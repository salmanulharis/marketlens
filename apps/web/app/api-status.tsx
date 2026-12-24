'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';

type Status = 'checking' | 'connected' | 'unavailable';

export function ApiStatus() {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    apiGet<{ status: 'ok' }>('/health')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('unavailable'));
  }, []);

  return <p>API: {status}</p>;
}
