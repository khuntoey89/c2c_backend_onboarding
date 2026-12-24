import type { Metadata, Viewport } from "next";
import { Cinzel, Prompt } from "next/font/google";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import Providers from "@/components/Providers";
import "./globals.css";

// Prompt for all Thai text (same family as the C2C reference screens) · Cinzel for the SUPALAI wordmark.
const sans = Prompt({ subsets: ["thai", "latin"], weight: ["300", "400", "500", "600"], variable: "--font-sans", display: "swap" });
const serif = Cinzel({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "SUPALAI Onboarding · ต้อนรับสู่ครอบครัวศุภาลัย",
  description: "ระบบเตรียมความพร้อมพนักงานใหม่ บริษัท ศุภาลัย จำกัด (มหาชน)",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#C3893F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <AppRouterCacheProvider options={{ key: "mui" }}>
          <Providers>{children}</Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
