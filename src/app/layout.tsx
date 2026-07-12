import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { RootProvider } from "fumadocs-ui/provider/next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, absoluteUrl } from "@/lib/site";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
});

// Trialing Commit Mono (commitmono.com, MIT) as the mono face. It claims the
// --font-jb-mono variable so every existing mono usage switches with it.
// To revert: restore the JetBrains_Mono block below and delete the localFont.
// import { JetBrains_Mono } from "next/font/google";
// const jetbrainsMono = JetBrains_Mono({
//   variable: "--font-jb-mono",
//   subsets: ["latin"],
// });
const commitMono = localFont({
  src: "../fonts/CommitMonoV143-VF.woff2",
  variable: "--font-jb-mono",
  weight: "200 700",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s | txtfx",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  creator: "txtfx",
  keywords: [
    "ASCII art",
    "animated ASCII",
    "image effects",
    "text art",
    "WebGL editor",
    "GIF export",
    "video export",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/txtfx-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/txtfx-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
    ],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    url: "/",
    locale: "en_US",
    images: [
      {
        url: absoluteUrl("/opengraph-image"),
        width: 1200,
        height: 630,
        alt: "txtfx animated ASCII art editor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@txtfx",
    creator: "@txtfx",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [absoluteUrl("/opengraph-image")],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakartaSans.variable} ${commitMono.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {process.env.NEXT_PUBLIC_R2_PUBLIC_URL && (
          <link rel="preconnect" href={process.env.NEXT_PUBLIC_R2_PUBLIC_URL} />
        )}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('txtfx-theme');if(t==='light'||(!t&&window.matchMedia('(prefers-color-scheme: light)').matches)){document.documentElement.classList.add('light-mode')}}}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        <RootProvider
          theme={{ defaultTheme: "dark" }}
        >
          {children}
        </RootProvider>
        <Analytics />
      </body>
    </html>
  );
}
