import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { siteConfig } from "~/config/site";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const revalidate = 86400; // Cache 24 hours at edge CDN — 0 CPU invocations on repeat visits

export const metadata: Metadata = {
  title: "Pandoras Finance — Investment Access Platform",
  description:
    "La plataforma donde los mejores proyectos de inversión abren acceso a sus primeros inversores — antes de llegar al mercado público.",
  keywords: ["inversión", "acceso temprano", "activos reales", "pandoras finance", "protocolos de inversión"],
  alternates: {
    canonical: `${siteConfig.url}/v3`,
  },
  openGraph: {
    title: "Pandoras Finance — Investment Access Platform",
    description: "Accede antes. Invierte en lo real. Gana con el tiempo.",
    siteName: "Pandoras Finance",
    type: "website",
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Pandora's" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pandoras Finance — Investment Access Platform",
    description: "Accede antes. Invierte en lo real. Gana con el tiempo.",
    images: [siteConfig.ogImage],
  },
  robots: "index, follow",
};

export default function V3Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${inter.variable} font-[family-name:var(--font-inter)] bg-[#080808] text-white antialiased`}>
      {children}
    </div>
  );
}
