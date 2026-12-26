'use client';

import React, { useState } from 'react';
import { 
  GitBranch, 
  Sparkles, 
  MessageSquare, 
  Target, 
  Layers, 
  CheckCircle2, 
  Zap, 
  Copy, 
  Check, 
  BookOpen
} from 'lucide-react';
import { toast } from 'sonner';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface JourneysGuideModalProps {
  organizationSlug: string;
}

export function JourneysGuideModal({ organizationSlug }: JourneysGuideModalProps) {
  const { tr } = usePortalI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'concept' | 'whatsapp' | 'examples' | 'inheritance'>('concept');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const copyToClipboard = (text: string, index: number) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(index);
      toast.success(tr('Ejemplo copiado al portapapeles', 'Example copied to clipboard'));
      setTimeout(() => setCopiedIndex(null), 2000);
    });
  };

  return (
    <>
      {/* Botón Trigger en la interfaz */}
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 hover:text-indigo-200 border border-indigo-500/20 text-xs font-medium transition-all shadow-sm"
      >
        <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
        <span>{tr('Guía & Tutorial de Journeys', 'Journeys Guide & Tutorial')}</span>
      </button>

      {/* Modal / Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0C0C14] border border-white/10 rounded-2xl shadow-2xl overflow-hidden text-white">
            
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/10 bg-[#12121E]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight">{tr('Manual & Guía Operativa de Agent Journeys', 'Agent Journeys Manual & Operations Guide')}</h2>
                  <p className="text-xs text-white/50">
                    {tr('Aprende a estructurar metas conversacionales, inyectar prospectos por WhatsApp y heredar estrategias.', 'Learn to structure conversational goals, inject prospects via WhatsApp, and inherit strategies.')}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/5 transition-all text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 px-6 pt-3 pb-1 border-b border-white/5 bg-[#0e0e18] text-xs overflow-x-auto">
              <button
                onClick={() => setActiveTab('concept')}
                className={`px-3 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'concept'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {tr('1. ¿Qué es un Journey?', '1. What is a Journey?')}
              </button>
              <button
                onClick={() => setActiveTab('whatsapp')}
                className={`px-3 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'whatsapp'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {tr('2. Inyección Personalizada (WhatsApp)', '2. Personalized Injection (WhatsApp)')}
              </button>
              <button
                onClick={() => setActiveTab('examples')}
                className={`px-3 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'examples'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {tr('3. Playbooks y Casos de Uso', '3. Playbooks and Use Cases')}
              </button>
              <button
                onClick={() => setActiveTab('inheritance')}
                className={`px-3 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'inheritance'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {tr('4. Herencia para Tenants', '4. Tenant Inheritance')}
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-6 overflow-y-auto space-y-6 text-sm text-white/80 leading-relaxed">
              
              {/* TAB 1: CONCEPTO */}
              {activeTab === 'concept' && (
                <div className="space-y-6">
                  <div className="p-4 rounded-xl bg-indigo-950/30 border border-indigo-500/20">
                    <h3 className="font-semibold text-white flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-indigo-400" />
                      {tr('¿Por qué un Journey supera a un chatbot convencional?', 'Why does a Journey outperform a conventional chatbot?')}
                    </h3>
                    <p className="text-xs text-white/70">
                      {tr('Un bot común responde preguntas aisladas. Un', 'A regular bot answers isolated questions. An')} <strong>Agent Journey</strong> {tr('es una máquina de estados dirigida a objetivos (Goal Engine). Hermes no solo chatea: persigue hitos progresivos (*milestones*) para guiar al usuario desde el primer contacto hasta el cierre comercial, reunión agendada o firma de contrato.', 'is a goal-driven state machine (Goal Engine). Hermes does not just chat: it pursues progressive milestones to guide the user from first contact to a commercial close, booked meeting, or contract signature.')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                      <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs">
                        <Target className="w-4 h-4" />
                        <span>{tr('Hitos (Milestones)', 'Milestones')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        {tr('Cada etapa exige datos o confirmaciones previas (ej. correo, presupuesto, número) antes de avanzar.', 'Each stage requires prior data or confirmations (e.g. email, budget, number) before advancing.')}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs">
                        <Zap className="w-4 h-4" />
                        <span>{tr('Validación en Cada Turno', 'Validation on Every Turn')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        {tr('En cada mensaje del cliente, el motor evalúa si se cumplió un hito y actualiza el estado en el CRM.', 'On each customer message, the engine evaluates whether a milestone was met and updates the CRM state.')}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                      <div className="flex items-center gap-2 text-violet-400 font-semibold text-xs">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tr('Acciones Deterministas', 'Deterministic Actions')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        {tr('Al completar el funnel, Hermes dispara herramientas autorizadas: agendar Meet, crear link SPEI o transferir a un asesor.', 'Upon completing the funnel, Hermes triggers authorized tools: scheduling a Meet, creating a SPEI link, or transferring to an advisor.')}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white/40">{tr('Ciclo de Vida de una Conversación con Journey', 'Lifecycle of a Conversation with a Journey')}</h4>
                    <div className="p-4 rounded-xl bg-[#090910] border border-white/5 space-y-3 font-mono text-xs">
                      <div className="flex items-center gap-2 text-amber-400">
                        <span className="w-5 h-5 rounded-full bg-amber-400/10 flex items-center justify-center text-[10px] font-bold">1</span>
                        <span>{tr('Descubrimiento / Tesis de Proyecto ➔ Hermes detecta necesidad inicial.', 'Discovery / Project Thesis ➔ Hermes detects the initial need.')}</span>
                      </div>
                      <div className="flex items-center gap-2 text-blue-400">
                        <span className="w-5 h-5 rounded-full bg-blue-400/10 flex items-center justify-center text-[10px] font-bold">2</span>
                        <span>{tr('Calificación & Objeciones ➔ Valida presupuesto y datos de contacto requeridos.', 'Qualification & Objections ➔ Validates budget and required contact data.')}</span>
                      </div>
                      <div className="flex items-center gap-2 text-emerald-400">
                        <span className="w-5 h-5 rounded-full bg-emerald-400/10 flex items-center justify-center text-[10px] font-bold">3</span>
                        <span>{tr('Conversión ➔ Genera reserva en la Agenda Soberana (/meet) o link de pago.', 'Conversion ➔ Generates a booking in the Sovereign Calendar (/meet) or a payment link.')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: INYECCIÓN PERSONALIZADA (WHATSAPP) */}
              {activeTab === 'whatsapp' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-semibold text-white flex items-center gap-2 mb-1">
                      <MessageSquare className="w-4 h-4 text-emerald-400" />
                      {tr('Inyección de Prospectos Personalizados (Nombre + Teléfono)', 'Personalized Prospect Injection (Name + Phone)')}
                    </h3>
                    <p className="text-xs text-white/60">
                      {tr('Puedes pre-cargar prospectos con su nombre, empresa, notas y número de WhatsApp. Cuando ese prospecto hable con Hermes por WhatsApp o Telegram, el sistema lo reconoce y ejecuta la estrategia asignada sin preguntar datos redundantes.', 'You can pre-load prospects with their name, company, notes, and WhatsApp number. When that prospect talks to Hermes via WhatsApp or Telegram, the system recognizes them and runs the assigned strategy without asking redundant data.')}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white/50">
                      <span>{tr('Ejemplo de Llamada API / Webhook para inyectar prospecto:', 'Example API / Webhook Call to inject a prospect:')}</span>
                      <button
                        onClick={() => copyToClipboard(`curl -X POST https://dash.pandoras.finance/api/v1/marketing/leads/register \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Roberto Garza",
    "email": "roberto@capitalinmobiliario.mx",
    "intent": "whitelist",
    "consent": true,
    "metadata": {
      "phoneNumber": "+529511234567",
      "company": "Capital Inmobiliario",
      "targetJourney": "family_referral_journey",
      "notes": "Interesado en tickets de inversión y agendamiento con fundadores."
    }
  }'`, 1)}
                        className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300"
                      >
                        {copiedIndex === 1 ? <Check size={12} /> : <Copy size={12} />}
                        <span>{tr('Copiar cURL', 'Copy cURL')}</span>
                      </button>
                    </div>

                    <pre className="p-4 rounded-xl bg-[#090910] border border-white/5 text-xs font-mono text-zinc-300 overflow-x-auto">
{`POST /api/v1/marketing/leads/register
{
  "name": "Roberto Garza",
  "email": "roberto@capitalinmobiliario.mx",
  "intent": "whitelist",
  "consent": true,
  "metadata": {
    "phoneNumber": "+529511234567",
    "company": "Capital Inmobiliario",
    "targetJourney": "family_referral_journey",
    "notes": "Interesado en tickets de inversión y agendamiento con fundadores."
  }
}`}
                    </pre>
                  </div>

                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                    <h4 className="text-xs font-semibold text-white">{tr('¿Qué hace Hermes al recibir el mensaje por WhatsApp?', 'What does Hermes do when receiving the WhatsApp message?')}</h4>
                    <p className="text-xs text-white/60">
                      {tr('1. El', '1. The')} <code className="text-indigo-300">ActorIdentityBindingService</code> {tr('vincula el número entrante (+529511234567) con el ID canónico de Roberto.', 'links the incoming number (+529511234567) with Roberto\'s canonical ID.')}<br />
                      {tr('2. Recupera la empresa (*Capital Inmobiliario*) y la etapa actual del Journey.', '2. Retrieves the company (*Capital Inmobiliario*) and the current Journey stage.')}<br />
                      {tr('3. Hermes saluda de forma ultra-personalizada:', '3. Hermes greets in an ultra-personalized way:')}
                    </p>
                    <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-xs italic text-emerald-200">
                      &quot;{tr('Hola Roberto, un gusto saludarte. Sé que en Capital Inmobiliario están evaluando la estructura de Certificados Patrimoniales. ¿Te gustaría que coordinemos 15 minutos privados con los fundadores para revisar los números?', 'Hi Roberto, nice to greet you. I know that at Capital Inmobiliario you are evaluating the structure of Patrimonial Certificates. Would you like us to arrange 15 private minutes with the founders to review the numbers?')}&quot;
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: PLAYBOOKS DISPONIBLES */}
              {activeTab === 'examples' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold text-white">{tr('Estrategias y Playbooks Disponibles de Fábrica', 'Built-in Strategies and Playbooks')}</h3>
                    <p className="text-xs text-white/60">
                      {tr('Puedes activar, editar o crear journeys basados en estos modelos pre-configurados:', 'You can activate, edit, or create journeys based on these pre-configured templates:')}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-xs">{tr('A. Referral Trust Journey (Inversión & RWA)', 'A. Referral Trust Journey (Investment & RWA)')}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{tr('Alta Conversión', 'High Conversion')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        <strong>{tr('Objetivo:', 'Goal:')}</strong> {tr('Educar sobre la estructura fiduciaria y jurídica sin lenguaje agresivo y cerrar en agendamiento privado de videollamada (/meet) o pago SPEI directo.', 'Educate about the fiduciary and legal structure without aggressive language and close on a private video call booking (/meet) or direct SPEI payment.')}
                      </p>
                      <div className="text-[11px] text-white/40">
                        {tr('Pasos: Tesis de Proyecto ➔ Resolución de Objeciones Jurídicas ➔ Agenda con Fundador.', 'Steps: Project Thesis ➔ Legal Objection Resolution ➔ Founder Booking.')}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-xs">{tr('B. Pandoras B2B Onboarding (Captación de Empresas)', 'B. Pandoras B2B Onboarding (Company Acquisition)')}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">{tr('Directo a Dashboard', 'Direct to Dashboard')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        <strong>{tr('Objetivo:', 'Goal:')}</strong> {tr('Identificar cuello de botella comercial de la empresa y llevarlos a auto-aprovisionarse en dash.pandoras.finance/onboarding.', 'Identify the company\'s commercial bottleneck and lead them to self-provision at dash.pandoras.finance/onboarding.')}
                      </p>
                      <div className="text-[11px] text-white/40">
                        {tr('Pasos: Diagnóstico de Demanda ➔ Demo de Hermes 24/7 ➔ Entrega de Magic Link al Hub.', 'Steps: Demand Diagnosis ➔ Hermes 24/7 Demo ➔ Hub Magic Link Delivery.')}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white text-xs">{tr('C. Sovereign Education (Educación Web3 & Academia)', 'C. Sovereign Education (Web3 Education & Academy)')}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-violet-500/10 text-violet-400 border border-violet-500/20">{tr('Nutrición & Confianza', 'Nurturing & Trust')}</span>
                      </div>
                      <p className="text-xs text-white/60">
                        <strong>{tr('Objetivo:', 'Goal:')}</strong> {tr('Filtrar el nivel de conocimiento del usuario y asegurar su cupo a masterclasses o workshops.', 'Screen the user\'s knowledge level and secure their spot in masterclasses or workshops.')}
                      </p>
                      <div className="text-[11px] text-white/40">
                        {tr('Pasos: Test de Auto-Custodia ➔ Recomendación de Módulos ➔ Reserva de Workshop.', 'Steps: Self-Custody Test ➔ Module Recommendation ➔ Workshop Booking.')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: HERENCIA PARA TENANTS */}
              {activeTab === 'inheritance' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-semibold text-white flex items-center gap-2 mb-1">
                      <Layers className="w-4 h-4 text-violet-400" />
                      {tr('Herencia de Journeys a Nuevos Tenants', 'Journey Inheritance for New Tenants')}
                    </h3>
                    <p className="text-xs text-white/60">
                      {tr('La misma estrategia que usas para vender Pandora\'s la pueden usar tus clientes para sus propios proyectos:', 'The same strategy you use to sell Pandora\'s can be used by your clients for their own projects:')}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#090910] border border-white/5 space-y-3 text-xs">
                    <div className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">1</span>
                      <div>
                        <strong className="text-white">{tr('Motor Inmutable:', 'Immutable Engine:')}</strong> {tr('La lógica de validación de hitos, estados de lead y triggers de agenda vive en el core (', 'Milestone validation logic, lead states, and booking triggers live in the core (')}<code className="text-indigo-300">@saasfly/hermes-core</code>).
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">2</span>
                      <div>
                        <strong className="text-white">{tr('Voz de Marca Propia:', 'Own Brand Voice:')}</strong> {tr('Cada tenant configura en su panel su personalidad (', 'Each tenant configures their personality in their panel (')}<code className="text-indigo-300">brandVoice</code>) {tr('y carga sus documentos a la bóveda.', 'and uploads their documents to the vault.')}
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">3</span>
                      <div>
                        <strong className="text-white">{tr('Aislamiento Criptográfico:', 'Cryptographic Isolation:')}</strong> {tr('Los prospectos de un tenant jamás se mezclan con otro gracias al aislamiento por', 'A tenant\'s prospects are never mixed with another\'s thanks to isolation by')} <code className="text-indigo-300">canonicalOrgId</code>.
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs text-emerald-200">
                    💡 <strong>{tr('Tip para aprovisionamiento:', 'Provisioning tip:')}</strong> {tr('Al crear un nuevo tenant en el Onboarding, Hermes ya viene con un Journey base activo listo para recibir mensajes por WhatsApp y convertirlos en citas confirmadas.', 'When creating a new tenant in Onboarding, Hermes already comes with an active base Journey ready to receive WhatsApp messages and turn them into confirmed appointments.')}
                  </div>
                </div>
              )}

            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-[#12121E]">
              <span className="text-xs text-white/40">
                {tr('Organización activa:', 'Active organization:')} <span className="text-indigo-400 font-mono">{organizationSlug}</span>
              </span>
              <button
                onClick={() => setIsOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-all"
              >
                {tr('Cerrar Guía', 'Close Guide')}
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
