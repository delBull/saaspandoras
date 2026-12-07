import { Client, GatewayIntentBits, Message, Partials } from 'discord.js';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message]
});

const HERMES_API_URL = process.env.HERMES_API_URL || 'http://localhost:3000/api/v1/internal/discord/chat';
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'dev_secret_key';

/** Usos de cada invitación, para atribuir el origen al entrar. */
const inviteUses = new Map<string, number>();

async function cacheInvites() {
  try {
    const guild = client.guilds.cache.first();
    if (!guild) return;
    const invites = await guild.invites.fetch();
    invites.forEach((invite) => inviteUses.set(invite.code, invite.uses ?? 0));
    console.log(`[Hermes Discord Gateway] invitaciones en caché: ${inviteUses.size}`);
  } catch (err: any) {
    console.warn('[Hermes Discord Gateway] no se pudieron leer las invitaciones:', err?.message || err);
  }
}

/** Devuelve el código de la invitación que acaba de usarse, comparando usos. */
async function usedInviteCode(): Promise<string | null> {
  try {
    const guild = client.guilds.cache.first();
    if (!guild) return null;
    const invites = await guild.invites.fetch();
    let used: string | null = null;
    invites.forEach((invite) => {
      const previous = inviteUses.get(invite.code) ?? 0;
      if ((invite.uses ?? 0) > previous) used = invite.code;
      inviteUses.set(invite.code, invite.uses ?? 0);
    });
    return used;
  } catch {
    return null;
  }
}

/** Genera el enlace de verificación para un usuario de Discord. */
async function linkUrlFor(discordUserId: string, inviteCode?: string | null): Promise<string> {
  const dashboardBase = new URL(HERMES_API_URL).origin;
  const res = await axios.post(
    `${dashboardBase}/api/v1/internal/discord/link-token`,
    { discordUserId, inviteCode: inviteCode ?? undefined },
    { headers: { 'x-internal-secret': INTERNAL_SECRET, 'Content-Type': 'application/json' } },
  );
  const url = res.data?.url;
  if (!url) throw new Error('respuesta sin enlace');
  return url as string;
}

/**
 * Onboarding: al entrar, un solo DM con el enlace de verificación.
 * Si la persona tiene los DM cerrados, no se insiste por otro canal.
 */
client.on('guildMemberAdd', async (member) => {
  if (member.user.bot) return;
  try {
    const inviteCode = await usedInviteCode();
    const url = await linkUrlFor(member.id, inviteCode);
    console.log(`[Hermes Discord Gateway] ${member.id} entró por ${inviteCode ?? 'enlace directo'}`);
    await member.send(
      `Bienvenido a **Pandora's**.\n\n` +
      `Para escribir y ver los documentos, verifica tu acceso con este enlace (caduca en 10 minutos):\n${url}\n\n` +
      `Si expira, escribe \`!vincular\` en cualquier canal y te mando otro.`,
    );
    console.log(`[Hermes Discord Gateway] DM de bienvenida enviado a ${member.id}`);
  } catch (err: any) {
    console.warn('[Hermes Discord Gateway] no se pudo enviar el DM de bienvenida:', err?.message || err);
  }
});

client.once('ready', () => {
  console.log(`[Hermes Discord Gateway] Logged in as ${client.user?.tag}`);
  void cacheInvites();
});

client.on('messageCreate', async (message: Message) => {
  // Ignore messages from bots (including ourselves)
  if (message.author.bot) return;

  const isMentioned = client.user && message.mentions.has(client.user.id);
  const isDirectMessage = message.channel.isDMBased();
  const isReplyToHermes = message.reference && message.mentions.repliedUser?.id === client.user?.id;
  const isThread = message.channel.isThread();

  // Zero-Trust Linking Flow
  if (message.content.trim() === '!link-wallet') {
    const link = `https://admin.pandoras.finance/admin/discord-verify?discord_id=${message.author.id}`;
    await message.author.send(`¡Hola! Haz clic en el siguiente enlace para verificar tu Smart Wallet y vincular tu cuenta de Discord a los privilegios de operador en Pandoras Growth OS:\n\n${link}`);
    if (!isDirectMessage) {
      await message.reply("Te he enviado un mensaje privado con el enlace de vinculación.");
    }
    return;

  // Vínculo de participante (S'Narai y futuros tenants).
  // La identidad la prueba el bot (es el autor del mensaje); la posesión de la
  // wallet la prueba la firma en /discord/link. No requiere OAuth ni client secret.
  if (['/vincular', '!vincular', '/verificar'].includes(message.content.trim().toLowerCase())) {
    try {
      const dashboardBase = new URL(HERMES_API_URL).origin;
      const res = await axios.post(
        `${dashboardBase}/api/v1/internal/discord/link-token`,
        { discordUserId: message.author.id },
        { headers: { 'x-internal-secret': INTERNAL_SECRET, 'Content-Type': 'application/json' } }
      );
      const url = res.data?.url;
      if (!url) throw new Error('respuesta sin enlace');
      await message.author.send(
        `Para verificar tu acceso, abre este enlace y firma con la wallet que registraste:\n\n${url}\n\n` +
        `El enlace caduca en ${res.data?.expiresInMinutes ?? 10} minutos.`
      );
      if (!isDirectMessage) {
        await message.reply("Te envié un mensaje privado con el enlace de verificación.");
      }
    } catch (err: any) {
      console.error('[Hermes Discord Gateway] link-token failed:', err?.message || err);
      await message
        .reply("No pude generar el enlace de verificación en este momento. Intenta de nuevo en unos minutos.")
        .catch(() => {});
    }
    return;
  }
  }

  // HITL Operator Reply Flow
  // If the message is in a thread and doesn't mention Hermes directly, treat it as a human reply to the user.
  if (isThread && !isMentioned && (!message.content.startsWith('!') || message.content.trim() === '!resolver')) {
    try {
      // Fetch the starter message to extract Conversation ID
      const thread = message.channel;
      let conversationId = null;
      if (thread.isThread()) {
        const starterMessage = await thread.fetchStarterMessage();
        if (starterMessage) {
          // Look for something like "Conversation ID: conv_12345" or similar in the embed or text
          const textToSearch = starterMessage.content + (starterMessage.embeds[0]?.description || '');
          const match = textToSearch.match(/Conversation ID:\s*([a-zA-Z0-9_-]+)/i);
          if (match && match[1]) {
            conversationId = match[1];
          }
        }
      }

      if (!conversationId) {
        await message.react('❓');
        await message.author.send(`No pude extraer el 'Conversation ID' del mensaje original de este hilo. Asegúrate de que el webhook incluya 'Conversation ID: [id]'.`);
        return;
      }

      // Send to the HITL endpoint
      const releaseTakeover = message.content.trim() === '!resolver';
      const actualMessage = releaseTakeover ? "Conversación marcada como resuelta. Hermes retoma el control." : message.content;

      const hitlResponse = await axios.post('http://localhost:3000/api/v1/internal/discord/hitl-reply', {
        discordUserId: message.author.id,
        message: actualMessage,
        channelId: message.channel.id,
        conversationId,
        releaseTakeover
      }, {
        headers: { 'x-internal-secret': INTERNAL_SECRET, 'Content-Type': 'application/json' }
      });
      
      if (hitlResponse.data.ok || hitlResponse.data.success) {
        await message.react('✅');
      } else {
        await message.react('❌');
        await message.reply(`Error de enrutamiento: ${hitlResponse.data.error || 'Desconocido'}`);
      }
    } catch (e: any) {
      await message.react('❌');
      const errReason = e.response?.data?.error || e.message;
      await message.author.send(`Tu mensaje en el hilo no pudo ser enviado al usuario porque no tienes permisos en el Tenant (Zero-Trust Validation Failed) o hubo un error: ${errReason}`);
      await message.delete();
    }
    return;
  }

  // Only respond to Hermes Agent commands if directly addressed
  if (!isMentioned && !isDirectMessage && !isReplyToHermes) return;

  // Clean the message content by removing the bot mention string if present
  let content = message.content;
  if (client.user) {
      const mentionRegex = new RegExp(`^<@!?${client.user.id}>\\s*`);
      content = content.replace(mentionRegex, '');
  }

  try {
    // Show typing indicator
    if ('sendTyping' in message.channel) {
      await message.channel.sendTyping();
    }

    // Forward to Hermes Dashboard Runtime
    const payload = {
      channel: 'discord_internal',
      discordUserId: message.author.id,
      discordUsername: message.author.username,
      content,
      channelId: message.channel.id,
      guildId: message.guildId,
      messageId: message.id
    };

    const response = await axios.post(HERMES_API_URL, payload, {
      headers: {
        'x-internal-secret': INTERNAL_SECRET,
        'Content-Type': 'application/json'
      }
    });

    if (response.data && response.data.reply) {
      // Split large replies if necessary (Discord limit is 2000 chars)
      const replyText = response.data.reply;
      if (replyText.length > 2000) {
        const chunks = replyText.match(/[\s\S]{1,1990}/g) || [];
        for (const chunk of chunks) {
            await message.reply(chunk);
        }
      } else {
        await message.reply(replyText);
      }
    } else {
       await message.reply("*(Silencio operativo - Comando procesado sin respuesta textual)*");
    }

  } catch (error: any) {
    console.error('Error forwarding message to Hermes Runtime:', error.message);
    await message.reply("⚠️ **Hermes Core Error:** No se pudo contactar al servidor central o hubo un fallo en la ejecución. Revisa los logs del Dashboard.");
  }
});

client.login(process.env.DISCORD_BOT_TOKEN);
