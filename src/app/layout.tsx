import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Inter } from "next/font/google";
import "./globals.css";
import { getLocale } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/provider";
import { CreatorWelcome } from "@/components/features/welcome/creator-welcome";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

/** Icons actually used (components/ui/icon.tsx); the font is subset to these glyphs only. */
const ICON_NAMES = "add,arrow_forward,assignment,auto_awesome,badge,check,chevron_right,close,dashboard,delete,description,edit,equalizer,error,expand_more,forum,group,help,inbox,logout,menu,more_horiz,notifications,person,psychology,school,search,settings,smart_toy,source,sync,translate,verified,work";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

/** iPhone/iPad launch screens (portrait): [pixel width, pixel height, CSS width, CSS height, pixel ratio]. */
const SPLASH = ([[1320, 2868, 440, 956, 3], [1290, 2796, 430, 932, 3], [1206, 2622, 402, 874, 3], [1179, 2556, 393, 852, 3], [1170, 2532, 390, 844, 3], [1284, 2778, 428, 926, 3], [1125, 2436, 375, 812, 3], [828, 1792, 414, 896, 2], [750, 1334, 375, 667, 2], [1640, 2360, 820, 1180, 2], [1668, 2388, 834, 1194, 2], [2048, 2732, 1024, 1366, 2]] as const).map(([w, h, cw, ch, dpr]) => ({
  url: `/icons/splash/${w}x${h}.png`,
  media: `(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
}));

export const viewport: Viewport = {
  themeColor: "#0058be",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "JobPilot AI",
  applicationName: "JobPilot AI",
  appleWebApp: { capable: true, title: "JobPilot", statusBarStyle: "default", startupImage: SPLASH },
  // iOS before 16.4 only reads the Apple-prefixed flag.
  other: { "apple-mobile-web-app-capable": "yes" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  description:
    "Manage your Master Career Profile, generate tailored Professional Profiles and CVs, and run AI-assisted, explainable job matching.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        {/* Material Symbols Outlined — the icon vocabulary used throughout
            the Stitch screens (DESIGN_NORMALIZATION_PLAN.md §2 icon column).
            Not manageable via next/font (icon font, not a text typeface). */}
        {/* Keep Chrome's install event even if it fires before React hydrates (components/pwa/install-app.tsx). */}
        <script dangerouslySetInnerHTML={{ __html: "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__jobpilotInstallPrompt=e;});" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href={`https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&icon_names=${ICON_NAMES}&display=block`}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-on-surface">
        <I18nProvider locale={locale}>{children}<CreatorWelcome /></I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
