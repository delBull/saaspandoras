'use client';

import React, { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { trackMarketplaceEvent } from '@saasfly/shared/marketplace';

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;

function readUtm(): Record<string, string> {
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) utm[key] = value;
  }
  return utm;
}

/** Registra una vista de ficha (una sola vez por montaje, anónima). */
export function MarketplaceListingTracker({ listingSlug }: { listingSlug: string }) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    void trackMarketplaceEvent({
      listingSlug,
      eventType: 'view',
      channel: 'web',
      path: window.location.pathname,
      ...readUtm(),
    });
  }, [listingSlug]);
  return null;
}

/** Enlace externo de ficha que registra el clic antes de abrir el destino. */
export function MarketplaceTrackedLink({
  listingSlug,
  target,
  href,
  label,
  className,
}: {
  listingSlug: string;
  target: string;
  href: string;
  label: string;
  className: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => {
        void trackMarketplaceEvent({
          listingSlug,
          eventType: 'click',
          channel: 'web',
          target,
          path: window.location.pathname,
          ...readUtm(),
        });
      }}
    >
      {label}
      <ExternalLink className="w-4 h-4" />
    </a>
  );
}
