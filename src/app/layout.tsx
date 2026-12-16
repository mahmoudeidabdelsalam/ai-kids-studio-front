import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';

const cairo = Cairo({
  variable: '--font-cairo',
  subsets: ['arabic', 'latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'استوديو القصص الذكي',
  description: 'استوديو تحريك الأطفال بالذكاء الاصطناعي',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} h-full`}>
      <body className="min-h-full bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 text-slate-100 antialiased font-cairo">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
