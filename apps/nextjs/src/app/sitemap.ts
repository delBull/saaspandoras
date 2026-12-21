import type { MetadataRoute } from "next";

import { siteConfig } from "~/config/site";
import { i18n } from "~/config/i18n-config";
import { AEO_SLUGS } from "~/lib/content/aeo-articles";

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

  // Home principal actual (identidad enigmática): / redirige a /v3.
  entries.push({
    url: `${siteConfig.url}/v3`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.9,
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

  // Aplicación RWA por due diligence (rutas bajo el dominio principal).
  entries.push({
    url: `${siteConfig.url}/es/rwa/aplicar`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  });
  entries.push({
    url: `${siteConfig.url}/en/rwa/apply`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  });

  // Landings de captación para redes sociales (hub + dos motivos).
  for (const route of ["/redes", "/redes/proyectos", "/redes/invertir"]) {
    for (const locale of ["es", "en"]) {
      entries.push({
        url: `${siteConfig.url}/${locale}${route}`,
        lastModified,
        changeFrequency: "weekly",
        priority: route === "/redes" ? 0.7 : 0.8,
      });
    }
  }

  // Artículos AEO/GEO con contenido propio es/en.
  for (const slug of AEO_SLUGS) {
    for (const locale of ["es", "en"]) {
      entries.push({
        url: `${siteConfig.url}/${locale}/aprendizaje/${slug}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.7,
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
