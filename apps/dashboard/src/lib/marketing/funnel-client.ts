'use client';

import type { FunnelEventName } from './funnel';

const SID_KEY = 'pd_funnel_sid';

export function getFunnelSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SID_KEY, generated);
    return generated;
  } catch {
    return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function readUtmFromLocation(): {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  src: string | null;
  keyword: string | null;
  deliverable: string | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const get = (key: string) => {
      const value = params.get(key)?.trim();
      return value ? value.slice(0, 120) : null;
    };
    return {
      utmSource: get('utm_source'),
      utmMedium: get('utm_medium'),
      utmCampaign: get('utm_campaign'),
      utmContent: get('utm_content'),
      utmTerm: get('utm_term'),
      src: get('src'),
      keyword: get('keyword'),
      deliverable: get('d'),
    };
  } catch {
    return {
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmTerm: null,
      src: null,
      keyword: null,
      deliverable: null,
    };
  }
}

export interface TrackPayload {
  org: string;
  event: FunnelEventName;
  path?: string | null;
  deliverableCode?: string | null;
  keyword?: string | null;
  channel?: string | null;
  durationMs?: number | null;
  scrollPct?: number | null;
  metadata?: Record<string, unknown>;
}

export function sendFunnelEvent(payload: TrackPayload): void {
  try {
    const utm = readUtmFromLocation();
    const body = JSON.stringify({
      org: payload.org,
      sessionId: getFunnelSessionId(),
      event: payload.event,
      path: payload.path ?? window.location.pathname,
      deliverableCode: payload.deliverableCode ?? utm.deliverable ?? null,
      keyword: payload.keyword ?? utm.keyword ?? null,
      channel:
        payload.channel ??
        (utm.utmSource ?? (utm.src?.startsWith('ig_') ? 'instagram_dm' : null) ?? 'direct'),
      utmSource: utm.utmSource,
      utmMedium: utm.utmMedium,
      utmCampaign: utm.utmCampaign,
      utmContent: utm.utmContent,
      utmTerm: utm.utmTerm,
      durationMs: payload.durationMs ?? null,
      scrollPct: payload.scrollPct ?? null,
      metadata: payload.metadata ?? {},
    });
    void fetch('/api/marketing/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // La medición nunca debe romper la página.
  }
}
