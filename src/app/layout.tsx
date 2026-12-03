import type { Metadata } from "next";
import { fontVariables } from "@/core/site/fonts";
import "./globals.css";
import { THEME_SCRIPT } from "@/core/theme-mode";
import { InlineScript } from "@/components/inline-script";
import { ThemeSync } from "@/components/theme-sync";
import { NavTracker } from "@/components/nav-tracker";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "แพลตฟอร์มเว็บไซต์โรงเรียน",
  description: "ระบบเว็บไซต์และบริหารโรงเรียนสำหรับหลายโรงเรียน",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set by THEME_SCRIPT before the first paint (docs: preventing-flash-before-hydration)
    <html lang="th" data-theme="light" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        {children}
        <Suspense>
          <NavTracker />
        </Suspense>
      </body>
    </html>
  );
}
