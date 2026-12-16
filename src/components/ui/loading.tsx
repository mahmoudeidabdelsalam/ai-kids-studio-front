import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Loading({ className, label }: { className?: string; label?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-16', className)}>
      <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      {label && <p className="text-sm text-slate-400">{label}</p>}
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="w-10 h-10 text-violet-400 animate-spin" />
    </div>
  );
}
