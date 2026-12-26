import React from 'react';
import { notFound } from 'next/navigation';
import { tryResolvePortalContext } from '@/lib/portal/resolve-portal-context';
import { suggestMessages, type MessageField } from '@/lib/growth/messages';
import { getMessagesForPortal } from './actions';
import MessagesClient from './MessagesClient';
import { resolvePortalLocale } from '@/lib/i18n/portal-locale.server';
import { pickPortalCopy } from '@/lib/i18n/portal';

export const dynamic = 'force-dynamic';

/**
 * Mensajes del tenant.
 *
 * El tenant define cómo habla su Hermes. Hermes propone variantes; ninguna se
 * envía sin que el tenant la guarde.
 */
export default async function MessagesPage({
  params,
}: {
  params: Promise<{ organizationSlug: string }>;
}) {
  const { organizationSlug } = await params;
  const portalCtx = await tryResolvePortalContext(organizationSlug);
  if (!portalCtx) notFound();

  const locale = await resolvePortalLocale(organizationSlug);
  const copy = (es: string, en: string) => pickPortalCopy(locale, es, en);
  const { current } = await getMessagesForPortal(organizationSlug);
  const suggestions = suggestMessages(organizationSlug);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">
          {copy('Mensajes de Hermes', 'Hermes Messages')}
        </h1>
        <p className="text-sm text-zinc-400 mt-2 max-w-2xl leading-relaxed">
          {copy(
            `Cómo habla tu agente en ${portalCtx.organization.name}. Hermes propone; tú eliges y guardas. Lo que no guardes no se usa.`,
            `How your agent speaks in ${portalCtx.organization.name}. Hermes proposes; you choose and save. What you do not save is not used.`,
          )}
        </p>
      </div>

      <MessagesClient
        organizationSlug={organizationSlug}
        current={current as unknown as Record<MessageField, string>}
        suggestions={suggestions as unknown as Record<MessageField, Array<{ label: string; value: string }>>}
      />
    </div>
  );
}
