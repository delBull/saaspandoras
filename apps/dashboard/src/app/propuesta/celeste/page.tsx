import type { Metadata } from 'next';
import { PrintButton } from './PrintButton';
import { AcceptProposalButton } from './AcceptProposalButton';

export const metadata: Metadata = {
  title: "Propuesta comercial — Celeste × Pandora's",
  description:
    'Propuesta formal para vender el 50% restante del inventario fraccional de Celeste: 104 fracciones, con Growth OS, Hermes y Media Co integrados a su equipo comercial.',
  robots: { index: false, follow: false },
  openGraph: {
    title: "Propuesta comercial — Celeste × Pandora's",
    description:
      'Infraestructura comercial para el inventario fraccional restante (104 fracciones). Implementación + operación de 90 días.',
    type: 'article',
  },
};

const DEAL_PUBLIC_ID_PATTERN = /^PDR-[A-Z0-9]{4,32}$/i;

/**
 * Link del Deal Room del documento.
 * Prioridad: `?deal=PDR-XXXX` (lo manda el Deal Room / la sala) → variable de entorno
 * → sin enlace (se muestra aviso, no un link inventado).
 */
// La propuesta de Celeste ya está vinculada a su Deal Room vigente (mismo ID
// citado en la sección 12). Si no llega `?deal=` ni hay variable de entorno,
// se usa ese vínculo real en lugar de ocultar la sala.
const CELESTE_DEAL_PUBLIC_ID = "PDR-63C2E9";

function resolveDealPublicId(dealParam?: string | string[]): string {
  const raw = Array.isArray(dealParam) ? dealParam[0] : dealParam;
  const candidate = raw && DEAL_PUBLIC_ID_PATTERN.test(raw) ? raw.toUpperCase() : null;
  const fallback = process.env.NEXT_PUBLIC_CELESTE_DEAL_PUBLIC_ID?.trim() || CELESTE_DEAL_PUBLIC_ID;
  return (
    candidate ??
    (fallback && DEAL_PUBLIC_ID_PATTERN.test(fallback) ? fallback.toUpperCase() : CELESTE_DEAL_PUBLIC_ID)
  );
}

const facts = [
  ['104 fracciones disponibles', 'el 50% restante del inventario fraccional'],
  ['USD 138,000 – 181,000', '2 recámaras aprox. · 3 recámaras aprox.'],
  ['USD 155,000', 'ticket promedio informado'],
  ['CDMX · Oaxaca · extranjeros', 'mercados principales; motivación vacacional'],
  ['1 Huatulco + 2 CDMX', 'equipo comercial actual de Celeste'],
  ['USD 250 / noche', 'Estancia Discovery, descontable del anticipo (condiciones a confirmar)'],
] as const;

const scope = [
  {
    n: '01',
    title: 'Estrategia y oferta fraccional',
    items: [
      'Perfil de comprador ideal por mercado y zona: Huatulco, CDMX, Oaxaca y compradores extranjeros',
      'Oferta comercial por tipología (2 y 3 recámaras) con precios e inventario validados con Celeste',
      'Mensajes por motivación: uso vacacional, estancias anuales y derecho de uso con reglas escritas',
      'Sin lenguaje hotelero ni promesas de rendimiento: el foco es vender las fracciones disponibles',
    ],
  },
  {
    n: '02',
    title: 'Growth OS: captación, CRM y atribución',
    items: [
      'Landing y catálogo digital del inventario fraccional disponible, con fichas por tipología y llamada a solicitar información o agendar Discovery',
      'CRM y pipeline con etapas, responsables, próxima acción, origen y UTM',
      'Atribución por canal, campaña, zona y pieza de contenido',
      'Reporte semanal con fuente, periodo y límites de cada dato',
    ],
  },
  {
    n: '03',
    title: 'Hermes: atención y precalificación gobernadas',
    items: [
      'Conocimiento autorizado de Celeste: modelo fraccional, tipologías, precios confirmados, reglas de uso y Discovery',
      'Atención en español e inglés, recopilación de datos y precalificación para agendar con el equipo de Celeste',
      'Hermes propone y atiende dentro de reglas; no autoriza excepciones ni promete condiciones',
      'WhatsApp automatizado sujeto a número, verificación Meta, plantillas y prueba end-to-end; al inicio, atención humana asistida',
    ],
  },
  {
    n: '04',
    title: 'Media Co: contenido para compradores fraccionales',
    items: [
      '4 piezas de contenido al mes incluidas; 8 solo mediante ampliación cotizada',
      'Temas: qué es una fracción, calendario de uso, derechos y reglas, Huatulco y experiencia Discovery, objeciones frecuentes',
      'Cada pieza con concepto, copy, formato base y una adaptación',
      'Aprobación explícita de Celeste antes de publicar',
    ],
  },
  {
    n: '05',
    title: 'Campañas de adquisición',
    items: [
      'Diseño, lanzamiento y optimización manual de campañas en Meta y Google con accesos autorizados',
      'Segmentación por zona, intención de viaje/compra y perfiles similares a compradores existentes',
      'Pruebas controladas de audiencia, mensaje y creativo',
      'Presupuesto publicitario pagado por Celeste directamente a las plataformas (pass-through)',
    ],
  },
  {
    n: '06',
    title: 'Conversión a visita e integración con su equipo',
    items: [
      'Guiones de atención, criterios de calificación y traspaso ordenado a las asesoras de Celeste',
      'Coordinación de solicitudes de Estancia Discovery y seguimiento post-visita',
      'Celeste aporta marca, inventario, precios, cierre y relación con el comprador',
      'Reunión semanal conjunta para revisar calidad de leads, objeciones, visitas y ajustes',
    ],
  },
] as const;

const phases = [
  { week: 'Semana 1', title: 'Diagnóstico y arquitectura fractional', detail: 'Estrategia, oferta, audiencias por zona, CRM, tracking y línea base' },
  { week: 'Semanas 2–3', title: 'Implementación', detail: 'Landing y catálogo de inventario disponible, guiones, conocimiento de Hermes y campañas en borrador' },
  { week: 'Semana 4', title: 'Lanzamiento (meta)', detail: 'Campañas y atención operando; sujeta a accesos, materiales y aprobaciones' },
  { week: 'Semanas 5–11', title: 'Operación y optimización', detail: 'Revisión semanal de audiencias, mensajes, creativos, calidad de lead, contenido y seguimiento' },
  { week: 'Semana 12', title: 'Cierre', detail: 'Reporte final, entrega de activos y decisión de continuidad' },
] as const;

const included = [
  'Diagnóstico comercial, posicionamiento fraccional y definición de oferta',
  'Landing page y catálogo digital del inventario disponible (104 fracciones)',
  'CRM, pipeline, responsables y trazabilidad por origen',
  'Hermes: atención y precalificación con conocimiento de Celeste (sujeto a gate de WhatsApp; al inicio atención humana asistida)',
  'Campañas en Meta y Google: estructura, creatividades, lanzamiento y optimización manual',
  '4 piezas de contenido al mes incluidas (8 como ampliación cotizada, con material y aprobaciones a tiempo)',
  'Seguimiento de prospectos y coordinación de solicitudes de Estancia Discovery',
  'Reporte semanal y reunión de revisión conjunta',
] as const;

const notIncluded = [
  'Operación hotelera o administración del inmueble',
  'Pauta publicitaria: la paga Celeste directamente a Meta y Google',
  'Impuestos: el IVA se agrega si se factura en México',
  'Viajes y gastos de traslado',
  'Producción audiovisual especial (estudio, locación, equipo profesional)',
  'Servicios externos extraordinarios (desarrollo a medida, integraciones fuera de alcance)',
  'Tokenización o estructura legal/financiera de las fracciones',
  'Incentivo por ventas atribuibles (se pacta por separado y no forma parte de los honorarios)',
] as const;

const assumptions = [
  'El diagnóstico parte de hipótesis preliminares que se validan con datos en la semana 1.',
  'Celeste confirma inventario, precios y condiciones vigentes antes de la semana 2.',
  'La atención arranca de forma humana asistida. La automatización por WhatsApp se habilita solo tras validación técnica y aprobación de Meta.',
  'La semana 4 es una meta de activación, no una garantía: depende de accesos, materiales y aprobaciones.',
  'Se requiere aviso de privacidad y acuerdo de tratamiento de datos antes de captar prospectos.',
] as const;

export default async function CelesteProposalPage({
  searchParams,
}: {
  searchParams: Promise<{ deal?: string | string[] }>;
}) {
  const { deal } = await searchParams;
  const dealPublicId = resolveDealPublicId(deal);

  return (
    <main id="proposal-print" className="mx-auto max-w-4xl px-6 py-12 print:max-w-none print:px-0 print:py-0">
      {/* ======================================================= */}
      {/* ESTILOS DE IMPRESIÓN — patrón probado en admin/report    */}
      {/* ======================================================= */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              /* Margen 0 en @page: los márgenes los pone el CONTENEDOR, así se
                 respetan aunque el diálogo de impresión esté en "Márgenes: Ninguno". */
              /* Vertical: @page es el ÚNICO mecanismo que se repite en cada página.
                 Horizontal: lo aporta el padding del contenedor (se repite solo). */
              @page { size: letter; margin: 0.55in 0; }
              html, body {
                background: #ffffff !important;
                color: #111111 !important;
                font-family: Arial, Helvetica, sans-serif !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              body * { visibility: hidden; }
              #proposal-print, #proposal-print * { visibility: visible; }
              #proposal-print {
                position: absolute; left: 0; top: 0;
                width: 100%;
                box-sizing: border-box;
                /* Solo lateral: el vertical lo pone @page en cada página */
                padding: 0 0.65in !important;
                max-width: none !important;
                background: #ffffff !important;
              }
              #proposal-print * {
                color: #111111 !important; background: transparent !important;
                border-color: #d4d4d8 !important; box-shadow: none !important;
              }
              #proposal-print h1, #proposal-print h2, #proposal-print h3 { color: #000000 !important; }
              #proposal-print .brand-mark { background: #7c3aed !important; color: #ffffff !important; }
              #proposal-print .brand-rule { background: #7c3aed !important; }
              #proposal-print thead { background: #f4f4f5 !important; }
              #proposal-print section { break-inside: avoid; page-break-inside: avoid; }
              #proposal-print h2, #proposal-print h3 { break-after: avoid; page-break-after: avoid; }
              #proposal-print a { text-decoration: none !important; }
            }
          `,
        }}
      />

      {/* Barra de acciones — oculta al imprimir */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-xs uppercase tracking-[0.2em] text-purple-400">Documento confidencial</p>
        <div className="flex items-center gap-3">
          <AcceptProposalButton dealPublicId={dealPublicId} variant="compact" />
          <PrintButton />
        </div>
      </div>

      <header className="mb-12 border-b border-white/10 pb-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="brand-mark flex h-9 w-9 items-center justify-center rounded-lg bg-purple-500 text-sm font-black text-white" aria-hidden="true">P</span>
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.3em] text-white">Pandora&apos;s</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">Growth OS · Hermes · Media Co</p>
            </div>
          </div>
          <div className="text-right text-[10px] uppercase tracking-[0.15em] text-zinc-500">
            <p>Propuesta formal</p>
            <p className="text-zinc-400">v3.0 · Diciembre 2026</p>
          </div>
        </div>
        <div className="brand-rule mb-6 h-px w-full bg-purple-500/40" />
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-purple-400">
          Propuesta comercial · Inventario fraccional restante
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-white md:text-4xl">
          Vender el 50% restante del inventario fraccional de Celeste
        </h1>
        <p className="mt-3 text-base text-zinc-400">
          Pandora&apos;s diseña, implementa y opera la infraestructura comercial para atraer compradores
          ideales y acompañarlos hasta la visita. Se integra al equipo de marketing y ventas actual de
          Celeste, que conserva el cierre y la relación con el comprador.
        </p>
        <dl className="mt-6 grid gap-2 text-sm text-zinc-400 sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Preparado para</dt>
            <dd className="text-zinc-200">Celeste Beach Residences &amp; Spa · Eduardo</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Duración</dt>
            <dd className="text-zinc-200">90 días (12 semanas)</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-zinc-500">Moneda</dt>
            <dd className="text-zinc-200">USD (dólares estadounidenses)</dd>
          </div>
        </dl>
        <p className="mt-4 text-[11px] text-zinc-500">
          Documento vinculado al Deal Room <strong className="text-zinc-300">PDR-63C2E9</strong>.
          Foco: inventario fraccional disponible (104 fracciones). No incluye operación hotelera.
        </p>
      </header>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">1. Resumen ejecutivo</h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          El objetivo es acelerar la colocación del <strong className="text-white">50% restante del
          inventario fraccional de Celeste</strong> —<strong className="text-white">104 fracciones
          disponibles</strong>— con una infraestructura comercial propia, integrada al equipo de marketing
          y ventas que Celeste ya opera. El foco de esta propuesta es la venta de fracciones; no la
          operación hotelera del inmueble.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          Pandora&apos;s aporta <strong className="text-white">Growth OS + Hermes + Media Co</strong> para
          atraer compradores ideales en las zonas de mayor intención, calificar prospectos, dar
          seguimiento medible y coordinar visitas a la experiencia Discovery. Celeste conserva la marca,
          el inventario, el precio, el cierre y la relación con el comprador.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([value, label]) => (
            <div key={value} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-base font-semibold text-white">{value}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{label}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-zinc-500">
          Diagnóstico preliminar: el reto no es el producto ni el precio, es generar suficientes
          interesados calificados y acompañarlos hasta la visita y la decisión de compra. Se valida con
          datos durante la semana 1.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-white">2. Alcance del servicio</h2>
        <p className="mb-4 text-sm leading-relaxed text-zinc-300">
          <strong className="text-white">No es una agencia de redes sociales ni una operación hotelera.</strong>{' '}
          Es la infraestructura comercial para vender el inventario fraccional restante, conectada con el
          equipo actual de Celeste.
        </p>
        <div className="space-y-5">
          {scope.map((block) => (
            <article key={block.n} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
              <h3 className="mb-2 flex items-baseline gap-3 text-base font-semibold text-white">
                <span className="font-mono text-xs text-purple-400">{block.n}</span>
                {block.title}
              </h3>
              <ul className="space-y-1.5 text-sm text-zinc-300">
                {block.items.map((item) => (
                  <li key={item}>· {item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-white">3. Integración con el equipo de Celeste</h2>
        <div className="overflow-hidden rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3">Celeste aporta</th>
                <th className="px-4 py-3">Pandora&apos;s aporta</th>
              </tr>
            </thead>
            <tbody className="text-zinc-300">
              <tr className="border-t border-white/5">
                <td className="px-4 py-3">Marca, inventario, precios y condiciones vigentes</td>
                <td className="px-4 py-3">Growth OS, landing/catálogo, CRM y atribución</td>
              </tr>
              <tr className="border-t border-white/5">
                <td className="px-4 py-3">Equipo comercial: 1 asesora Huatulco + 2 vendedores CDMX</td>
                <td className="px-4 py-3">Captación, contenido, campañas y precalificación asistida por Hermes</td>
              </tr>
              <tr className="border-t border-white/5">
                <td className="px-4 py-3">Cierre de la venta y relación con el comprador</td>
                <td className="px-4 py-3">Seguimiento medible, agenda Discovery y reporte semanal</td>
              </tr>
              <tr className="border-t border-white/5">
                <td className="px-4 py-3">Aprobaciones de marca y presupuesto de pauta</td>
                <td className="px-4 py-3">Operación de campañas y optimización semanal</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-zinc-500">
          Regla de colaboración: una reunión semanal conjunta para revisar calidad de leads, objeciones,
          visitas y ajustes. Nada se publica sin aprobación de Celeste.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">4. Cómo lo vamos a hacer: adquisición orientada a conversión</h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          No vendemos campañas para conseguir leads baratos. Aplicamos a Celeste un sistema de adquisición
          y conversión diseñado para vender un activo inmobiliario fraccional a compradores que no están
          buscando en el momento. El detalle operativo interno no forma parte de esta propuesta; aquí
          mostramos el sistema, los controles y los resultados que mediremos.
        </p>
        <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-5 text-sm leading-relaxed text-emerald-100">
          <strong className="text-white">Principio rector:</strong> cada peso de pauta se juzga por{' '}
          conversaciones calificadas y visitas, no por clics ni leads baratos. Si un anuncio trae leads
          que no califican, se apaga y se reescribe; no se escala.
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            ['1. Oferta y ángulos por problema', 'Antes de pautar definimos con Celeste qué problema resuelve la fracción (uso vacacional, acceso a Huatulco, calendario escrito, alternativa a comprar una propiedad completa) y los mensajes por zona y tipo de comprador.'],
            ['2. Contenido que filtra y abre conversación', 'Piezas con una sola CTA a conversación/DM/landing; no contenido genérico de “propiedad de playa”. Probamos ángulos y formatos en tandas controladas y retiramos los que no generan conversación.'],
            ['3. Ruta de captura sin fugas', 'Anuncio → landing o DM oficial → consentimiento explícito → CRM con origen y UTM → calificación con preguntas clave → traspaso a asesora de Celeste. Respuesta inicial en horario hábil y seguimiento con límites y opt-out.'],
            ['4. Calificación antes de gastar tiempo', 'Definimos con Celeste los criterios de lead calificado (capacidad/ventana de compra, uso, decisión, zona). Sólo avanzan a oportunidad los que los cumplen: el equipo comercial recibe prospectos filtrados, no volumen.'],
            ['5. Pruebas y reglas de corte semanales', 'Validamos hipótesis por bloques de 7 días (ángulo, audiencia, oferta, formato). Reasignamos presupuesto al que supera los umbrales de calidad y pausamos el resto. No se escala un CPL bajo si no convierte a conversación calificada.'],
            ['6. Medición de conversión, no de vanidad', 'Pixel/CAPI, eventos de conversión (Lead, conversación/WhatsApp, solicitud Discovery, visita), UTM y CRM. Reporte semanal por canal, campaña y ángulo con costo por lead calificado, costo por conversación y costo por visita; ventas atribuibles si se acuerda incentivo.'],
            ['7. Bucle de aprendizaje con Celeste', 'Reunión semanal con asesoras para leer objeciones y motivos de pérdida; eso retroalimenta mensajes, oferta y audiencias la semana siguiente.'],
          ].map(([title, text]) => (
            <div key={title} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-5 overflow-hidden rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3">Compromiso operativo</th>
                <th className="px-4 py-3">Cómo se verifica</th>
              </tr>
            </thead>
            <tbody className="text-zinc-300">
              {[
                ['Medición instalada antes de encender pauta', 'Pixel/CAPI, eventos de conversión, UTM y CRM configurados en semana 1'],
                ['Cada lead con origen, consentimiento y responsable', 'Campos obligatorios en CRM; sin origen no se reporta como lead'],
                ['Calificación aplicada antes del handoff', 'Criterios escritos acordados en semana 1; % calificado en reporte'],
                ['Velocidad de primera respuesta', 'Registro de tiempo de respuesta en horario hábil; alerta si se excede'],
                ['Decisiones semanales documentadas', 'Registro de ajuste/pausa/escala por campaña y ángulo, con su motivo'],
                ['Escala sólo con calidad', 'Presupuesto adicional reservado para los ángulos que superen el umbral de conversación acordado'],
                ['Reporte con fuente y límites', 'Reporte semanal por canal/ángulo: inversión, leads, % calificados, conversaciones, solicitudes Discovery, visitas, costo por cada etapa y ventas atribuibles (si se acuerda)'],
              ].map(([item, check]) => (
                <tr key={item} className="border-t border-white/5">
                  <td className="px-4 py-3 font-medium text-white">{item}</td>
                  <td className="px-4 py-3 text-zinc-300">{check}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-zinc-500">
          <strong className="text-zinc-300">Lo que no haremos:</strong> comprar listas, scrapear PII,
          optimizar por clics baratos, escalar anuncios que sólo generan curiosidad ni reportar leads sin
          su origen y su etapa real. <strong className="text-zinc-300">No se garantizan ventas</strong>; sí
          un sistema medible que corta rápido lo que no convierte y concentra el presupuesto en lo que sí.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-white">5. Aceptación, alta como cliente y onboarding</h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          El flujo continúa después de la firma; no termina en un PDF enviado por correo.
        </p>
        <ol className="mt-4 space-y-3 text-sm text-zinc-300">
          {[
            ['Aceptar en la propuesta visual', 'El cliente revisa la propuesta completa sin necesidad de entrar al Deal Room y pulsa Aceptar propuesta. En ese momento se registra su aceptación, se da de alta como cliente en Pandora\'s, se suma al pipeline de Growth OS de Pandora\'s y se dispara el correo de bienvenida con la insignia de adquisición, el enlace personal para firmar el acuerdo en el Deal Room (PDR-63C2E9) y el enlace de alta en línea.'],
            ['Bienvenida y seguimiento programado', 'El correo de bienvenida incluye la insignia de cliente Pandora\'s, el resumen de lo aceptado y los accesos. En las siguientes 24 horas se envía el cuestionario de onboarding con los datos que necesitamos de Celeste y los datos que Celeste necesita de nosotros; si no se responde, se envía un recordatorio único a las 48 horas.'],
            ['Firma en el Deal Room', 'Desde su correo, el cliente abre su enlace personal, firma el NDA y acepta/firma la propuesta con firma on-chain (EIP-191, gratuita y sin gas). Se registra sello de tiempo, audit trail y se envía la copia firmada en PDF.'],
            ['Pago de configuración inicial', 'Al completarse la firma, el sistema genera automáticamente el enlace de pago de la configuración inicial (USD 2,500) y lo envía al cliente por correo para pago por transferencia o cripto. La operación mensual (USD 1,800/mes) se factura por adelantado.'],
            ['Alta en línea sin wallet o acompañamiento', 'El cuestionario permite completar el alta en línea con un enlace personal firmado (al enviarlo se aprovisiona el espacio con Hermes + Growth OS + Media Co y se envía el acceso al portal) o responder el correo con los datos para que Pandora\'s cree el tenant. Incluye la aceptación del aviso de privacidad y tratamiento de datos; si no se acepta, no se envía.'],
            ['Portal y desarrolladores', 'Al aprovisionar el tenant, Celeste accede a su portal y a su Developer Hub de tenant (/portal/<slug>/developers) con API keys, endpoints disponibles y guía de integración. La documentación pública está en /developers/docs. El Developer Hub de Nexus es operación interna de Pandora\'s y no se comparte ni concede permisos de tenant.'],
            ['Acompañamiento con Hermes', 'Al aprovisionar el tenant se cargan los claims y el conocimiento aprobado de Celeste (inventario, precios, alcance y límites) en Hermes. Con eso Hermes atiende consultas con reglas, resume conversaciones, registra contexto para el seguimiento y escala a una persona cuando corresponde. Ninguna acción sensible ocurre sin autorización humana.'],
          ].map(([title, text]) => (
            <li key={title} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="text-sm font-semibold text-white">Datos que necesitamos de Celeste</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-zinc-400">
              <li>· Razón social, RFC, domicilio fiscal, representante legal y contacto ARCO/privacidad.</li>
              <li>· Inventario vigente (104 fracciones), precios por tipología y condiciones de pago; confirmación de la Estancia Discovery.</li>
              <li>· Reglas de uso, calendario y proceso de cierre/cesión.</li>
              <li>· Accesos a cuentas publicitarias (Meta/Google) y presupuesto de pauta aprobado.</li>
              <li>· Activos de marca (logo, fotos, videos, renders) y derechos de uso.</li>
              <li>· Moneda y datos de facturación; responsable único de aprobaciones.</li>
              <li>· Si se habilita atención automatizada: número de WhatsApp Business, verificación Meta y plantillas.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="text-sm font-semibold text-white">Datos y accesos que Celeste recibe de nosotros</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-zinc-400">
              <li>· Propuesta firmada en PDF y constancia de aceptación.</li>
              <li>· Insignia de cliente Pandora&apos;s.</li>
              <li>· Acceso al portal del tenant y a su Developer Hub (/portal/&lt;slug&gt;/developers).</li>
              <li>· Documentación pública de desarrolladores en /developers/docs y endpoints disponibles.</li>
              <li>· Plan de arranque de la semana 1, calendario de campañas y guiones aprobados.</li>
              <li>· Base de conocimiento aprobada para Hermes y reglas de escalamiento humano.</li>
              <li>· Reporte semanal con fuentes, métricas y decisiones.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-white">6. Calendario de 90 días</h2>
        <div className="overflow-hidden rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3">Semana</th>
                <th className="px-4 py-3">Fase</th>
                <th className="px-4 py-3">Qué ocurre</th>
              </tr>
            </thead>
            <tbody>
              {phases.map((phase) => (
                <tr key={phase.week} className="border-t border-white/5">
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-400">{phase.week}</td>
                  <td className="px-4 py-3 font-medium text-white">{phase.title}</td>
                  <td className="px-4 py-3 text-zinc-300">{phase.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-bold text-white">7. Inversión</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <p className="text-xs uppercase tracking-wider text-zinc-500">Configuración inicial</p>
            <p className="mt-2 text-2xl font-bold text-white">USD 2,500</p>
            <p className="mt-1 text-xs text-zinc-500">Pago único</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
            <p className="text-xs uppercase tracking-wider text-zinc-500">Operación mensual</p>
            <p className="mt-2 text-2xl font-bold text-white">USD 1,800</p>
            <p className="mt-1 text-xs text-zinc-500">Por mes · 3 meses</p>
          </div>
          <div className="rounded-xl border border-purple-500/30 bg-purple-500/[0.06] p-5">
            <p className="text-xs uppercase tracking-wider text-purple-300">Total 90 días</p>
            <p className="mt-2 text-2xl font-bold text-white">USD 7,900</p>
            <p className="mt-1 text-xs text-purple-200/70">Honorarios de servicio</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 p-5 text-sm text-zinc-300">
          <p>
            <strong className="text-white">Forma de pago:</strong> configuración inicial USD 2,500 al
            inicio (pago único); mensualidad por adelantado. El enlace de pago se envía automáticamente
            al firmar la propuesta.
          </p>
          <p className="mt-2">
            <strong className="text-white">Publicidad aparte:</strong> la paga Celeste directamente a
            las plataformas. Escenario de trabajo: <strong className="text-white">USD 1,500–3,000 / mes</strong>{' '}
            (a validar según alcance y mercado).
          </p>
          <p className="mt-2 text-zinc-400">
            <strong className="text-white">Incentivo por ventas (opcional, adicional):</strong> referencia
            0.75%–1% del importe efectivamente cobrado por Celeste en ventas atribuibles, con ventana de
            atribución de 90 días y exclusión de prospectos preexistentes. No sustituye honorarios y
            requiere revisión legal.
          </p>
          <p className="mt-2 text-zinc-400">
            <strong className="text-white">Propiedad:</strong> la implementación (dominio, landing,
            catálogo, CRM, datos, cuentas, campañas y documentación) queda bajo control de Celeste.
            Pandora&apos;s conserva su metodología, herramientas y propiedad intelectual preexistente.
          </p>
        </div>
      </section>

      <section className="mb-12 grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-bold text-white">8. Qué incluye</h2>
          <ul className="space-y-1.5 text-sm text-zinc-300">
            {included.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-xl font-bold text-white">9. Qué no incluye</h2>
          <ul className="space-y-1.5 text-sm text-zinc-300">
            {notIncluded.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">10. Supuestos y límites</h2>
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-5">
          <ul className="space-y-2 text-sm text-amber-100/90">
            {assumptions.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-zinc-400">
          <strong className="text-white">Lo que no se promete:</strong> ventas garantizadas, número de
          leads o visitas garantizadas, atención 24/7, automatización de pauta ni un asistente de
          WhatsApp operativo antes de su validación técnica y aprobación de Meta. Tampoco incluye operación
          hotelera ni administración del inmueble.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">11. Cómo trabajamos</h2>
        <ul className="space-y-2 text-sm text-zinc-300">
          <li>· <strong className="text-white">Una sola fuente de verdad:</strong> cada prospecto, etapa y resultado vive en el CRM.</li>
          <li>· <strong className="text-white">Decisiones con dato:</strong> el reporte semanal declara fuente, periodo y qué falta medir.</li>
          <li>· <strong className="text-white">Aprobaciones explícitas:</strong> ninguna pieza se publica sin aprobación de Celeste.</li>
          <li>· <strong className="text-white">Datos separados por organización:</strong> la información de Celeste no se mezcla con otros clientes.</li>
          <li>· <strong className="text-white">Gobernanza:</strong> Hermes propone y atiende dentro de reglas; las decisiones sensibles las autoriza el equipo humano.</li>
        </ul>
      </section>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">12. Siguientes pasos</h2>
        <ol className="space-y-2 text-sm text-zinc-300">
          <li>1. Revisión de esta propuesta con su socia en Brasil.</li>
          <li>2. Segunda sesión para validar inventario y precios, reglas de la Estancia Discovery, presupuesto de pauta y accesos.</li>
          <li>3. Aceptación en la propuesta visual y firma en el Deal Room (PDR-63C2E9).</li>
          <li>4. Kickoff de implementación en la semana 1.</li>
        </ol>
        <p className="mt-4 text-xs text-zinc-500">
          La formalización (razón social, RFC, domicilio, representante y contacto ARCO de Celeste) es
          requisito para la firma. Hasta entonces, este documento es una propuesta y no un contrato.
        </p>
      </section>

      <section className="mb-12">
        <h2 className="mb-3 text-xl font-bold text-white">13. Acuerdo</h2>
        <p className="text-sm leading-relaxed text-zinc-300">
          El acuerdo de servicio y sus anexos están en la sala de acuerdos, junto con el detalle de
          entregables y las condiciones de aceptación. Al aceptar esta propuesta te enviamos por correo
          tu enlace personal para firmar en el Deal Room ({dealPublicId}).
        </p>
        <AcceptProposalButton dealPublicId={dealPublicId} />
      </section>

      <footer className="mt-16 border-t border-white/10 pt-6 text-xs text-zinc-500">
        <div className="brand-rule mb-4 h-px w-full bg-purple-500/40" />
        <div className="flex flex-wrap items-start justify-between gap-4 text-xs text-zinc-500">
          <div>
            <p className="font-semibold uppercase tracking-[0.2em] text-zinc-300">Pandora&apos;s</p>
            <p className="mt-1">Infraestructura comercial · Inventario fraccional</p>
            <p>Documento confidencial · Uso exclusivo de Celeste</p>
          </div>
          <div className="text-right">
            <p>Importes en USD</p>
            <p>Vigencia: 30 días desde su envío</p>
            <p className="mt-1 text-zinc-600">dash.pandoras.finance/propuesta/celeste</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
