'use client';

import { useQuery } from '@tanstack/react-query';
import type { HealthResponse } from '@/types/studio';

/** Service flags (AI, render worker, SVG converter) from the plugin health endpoint. */
export function useHealth() {
  return useQuery<HealthResponse>({
    queryKey: ['health-proxy'],
    queryFn: () => fetch('/api/proxy/health').then((r) => r.json()),
    staleTime: 60_000,
  });
}
