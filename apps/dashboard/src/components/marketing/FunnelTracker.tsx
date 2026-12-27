'use client';

import { useEffect } from 'react';
import {
  getFunnelSessionId,
  readUtmFromLocation,
  sendFunnelEvent,
} from '@/lib/marketing/funnel-client';
import type { FunnelEventName } from '@/lib/marketing/funnel';

/**
 * Medición de landing: vista, scroll (25/50/75/100), permanencia (10/30/60/120s),
 * salida y clics en PDF/WhatsApp/CTA. No usa cookies ni guarda PII.
 */
export function FunnelTracker({
  org,
  path,
  deliverableCode,
  keyword,
  channel,
}: {
  org: string;
  path: string;
  deliverableCode?: string | null;
  keyword?: string | null;
  channel?: string | null;
}) {
  useEffect(() => {
    if (!org || typeof window === 'undefined') return;
    const utm = readUtmFromLocation();
    const resolvedDeliverable = deliverableCode ?? utm.deliverable ?? null;
    const resolvedKeyword = keyword ?? utm.keyword ?? null;
    const resolvedChannel =
      channel ??
      utm.utmSource ??
      (utm.src?.startsWith('ig_') ? 'instagram_dm' : null) ??
      'direct';

    const viewedKey = `pd_fv:${org}:${path}`;
    try {
      if (!window.sessionStorage.getItem(viewedKey)) {
        window.sessionStorage.setItem(viewedKey, '1');
        sendFunnelEvent({
          org,
          event: 'page_view',
          path,
          deliverableCode: resolvedDeliverable,
          keyword: resolvedKeyword,
          channel: resolvedChannel,
        });
      }
    } catch {
      sendFunnelEvent({
        org,
        event: 'page_view',
        path,
        deliverableCode: resolvedDeliverable,
        keyword: resolvedKeyword,
        channel: resolvedChannel,
      });
    }

    const start = Date.now();
    let maxScroll = 0;
    const sentScroll = new Set<number>();
    const sentDwell = new Set<number>();
    const timers: number[] = [];

    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / scrollable) * 100)));
      if (pct > maxScroll) maxScroll = pct;
      for (const threshold of [25, 50, 75, 100]) {
        if (pct >= threshold && !sentScroll.has(threshold)) {
          sentScroll.add(threshold);
          sendFunnelEvent({
            org,
            event: `scroll_${threshold}` as FunnelEventName,
            path,
            deliverableCode: resolvedDeliverable,
            keyword: resolvedKeyword,
            channel: resolvedChannel,
            scrollPct: pct,
          });
        }
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    for (const seconds of [10, 30, 60, 120]) {
      timers.push(
        window.setTimeout(() => {
          sentDwell.add(seconds);
          sendFunnelEvent({
            org,
            event: `dwell_${seconds}` as FunnelEventName,
            path,
            deliverableCode: resolvedDeliverable,
            keyword: resolvedKeyword,
            channel: resolvedChannel,
            durationMs: seconds * 1000,
            scrollPct: maxScroll,
          });
        }, seconds * 1000),
      );
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
      let url: URL;
      try {
        url = new URL(rawHref, window.location.origin);
      } catch {
        return;
      }
      const label = (anchor.textContent || anchor.getAttribute('aria-label') || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80);
      const isPdf = /\.pdf(\?|$)/i.test(url.pathname) || url.pathname.includes('.pdf');
      const isWhatsapp = /(^|\.)wa\.me$/i.test(url.hostname) || url.hostname.includes('whatsapp.com');
      const isCapture = url.pathname.startsWith('/c/') || url.pathname.includes('/r/');
      const metadata = {
        label,
        host: url.hostname,
        path: url.pathname,
        kind: isCapture
          ? 'capture'
          : url.pathname.startsWith('/schedule/') || url.pathname.startsWith('/events/')
            ? 'schedule'
            : url.pathname.startsWith('/pay/')
              ? 'checkout'
              : url.origin !== window.location.origin
                ? 'external'
                : 'internal',
      };
      if (isPdf) {
        sendFunnelEvent({
          org,
          event: 'pdf_click',
          path,
          deliverableCode: resolvedDeliverable,
          keyword: resolvedKeyword,
          channel: resolvedChannel,
          metadata,
        });
      } else if (isWhatsapp) {
        sendFunnelEvent({
          org,
          event: 'whatsapp_click',
          path,
          deliverableCode: resolvedDeliverable,
          keyword: resolvedKeyword,
          channel: resolvedChannel,
          metadata,
        });
      } else {
        sendFunnelEvent({
          org,
          event: 'cta_click',
          path,
          deliverableCode: resolvedDeliverable,
          keyword: resolvedKeyword,
          channel: resolvedChannel,
          metadata,
        });
      }
    };
    document.addEventListener('click', onClick, true);

    let exitSent = false;
    const onExit = () => {
      if (exitSent) return;
      exitSent = true;
      const durationMs = Date.now() - start;
      for (const timer of timers) window.clearTimeout(timer);
      try {
        const utmNow = readUtmFromLocation();
        const payload = JSON.stringify({
          org,
          sessionId: getFunnelSessionId(),
          event: 'exit',
          path,
          deliverableCode: resolvedDeliverable,
          keyword: resolvedKeyword,
          channel: resolvedChannel,
          utmSource: utmNow.utmSource,
          utmMedium: utmNow.utmMedium,
          utmCampaign: utmNow.utmCampaign,
          utmContent: utmNow.utmContent,
          utmTerm: utmNow.utmTerm,
          durationMs,
          scrollPct: maxScroll,
          metadata: {},
        });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            '/api/marketing/track',
            new Blob([payload], { type: 'application/json' }),
          );
        } else {
          void fetch('/api/marketing/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          }).catch(() => undefined);
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', onExit);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onExit();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('pagehide', onExit);
      document.removeEventListener('visibilitychange', onVisibility);
      for (const timer of timers) window.clearTimeout(timer);
      if (!exitSent && sentDwell.size >= 0) onExit();
    };
  }, [org, path, deliverableCode, keyword, channel]);

  return null;
}
