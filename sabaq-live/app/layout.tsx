import {LanguageProvider} from "../components/ui-language";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import {InstallProvider} from "../components/install-app";

export const metadata: Metadata = {
  title: "SABAQ — Live сабақ",
  description: "Сабақты бірге өткізейік.",
  applicationName: "SABAQ Live",
  manifest: "/manifest.webmanifest",
  appleWebApp: {capable:true,title:"SABAQ Live",statusBarStyle:"default"},
  icons: {
    icon: [{url:"/brand/favicon-32.png",sizes:"32x32",type:"image/png"},{url:"/brand/icon-192.png",sizes:"192x192",type:"image/png"}],
    shortcut: "/brand/favicon-32.png",
    apple: [{url:"/brand/apple-touch-icon.png",sizes:"180x180",type:"image/png"}],
  },
};

export const viewport: Viewport = {themeColor:"#101c46",width:"device-width",initialScale:1};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="kk">
      <head><meta name="yandex-verification" content="a9c6ba4b4f8f966b" /></head>
      <body className="antialiased"><LanguageProvider><InstallProvider>{children}</InstallProvider></LanguageProvider></body>
    </html>
  );
}
