'use client';

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

/** three.js is client-only and heavy: load it on demand, never during SSR. */
export const Model3DLazy = dynamic(() => import('./model-3d').then((m) => m.Model3D), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
    </div>
  ),
});
