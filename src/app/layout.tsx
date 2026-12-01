import type { Metadata } from "next";
import { fontVariables } from "@/core/site/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "แพลตฟอร์มเว็บไซต์โรงเรียน",
  description: "ระบบเว็บไซต์และบริหารโรงเรียนสำหรับหลายโรงเรียน",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
