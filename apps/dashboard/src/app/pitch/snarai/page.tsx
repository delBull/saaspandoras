import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Lock, ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_NAME, absoluteUrl } from "@/lib/seo/site";
import { breadcrumbSchema, tenantOrganizationSchema } from "@/lib/seo/structured-data";

const PITCH_PATH = "/pitch/snarai";
const PITCH_TITLE = "S'Narai — Título de Propiedad en Bucerías, Riviera Nayarit";
const PITCH_DESCRIPTION =
  "Residencial boutique a pasos del mar. Título de Propiedad con estancias anuales y participación en la operación del proyecto. Documentación a la vista, tras confidencialidad.";
const PITCH_IMAGE = {
  url: absoluteUrl("/images/narai.jpg"),
  width: 1200,
  height: 807,
  alt: "Torre residencial S'Narai en Bucerías, Nayarit",
};

export const metadata: Metadata = {
  title: PITCH_TITLE,
  description: PITCH_DESCRIPTION,
  // Sin canonical heredaba el del sitio, así que la ficha del proyecto competía
  // con la portada. Ahora declara su propia URL absoluta.
  alternates: { canonical: PITCH_PATH },
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: SITE_NAME,
    url: PITCH_PATH,
    title: PITCH_TITLE,
    description: PITCH_DESCRIPTION,
    images: [PITCH_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: PITCH_TITLE,
    description: PITCH_DESCRIPTION,
    images: [PITCH_IMAGE.url],
  },
};

const IMG = "https://snarai.aztecaz.xyz/images";

/**
 * Página pública del proyecto S'Narai (puerta del Deal Pod).
 *
 * Objetivo: que un inversionista entienda el activo, el modelo y el proceso en
 * una sola pasada, sin PDF y sin cortes. Las cifras de crédito no viven aquí:
 * se revisan en la sesión y en la sala, con documentación.
 *
 * Puertas:
 *   · documentación → `/deal/PDR-SNARAI` (NDA)
 *   · conversación → `/join/snarai`
 *
 * La atribución (`?src=`) viaja a ambas.
 */
const COPY = {
  es: {
    eyebrow: "Bucerías · Riviera Nayarit · México",
    title: "Un Título de Propiedad\nen el Pacífico mexicano.",
    lede:
      "Un residencial boutique a pasos del mar. El acceso no es la compra de una unidad: es un Título de Propiedad con estancias anuales y participación en la operación del proyecto.",
    ctaDeal: "Solicitar la documentación",
    ctaTalk: "Hablar con el equipo",
    note: "La documentación sustantiva se comparte tras firmar el acuerdo de confidencialidad.",
    stats: [
      ["1,250 m²", "Superficie de obra"],
      ["4", "Niveles de participación"],
      ["Bucerías", "Zona Dorada, Nayarit"],
    ],
    assetKicker: "01 · El activo",
    assetTitle: "Una torre boutique, no un edificio de 200 departamentos.",
    assetBody:
      "Torre residencial de baja densidad con amenidades, rooftop y locales en planta baja, en la Zona Dorada de Bucerías. El programa se documenta con planos y memoria técnica en la sala de datos.",
    assetFacts: [
      ["Ubicación", "Zona Dorada, Bucerías, Riviera Nayarit"],
      ["Tipología", "Torre residencial boutique con amenidades"],
      ["Programa", "Rooftop, wellness, coworking, planta baja comercial"],
      ["Superficie", "1,250 m² de obra (cifra del desarrollador)"],
    ],
    archKicker: "02 · Arquitectura",
    archTitle: "Baja densidad, espacios compartidos arriba y abajo.",
    archBody:
      "La cubierta concentra los usos comunes y la planta baja resuelve el contacto con la calle. Cada decisión de programa está en los planos, no en el render.",
    modelKicker: "03 · El modelo",
    modelTitle: "Compras un derecho, no una llave suelta.",
    modelBody:
      "El Título de Propiedad combina tres cosas: derecho de uso en estancias anuales, participación en la operación y exposición al valor del inmueble. La administración corre por cuenta del equipo, no del titular.",
    tiers: [
      ["Explorador", "El primer nivel de acceso."],
      ["Residente", "Más estancias, más participación."],
      ["Embajador", "Para quien trae a otros."],
      ["Riviera Owner", "El nivel completo."],
    ],
    tiersNote: "Las condiciones de cada nivel se revisan en la sesión, por escrito.",
    govKicker: "04 · Estructura y gobierno",
    govTitle: "La autoridad no se presume: se documenta.",
    govBody:
      "AZTECAS HUB S.A.P.I. de C.V. es el vehículo. Los contratos, las escrituras y la memoria técnica viven en la sala de datos; la operación se rige por reglas y queda registrada.",
    riskKicker: "05 · Riesgos",
    riskTitle: "Lo que puede salir mal, dicho sin adornos.",
    risks: [
      ["Mercado", "Los ciclos inmobiliarios y la ocupación afectan el desempeño. No hay rendimiento garantizado."],
      ["Construcción", "Retrasos de obra o de permisos mueven el calendario."],
      ["Liquidez", "Ceder el Título depende de las reglas del proyecto y de encontrar contraparte."],
      ["Operación", "El resultado depende de la gestión del edificio y de la ocupación real."],
    ],
    processKicker: "06 · Proceso",
    processTitle: "Cuatro pasos, sin sorpresas.",
    steps: [
      ["01", "Conversación", "Entendemos qué buscas y si el modelo encaja."],
      ["02", "Confidencialidad", "Se firma el acuerdo en la sala."],
      ["03", "Documentación", "Planos, renders, estructura y memoria técnica."],
      ["04", "Sesión", "Revisión con el equipo y siguientes pasos."],
    ],
    closeTitle: "Si quieres el detalle, la puerta está abierta.",
    closeBody: "Escribe SNARAI por WhatsApp y te compartimos el acceso, o solicita la documentación con confidencialidad.",
    closeWa: "Escribir SNARAI por WhatsApp",
    footer: "Información informativa. No constituye oferta pública de valores. El capital no está garantizado.",
    langHref: "/pitch/snarai?lang=en",
    langLabel: "EN",
  },
  en: {
    eyebrow: "Bucerías · Riviera Nayarit · Mexico",
    title: "A Property Title\non Mexico's Pacific coast.",
    lede:
      "A boutique residential project steps from the ocean. Access is not the purchase of a unit: it is a Property Title with annual stays and a share in the project's operation.",
    ctaDeal: "Request documentation",
    ctaTalk: "Talk to the team",
    note: "Substantive documentation is shared after signing the confidentiality agreement.",
    stats: [
      ["1,250 m²", "Built area"],
      ["4", "Participation tiers"],
      ["Bucerías", "Golden Zone, Nayarit"],
    ],
    assetKicker: "01 · The asset",
    assetTitle: "A boutique tower, not a 200-unit block.",
    assetBody:
      "A low-density residential tower with amenities, rooftop and ground-floor retail in Bucerías' Golden Zone. The program is documented with plans and a technical brief in the data room.",
    assetFacts: [
      ["Location", "Golden Zone, Bucerías, Riviera Nayarit"],
      ["Type", "Boutique residential tower with amenities"],
      ["Program", "Rooftop, wellness, coworking, ground-floor retail"],
      ["Area", "1,250 m² built (developer figure)"],
    ],
    archKicker: "02 · Architecture",
    archTitle: "Low density, shared spaces above and below.",
    archBody:
      "The rooftop concentrates shared uses and the ground floor handles the street. Every program decision lives in the plans, not in the render.",
    modelKicker: "03 · The model",
    modelTitle: "You buy a right, not a loose key.",
    modelBody:
      "The Property Title combines three things: usage rights in annual stays, a share in the operation, and exposure to the asset's value. Management is run by the team, not the holder.",
    tiers: [
      ["Explorer", "The first level of access."],
      ["Resident", "More stays, more participation."],
      ["Ambassador", "For those who bring others."],
      ["Riviera Owner", "The complete level."],
    ],
    tiersNote: "Each tier's conditions are reviewed in the session, in writing.",
    govKicker: "04 · Structure and governance",
    govTitle: "Authority is not assumed: it is documented.",
    govBody:
      "AZTECAS HUB S.A.P.I. de C.V. is the vehicle. Contracts, deeds and the technical brief live in the data room; operations follow written rules and are recorded.",
    riskKicker: "05 · Risks",
    riskTitle: "What can go wrong, stated plainly.",
    risks: [
      ["Market", "Real estate cycles and occupancy affect performance. No return is guaranteed."],
      ["Construction", "Delays in construction or permits move the schedule."],
      ["Liquidity", "Transferring the Title depends on project rules and finding a counterparty."],
      ["Operations", "Results depend on building management and actual occupancy."],
    ],
    processKicker: "06 · Process",
    processTitle: "Four steps, no surprises.",
    steps: [
      ["01", "Conversation", "We learn what you need and whether the model fits."],
      ["02", "Confidentiality", "The agreement is signed in the room."],
      ["03", "Documentation", "Plans, renders, structure and technical brief."],
      ["04", "Session", "Review with the team and next steps."],
    ],
    closeTitle: "If you want the detail, the door is open.",
    closeBody: "Send SNARAI on WhatsApp and we'll share access, or request the documentation under confidentiality.",
    closeWa: "Send SNARAI on WhatsApp",
    footer: "Informational only. Not a public offering of securities. Capital is not guaranteed.",
    langHref: "/pitch/snarai?lang=es",
    langLabel: "ES",
  },
} as const;

export default async function SnaraiLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; src?: string; utm_source?: string; utm_campaign?: string }>;
}) {
  const { lang, src, utm_source: utmSource, utm_campaign: utmCampaign } = await searchParams;
  const t = lang === "en" ? COPY.en : COPY.es;

  const params = new URLSearchParams();
  if (typeof src === "string" && src.trim()) params.set("src", src.trim().slice(0, 64));
  if (typeof utmSource === "string" && utmSource.trim()) params.set("utm_source", utmSource.trim().slice(0, 64));
  if (typeof utmCampaign === "string" && utmCampaign.trim()) params.set("utm_campaign", utmCampaign.trim().slice(0, 64));
  const query = params.toString();
  const dealHref = query ? `/deal/PDR-SNARAI?${query}` : "/deal/PDR-SNARAI";
  const joinHref = query ? `/join/snarai?${query}` : "/join/snarai";

  return (
    <main className="min-h-screen w-full bg-[#0B1710] text-[#F5F2EA]">
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Inicio", path: "/" },
            { name: "S'Narai", path: PITCH_PATH },
          ]),
          tenantOrganizationSchema({
            name: "S'Narai",
            path: PITCH_PATH,
            description: "Residencial boutique en Bucerías, Riviera Nayarit.",
          }),
        ]}
      />
      <style>{`
        @keyframes snrFade { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        .snr-fade { animation: snrFade .9s cubic-bezier(.16,1,.3,1) both; }
        .snr-fade-2 { animation-delay: .12s; }
        .snr-fade-3 { animation-delay: .24s; }
        @media (prefers-reduced-motion: reduce) { .snr-fade { animation: none; } }
      `}</style>

      {/* Portada */}
      <section className="relative min-h-[86vh] overflow-hidden">
        <img
          src={`${IMG}/render_torre.webp`}
          alt="Render de la torre S'Narai"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(5,11,7,0.94)_0%,rgba(5,11,7,0.62)_38%,rgba(5,11,7,0.96)_100%)]" />
        <div className="relative mx-auto flex min-h-[86vh] max-w-6xl flex-col justify-between px-6 py-10 md:px-10">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C5A059]/60 text-sm font-black text-[#C5A059]">
                N
              </span>
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">S'NARAI</p>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F5F2EA]/60">{t.eyebrow}</p>
              </div>
            </div>
            <Link
              href={t.langHref}
              className="rounded-md border border-white/15 px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-[#F5F2EA]/60 hover:text-white"
            >
              {t.langLabel}
            </Link>
          </header>

          <div className="max-w-3xl pb-10">
            <p className="snr-fade text-[11px] font-mono uppercase tracking-[0.32em] text-[#C5A059]">{t.eyebrow}</p>
            <h1 className="snr-fade snr-fade-2 mt-4 whitespace-pre-line font-serif text-4xl leading-[1.02] tracking-tight md:text-6xl">
              {t.title}
            </h1>
            <p className="snr-fade snr-fade-3 mt-6 max-w-2xl text-base leading-relaxed text-[#F5F2EA]/70 md:text-lg">
              {t.lede}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href={dealHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059] px-5 py-3 text-sm font-semibold text-[#0B1710] transition-colors hover:bg-[#D8B77D]"
              >
                <Lock className="h-4 w-4" />
                {t.ctaDeal}
              </Link>
              <Link
                href={joinHref}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm text-[#F5F2EA]/90 transition-colors hover:border-white/40 hover:text-white"
              >
                {t.ctaTalk}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-4 text-[11px] text-[#F5F2EA]/45">{t.note}</p>
          </div>
        </div>
      </section>

      {/* Cifras */}
      <section className="border-y border-white/10 bg-[#0C1A12]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-10 sm:grid-cols-3 md:px-10">
          {t.stats.map(([value, label]) => (
            <div key={label} className="border-t border-[#C5A059]/30 pt-4">
              <p className="font-serif text-3xl text-[#C5A059]">{value}</p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-[0.22em] text-[#F5F2EA]/50">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Activo */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-24">
        <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.assetKicker}</p>
        <div className="mt-4 grid gap-10 md:grid-cols-[1.05fr_0.95fr] md:items-start">
          <div>
            <h2 className="font-serif text-3xl leading-tight md:text-4xl">{t.assetTitle}</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-[#F5F2EA]/65">{t.assetBody}</p>
            <dl className="mt-8 divide-y divide-white/10 border-t border-white/10">
              {t.assetFacts.map(([key, value]) => (
                <div key={key} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-8">
                  <dt className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F5F2EA]/40">{key}</dt>
                  <dd className="text-[13px] text-[#F5F2EA]/80 sm:text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <figure className="overflow-hidden rounded-2xl border border-white/10">
            <img src={`${IMG}/cover_vista.webp`} alt="Vista del proyecto" className="h-full w-full object-cover" loading="lazy" />
            <figcaption className="border-t border-white/10 px-4 py-3 text-[10px] font-mono uppercase tracking-[0.18em] text-[#F5F2EA]/40">
              Imagen ilustrativa · Bucerías, Nayarit
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Arquitectura */}
      <section className="bg-[#0C1A12] py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.archKicker}</p>
          <h2 className="mt-4 max-w-3xl font-serif text-3xl leading-tight md:text-4xl">{t.archTitle}</h2>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-[#F5F2EA]/65">{t.archBody}</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["amenidades.webp", "Amenidades"],
              ["wellness.webp", "Wellness"],
              ["coworking.webp", "Coworking"],
              ["mapa_torre.webp", "Planta"],
            ].map(([file, caption]) => (
              <figure key={file} className="overflow-hidden rounded-xl border border-white/10">
                <img src={`${IMG}/${file}`} alt={caption} className="h-40 w-full object-cover" loading="lazy" />
                <figcaption className="border-t border-white/10 px-3 py-2 text-[9px] font-mono uppercase tracking-[0.16em] text-[#F5F2EA]/40">
                  {caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Modelo */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-24">
        <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.modelKicker}</p>
        <div className="mt-4 grid gap-10 md:grid-cols-[0.95fr_1.05fr] md:items-start">
          <div>
            <h2 className="font-serif text-3xl leading-tight md:text-4xl">{t.modelTitle}</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-[#F5F2EA]/65">{t.modelBody}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {t.tiers.map(([name, text], index) => (
              <div key={name} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <p className="font-mono text-[10px] text-[#C5A059]">0{index + 1}</p>
                <p className="mt-2 font-serif text-lg">{name}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#F5F2EA]/55">{text}</p>
              </div>
            ))}
            <p className="sm:col-span-2 text-[11px] text-[#F5F2EA]/40">{t.tiersNote}</p>
          </div>
        </div>
      </section>

      {/* Gobierno */}
      <section className="border-y border-white/10 bg-[#0C1A12] py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.govKicker}</p>
          <div className="mt-4 grid gap-8 md:grid-cols-[1fr_1fr] md:items-center">
            <div>
              <h2 className="font-serif text-3xl leading-tight md:text-4xl">{t.govTitle}</h2>
              <p className="mt-5 text-[15px] leading-relaxed text-[#F5F2EA]/65">{t.govBody}</p>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-[#C5A059]/25 bg-[#C5A059]/[0.06] p-6">
              <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-[#C5A059]" />
              <div>
                <p className="text-[12px] font-semibold text-[#F5F2EA]">AZTECAS HUB S.A.P.I. de C.V.</p>
                <p className="mt-2 text-[12px] leading-relaxed text-[#F5F2EA]/55">
                  Contratos, escrituras y memoria técnica en la sala de datos, tras confidencialidad.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-mono uppercase tracking-[0.18em] text-[#F5F2EA]/50">
                    Contrato
                  </span>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-mono uppercase tracking-[0.18em] text-[#F5F2EA]/50">
                    Gobernanza
                  </span>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-mono uppercase tracking-[0.18em] text-[#F5F2EA]/50">
                    Due diligence
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Riesgos */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-24">
        <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.riskKicker}</p>
        <h2 className="mt-4 max-w-3xl font-serif text-3xl leading-tight md:text-4xl">{t.riskTitle}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {t.risks.map(([name, text]) => (
            <div key={name} className="rounded-xl border border-white/10 p-5">
              <p className="text-[12px] font-semibold text-[#F5F2EA]">{name}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-[#F5F2EA]/55">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Proceso */}
      <section className="bg-[#0C1A12] py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <p className="text-[11px] font-mono uppercase tracking-[0.3em] text-[#C5A059]">{t.processKicker}</p>
          <h2 className="mt-4 font-serif text-3xl leading-tight md:text-4xl">{t.processTitle}</h2>
          <ol className="mt-8 grid gap-3 md:grid-cols-4">
            {t.steps.map(([n, title, text]) => (
              <li key={n} className="rounded-xl border border-white/10 p-5">
                <p className="font-mono text-[10px] text-[#C5A059]">{n}</p>
                <p className="mt-2 text-[13px] font-semibold text-white">{title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#F5F2EA]/50">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Cierre */}
      <section className="mx-auto max-w-4xl px-6 py-20 text-center md:px-10 md:py-28">
        <h2 className="font-serif text-3xl leading-tight md:text-5xl">{t.closeTitle}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-[#F5F2EA]/60">{t.closeBody}</p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="https://wa.me/18336529213?text=SNARAI%20pitch"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059] px-6 py-3 text-sm font-semibold text-[#0B1710] transition-colors hover:bg-[#D8B77D]"
          >
            {t.closeWa}
            <ArrowRight className="h-4 w-4" />
          </a>
          <Link
            href={dealHref}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-6 py-3 text-sm text-[#F5F2EA]/90 transition-colors hover:border-white/40 hover:text-white"
          >
            <FileText className="h-4 w-4" />
            {t.ctaDeal}
          </Link>
        </div>
      </section>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F5F2EA]/35">
            S'NARAI · AZTECAS HUB S.A.P.I. DE C.V.
          </p>
          <p className="max-w-xl text-[10px] leading-relaxed text-[#F5F2EA]/30">{t.footer}</p>
        </div>
      </footer>
    </main>
  );
}
