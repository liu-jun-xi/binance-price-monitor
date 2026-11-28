import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "币安价格监控",
  description: "币安现货 / 永续合约价格与插针监控，推送企业微信与飞书",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
