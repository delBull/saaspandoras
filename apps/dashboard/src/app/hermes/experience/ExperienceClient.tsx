'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Clock,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Lock,
  MessageSquare,
  Database,
  FileText,
  AlertTriangle,
} from 'lucide-react';

/**
 * /hermes/experience — alta self-serve de la prueba de 72 horas (Hermes + Growth).
 *
 * Copy orientado a resultado: qué obtiene la persona, qué pasa con sus datos y
 * un solo CTA. El detalle técnico del aprovisionamiento vive en el backend.
 */
export function ExperienceClient() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [industry, setIndustry] = useState('Fintech & Web3');
  const [emailConsent, setEmailConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [replayedInfo, setReplayedInfo] = useState<{ message: string; redirectUrl: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setReplayedInfo(null);

    if (!companyName.trim()) {
      setErrorMessage('Escribe el nombre de tu empresa u organización.');
      return;
    }

    if (!email.trim() || !email.includes('@') || !email.includes('.')) {
      setErrorMessage('Escribe un correo de trabajo válido.');
      return;
    }

    setLoading(true);
    setStatusMessage('Preparando tu espacio de prueba…');

    try {
      const response = await fetch('/api/v1/hermes/experience/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          email: email.trim(),
          industry,
          consent: emailConsent,
          // Tier por defecto para la prueba; no se expone como decisión técnica.
          trialTier: 'MEDIA_ENABLED',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || 'No se pudo iniciar la prueba de 72 horas.');
      }

      if (data.isReplayed) {
        setStatusMessage('Ya tienes un espacio activo. Te estamos llevando de vuelta…');
        setReplayedInfo({
          message: 'Ya existe un espacio activo para este correo. Te reconectamos a tu sesión.',
          redirectUrl: data.redirectUrl,
        });
      } else {
        setStatusMessage('Tu espacio está listo. Entrando al portal…');
      }

      setTimeout(() => {
        router.push(data.redirectUrl);
      }, 900);
    } catch (err: any) {
      setErrorMessage(err.message || 'No pudimos conectar con el servicio. Intenta de nuevo.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#07070B] text-zinc-100 flex flex-col selection:bg-purple-500/30">
      <header className="w-full border-b border-zinc-850 bg-black/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="https://pandoras.finance/es/hermes" className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-purple-600/30 group-hover:scale-105 transition-transform">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-wide text-white">Pandora&apos;s</span>
              <span className="text-[10px] block font-mono text-purple-400">PRUEBA 72 H · HERMES + GROWTH</span>
            </div>
          </Link>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-950/40 border border-purple-500/30 text-purple-300">
              <Clock className="w-3.5 h-3.5" />
              <span>72 HORAS · SIN TARJETA</span>
            </div>
            <Link href="/portal/login" className="text-zinc-400 hover:text-white transition-colors">
              Iniciar sesión
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Hermes + Growth · misma plataforma</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-white leading-[1.15]">
            Prueba Hermes y Growth{' '}
            <span className="bg-gradient-to-r from-purple-300 via-purple-400 to-indigo-300 bg-clip-text text-transparent font-normal">
              durante 72 horas.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-300 leading-relaxed font-light max-w-2xl">
            Crea tu espacio de evaluación y usa el mismo sistema que ordena atención, CRM, contenido
            y seguimiento. Sin tarjeta. Al terminar las 72 horas, tu información queda preservada en
            solo lectura para que decidas con calma.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-2">
              <div className="flex items-center gap-2 text-purple-300 text-sm font-medium">
                <MessageSquare className="w-4 h-4" />
                <span>Atención con tu información aprobada</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Carga hasta 3 documentos (PDF, MD o TXT) con el conocimiento de tu negocio. Hermes
                responde con eso y pregunta o escala cuando falta un dato.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium">
                <Database className="w-4 h-4" />
                <span>CRM, captura y contenido</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Ordena prospectos con origen, pipeline, calendario editorial, correo con
                consentimiento y reportes con fuente visible.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-medium">
                <FileText className="w-4 h-4" />
                <span>Aprobaciones humanas</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Lo sensible —enviar, publicar o cambiar condiciones— espera tu autorización y queda
                con responsable y fecha.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 space-y-2">
              <div className="flex items-center gap-2 text-amber-300 text-sm font-medium">
                <Clock className="w-4 h-4" />
                <span>Tus datos al terminar</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Al terminar las 72 horas, tu información, campañas y actividad quedan preservadas en
                modo solo lectura, sin pérdida de datos.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative rounded-3xl bg-zinc-900/80 border border-zinc-800/90 p-8 shadow-2xl shadow-purple-950/20 backdrop-blur-xl">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold text-white">Configura tu organización</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Acceso inmediato, sin tarjeta</p>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-300">
                <Zap className="w-5 h-5" />
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-2xl bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-start gap-3"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
                <div className="leading-relaxed">{errorMessage}</div>
              </div>
            )}

            {replayedInfo && (
              <div className="mb-6 p-4 rounded-2xl bg-purple-950/40 border border-purple-500/30 text-purple-200 text-xs flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-purple-300" />
                <div className="leading-relaxed">{replayedInfo.message}</div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="trial-company" className="block text-xs font-mono text-zinc-300 mb-2">
                  NOMBRE DE TU EMPRESA U ORGANIZACIÓN
                </label>
                <input
                  id="trial-company"
                  type="text"
                  required
                  disabled={loading}
                  placeholder="Ej. Desarrollos del Pacífico"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-zinc-950/70 border border-zinc-800 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                />
              </div>

              <div>
                <label htmlFor="trial-email" className="block text-xs font-mono text-zinc-300 mb-2">
                  CORREO DE TRABAJO
                </label>
                <input
                  id="trial-email"
                  type="email"
                  required
                  disabled={loading}
                  placeholder="nombre@tuempresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-zinc-950/70 border border-zinc-800 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                />
              </div>

              <div>
                <label htmlFor="trial-industry" className="block text-xs font-mono text-zinc-300 mb-2">
                  INDUSTRIA O VERTICAL
                </label>
                <select
                  id="trial-industry"
                  disabled={loading}
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-zinc-950/70 border border-zinc-800 text-white text-sm focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                >
                  <option value="Fintech & Web3">Fintech, DeFi y Web3</option>
                  <option value="Real Estate">Bienes raíces y desarrollos</option>
                  <option value="SaaS & AI">Software B2B y plataformas</option>
                  <option value="Professional Services">Servicios financieros y consultoría</option>
                  <option value="eCommerce">Retail, D2C y comercio</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-zinc-400">
                <input
                  type="checkbox"
                  checked={emailConsent}
                  disabled={loading}
                  onChange={(e) => setEmailConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-700 accent-purple-500"
                />
                <span>
                  Acepto recibir seguimiento por correo sobre mi prueba y la plataforma. Puedo darme de baja
                  cuando quiera. He leído el{' '}
                  <a
                    href="https://dash.pandoras.finance/legal/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-300 underline underline-offset-2 hover:text-purple-200"
                  >
                    aviso de privacidad
                  </a>
                  .
                </span>
              </label>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-xl shadow-purple-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-purple-200" />
                      <span>{statusMessage || 'Preparando tu espacio…'}</span>
                    </>
                  ) : (
                    <>
                      <span>Comenzar prueba de 72 horas</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500 font-mono pt-2">
                <Lock className="w-3.5 h-3.5 text-zinc-400" />
                <span>Sin tarjeta · espacio aislado · puedes detenerla cuando quieras</span>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
