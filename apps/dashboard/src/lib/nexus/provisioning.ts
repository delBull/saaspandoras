/**
 * 🤝 Nexus Collaborator Provisioning — Approval Workflow Notifications
 * src/lib/nexus/provisioning.ts
 *
 * Fire-and-forget Discord notification to `#pandoras-alerts` (DISCORD_WEBHOOK_PANDORAS_ALERTS)
 * when a collaborator self-registration completes and requires admin approval.
 * The embed carries a deep link to the admin provisioning queue:
 *   {base}/admin/collaborators
 */

const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_PANDORAS_ALERTS;

/**
 * Resolve the base URL for admin deep links.
 * Prefers the hosting env; falls back to the canonical admin subdomain.
 */
export function adminBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ADMIN_URL ||
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ||
    'https://admin.pandoras.finance'
  );
}

export interface ProvisioningRequestInfo {
  name: string;
  email: string;
  whatsappPhone?: string | null;
  role?: string | null;
}

export async function notifyProvisioningRequest(info: ProvisioningRequestInfo): Promise<void> {
  if (!WEBHOOK_URL) {
    console.warn('[Provisioning] DISCORD_WEBHOOK_PANDORAS_ALERTS not set — skipping approval request notification');
    return;
  }

  const approvalUrl = `${adminBaseUrl()}/admin/collaborators`;

  const fields: { name: string; value: string; inline?: boolean }[] = [
    { name: '👤 Nombre', value: info.name || '—', inline: true },
    { name: '📧 Email', value: info.email || '—', inline: true },
    { name: '📱 WhatsApp', value: info.whatsappPhone || '—', inline: true },
    { name: '🛡️ Rol Solicitado', value: info.role || 'COLLABORATOR', inline: true },
  ];

  const payload = {
    username: 'Pandoras Alerts',
    avatar_url: 'https://pandoras.io/favicon.ico',
    embeds: [
      {
        title: '🧾 Solicitud de Aprovisionamiento — Nexus',
        description: `**${info.name || info.email}** completó su registro por magic link y espera aprobación de acceso al Nexus.`,
        color: 0xf59e0b,
        fields,
        footer: {
          text: 'Pandoras Nexus OS · Provisioning Workflow',
        },
        timestamp: new Date().toISOString(),
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: 'Revisar en Admin',
            url: approvalUrl,
          },
        ],
      },
    ],
  };

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`[Provisioning] Discord webhook failed: ${res.status} — ${body}`);
    } else {
      console.log(`[Provisioning] Approval request notified: ${info.email}`);
    }
  } catch (err) {
    console.error('[Provisioning] Failed to send approval request notification:', err);
  }
}

/**
 * Avisa al equipo (Discord) que alguien pidió conectar un agente A2A.
 *
 * Fire-and-forget a propósito: una caída de Discord no puede impedir que la
 * solicitud quede registrada. El enlace lleva a la bandeja real de Nexus.
 */
export function nexusApprovalsUrl(): string {
  const base =
    process.env.NEXT_PUBLIC_NEXUS_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://nexus.pandoras.finance' : 'http://nexus.localhost:3000');
  return `${base.replace(/\/$/, '')}/nexus/ops?tab=approvals`;
}

export async function notifyA2AAgentRequest(info: {
  agentId: string;
  name: string;
  requestedBy: string;
  walletAddress: string;
  capabilities: string[];
}): Promise<void> {
  if (!WEBHOOK_URL) {
    console.warn('[Provisioning] DISCORD_WEBHOOK_PANDORAS_ALERTS not set — skipping A2A request notification');
    return;
  }

  const payload = {
    username: 'Pandoras Alerts',
    avatar_url: 'https://pandoras.io/favicon.ico',
    embeds: [
      {
        title: '🔌 Solicitud de agente A2A — Nexus',
        description: `**${info.name || info.agentId}** quiere conectar un agente externo por A2A. Requiere aprobación.`,
        url: nexusApprovalsUrl(),
        color: 0x0ea5e9,
        fields: [
          { name: '🤖 agentId', value: `\`${info.agentId}\``, inline: true },
          { name: '👤 Solicitado por', value: info.requestedBy || '—', inline: true },
          { name: '👛 Wallet', value: `\`${info.walletAddress}\``, inline: false },
          { name: '🔐 Capacidades', value: info.capabilities.join(' · ') || '—', inline: false },
        ],
        footer: { text: 'Pandoras Nexus OS · A2A Provisioning' },
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.error('[Provisioning] Discord (A2A) falló:', error);
  }
}
