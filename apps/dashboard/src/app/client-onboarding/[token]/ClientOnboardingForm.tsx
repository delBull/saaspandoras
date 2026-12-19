"use client";

import { useState } from "react";
import Link from "next/link";

interface Props {
  token: string;
  company: string;
  email: string;
  contactName: string;
  alreadyProvisioned: string | null;
}

interface Result {
  ok: boolean;
  questionnaireSaved?: boolean;
  provisioned?: boolean;
  slug?: string;
  portalUrl?: string;
  developerHubUrl?: string;
  docsUrl?: string;
  magicLinkSent?: boolean;
  alreadyProvisioned?: boolean;
  hermesProvisioned?: boolean;
  error?: string;
}

const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C99960]/60";
const labelClass = "mb-1 block text-[11px] font-mono uppercase tracking-wider text-zinc-400";

export function ClientOnboardingForm({ token, company, email, contactName, alreadyProvisioned }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const answers = Object.fromEntries(form.entries());
    try {
      const res = await fetch("/api/public/client-onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers }),
      });
      const data = (await res.json().catch(() => ({}))) as Result;
      if (!data.ok) {
        setError(data.error ?? "No se pudo completar el alta.");
        return;
      }
      setResult(data);
    } catch {
      setError("Error de red. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  if (result?.ok) {
    const provisioned = Boolean(result.provisioned);
    return (
      <main className="min-h-screen bg-[#070B12] text-[#F5F2EA] flex items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-2xl border border-emerald-500/25 bg-[#0F1722] p-7">
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#C99960]">Pandora&apos;s · Alta de cliente</p>
          <h1 className="mt-2 text-2xl font-semibold">
            {provisioned ? "Tu espacio quedó listo" : "Recibimos tu cuestionario"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            {provisioned
              ? `El tenant de ${company} quedó aprovisionado. Te enviamos un enlace de acceso a ${email}.`
              : "Guardamos tus respuestas. El equipo de Pandora's revisará el aprovisionamiento y te enviará el acceso al portal."}
          </p>
          {provisioned && (
            <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-black/30 p-4 text-xs leading-relaxed text-zinc-300">
              <p><strong className="text-white">Portal:</strong> <Link href={result.portalUrl ?? "/portal/login"} className="text-[#C99960] underline">{result.portalUrl ?? "/portal/login"}</Link></p>
              {result.developerHubUrl && (
                <p><strong className="text-white">Developer Hub del tenant:</strong> <a href={result.developerHubUrl} className="text-[#C99960] underline">{result.developerHubUrl}</a></p>
              )}
              <p><strong className="text-white">Documentación:</strong> <a href={result.docsUrl ?? "/developers/docs"} className="text-[#C99960] underline">{result.docsUrl ?? "/developers/docs"}</a></p>
              <p className="text-zinc-500">
                Magic link: {result.magicLinkSent ? "enviado a tu correo" : "pendiente de reenvío"}. Hermes: {result.hermesProvisioned ? "configurado" : "en configuración"}.
              </p>
            </div>
          )}
          {result.error && <p className="mt-4 text-xs text-amber-300">{result.error}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#070B12] text-[#F5F2EA] py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 border-b border-white/10 pb-6">
          <p className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#C99960]">Pandora&apos;s · Alta de cliente B2B</p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight">Completa el alta de {company}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
            Este enlace es personal para {email}. Con estos datos dejamos listo tu espacio en dash, cargamos el
            conocimiento aprobado de Hermes y te enviamos el acceso al portal. Sin wallet.
            {alreadyProvisioned && (
              <span className="block mt-1 text-emerald-300">Tu espacio ya existe ({alreadyProvisioned}); puedes actualizar los datos y reenviar el acceso.</span>
            )}
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h2 className="mb-4 text-sm font-semibold text-white">1. Datos legales y de privacidad</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="legalName" className={labelClass}>Razón social *</label>
                <input id="legalName" name="legalName" required className={inputClass} placeholder="Arenas Encantadas S.A. de C.V." />
              </div>
              <div>
                <label htmlFor="taxId" className={labelClass}>RFC *</label>
                <input id="taxId" name="taxId" required className={inputClass} placeholder="RFC con homoclave" />
              </div>
              <div>
                <label htmlFor="legalRepresentative" className={labelClass}>Representante legal *</label>
                <input id="legalRepresentative" name="legalRepresentative" required defaultValue={contactName} className={inputClass} />
              </div>
              <div>
                <label htmlFor="privacyContact" className={labelClass}>Contacto ARCO / privacidad *</label>
                <input id="privacyContact" name="privacyContact" required type="email" className={inputClass} placeholder="privacidad@empresa.com" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fiscalAddress" className={labelClass}>Domicilio fiscal *</label>
                <input id="fiscalAddress" name="fiscalAddress" required className={inputClass} placeholder="Calle, número, colonia, ciudad, estado, CP" />
              </div>
              <div>
                <label htmlFor="billingCurrency" className={labelClass}>Moneda de facturación</label>
                <select id="billingCurrency" name="billingCurrency" defaultValue="USD" className={inputClass}>
                  <option value="USD">USD</option>
                  <option value="MXN">MXN</option>
                </select>
              </div>
              <div>
                <label htmlFor="website" className={labelClass}>Sitio web</label>
                <input id="website" name="website" className={inputClass} placeholder="https://" />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h2 className="mb-4 text-sm font-semibold text-white">2. Inventario, oferta y operación comercial</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inventoryCount" className={labelClass}>Inventario disponible</label>
                <input id="inventoryCount" name="inventoryCount" className={inputClass} placeholder="104 fracciones (50% restante)" />
              </div>
              <div>
                <label htmlFor="approver" className={labelClass}>Responsable único de aprobaciones</label>
                <input id="approver" name="approver" className={inputClass} placeholder="Nombre y correo" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pricingNotes" className={labelClass}>Precios por tipología y condiciones de pago</label>
                <textarea id="pricingNotes" name="pricingNotes" rows={2} className={inputClass} placeholder="2 recámaras USD 138,000 · 3 recámaras USD 181,000 · condiciones de pago" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="discoveryRules" className={labelClass}>Reglas de la Estancia Discovery y cierre/cesión</label>
                <textarea id="discoveryRules" name="discoveryRules" rows={2} className={inputClass} placeholder="Noches incluidas, disponibilidad, descuento contra anticipo, proceso de cierre" />
              </div>
              <div>
                <label htmlFor="adAccounts" className={labelClass}>Cuentas publicitarias y pauta</label>
                <input id="adAccounts" name="adAccounts" className={inputClass} placeholder="Meta / Google · presupuesto mensual aprobado" />
              </div>
              <div>
                <label htmlFor="brandAssets" className={labelClass}>Activos de marca y derechos de uso</label>
                <input id="brandAssets" name="brandAssets" className={inputClass} placeholder="Logo, fotos, renders, enlace de Drive" />
              </div>
              <div>
                <label htmlFor="whatsappNumber" className={labelClass}>WhatsApp Business (si aplica)</label>
                <input id="whatsappNumber" name="whatsappNumber" className={inputClass} placeholder="+52 ..." />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <label className="flex items-start gap-3 text-xs leading-relaxed text-zinc-300">
              <input type="checkbox" name="privacyAccepted" required value="true" className="mt-0.5 h-4 w-4 accent-[#C99960]" />
              <span>
                He leído el{" "}
                <a href="/whitepaper#privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#C99960] underline">
                  aviso de privacidad
                </a>{" "}
                y acepto el tratamiento de estos datos para el onboarding y la prestación del servicio. *
              </span>
            </label>
            <div className="mt-4">
              <label htmlFor="notes" className={labelClass}>Notas adicionales</label>
              <textarea id="notes" name="notes" rows={2} className={inputClass} placeholder="Contexto, retos o intentos previos" />
            </div>
          </section>

          {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}

          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
            <p className="text-[11px] text-zinc-500">
              Al enviar, el espacio se aprovisiona con Hermes + Growth OS + Media Co y recibirás acceso al portal.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#C99960] to-[#E9C58F] px-6 py-3 text-sm font-semibold text-[#081018] transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
            >
              {saving ? "Aprovisionando tu espacio…" : "Completar alta y crear mi espacio"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
