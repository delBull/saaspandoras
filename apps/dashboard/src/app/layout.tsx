import "./globals.css"; // Webpack cache buster
import { inter } from "@/lib/fonts";
import { Providers } from "./providers";
import type { Metadata, Viewport } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SOCIAL_IMAGE,
  SITE_URL,
  absoluteUrl,
} from "@/lib/seo/site";
import { organizationSchema, websiteSchema } from "@/lib/seo/structured-data";


export const viewport: Viewport = {
  themeColor: "#05070A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

const DEFAULT_TITLE = "Pandora's — Infraestructura para protocolos tokenizados";

export const metadata: Metadata = {
  // El dominio canónico sale del entorno: antes estaba fijo en
  // `pandoras.finance`, así que cada canonical y cada `og:url` de este
  // despliegue apuntaba a otro sitio.
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Pandora's",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "tokenización",
    "protocolos",
    "gobernanza",
    "agentes de IA",
    "activos del mundo real",
    "México",
  ],
  authors: [{ name: "Pandoras Team" }],
  creator: "Pandora's Labs",
  publisher: "Pandora's Labs",
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "es_MX",
    url: SITE_URL,
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    images: [
      {
        url: absoluteUrl(SITE_SOCIAL_IMAGE.path),
        width: SITE_SOCIAL_IMAGE.width,
        height: SITE_SOCIAL_IMAGE.height,
        alt: SITE_SOCIAL_IMAGE.alt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
    creator: "@pandoras_w2e",
    images: [absoluteUrl(SITE_SOCIAL_IMAGE.path)],
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/brands/agora/app-icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/brands/agora/app-icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon-16x16.png",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX" suppressHydrationWarning>
      <body className={`${inter.className} bg-gradient-to-b from-zinc-950 to-black text-white antialiased`}>
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
