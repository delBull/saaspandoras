'use server';

import { revalidatePath } from 'next/cache';
import { DashApi } from '@/lib/dash-api';
import type { MaskedChannelsConfigDTO } from '@saasfly/shared';
import { isValidDiscordWebhookUrl } from '@saasfly/hermes-core';
import { resolvePortalContext } from '@/lib/portal/resolve-portal-context';

async function requireChannelActor(organizationSlug: string) {
  const ctx = await resolvePortalContext(organizationSlug);
  if (!ctx.tenant.permissions.includes('channels.write') && !ctx.tenant.permissions.includes('channels.connect')) {
    throw new Error('PERMISSION_DENIED: Tu rol no permite configurar canales.');
  }
  return ctx;
}

export type MaskedChannelsConfig = MaskedChannelsConfigDTO;

export interface HandoffAlertConfig {
  preferredChannel: 'email' | 'telegram' | 'whatsapp' | 'discord';
  email?: string;
  telegramChatId?: string;
  whatsappPhone?: string;
  discordWebhookUrl?: string;
}

export async function getChannelsConfig(organizationSlug: string): Promise<MaskedChannelsConfig> {
  return await DashApi.channels.getConfig(organizationSlug);
}

export async function saveTelegramConfig(organizationSlug: string, botToken: string) {
  await requireChannelActor(organizationSlug);
  await DashApi.channels.saveConfig({ channel: 'telegram', config: { botToken } });
  revalidatePath(`/portal/${organizationSlug}/channels`);
  return { success: true };
}

export async function saveWhatsAppConfig(organizationSlug: string, token: string, phoneNumberId: string) {
  await requireChannelActor(organizationSlug);
  await DashApi.channels.saveConfig({ channel: 'whatsapp', config: { token, phoneNumberId } });
  revalidatePath(`/portal/${organizationSlug}/channels`);
  return { success: true };
}

export const saveWhatsappConfig = saveWhatsAppConfig;

export async function getHandoffAlertConfig(organizationSlug: string): Promise<HandoffAlertConfig> {
  const config = await DashApi.channels.getConfig(organizationSlug);
  return {
    preferredChannel: config.discordConfigured ? 'discord' : config.telegramConfigured ? 'telegram' : 'email',
    discordWebhookUrl: config.discordWebhookUrlMasked || '',
  };
}

export async function saveHandoffAlertConfig(organizationSlug: string, alertConfig: HandoffAlertConfig) {
  await requireChannelActor(organizationSlug);
  if (alertConfig.preferredChannel === 'discord' && alertConfig.discordWebhookUrl) {
    await DashApi.channels.saveConfig({ channel: 'discord', config: { webhookUrl: alertConfig.discordWebhookUrl } });
  }
  revalidatePath(`/portal/${organizationSlug}/channels`);
  return { success: true };
}

export async function testTelegramConfig(
  organizationSlug: string, 
  customToken?: string, 
  targetChatId?: string
) {
  await requireChannelActor(organizationSlug);
  const startTime = Date.now();
  const token = customToken?.trim();
  if (!token || token.includes('••••')) {
    throw new Error('TOKEN_REQUIRED: Ingresa el token del bot para verificarlo contra Telegram.');
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
    signal: AbortSignal.timeout(6000),
  });
  const latency = Date.now() - startTime;
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok || !data?.result) {
    throw new Error(data?.description || 'Token de Telegram inválido o revocado');
  }

  let messageSent = false;
  let messageError: string | undefined;
  if (targetChatId) {
    try {
      const msgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: targetChatId, text: 'Prueba de conexión de Hermes' }),
        signal: AbortSignal.timeout(6000),
      });
      const msgData = await msgRes.json().catch(() => null);
      messageSent = Boolean(msgRes.ok && msgData?.ok);
      if (!messageSent) messageError = msgData?.description || `Telegram HTTP ${msgRes.status}`;
    } catch (err: any) {
      messageError = err?.message || 'Error enviando mensaje de prueba';
    }
  }

  return {
    success: true,
    latency,
    bot: {
      id: data.result.id,
      firstName: data.result.first_name,
      username: data.result.username,
      canJoinGroups: data.result.can_join_groups,
    },
    messageSent,
    messageError,
  };
}

export async function testWhatsAppConfig(
  organizationSlug: string, 
  customToken?: string, 
  customPhoneId?: string,
  targetPhone?: string
) {
  await requireChannelActor(organizationSlug);
  const token = customToken?.trim();
  const phoneId = customPhoneId?.trim();
  if (!token || !phoneId || token.includes('••••')) {
    throw new Error('CONFIG_REQUIRED: Ingresa token y phone ID para verificar contra Meta.');
  }
  const startTime = Date.now();
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}?fields=verified_name,display_phone_number,quality_rating,status`,
    { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.message || `Meta HTTP ${res.status}`);
  }
  const latency = Date.now() - startTime;

  let messageSent = false;
  let messageError: string | undefined;
  if (targetPhone) {
    try {
      const msgRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: targetPhone.replace(/\D/g, ''),
          type: 'text',
          text: { body: 'Prueba de conexión de Hermes' },
        }),
        signal: AbortSignal.timeout(8000),
      });
      const msgData = await msgRes.json().catch(() => null);
      messageSent = Boolean(msgRes.ok && msgData?.messages?.[0]?.id);
      if (!messageSent) messageError = msgData?.error?.message || `Meta HTTP ${msgRes.status}`;
    } catch (err: any) {
      messageError = err?.message || 'Error enviando mensaje de prueba';
    }
  }

  return {
    success: true,
    latency,
    waba: {
      phoneId: String(data.id),
      verifiedName: data.verified_name || null,
      displayPhoneNumber: data.display_phone_number || null,
      qualityRating: data.quality_rating || 'UNKNOWN',
      status: data.status || 'UNKNOWN',
    },
    messageSent,
    messageError,
  };
}

export async function testHandoffAlert(organizationSlug: string, alertConfig: HandoffAlertConfig) {
  await requireChannelActor(organizationSlug);
  const channel = alertConfig.preferredChannel || 'discord';
  if (channel !== 'discord' || !alertConfig.discordWebhookUrl) {
    throw new Error('NOT_CONFIGURED: El envío de prueba solo está disponible para Discord con webhook configurado.');
  }
  if (!isValidDiscordWebhookUrl(alertConfig.discordWebhookUrl)) {
    throw new Error('Debes ingresar una URL de webhook de Discord válida');
  }
  const res = await fetch(alertConfig.discordWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: 'Prueba de alerta de handoff de Hermes' }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Discord rechazó la alerta de prueba (HTTP ${res.status})`);
  }
  return { success: true, message: 'Alerta de prueba enviada a Discord' };
}
