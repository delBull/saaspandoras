/**
 * One-pager del inversionista: una sola fuente para la web y el PDF.
 *
 * Si la web y el PDF se escriben por separado, en dos semanas dicen cosas
 * distintas. Aquí viven los datos y el texto; la página los pinta y la ruta del
 * PDF los compone con el mismo motor que la sala.
 */
export const ONE_PAGER = {
  brand: "Pandora's",
  kicker: "Ronda de inversión · Resumen de una página",
  title: "Un grupo con activos propios. Software que los opera.",
  lede:
    "Pandora's opera inmuebles propios con un sistema donde el agente propone, la gobernanza autoriza y la operación ejecuta. Primero lo probó con su capital; ahora lo licencia.",
  cutoff: "30 de noviembre de 2026",
  stats: [
    { value: "209 MDP", label: "respaldo inmobiliario propio (estimado)" },
    { value: "2.0x", label: "valor comercial creado sobre el activo ancla" },
    { value: "7", label: "organizaciones operando en la plataforma" },
  ],
  backing: [
    {
      name: "S'Narai · Riviera Nayarit",
      detail: "Desarrollo propio. Costo de origen ≈100 MDP; valor comercial estimado ≈200 MDP. Primer activo operado con el modelo.",
    },
    {
      name: "Nuevo Vallarta",
      detail: "Propiedad inmobiliaria propia, ≈9 MDP. Reserva de valor del grupo.",
    },
    {
      name: "Estructura",
      detail: "S.A. de C.V. (marca, contratos y operación), LLC (propiedad intelectual y licencias) y SAPI (tenencia de inmuebles).",
    },
  ],
  engine: [
    "Identidad, capability, policy y alcance resueltos en el servidor, en ese orden. Ningún prompt ni enlace público concede permisos.",
    "Agentes con credenciales propias, cuota por hora y por día, caducidad y revocación inmediata.",
    "Costo real medido por pieza y por organización; sin uso, los motores escalan a cero.",
  ],
  licenses: [
    ["Proyecto", "desde 13,000 USD + comisión por transacción"],
    ["Intermedia", "49,000 USD + 3% del capital levantado"],
    ["Marca blanca", "desde 85,000 USD + % de éxito"],
    ["Master país / vertical", "250,000–400,000 USD + 12–15% del bruto"],
  ],
  offer: [
    ["Licencia", "Derecho de operar el modelo", "0% de dilución"],
    ["Clase B", "2.0–2.7 M USD por 10–13% (pre-money 16–18 M)", "10–13%"],
    ["Híbrida", "1.5 M USD Clase B + 0.5 M licencia master prepagada", "8.5%"],
  ],
  contact: {
    email: "hola@pandoras.finance",
    room: "/deal/PDR-PANDORAS-CAPITAL",
    roomLabel: "dash.pandoras.finance/deal/PDR-PANDORAS-CAPITAL",
  },
  disclaimer:
    "Valores comerciales estimados a la fecha; no realizados. El avalúo, las escrituras y el acta societaria están en la data room. No constituye oferta pública.",
} as const;

/** Texto para el compositor de PDF (mismo motor que la sala). */
export function onePagerMarkdown(): string {
  const lines: string[] = [];

  lines.push(`${ONE_PAGER.lede}`);
  lines.push("");
  lines.push(
    `**Respaldo** — ${ONE_PAGER.stats[0].value} en inmuebles propios (estimado al ${ONE_PAGER.cutoff}); valor creado ${ONE_PAGER.stats[1].value} sobre el activo ancla.`,
  );
  lines.push("");

  lines.push("## Respaldo");
  for (const item of ONE_PAGER.backing) {
    lines.push(`**${item.name}** — ${item.detail}`);
    lines.push("");
  }

  lines.push("## El motor");
  for (const item of ONE_PAGER.engine) {
    lines.push(`- ${item}`);
  }
  lines.push("");

  lines.push("## Modelo de licencias");
  for (const [name, price] of ONE_PAGER.licenses) {
    lines.push(`**${name}** — ${price}`);
  }
  lines.push("");

  lines.push("## La oferta");
  for (const [name, what, dilution] of ONE_PAGER.offer) {
    lines.push(`**${name}** — ${what}. Dilución: ${dilution}.`);
  }
  lines.push("");

  lines.push("## Contacto");
  lines.push(`Correo: ${ONE_PAGER.contact.email}`);
  lines.push(`Sala: ${ONE_PAGER.contact.roomLabel}`);
  lines.push("");
  lines.push(ONE_PAGER.disclaimer);

  return lines.join("\n");
}
