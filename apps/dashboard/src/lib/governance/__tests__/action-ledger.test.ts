import { describe, expect, it } from 'vitest';
import { classifyAction, isSensitiveAction, MASS_SEND_THRESHOLD } from '../action-ledger';

describe('policy engine · clasificación de acciones gobernadas', () => {
  it('marca sensibles las acciones que promete el copy (pagos, contratos, envíos, publicación)', () => {
    for (const action of [
      'payment.execute',
      'contract.send',
      'messaging.mass_send',
      'messaging.newsletter.send',
      'content.publish.instagram',
      'content.publish.facebook',
      'content.publish.x',
      'content.publish.blog',
      'state.change',
      'approval.resolve',
    ]) {
      expect(isSensitiveAction(action)).toBe(true);
      expect(classifyAction(action).requiresApproval).toBe(true);
    }
  });

  it('un tipo desconocido es fail-closed (sensible y requiere aprobación)', () => {
    const policy = classifyAction('accion.inventada');
    expect(policy.sensitive).toBe(true);
    expect(policy.requiresApproval).toBe(true);
    expect(policy.capability).toBe('unknown');
  });

  it('define un umbral positivo de envío masivo', () => {
    expect(MASS_SEND_THRESHOLD).toBeGreaterThanOrEqual(1);
  });
});
