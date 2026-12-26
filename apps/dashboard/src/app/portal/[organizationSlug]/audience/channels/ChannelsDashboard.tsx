'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MessageCircle, Send, CheckCircle2, AlertTriangle, Mail, Disc as DiscordIcon, UserCheck, Activity, Zap, RefreshCw } from 'lucide-react';
import { 
  getChannelsConfig, 
  saveTelegramConfig, 
  saveWhatsAppConfig, 
  getHandoffAlertConfig, 
  saveHandoffAlertConfig, 
  testTelegramConfig,
  testWhatsAppConfig,
  testHandoffAlert,
  HandoffAlertConfig 
} from './actions';
import { toast } from 'sonner';
import { useInspector } from '@/components/hermes-portal/InspectorContext';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export default function ChannelsDashboard({ organizationSlug }: { organizationSlug: string }) {
  const { tr } = usePortalI18n();
  const [telegramToken, setTelegramToken] = useState('');
  const [whatsappToken, setWhatsappToken] = useState('');
  const [whatsappPhoneId, setWhatsappPhoneId] = useState('');
  
  // Handoff Alert State
  const [alertChannel, setAlertChannel] = useState<'email' | 'telegram' | 'whatsapp' | 'discord'>('email');
  const [alertEmail, setAlertEmail] = useState('');
  const [alertTgChatId, setAlertTgChatId] = useState('');
  const [alertWaPhone, setAlertWaPhone] = useState('');
  const [alertDiscordUrl, setAlertDiscordUrl] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingTg, setSavingTg] = useState(false);
  const [savingWa, setSavingWa] = useState(false);
  const [savingAlert, setSavingAlert] = useState(false);

  // Testing States
  const [testingTg, setTestingTg] = useState(false);
  const [sendingTgPing, setSendingTgPing] = useState(false);
  const [testTgChatId, setTestTgChatId] = useState('');
  const [tgTestResult, setTgTestResult] = useState<any>(null);

  const [testingWa, setTestingWa] = useState(false);
  const [sendingWaPing, setSendingWaPing] = useState(false);
  const [testWaPhone, setTestWaPhone] = useState('5213222741987');
  const [waTestResult, setWaTestResult] = useState<any>(null);

  const [testingAlert, setTestingAlert] = useState(false);
  const { inspect } = useInspector();

  // Inspect active channel when alertChannel or details change
  useEffect(() => {
    const notConfigured = tr('No configurado', 'Not configured');
    const CHANNEL_SPECS: Record<string, any> = {
      email: {
        title: tr('Canal de Escalación: Email', 'Escalation Channel: Email'),
        type: 'Channel.Email',
        badge: 'SMTP / SES',
        badgeColor: 'amber',
        description: tr(
          'Notificaciones y alertas directas al equipo de operaciones vía correo transaccional.',
          'Direct notifications and alerts to the operations team via transactional email.',
        ),
        attributes: {
          [tr('Protocolo', 'Protocol')]: 'SMTP / AWS SES Direct',
          [tr('Destino', 'Destination')]: alertEmail || notConfigured,
          [tr('Tipo de Notificación', 'Notification Type')]: tr('Alerta Inmediata Handoff', 'Immediate Handoff Alert'),
          [tr('Latencia', 'Latency')]: tr('< 15 segundos', '< 15 seconds'),
          [tr('Cifrado', 'Encryption')]: 'TLS Enforced',
        },
        complianceNote: tr(
          'El canal de Email almacena logs de envío en hermes_jobs para auditoría legal.',
          'The Email channel stores delivery logs in hermes_jobs for legal audit.',
        ),
      },
      telegram: {
        title: tr('Canal de Escalación: Telegram', 'Escalation Channel: Telegram'),
        type: 'Channel.Telegram',
        badge: 'REAL-TIME',
        badgeColor: 'blue',
        description: tr(
          'Alertas en vivo a grupo o chat de operadores vía Hermes OS Bot (@pandorasHermes_bot).',
          'Live alerts to an operators group or chat via Hermes OS Bot (@pandorasHermes_bot).',
        ),
        attributes: {
          [tr('Bot Asignado', 'Assigned Bot')]: '@pandorasHermes_bot',
          'Chat ID': alertTgChatId || notConfigured,
          [tr('Modo', 'Mode')]: tr('Notificación Push Instantánea', 'Instant Push Notification'),
          [tr('Acción', 'Action')]: tr('Botones Inline de Intervención Humana', 'Inline Human Intervention Buttons'),
          [tr('Seguridad', 'Security')]: 'x-telegram-bot-api-secret-token',
        },
        complianceNote: tr(
          'Las alertas a Telegram son firmadas con HMAC y registradas en el auditor K26.',
          'Telegram alerts are HMAC-signed and logged in the K26 auditor.',
        ),
      },
      whatsapp: {
        title: tr('Canal de Escalación: WhatsApp', 'Escalation Channel: WhatsApp'),
        type: 'Channel.WhatsApp',
        badge: 'META WABA',
        badgeColor: 'emerald',
        description: tr(
          'Handoff de alta prioridad a operadores en WhatsApp Cloud API oficial de Meta.',
          'High-priority handoff to operators on Meta official WhatsApp Cloud API.',
        ),
        attributes: {
          [tr('Proveedor', 'Provider')]: 'Meta Cloud API v20.0',
          [tr('Teléfono Notificado', 'Notified Phone')]: alertWaPhone || notConfigured,
          [tr('Plantilla', 'Template')]: 'hermes_human_escalation_v1',
          'Webhook Status': tr('Escuchando en vivo', 'Listening live'),
        },
        complianceNote: tr(
          'Mensajes con opt-in y política de privacidad de WhatsApp Business Platform.',
          'Messages with opt-in and WhatsApp Business Platform privacy policy.',
        ),
      },
      discord: {
        title: tr('Canal de Escalación: Discord', 'Escalation Channel: Discord'),
        type: 'Channel.Discord',
        badge: 'WEBHOOK',
        badgeColor: 'violet',
        description: tr(
          'Alertas de escalación a canal privado de Discord para equipos distribuidos.',
          'Escalation alerts to a private Discord channel for distributed teams.',
        ),
        attributes: {
          [tr('Destino Webhook', 'Webhook Destination')]: alertDiscordUrl
            ? tr('Configurado', 'Configured')
            : tr('Pendiente', 'Pending'),
          [tr('Canal Sugerido', 'Suggested Channel')]: '#soporte-escalaciones',
          [tr('Formato', 'Format')]: tr('Rich Embed con Datos del Lead', 'Rich Embed with Lead Data'),
        },
        complianceNote: tr(
          'Los mensajes se entregan con rate-limiting automático para prevenir saturación.',
          'Messages are delivered with automatic rate-limiting to prevent saturation.',
        ),
      },
    };

    if (CHANNEL_SPECS[alertChannel]) {
      inspect(CHANNEL_SPECS[alertChannel]);
    }
  }, [alertChannel, alertEmail, alertTgChatId, alertWaPhone, alertDiscordUrl, inspect, tr]);

  useEffect(() => {
    Promise.all([
      getChannelsConfig(organizationSlug),
      getHandoffAlertConfig(organizationSlug)
    ]).then(([config, alertConfig]) => {
      if (config.telegramBotTokenMasked) setTelegramToken(config.telegramBotTokenMasked);
      if (config.whatsappTokenMasked) setWhatsappToken(config.whatsappTokenMasked);
      if (config.whatsappPhoneId) setWhatsappPhoneId(config.whatsappPhoneId);

      if (alertConfig) {
        setAlertChannel(alertConfig.preferredChannel || 'email');
        setAlertEmail(alertConfig.email || '');
        setAlertTgChatId(alertConfig.telegramChatId || '');
        setAlertWaPhone(alertConfig.whatsappPhone || '');
        setAlertDiscordUrl(alertConfig.discordWebhookUrl || '');
        if (alertConfig.telegramChatId) setTestTgChatId(alertConfig.telegramChatId);
        if (alertConfig.whatsappPhone) setTestWaPhone(alertConfig.whatsappPhone);
      }

      setLoading(false);
    }).catch(err => {
      toast.error(tr('Error al cargar configuración', 'Error loading configuration'));
      setLoading(false);
    });
  }, [organizationSlug]);

  const handleSaveTelegram = async () => {
    setSavingTg(true);
    try {
      await saveTelegramConfig(organizationSlug, telegramToken);
      toast.success(tr('Configuración de Telegram guardada', 'Telegram configuration saved'));
    } catch (err: any) {
      toast.error(err.message || tr('Error al guardar Telegram', 'Error saving Telegram'));
    } finally {
      setSavingTg(false);
    }
  };

  const handleTestTelegram = async (withMessage = false) => {
    setTestingTg(true);
    if (!withMessage) setTgTestResult(null);
    else setSendingTgPing(true);

    try {
      const chatIdToSend = withMessage ? (testTgChatId || alertTgChatId) : undefined;
      const res = await testTelegramConfig(organizationSlug, telegramToken, chatIdToSend);
      setTgTestResult(res);
      if (res.messageSent) {
        toast.success(
          tr(
            `🚀 Mensaje de prueba enviado con éxito a Telegram (Chat ID: ${chatIdToSend})`,
            `🚀 Test message sent successfully to Telegram (Chat ID: ${chatIdToSend})`,
          ),
        );
      } else if (res.messageError) {
        toast.error(
          tr(
            `⚠️ Bot verificado pero no se pudo enviar mensaje: ${res.messageError}`,
            `⚠️ Bot verified but the message could not be sent: ${res.messageError}`,
          ),
        );
      } else {
        toast.success(
          tr(
            `✅ Telegram Bot verificado: @${res.bot.username} (${res.latency}ms)`,
            `✅ Telegram Bot verified: @${res.bot.username} (${res.latency}ms)`,
          ),
        );
      }
    } catch (err: any) {
      toast.error(err.message || tr('Fallo en la prueba de Telegram', 'Telegram test failed'));
      setTgTestResult({ success: false, error: err.message });
    } finally {
      setTestingTg(false);
      setSendingTgPing(false);
    }
  };

  const handleSaveWhatsApp = async () => {
    setSavingWa(true);
    try {
      await saveWhatsAppConfig(organizationSlug, whatsappToken, whatsappPhoneId);
      toast.success(tr('Configuración de WhatsApp guardada', 'WhatsApp configuration saved'));
    } catch (err: any) {
      toast.error(err.message || tr('Error al guardar WhatsApp', 'Error saving WhatsApp'));
    } finally {
      setSavingWa(false);
    }
  };

  const handleTestWhatsApp = async (withMessage = false) => {
    setTestingWa(true);
    if (!withMessage) setWaTestResult(null);
    else setSendingWaPing(true);

    try {
      const phoneToSend = withMessage ? (testWaPhone || alertWaPhone || '5213222741987') : undefined;
      const res = await testWhatsAppConfig(organizationSlug, whatsappToken, whatsappPhoneId, phoneToSend);
      setWaTestResult(res);
      if (res.messageSent) {
        toast.success(
          tr(
            `⚡ Mensaje de prueba enviado con éxito a WhatsApp (+${phoneToSend})`,
            `⚡ Test message sent successfully to WhatsApp (+${phoneToSend})`,
          ),
        );
      } else if (res.messageError) {
        toast.error(
          tr(
            `⚠️ WABA verificado pero no se pudo enviar mensaje: ${res.messageError}`,
            `⚠️ WABA verified but the message could not be sent: ${res.messageError}`,
          ),
        );
      } else {
        toast.success(
          tr(
            `✅ WhatsApp Cloud API verificado: ${res.waba.displayPhoneNumber} (${res.latency}ms)`,
            `✅ WhatsApp Cloud API verified: ${res.waba.displayPhoneNumber} (${res.latency}ms)`,
          ),
        );
      }
    } catch (err: any) {
      toast.error(err.message || tr('Fallo en la prueba de WhatsApp', 'WhatsApp test failed'));
      setWaTestResult({ success: false, error: err.message });
    } finally {
      setTestingWa(false);
      setSendingWaPing(false);
    }
  };

  const handleSaveHandoffAlert = async () => {
    setSavingAlert(true);
    try {
      await saveHandoffAlertConfig(organizationSlug, {
        preferredChannel: alertChannel,
        email: alertEmail,
        telegramChatId: alertTgChatId,
        whatsappPhone: alertWaPhone,
        discordWebhookUrl: alertDiscordUrl,
      });
      toast.success(
        tr(
          'Canal de escalación humana guardado exitosamente',
          'Human escalation channel saved successfully',
        ),
      );
    } catch (err: any) {
      toast.error(err.message || tr('Error al guardar canal de escalación', 'Error saving escalation channel'));
    } finally {
      setSavingAlert(false);
    }
  };

  const handleTestHandoffAlert = async () => {
    setTestingAlert(true);
    try {
      await testHandoffAlert(organizationSlug, {
        preferredChannel: alertChannel,
        email: alertEmail,
        telegramChatId: alertTgChatId,
        whatsappPhone: alertWaPhone,
        discordWebhookUrl: alertDiscordUrl,
      });
      toast.success(
        tr(
          `✅ Notificación de prueba enviada exitosamente a ${alertChannel.toUpperCase()}`,
          `✅ Test notification sent successfully to ${alertChannel.toUpperCase()}`,
        ),
      );
    } catch (err: any) {
      toast.error(err.message || tr('Error al enviar alerta de prueba', 'Error sending test alert'));
    } finally {
      setTestingAlert(false);
    }
  };

  if (loading) return <div className="p-8 text-neutral-400">{tr('Cargando canales...', 'Loading channels...')}</div>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
          {tr('Omnichannel Mesh & Escalación', 'Omnichannel Mesh & Escalation')}
        </h2>
        <p className="text-neutral-400">
          {tr(
            'Conecta a Hermes con el mundo exterior y define por qué canal notificará a tu equipo humano cuando una consulta requiera intervención.',
            'Connect Hermes to the outside world and define which channel will notify your human team when a query requires intervention.',
          )}
        </p>
      </div>

      {/* ── SECCIÓN 1: CANAL DE ESCALACIÓN HUMANA ── */}
      <Card className="bg-gradient-to-br from-neutral-900 via-neutral-900 to-indigo-950/40 border-indigo-500/30 shadow-xl">
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-indigo-400" />
            <CardTitle className="text-white text-lg font-bold">
              {tr(
                'Canal Preferido de Escalación a Humano (Human Handoff Alert)',
                'Preferred Human Escalation Channel (Human Handoff Alert)',
              )}
            </CardTitle>
          </div>
          <CardDescription className="text-neutral-300 text-xs">
            {tr(
              'Cuando un cliente pregunte algo no confirmado o solicite hablar con una persona real, Hermes pausará su respuesta y te enviará una alerta inmediata al canal que elijas aquí.',
              'When a customer asks something unconfirmed or requests to speak with a real person, Hermes will pause its reply and send an immediate alert to the channel you choose here.',
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Selector de Canal */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'email', label: 'Email', icon: Mail, color: 'text-amber-400' },
              { id: 'telegram', label: 'Telegram', icon: Send, color: 'text-blue-400' },
              { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, color: 'text-green-400' },
              { id: 'discord', label: 'Discord', icon: DiscordIcon, color: 'text-purple-400' },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = alertChannel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAlertChannel(item.id as any)}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all ${
                    isSelected
                      ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/10'
                      : 'bg-neutral-950/60 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-white'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${item.color}`} />
                  <span className="text-xs font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Formulario según Canal */}
          {alertChannel === 'email' && (
            <div className="space-y-2 bg-neutral-950/60 border border-neutral-800/80 p-4 rounded-xl">
              <Label className="text-neutral-300 text-xs font-medium">{tr('Email de Alertas', 'Alerts Email')}</Label>
              <Input
                type="email"
                placeholder="operaciones@snarai.com"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-600 text-xs"
              />
            </div>
          )}

          {alertChannel === 'telegram' && (
            <div className="space-y-2 bg-neutral-950/60 border border-neutral-800/80 p-4 rounded-xl">
              <Label className="text-neutral-300 text-xs font-medium">
                {tr('Chat ID o ID de Grupo de Telegram', 'Telegram Chat ID or Group ID')}
              </Label>
              <Input
                placeholder={tr('Ej. 123456789 o -100123456789', 'E.g. 123456789 or -100123456789')}
                value={alertTgChatId}
                onChange={(e) => setAlertTgChatId(e.target.value)}
                className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-600 text-xs"
              />
              <p className="text-[11px] text-neutral-400">
                {tr(
                  'Añade tu Bot de Telegram a tu grupo o chat privado y coloca aquí el Chat ID para recibir las alertas.',
                  'Add your Telegram Bot to your group or private chat and enter the Chat ID here to receive alerts.',
                )}
              </p>
            </div>
          )}

          {alertChannel === 'whatsapp' && (
            <div className="space-y-2 bg-neutral-950/60 border border-neutral-800/80 p-4 rounded-xl">
              <Label className="text-neutral-300 text-xs font-medium">
                {tr('Número de WhatsApp Destino (con código de país)', 'Destination WhatsApp Number (with country code)')}
              </Label>
              <Input
                placeholder={tr('Ej. +5213221234567', 'E.g. +5213221234567')}
                value={alertWaPhone}
                onChange={(e) => setAlertWaPhone(e.target.value)}
                className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-600 text-xs"
              />
              <p className="text-[11px] text-neutral-400">
                {tr(
                  'Hermes te enviará un mensaje directo cuando un cliente necesite escalación.',
                  'Hermes will send you a direct message when a customer needs escalation.',
                )}
              </p>
            </div>
          )}

          {alertChannel === 'discord' && (
            <div className="space-y-2 bg-neutral-950/60 border border-neutral-800/80 p-4 rounded-xl">
              <Label className="text-neutral-300 text-xs font-medium">Discord Webhook URL</Label>
              <Input
                type="url"
                placeholder="https://discord.com/api/webhooks/[ID]/[TOKEN]"
                value={alertDiscordUrl}
                onChange={(e) => setAlertDiscordUrl(e.target.value)}
                className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-600 text-xs"
              />
              <p className="text-[11px] text-neutral-400">
                {tr(
                  'Crea un Webhook en tu canal de Discord (Ajustes del canal → Integraciones → Webhooks) y pega la URL aquí.',
                  'Create a Webhook in your Discord channel (Channel Settings → Integrations → Webhooks) and paste the URL here.',
                )}
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              type="button"
              onClick={handleSaveHandoffAlert}
              disabled={savingAlert}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-lg shadow-indigo-600/20"
            >
              {savingAlert
                ? tr('Guardando Alerta...', 'Saving Alert...')
                : tr('💾 Guardar Canal de Escalación', '💾 Save Escalation Channel')}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleTestHandoffAlert}
              disabled={testingAlert}
              className="border-indigo-500/40 hover:bg-indigo-950/50 text-indigo-300 hover:text-white text-xs font-semibold py-2.5 rounded-xl flex items-center gap-2"
            >
              <Zap className={`w-3.5 h-3.5 ${testingAlert ? 'animate-spin' : 'text-indigo-400'}`} />
              {testingAlert
                ? tr('Enviando Alerta...', 'Sending Alert...')
                : tr('🧪 Probar Alerta en Vivo', '🧪 Test Live Alert')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── SECCIÓN 2: CANALES EXTERNOS (TELEGRAM & WHATSAPP) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* TELEGRAM */}
        <Card className="bg-neutral-900 border-neutral-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Send className="w-5 h-5 text-blue-400" />
              Telegram Bot
            </CardTitle>
            <CardDescription className="text-neutral-400">
              {tr(
                'Conecta tu bot de Telegram configurando el token de BotFather.',
                'Connect your Telegram bot by configuring the token from BotFather.',
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            
            <div className="bg-neutral-800/50 border border-neutral-700/50 rounded-lg p-4 mb-4">
              <h4 className="text-sm font-semibold text-white mb-2">
                {tr('Instrucciones de configuración:', 'Setup instructions:')}
              </h4>
              <ol className="text-xs text-neutral-300 space-y-2 list-decimal list-inside">
                <li>
                  {tr('Abre Telegram y busca a', 'Open Telegram and search for')}{' '}
                  <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">@BotFather</a>.
                </li>
                <li>
                  {tr('Envía el comando', 'Send the command')}{' '}
                  <code className="text-blue-300 font-mono">/newbot</code>{' '}
                  {tr('y sigue las instrucciones para crear tu bot.', 'and follow the instructions to create your bot.')}
                </li>
                <li>
                  {tr('Copia el', 'Copy the')} <strong>HTTP API Token</strong>{' '}
                  {tr('que te proporcione BotFather y pégalo aquí abajo.', 'provided by BotFather and paste it below.')}
                </li>
              </ol>
            </div>

            <div className="space-y-2">
              <Label className="text-neutral-300">Bot Token</Label>
              <Input 
                value={telegramToken}
                onChange={e => setTelegramToken(e.target.value)}
                placeholder="123456789:ABCDEF..."
                className="bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 font-mono text-xs"
                type="password"
              />
            </div>
            
            {telegramToken && (
              <div className="bg-blue-500/10 border border-blue-500/20 p-3 rounded-md flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <div className="text-sm text-blue-200">
                  <p className="font-medium">{tr('Bot Configurado', 'Bot Configured')}</p>
                  <p className="text-blue-300/80 mt-1">
                    {tr(
                      'Webhook activo automáticamente con Telegram API.',
                      'Webhook automatically active with Telegram API.',
                    )}
                  </p>
                </div>
              </div>
            )}

            {tgTestResult?.success && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-xl space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <Activity className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-300 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{tr('Bot Verificado:', 'Bot Verified:')} @{tgTestResult.bot.username}</span>
                      <a 
                        href={`https://t.me/${tgTestResult.bot.username}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 underline shrink-0"
                      >
                        <Send size={11} /> {tr('Abrir Bot ➔', 'Open Bot ➔')}
                      </a>
                    </div>
                    <div className="text-emerald-400/80 text-[11px] mt-0.5">
                      {tr('Latencia:', 'Latency:')} {tgTestResult.latency}ms • {tr('Estado:', 'Status:')}{' '}
                      {tr('Conectado a Telegram API', 'Connected to Telegram API')}
                    </div>
                  </div>
                </div>

                {/* Sub-form to dispatch real test message */}
                <div className="pt-2.5 border-t border-emerald-500/20 space-y-2">
                  <label className="text-[11px] font-semibold text-white/80 block">
                    {tr('Enviar mensaje de prueba a Telegram:', 'Send test message to Telegram:')}
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      placeholder={tr('Tu Chat ID (ej. 123456789)', 'Your Chat ID (e.g. 123456789)')}
                      value={testTgChatId}
                      onChange={e => setTestTgChatId(e.target.value)}
                      className="bg-black/40 border-emerald-500/30 text-white placeholder:text-neutral-500 text-xs h-8"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleTestTelegram(true)}
                      disabled={sendingTgPing || !testTgChatId}
                      className="bg-blue-600 hover:bg-blue-500 text-white text-xs h-8 px-3 shrink-0 font-medium"
                    >
                      {sendingTgPing ? tr('Enviando...', 'Sending...') : tr('📨 Enviar Ping', '📨 Send Ping')}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {tgTestResult?.success === false && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-md flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-300">
                  <span className="font-bold">{tr('Fallo en verificación:', 'Verification failed:')}</span> {tgTestResult.error}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button 
                onClick={handleSaveTelegram} 
                disabled={savingTg}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {savingTg ? tr('Guardando...', 'Saving...') : tr('Guardar Telegram', 'Save Telegram')}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => handleTestTelegram(false)}
                disabled={testingTg || !telegramToken}
                className="border-blue-500/40 hover:bg-blue-950/40 text-blue-300 hover:text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingTg && !sendingTgPing ? 'animate-spin' : ''}`} />
                {testingTg && !sendingTgPing ? tr('Probando...', 'Testing...') : tr('🧪 Probar Bot', '🧪 Test Bot')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* WHATSAPP */}
        <Card className="bg-neutral-900 border-neutral-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <MessageCircle className="w-5 h-5 text-green-500" />
              WhatsApp Business (WABA)
            </CardTitle>
            <CardDescription className="text-neutral-400">
              {tr(
                'Conecta tu número oficial a través de la API de WhatsApp Cloud.',
                'Connect your official number through the WhatsApp Cloud API.',
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">

            <div className="bg-neutral-800/50 border border-neutral-700/50 rounded-lg p-4 mb-4">
              <h4 className="text-sm font-semibold text-white mb-2">
                {tr('Instrucciones de configuración:', 'Setup instructions:')}
              </h4>
              <ol className="text-xs text-neutral-300 space-y-2 list-decimal list-inside">
                <li>
                  {tr('Ve a', 'Go to')}{' '}
                  <a href="https://developers.facebook.com/" target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">Meta for Developers</a>{' '}
                  {tr('y crea una App tipo "Negocios".', 'and create a "Business" type App.')}
                </li>
                <li>
                  {tr('Añade el producto', 'Add the')} <strong>WhatsApp</strong>{' '}
                  {tr('y genera un', 'product and generate an')} <strong>Access Token</strong>.
                </li>
                <li>{tr('Copia el', 'Copy the')} <strong>Phone Number ID</strong>.</li>
              </ol>
            </div>

            <div className="space-y-2">
              <Label className="text-neutral-300">{tr('Access Token (Permanente)', 'Access Token (Permanent)')}</Label>
              <Input 
                value={whatsappToken}
                onChange={e => setWhatsappToken(e.target.value)}
                placeholder="EAAB..."
                className="bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 font-mono text-xs"
                type="password"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-neutral-300">Phone Number ID</Label>
              <Input 
                value={whatsappPhoneId}
                onChange={e => setWhatsappPhoneId(e.target.value)}
                placeholder="102345678901234"
                className="bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-600 font-mono text-xs"
              />
            </div>
            
            {whatsappToken && whatsappPhoneId && (
              <div className="bg-green-500/10 border border-green-500/20 p-3 rounded-md flex items-start gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                <div className="text-sm text-green-200">
                  <p className="font-medium">{tr('WABA Configurado', 'WABA Configured')}</p>
                  <p className="text-green-300/80 mt-1">
                    {tr(
                      'Los mensajes a este PhoneID se enrutarán a tu conocimiento de Hermes.',
                      'Messages to this PhoneID will be routed to your Hermes knowledge.',
                    )}
                  </p>
                </div>
              </div>
            )}

            {waTestResult?.success && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-xl space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <Activity className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-300 min-w-0 flex-1">
                    <span className="font-bold">{tr('WABA Verificado:', 'WABA Verified:')}</span> {waTestResult.waba.verifiedName} ({waTestResult.waba.displayPhoneNumber})
                    <div className="text-emerald-400/80 text-[11px] mt-0.5">
                      {tr('Calidad:', 'Quality:')} {waTestResult.waba.qualityRating} • {tr('Latencia:', 'Latency:')}{' '}
                      {waTestResult.latency}ms • {tr('Estado:', 'Status:')}{' '}
                      {tr('Conectado a Meta Cloud', 'Connected to Meta Cloud')}
                    </div>
                  </div>
                </div>

                {/* Sub-form to dispatch real WhatsApp test message */}
                <div className="pt-2.5 border-t border-emerald-500/20 space-y-2">
                  <label className="text-[11px] font-semibold text-white/80 block">
                    {tr('Enviar mensaje de prueba a tu WhatsApp:', 'Send test message to your WhatsApp:')}
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      placeholder="5213222741987"
                      value={testWaPhone}
                      onChange={e => setTestWaPhone(e.target.value)}
                      className="bg-black/40 border-emerald-500/30 text-white placeholder:text-neutral-500 text-xs h-8 font-mono"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleTestWhatsApp(true)}
                      disabled={sendingWaPing || !testWaPhone}
                      className="bg-green-600 hover:bg-green-500 text-white text-xs h-8 px-3 shrink-0 font-medium shadow-sm"
                    >
                      {sendingWaPing ? tr('Enviando...', 'Sending...') : tr('📱 Enviar WhatsApp', '📱 Send WhatsApp')}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {waTestResult?.success === false && (
              <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-md flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-300">
                  <span className="font-bold">{tr('Fallo en verificación:', 'Verification failed:')}</span> {waTestResult.error}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button 
                onClick={handleSaveWhatsApp} 
                disabled={savingWa}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              >
                {savingWa ? tr('Guardando...', 'Saving...') : tr('Guardar WhatsApp', 'Save WhatsApp')}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => handleTestWhatsApp(false)}
                disabled={testingWa || !whatsappPhoneId}
                className="border-green-500/40 hover:bg-green-950/40 text-green-300 hover:text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingWa && !sendingWaPing ? 'animate-spin' : ''}`} />
                {testingWa && !sendingWaPing ? tr('Probando...', 'Testing...') : tr('🧪 Probar WABA', '🧪 Test WABA')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
