/**
 * Política proactiva de Hermes derivada del preset del tenant.
 *
 * El pipeline proactivo (detección → propuesta → gobernanza → ejecución) recibe
 * esta política en lugar del default global. Así el interruptor del portal manda
 * en el único punto donde Hermes podría actuar sin permiso.
 */
import {
  DEFAULT_PROACTIVE_POLICY,
  type ProactivePolicy,
} from '@saasfly/hermes-core/src/proactive/proactive-policy';
import { resolveAutonomy } from './autonomy';

export async function resolveProactivePolicy(
  orgId: string | null | undefined,
): Promise<ProactivePolicy> {
  const autonomy = await resolveAutonomy(orgId);
  return {
    ...DEFAULT_PROACTIVE_POLICY,
    requireApproval: autonomy.requireProactiveApproval,
  };
}
