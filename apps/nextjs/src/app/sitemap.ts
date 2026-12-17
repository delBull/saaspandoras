import type { MetadataRoute } from "next";

import { siteConfig } from "~/config/site";
import { i18n } from "~/config/i18n-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const { locales } = i18n;
  const lastModified = new Date().toISOString();

  const baseRoutes = ["", "/invest"];
  const verticalRoutes = ["/hermes", "/growth", "/rwa"];
  const localizedContentRoutes = ["/blog", "/terms"];

  const entries: MetadataRoute.Sitemap = [];

  for (const route of baseRoutes) {
    entries.push({ url: `${siteConfig.url}${route}`, lastModified });
    for (const locale of locales) {
      entries.push({ url: `${siteConfig.url}/${locale}${route}`, lastModified });
    }
  }

  // Landing principal v3 (pública, sin variantes por locale).
  entries.push({
    url: `${siteConfig.url}/v3`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  });

  // Las tres verticales de Pandora's: el contenido está en español e inglés,
  // así que sólo se anuncian esas dos versiones (las demás locales canonicalizan a /es).
  for (const route of verticalRoutes) {
    for (const locale of ["es", "en"]) {
      entries.push({
        url: `${siteConfig.url}/${locale}${route}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.9,
      });
    }
  }

  // Blog y legales: sólo es/en son versiones canónicas con contenido propio.
  for (const route of localizedContentRoutes) {
    for (const locale of ["es", "en"]) {
      entries.push({
        url: `${siteConfig.url}/${locale}${route}`,
        lastModified,
        changeFrequency: route === "/blog" ? "weekly" : "yearly",
        priority: route === "/blog" ? 0.7 : 0.3,
      });
    }
  }

  return entries;
}
