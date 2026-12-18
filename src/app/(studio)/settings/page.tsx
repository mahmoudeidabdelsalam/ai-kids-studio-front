'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Settings, CheckCircle, XCircle, ExternalLink, Info } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { HealthResponse } from '@/types/studio';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm text-white font-mono">{value}</span>
    </div>
  );
}

export default function SettingsPage() {
  const { data: health } = useQuery<HealthResponse>({
    queryKey: ['health'],
    queryFn: () => fetch(`${process.env.NEXT_PUBLIC_WORDPRESS_URL}/wp-json/ai-kids-studio/v1/health`).then(r => r.json()),
  });

  const h = health?.data;

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold gradient-text mb-1">الإعدادات</h1>
        <p className="text-slate-400">معلومات الاتصال وحالة الخدمات</p>
      </div>

      {/* Connection status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-violet-400" />
            حالة الخادم
          </CardTitle>
        </CardHeader>
        <CardContent>
          {h ? (
            <div className="space-y-1">
              <InfoRow label="الحالة" value={h.status} />
              <InfoRow label="WordPress" value={`v${h.wp}`} />
              <InfoRow label="الإضافة" value={`${h.plugin} v${h.version}`} />
              <InfoRow label="رابط الخادم" value={process.env.NEXT_PUBLIC_WORDPRESS_URL ?? ''} />
              <InfoRow label="التوقيت" value={new Date(h.time).toLocaleString('ar-SA')} />
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">مزوّد الذكاء الاصطناعي</span>
                {h.ai_configured ? (
                  <Badge variant="success" className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> مُفعَّل</Badge>
                ) : (
                  <Badge variant="warning" className="flex items-center gap-1"><XCircle className="w-3 h-3" /> غير مُفعَّل (وضع احتياطي)</Badge>
                )}
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <span className="text-sm text-slate-400">تحويل الصور إلى SVG (Unlimited-SVG)</span>
                {h.svg_converter_configured ? (
                  <Badge variant="success" className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> مُفعَّل</Badge>
                ) : (
                  <Badge variant="default" className="flex items-center gap-1"><XCircle className="w-3 h-3" /> غير مُفعَّل</Badge>
                )}
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-slate-400">عامل التصيير</span>
                {h.render_worker_configured ? (
                  <Badge variant="success" className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> مُفعَّل</Badge>
                ) : (
                  <Badge variant="default" className="flex items-center gap-1"><XCircle className="w-3 h-3" /> غير مُفعَّل</Badge>
                )}
              </div>
            </div>
          ) : (
            <p className="text-slate-400 text-sm">جاري الاتصال بالخادم...</p>
          )}
        </CardContent>
      </Card>

      {/* Info panel */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-400" />
            كيفية التكوين
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-300">
          <div>
            <p className="font-semibold text-white mb-1">تكوين الذكاء الاصطناعي</p>
            <p className="text-slate-400">افتح لوحة تحكم WordPress ← الحلقات ← إعدادات الاستوديو. أدخل مزوّد API متوافق مع OpenAI ومفتاح API. عند عدم التكوين، يعمل المخطّط الاحتياطي التلقائي.</p>
          </div>
          <div>
            <p className="font-semibold text-white mb-1">عامل التصيير (Blender + FFmpeg)</p>
            <p className="text-slate-400">أدخل رابط عامل التصيير الخارجي ورمز التوثيق. بدونه، يمكن إنشاء القصص ومعاينتها وتحريرها بشكل كامل.</p>
          </div>
          <div>
            <p className="font-semibold text-white mb-1">تحويل الصور إلى SVG</p>
            <p className="text-slate-400">اختياري. يحتاج نموذج Unlimited-SVG يعمل بـ vLLM على خادم به كرت NVIDIA ويعرض واجهة متوافقة مع OpenAI. أدخل رابطه في إعدادات الاستوديو؛ بدونه يبقى زر التحويل معطّلاً ولا يتم تحويل أي شيء.</p>
          </div>
          <div>
            <p className="font-semibold text-white mb-1">متغيرات البيئة</p>
            <div className="bg-black/30 rounded-lg p-3 font-mono text-xs space-y-1">
              <p><span className="text-emerald-400">NEXT_PUBLIC_WORDPRESS_URL</span>=https://your-wordpress-site.com</p>
              <p><span className="text-emerald-400">WP_APP_PASSWORD_B64</span>=base64(user:app-password)</p>
            </div>
          </div>
          <a
            href={`${process.env.NEXT_PUBLIC_WORDPRESS_URL}/wp-admin/edit.php?post_type=aks_episode&page=aks-core-settings`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-violet-400 hover:text-violet-300 font-medium"
          >
            فتح إعدادات WordPress <ExternalLink className="w-4 h-4" />
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
