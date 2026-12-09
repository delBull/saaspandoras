/**
 * 🦙 Cliente mínimo de Ollama Cloud (compatible con la API de OpenAI)
 *
 * Todo el ecosistema razona con Ollama; este módulo existe para que las piezas
 * nuevas (generador de borradores, extracción de prospectos) usen **el mismo
 * proveedor** y no un SDK aparte.
 *
 * Precedencia de configuración, por organización:
 *   1. OLLAMA_<ORG>_BASE_URL / OLLAMA_<ORG>_API_KEY / OLLAMA_<ORG>_MODEL
 *   2. OLLAMA_BASE_URL / OLLAMA_API_KEY / OLLAMA_MODEL
 *   3. localhost:11434 (desarrollo)
 *
 * Nunca cae a OpenAI: si no hay configuración, devuelve `null` y quien llama
 * reporta `NOT_CONFIGURED`.
 */

export interface OllamaConfig {
  baseUrl: string;
  model: string;
  apiKey: string | null;
  source: 'tenant' | 'global' | 'local';
}

const DEFAULT_BASE = 'http://localhost:11434';

export function normalizeOrgSlug(org: string | null | undefined): string {
  const raw = String(org ?? '').trim().toLowerCase();
  if (!raw) return 'pandoras';
  return raw.startsWith('org_') ? raw.slice(4) : raw;
}

function tenantEnv(org: string, suffix: string): string | undefined {
  const key = `OLLAMA_${org.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${suffix}`;
  const value = process.env[key];
  return value && value.trim() ? value.trim() : undefined;
}

export function ollamaConfig(orgId?: string | null): OllamaConfig | null {
  const org = normalizeOrgSlug(orgId);

  const tenantBase = tenantEnv(org, 'BASE_URL');
  const tenantKey = tenantEnv(org, 'API_KEY');
  const tenantModel = tenantEnv(org, 'MODEL');

  const baseUrl = tenantBase || process.env.OLLAMA_BASE_URL || '';
  const apiKey = tenantKey || process.env.OLLAMA_API_KEY || null;
  const model = tenantModel || process.env.OLLAMA_MODEL || '';

  // En local no hace falta llave; en la nube sí. Sin llave y sin base local,
  // no hay proveedor: se falla cerrado en vez de inventar uno.
  const isLocal = !baseUrl || baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
  if (!isLocal && !apiKey) return null;
  if (!model) return null;

  return {
    baseUrl: baseUrl || DEFAULT_BASE,
    model,
    apiKey,
    source: tenantBase || tenantKey || tenantModel ? 'tenant' : isLocal ? 'local' : 'global',
  };
}

function toChatEndpoint(baseUrl: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '').replace(/\/api$/, '').replace(/\/v1$/, '');
  return `${clean}/v1/chat/completions`;
}

/** Quita vallas de markdown antes de parsear JSON. */
export function stripJsonFences(content: string): string {
  const trimmed = content.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  return trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

export interface OllamaChatArgs {
  org?: string | null;
  system: string;
  user: string;
  temperature?: number;
  json?: boolean;
  timeoutMs?: number;
}

/**
 * Devuelve el contenido del mensaje o `null` si no hay proveedor.
 * Lanza error con el status cuando el proveedor responde mal: un fallo de
 * modelo no debe parecer "sin datos".
 */
export async function ollamaChat(args: OllamaChatArgs): Promise<string | null> {
  const config = ollamaConfig(args.org);
  if (!config) return null;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;

  const response = await fetch(toChatEndpoint(config.baseUrl), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      temperature: args.temperature ?? 0.2,
      ...(args.json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: args.system },
        { role: 'user', content: args.user },
      ],
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(args.timeoutMs ?? 30_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Ollama ${response.status}: ${body.slice(0, 200)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    message?: { content?: string };
  };

  const content = payload.choices?.[0]?.message?.content ?? payload.message?.content;
  return typeof content === 'string' && content.trim() ? content : null;
}
