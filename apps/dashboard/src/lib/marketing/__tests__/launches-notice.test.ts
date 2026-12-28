import { describe, it, expect } from "vitest";
import {
  DISCORD_MESSAGE_BUDGET,
  buildLaunchDiscordComponents,
  buildLaunchDiscordEmbed,
  buildLaunchNotice,
  fitLaunchNotice,
  launchAdminPath,
  launchAdminUrl,
  launchMedia,
  splitDiscordText,
  toDiscordText,
  type LaunchEvent,
} from "../launches";

function event(overrides: Partial<LaunchEvent> = {}): LaunchEvent {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    canonical_org_id: "pandoras",
    kind: "linkedin_post",
    title: "Pieza de prueba",
    channel: "LinkedIn · página",
    url: "https://www.linkedin.com/feed/",
    scheduled_at: "2026-12-29T15:00:00.000Z",
    status: "planned",
    owner_collaborator_id: null,
    notes: null,
    payload: {},
    ...overrides,
  };
}

describe("🖼️ Media y descripción en avisos de lanzamiento", () => {
  it("LN-01: normaliza media como string, arreglo y media_url sin duplicar", () => {
    expect(launchMedia({ media: "https://cdn.example/a.png" })).toEqual([
      { url: "https://cdn.example/a.png" },
    ]);
    expect(
      launchMedia({
        media: [
          { label: "Tarjeta", url: "https://cdn.example/a.png" },
          "content/linkedin/media/b.png",
        ],
        media_url: "https://cdn.example/a.png",
      }),
    ).toEqual([
      { label: "Tarjeta", url: "https://cdn.example/a.png" },
      { path: "content/linkedin/media/b.png" },
    ]);
  });

  it("LN-02: una URL que no es http(s) se conserva como ruta, no como enlace", () => {
    expect(launchMedia({ media: [{ label: "Local", url: "javascript:alert(1)" }] })).toEqual([]);
    expect(launchMedia({ media_url: "file:///tmp/a.png" })).toEqual([
      { path: "file:///tmp/a.png" },
    ]);
  });

  it("LN-03: el aviso incluye descripción, enlace de media y ruta local escapada", () => {
    const text = buildLaunchNotice(
      event({
        payload: {
          description: "Carrusel de identidad <v2> & sistema",
          media: [
            { label: "PDF", url: "https://cdn.example/p14.pdf?x=1&y=2" },
            { label: "Portada", path: "content/linkedin/pandoras-page/media/p14/slide_01.png" },
          ],
          action: "Publicar desde la página de empresa",
        },
      }),
      "24h",
    );
    expect(text).toContain("<b>Descripción</b>");
    expect(text).toContain("Carrusel de identidad &lt;v2&gt; &amp; sistema");
    expect(text).toContain("<b>Media</b>");
    expect(text).toContain(
      '<a href="https://cdn.example/p14.pdf?x=1&amp;y=2">PDF</a>',
    );
    expect(text).toContain("<code>content/linkedin/pandoras-page/media/p14/slide_01.png</code>");
  });

  it("LN-04: el resumen por presupuesto conserva descripción y media", () => {
    const fitted = fitLaunchNotice(
      event({
        payload: {
          description: "Descripción que debe sobrevivir al resumen",
          media: [{ label: "Tarjeta", url: "https://cdn.example/card.png" }],
          copy: "x".repeat(5000),
        },
      }),
      "24h",
    );
    expect(fitted.summarized).toBe(true);
    expect(fitted.text).toContain("Descripción que debe sobrevivir al resumen");
    expect(fitted.text).toContain("Tarjeta");
    expect(fitted.text).toContain("https://cdn.example/card.png");
  });

  it("LN-05: Discord convierte el enlace HTML a texto con URL visible", () => {
    const text = buildLaunchNotice(
      event({ payload: { media: [{ label: "PDF", url: "https://cdn.example/p14.pdf" }] } }),
      "1h",
    );
    const discord = toDiscordText(text);
    expect(discord).toContain("PDF → https://cdn.example/p14.pdf");
    expect(discord).not.toContain("<a href");
  });

  it("LN-06: splitDiscordText respeta el límite y no pierde contenido", () => {
    const line = "línea de aviso con contenido suficiente";
    const text = Array.from({ length: 120 }, (_, i) => `${i}: ${line}`).join("\n");
    const chunks = splitDiscordText(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= DISCORD_MESSAGE_BUDGET)).toBe(true);
    expect(chunks.join("\n")).toBe(text);
  });

  it("LN-07: splitDiscordText parte una línea larga sin espacios en trozos válidos", () => {
    const chunks = splitDiscordText("a".repeat(4500));
    expect(chunks.every((chunk) => chunk.length <= DISCORD_MESSAGE_BUDGET)).toBe(true);
    expect(chunks.join("")).toBe("a".repeat(4500));
  });

  it("LN-08: el aviso incluye enlace directo al admin con el id del evento", () => {
    const evt = event();
    const text = buildLaunchNotice(evt, "24h");
    expect(text).toContain(launchAdminPath(evt.id));
    expect(text).toContain("Abrir en Admin");
  });

  it("LN-09: los botones de Discord abren admin y canal como enlaces externos", () => {
    const evt = event();
    const components = buildLaunchDiscordComponents(evt);
    expect(components).toHaveLength(1);
    const row = components[0]!;
    expect(row.type).toBe(1);
    const adminButton = row.components.find((button) => button.label === "Abrir en Admin");
    expect(adminButton).toMatchObject({ type: 2, style: 5 });
    expect(adminButton?.url).toBe(launchAdminUrl(evt.id));
    expect(adminButton?.url.endsWith(launchAdminPath(evt.id))).toBe(true);
    expect(row.components.find((button) => button.label === "Abrir canal")?.url).toBe(
      "https://www.linkedin.com/feed/",
    );
    // Son enlaces (style 5): no llevan custom_id ni ejecutan nada en Discord.
    expect(row.components.every((button) => !("custom_id" in button))).toBe(true);
  });

  it("LN-11: el embed de Discord separa qué, cuándo, dónde, enlaces, copy y checklist", () => {
    const embed = buildLaunchDiscordEmbed(
      event({
        payload: {
          description: "Carrusel de identidad",
          action: "Publicar desde la página de empresa",
          target: "Seguidores de la página",
          copy: "Texto del post",
          first_comment: "https://pandoras.finance/es/hermes",
          media: [{ label: "PDF", url: "https://cdn.example/p14.pdf" }],
          checklist: ["Sin enlaces en el cuerpo", "Responder comentarios"],
        },
      }),
      "1h",
    ) as any;
    expect(embed.title).toContain("Lanzamiento en 1 hora");
    expect(embed.title).toContain("LinkedIn");
    expect(embed.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining(["Cuándo", "Dónde", "Qué hacer", "Enlaces", "Copy", "Checklist"]),
    );
    const links = embed.fields.find((field: any) => field.name === "Enlaces").value;
    expect(links).toContain("[Abrir canal](https://www.linkedin.com/feed/)");
    expect(links).toContain("Abrir en Admin");
    expect(links).toContain("[PDF](https://cdn.example/p14.pdf)");
    expect(links).toContain("[Primer comentario](https://pandoras.finance/es/hermes)");
    expect(embed.fields.find((field: any) => field.name === "Copy").value).toContain("Texto del post");
  });

  it("LN-10: canal no http(s) no genera botón y otro tenant no enlaza al admin", () => {
    expect(buildLaunchDiscordComponents(event({ url: null }))[0]?.components).toHaveLength(1);
    expect(
      buildLaunchDiscordComponents(event({ canonical_org_id: "otro-tenant", url: null })),
    ).toEqual([]);
  });
});
