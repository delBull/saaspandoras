/**
 * 🧪 Dossier del colaborador
 *
 * Lo que se fija: sin identidad no hay dossier (fail-closed), el bloque va
 * acotado, y el mensaje del usuario **nunca** pierde su contenido ni se mezcla con
 * el contexto (para que el modelo no confunda una instrucción con un dato).
 */
import { describe, it, expect } from 'vitest';
import { buildCollaboratorDossier, withDossier } from '../collaborator-dossier';

describe('buildCollaboratorDossier', () => {
  it('sin colaborador u organización devuelve vacío (no inventa contexto)', async () => {
    const sinColab = await buildCollaboratorDossier({ collaboratorId: null, email: 'x@y.com', canonicalOrgId: 'pandoras' });
    expect(sinColab.text).toBe('');
    expect(sinColab.counts.approvals).toBe(0);

    const sinOrg = await buildCollaboratorDossier({ collaboratorId: 110, email: 'x@y.com', canonicalOrgId: null });
    expect(sinOrg.text).toBe('');
  });
});

describe('withDossier', () => {
  it('sin dossier devuelve el mensaje intacto', () => {
    expect(withDossier('hola', { text: '', counts: { approvals: 0, agents: 0, meetings: 0, accessRequests: 0, projects: 0, shares: 0 } })).toBe('hola');
  });

  it('con dossier envuelve el mensaje y lo marca como contexto de sistema', () => {
    const out = withDossier('¿qué tengo pendiente?', {
      text: 'Aprobaciones pendientes: 2',
      counts: { approvals: 2, agents: 0, meetings: 0, accessRequests: 0, projects: 0, shares: 0 },
    });
    expect(out).toContain('[CONTEXTO DEL OPERADOR');
    expect(out).toContain('Aprobaciones pendientes: 2');
    expect(out).toContain('[FIN DEL CONTEXTO]');
    // El mensaje original sigue íntegro y va separado del contexto.
    expect(out.endsWith('[Mensaje del usuario]: ¿qué tengo pendiente?')).toBe(true);
  });
});
