import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { resetChatRateLimit } from "@/lib/telegram/tenant-bot";
import { db } from "@saasfly/db-core";

vi.mock("@saasfly/db-core", () => {
  const select = vi.fn();
  return {
    db: { select },
    projects: {
      slug: "slug",
      isDeleted: "isDeleted",
      title: "title",
      extraConfig: "extraConfig",
      tenantRuntimeConfig: "tenantRuntimeConfig",
    },
    eq: (a: unknown, b: unknown) => ({ a, b }),
    and: (...args: unknown[]) => ({ args }),
  };
});

const selectMock = db.select as unknown as ReturnType<typeof vi.fn>;

function mockProject(
  row: { title: string; extraConfig: unknown; tenantRuntimeConfig: unknown } | null,
) {
  const limit = vi.fn().mockResolvedValue(row ? [row] : []);
  const where = vi.fn(() => ({ limit }));
  selectMock.mockReturnValue({ from: vi.fn(() => ({ where })) });
}

function telegramUpdate(text: string, chatId = 424242) {
  return new NextRequest(
    "https://dash.test/api/v1/tenant/snarai/telegram/webhook",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": "shh",
      },
      body: JSON.stringify({
        update_id: 1,
        message: {
          message_id: 7,
          text,
          chat: { id: chatId, type: "private" },
          from: { id: chatId, is_bot: false },
        },
      }),
    },
  );
}

function callRoute(req: NextRequest, slug = "snarai") {
  return POST(req, { params: Promise.resolve({ tenantSlug: slug }) });
}

type Call = { url: string; body: Record<string, unknown> };
let calls: Call[];

beforeEach(() => {
  calls = [];
  resetChatRateLimit();
  vi.clearAllMocks();

  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? "{}")) });
      if (String(url).includes("/api/v1/public/email-consent")) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }),
  );

  vi.stubEnv("TELEGRAM_WEBHOOK_SECRET_SNARAI", "shh");
  vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", "global-shh");
  vi.stubEnv("TELEGRAM_BOT_TOKEN_SNARAI", "111:snarai");
  vi.stubEnv("TELEGRAM_BOT_TOKEN_ACME", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/v1/tenant/[tenantSlug]/telegram/webhook", () => {
  it("rechaza sin secreto correcto (fail-closed, sin llamar a Telegram)", async () => {
    mockProject({
      title: "S'NARAI",
      extraConfig: {},
      tenantRuntimeConfig: null,
    });

    const req = new NextRequest(
      "https://dash.test/api/v1/tenant/snarai/telegram/webhook",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ update_id: 1, message: { text: "/start" } }),
      },
    );

    const res = await callRoute(req);
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("rechaza un secreto inválido", async () => {
    mockProject({ title: "S'NARAI", extraConfig: {}, tenantRuntimeConfig: null });

    const req = new NextRequest(
      "https://dash.test/api/v1/tenant/snarai/telegram/webhook",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Telegram-Bot-Api-Secret-Token": "otro",
        },
        body: JSON.stringify({ update_id: 2, message: { text: "/start" } }),
      },
    );

    const res = await callRoute(req);
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("sin token de bot responde 200 y no envía nada", async () => {
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET_ACME", "shh");
    mockProject({ title: "Acme", extraConfig: {}, tenantRuntimeConfig: null });

    const res = await callRoute(telegramUpdate("/start"), "acme");
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(payload.reason).toBe("BOT_TOKEN_NOT_CONFIGURED");
    expect(calls).toHaveLength(0);
  });

  it("/start saluda y pide el correo", async () => {
    mockProject({ title: "S'NARAI", extraConfig: {}, tenantRuntimeConfig: null });

    const res = await callRoute(telegramUpdate("/start reel01"));
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(payload.step).toBe("welcome");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toContain("/bot111:snarai/sendMessage");
    expect(String(calls[0]?.body.text)).toContain("S'NARAI");
    expect(String(calls[0]?.body.text)).toContain("correo");
    expect(calls[0]?.body.chat_id).toBe("424242");
  });

  it("un correo registra el consentimiento y responde con el documento", async () => {
    mockProject({
      title: "S'NARAI",
      extraConfig: { community: { documentUrl: "https://snarai.test/doc" } },
      tenantRuntimeConfig: null,
    });

    const res = await callRoute(telegramUpdate("mi correo es Ana@Dominio.mx"));
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(payload.registered).toBe(true);

    const consent = calls.find((call) => call.url.includes("/email-consent"));
    expect(consent?.body).toEqual({
      org: "snarai",
      email: "ana@dominio.mx",
      source: "telegram",
    });

    const sent = calls.find((call) => call.url.includes("/sendMessage"));
    expect(String(sent?.body.text)).toContain("https://snarai.test/doc");
    expect(String(sent?.body.text)).toContain("— S'NARAI");
  });

  it("texto sin correo vuelve a pedirlo sin registrar nada", async () => {
    mockProject({ title: "S'NARAI", extraConfig: {}, tenantRuntimeConfig: null });

    const res = await callRoute(telegramUpdate("quiero información"));
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(payload.step).toBe("ask_email");
    expect(calls.some((call) => call.url.includes("/email-consent"))).toBe(false);
  });

  it("no declara entregado si el consentimiento falla", async () => {
    mockProject({ title: "S'NARAI", extraConfig: {}, tenantRuntimeConfig: null });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url: String(url), body: JSON.parse(String(init?.body ?? "{}")) });
        if (String(url).includes("/api/v1/public/email-consent")) {
          return new Response(JSON.stringify({ ok: false }), { status: 500 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );

    const res = await callRoute(telegramUpdate("ana@dominio.mx"));
    const payload = await res.json();

    expect(res.status).toBe(200);
    expect(payload.registered).toBe(false);
    expect(payload.reason).toBe("SERVER_ERROR");

    const sent = calls.find((call) => call.url.includes("/sendMessage"));
    expect(String(sent?.body.text)).not.toContain("Registramos");
  });
});
