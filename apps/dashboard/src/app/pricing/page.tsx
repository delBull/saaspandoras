import Link from 'next/link';
import type { Metadata } from 'next';
import { PRODUCT_REGISTRY, type ProductKey } from '@saasfly/shared';
import { JsonLd } from '@/components/seo/JsonLd';
import { faqPageSchema } from '@/lib/seo/structured-data';

export const metadata: Metadata = {
  title: "Pandora's | Planes de Hermes + Growth y RWA por due diligence",
  description:
    "Planes vigentes de Pandora's: Hermes + Growth (agentes de IA y CRM) en un solo plan, y RWA (estructuración digital de activos) por evaluación de due diligence, sin paquetes ni precios públicos. Prueba de 72 horas sin tarjeta.",
};

const LANDINGS = {
  hermes: 'https://pandoras.finance/es/hermes',
  growth: 'https://pandoras.finance/es/growth',
  rwa: 'https://pandoras.finance/es/rwa',
} as const;

const TRIAL_URL = 'https://dash.pandoras.finance/hermes/experience';

const verticals: Array<{
  key: keyof typeof LANDINGS;
  product: ProductKey;
  name: string;
  tagline: string;
  description: string;
  cta: string;
  bullets: string[];
}> = [
  {
    key: 'hermes',
    product: 'HERMES',
    name: "Pandora's · Hermes + Growth",
    tagline: 'Un solo sistema, un solo plan mensual',
    description:
      'Hermes atiende, califica y da seguimiento con aprobación humana; Growth captura con origen, ordena el CRM y mide. Se contratan juntos: no se venden por separado.',
    cta: 'Ver Hermes + Growth',
    bullets: [
      'Atención y precalificación con autorización humana',
      'CRM, pipeline, contenido y correo con consentimiento',
      'Reportes con fuente visible y API documentada',
    ],
  },
  {
    key: 'rwa',
    product: 'TOKENIZATION',
    name: 'RWA',
    tagline: 'Activos reales con estructura digital',
    description:
      'Deal Room privado, expediente documental, firma electrónica con evidencia verificable, registro y portal para titulares.',
    cta: 'Ver RWA',
    bullets: ['Estructuración del instrumento', 'Deal Room con NDA y firma', 'Expediente y portal de titulares'],
  },
];

const PRICING_FAQS = [
  {
    question: '¿Qué incluye Hermes + Growth?',
    answer:
      'Un solo plan: Hermes atiende, califica y da seguimiento con aprobación humana; Growth captura con origen, ordena el CRM y mide. No se venden por separado.',
  },
  {
    question: '¿Cuánto cuesta Hermes + Growth?',
    answer:
      'Starter cuesta $299/mes, Growth $699/mes y Enterprise se define con el equipo. La prueba de 72 horas es gratis y no requiere tarjeta.',
  },
  {
    question: '¿Qué es un agente de IA gobernado?',
    answer:
      'Un agente que atiende con el conocimiento aprobado del negocio y pide autorización humana antes de ejecutar acciones sensibles como pagos, contratos, envíos masivos o cambios de datos.',
  },
  {
    question: '¿En qué canales puede atender Hermes?',
    answer:
      'En los canales configurados por el tenant: web, WhatsApp, Telegram, correo y API. Cada canal conserva su contexto y permisos.',
  },
  {
    question: '¿Qué significa estructurar un activo real (RWA)?',
    answer:
      'Documentar el activo, su gobierno, permisos y expediente antes de digitalizarlo, con evidencia y mecanismos de salida claros.',
  },
  {
    question: '¿Cómo se cotiza RWA?',
    answer:
      'No hay paquetes ni precios públicos: cada proyecto se evalúa por due diligence y, si califica, el alcance y las condiciones se definen por escrito.',
  },
] as const;

const PLAN_LABEL: Record<string, string> = {
  sandbox: 'Prueba',
  starter: 'Starter',
  growth: 'Growth',
  enterprise: 'Enterprise',
};

function formatPeriod(period: string): string {
  if (period === 'trial') return 'sin tarjeta';
  if (period === 'month') return 'USD / mes';
  if (period === 'project') return 'USD / proyecto';
  if (period === 'year') return 'USD / año';
  return '';
}

function formatPrice(price: number | null): string {
  if (price === null) return 'A medida';
  if (price === 0) return '$0';
  return `$${price.toLocaleString('en-US')}`;
}

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <JsonLd data={faqPageSchema(PRICING_FAQS)} />
      <header className="mb-12 max-w-3xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-violet-400">
          Pandora&apos;s
        </p>
        <h1 className="text-4xl font-bold leading-tight text-white md:text-5xl">
          Hermes y Growth van juntos. RWA se evalúa por due diligence.
        </h1>
        <p className="mt-4 text-lg text-zinc-400">
          Hermes y Growth son un solo sistema: se contratan en un plan único —Starter $299/mes,
          Growth $699/mes o Enterprise a medida—. RWA es una línea distinta: cada proyecto se
          evalúa por due diligence y el alcance se define por escrito; no hay paquetes ni precios
          públicos.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href={TRIAL_URL}
            className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200"
          >
            Probar Hermes + Growth 72 horas gratis
          </a>
          <span className="text-xs text-zinc-500">
            Espacio real y aislado · sin tarjeta · tu información queda preservada al terminar
          </span>
        </div>
      </header>

      <section aria-labelledby="verticales" className="mb-14">
        <h2 id="verticales" className="mb-6 text-2xl font-bold text-white">
          Líneas de producto
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {verticals.map((vertical) => {
            const product = PRODUCT_REGISTRY[vertical.product];
            const plans =
              vertical.key === 'rwa'
                ? []
                : (['starter', 'growth', 'enterprise'] as const).map((planKey) => ({
                    label: PLAN_LABEL[planKey] ?? planKey,
                    pricing: product.pricing[planKey],
                  }));
            return (
              <article
                key={vertical.key}
                className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-6"
              >
                <h3 className="text-lg font-bold text-white">{vertical.name}</h3>
                <p className="mt-1 text-sm text-violet-300">{vertical.tagline}</p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">{vertical.description}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-zinc-400">
                  {vertical.bullets.map((bullet) => (
                    <li key={bullet}>· {bullet}</li>
                  ))}
                </ul>
                {vertical.key === 'rwa' ? (
                  <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-zinc-300">
                    <p className="font-medium text-white">Evaluación por due diligence</p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      Sin paquetes ni precios públicos. Revisamos activo, documentación, estructura,
                      riesgos, responsables y salida; si el proyecto califica, el alcance y las
                      condiciones se definen por escrito.
                    </p>
                  </div>
                ) : (
                  <dl className="mt-5 space-y-2 rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
                    {plans.map((plan) => (
                      <div key={plan.label} className="flex items-baseline justify-between gap-3">
                        <dt className="text-zinc-400">{plan.label}</dt>
                        <dd className="text-right font-semibold text-white">
                          {formatPrice(plan.pricing.price)}
                          <span className="ml-1 text-[10px] font-normal text-zinc-500">
                            {formatPeriod(plan.pricing.period)}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                <a
                  href={LANDINGS[vertical.key]}
                  className="mt-5 block rounded-lg border border-white/15 px-4 py-2 text-center text-sm font-medium text-zinc-200 transition hover:border-white/30 hover:text-white"
                >
                  {vertical.cta}
                </a>
              </article>
            );
          })}
        </div>
        <p className="mt-5 text-xs text-zinc-500">
          Hermes y Growth no se venden por separado: un plan cubre el sistema completo. Enterprise
          se define en conversación (multi-agente, integraciones propias, SLA y revisión de
          seguridad). RWA no tiene paquetes: se evalúa por due diligence y el alcance se acuerda
          por escrito.
        </p>
      </section>

      <section aria-labelledby="diagnostico" className="mb-14">
        <div className="rounded-2xl border border-purple-500/30 bg-purple-500/[0.06] p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <h2 id="diagnostico" className="text-2xl font-bold text-white">
                Diagnóstico y plan de 30 días
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                Una sesión de trabajo donde revisamos tu operación real —oferta, canales, CRM y
                proceso— y sales con un plan concreto: qué medir, qué cambiar y en qué orden. No es
                una llamada de ventas.
              </p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-bold text-white">100 USD</p>
              <p className="text-xs text-zinc-400">pago único</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Qué recibes
              </h3>
              <ul className="space-y-1.5 text-sm text-zinc-300">
                <li>· Revisión de tu embudo actual y puntos de fuga</li>
                <li>· Plan de 30 días priorizado, con responsables</li>
                <li>· Qué métricas instrumentar y con qué fuente</li>
                <li>· Recomendación explícita: qué vertical necesitas (o si no necesitas ninguna)</li>
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Condiciones claras
              </h3>
              <ul className="space-y-1.5 text-sm text-zinc-300">
                <li>· Si contratas un plan, los 100 USD se descuentan del primer pago</li>
                <li>· Si no puedes asistir, devolvemos el 50%</li>
                <li>· Duración: 60 minutos, en línea</li>
                <li>· Recibes el plan por escrito, aunque no contrates</li>
              </ul>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/schedule/pandoras?type=strategy"
              className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-zinc-200"
            >
              Reservar diagnóstico
            </Link>
            <span className="text-xs text-zinc-500">
              Agenda confirmada al reservar · horario CDMX
            </span>
          </div>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="mb-14">
        <h2 id="faq-title" className="mb-2 text-2xl font-bold text-white">
          Preguntas frecuentes
        </h2>
        <p className="mb-6 text-sm text-zinc-400">
          Respuestas directas sobre planes, Hermes + Growth y RWA.
        </p>
        <dl className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
          {PRICING_FAQS.map((faq) => (
            <div key={faq.question} className="p-6">
              <dt className="text-base font-semibold text-white">{faq.question}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-zinc-400">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="rounded-2xl border border-white/10 p-6">
        <h2 className="text-lg font-bold text-white">¿No sabes cuál elegir?</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Puedes empezar por la prueba de 72 horas de Hermes + Growth o por la landing de cada
          vertical. Si aún tienes dudas, el diagnóstico te da un plan y una recomendación honesta,
          incluso si la respuesta es que todavía no necesitas contratarnos.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={TRIAL_URL}
            className="inline-block rounded-xl bg-purple-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-purple-400"
          >
            Iniciar prueba de 72 horas
          </a>
          <Link
            href="/schedule/pandoras?type=strategy"
            className="inline-block rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-white/30 hover:text-white"
          >
            Reservar diagnóstico
          </Link>
        </div>
      </footer>
    </main>
  );
}
