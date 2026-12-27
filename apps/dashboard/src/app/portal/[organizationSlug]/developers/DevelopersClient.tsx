'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Globe,
  Key,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Webhook,
} from 'lucide-react';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import { CopyButton } from '@/components/marketing/CopyButton';
import { EndpointsCard } from './EndpointsCard';
import {
  activateProductionAction,
  activateSandboxAction,
  configureWebhookAction,
  connectTenantChannelAction,
  createTenantA2AAgentAction,
  ensurePublicKeyAction,
  generateKeyAction,
  requestPlanUpgradeAction,
  revokeKeyAction,
  revokeTenantA2AAgentAction,
  revokeTenantChannelAction,
  rotateTenantA2AAgentSecretAction,
  rotateTenantChannelAction,
  testWebhookAction,
  verifyTenantChannelAction,
} from './actions';
import Link from 'next/link';
import type {
  DevHubChannel,
  DevHubData,
  DevHubEnvironment,
  DevHubKey,
} from '@/lib/platform/developer-hub-types';

type Tab = 'KEYS' | 'WEBHOOKS' | 'CHANNELS' | 'LOGS' | 'AGENT';
type Feedback = { tone: 'ok' | 'error'; text: string };
type SecretReveal = { title: string; value: string; hint: string } | null;

function statusTone(status: string): string {
  switch (status) {
    case 'sent':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    case 'pending':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
    case 'failed':
      return 'border-rose-500/30 bg-rose-500/10 text-rose-200';
    default:
      return 'border-white/10 bg-white/[0.03] text-zinc-300';
  }
}

const CHANNEL_STATUS_META: Record<string, { es: string; en: string; className: string }> = {
  CONNECTED: {
    es: 'Conectado',
    en: 'Connected',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  NEEDS_REAUTH: {
    es: 'Requiere reconexión',
    en: 'Needs re-auth',
    className: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  },
  CONNECTING: {
    es: 'Conectando',
    en: 'Connecting',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  },
  ERROR: {
    es: 'Error',
    en: 'Error',
    className: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  },
  REVOKED: {
    es: 'Revocado',
    en: 'Revoked',
    className: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
  },
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

function planLabel(plan: string): string {
  if (plan === 'sandbox') return 'Sandbox';
  if (plan === 'starter') return 'Starter';
  if (plan === 'growth') return 'Growth';
  if (plan === 'enterprise') return 'Enterprise';
  return '—';
}

type NewsletterFormState = {
  provider: 'resend' | 'smtp' | 'platform_resend';
  apiKey: string;
  fromEmail: string;
  fromName: string;
  host: string;
  port: string;
  secure: boolean;
  username: string;
  password: string;
};

const EMPTY_NEWSLETTER_FORM: NewsletterFormState = {
  provider: 'resend',
  apiKey: '',
  fromEmail: '',
  fromName: '',
  host: '',
  port: '587',
  secure: false,
  username: '',
  password: '',
};

function newsletterCredentialsFrom(form: NewsletterFormState): Record<string, unknown> {
  if (form.provider === 'platform_resend') {
    return { provider: 'platform_resend' };
  }
  if (form.provider === 'smtp') {
    return {
      provider: 'smtp',
      host: form.host,
      port: Number(form.port),
      secure: form.secure,
      username: form.username,
      password: form.password,
      fromEmail: form.fromEmail,
      fromName: form.fromName,
    };
  }
  return {
    provider: 'resend',
    apiKey: form.apiKey,
    fromEmail: form.fromEmail,
    fromName: form.fromName,
  };
}

function NewsletterCredentialFields({
  idPrefix,
  value,
  onChange,
  tr,
}: {
  idPrefix: string;
  value: NewsletterFormState;
  onChange: (patch: Partial<NewsletterFormState>) => void;
  tr: (es: string, en: string) => string;
}) {
  const inputClass =
    'w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50';
  return (
    <>
      <div>
        <label htmlFor={`${idPrefix}-provider`} className="mb-1 block text-xs text-zinc-400">
          {tr('Proveedor de envío', 'Sending provider')}
        </label>
        <select
          id={`${idPrefix}-provider`}
          value={value.provider}
          onChange={(e) =>
            onChange({ provider: e.target.value as 'resend' | 'smtp' | 'platform_resend' })
          }
          className={inputClass}
        >
          <option value="resend">Resend (API key)</option>
          <option value="smtp">SMTP</option>
          <option value="platform_resend">
            {tr('Alias de plataforma (Resend)', 'Platform alias (Resend)')}
          </option>
        </select>
      </div>
      {value.provider === 'platform_resend' ? (
        <div className="sm:col-span-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-zinc-400">
          {tr(
            'Usa el alias de correo verificado del tenant (emailIdentity, p. ej. snarai@pandoras.finance) con la llave Resend de la plataforma. No se guarda ninguna llave del tenant; requiere identidad de correo autorizada.',
            'Uses the tenant’s verified email alias (emailIdentity, e.g. snarai@pandoras.finance) with the platform Resend key. No tenant key is stored; requires an authorized email identity.',
          )}
        </div>
      ) : (
        <>
      <div>
        <label htmlFor={`${idPrefix}-from-email`} className="mb-1 block text-xs text-zinc-400">
          {tr('Correo remitente (From)', 'From email')}
        </label>
        <input
          id={`${idPrefix}-from-email`}
          required
          type="email"
          value={value.fromEmail}
          onChange={(e) => onChange({ fromEmail: e.target.value })}
          placeholder="hola@tudominio.com"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-from-name`} className="mb-1 block text-xs text-zinc-400">
          {tr('Nombre remitente (opcional)', 'From name (optional)')}
        </label>
        <input
          id={`${idPrefix}-from-name`}
          value={value.fromName}
          onChange={(e) => onChange({ fromName: e.target.value })}
          className={inputClass}
        />
      </div>
      {value.provider === 'resend' ? (
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-api-key`} className="mb-1 block text-xs text-zinc-400">
            {tr('API key de Resend', 'Resend API key')}
          </label>
          <input
            id={`${idPrefix}-api-key`}
            required
            type="password"
            value={value.apiKey}
            onChange={(e) => onChange({ apiKey: e.target.value })}
            className={inputClass}
          />
        </div>
      ) : (
        <>
          <div>
            <label htmlFor={`${idPrefix}-smtp-host`} className="mb-1 block text-xs text-zinc-400">
              {tr('Servidor SMTP', 'SMTP host')}
            </label>
            <input
              id={`${idPrefix}-smtp-host`}
              required
              value={value.host}
              onChange={(e) => onChange({ host: e.target.value })}
              placeholder="smtp.tudominio.com"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-smtp-port`} className="mb-1 block text-xs text-zinc-400">
              {tr('Puerto', 'Port')}
            </label>
            <input
              id={`${idPrefix}-smtp-port`}
              required
              type="number"
              min={1}
              max={65535}
              value={value.port}
              onChange={(e) => onChange({ port: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-smtp-security`} className="mb-1 block text-xs text-zinc-400">
              {tr('Seguridad', 'Security')}
            </label>
            <select
              id={`${idPrefix}-smtp-security`}
              value={value.secure ? 'tls' : 'starttls'}
              onChange={(e) => onChange({ secure: e.target.value === 'tls' })}
              className={inputClass}
            >
              <option value="starttls">{tr('STARTTLS (587/25)', 'STARTTLS (587/25)')}</option>
              <option value="tls">{tr('TLS directo (465)', 'Direct TLS (465)')}</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${idPrefix}-smtp-user`} className="mb-1 block text-xs text-zinc-400">
              {tr('Usuario SMTP', 'SMTP username')}
            </label>
            <input
              id={`${idPrefix}-smtp-user`}
              required
              value={value.username}
              onChange={(e) => onChange({ username: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-smtp-pass`} className="mb-1 block text-xs text-zinc-400">
              {tr('Contraseña SMTP', 'SMTP password')}
            </label>
            <input
              id={`${idPrefix}-smtp-pass`}
              required
              type="password"
              value={value.password}
              onChange={(e) => onChange({ password: e.target.value })}
              className={inputClass}
            />
          </div>
        </>
      )}
        </>
      )}
    </>
  );
}

export function DevelopersClient({ hub }: { hub: DevHubData }) {
  const router = useRouter();
  const { tr } = usePortalI18n();
  const [activeTab, setActiveTab] = useState<Tab>('KEYS');
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [secretReveal, setSecretReveal] = useState<SecretReveal>(null);

  const [keyName, setKeyName] = useState('');
  const [keyEnv, setKeyEnv] = useState<DevHubEnvironment>('staging');
  const [urlInput, setUrlInput] = useState(hub.webhook?.callbackUrl ?? '');
  const [agentIdInput, setAgentIdInput] = useState('');
  const [agentNameInput, setAgentNameInput] = useState('');
  const [agentWalletInput, setAgentWalletInput] = useState('');
  const [agentDaysInput, setAgentDaysInput] = useState(hub.a2a.limits.maxDays);
  const [agentCaps, setAgentCaps] = useState<string[]>(
    hub.a2a.catalog.map((capability) => capability.id),
  );
  const [channelType, setChannelType] = useState<'telegram' | 'newsletter' | 'instagram'>('telegram');
  const [channelAccountName, setChannelAccountName] = useState('');
  const [channelAccountHandle, setChannelAccountHandle] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [newsletterForm, setNewsletterForm] = useState<NewsletterFormState>(EMPTY_NEWSLETTER_FORM);
  const [instagramUserId, setInstagramUserId] = useState('');
  const [instagramAccessToken, setInstagramAccessToken] = useState('');
  const [rotationTarget, setRotationTarget] = useState<DevHubChannel | null>(null);
  const [rotateTelegramToken, setRotateTelegramToken] = useState('');
  const [rotateTelegramChatId, setRotateTelegramChatId] = useState('');
  const [rotateNewsletterForm, setRotateNewsletterForm] = useState<NewsletterFormState>(EMPTY_NEWSLETTER_FORM);
  const [rotateInstagramUserId, setRotateInstagramUserId] = useState('');
  const [rotateInstagramAccessToken, setRotateInstagramAccessToken] = useState('');

  useEffect(() => {
    setUrlInput(hub.webhook?.callbackUrl ?? '');
  }, [hub.webhook?.callbackUrl]);

  useEffect(() => {
    if (hub.activeEnvironment === 'production' && !hub.entitlement.canUseLive) {
      setKeyEnv('staging');
    }
  }, [hub.activeEnvironment, hub.entitlement.canUseLive]);

  const entitlement = hub.entitlement;
  const plan = planLabel(entitlement.plan);
  const pendingPlan = entitlement.pendingPlan;
  const rawPlanNote =
    entitlement.rawPlan && entitlement.rawPlan.toLowerCase() !== entitlement.plan
      ? ` (${entitlement.rawPlan})`
      : '';
  const PLAN_RANK_CLIENT: Record<string, number> = {
    none: 0,
    sandbox: 0,
    starter: 1,
    growth: 2,
    enterprise: 3,
  };
  const effectivePlanRank = Math.max(
    PLAN_RANK_CLIENT[entitlement.plan] ?? 0,
    pendingPlan ? PLAN_RANK_CLIENT[pendingPlan] ?? 0 : 0,
  );
  const availableSelfServePlans = (['starter', 'growth'] as const).filter(
    (target) => (PLAN_RANK_CLIENT[target] ?? 0) > effectivePlanRank,
  );

  const activeSecretInEnv = hub.keys.some(
    (key) =>
      key.isActive &&
      key.keyType === 'secret' &&
      key.environment === hub.activeEnvironment,
  );
  const activeKeys = hub.keys.filter((key) => key.isActive);
  const revokedKeys = hub.keys.filter((key) => !key.isActive);

  const handleResult = (
    result: {
      success: boolean;
      error?: string;
      message?: string;
      rawSecret?: string;
      webhookSecret?: string;
    },
    reveal?: { title: string; hint: string },
  ) => {
    if (result.success) {
      const secret = result.rawSecret || result.webhookSecret;
      if (secret && reveal) {
        setSecretReveal({ title: reveal.title, value: secret, hint: reveal.hint });
      }
      setFeedback({
        tone: 'ok',
        text:
          result.message ??
          tr('Operación completada.', 'Operation completed.'),
      });
      router.refresh();
    } else {
      setFeedback({
        tone: 'error',
        text:
          result.error ??
          tr('No se pudo completar la operación.', 'Could not complete the operation.'),
      });
    }
  };

  async function handleGenerateKey(e: React.FormEvent) {
    e.preventDefault();
    setBusy('generate');
    setFeedback(null);
    try {
      const result = await generateKeyAction(hub.organizationSlug, keyName, keyEnv);
      if (result.success) setKeyName('');
      handleResult(result, {
        title: tr('Llave secreta creada', 'Secret key created'),
        hint: tr(
          'Copia la llave ahora. Por seguridad no volverá a mostrarse en texto plano.',
          'Copy this key now. For security it will not be shown in plaintext again.',
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleRevoke(key: DevHubKey) {
    const ok = window.confirm(
      tr(
        `¿Revocar la llave «${key.name}»? Las aplicaciones que la usen perderán acceso de inmediato.`,
        `Revoke key "${key.name}"? Applications using it will lose access immediately.`,
      ),
    );
    if (!ok) return;
    setBusy(`revoke-${key.id}`);
    setFeedback(null);
    try {
      const result = await revokeKeyAction(hub.organizationSlug, key.id);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleConnectChannel(e: React.FormEvent) {
    e.preventDefault();
    const credentials =
      channelType === 'telegram'
        ? { botToken: telegramToken, chatId: telegramChatId }
        : channelType === 'instagram'
          ? { igUserId: instagramUserId, accessToken: instagramAccessToken }
          : newsletterCredentialsFrom(newsletterForm);
    setBusy('channel-connect');
    setFeedback(null);
    try {
      const result = await connectTenantChannelAction(hub.organizationSlug, {
        channel: channelType,
        accountName: channelAccountName,
        accountHandle: channelAccountHandle,
        credentials,
      });
      if (result.success) {
        setChannelAccountName('');
        setChannelAccountHandle('');
        setTelegramToken('');
        setTelegramChatId('');
        setNewsletterForm(EMPTY_NEWSLETTER_FORM);
        setInstagramUserId('');
        setInstagramAccessToken('');
      }
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleVerifyChannel(channel: DevHubChannel) {
    setBusy(`channel-verify-${channel.id}`);
    setFeedback(null);
    try {
      const result = await verifyTenantChannelAction(hub.organizationSlug, channel.id);
      setFeedback({
        tone: result.success ? 'ok' : 'error',
        text:
          result.message ??
          result.error ??
          tr('No se pudo verificar el canal.', 'Could not verify the channel.'),
      });
      // Refrescar siempre: si falló, el estado pudo pasar a NEEDS_REAUTH.
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  function clearRotationFields() {
    setRotateTelegramToken('');
    setRotateTelegramChatId('');
    setRotateNewsletterForm(EMPTY_NEWSLETTER_FORM);
    setRotateInstagramUserId('');
    setRotateInstagramAccessToken('');
  }

  async function handleRotateChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!rotationTarget) return;
    const channel = rotationTarget.channel;
    const credentials =
      channel === 'telegram'
        ? { botToken: rotateTelegramToken, chatId: rotateTelegramChatId }
        : channel === 'instagram'
          ? { igUserId: rotateInstagramUserId, accessToken: rotateInstagramAccessToken }
          : newsletterCredentialsFrom(rotateNewsletterForm);
    setBusy('channel-rotate');
    setFeedback(null);
    try {
      const result = await rotateTenantChannelAction(hub.organizationSlug, rotationTarget.id, {
        credentials,
      });
      if (result.success) {
        clearRotationFields();
        setRotationTarget(null);
      }
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleRevokeChannel(integrationId: string, label: string) {
    const ok = window.confirm(
      tr(
        `¿Revocar el canal «${label}»? Se destruye la credencial cifrada y deja de publicar.`,
        `Revoke channel "${label}"? The encrypted credential is destroyed and publishing stops.`,
      ),
    );
    if (!ok) return;
    setBusy(`channel-revoke-${integrationId}`);
    setFeedback(null);
    try {
      const result = await revokeTenantChannelAction(hub.organizationSlug, integrationId);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleCreateA2AAgent(e: React.FormEvent) {
    e.preventDefault();
    const ok = window.confirm(
      tr(
        `¿Crear y auto-aprobar el agente A2A «${agentIdInput.trim().toLowerCase()}» para ${hub.organizationSlug}? El secreto se mostrará una sola vez.`,
        `Create and self-approve the A2A agent "${agentIdInput.trim().toLowerCase()}" for ${hub.organizationSlug}? The secret will be shown once.`,
      ),
    );
    if (!ok) return;
    setBusy('a2a-create');
    setFeedback(null);
    try {
      const result = await createTenantA2AAgentAction(hub.organizationSlug, {
        agentId: agentIdInput,
        name: agentNameInput,
        walletAddress: agentWalletInput,
        capabilities: agentCaps,
        days: agentDaysInput,
      });
      if (result.success) {
        setAgentIdInput('');
        setAgentNameInput('');
        setAgentWalletInput('');
        setAgentDaysInput(hub.a2a.limits.maxDays);
      }
      handleResult(result, {
        title: tr('Secreto A2A creado', 'A2A secret created'),
        hint: tr(
          'Copia AGENT_SECRET ahora. No se volverá a mostrar. Configura AGENT_ID, AGENT_SECRET y PRIVATE_KEY en el servidor del agente; el tenant canónico es el indicado abajo.',
          'Copy AGENT_SECRET now. It will not be shown again. Set AGENT_ID, AGENT_SECRET and PRIVATE_KEY on the agent server; the canonical tenant is shown below.',
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleRotateA2ASecret(agentId: string) {
    const ok = window.confirm(
      tr(
        `¿Rotar el secreto del agente ${agentId}? El secreto anterior deja de funcionar de inmediato.`,
        `Rotate the secret for agent ${agentId}? The previous secret stops working immediately.`,
      ),
    );
    if (!ok) return;
    setBusy(`a2a-rotate-${agentId}`);
    setFeedback(null);
    try {
      const result = await rotateTenantA2AAgentSecretAction(hub.organizationSlug, agentId);
      handleResult(result, {
        title: tr('Secreto A2A rotado', 'A2A secret rotated'),
        hint: tr(
          'Copia el nuevo AGENT_SECRET ahora. El anterior ya no funciona.',
          'Copy the new AGENT_SECRET now. The previous one no longer works.',
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleRevokeA2AAgent(agentId: string) {
    const ok = window.confirm(
      tr(
        `¿Revocar el agente ${agentId}? Su siguiente petición A2A será rechazada.`,
        `Revoke agent ${agentId}? Its next A2A request will be rejected.`,
      ),
    );
    if (!ok) return;
    setBusy(`a2a-revoke-${agentId}`);
    setFeedback(null);
    try {
      const result = await revokeTenantA2AAgentAction(hub.organizationSlug, agentId);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  function toggleAgentCapability(capabilityId: string) {
    setAgentCaps((current) =>
      current.includes(capabilityId)
        ? current.filter((id) => id !== capabilityId)
        : [...current, capabilityId],
    );
  }

  async function handleRequestPlan(plan: 'starter' | 'growth') {
    const ok = window.confirm(
      tr(
        `¿Solicitar el plan ${planLabel(plan)}? El cargo del plan se actualizará en Plan y facturación y el entorno live se activa al verificar el pago.`,
        `Request the ${planLabel(plan)} plan? The plan charge will update in Plan & billing and live access activates after payment verification.`,
      ),
    );
    if (!ok) return;
    setBusy(`plan-${plan}`);
    setFeedback(null);
    try {
      const result = await requestPlanUpgradeAction(hub.organizationSlug, plan);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleActivateSandbox() {
    setBusy('sandbox');
    setFeedback(null);
    try {
      const result = await activateSandboxAction(hub.organizationSlug);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleEnsurePublicKey() {
    setBusy('public-key');
    setFeedback(null);
    try {
      const result = await ensurePublicKeyAction(hub.organizationSlug);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  async function handleActivateProduction() {
    const ok = window.confirm(
      tr(
        '¿Activar producción? Se emitirán llaves live (sk_live_/pk_live_) y el proyecto dejará de estar en simulación.',
        'Activate production? Live keys (sk_live_/pk_live_) will be issued and the project will leave simulation mode.',
      ),
    );
    if (!ok) return;
    setBusy('live');
    setFeedback(null);
    try {
      const result = await activateProductionAction(hub.organizationSlug);
      handleResult(result, {
        title: tr('Llave live creada', 'Live key created'),
        hint: tr(
          'Copia la llave secreta live ahora. No volverá a mostrarse.',
          'Copy the live secret key now. It will not be shown again.',
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveWebhook(rotateSecret: boolean) {
    if (!hub.activeEnvironment) return;
    if (rotateSecret) {
      const ok = window.confirm(
        tr(
          '¿Rotar el secreto HMAC? Debes actualizar la firma en tu servidor receptor de inmediato.',
          'Rotate the HMAC secret? You must update the signature in your receiver server immediately.',
        ),
      );
      if (!ok) return;
    }
    const action = rotateSecret ? 'webhook-rotate' : 'webhook-save';
    setBusy(action);
    setFeedback(null);
    try {
      const result = await configureWebhookAction(
        hub.organizationSlug,
        hub.activeEnvironment,
        urlInput,
        rotateSecret,
      );
      handleResult(result, {
        title: tr('Secreto HMAC generado', 'HMAC secret generated'),
        hint: tr(
          'Copia este secreto ahora. Lo necesitas para verificar la cabecera x-core-signature; no volverá a mostrarse.',
          'Copy this secret now. You need it to verify the x-core-signature header; it will not be shown again.',
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleTestWebhook() {
    setBusy('webhook-test');
    setFeedback(null);
    try {
      const result = await testWebhookAction(hub.organizationSlug, hub.activeEnvironment);
      handleResult(result);
    } finally {
      setBusy(null);
    }
  }

  const envSnippet = `# ${tr('Variables para tu backend (servidor)', 'Backend environment variables (server)')}
PANDORAS_API_KEY=sk_${entitlement.canUseLive && !hub.isSimulationMode ? 'live' : 'test'}_<tu_llave>
PANDORAS_BASE_URL=https://dash.pandoras.finance
PANDORAS_TENANT=${hub.organizationSlug}
PANDORAS_PROJECT_ID=${hub.projectId}`;

  return (
    <div className="space-y-6 min-w-0">
      {/* Package status */}
      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500">
              {tr('Paquete DEV_ACCESS', 'DEV_ACCESS package')}
            </p>
            {entitlement.active ? (
              <>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {tr('Plan activo', 'Active plan')}: {plan}
                  <span className="font-normal text-zinc-500">{rawPlanNote}</span>
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {hub.isSimulationMode
                    ? tr(
                        'Entorno actual: simulación / sandbox.',
                        'Current environment: simulation / sandbox.',
                      )
                    : tr('Entorno actual: producción / live.', 'Current environment: production / live.')}{' '}
                  {entitlement.canUseLive
                    ? hub.isSimulationMode && !hub.canManagePackage
                      ? tr(
                          'La activación de producción requiere al owner de la organización.',
                          'Production activation requires the organization owner.',
                        )
                      : tr('Puedes emitir llaves live.', 'You can issue live keys.')
                    : tr(
                        'Las llaves live requieren un plan comercial Starter/Growth/Enterprise.',
                        'Live keys require a commercial Starter/Growth/Enterprise plan.',
                      )}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {pendingPlan
                    ? tr(`Plan ${planLabel(pendingPlan)} pendiente de pago`, `${planLabel(pendingPlan)} plan pending payment`)
                    : tr('El paquete Developer no está activo', 'The Developer package is not active')}
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-400">
                  {pendingPlan
                    ? tr(
                        'El plan se activa automáticamente cuando el pago on-chain del plan mensual se verifica. El entorno live permanece bloqueado hasta entonces.',
                        'The plan activates automatically once the monthly plan on-chain payment is verified. Live access stays locked until then.',
                      )
                    : entitlement.installed
                      ? tr(
                          `Estado del paquete: ${entitlement.status}. Contacta a Pandora’s para reactivarlo.`,
                          `Package status: ${entitlement.status}. Contact Pandora’s to reactivate it.`,
                        )
                      : tr(
                          'Activa DEV_ACCESS en sandbox para obtener llaves de prueba, webhooks, logs y consumo. Para producción se ofrece plan comercial Starter ($99/mes) o Growth ($199/mes); Enterprise se pacta con el equipo.',
                          'Activate DEV_ACCESS in sandbox to get test keys, webhooks, logs and usage. Production is available via Starter ($99/mo) or Growth ($199/mo); Enterprise is agreed with the team.',
                        )}
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {entitlement.active ? (
              <>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  {entitlement.status}
                </span>
                {entitlement.canUseLive && hub.isSimulationMode && hub.canManagePackage && (
                  <button
                    type="button"
                    onClick={handleActivateProduction}
                    disabled={busy === 'live'}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                  >
                    {busy === 'live'
                      ? tr('Activando…', 'Activating…')
                      : tr('Activar producción', 'Activate production')}
                  </button>
                )}
              </>
            ) : !entitlement.installed && hub.canManagePackage ? (
              <button
                type="button"
                onClick={handleActivateSandbox}
                disabled={busy === 'sandbox'}
                className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
              >
                {busy === 'sandbox'
                  ? tr('Activando…', 'Activating…')
                  : tr('Activar sandbox (gratis)', 'Activate sandbox (free)')}
              </button>
            ) : !entitlement.installed ? (
              <span className="text-xs text-zinc-500">
                {tr(
                  'Sólo el owner de la organización puede activar el paquete.',
                  'Only the organization owner can activate the package.',
                )}
              </span>
            ) : null}
          </div>
        </div>
        {entitlement.active && (
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.entries(entitlement.capabilities).map(([capability, enabled]) => (
              <span
                key={capability}
                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                  enabled
                    ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300'
                    : 'border-white/10 bg-white/[0.02] text-zinc-600 line-through'
                }`}
              >
                {capability}
              </span>
            ))}
          </div>
        )}
        {pendingPlan && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="text-xs text-amber-200">
              {tr(
                `Pago pendiente: plan ${planLabel(pendingPlan)}. El cargo mensual ya refleja el plan destino; al verificarse el pago se activan sus capacidades.`,
                `Pending payment: ${planLabel(pendingPlan)} plan. The monthly charge already reflects the target plan; its capabilities activate once payment is verified.`,
              )}
            </p>
            <Link
              href={`/portal/${hub.organizationSlug}/billing`}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
            >
              {tr('Pagar plan', 'Pay plan')} →
            </Link>
          </div>
        )}
        {hub.canManagePackage && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              {tr('Planes comerciales self-serve', 'Self-serve commercial plans')}
            </span>
            {availableSelfServePlans.map((target) => (
              <button
                key={target}
                type="button"
                onClick={() => handleRequestPlan(target)}
                disabled={busy === `plan-${target}`}
                className="min-h-[40px] rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/20 disabled:opacity-40"
              >
                {busy === `plan-${target}`
                  ? tr('Solicitando…', 'Requesting…')
                  : tr(
                      `Contratar ${planLabel(target)} · $${target === 'starter' ? '99' : '199'}/mes`,
                      `Get ${planLabel(target)} · $${target === 'starter' ? '99' : '199'}/mo`,
                    )}
              </button>
            ))}
            {availableSelfServePlans.length === 0 && !pendingPlan && (
              <span className="text-xs text-zinc-500">
                {entitlement.plan === 'enterprise'
                  ? tr('Plan Enterprise activo.', 'Enterprise plan active.')
                  : tr(
                      'Plan máximo self-serve activo. Enterprise se pacta con el equipo.',
                      'Maximum self-serve plan active. Enterprise is agreed with the team.',
                    )}
              </span>
            )}
            {pendingPlan && (
              <span className="text-[11px] text-zinc-500">
                {tr(
                  'El pago cubre 30 días del plan nuevo; no hay prorrateo.',
                  'Payment covers 30 days of the new plan; no proration.',
                )}
              </span>
            )}
          </div>
        )}
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.tone === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {feedback.tone === 'error' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="break-words">{feedback.text}</span>
        </div>
      )}

      {entitlement.active && (
        <>
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2">
            {(
              [
                { id: 'KEYS', label: tr('Llaves de API', 'API Keys'), icon: Key },
                { id: 'WEBHOOKS', label: 'Webhooks', icon: Webhook },
                { id: 'CHANNELS', label: tr('Canales', 'Channels'), icon: Globe },
                { id: 'LOGS', label: tr('Logs y consumo', 'Logs & usage'), icon: Activity },
                { id: 'AGENT', label: tr('Conectar', 'Connect'), icon: Bot },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon size={16} /> {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'KEYS' && (
            <div className="space-y-6">
              {hub.errors.keys && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                  UNAVAILABLE · {hub.errors.keys}
                </div>
              )}

              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {tr('Llave pública de intake web', 'Web intake public key')}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {tr(
                        'Segura para el frontend. Se usa en el snippet de captura de leads.',
                        'Safe for the frontend. Used by the lead capture snippet.',
                      )}
                    </p>
                  </div>
                  {hub.publicKey ? (
                    <CopyButton text={hub.publicKey} />
                  ) : (
                    <button
                      type="button"
                      onClick={handleEnsurePublicKey}
                      disabled={busy === 'public-key'}
                      className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-40"
                    >
                      {busy === 'public-key'
                        ? tr('Generando…', 'Generating…')
                        : tr('Generar llave pública', 'Generate public key')}
                    </button>
                  )}
                </div>
                {hub.publicKey ? (
                  <input
                    readOnly
                    aria-label={tr('Llave pública', 'Public key')}
                    value={hub.publicKey}
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-zinc-200"
                  />
                ) : (
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'Aún no se ha generado la llave pública de intake para este entorno.',
                      'The web intake public key has not been generated for this environment yet.',
                    )}
                  </p>
                )}
                {hub.errors.publicKey && (
                  <p className="font-mono text-[11px] text-amber-300">
                    {tr('Aviso', 'Notice')}: {hub.errors.publicKey}
                  </p>
                )}
              </section>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3 min-w-0">
                <div className="space-y-4 md:col-span-2 min-w-0">
                  {activeKeys.length === 0 ? (
                    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-8 text-center">
                      <Key className="mx-auto mb-4 h-10 w-10 text-zinc-600" />
                      <p className="text-sm text-zinc-400">
                        {tr(
                          'No hay llaves activas. Crea una llave secreta para integrar tu backend.',
                          'No active keys. Create a secret key to integrate your backend.',
                        )}
                      </p>
                    </div>
                  ) : (
                    activeKeys.map((key) => (
                      <div
                        key={key.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="break-words text-sm font-medium text-white">{key.name}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                                key.keyType === 'public'
                                  ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              }`}
                            >
                              {key.keyType === 'public'
                                ? tr('Pública', 'Public')
                                : tr('Secreta', 'Secret')}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                              {key.environment === 'production' ? 'Live' : 'Test'}
                            </span>
                          </div>
                          <p className="mt-1 break-all font-mono text-[11px] text-zinc-500">
                            {key.keyFingerprint} · {tr('Creada', 'Created')} {formatDate(key.createdAt)}
                            {key.lastUsedAt
                              ? ` · ${tr('Último uso', 'Last used')} ${formatDate(key.lastUsedAt)}`
                              : ''}
                          </p>
                          {key.permissions.length > 0 && (
                            <p className="mt-1 font-mono text-[10px] text-zinc-600">
                              {key.permissions.join(' · ')}
                            </p>
                          )}
                        </div>
                        {key.keyType === 'secret' && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(key)}
                            disabled={busy === `revoke-${key.id}`}
                            aria-label={`${tr('Revocar llave', 'Revoke key')} ${key.name}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center self-end rounded-lg border border-rose-500/20 bg-rose-500/5 p-2 text-rose-300 hover:bg-rose-500/15 disabled:opacity-40 sm:self-center"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))
                  )}

                  {revokedKeys.length > 0 && (
                    <details className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                      <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 hover:text-zinc-300">
                        {tr('Llaves revocadas', 'Revoked keys')} ({revokedKeys.length})
                      </summary>
                      <ul className="mt-3 space-y-2">
                        {revokedKeys.map((key) => (
                          <li key={key.id} className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                            <span className="text-zinc-400">{key.name}</span>
                            <span className="font-mono">{key.keyFingerprint}</span>
                            <span>{key.environment}</span>
                            <span>
                              {tr('revocada', 'revoked')} {formatDate(key.revokedAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>

                <div className="min-w-0">
                  <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                    <h3 className="text-sm font-semibold text-white">
                      {tr('Generar llave secreta', 'Generate secret key')}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-400">
                      {tr(
                        'Se muestra una sola vez. Úsala sólo en el servidor.',
                        'Shown once. Use it server-side only.',
                      )}
                    </p>
                    <form onSubmit={handleGenerateKey} className="mt-4 space-y-3">
                      <div>
                        <label htmlFor="developer-key-name" className="mb-1 block text-xs text-zinc-400">
                          {tr('Nombre de la llave', 'Key name')}
                        </label>
                        <input
                          id="developer-key-name"
                          required
                          minLength={2}
                          maxLength={80}
                          value={keyName}
                          onChange={(e) => setKeyName(e.target.value)}
                          placeholder={tr('ej. Backend de App Móvil', 'e.g. Mobile App Backend')}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50"
                        />
                      </div>
                      <div>
                        <label htmlFor="developer-key-environment" className="mb-1 block text-xs text-zinc-400">
                          {tr('Entorno', 'Environment')}
                        </label>
                        <select
                          id="developer-key-environment"
                          value={keyEnv}
                          onChange={(e) => setKeyEnv(e.target.value as DevHubEnvironment)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-violet-500/50"
                        >
                          <option value="staging">{tr('Staging (pruebas)', 'Staging (test)')}</option>
                          <option
                            value="production"
                            disabled={
                              !entitlement.canUseLive ||
                              (hub.isSimulationMode && !hub.canManagePackage)
                            }
                          >
                            {tr('Producción (live)', 'Production (live)')}
                            {!entitlement.canUseLive
                              ? tr(' · requiere plan comercial', ' · commercial plan required')
                              : hub.isSimulationMode && !hub.canManagePackage
                                ? tr(' · requiere owner', ' · owner required')
                                : ''}
                          </option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={busy === 'generate' || keyName.trim().length < 2}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-medium text-black transition-colors hover:bg-zinc-200 disabled:opacity-50"
                      >
                        <Plus size={16} />
                        {busy === 'generate'
                          ? tr('Generando…', 'Generating…')
                          : tr('Crear llave de API', 'Create API key')}
                      </button>
                    </form>
                  </section>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'WEBHOOKS' && (
            <div className="space-y-4">
              {entitlement.capabilities.webhooks === false ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-sm text-zinc-400">
                  {tr(
                    'Los webhooks no están incluidos en el plan actual.',
                    'Webhooks are not included in the current plan.',
                  )}
                </div>
              ) : !activeSecretInEnv ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 space-y-3">
                  <p className="text-sm text-zinc-300">
                    {tr(
                      `Necesitas una llave secreta activa en ${hub.activeEnvironment === 'production' ? 'producción' : 'staging'} para configurar webhooks.`,
                      `You need an active secret key in ${hub.activeEnvironment === 'production' ? 'production' : 'staging'} to configure webhooks.`,
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('KEYS')}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-200 hover:bg-white/10"
                  >
                    {tr('Ir a llaves de API', 'Go to API keys')}
                  </button>
                </div>
              ) : (
                <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {tr('Endpoint receptor de webhooks', 'Webhook receiver endpoint')}
                      </h3>
                      <p className="text-xs text-zinc-400">
                        {tr(
                          'Los eventos se firman con HMAC-SHA256 y se envían a esta URL.',
                          'Events are signed with HMAC-SHA256 and delivered to this URL.',
                        )}
                      </p>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                      {hub.activeEnvironment === 'production' ? 'Live' : 'Test'} · {hub.activeEnvironment}
                    </span>
                  </div>

                  {hub.errors.webhook && (
                    <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                      UNAVAILABLE · {hub.errors.webhook}
                    </div>
                  )}

                  <div>
                    <label htmlFor="developer-webhook-url" className="mb-1 block text-xs text-zinc-400">
                      {tr('URL de destino (https)', 'Destination URL (https)')}
                    </label>
                    <input
                      id="developer-webhook-url"
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://tu-servidor.com/webhooks/pandoras"
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                    />
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {tr(
                        'Sólo HTTPS en producción; no se permiten IPs privadas ni metadata (Anti-SSRF).',
                        'HTTPS only in production; private IPs and metadata are blocked (Anti-SSRF).',
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveWebhook(false)}
                      disabled={busy === 'webhook-save'}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                    >
                      {busy === 'webhook-save'
                        ? tr('Guardando…', 'Saving…')
                        : tr('Guardar URL', 'Save URL')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveWebhook(true)}
                      disabled={busy === 'webhook-rotate'}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 disabled:opacity-40"
                    >
                      <RefreshCw size={14} />
                      {busy === 'webhook-rotate'
                        ? tr('Rotando…', 'Rotating…')
                        : tr('Rotar secreto HMAC', 'Rotate HMAC secret')}
                    </button>
                    <button
                      type="button"
                      onClick={handleTestWebhook}
                      disabled={busy === 'webhook-test'}
                      className="inline-flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 hover:bg-sky-500/20 disabled:opacity-40"
                    >
                      <ShieldCheck size={14} />
                      {busy === 'webhook-test'
                        ? tr('Probando…', 'Testing…')
                        : tr('Enviar ping firmado', 'Send signed ping')}
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-black/30 p-4 text-[11px] leading-relaxed text-zinc-400">
                    <p className="font-mono uppercase tracking-widest text-zinc-500">
                      {tr('Verificación de firma', 'Signature verification')}
                    </p>
                    <pre className="mt-2 overflow-x-auto text-[11px] text-zinc-300"><code>{`x-core-signature: sha256=HMAC_SHA256(<whsec_...>, rawRequestBody)
x-core-event-id: <uuid>
x-core-version: v1
x-core-timestamp: <unix_seconds>`}</code></pre>
                    <p className="mt-2">
                      {tr(
                        'Compara la firma en tiempo constante sobre el cuerpo crudo; no sobre JSON re-serializado.',
                        'Compare the signature in constant time over the raw body, not re-serialized JSON.',
                      )}
                    </p>
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'CHANNELS' && (
            <div className="space-y-5">
              {hub.errors.channels && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                  UNAVAILABLE · {hub.errors.channels}
                </div>
              )}
              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {tr('Canales sociales del tenant', 'Tenant social channels')}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {tr(
                      'Conecta canales propios con credenciales cifradas en el vault (AES-256-GCM con AAD del tenant). El secreto nunca vuelve al navegador; sólo se muestra el fingerprint. Si el proveedor rechaza el token, el canal pasa a NEEDS_REAUTH y debes rotar la credencial para reconectar. Voz sigue con Whisper (sin cambios); X queda pendiente de OAuth.',
                      'Connect your own channels with credentials encrypted in the vault (AES-256-GCM with tenant AAD). Secrets never return to the browser; only the fingerprint is shown. If the provider rejects the token, the channel moves to NEEDS_REAUTH and you must rotate the credential to reconnect. Voice stays on Whisper (unchanged); X is pending OAuth.',
                    )}
                  </p>
                </div>

                {hub.channels.channels.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    {tr('Aún no hay canales conectados.', 'No channels connected yet.')}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {hub.channels.channels.map((channel) => {
                      const meta = CHANNEL_STATUS_META[channel.status] ?? {
                        es: channel.status,
                        en: channel.status,
                        className: 'border-white/10 bg-white/[0.03] text-zinc-300',
                      };
                      const rotateDisabled = busy !== null || channel.channel === 'x';
                      return (
                        <div
                          key={channel.id}
                          className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-3"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-white">{channel.accountName}</span>
                                <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                                  {channel.channel}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${meta.className}`}
                                >
                                  {tr(meta.es, meta.en)}
                                </span>
                              </div>
                              <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">
                                {channel.accountHandle} · {tr('fingerprint', 'fingerprint')}{' '}
                                {channel.credentialFingerprint ?? '—'} · {tr('verificado', 'verified')}{' '}
                                {formatDate(channel.lastVerifiedAt)}
                              </p>
                              <p className="mt-1 font-mono text-[10px] text-zinc-600">
                                {channel.supportedCapabilities.join(' · ')}
                              </p>
                              {channel.status === 'NEEDS_REAUTH' && (
                                <p className="mt-2 text-[11px] text-rose-200">
                                  {tr(
                                    'El proveedor rechazó la credencial (token vencido o revocado). Rota la credencial para reconectar el canal.',
                                    'The provider rejected the credential (expired or revoked token). Rotate the credential to reconnect the channel.',
                                  )}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                              <button
                                type="button"
                                onClick={() => handleVerifyChannel(channel)}
                                disabled={busy === `channel-verify-${channel.id}` || channel.channel === 'x'}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300 hover:bg-emerald-500/15 disabled:opacity-40"
                              >
                                <RefreshCw
                                  size={13}
                                  className={busy === `channel-verify-${channel.id}` ? 'animate-spin' : ''}
                                />
                                {tr('Verificar', 'Verify')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  clearRotationFields();
                                  setRotationTarget(rotationTarget?.id === channel.id ? null : channel);
                                  setFeedback(null);
                                }}
                                disabled={rotateDisabled}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                              >
                                <Key size={13} />
                                {tr('Rotar', 'Rotate')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevokeChannel(channel.id, `${channel.channel} ${channel.accountHandle}`)}
                                disabled={busy === `channel-revoke-${channel.id}`}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/15 disabled:opacity-40"
                              >
                                <Trash2 size={13} />
                                {tr('Revocar', 'Revoke')}
                              </button>
                            </div>
                          </div>

                          {rotationTarget?.id === channel.id && (
                            <form
                              onSubmit={handleRotateChannel}
                              className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-4"
                            >
                              <div>
                                <p className="text-xs font-semibold text-amber-200">
                                  {tr('Rotar credencial', 'Rotate credential')}
                                </p>
                                <p className="mt-1 text-[11px] text-zinc-400">
                                  {tr(
                                    'Se verifica contra el proveedor antes de guardar. Al confirmar, la credencial anterior se revoca y destruye criptográficamente y la nueva queda activa.',
                                    'It is verified against the provider before saving. On confirm, the previous credential is revoked and cryptographically shredded and the new one becomes active.',
                                  )}
                                </p>
                              </div>
                              <div className="grid gap-3 sm:grid-cols-2">
                                {channel.channel === 'telegram' && (
                                  <>
                                    <div>
                                      <label htmlFor={`rotate-tg-token-${channel.id}`} className="mb-1 block text-xs text-zinc-400">
                                        {tr('Nuevo bot token', 'New bot token')}
                                      </label>
                                      <input
                                        id={`rotate-tg-token-${channel.id}`}
                                        required
                                        type="password"
                                        value={rotateTelegramToken}
                                        onChange={(e) => setRotateTelegramToken(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400/50"
                                      />
                                    </div>
                                    <div>
                                      <label htmlFor={`rotate-tg-chat-${channel.id}`} className="mb-1 block text-xs text-zinc-400">
                                        {tr('Chat ID', 'Chat ID')}
                                      </label>
                                      <input
                                        id={`rotate-tg-chat-${channel.id}`}
                                        required
                                        value={rotateTelegramChatId}
                                        onChange={(e) => setRotateTelegramChatId(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400/50"
                                      />
                                    </div>
                                  </>
                                )}
                                {channel.channel === 'newsletter' && (
                                  <NewsletterCredentialFields
                                    idPrefix={`rotate-news-${channel.id}`}
                                    value={rotateNewsletterForm}
                                    onChange={(patch) =>
                                      setRotateNewsletterForm((prev) => ({ ...prev, ...patch }))
                                    }
                                    tr={tr}
                                  />
                                )}
                                {channel.channel === 'instagram' && (
                                  <>
                                    <div>
                                      <label htmlFor={`rotate-ig-user-${channel.id}`} className="mb-1 block text-xs text-zinc-400">
                                        {tr('Instagram user ID', 'Instagram user ID')}
                                      </label>
                                      <input
                                        id={`rotate-ig-user-${channel.id}`}
                                        required
                                        value={rotateInstagramUserId}
                                        onChange={(e) => setRotateInstagramUserId(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400/50"
                                      />
                                    </div>
                                    <div>
                                      <label htmlFor={`rotate-ig-token-${channel.id}`} className="mb-1 block text-xs text-zinc-400">
                                        {tr('Nuevo access token', 'New access token')}
                                      </label>
                                      <input
                                        id={`rotate-ig-token-${channel.id}`}
                                        required
                                        type="password"
                                        value={rotateInstagramAccessToken}
                                        onChange={(e) => setRotateInstagramAccessToken(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-400/50"
                                      />
                                    </div>
                                  </>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={busy === 'channel-rotate'}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-40"
                                >
                                  <Key size={13} />
                                  {busy === 'channel-rotate'
                                    ? tr('Verificando y rotando…', 'Verifying & rotating…')
                                    : tr('Verificar y rotar', 'Verify & rotate')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRotationTarget(null);
                                    clearRotationFields();
                                  }}
                                  disabled={busy === 'channel-rotate'}
                                  className="inline-flex min-h-[40px] items-center rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40"
                                >
                                  {tr('Cancelar', 'Cancel')}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <form
                onSubmit={handleConnectChannel}
                className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.02] p-5"
              >
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {tr('Conectar canal', 'Connect channel')}
                  </h3>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {tr(
                      'Telegram e Instagram se verifican contra el proveedor antes de guardar; Newsletter valida la API key contra Resend o el handshake+AUTH real si conectas por SMTP. Si ya hay un canal activo del mismo tipo, conectar de nuevo lo reemplaza de forma atómica. X requiere OAuth (pendiente).',
                      'Telegram and Instagram are verified against the provider before saving; Newsletter validates the Resend API key or performs a real handshake+AUTH if you connect via SMTP. If the same channel type is already active, connecting again replaces it atomically. X requires OAuth (pending).',
                    )}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="channel-type" className="mb-1 block text-xs text-zinc-400">
                      {tr('Canal', 'Channel')}
                    </label>
                    <select
                      id="channel-type"
                      value={channelType}
                      onChange={(e) => setChannelType(e.target.value as 'telegram' | 'newsletter' | 'instagram')}
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-violet-500/50"
                    >
                      <option value="telegram">Telegram</option>
                      <option value="newsletter">Newsletter</option>
                      <option value="instagram">Instagram</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="channel-account-name" className="mb-1 block text-xs text-zinc-400">
                      {tr('Nombre de la cuenta', 'Account name')}
                    </label>
                    <input
                      id="channel-account-name"
                      required
                      value={channelAccountName}
                      onChange={(e) => setChannelAccountName(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-violet-500/50"
                    />
                  </div>
                  <div>
                    <label htmlFor="channel-account-handle" className="mb-1 block text-xs text-zinc-400">
                      {tr('Handle', 'Handle')}
                    </label>
                    <input
                      id="channel-account-handle"
                      required
                      value={channelAccountHandle}
                      onChange={(e) => setChannelAccountHandle(e.target.value)}
                      placeholder="@cuenta"
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-violet-500/50"
                    />
                  </div>
                  {channelType === 'telegram' && (
                    <>
                      <div>
                        <label htmlFor="channel-telegram-token" className="mb-1 block text-xs text-zinc-400">
                          Bot token
                        </label>
                        <input
                          id="channel-telegram-token"
                          required
                          type="password"
                          value={telegramToken}
                          onChange={(e) => setTelegramToken(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                        />
                      </div>
                      <div>
                        <label htmlFor="channel-telegram-chat" className="mb-1 block text-xs text-zinc-400">
                          Chat ID
                        </label>
                        <input
                          id="channel-telegram-chat"
                          required
                          value={telegramChatId}
                          onChange={(e) => setTelegramChatId(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                        />
                      </div>
                    </>
                  )}
                  {channelType === 'newsletter' && (
                    <NewsletterCredentialFields
                      idPrefix="channel-newsletter"
                      value={newsletterForm}
                      onChange={(patch) => setNewsletterForm((prev) => ({ ...prev, ...patch }))}
                      tr={tr}
                    />
                  )}
                  {channelType === 'instagram' && (
                    <>
                      <div>
                        <label htmlFor="channel-ig-user" className="mb-1 block text-xs text-zinc-400">
                          Instagram user ID
                        </label>
                        <input
                          id="channel-ig-user"
                          required
                          value={instagramUserId}
                          onChange={(e) => setInstagramUserId(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                        />
                      </div>
                      <div>
                        <label htmlFor="channel-ig-token" className="mb-1 block text-xs text-zinc-400">
                          Access token
                        </label>
                        <input
                          id="channel-ig-token"
                          required
                          type="password"
                          value={instagramAccessToken}
                          onChange={(e) => setInstagramAccessToken(e.target.value)}
                          className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                        />
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy === 'channel-connect'}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  <Plus size={14} />
                  {busy === 'channel-connect'
                    ? tr('Verificando y guardando…', 'Verifying & saving…')
                    : tr('Conectar y cifrar credenciales', 'Connect & encrypt credentials')}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'LOGS' && (
            <div className="space-y-5">
              {hub.errors.usage && (
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                  UNAVAILABLE · {hub.errors.usage}
                </div>
              )}
              {hub.usage ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                      {tr('Plan efectivo', 'Effective plan')}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {planLabel(String(hub.usage.plan))}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {hub.usage.environment} · {plan}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                      {tr('Eventos del mes', 'Monthly events')}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {hub.usage.monthlyEvents.used.toLocaleString()}
                      <span className="text-sm font-normal text-zinc-400">
                        {' '}
                        /{' '}
                        {hub.usage.monthlyEvents.limit < 0
                          ? '∞'
                          : hub.usage.monthlyEvents.limit.toLocaleString()}
                      </span>
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {tr('Reinicia', 'Resets')} {formatDate(hub.usage.monthlyEvents.resetDate)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                      {tr('Rate limit (minuto)', 'Rate limit (minute)')}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {hub.usage.rateLimit.used.toLocaleString()}
                      <span className="text-sm font-normal text-zinc-400">
                        {' '}
                        / {hub.usage.rateLimit.limit.toLocaleString()}
                      </span>
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {tr('Restante', 'Remaining')}: {hub.usage.rateLimit.remaining.toLocaleString()}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-sm text-zinc-400">
                  {tr(
                    `Sin llave secreta activa en ${hub.activeEnvironment}; no hay métricas de consumo para mostrar.`,
                    `No active secret key in ${hub.activeEnvironment}; there are no usage metrics to show.`,
                  )}
                </div>
              )}

              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    {tr('Entregas recientes', 'Recent deliveries')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => router.refresh()}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                  >
                    <RefreshCw size={13} /> {tr('Actualizar', 'Refresh')}
                  </button>
                </div>
                {hub.errors.logs && (
                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                    UNAVAILABLE · {hub.errors.logs}
                  </div>
                )}
                {hub.logs.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'Sin entregas registradas todavía. Envía un ping firmado desde Webhooks para probar la conectividad.',
                      'No deliveries recorded yet. Send a signed ping from Webhooks to test connectivity.',
                    )}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left">
                      <thead className="bg-white/[0.03] font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                        <tr>
                          <th className="px-3 py-2">{tr('Evento', 'Event')}</th>
                          <th className="px-3 py-2">{tr('Estado', 'Status')}</th>
                          <th className="px-3 py-2">{tr('Intentos', 'Attempts')}</th>
                          <th className="px-3 py-2">{tr('Llave', 'Key')}</th>
                          <th className="px-3 py-2">{tr('Entorno', 'Env')}</th>
                          <th className="px-3 py-2">{tr('Creado', 'Created')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {hub.logs.map((log) => (
                          <tr key={log.id} className="text-[11px] text-zinc-300">
                            <td className="px-3 py-2 font-mono text-[10px] text-zinc-200">{log.event}</td>
                            <td className="px-3 py-2">
                              <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${statusTone(log.status)}`}>
                                {log.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono">{log.attempts}</td>
                            <td className="max-w-[180px] truncate px-3 py-2 text-zinc-400">{log.clientName}</td>
                            <td className="px-3 py-2 font-mono text-[10px] text-zinc-500">{log.environment}</td>
                            <td className="whitespace-nowrap px-3 py-2 font-mono text-[10px] text-zinc-500">
                              {formatDate(log.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'AGENT' && (
            <div className="space-y-5">
              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {tr('Conectar tu agente o backend', 'Connect your agent or backend')}
                  </h3>
                  <p className="mt-1 max-w-3xl text-xs leading-relaxed text-zinc-400">
                    {tr(
                      'Tu agente usa la llave secreta desde su servidor: llama a la API y recibe eventos en el webhook. La identidad de agente A2A se activa por plan Enterprise y aprovisionamiento asistido; no se crea un agente interno de Nexus desde este hub.',
                      'Your agent uses the secret key from its server: it calls the API and receives events via webhook. A2A agent identity requires the Enterprise plan and assisted provisioning; this hub does not create internal Nexus agents.',
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                      {tr('Variables de entorno', 'Environment variables')}
                    </span>
                    <CopyButton text={envSnippet} />
                  </div>
                  <pre className="overflow-x-auto text-[11px] leading-relaxed text-emerald-300"><code>{envSnippet}</code></pre>
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {tr('Snippet de captura web (widget)', 'Web intake snippet (widget)')}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {tr(
                        'Usa la llave pública; no expongas la llave secreta en el navegador.',
                        'Uses the public key; never expose the secret key in the browser.',
                      )}
                    </p>
                  </div>
                  {hub.widgetSnippet && <CopyButton text={hub.widgetSnippet} />}
                </div>
                {hub.widgetSnippet ? (
                  <pre className="overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-4 text-[11px] leading-relaxed text-zinc-300"><code>{hub.widgetSnippet}</code></pre>
                ) : (
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'Genera la llave pública en la pestaña Llaves de API para obtener el snippet.',
                      'Generate the public key in the API Keys tab to get the snippet.',
                    )}
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {tr('Agentes A2A de tu organización', 'Your organization A2A agents')}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {tr(
                        'Identidad propia (agentId + wallet + secreto HMAC) para que tu IA hable por POST /api/v1/a2a/messages con scope estricto de tu tenant. El owner auto-aprueba; no se crean agentes internos de Pandora’s.',
                        'Own identity (agentId + wallet + HMAC secret) so your AI can call POST /api/v1/a2a/messages with strict tenant scope. The owner self-approves; no internal Pandora’s agents are created.',
                      )}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${
                      hub.a2a.enabled
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-white/10 bg-white/[0.02] text-zinc-500'
                    }`}
                  >
                    {hub.a2a.enabled
                      ? tr('Habilitado (Enterprise)', 'Enabled (Enterprise)')
                      : tr('Requiere Enterprise', 'Requires Enterprise')}
                  </span>
                </div>

                {hub.errors.a2a && (
                  <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 font-mono text-xs text-rose-200">
                    UNAVAILABLE · {hub.errors.a2a}
                  </div>
                )}

                {!hub.a2a.enabled ? (
                  <p className="text-xs leading-relaxed text-zinc-400">
                    {tr(
                      'La identidad A2A de agentes para tenants está incluida en el plan Enterprise. Puedes integrar tu agente hoy con llaves de API y webhooks; al activar Enterprise aparecerá aquí el alta self-serve.',
                      'Tenant A2A agent identity is included in the Enterprise plan. You can integrate your agent today with API keys and webhooks; once Enterprise is active, self-serve provisioning appears here.',
                    )}
                  </p>
                ) : (
                  <>
                    <p className="font-mono text-[10px] text-zinc-500">
                      {tr('Tenant canónico', 'Canonical tenant')}: <span className="text-zinc-300">{hub.a2a.canonicalOrgId}</span> ·{' '}
                      {tr('Límite', 'Limit')}: {hub.a2a.agents.length}/{hub.a2a.limits.maxAgents}{' '}
                      {tr('agentes activos', 'active agents')} · {hub.a2a.limits.perHour} req/h ·{' '}
                      {hub.a2a.limits.perDay} req/d · {tr('caducidad máx.', 'max expiry')}{' '}
                      {hub.a2a.limits.maxDays} {tr('días', 'days')}
                    </p>

                    {hub.a2a.agents.length > 0 && (
                      <div className="space-y-3">
                        {hub.a2a.agents.map((agent) => (
                          <div
                            key={agent.agentId}
                            className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-white">{agent.name}</span>
                                  <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[9px] text-zinc-300">
                                    {agent.agentId}
                                  </span>
                                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] uppercase text-emerald-300">
                                    {tr('Activo', 'Active')}
                                  </span>
                                </div>
                                <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">
                                  {tr('Wallet', 'Wallet')}: {agent.walletAddress ?? '—'} ·{' '}
                                  {tr('Creado', 'Created')} {formatDate(agent.createdAt)}
                                  {agent.expiresAt
                                    ? ` · ${tr('Expira', 'Expires')} ${formatDate(agent.expiresAt)}`
                                    : ''}
                                </p>
                                <p className="mt-1 font-mono text-[10px] text-zinc-600">
                                  {agent.capabilities.join(' · ')}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRotateA2ASecret(agent.agentId)}
                                  disabled={busy === `a2a-rotate-${agent.agentId}`}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.03] px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 disabled:opacity-40"
                                >
                                  <RefreshCw size={13} />
                                  {tr('Rotar secreto', 'Rotate secret')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRevokeA2AAgent(agent.agentId)}
                                  disabled={busy === `a2a-revoke-${agent.agentId}`}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/15 disabled:opacity-40"
                                >
                                  <Trash2 size={13} />
                                  {tr('Revocar', 'Revoke')}
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {hub.canManagePackage ? (
                      <form
                        onSubmit={handleCreateA2AAgent}
                        className="space-y-4 rounded-xl border border-white/10 bg-black/30 p-4"
                      >
                        <div>
                          <h4 className="text-sm font-semibold text-white">
                            {tr('Crear agente A2A (auto-aprobado por owner)', 'Create A2A agent (owner self-approved)')}
                          </h4>
                          <p className="mt-1 text-[11px] text-zinc-500">
                            {tr(
                              'El agente queda limitado a tu tenant; no incluye la capability elevada hermes.knowledge.grant ni permisos de administración de plataforma.',
                              'The agent is scoped to your tenant; it excludes the elevated hermes.knowledge.grant capability and platform administration permissions.',
                            )}
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label htmlFor="a2a-agent-id" className="mb-1 block text-xs text-zinc-400">
                              {tr('agentId', 'agentId')}
                            </label>
                            <input
                              id="a2a-agent-id"
                              required
                              value={agentIdInput}
                              onChange={(e) => setAgentIdInput(e.target.value)}
                              placeholder="mi-agente-01"
                              pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,63}"
                              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                            />
                          </div>
                          <div>
                            <label htmlFor="a2a-agent-name" className="mb-1 block text-xs text-zinc-400">
                              {tr('Nombre', 'Name')}
                            </label>
                            <input
                              id="a2a-agent-name"
                              required
                              minLength={2}
                              maxLength={120}
                              value={agentNameInput}
                              onChange={(e) => setAgentNameInput(e.target.value)}
                              placeholder={tr('Agente de mi equipo', 'My team agent')}
                              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-violet-500/50"
                            />
                          </div>
                          <div>
                            <label htmlFor="a2a-agent-wallet" className="mb-1 block text-xs text-zinc-400">
                              {tr('Wallet del agente (EIP-191)', 'Agent wallet (EIP-191)')}
                            </label>
                            <input
                              id="a2a-agent-wallet"
                              required
                              value={agentWalletInput}
                              onChange={(e) => setAgentWalletInput(e.target.value)}
                              placeholder="0x..."
                              pattern="0x[a-fA-F0-9]{40}"
                              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-violet-500/50"
                            />
                          </div>
                          <div>
                            <label htmlFor="a2a-agent-days" className="mb-1 block text-xs text-zinc-400">
                              {tr('Vigencia (días)', 'Expiry (days)')}
                            </label>
                            <input
                              id="a2a-agent-days"
                              type="number"
                              min={1}
                              max={hub.a2a.limits.maxDays}
                              value={agentDaysInput}
                              onChange={(e) => setAgentDaysInput(Number(e.target.value))}
                              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-violet-500/50"
                            />
                          </div>
                        </div>
                        <fieldset>
                          <legend className="mb-2 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                            {tr('Capacidades del tenant', 'Tenant capabilities')}
                          </legend>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {hub.a2a.catalog.map((capability) => (
                              <label
                                key={capability.id}
                                className="flex cursor-pointer items-start gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2.5 text-xs text-zinc-300"
                              >
                                <input
                                  type="checkbox"
                                  checked={agentCaps.includes(capability.id)}
                                  onChange={() => toggleAgentCapability(capability.id)}
                                  className="mt-0.5"
                                />
                                <span className="min-w-0">
                                  <span className="block font-mono text-[10px] text-zinc-200">{capability.id}</span>
                                  <span className="block text-[11px] text-zinc-500">{capability.detail}</span>
                                </span>
                              </label>
                            ))}
                          </div>
                        </fieldset>
                        <button
                          type="submit"
                          disabled={
                            busy === 'a2a-create' ||
                            agentCaps.length === 0 ||
                            !agentIdInput.trim() ||
                            !agentNameInput.trim() ||
                            !/^0x[a-fA-F0-9]{40}$/.test(agentWalletInput.trim())
                          }
                          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/15 px-4 py-2.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 disabled:opacity-40"
                        >
                          <Plus size={14} />
                          {busy === 'a2a-create'
                            ? tr('Creando…', 'Creating…')
                            : tr('Crear y auto-aprobar agente', 'Create & self-approve agent')}
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs text-zinc-500">
                        {tr(
                          'Sólo el owner de la organización puede crear o rotar agentes A2A.',
                          'Only the organization owner can create or rotate A2A agents.',
                        )}
                      </p>
                    )}
                  </>
                )}
                <p className="text-xs leading-relaxed text-zinc-400">
                  {tr(
                    'Endpoint: POST /api/v1/a2a/messages (envelope v1.1 con HMAC del AGENT_SECRET + firma EIP-191 con la wallet del agente). El servidor fuerza el tenant del agente y valida capability + rate limit.',
                    'Endpoint: POST /api/v1/a2a/messages (v1.1 envelope with AGENT_SECRET HMAC + EIP-191 signature from the agent wallet). The server forces the agent tenant and validates capability + rate limit.',
                  )}
                </p>
                <a
                  href="/developers/docs"
                  className="inline-flex text-xs text-emerald-300 underline decoration-emerald-300/40 underline-offset-2 hover:text-emerald-200"
                >
                  {tr('Ver documentación de la API', 'View API documentation')} →
                </a>
              </section>
            </div>
          )}
        </>
      )}

      <EndpointsCard organizationSlug={hub.organizationSlug} />

      {secretReveal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={secretReveal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-white/10 bg-[#0C0C12] p-6 shadow-2xl">
            <h2 className="text-base font-semibold text-white">{secretReveal.title}</h2>
            <p className="text-xs leading-relaxed text-amber-300">{secretReveal.hint}</p>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 p-3">
              <input
                readOnly
                aria-label={secretReveal.title}
                value={secretReveal.value}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-emerald-300 outline-none"
              />
              <CopyButton text={secretReveal.value} />
            </div>
            <button
              type="button"
              onClick={() => setSecretReveal(null)}
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white hover:bg-white/10"
            >
              {tr('Listo, ya lo guardé', 'Done, I saved it')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
