import { sql } from '@/lib/marketing/launches';

export interface LeadTimelineEntry {
  at: string;
  kind: 'lead' | 'event' | 'qualification' | 'whatsapp' | 'crm';
  channel: 'system' | 'whatsapp' | 'email' | 'web';
  title: string;
  detail?: string | null;
  direction?: 'incoming' | 'outgoing' | null;
}

export interface LeadTimeline {
  lead: {
    id: string;
    org: string | null;
    name: string | null;
    email: string | null;
    phone: string | null;
    source: string | null;
    stage: string;
    consent: boolean;
    nextStep: string | null;
    nextStepDueAt: string | null;
    createdAt: string;
  };
  timeline: LeadTimelineEntry[];
}

type AnyRow = Record<string, any>;

function iso(value: unknown): string {
  if (!value) return new Date(0).toISOString();
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

/**
 * Historial unificado por lead: eventos de CRM, calificación (WhatsApp/Hermes),
 * mensajes de WhatsApp y próximos pasos. Es la fuente para responder "¿qué
 * pasó con esta persona y por qué canal?" sin abrir cuatro tablas.
 */
export async function getLeadTimeline(leadId: string): Promise<LeadTimeline | null> {
  const db = sql();
  const leads = await db<AnyRow[]>`
    select m.id, m.name, m.email, m.phone_number, m.source, m.crm_stage, m.consent,
           m.next_step, m.next_step_due_at, m.created_at, m.last_action, p.slug as org
      from marketing_leads m
      left join projects p on p.id = m.project_id
     where m.id = ${leadId}::uuid
       and m.is_deleted = false
     limit 1
  `;
  const lead = leads[0];
  if (!lead) return null;

  const phone = String(lead.phone_number ?? '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  const [events, quals, waMessages] = await Promise.all([
    db<AnyRow[]>`
      select type, payload, created_at
        from marketing_lead_events
       where lead_id = ${leadId}::uuid
       order by created_at asc
       limit 300
    `.catch(() => []),
    db<AnyRow[]>`
      select phone, step, status, topic, role, need, consent_email, source, created_at, updated_at
        from hermes_lead_qualifications
       where crm_lead_id = ${leadId}
          or (${phone} <> '' and phone = ${phone})
       order by created_at asc
       limit 50
    `.catch(() => []),
    phoneDigits.length >= 10
      ? db<AnyRow[]>`
          select wm.direction, wm.body, wm.message_type, wm.timestamp
            from whatsapp_messages wm
            join whatsapp_sessions ws on ws.id = wm.session_id
            join whatsapp_users wu on wu.id = ws.user_id
           where right(regexp_replace(wu.phone, '\\D', '', 'g'), 10) = right(${phoneDigits}, 10)
           order by wm.timestamp asc
           limit 300
        `.catch(() => [])
      : Promise.resolve([] as AnyRow[]),
  ]);

  const timeline: LeadTimelineEntry[] = [];
  timeline.push({
    at: iso(lead.created_at),
    kind: 'lead',
    channel: 'system',
    title: `Lead creado · origen ${lead.source ?? 'desconocido'}`,
    detail: [lead.name, lead.email, phone].filter(Boolean).join(' · ') || null,
  });

  for (const ev of events) {
    const type = String(ev.type ?? 'EVENT');
    const payload = ev.payload && typeof ev.payload === 'object' ? (ev.payload as Record<string, unknown>) : null;
    const detail = payload
      ? Object.entries(payload)
          .slice(0, 4)
          .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
          .join(' · ')
      : null;
    timeline.push({
      at: iso(ev.created_at),
      kind: 'event',
      channel: 'system',
      title: type,
      detail: detail || null,
    });
  }

  for (const q of quals) {
    const parts = [
      q.topic ? `tema: ${q.topic}` : null,
      q.role ? `rol: ${q.role}` : null,
      q.need ? `necesidad: ${q.need}` : null,
      q.consent_email ? `consentimiento email: ${q.consent_email}` : null,
    ].filter(Boolean);
    timeline.push({
      at: iso(q.updated_at ?? q.created_at),
      kind: 'qualification',
      channel: 'whatsapp',
      title: `Calificación ${q.status ?? 'in_progress'} · paso ${q.step ?? '—'}`,
      detail: parts.join(' · ') || null,
    });
  }

  for (const m of waMessages) {
    timeline.push({
      at: iso(m.timestamp),
      kind: 'whatsapp',
      channel: 'whatsapp',
      title: m.direction === 'incoming' ? 'Mensaje recibido' : 'Mensaje enviado',
      detail: String(m.body ?? '').slice(0, 1000) || null,
      direction: m.direction === 'incoming' ? 'incoming' : 'outgoing',
    });
  }

  if (lead.next_step || lead.last_action) {
    timeline.push({
      at: iso(lead.next_step_due_at ?? lead.created_at),
      kind: 'crm',
      channel: 'system',
      title: 'Próximo paso',
      detail: [lead.next_step, lead.next_step_due_at ? `vence ${iso(lead.next_step_due_at)}` : null, lead.last_action]
        .filter(Boolean)
        .join(' · ') || null,
    });
  }

  timeline.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return {
    lead: {
      id: String(lead.id),
      org: lead.org ?? null,
      name: lead.name ?? null,
      email: lead.email ?? null,
      phone: phone || null,
      source: lead.source ?? null,
      stage: String(lead.crm_stage ?? 'LEAD'),
      consent: Boolean(lead.consent),
      nextStep: lead.next_step ?? null,
      nextStepDueAt: lead.next_step_due_at ? iso(lead.next_step_due_at) : null,
      createdAt: iso(lead.created_at),
    },
    timeline,
  };
}
