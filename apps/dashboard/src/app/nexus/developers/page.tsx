import React from "react";
import { redirect } from "next/navigation";
import { getNexusAuthContext } from "@saasfly/shared";
import { getNexusAuth } from '@/lib/nexus/server-auth';
import { Terminal, Code, BookOpen, Blocks, BrainCircuit, Database, ShieldCheck, CheckCircle2, Wallet } from "lucide-react";
import { RequestDeveloperDocsButton } from "./RequestDeveloperDocsButton";
import { AgentAccessPanel } from "@/components/nexus/AgentAccessPanel";
import { A2AConnectionPanel } from "@/components/nexus/A2AConnectionPanel";

export default async function NexusDevelopersPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const resolvedSearchParams = await searchParams;
  const token = typeof resolvedSearchParams.token === 'string' ? resolvedSearchParams.token : undefined;
  
  // 1. Authenticate with Nexus Engine
  const auth = await getNexusAuth('NEXUS', token);

  if (!auth.isAuthenticated) {
    /**
     * El login del Portal es OTRA identidad (cookie `pandoras_portal_session`,
     * además host-only). Mandar aquí al operador de Nexus producía un bucle:
     * magic link → sesión de portal → vuelve → Nexus sigue sin reconocerlo →
     * magic link otra vez. Se vuelve al entry de Nexus, que es su propia puerta.
     */
    redirect(token ? `/nexus?token=${encodeURIComponent(token)}` : "/nexus");
  }

  /**
   * 2. Autorización por rol **o** por permiso explícito.
   *
   * El rol ADMIN/SUPER_ADMIN entra por defecto; además, `permissions.developer`
   * permite dar el módulo a una persona concreta sin ascenderla de rol (es lo que
   * otorga la bandeja de aprobaciones de /nexus/ops?tab=approvals).
   */
  const isAuthorized =
    auth.role === 'SUPER_ADMIN' ||
    auth.role === 'ADMIN' ||
    auth.permissions?.developer === true;

  if (!isAuthorized) {
    return (
      <div className="p-6 md:p-8 max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[60vh] text-center animate-in fade-in zoom-in duration-700">
        <div className="w-16 h-16 rounded-2xl bg-zinc-800/50 border border-white/5 flex items-center justify-center mb-6">
          <Terminal className="w-8 h-8 text-zinc-400" />
        </div>
        <h1 className="text-3xl font-black text-white mb-3">Developer Hub (Acceso Restringido)</h1>
        <p className="text-zinc-400 mb-8 text-lg">
          Este módulo está reservado para el equipo técnico e integraciones del ecosistema Pandoras.
        </p>
        <RequestDeveloperDocsButton userName={auth.name || auth.wallet || 'Usuario'} userRole={auth.role || 'VIEWER'} />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700 space-y-12">
      {/* ADR-021: identidad de agente del colaborador (sólo con acceso al hub) */}
      <AgentAccessPanel isAdmin={auth.role === 'SUPER_ADMIN' || auth.role === 'ADMIN'} />

      {/* ADR-021 fase 4: identidad A2A del agente externo (la que usa lionfish y cía.) */}
      <A2AConnectionPanel />

      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-black tracking-tighter text-white">
          Developer Hub & A2A SDK
        </h1>
        <p className="text-zinc-400 text-lg">
          Instrucciones de integración, reglas de arquitectura y estándares del equipo técnico de Pandoras.
        </p>
      </div>

      <section className="p-6 md:p-8 rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-transparent relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Terminal className="w-48 h-48 text-blue-500" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-2.5 py-1 rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-300 font-mono text-[10px] tracking-widest uppercase">Paso 1</span>
            <h2 className="text-2xl font-bold text-white">Instalación del SDK</h2>
          </div>
          <p className="text-zinc-300 mb-4 leading-relaxed">
            Para integrar tu aplicación con Hermes y el ecosistema Pandoras, instala el cliente oficial de A2A (Agent-to-Agent Protocol).
          </p>
          <div className="bg-black/60 border border-white/10 rounded-xl p-4 font-mono text-sm text-zinc-300 mb-6 relative group">
            <pre><code>npm install @pandorasbox6/a2a-client</code></pre>
          </div>
          
          <h3 className="text-lg font-bold text-white mb-3 mt-6">Configuración Mínima</h3>
          <div className="bg-black/60 border border-white/10 rounded-xl p-4 font-mono text-sm text-emerald-300 overflow-x-auto">
<pre><code>{`import { A2AClient } from '@pandorasbox6/a2a-client';

const client = new A2AClient({
  agentId: process.env.AGENT_ID,          // Tu agentId registrado
  agentSecret: process.env.AGENT_SECRET,  // Secreto (solo para HMAC)
  privateKey: process.env.PRIVATE_KEY,    // Llave privada EVM (firma EIP-191)
  hubEndpoint: 'https://dash.pandoras.finance/api/v1/a2a/messages',
});`}</code></pre>
          </div>
          <div className="mt-4 flex items-start gap-2 p-3 rounded-lg border border-red-500/20 bg-red-500/10 text-red-200 text-sm">
            <ShieldCheck className="w-5 h-5 shrink-0 text-red-400" />
            <p><strong>Seguridad Crítica:</strong> Nunca expongas tu <code>AGENT_SECRET</code> o <code>PRIVATE_KEY</code> en el frontend. Toda interacción debe ser server-side.</p>
          </div>
        </div>
      </section>

      {/* Contrato real del ingress A2A: lo que el servidor valida, en orden. */}
      <section className="p-6 md:p-8 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent">
        <div className="flex items-center gap-3 mb-4">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h2 className="text-xl font-bold text-white">Contrato del mensaje (lo que Hermes valida)</h2>
        </div>
        <p className="text-sm text-zinc-400 mb-4">
          Endpoint exacto: <code className="text-emerald-300">POST https://dash.pandoras.finance/api/v1/a2a/messages</code>.
          Si tu cliente usa una base y añade <code>/messages</code>, la base es
          <code className="text-emerald-300"> https://dash.pandoras.finance/api/v1/a2a</code> (no dupliques el segmento).
        </p>
        <div className="grid gap-3 md:grid-cols-2 text-sm">
          <div className="p-4 rounded-xl border border-white/10 bg-black/40">
            <p className="font-semibold text-white mb-2">Capas de seguridad</p>
            <ul className="space-y-1.5 text-zinc-300 text-[13px]">
              <li>· <strong>L1 (headers)</strong> opcional: si <code>x-hermes-timestamp</code> y <code>x-hermes-signature</code> vienen juntos se validan; si no, se omite. Un agente externo <strong>no</strong> necesita el secreto compartido de la plataforma.</li>
              <li>· <strong>L2 (envelope)</strong> obligatorio: <code>security.hmac</code> = HMAC-SHA256 de tu secreto sobre el hash canónico.</li>
              <li>· <strong>Firma EIP-191</strong> obligatoria en producción, con la wallet registrada del agente.</li>
              <li>· <code>nonce</code> único (15 min) y <code>createdAt</code> dentro de ±5 min.</li>
            </ul>
          </div>
          <div className="p-4 rounded-xl border border-white/10 bg-black/40">
            <p className="font-semibold text-white mb-2">Hash canónico</p>
            <pre className="text-[11px] text-emerald-300 overflow-x-auto"><code>{`sha256(JSON.stringify({
  protocol, version, messageId, correlationId,
  from, to, tenantId, type,
  createdAt, expiresAt, nonce, payload
}))`}</code></pre>
            <p className="text-[12px] text-zinc-400 mt-2">
              Orden y contenido exactos: si serializas distinto, la firma no cuadra.
              Usa <code>crypto.randomUUID()</code> para <code>nonce</code> y <code>messageId</code>.
            </p>
          </div>
        </div>
        <div className="mt-4 p-4 rounded-xl border border-white/10 bg-black/40">
          <p className="font-semibold text-white mb-2">Agendar una reunión · <code className="text-emerald-300">agenda.meeting.create</code></p>
          <pre className="text-[11px] text-zinc-300 overflow-x-auto"><code>{`{
  "type": "agenda.meeting.create",
  "tenantId": "<el tenant de tu agente>",
  "payload": {
    "title": "Kickoff",
    "inMinutes": 30,            // o "startsAt": "2026-12-01T15:00:00Z"
    "durationMinutes": 30,      // 15–240
    "participants": [{ "email": "persona@dominio.com" }],  // máx. 20
    "presentationId": null
  }
}`}</code></pre>
          <p className="text-[12px] text-zinc-400 mt-2">
            Respuesta en <code>payload</code>: <code>meetingId</code>, <code>startsAt</code>, <code>endsAt</code> y
            <code> joinPath</code> por participante (enlace personal que registra asistencia).
            El anfitrión es la persona dueña del agente; el tenant sale del agente, no del payload.
          </p>
        </div>
      </section>

      {/* Conexión en 5 minutos: lo que un colaborador necesita para arrancar solo. */}
      <section className="p-6 md:p-8 rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/[0.07] to-transparent">
        <div className="flex items-center gap-3 mb-3">
          <Terminal className="w-6 h-6 text-sky-400" />
          <h2 className="text-xl font-bold text-white">Conectar tu agente en 5 minutos</h2>
        </div>
        <p className="text-sm text-zinc-300 leading-relaxed mb-4">
          Cinco pasos, sin soporte: pides el agente, un admin lo aprueba, copias el secreto
          <strong> una vez</strong>, lo pones en tu <code>.env</code> y verificas la llave.
          Si pierdes el secreto no revoques nada: usa <strong>Rotar secreto</strong>.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="p-4 rounded-xl border border-white/10 bg-black/50">
            <p className="text-sm font-semibold text-white mb-2">1 · .env del agente</p>
            <pre className="text-[11px] text-emerald-300 overflow-x-auto"><code>{`AGENT_ID=lionfish              # el que registraste en el panel
AGENT_SECRET=<se muestra UNA vez al aprobar>
PRIVATE_KEY=<la del wallet que registraste>
A2A_TENANT=pandoras            # el tenant del agente
A2A_HUB=https://dash.pandoras.finance/api/v1/a2a/messages`}</code></pre>
            <p className="text-[11px] text-zinc-500 mt-2">
              Nada de esto va al frontend ni al repo. Si el secreto se filtró: <strong>Rotar secreto</strong>
              (el anterior deja de funcionar al instante).
            </p>
          </div>

          <div className="p-4 rounded-xl border border-white/10 bg-black/50">
            <p className="text-sm font-semibold text-white mb-2">2 · Cliente mínimo (Node 20+)</p>
            <pre className="text-[10px] text-zinc-300 overflow-x-auto"><code>{`import { Wallet } from 'ethers';
import { createHash, createHmac, randomUUID } from 'node:crypto';

const wallet = new Wallet(process.env.PRIVATE_KEY);

export async function sendA2A(type, payload) {
  const now = Date.now();
  const env = {
    protocol: 'pandoras-a2a', version: '1.1',
    messageId: randomUUID(), correlationId: randomUUID(),
    from: process.env.AGENT_ID, to: 'hermes',
    tenantId: process.env.A2A_TENANT, type,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 5 * 60_000).toISOString(),
    nonce: randomUUID(), payload,
  };
  const canonical = createHash('sha256')
    .update(JSON.stringify(env)).digest('hex');
  const hmac = createHmac('sha256', process.env.AGENT_SECRET)
    .update(canonical).digest('hex');
  const signature = await wallet.signMessage(canonical);

  const res = await fetch(process.env.A2A_HUB, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...env,
      security: { signature, signatureScheme: 'EIP191', hmac } }),
  });
  return { status: res.status, body: await res.json() };
}

// probar:  await sendA2A('status.query', {});`}</code></pre>
          </div>
        </div>

        <div className="mt-4 p-4 rounded-xl border border-white/10 bg-black/40">
          <p className="text-sm font-semibold text-white mb-2">3 · Si algo falla, el código lo dice</p>
          <div className="grid gap-1.5 md:grid-cols-2 text-[11px]">
            {[
              ['UNAUTHORIZED_SENDER', 'El agente está revocado o el agentId no existe.'],
              ['TENANT_SCOPE_VIOLATION', 'Mandaste un tenantId distinto al del agente.'],
              ['CAPABILITY_DENIED', 'Esa capacidad no se otorgó al agente.'],
              ['INVALID_HMAC', 'El AGENT_SECRET no es el vigente (¿rotaste?).'],
              ['REQUIRED_WALLET_SIGNATURE', 'Falta security.signature (obligatoria en producción).'],
              ['INVALID_WALLET_SIGNATURE', 'Firmaste con otra wallet. Usa "Probar llave".'],
              ['NONCE_REPLAY', 'Repetiste un nonce; usa crypto.randomUUID() por mensaje.'],
              ['RATE_LIMIT_EXCEEDED', 'Pasaste la cuota del rol. Respeta el tiempo de espera.'],
            ].map(([code, why]) => (
              <div key={code} className="flex gap-2">
                <code className="text-rose-300 shrink-0">{code}</code>
                <span className="text-zinc-400">{why}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Wallet dedicada: la decisión que evita el peor incidente posible. */}
      <section className="p-6 md:p-8 rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/[0.07] to-transparent">
        <div className="flex items-center gap-3 mb-4">
          <Wallet className="w-6 h-6 text-amber-400" />
          <h2 className="text-xl font-bold text-white">Wallet dedicada para tu agente (obligatorio en la práctica)</h2>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed mb-4">
          El agente firma cada mensaje con una <strong>llave privada que vive en tu servidor</strong>.
          Si usas tu wallet personal, esa llave queda en el bot: un servidor comprometido o un
          log mal filtrado expone <strong>tu identidad y tus fondos</strong>. Usa una wallet nueva,
          sin fondos y sólo para el agente.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="p-4 rounded-xl border border-white/10 bg-black/50">
            <p className="text-sm font-semibold text-white mb-2">1 · Crear la wallet (sin fondos)</p>
            <p className="text-[12px] text-zinc-400 mb-2">Cualquiera de las dos; guarda la salida en tu gestor de secretos, no en el repo.</p>
            <pre className="text-[11px] text-emerald-300 overflow-x-auto"><code>{`# Opción A · Node + ethers
node -e "const{Wallet}=require('ethers');const w=Wallet.createRandom();console.log('address:',w.address);console.log('key:',w.privateKey)"

# Opción B · Foundry
cast wallet new`}</code></pre>
            <p className="text-[11px] text-amber-300/90 mt-2">
              Anota <strong>address</strong> (pública, va en el panel) y <strong>privateKey</strong> (secreta,
              sólo en el servidor del agente).
            </p>
          </div>

          <div className="p-4 rounded-xl border border-white/10 bg-black/50">
            <p className="text-sm font-semibold text-white mb-2">2 · Conectarla en el panel</p>
            <ol className="text-[12px] text-zinc-300 space-y-1.5 list-decimal list-inside">
              <li>Pega la <strong>address</strong> en «Wallet que firmará los mensajes».</li>
              <li>Marca las capacidades y pulsa <strong>Solicitar agente</strong>.</li>
              <li>Cuando se apruebe, copia el <code>AGENT_SECRET</code> (sólo se muestra una vez).</li>
              <li>En el servidor del agente define <code>AGENT_ID</code>, <code>AGENT_SECRET</code> y <code>PRIVATE_KEY</code>.</li>
              <li>En «Mis agentes» → <strong>Probar llave</strong>: si la wallet no es la que está conectada en el navegador, usa <strong>«Verificar con firma»</strong> y firma el desafío en tu máquina (snippet abajo).</li>
            </ol>
          </div>
        </div>

        <div className="mt-4 p-4 rounded-xl border border-white/10 bg-black/40">
          <p className="text-sm font-semibold text-white mb-2">3 · Verificar la llave sin el navegador</p>
          <pre className="text-[11px] text-zinc-300 overflow-x-auto"><code>{`# con el PRIVATE_KEY del agente y el mensaje que muestra el panel
node -e "const{Wallet}=require('ethers');const w=new Wallet(process.env.PRIVATE_KEY);w.signMessage(process.argv[1]).then(console.log)" "<mensaje del desafío>"`}</code></pre>
          <p className="text-[12px] text-zinc-400 mt-2">
            Pega la firma resultante en <strong>«Verificar con firma»</strong>. Si la address no coincide,
            el servidor responde <code>WALLET_MISMATCH</code> y te dice cuál recuperó.
          </p>
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-2 text-[12px]">
          <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-emerald-200">
            <p className="font-semibold mb-1">Sí</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>Wallet nueva, sin saldo, sólo para el agente.</li>
              <li>Llave privada en variables de entorno del servidor.</li>
              <li>Rotar el agente si la llave se filtra (revocar y crear otro).</li>
              <li>Una wallet por agente: el audit queda limpio.</li>
            </ul>
          </div>
          <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/5 text-rose-200">
            <p className="font-semibold mb-1">No</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>Tu wallet personal (o la del owner) en un bot.</li>
              <li>La llave en el repo, en el frontend o en un chat.</li>
              <li>Fondear la wallet del agente: no la necesita para firmar.</li>
              <li>Compartir <code>AGENT_SECRET</code>: es la contraseña del agente.</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="p-6 md:p-8 rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-transparent">
          <div className="flex items-center gap-3 mb-4">
            <Database className="w-6 h-6 text-purple-400" />
            <h2 className="text-xl font-bold text-white">Nuestra Base de Datos (NeonDB)</h2>
          </div>
          <p className="text-sm text-zinc-400 mb-4">
            Utilizamos <strong>PostgreSQL serverless a través de Neon</strong> junto con <strong>Drizzle ORM</strong>. Reglas estrictas:
          </p>
          <ul className="space-y-3 text-sm text-zinc-300">
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Todo cambio en BD requiere una migración DDL explícita a través de <code>drizzle-kit</code>.</li>
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> Para componentes serverless (como Next.js API Routes en Edge/Vercel) debes usar el Endpoint Pooler de Neon.</li>
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> No simules infraestructura local; si IPFS o Neon fallan, usa <code>throw</code>. Fail-closed siempre.</li>
          </ul>
        </section>

        <section className="p-6 md:p-8 rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-transparent">
          <div className="flex items-center gap-3 mb-4">
            <Code className="w-6 h-6 text-amber-400" />
            <h2 className="text-xl font-bold text-white">Arquitectura y Estándares</h2>
          </div>
          <p className="text-sm text-zinc-400 mb-4">
            Nuestro stack principal es <strong>Next.js 15 (App Router), React 19, TypeScript y TailwindCSS</strong>.
          </p>
          <ul className="space-y-3 text-sm text-zinc-300">
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /> <strong>Sovereign Auth:</strong> No usamos sesiones tradicionales con contraseñas. Todo es Web3 Wallet, JWT Tokens o Magic Links en LocalStorage.</li>
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /> <strong>Monorepo:</strong> Mantén el código atómico. Para features complejas, usa la metodología de Stacked PRs (L1: DB, L2: Domain, L3: API, L4: UI).</li>
            <li className="flex gap-2 items-start"><CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /> <strong>Diseño:</strong> Usa los estilos base de Pandoras (UI dinámica, glassmorphism, sin clases Tailwind sueltas desordenadas).</li>
          </ul>
        </section>
      </div>
      
      <section className="p-6 md:p-8 rounded-2xl border border-pandoras-500/20 bg-gradient-to-br from-pandoras-500/5 to-transparent relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <BrainCircuit className="w-48 h-48 text-pandoras-500" />
        </div>
        <div className="relative z-10 max-w-4xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-2.5 py-1 rounded-lg border border-pandoras-500/30 bg-pandoras-500/10 text-pandoras-300 font-mono text-[10px] tracking-widest uppercase">Estándar Oficial</span>
            <h2 className="text-2xl font-bold text-white">Hermes Engineering Harness</h2>
          </div>
          <p className="text-zinc-300 mb-6 leading-relaxed">
            El estándar de interoperabilidad para integrar agentes locales y herramientas de equipo (Devs, Marketing, Ops) con <strong>Hermes Cognitive OS</strong>. 
            El protocolo tiene 2 capas obligatorias manejadas por el SDK:
          </p>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-zinc-900/60 border border-white/5">
              <Terminal className="w-6 h-6 text-pandoras-400 mb-3" />
              <h3 className="font-bold text-white mb-2">L1 — Transport Headers</h3>
              <p className="text-sm text-zinc-400">Timestamp y firma HMAC calculada con SHA256 sobre el cuerpo del mensaje en raw. Valida identidad antes de parsear JSON.</p>
            </div>
            <div className="p-5 rounded-xl bg-zinc-900/60 border border-white/5">
              <Blocks className="w-6 h-6 text-pandoras-400 mb-3" />
              <h3 className="font-bold text-white mb-2">L2 — Envelope Security</h3>
              <p className="text-sm text-zinc-400">Firma criptográfica EIP-191 incluida en el payload. Vincula la orden del agente a una Wallet soberana para dejar trazabilidad auditable on-chain.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="p-6 md:p-8 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <BookOpen className="w-48 h-48 text-emerald-500" />
        </div>
        <div className="relative z-10 max-w-4xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-2.5 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono text-[10px] tracking-widest uppercase">Nuevo</span>
            <h2 className="text-2xl font-bold text-white">Media Co & Forge API</h2>
          </div>
          <p className="text-zinc-300 mb-6 leading-relaxed">
            Documentación técnica oficial para tenants y clientes de Pandora's Media Co. Aprende cómo aprovisionar sub-tenants, 
            crear jobs de contenido (videos, copy) y registrar aprobaciones mediante llamadas Server-to-Server.
          </p>
          <a href="/nexus/developers/media-co" className="inline-flex items-center justify-center rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 font-medium px-6 py-3 transition-colors">
            <BookOpen className="w-5 h-5 mr-2" />
            Ver Referencia de la API
          </a>
        </div>
      </section>
    </div>
  );
}
