/**
 * Envío de plantillas WhatsApp (fuera de la ventana de servicio de 24 h).
 *
 * Meta sólo permite mensajes libres dentro de las 24 h posteriores al último
 * mensaje del usuario. Para recordatorios proactivos (agenda, registro
 * personal) hace falta una plantilla aprobada. El nombre y el idioma se
 * configuran por entorno; si no están configurados se devuelve un error
 * explícito y no se inventa una plantilla.
 *
 * Contrato esperado de la plantilla (3 variables de cuerpo):
 *   {{1}} título del recordatorio
 *   {{2}} notas (o "—")
 *   {{3}} fecha y hora en CDMX
 */
import { resolveMasterPhoneNumberId } from '@saasfly/shared';

export interface WhatsAppTemplateResult {
  success: boolean;
  messageId?: string;
  error?: string;
  skipped?: boolean;
}

export function reminderTemplateConfig(): {
  name: string;
  language: string;
  configured: boolean;
} {
  const name = String(process.env.WHATSAPP_REMINDER_TEMPLATE_NAME || '').trim();
  const language = String(process.env.WHATSAPP_REMINDER_TEMPLATE_LANG || 'es_MX').trim() || 'es_MX';
  return { name, language, configured: Boolean(name) };
}

export async function sendWhatsAppTemplate(input: {
  to: string;
  templateName: string;
  language?: string;
  bodyParams: string[];
}): Promise<WhatsAppTemplateResult> {
  const token = String(
    process.env.WHATSAPP_ACCESS_TOKEN ||
      process.env.HERMES_WHATSAPP_ACCESS_TOKEN ||
      process.env.META_WHATSAPP_ACCESS_TOKEN ||
      '',
  ).trim();
  const phoneNumberId = resolveMasterPhoneNumberId();
  if (!token || !phoneNumberId) {
    return { success: false, skipped: true, error: 'WHATSAPP_TEMPLATE_NOT_CONFIGURED' };
  }
  const name = String(input.templateName || '').trim();
  if (!name) return { success: false, skipped: true, error: 'WHATSAPP_TEMPLATE_NAME_REQUIRED' };

  const body = {
    messaging_product: 'whatsapp',
    to: input.to,
    type: 'template',
    template: {
      name,
      language: { code: input.language || 'es_MX' },
      components: [
        {
          type: 'body',
          parameters: input.bodyParams.map((text) => ({
            type: 'text',
            text: String(text || '—').slice(0, 1024),
          })),
        },
      ],
    },
  };

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number; error_subcode?: number };
    };
    if (!response.ok) {
      return {
        success: false,
        error:
          result?.error?.message ||
          `WHATSAPP_TEMPLATE_HTTP_${response.status}`,
      };
    }
    return { success: true, messageId: result?.messages?.[0]?.id };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message.slice(0, 160) : 'WHATSAPP_TEMPLATE_NETWORK_ERROR',
    };
  }
}
