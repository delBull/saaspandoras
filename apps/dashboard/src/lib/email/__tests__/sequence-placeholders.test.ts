import { describe, expect, it } from "vitest";
import { PROGRAMAS_EMAIL, SECUENCIA_BASE, SECUENCIA_PENDIENTE_RECURSOS } from "@saasfly/shared";
import {
  DEFAULT_DOCUMENT_URL,
  asHttpUrl,
  blockedSteps,
  buildEmailVariables,
  isRetryableFailure,
  partitionProgramSteps,
  renderEmailHtml,
  resolveDeliverableDocumentUrl,
  resolveStepPlaceholders,
  type EmailSendRow,
} from "../sequence-runner";
import { applyHumanizer } from "../../content/humanizer-gate";

/**
 * Marcadores del programa de email.
 *
 * El defecto que estos tests cierran: el CTA salía con `href="{{documentoUrl}}"`
 * literal. Por eso la aserción central es que **el HTML enviado no contiene
 * `{{`**: si alguien vuelve a renderizar sin resolver, esto se pone rojo.
 */

/** Lo que hoy vive en `projects.extra_config.community` de S'Narai. */
const SNARAI_COMMUNITY = {
  keyword: "SNARAI",
  captureUrl: "https://dash.pandoras.finance/c/snarai",
  discordInvite: "https://discord.gg/mAhnd7pXZW",
  documentUrl: DEFAULT_DOCUMENT_URL,
};

const SNARAI_VALUES = buildEmailVariables(SNARAI_COMMUNITY).values;

function render(step: Parameters<typeof resolveStepPlaceholders>[0], values: Record<string, string>) {
  const resolution = resolveStepPlaceholders(step, values);
  if (!resolution.ok) return { resolution, html: null };
  const html = renderEmailHtml({
    org: "snarai",
    fromName: "S'Narai",
    step: resolution.step,
    unsubscribe: "https://dash.pandoras.finance/api/email/unsubscribe?c=x&t=y",
    community: null,
  });
  return { resolution, html };
}

describe("buildEmailVariables", () => {
  it("mapea community.documentUrl al marcador documentoUrl", () => {
    const variables = buildEmailVariables(SNARAI_COMMUNITY);
    expect(variables.documentUrlSource).toBe("tenant");
    expect(variables.values.documentoUrl).toBe(DEFAULT_DOCUMENT_URL);
    expect(variables.values.documentUrl).toBe(DEFAULT_DOCUMENT_URL);
  });

  it("cae al dossier canónico cuando el tenant no lo declara", () => {
    const variables = buildEmailVariables({});
    expect(variables.documentUrlSource).toBe("fallback");
    expect(variables.values.documentoUrl).toBe(DEFAULT_DOCUMENT_URL);
  });

  it("no acepta una configuración que no es URL http(s)", () => {
    const variables = buildEmailVariables({ documentUrl: "dossier.pdf" });
    expect(variables.documentUrlSource).toBe("fallback");
    expect(variables.values.documentoUrl).toBe(DEFAULT_DOCUMENT_URL);
  });

  it("expone las demás URLs de comunidad como variables del paso", () => {
    const variables = buildEmailVariables({
      ...SNARAI_COMMUNITY,
      carruselUrl: "https://dash.pandoras.finance/resources/snarai/docs/one-pager",
    });
    expect(variables.values.carruselUrl).toBe(
      "https://dash.pandoras.finance/resources/snarai/docs/one-pager",
    );
  });

  it("reactiva un paso pendiente en cuanto el tenant declara su URL", () => {
    const pendiente = SECUENCIA_PENDIENTE_RECURSOS.find(
      (item) => item.step.id === "narai_06_el_plano",
    );
    expect(pendiente).toBeDefined();

    // Sin la clave, el paso queda bloqueado: es la razón por la que está fuera.
    const sinUrl = resolveStepPlaceholders(pendiente!.step, SNARAI_VALUES);
    expect(sinUrl.ok).toBe(false);
    if (sinUrl.ok) return;
    expect(sinUrl.missing).toContain(pendiente!.configKey);

    // Con la clave declarada, el mismo paso se compone sin tocar el código.
    const conUrl = buildEmailVariables({
      ...SNARAI_COMMUNITY,
      [pendiente!.configKey]: "https://dash.pandoras.finance/resources/snarai/docs/plano",
    });
    const resolution = resolveStepPlaceholders(pendiente!.step, conUrl.values);
    expect(resolution.ok).toBe(true);
    if (!resolution.ok) return;
    expect(resolution.step.cta?.href).toBe(
      "https://dash.pandoras.finance/resources/snarai/docs/plano",
    );
  });
});

describe("resolveDeliverableDocumentUrl", () => {
  const community = {
    deliverables: {
      D1: {
        pdfUrl: "https://blob.example/d1.pdf",
        url: "https://dash.pandoras.finance/r/snarai/hoja",
      },
      D2: { url: "https://dash.pandoras.finance/r/snarai/expediente" },
      D3: { url: "javascript:alert(1)" },
    },
  };

  it("prefiere el PDF del entregable y cae a la landing", () => {
    expect(resolveDeliverableDocumentUrl(community, "D1")).toBe("https://blob.example/d1.pdf");
    expect(resolveDeliverableDocumentUrl(community, "d2")).toBe(
      "https://dash.pandoras.finance/r/snarai/expediente",
    );
  });

  it("falla cerrado si el código no existe o la URL no es http(s)", () => {
    expect(resolveDeliverableDocumentUrl(community, "D3")).toBeNull();
    expect(resolveDeliverableDocumentUrl(community, "D9")).toBeNull();
    expect(resolveDeliverableDocumentUrl(null, "D1")).toBeNull();
  });
});

describe("resolveStepPlaceholders", () => {
  const first = PROGRAMAS_EMAIL.narai_base!.steps[0]!;

  it("sustituye documentoUrl en el CTA con la URL configurada", () => {
    const resolution = resolveStepPlaceholders(first, SNARAI_VALUES);
    expect(resolution.ok).toBe(true);
    if (!resolution.ok) return;
    expect(resolution.step.cta?.href).toBe(DEFAULT_DOCUMENT_URL);
    expect(resolution.step.subject).toBe("El documento, como pediste");
  });

  it("deja el saludo sin marcador cuando no hay nombre", () => {
    const resolution = resolveStepPlaceholders(first, SNARAI_VALUES);
    expect(resolution.ok).toBe(true);
    if (!resolution.ok) return;
    expect(resolution.step.body[0]).toBe("Hola,");
    expect(resolution.step.body.join(" ")).not.toContain("{{");
  });

  it("bloquea el paso cuando falta la URL que necesita", () => {
    const resolution = resolveStepPlaceholders(first, {});
    expect(resolution.ok).toBe(false);
    if (resolution.ok) return;
    expect(resolution.missing).toContain("documentoUrl");
  });

  it("bloquea la URL cuando el valor configurado no es http(s)", () => {
    const resolution = resolveStepPlaceholders(first, { documentoUrl: "javascript:alert(1)" });
    expect(resolution.ok).toBe(false);
    if (resolution.ok) return;
    expect(resolution.missing).toContain("cta.href");
  });
});

describe("HTML enviado", () => {
  it("el primer paso sale con la URL real, sin marcadores", () => {
    const { resolution, html } = render(PROGRAMAS_EMAIL.narai_base!.steps[0]!, SNARAI_VALUES);
    expect(resolution.ok).toBe(true);
    expect(html).not.toBeNull();
    expect(html!).not.toContain("{{");
    expect(html!).toContain(`href="${DEFAULT_DOCUMENT_URL}"`);
  });

  it("ningún paso enviable de ningún programa deja marcadores en el HTML", () => {
    let rendered = 0;
    for (const program of Object.values(PROGRAMAS_EMAIL)) {
      for (const step of program.steps) {
        const { resolution, html } = render(step, SNARAI_VALUES);
        if (!resolution.ok) {
          // Un paso bloqueado no se renderiza: no hay HTML que pueda salir con `{{`.
          expect(resolution.missing.length).toBeGreaterThan(0);
          continue;
        }
        rendered += 1;
        expect(html, `paso ${step.id} con marcadores sin resolver`).not.toContain("{{");
      }
    }
    // Cada programa aporta al menos un paso enviable; el de S'Narai, los cuatro.
    expect(rendered).toBeGreaterThan(0);
    const snaraiRendered = SECUENCIA_BASE.filter((step) => render(step, SNARAI_VALUES).resolution.ok);
    expect(snaraiRendered).toHaveLength(SECUENCIA_BASE.length);
    expect(SECUENCIA_BASE.length).toBe(4);
  });

  it("el renderizador rechaza un paso que aún trae marcadores", () => {
    expect(() =>
      renderEmailHtml({
        org: "snarai",
        fromName: "S'Narai",
        step: {
          subject: "Hola {{nombre}}",
          body: ["Texto"],
          cta: { label: "Abrir", href: "{{documentoUrl}}" },
        },
        unsubscribe: "https://dash.pandoras.finance/api/email/unsubscribe?c=x&t=y",
        community: null,
      }),
    ).toThrow(/marcadores sin resolver/);
  });
});

describe("asHttpUrl", () => {
  it("acepta http(s) y descarta el resto", () => {
    expect(asHttpUrl(" https://dash.pandoras.finance/resources/snarai/docs/dossier ")).toBe(
      "https://dash.pandoras.finance/resources/snarai/docs/dossier",
    );
    expect(asHttpUrl("javascript:alert(1)")).toBeNull();
    expect(asHttpUrl("/resources/snarai/docs/dossier")).toBeNull();
    expect(asHttpUrl(null)).toBeNull();
    expect(asHttpUrl("")).toBeNull();
  });
});

/**
 * Programa recortado: los cuatro pasos activos se componen **con lo que el
 * tenant declara hoy** y nada más. Es la simulación en seco del envío.
 */
describe("secuencia base recortada", () => {
  it("compone los cuatro pasos sin un solo marcador, en los días 0, 3, 7 y 14", () => {
    const composed = SECUENCIA_BASE.map((step) => {
      const { resolution, html } = render(step, SNARAI_VALUES);
      expect(resolution.ok, `paso ${step.id} sin resolver`).toBe(true);
      expect(html).not.toBeNull();
      expect(html!).not.toContain("{{");
      return {
        id: step.id,
        day: step.day,
        subject: resolution.ok ? resolution.step.subject : "",
      };
    });

    expect(composed.map((item) => item.day)).toEqual([0, 3, 7, 14]);
    expect(composed.map((item) => item.id)).toEqual([
      "narai_01_documento",
      "narai_02_como_se_lee",
      "narai_03_el_ano",
      "narai_10_salida",
    ]);
    // El saludo se resuelve sin nombre: «Hola,», no «Hola {{nombre}},».
    for (const item of composed) expect(item.subject).not.toContain("{{");
  });

  it("un marcador desconocido falla cerrado y nombra la clave", () => {
    const step = {
      ...SECUENCIA_BASE[0]!,
      id: "narai_99_inventado",
      cta: { label: "Ver", href: "{{recursoQueNoExiste}}" },
    };
    const resolution = resolveStepPlaceholders(step, SNARAI_VALUES);
    expect(resolution.ok).toBe(false);
    if (resolution.ok) return;
    expect(resolution.missing).toContain("recursoQueNoExiste");
  });

  it("un paso pendiente sigue bloqueado mientras no exista su URL", () => {
    const bloqueados = SECUENCIA_PENDIENTE_RECURSOS.filter(
      (item) => !resolveStepPlaceholders(item.step, SNARAI_VALUES).ok,
    );
    expect(bloqueados).toHaveLength(SECUENCIA_PENDIENTE_RECURSOS.length);
  });
});

describe("filas de email_sends", () => {
  const NOW = Date.parse("2026-12-10T12:00:00Z");
  const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

  function row(overrides: Partial<EmailSendRow> = {}): EmailSendRow {
    return {
      step: "narai_01_documento",
      status: "SENT",
      error: null,
      sent_at: hoursAgo(1),
      scheduled_at: hoursAgo(1),
      ...overrides,
    };
  }

  it("un paso enviado no se repite", () => {
    expect(isRetryableFailure(row(), NOW)).toBe(false);
    expect(blockedSteps([row()], NOW).has("narai_01_documento")).toBe(true);
  });

  it("un NOT_CONFIGURED caducado se reintenta: la URL pudo declararse después", () => {
    const failed = row({
      status: "FAILED",
      sent_at: null,
      error: "NOT_CONFIGURED: marcadores sin resolver en narai_03_el_ano: calendarioUrl",
      scheduled_at: hoursAgo(7),
    });
    expect(isRetryableFailure(failed, NOW)).toBe(true);
    expect(blockedSteps([failed], NOW).size).toBe(0);
  });

  it("un NOT_CONFIGURED reciente no se reintenta: no hay bucle por tick", () => {
    const failed = row({
      status: "FAILED",
      sent_at: null,
      error: "NOT_CONFIGURED: marcadores sin resolver en narai_03_el_ano: calendarioUrl",
      scheduled_at: hoursAgo(1),
    });
    expect(isRetryableFailure(failed, NOW)).toBe(false);
    expect(blockedSteps([failed], NOW).has("narai_01_documento")).toBe(true);
  });

  it("reintenta el fallo legado del tag de Resend con ':'", () => {
    const failed = row({
      status: "FAILED",
      sent_at: null,
      error: "Tags should only contain ASCII letters, numbers, underscores, or dashes.",
      scheduled_at: hoursAgo(72),
    });
    expect(isRetryableFailure(failed, NOW)).toBe(true);
    expect(blockedSteps([failed], NOW).size).toBe(0);
  });

  it("un fallo del proveedor o del humanizador no se reintenta solo", () => {
    for (const error of ["proveedor caído", "SPECIFICITY (0)", "TERM_PROHIBIDO: renta"]) {
      const failed = row({ status: "FAILED", sent_at: null, error, scheduled_at: hoursAgo(72) });
      expect(isRetryableFailure(failed, NOW), error).toBe(false);
    }
  });

  it("sin marca de tiempo falla cerrado", () => {
    const failed = row({
      status: "FAILED",
      sent_at: null,
      error: "NOT_CONFIGURED: falta algo",
      scheduled_at: null,
    });
    expect(isRetryableFailure(failed, NOW)).toBe(false);
  });

  it("un paso retirado del programa se reporta, no se marca FAILED", () => {
    const rows = [
      row({ step: "narai_01_documento" }),
      row({
        step: "narai_05_quien_opera",
        status: "FAILED",
        sent_at: null,
        error: "NOT_CONFIGURED: marcadores sin resolver en narai_05_quien_opera: operacionUrl",
        scheduled_at: hoursAgo(200),
      }),
    ];
    const partition = partitionProgramSteps(rows, SECUENCIA_BASE);
    expect(partition.retired).toEqual(["narai_05_quien_opera"]);
    expect(partition.active).toEqual(["narai_01_documento"]);
    // Y no es candidato a envío: `nextDueStep` sólo mira el programa.
    expect(SECUENCIA_BASE.map((step) => step.id)).not.toContain("narai_05_quien_opera");
  });
});

/**
 * Programas de Pandora's (`pandoras_saas` para Hermes/Growth y `pandoras_rwa`
 * para RWA). La configuración simula `projects.extra_config.community` del
 * tenant `pandoras`; si falta una URL el runner bloquea el paso, por eso todos
 * los pasos deben resolverse con esa configuración declarada.
 */
describe("programas de Pandora's", () => {
  const PANDORAS_COMMUNITY = {
    panelUrl: "https://dash.pandoras.finance",
    arquitecturaUrl: "https://pandoras.finance/es/hermes#cto",
    auditoriaUrl: "https://pandoras.finance/es/rwa#como-opera",
    embudoUrl: "https://pandoras.finance/es/growth#como-opera",
    agendaUrl: "https://dash.pandoras.finance/schedule/pandoras?type=strategy",
    rwaUrl: "https://pandoras.finance/es/rwa",
    rwaEstructuraUrl: "https://pandoras.finance/es/rwa#capabilities",
    rwaAuditoriaUrl: "https://pandoras.finance/es/rwa#como-opera",
    investUrl: "https://pandoras.finance/v3",
    investTermsUrl: "https://pandoras.finance/es/terms",
    investSolicitudUrl: "https://pandoras.finance/es/redes/invertir",
  };
  const values = buildEmailVariables(PANDORAS_COMMUNITY).values;

  for (const programId of ["pandoras_saas", "pandoras_rwa", "pandoras_invest"] as const) {
    it(`${programId}: todos los pasos resuelven marcadores y pasan el humanizador`, () => {
      const program = PROGRAMAS_EMAIL[programId]!;
      expect(program.steps.length).toBe(programId === "pandoras_invest" ? 4 : 5);
      for (const step of program.steps) {
        const resolution = resolveStepPlaceholders(step, values);
        expect(resolution.ok, `paso ${step.id} sin resolver`).toBe(true);
        if (!resolution.ok) continue;

        const html = renderEmailHtml({
          org: "pandoras",
          fromName: "Pandora's",
          step: resolution.step,
          unsubscribe: "https://dash.pandoras.finance/api/email/unsubscribe?c=x&t=y",
          community: null,
        });
        expect(html, `paso ${step.id} deja marcadores`).not.toContain("{{");

        // El humanizador bloquea términos prohibidos; no debe lanzar.
        expect(() =>
          applyHumanizer(resolution.step.subject, { org: "pandoras", surface: "email_sequence", minScore: 60 }),
        ).not.toThrow();
        expect(() =>
          applyHumanizer(resolution.step.body.join("\n\n"), {
            org: "pandoras",
            surface: "email_sequence",
            minScore: 60,
          }),
        ).not.toThrow();
      }
    });
  }
});
