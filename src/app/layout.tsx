import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "JobPilot AI",
  description:
    "Manage your Master Career Profile, generate tailored Professional Profiles and CVs, and run AI-assisted, explainable job matching.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} h-full antialiased`}
    >
      <head>
        {/* Material Symbols Outlined — the icon vocabulary used throughout
            the Stitch screens (DESIGN_NORMALIZATION_PLAN.md §2 icon column).
            Not manageable via next/font (icon font, not a text typeface). */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App
            Router root layout is the correct place for a global icon font
            link; this rule targets the legacy Pages Router's _document.js. */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&display=optional"
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-on-surface">
        {children}
      </body>
    </html>
  );
}
