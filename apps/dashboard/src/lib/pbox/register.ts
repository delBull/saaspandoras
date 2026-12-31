import { registry } from '@/lib/outbox/registry';
import { executePboxMint } from './mint';

/**
 * Handler del outbox para `pbox_claim::pbox.mint`.
 * Importar este módulo (cron process-outbox) registra el handler; el mint corre
 * en background, fuera de la request del usuario.
 */
registry.register('pbox_claim', 'pbox.mint', async (event) => {
  const payload = (event.payload ?? {}) as Record<string, unknown>;
  const claimId = String(payload.claimId ?? event.aggregateId ?? '');
  await executePboxMint({ claimId });
});
