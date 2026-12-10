import { describe, expect, it } from "vitest";
import { PROGRAMAS_EMAIL } from "@saasfly/shared";
import {
  DEFAULT_DOCUMENT_URL,
  asHttpUrl,
  buildEmailVariables,
  renderEmailHtml,
  resolveStepPlaceholders,
} from "../sequence-runner";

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
    const resolution = resolveStepPlaceholders(
      PROGRAMAS_EMAIL.narai_base!.steps[1]!,
      variables.values,
    );
    expect(resolution.ok).toBe(true);
    if (!resolution.ok) return;
    expect(resolution.step.cta?.href).toBe(
      "https://dash.pandoras.finance/resources/snarai/docs/one-pager",
    );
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
    // El programa de S'Narai tiene al menos un paso enviable (el del documento).
    expect(rendered).toBeGreaterThan(0);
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
