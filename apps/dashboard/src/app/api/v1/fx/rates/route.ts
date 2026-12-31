import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RatesCache {
  rates: Record<string, number>;
  updatedAt: string;
  fetchedAt: number;
}

const TTL_MS = 60 * 60 * 1000;
const SOURCE_URL = 'https://open.er-api.com/v6/latest/USD';

let cache: RatesCache | null = null;

function sanitizeRates(raw: unknown): Record<string, number> {
  const out: Record<string, number> = { USD: 1 };
  if (!raw || typeof raw !== 'object') return out;
  for (const [code, value] of Object.entries(raw as Record<string, unknown>)) {
    const currency = code.toUpperCase();
    const rate = Number(value);
    if (/^[A-Z]{3}$/.test(currency) && Number.isFinite(rate) && rate > 0) {
      out[currency] = rate;
    }
  }
  return out;
}

/**
 * GET /api/v1/fx/rates
 * Proxy público con caché en memoria (1 h) sobre open.er-api.com (gratuito,
 * sin API key), base USD. Si el proveedor falla devolvemos 502 honesto: la app
 * conserva el precio original de la ficha, nunca inventa un tipo de cambio.
 */
export async function GET() {
  if (cache && Date.now() - cache.fetchedAt < TTL_MS) {
    return NextResponse.json(
      {
        ok: true,
        base: 'USD',
        rates: cache.rates,
        updatedAt: cache.updatedAt,
        source: 'open.er-api.com',
        cached: true,
      },
      { headers: { 'Cache-Control': 'public, max-age=3600' } },
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let response: Response;
    try {
      response = await fetch(SOURCE_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timeout);
    }
    const data = (await response.json().catch(() => null)) as
      | {
          result?: string;
          rates?: Record<string, number>;
          time_last_update_utc?: string;
        }
      | null;
    if (!response.ok || !data || data.result !== 'success' || !data.rates) {
      throw new Error(`FX provider HTTP ${response.status}`);
    }
    const rates = sanitizeRates(data.rates);
    if (Object.keys(rates).length < 2) {
      throw new Error('FX provider returned no usable rates');
    }
    const updatedAt = data.time_last_update_utc
      ? new Date(data.time_last_update_utc).toISOString()
      : new Date().toISOString();
    cache = { rates, updatedAt, fetchedAt: Date.now() };
    return NextResponse.json(
      {
        ok: true,
        base: 'USD',
        rates,
        updatedAt,
        source: 'open.er-api.com',
        cached: false,
      },
      { headers: { 'Cache-Control': 'public, max-age=3600' } },
    );
  } catch (error) {
    console.error('[fx/rates] error:', error);
    return NextResponse.json(
      {
        ok: false,
        error: 'FX_UNAVAILABLE',
        message: 'No se pudieron obtener los tipos de cambio en este momento.',
      },
      { status: 502 },
    );
  }
}
