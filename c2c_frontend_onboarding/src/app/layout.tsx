import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import type { Metadata } from 'next';
import { Cormorant_SC, Prompt } from 'next/font/google';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';

const prompt = Prompt({ subsets: ['thai', 'latin'], weight: ['300', '400', '500', '600'], variable: '--font-prompt' });
const wordmark = Cormorant_SC({ subsets: ['latin'], weight: '700', variable: '--font-wordmark' });

export const metadata: Metadata = { title: 'SUPALAI Onboarding', description: 'ดูแลพนักงานใหม่ตั้งแต่ก่อนเริ่มงานจนผ่านทดลองงาน' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={`${prompt.variable} ${wordmark.variable}`}>
      <body>
        <AppRouterCacheProvider><AppShell>{children}</AppShell></AppRouterCacheProvider>
      </body>
    </html>
  );
}
