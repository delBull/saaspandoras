import type { MetadataRoute } from "next";

import { siteConfig } from "~/config/site";
import { i18n } from "~/config/i18n-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const { locales } = i18n;
  const lastModified = new Date().toISOString();

  const baseRoutes = ["", "/pricing", "/invest"];
  const verticalRoutes = ["/hermes", "/growth", "/rwa"];

  const entries: MetadataRoute.Sitemap = [];

  for (const route of baseRoutes) {
    entries.push({ url: `${siteConfig.url}${route}`, lastModified });
    for (const locale of locales) {
      entries.push({ url: `${siteConfig.url}/${locale}${route}`, lastModified });
    }
  }

  // Las tres verticales de Pandora's: prioridad alta dentro del sitio.
  for (const route of verticalRoutes) {
    for (const locale of locales) {
      entries.push({
        url: `${siteConfig.url}/${locale}${route}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.9,
      });
    }
  }

  return entries;
}
