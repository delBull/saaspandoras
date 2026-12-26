import 'server-only';

import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq, or } from '@saasfly/db-core';
import { PORTAL_LOCALE_COOKIE, normalizePortalLocale, type PortalLocale } from './portal';

/**
 * Portal locale resolution (server-side):
 *   1. Explicit user preference cookie `portal_locale`
 *   2. Tenant default from `projects.tenant_runtime_config.language`
 *   3. Accept-Language header
 *   4. Spanish fallback
 */
export const resolvePortalLocale = cache(async (organizationSlug?: string): Promise<PortalLocale> => {
  try {
    const cookieStore = await cookies();
    const cookieLocale = cookieStore.get(PORTAL_LOCALE_COOKIE)?.value;
    if (cookieLocale) return normalizePortalLocale(cookieLocale);
  } catch {
    // cookies unavailable (e.g. static render); fall through
  }

  if (organizationSlug) {
    try {
      const clean = String(organizationSlug).replace(/^org_/, '').trim();
      if (clean) {
        const [project] = await db
          .select({ runtimeConfig: projects.tenantRuntimeConfig })
          .from(projects)
          .where(or(eq(projects.slug, clean), eq(projects.slug, String(organizationSlug))))
          .limit(1);
        const language = (project?.runtimeConfig as Record<string, unknown> | null)?.language;
        if (language) return normalizePortalLocale(language);
      }
    } catch {
      // DB unavailable: fall back to headers/default
    }
  }

  try {
    const requestHeaders = await headers();
    const acceptLanguage = requestHeaders.get('accept-language') || '';
    if (/^\s*en\b/i.test(acceptLanguage)) return 'en';
  } catch {
    // ignore
  }

  return 'es';
});
