'use client';

/**
 * 🔌 Conexión A2A del Developer Hub (ADR-021 fase 4)
 *
 * Hace visible y ejecutable lo que antes era un callejón: la identidad de agente
 * A2A (`hermes_agents`) separada de la clave `nxk_` de Nexus.
 *
 *   - wallet detectada de la sesión conectada (server-side, no del body),
 *   - catálogo de capacidades permitidas para MI rol (el servidor recorta igual),
 *   - alta: directa si soy admin, o solicitud que aprueba un admin,
 *   - prueba de llave: firma el desafío con la wallet conectada y compara,
 *   - revocar mi agente; y la cola de pendientes si soy admin.
 *
 * Nunca muestra el secreto dos veces: el servidor lo entrega una sola vez.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useActiveAccount } from 'thirdweb/react';
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';

interface Capability {
  id: string;
  label: string;
  detail: string;
}

interface RequestRow {
  id: string;
  agentId: string;
  name: string;
  walletAddress: string;
  capabilities: string[];
  status: string;
  requestedBy: string;
  decidedBy: string | null;
  decisionNote: string | null;
  createdAt: string;
}

interface AgentRow {
  agentId: string;
  name: string;
  walletAddress: string | null;
  capabilities: string[];
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
  limits: {
    perHour: number;
    perDay: number;
    usedThisHour: number;
    usedToday: number;
    suspendedAt: string | null;
  } | null;
}

interface CatalogLimits {
  perHour: number;
  perDay: number;
  maxDays: number;
}

interface State {
  detectedWallet: string | null;
  role: string | null;
  isAdmin: boolean;
  catalog: Capability[];
  limits: CatalogLimits;
  requests: RequestRow[];
  agents: AgentRow[];
  pending: RequestRow[];
  wallet: { verifiedAddress: string | null; verifiedAt: string | null };
  quota: number;
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  APPROVING: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  APPROVED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  REJECTED: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
};

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('pandoras_nexus_token') ?? localStorage.getItem('nexus_token');
  return token ? { 'x-nexus-token': token } : {};
}

export function A2AConnectionPanel() {
  const account = useActiveAccount();

  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [agentId, setAgentId] = useState('');
  const [name, setName] = useState('');
  const [walletAddress, setWalletAddress] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [secret, setSecret] = useState<{ agentId: string; value: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [verifying, setVerifying] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<{ agentId: string; ok: boolean; text: string } | null>(null);
  // Wallet del bot: el navegador no puede firmar por ella, así que el desafío se
  // firma en el servidor del agente y se pega la firma aquí.
  const [manualFor, setManualFor] = useState<string | null>(null);
  const [manualMessage, setManualMessage] = useState<string>('');
  const [manualSignature, setManualSignature] = useState<string>('');
  // Verificación de wallet (requisito para que el primer agente entre solo).
  const [walletChallenge, setWalletChallenge] = useState<string | null>(null);
  const [walletProof, setWalletProof] = useState<string>('');
  const [walletBusy, setWalletBusy] = useState(false);
  // Ampliación (más agentes / más días) — siempre la aprueba una persona.
  const [escalationOpen, setEscalationOpen] = useState(false);
  const [extraAgents, setExtraAgents] = useState(1);
  const [extraDays, setExtraDays] = useState(90);
  const [escalationReason, setEscalationReason] = useState('');
  const [escalationMsg, setEscalationMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/nexus/agent/a2a', { cache: 'no-store', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo cargar la conexión A2A.');
        return;
      }
      setState(data as State);
      setWalletAddress((current) => current || data.detectedWallet || '');
      // Preselección: todo lo que el rol permite, menos lo elevado.
      setPicked((current) =>
        current.length > 0 ? current : (data.catalog as Capability[]).map((c) => c.id).filter((id) => id !== 'hermes.knowledge.grant'),
      );
    } catch {
      setError('Error de red al cargar la conexión A2A.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const catalogById = useMemo(() => {
    const map = new Map<string, Capability>();
    state?.catalog.forEach((capability) => map.set(capability.id, capability));
    return map;
  }, [state]);

  const startWalletVerification = async () => {
    if (!walletAddress) return;
    setWalletBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/nexus/agent/a2a/wallet?address=${encodeURIComponent(walletAddress)}`,
        { cache: 'no-store', headers: authHeaders() },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo iniciar la verificación de wallet.');
        return;
      }
      setWalletChallenge(String(data.message));
      // Si la wallet conectada es la misma, se firma aquí mismo.
      if (account && account.address.toLowerCase() === walletAddress.toLowerCase()) {
        const signature = await account.signMessage({ message: data.message });
        await submitWalletProof(String(data.message), signature);
      }
    } catch {
      setError('Error de red al verificar la wallet.');
    } finally {
      setWalletBusy(false);
    }
  };

  const submitWalletProof = async (message: string, signature: string) => {
    setWalletBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/nexus/agent/a2a/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ address: walletAddress, message, signature }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error === 'ADDRESS_MISMATCH' ? 'La firma no corresponde a esa wallet.' : data.error ?? 'No se pudo verificar.');
        return;
      }
      setWalletChallenge(null);
      setWalletProof('');
      setNotice('Wallet verificada. Ya puedes crear tu primer agente sin aprobación manual.');
      await load();
    } catch {
      setError('Error de red al enviar la firma.');
    } finally {
      setWalletBusy(false);
    }
  };

  const requestEscalation = async () => {
    setError(null);
    setEscalationMsg(null);
    try {
      const res = await fetch('/api/nexus/agent/a2a/escalation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ moreAgents: extraAgents, extraDays, reason: escalationReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo registrar la ampliación.');
        return;
      }
      setEscalationMsg(data.message ?? 'Ampliación registrada.');
      setEscalationOpen(false);
      await load();
    } catch {
      setError('Error de red al pedir la ampliación.');
    }
  };

  const create = async () => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    setSecret(null);
    try {
      const res = await fetch('/api/nexus/agent/a2a', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ agentId, name, walletAddress, capabilities: picked }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        const detail =
          data.error === 'CAPABILITIES_NOT_ALLOWED'
            ? `Tu rol no puede pedir: ${[...(data.denied ?? []), ...(data.unknown ?? [])].join(', ')}`
            : data.error === 'AGENT_ID_TAKEN'
              ? 'Ese agentId ya existe. Elige otro.'
              : data.error === 'REQUEST_ALREADY_PENDING'
                ? 'Ya tienes una solicitud pendiente para ese agentId.'
                : data.error ?? 'No se pudo crear la solicitud.';
        setError(detail);
        return;
      }

      if (data.secret) {
        setSecret({ agentId: data.agent.agentId, value: data.secret });
      } else {
        setNotice(
          data.policy?.reason
            ? `Solicitud enviada. ${data.policy.reason}`
            : 'Solicitud enviada. Un administrador debe aprobarla.',
        );
      }
      setAgentId('');
      setName('');
      await load();
    } catch {
      setError('Error de red al crear la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  const decide = async (requestId: string, action: 'approve' | 'reject') => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/nexus/agent/a2a/${requestId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo resolver la solicitud.');
        return;
      }
      if (data.secret) setSecret({ agentId: data.agent.agentId, value: data.secret });
      await load();
    } catch {
      setError('Error de red al resolver la solicitud.');
    }
  };

  const rotate = async (targetAgentId: string) => {
    setError(null);
    setSecret(null);
    try {
      const res = await fetch(`/api/nexus/agent/a2a/${targetAgentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action: 'rotate', agentId: targetAgentId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo rotar el secreto.');
        return;
      }
      setSecret({ agentId: data.agentId, value: data.secret });
      setNotice('Secreto rotado. El anterior ya no funciona.');
    } catch {
      setError('Error de red al rotar el secreto.');
    }
  };

  const revoke = async (targetAgentId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/nexus/agent/a2a/${targetAgentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ action: 'revoke', agentId: targetAgentId, reason: 'Revocado desde el Developer Hub' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'No se pudo revocar el agente.');
        return;
      }
      await load();
    } catch {
      setError('Error de red al revocar el agente.');
    }
  };

  const loadChallenge = async (targetAgentId: string) => {
    setVerifyResult(null);
    setManualFor(targetAgentId);
    setManualMessage('');
    setManualSignature('');
    try {
      const res = await fetch(
        `/api/nexus/agent/a2a/verify?agentId=${encodeURIComponent(targetAgentId)}`,
        { cache: 'no-store', headers: authHeaders() },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setVerifyResult({ agentId: targetAgentId, ok: false, text: data.error ?? 'No se pudo obtener el desafío.' });
        return;
      }
      setManualMessage(String(data.message ?? ''));
    } catch {
      setVerifyResult({ agentId: targetAgentId, ok: false, text: 'Error de red al pedir el desafío.' });
    }
  };

  const submitManualSignature = async (targetAgentId: string) => {
    setVerifying(targetAgentId);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/nexus/agent/a2a/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ agentId: targetAgentId, message: manualMessage, signature: manualSignature.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      setVerifyResult({
        agentId: targetAgentId,
        ok: Boolean(data.ok && data.verified),
        text: data.ok && data.verified
          ? 'Llave correcta: el agente puede firmar ante Hermes.'
          : data.hint ?? data.error ?? 'La verificación falló.',
      });
    } catch {
      setVerifyResult({ agentId: targetAgentId, ok: false, text: 'Error de red al verificar la firma.' });
    } finally {
      setVerifying(null);
    }
  };

  const verify = async (targetAgentId: string) => {
    setVerifying(targetAgentId);
    setVerifyResult(null);
    try {
      const challengeRes = await fetch(
        `/api/nexus/agent/a2a/verify?agentId=${encodeURIComponent(targetAgentId)}`,
        { cache: 'no-store', headers: authHeaders() },
      );
      const challenge = await challengeRes.json().catch(() => ({}));
      if (!challengeRes.ok || !challenge.ok) {
        setVerifyResult({ agentId: targetAgentId, ok: false, text: challenge.error ?? 'No se pudo obtener el desafío.' });
        return;
      }
      if (!account) {
        setVerifyResult({
          agentId: targetAgentId,
          ok: false,
          text: 'Conecta la wallet del agente para firmar el desafío.',
        });
        return;
      }
      const signature = await account.signMessage({ message: challenge.message });
      const res = await fetch('/api/nexus/agent/a2a/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ agentId: targetAgentId, message: challenge.message, signature }),
      });
      const data = await res.json().catch(() => ({}));
      setVerifyResult({
        agentId: targetAgentId,
        ok: Boolean(data.ok && data.verified),
        text: data.ok && data.verified
          ? 'Llave correcta: el agente puede firmar ante Hermes.'
          : data.hint ?? data.error ?? 'La verificación falló.',
      });
    } catch (err: any) {
      setVerifyResult({ agentId: targetAgentId, ok: false, text: err?.message ?? 'Error firmando el desafío.' });
    } finally {
      setVerifying(null);
    }
  };

  const copySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // El usuario puede copiarlo a mano: no se pierde.
    }
  };

  if (loading) {
    return (
      <div className="p-5 rounded-2xl border border-white/10 bg-black/40 flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando conexión A2A…
      </div>
    );
  }

  if (!state) {
    return (
      <div className="p-5 rounded-2xl border border-rose-500/20 bg-rose-500/10 text-sm text-rose-200">
        {error ?? 'No se pudo cargar la conexión A2A.'}
      </div>
    );
  }

  const limits = state.limits;

  return (
    <section className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center">
          <PlugZap className="w-5 h-5 text-sky-300" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Conexión A2A</h2>
          <p className="text-sm text-zinc-400">
            Tu agente externo habla con Hermes por <code className="text-zinc-300">POST /api/v1/a2a/messages</code>.
            Esto es distinto de la clave <code className="text-zinc-300">nxk_</code> de Nexus.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/20 bg-rose-500/10 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-xl border border-sky-500/20 bg-sky-500/10 text-xs text-sky-200 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" /> {notice}
        </div>
      )}

      {secret && (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2">
          <p className="text-sm text-emerald-200 font-medium">
            Secreto de <span className="font-mono">{secret.agentId}</span> (se muestra una sola vez)
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono break-all bg-black/50 border border-emerald-500/20 rounded-lg p-2 text-emerald-200">
              {secret.value}
            </code>
            <button
              onClick={copySecret}
              className="p-2 rounded-lg border border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/10"
              aria-label="Copiar secreto"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-emerald-300/80">
            Guárdalo como <code>AGENT_SECRET</code>. No se puede recuperar: si lo pierdes, revoca el agente y crea otro.
          </p>
        </div>
      )}

      {/* Alta */}
      <div className="p-5 rounded-2xl border border-white/10 bg-black/40 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <KeyRound className="w-4 h-4 text-sky-300" /> Alta de agente
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-zinc-400 space-y-1">
            agentId
            <input
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              placeholder="lionfish"
              className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white font-mono"
            />
          </label>
          <label className="text-xs text-zinc-400 space-y-1">
            Nombre
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agente de Pablo"
              className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <label className="text-xs text-zinc-400 space-y-1 block">
          Wallet que firmará los mensajes
          <div className="flex gap-2">
            <input
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              placeholder="0x…"
              className="flex-1 bg-zinc-950/60 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white font-mono"
            />
            {state.detectedWallet && state.detectedWallet !== walletAddress && (
              <button
                onClick={() => setWalletAddress(state.detectedWallet!)}
                className="px-3 py-2 text-xs rounded-lg border border-sky-500/30 text-sky-300 hover:bg-sky-500/10 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" /> Usar la conectada
              </button>
            )}
          </div>
          <span className="text-[11px] text-zinc-500">
            {state.detectedWallet
              ? `Detectada en tu sesión: ${state.detectedWallet.slice(0, 6)}…${state.detectedWallet.slice(-4)}`
              : 'No hay wallet conectada en esta sesión: pega la address del agente.'}
          </span>

        {/* Verificación de la wallet: requisito para que el primer agente entre solo. */}
        <div className="rounded-lg border border-white/10 bg-zinc-950/40 p-3 space-y-2">
          {state.wallet.verifiedAddress && state.wallet.verifiedAddress.toLowerCase() === walletAddress.toLowerCase() ? (
            <p className="text-[11px] text-emerald-300">
              ✓ Wallet verificada{state.wallet.verifiedAt ? ` el ${new Date(state.wallet.verifiedAt).toLocaleDateString()}` : ''}.
              Tu primer agente se aprueba automáticamente.
            </p>
          ) : (
            <>
              <p className="text-[11px] text-zinc-400">
                Verifica la wallet con una firma. Sin esto, tu agente lo aprueba una persona
                (la verificación vale 30 días).
              </p>
              <button
                type="button"
                onClick={startWalletVerification}
                disabled={walletBusy || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)}
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 disabled:opacity-40 flex items-center gap-1.5"
              >
                {walletBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Verificar wallet
              </button>
              {walletChallenge && (
                <div className="space-y-1.5">
                  <code className="block text-[10px] font-mono whitespace-pre-wrap break-all bg-black/50 border border-white/10 rounded p-2 text-zinc-300">
                    {walletChallenge}
                  </code>
                  <textarea
                    value={walletProof}
                    onChange={(e) => setWalletProof(e.target.value)}
                    rows={2}
                    placeholder="0x… firma del desafío (si la wallet no está conectada aquí)"
                    className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={() => submitWalletProof(walletChallenge, walletProof.trim())}
                    disabled={!walletProof.trim() || walletBusy}
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40"
                  >
                    Enviar firma
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        </label>

        <div className="space-y-2">
          <p className="text-xs text-zinc-400">
            Capacidades · tu rol <span className="font-mono text-zinc-300">{state.role}</span> permite hasta{' '}
            {limits.perHour}/hora y {limits.perDay}/día
          </p>
          <div className="space-y-1.5">
            {state.catalog.map((capability) => {
              const checked = picked.includes(capability.id);
              return (
                <label
                  key={capability.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-sky-500/30 bg-sky-500/10'
                      : 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setPicked((current) =>
                        current.includes(capability.id)
                          ? current.filter((id) => id !== capability.id)
                          : [...current, capability.id],
                      )
                    }
                    className="mt-0.5"
                  />
                  <span>
                    <span className="text-zinc-200 font-medium">{capability.label}</span>
                    <span className="block text-zinc-500 font-mono text-[10px]">{capability.id}</span>
                    <span className="block text-zinc-400 mt-0.5">{capability.detail}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <button
          onClick={create}
          disabled={submitting || !agentId || !name || picked.length === 0}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white text-sm font-medium disabled:opacity-40 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
          {state.isAdmin ? 'Crear agente' : 'Solicitar agente'}
        </button>
      </div>

      {/* Mis agentes */}
      {state.agents.length > 0 && (
        <div className="p-5 rounded-2xl border border-white/10 bg-black/40 space-y-3">
          <p className="text-sm font-semibold text-white">Mis agentes</p>
          {state.agents.map((agent) => (
            <div key={agent.agentId} className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/40 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="font-mono text-sm text-white">{agent.agentId}</span>
                  <span
                    className={`ml-2 text-[10px] px-2 py-0.5 rounded-md border ${
                      agent.isActive
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {agent.isActive ? 'ACTIVO' : 'REVOCADO'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => verify(agent.agentId)}
                    disabled={verifying === agent.agentId || !agent.isActive}
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-sky-500/30 text-sky-300 hover:bg-sky-500/10 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    {verifying === agent.agentId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    Probar llave
                  </button>
                  {agent.isActive && (
                    <button
                      onClick={() => loadChallenge(agent.agentId)}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/10 flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Verificar con firma
                    </button>
                  )}
                  {agent.isActive && (
                    <button
                      onClick={() => rotate(agent.agentId)}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10 flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Rotar secreto
                    </button>
                  )}
                  {agent.isActive && (
                    <button
                      onClick={() => revoke(agent.agentId)}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Revocar
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-zinc-500 font-mono">
                wallet {agent.walletAddress?.slice(0, 10)}…{agent.walletAddress?.slice(-6) ?? '—'}
                {agent.limits
                  ? ` · ${agent.limits.usedThisHour}/${agent.limits.perHour} por hora · ${agent.limits.usedToday}/${agent.limits.perDay} hoy`
                  : ''}
                {agent.expiresAt ? ` · caduca ${new Date(agent.expiresAt).toLocaleDateString('es-MX')}` : ' · sin caducidad'}
              </p>

              <div className="flex flex-wrap gap-1.5">
                {agent.capabilities.map((capability) => (
                  <span
                    key={capability}
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-white/10 text-zinc-300"
                    title={catalogById.get(capability)?.detail ?? capability}
                  >
                    {capability}
                  </span>
                ))}
              </div>

              {/* El secreto se mostraba sólo arriba de todo: quien rotaba desde la tarjeta no lo veía. */}
              {secret?.agentId === agent.agentId && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                    Secreto de {agent.agentId} — se muestra UNA vez
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[10px] font-mono break-all bg-black/50 border border-emerald-500/20 rounded p-1.5 text-emerald-200">
                      {secret.value}
                    </code>
                    <button
                      onClick={copySecret}
                      className="p-1.5 rounded border border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/10"
                      aria-label="Copiar secreto"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-emerald-300/80">
                    Cópialo ahora y ponlo en <code>AGENT_SECRET</code>. Si se pierde: Rotar secreto otra vez.
                  </p>
                </div>
              )}

              {manualFor === agent.agentId && (
                <div className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 space-y-2">
                  <p className="text-[11px] text-amber-200">
                    Firma este texto con el <code>PRIVATE_KEY</code> del agente y pega la firma:
                  </p>
                  <code className="block text-[10px] font-mono whitespace-pre-wrap break-all bg-black/50 border border-white/10 rounded p-2 text-zinc-300">
                    {manualMessage || 'Pidiendo desafío…'}
                  </code>
                  <textarea
                    value={manualSignature}
                    onChange={(e) => setManualSignature(e.target.value)}
                    rows={3}
                    placeholder="0x… (firma personal_sign)"
                    className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => submitManualSignature(agent.agentId)}
                      disabled={!manualSignature.trim() || !manualMessage || verifying === agent.agentId}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40 flex items-center gap-1.5"
                    >
                      {verifying === agent.agentId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Verificar firma
                    </button>
                    <button
                      onClick={() => navigator.clipboard?.writeText(manualMessage)}
                      className="px-2.5 py-1.5 text-[11px] rounded-lg border border-white/10 text-zinc-300 hover:bg-white/5 flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copiar texto
                    </button>
                  </div>
                </div>
              )}

              {verifyResult?.agentId === agent.agentId && (
                <p className={`text-[11px] ${verifyResult.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {verifyResult.text}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Ampliación: más agentes o más días — siempre la decide una persona. */}
      <div className="p-5 rounded-2xl border border-white/10 bg-black/40 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-sm font-semibold text-white">Ampliación</p>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-white/10 text-zinc-400">
            cupo {state.agents.filter((a) => a.isActive).length}/{state.quota} agentes
          </span>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-500">
          El primer agente se aprueba solo (90 días). Si necesitas más agentes o más tiempo,
          pide una ampliación: la revisa un administrador. Las capacidades elevadas siempre
          pasan por una persona.
        </p>
        {escalationMsg ? (
          <p className="text-[11px] text-emerald-300">{escalationMsg}</p>
        ) : escalationOpen ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-400 space-y-1">
                Agentes extra
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={extraAgents}
                  onChange={(e) => setExtraAgents(Number(e.target.value))}
                  className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm text-white"
                />
              </label>
              <label className="text-[10px] text-zinc-400 space-y-1">
                Días extra
                <input
                  type="number"
                  min={0}
                  max={180}
                  step={30}
                  value={extraDays}
                  onChange={(e) => setExtraDays(Number(e.target.value))}
                  className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm text-white"
                />
              </label>
            </div>
            <textarea
              value={escalationReason}
              onChange={(e) => setEscalationReason(e.target.value)}
              rows={2}
              placeholder="¿Para qué lo necesitas? (ayuda a que lo aprueben rápido)"
              className="w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-2 py-1.5 text-[11px] text-white"
            />
            <div className="flex gap-2">
              <button
                onClick={requestEscalation}
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
              >
                Enviar ampliación
              </button>
              <button
                onClick={() => setEscalationOpen(false)}
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-white/10 text-zinc-400 hover:bg-white/5"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setEscalationOpen(true)}
            className="px-2.5 py-1.5 text-[11px] rounded-lg border border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
          >
            Pedir ampliación
          </button>
        )}
      </div>

      {/* Mis solicitudes */}
      {state.requests.length > 0 && (
        <div className="p-5 rounded-2xl border border-white/10 bg-black/40 space-y-2">
          <p className="text-sm font-semibold text-white">Mis solicitudes</p>
          {state.requests.map((request) => (
            <div key={request.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-zinc-300">{request.agentId}</span>
              <span className="text-zinc-500">{new Date(request.createdAt).toLocaleDateString()}</span>
              <span className={`px-2 py-0.5 rounded-md border ${STATUS_STYLE[request.status] ?? 'border-white/10 text-zinc-400'}`}>
                {request.status}
              </span>
              {state.isAdmin && request.status === 'PENDING' && (
                <span className="flex gap-1.5">
                  <button
                    onClick={() => decide(request.id, 'approve')}
                    className="px-2 py-1 rounded border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                  >
                    Aprobar
                  </button>
                  <button
                    onClick={() => decide(request.id, 'reject')}
                    className="px-2 py-1 rounded border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                  >
                    Rechazar
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Cola de admins */}
      {state.isAdmin && state.pending.length > 0 && (
        <div className="p-5 rounded-2xl border border-amber-500/20 bg-amber-500/5 space-y-2">
          <p className="text-sm font-semibold text-amber-200">Pendientes de aprobación ({state.pending.length})</p>
          {state.pending.map((request) => (
            <div key={request.id} className="flex items-center justify-between gap-2 text-xs flex-wrap">
              <div>
                <span className="font-mono text-zinc-200">{request.agentId}</span>
                <span className="text-zinc-500"> · {request.requestedBy}</span>
                <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{request.capabilities.join(' · ')}</div>
              </div>
              <span className="flex gap-1.5">
                <button
                  onClick={() => decide(request.id, 'approve')}
                  className="px-2 py-1 rounded border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                >
                  Aprobar
                </button>
                <button
                  onClick={() => decide(request.id, 'reject')}
                  className="px-2 py-1 rounded border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                >
                  Rechazar
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
