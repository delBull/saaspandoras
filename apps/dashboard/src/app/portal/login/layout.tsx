import React from 'react';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { PortalI18nProvider } from '@/components/i18n/PortalI18nProvider';

export default async function PortalLoginLayout({ children }: { children: React.ReactNode }) {
  const locale = await resolvePortalLocale();
  return <PortalI18nProvider locale={locale}>{children}</PortalI18nProvider>;
}
