'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Image,
  Zap,
  BookOpen,
  Film,
  Layers,
  PlayCircle,
  Settings,
  Sparkles,
  Clapperboard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const nav = [
  { href: '/', label: 'لوحة التحكم', icon: LayoutDashboard },
  { href: '/characters', label: 'الشخصيات', icon: Users },
  { href: '/backgrounds', label: 'الخلفيات', icon: Image },
  { href: '/story-creator', label: 'منشئ القصص', icon: BookOpen },
  { href: '/scene-generator', label: 'مولّد المشاهد', icon: Sparkles },
  { href: '/scene-editor', label: 'محرر المشاهد', icon: Layers },
  { href: '/episodes', label: 'مكتبة الحلقات', icon: Film },
  { href: '/episode-preview', label: 'معاينة الحلقة', icon: PlayCircle },
  { href: '/settings', label: 'الإعدادات', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-64 glass border-l border-white/10 flex flex-col">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg">
          <Clapperboard className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-bold text-sm leading-tight text-white">استوديو القصص</p>
          <p className="text-[10px] text-slate-400">AI Kids Studio</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                active
                  ? 'bg-gradient-to-r from-violet-600/40 to-indigo-600/40 text-white border border-violet-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5',
              )}
            >
              <Icon className="w-4.5 h-4.5 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-white/10">
        <p className="text-xs text-slate-500 text-center">AI Kids Studio v1.0</p>
      </div>
    </aside>
  );
}
