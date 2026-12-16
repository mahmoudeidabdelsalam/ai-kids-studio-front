'use client';

import { useQuery } from '@tanstack/react-query';
import { Film, Users, Image, Zap, ArrowLeft, TrendingUp, Clock, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageLoading } from '@/components/ui/loading';
import { formatDate, formatDuration } from '@/lib/utils';
import type { ApiList, Episode, Character, Background } from '@/types/studio';

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: number | string; color: string }) {
  return (
    <Card className="flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-slate-400">{label}</p>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const episodes = useQuery<ApiList<Episode>>({
    queryKey: ['episodes'],
    queryFn: () => fetch('/api/proxy/episodes').then(r => r.json()),
  });
  const characters = useQuery<ApiList<Character>>({
    queryKey: ['characters'],
    queryFn: () => fetch('/api/proxy/characters').then(r => r.json()),
  });
  const backgrounds = useQuery<ApiList<Background>>({
    queryKey: ['backgrounds'],
    queryFn: () => fetch('/api/proxy/backgrounds').then(r => r.json()),
  });

  const isLoading = episodes.isLoading || characters.isLoading || backgrounds.isLoading;
  if (isLoading) return <PageLoading />;

  const recentEpisodes = (episodes.data?.data ?? []).slice(0, 5);

  const statusColors: Record<string, string> = {
    draft: 'default',
    planned: 'info',
    ready: 'success',
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold gradient-text mb-1">لوحة التحكم</h1>
        <p className="text-slate-400">مرحباً بك في استوديو القصص الذكي</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Film} label="الحلقات" value={episodes.data?.total ?? 0} color="bg-violet-600" />
        <StatCard icon={Users} label="الشخصيات" value={characters.data?.total ?? 0} color="bg-indigo-600" />
        <StatCard icon={Image} label="الخلفيات" value={backgrounds.data?.total ?? 0} color="bg-blue-600" />
        <StatCard icon={Zap} label="قصص مُخطَّطة" value={recentEpisodes.filter(e => e.episode_status !== 'draft').length} color="bg-emerald-600" />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { href: '/story-creator', label: 'إنشاء قصة جديدة', desc: 'اكتب قصة بالعربية وخطّط مشاهدها', icon: Film, color: 'from-violet-600 to-indigo-600' },
          { href: '/characters', label: 'إضافة شخصية', desc: 'ارفع نموذج GLB وسجّل حركاته', icon: Users, color: 'from-indigo-600 to-blue-600' },
          { href: '/backgrounds', label: 'إضافة خلفية', desc: 'أضف صورة أو مشهد ثلاثي الأبعاد', icon: Image, color: 'from-blue-600 to-cyan-600' },
        ].map(item => (
          <Link key={item.href} href={item.href}>
            <Card className={`bg-gradient-to-br ${item.color} border-0 hover:scale-[1.02] transition-transform cursor-pointer`}>
              <item.icon className="w-8 h-8 text-white/80 mb-3" />
              <h3 className="font-bold text-white mb-1">{item.label}</h3>
              <p className="text-sm text-white/70">{item.desc}</p>
            </Card>
          </Link>
        ))}
      </div>

      {/* Recent episodes */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white">آخر الحلقات</h2>
          <Link href="/episodes" className="flex items-center gap-1 text-sm text-violet-400 hover:text-violet-300">
            عرض الكل <ArrowLeft className="w-4 h-4 rtl-flip" />
          </Link>
        </div>
        {recentEpisodes.length === 0 ? (
          <Card className="text-center py-10">
            <p className="text-slate-400">لا توجد حلقات بعد. ابدأ بإنشاء قصة!</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {recentEpisodes.map(ep => (
              <Link key={ep.id} href={`/episode-preview?id=${ep.id}`}>
                <Card className="flex items-center justify-between hover:border-violet-500/40 transition-colors cursor-pointer">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
                      <Film className="w-5 h-5 text-violet-400" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">{ep.name}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{formatDuration(ep.total_duration)}</span>
                        <span className="text-xs text-slate-400">{ep.scene_count} مشهد</span>
                        <span className="text-xs text-slate-400">{formatDate(ep.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  <Badge variant={(statusColors[ep.episode_status] ?? 'default') as any}>
                    {ep.episode_status === 'draft' ? 'مسودة' : ep.episode_status === 'planned' ? 'مُخطَّط' : 'جاهز'}
                  </Badge>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
