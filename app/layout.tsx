import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: "沙兄的AI资讯站",
    template: "%s"
  },
  description: "面向中文读者的 AI 商业化、AI 带货、电商与平台规则资讯站。",
  openGraph: {
    title: "沙兄的AI资讯站",
    description: "面向中文读者的 AI 商业化、AI 带货、电商与平台规则资讯站。",
    locale: "zh_CN",
    siteName: "沙兄的AI资讯站",
    type: "website"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
