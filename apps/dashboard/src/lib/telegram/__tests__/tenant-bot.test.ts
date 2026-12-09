import { describe, it, expect, beforeEach } from "vitest";
import {
  DEFAULT_DOCUMENT_URL,
  buildAskEmailText,
  buildDeliveredText,
  buildRateLimitedText,
  buildRetryText,
  buildWelcomeText,
  checkChatRateLimit,
  extractEmail,
  normalizeTenantSlug,
  parseStartCommand,
  registerEmailConsent,
  resetChatRateLimit,
  resolveBotToken,
  resolveBrandName,
  resolveConsentSource,
  resolveDocumentUrl,
  resolveTenantMessages,
  resolveWebhookSecret,
  tenantEnvSuffix,
  verifyWebhookSecret,
} from "../tenant-bot";

const NO_FORBIDDEN_CLAIMS =
  /precio|rendimiento|plusval|fraccionad|fideicomiso|NOM-?151|noches|renta/i;

describe("tenant slug", () => {
  it("normaliza y rechaza slugs inseguros", () => {
    expect(normalizeTenantSlug(" S'NARAI ")).toBeNull();
    expect(normalizeTenantSlug("snarai")).toBe("snarai");
    expect(normalizeTenantSlug("my-tenant_2")).toBe("my-tenant_2");
    expect(normalizeTenantSlug("../etc/passwd")).toBeNull();
    expect(normalizeTenantSlug("")).toBeNull();
  });

  it("construye el sufijo de env vars", () => {
    expect(tenantEnvSuffix("snarai")).toBe("SNARAI");
    expect(tenantEnvSuffix("my-tenant")).toBe("MY_TENANT");
  });
});

describe("secreto del webhook", () => {
  it("prefiere el secreto del tenant y cae al global", () => {
    expect(
      resolveWebhookSecret("snarai", {
        TELEGRAM_WEBHOOK_SECRET_SNARAI: "scoped",
        TELEGRAM_WEBHOOK_SECRET: "global",
      }),
    ).toEqual({ secret: "scoped", source: "TELEGRAM_WEBHOOK_SECRET_SNARAI" });

    expect(
      resolveWebhookSecret("snarai", { TELEGRAM_WEBHOOK_SECRET: "global" }),
    ).toEqual({ secret: "global", source: "TELEGRAM_WEBHOOK_SECRET" });

    expect(resolveWebhookSecret("snarai", {})).toEqual({ secret: null, source: null });
  });

  it("verifica en tiempo constante y es fail-closed", () => {
    const env = { TELEGRAM_WEBHOOK_SECRET_SNARAI: "s3cr3t" };
    expect(verifyWebhookSecret("snarai", "s3cr3t", env)).toBe("VALID");
    expect(verifyWebhookSecret("snarai", "otro", env)).toBe("INVALID");
    expect(verifyWebhookSecret("snarai", null, env)).toBe("INVALID");
    expect(verifyWebhookSecret("snarai", "x", {})).toBe("NOT_CONFIGURED");
  });
});

describe("token del bot", () => {
  it("usa el token del tenant", () => {
    expect(
      resolveBotToken("acme", { TELEGRAM_BOT_TOKEN_ACME: "123:abc" }).token,
    ).toBe("123:abc");
  });

  it("sólo aplica el fallback de S'NARAI a snarai", () => {
    const env = { TELEGRAM_SNARAI_BOT_TOKEN: "999:snarai" };
    expect(resolveBotToken("snarai", env)).toEqual({
      token: "999:snarai",
      source: "TELEGRAM_SNARAI_BOT_TOKEN",
    });
    expect(resolveBotToken("acme", env).token).toBeNull();
  });
});

describe("correo entrante", () => {
  it("extrae y normaliza correos válidos", () => {
    expect(extractEmail("mi correo es Juan.Perez@Ejemplo.COM")).toBe(
      "juan.perez@ejemplo.com",
    );
    expect(extractEmail("escríbeme a <ana@dominio.mx>,")).toBe("ana@dominio.mx");
    expect(extractEmail("/start reel01 ana@dominio.mx")).toBe("ana@dominio.mx");
  });

  it("rechaza texto sin correo o con correo inválido", () => {
    expect(extractEmail("/start reel01")).toBeNull();
    expect(extractEmail("hola, quiero informes")).toBeNull();
    expect(extractEmail("ana@dominio")).toBeNull();
    expect(extractEmail("ana@dominio.c")).toBeNull();
    expect(extractEmail("")).toBeNull();
  });
});

describe("/start y origen del consentimiento", () => {
  it("detecta /start con y sin origen", () => {
    expect(parseStartCommand("/start reel01")).toEqual({
      isStart: true,
      origin: "reel01",
    });
    expect(parseStartCommand("/start@snarai_bot bio")).toEqual({
      isStart: true,
      origin: "bio",
    });
    expect(parseStartCommand("/start")).toEqual({ isStart: true, origin: null });
    expect(parseStartCommand("hola")).toEqual({ isStart: false, origin: null });
  });

  it("descarta orígenes que no son token corto", () => {
    expect(parseStartCommand("/start ana@dominio.mx").origin).toBeNull();
    expect(parseStartCommand("/start <script>").origin).toBeNull();
  });

  it("etiqueta el source sólo cuando el origen viene en el comando", () => {
    expect(resolveConsentSource("reel01")).toBe("telegram:reel01");
    expect(resolveConsentSource(null)).toBe("telegram");
  });
});

describe("textos", () => {
  it("usa defaults de marca para snarai", () => {
    const messages = resolveTenantMessages("snarai", null);
    expect(messages.welcome).toContain("S'NARAI");
    expect(buildWelcomeText(messages, "S'NARAI")).toContain(messages.askEmail);
    expect(buildAskEmailText(messages, "S'NARAI")).toContain("correo");
  });

  it("usa un default genérico para otros tenants", () => {
    const messages = resolveTenantMessages("acme", null);
    expect(messages.welcome).toContain("ACME");
    expect(messages.welcome).not.toContain("S'NARAI");
  });

  it("respeta las claves configuradas en tenantRuntimeConfig.messages", () => {
    const messages = resolveTenantMessages("snarai", {
      messages: {
        telegramWelcome: "Hola desde config.",
        telegramAskEmail: "Tu correo, por favor.",
        telegramDelivered: "Registrado {email}. Documento: {url}",
        telegramRetry: "Reintenta luego.",
        telegramRateLimited: "Espera un minuto.",
      },
    });

    expect(messages.welcome).toBe("Hola desde config.");
    expect(messages.askEmail).toBe("Tu correo, por favor.");
    expect(buildRetryText(messages, "S'NARAI")).toBe("Reintenta luego.");
    expect(buildRateLimitedText(messages, "S'NARAI")).toBe("Espera un minuto.");
    expect(
      buildDeliveredText(messages, "S'NARAI", "https://x.test/doc", "ana@dominio.mx"),
    ).toContain("ana@dominio.mx");
  });

  it("ignora claves vacías o de tipo inválido", () => {
    const messages = resolveTenantMessages("snarai", {
      messages: { telegramWelcome: "   ", telegramAskEmail: 42 },
    });
    expect(messages.welcome).toContain("S'NARAI");
    expect(messages.askEmail).toContain("correo");
  });

  it("el mensaje de entrega siempre incluye el enlace y la firma", () => {
    const messages = resolveTenantMessages("snarai", {
      messages: { telegramDelivered: "Listo." },
    });
    const text = buildDeliveredText(
      messages,
      "S'NARAI",
      "https://snarai.aztecaz.xyz/portal",
      "ana@dominio.mx",
    );
    expect(text).toContain("https://snarai.aztecaz.xyz/portal");
    expect(text).toContain("— S'NARAI");
  });

  it("no introduce claims comerciales prohibidos", () => {
    for (const slug of ["snarai", "acme"]) {
      const messages = resolveTenantMessages(slug, null);
      const brand = resolveBrandName(slug, "Acme Holdings");
      const rendered = [
        buildWelcomeText(messages, brand),
        buildAskEmailText(messages, brand),
        buildDeliveredText(messages, brand, DEFAULT_DOCUMENT_URL, "a@b.mx"),
        buildRetryText(messages, brand),
        buildRateLimitedText(messages, brand),
      ].join("\n");
      expect(rendered).not.toMatch(NO_FORBIDDEN_CLAIMS);
    }
  });
});

describe("enlace del documento", () => {
  it("respeta extra_config.community.documentUrl", () => {
    expect(
      resolveDocumentUrl({ community: { documentUrl: "https://snarai.test/doc" } }),
    ).toBe("https://snarai.test/doc");
  });

  it("cae al portal default si falta o no es https", () => {
    expect(resolveDocumentUrl(null)).toBe(DEFAULT_DOCUMENT_URL);
    expect(resolveDocumentUrl({})).toBe(DEFAULT_DOCUMENT_URL);
    expect(resolveDocumentUrl({ community: { documentUrl: "http://x.test" } })).toBe(
      DEFAULT_DOCUMENT_URL,
    );
    expect(resolveDocumentUrl({ community: { documentUrl: 42 } })).toBe(
      DEFAULT_DOCUMENT_URL,
    );
  });
});

describe("marca", () => {
  it("usa S'NARAI para snarai y el título del proyecto para el resto", () => {
    expect(resolveBrandName("snarai", "S'NARAI")).toBe("S'NARAI");
    expect(resolveBrandName("acme", "Acme Holdings")).toBe("Acme Holdings");
    expect(resolveBrandName("acme", null)).toBe("ACME");
  });
});

describe("rate limit best-effort", () => {
  beforeEach(() => resetChatRateLimit());

  it("permite 5 mensajes por minuto y luego limita", () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkChatRateLimit("chat-1", now)).toEqual({ limited: false, notify: false });
    }
    expect(checkChatRateLimit("chat-1", now + 1)).toEqual({ limited: true, notify: true });
    expect(checkChatRateLimit("chat-1", now + 2)).toEqual({ limited: true, notify: false });
    expect(checkChatRateLimit("chat-2", now + 3).limited).toBe(false);
  });

  it("vuelve a permitir cuando la ventana expira", () => {
    const now = 2_000_000;
    for (let i = 0; i < 5; i += 1) checkChatRateLimit("chat-3", now);
    expect(checkChatRateLimit("chat-3", now + 61_000).limited).toBe(false);
  });
});

describe("registro del consentimiento", () => {
  it("envía org, email y source al endpoint existente", async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const result = await registerEmailConsent({
      org: "snarai",
      email: "ana@dominio.mx",
      source: "telegram:reel01",
      baseUrl: "https://dash.test",
      fetchImpl: async (url, init) => {
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });

    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://dash.test/api/v1/public/email-consent");
    expect(calls[0]?.body).toEqual({
      org: "snarai",
      email: "ana@dominio.mx",
      source: "telegram:reel01",
    });
  });

  it("no declara éxito sin 2xx real", async () => {
    expect(
      await registerEmailConsent({
        org: "snarai",
        email: "ana@dominio.mx",
        source: "telegram",
        baseUrl: "https://dash.test",
        fetchImpl: async () => new Response("{}", { status: 500 }),
      }),
    ).toEqual({ ok: false, reason: "SERVER_ERROR" });

    expect(
      await registerEmailConsent({
        org: "snarai",
        email: "ana@dominio.mx",
        source: "telegram",
        baseUrl: "https://dash.test",
        fetchImpl: async () => {
          throw new Error("ECONNREFUSED");
        },
      }),
    ).toEqual({ ok: false, reason: "NETWORK" });

    expect(
      await registerEmailConsent({
        org: "snarai",
        email: "ana@dominio.mx",
        source: "telegram",
        baseUrl: "https://dash.test",
        fetchImpl: async () =>
          new Response(JSON.stringify({ ok: false, error: "INVALID_EMAIL" }), {
            status: 400,
          }),
      }),
    ).toEqual({ ok: false, reason: "INVALID_EMAIL" });
  });
});
