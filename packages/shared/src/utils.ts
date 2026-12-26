import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getDashboardDomain() {
  // Prefer the configured public app URL so SSR and client render the same
  // domain (avoids hydration mismatches and stale host values). Local staging
  // sets NEXT_PUBLIC_APP_URL=http://localhost:<port>.
  const configured = process.env.NEXT_PUBLIC_DASHBOARD_DOMAIN || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.host) return parsed.host;
    } catch {
      const trimmed = configured.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (trimmed) return trimmed;
    }
  }

  if (typeof window === 'undefined') return 'dash.pandoras.finance';
  const host = window.location.host;
  const hostname = window.location.hostname;

  if (hostname.includes('staging')) {
    return 'staging.dash.pandoras.finance';
  }

  if (hostname.includes('localhost') || hostname.includes('127.0.0.1')) {
    return host; // Includes port if present
  }

  return 'dash.pandoras.finance';
}

export { sanitizeUrl, resolveIpfsUrl } from "./project-utils";

export const isUuid = (value?: string | null): boolean => {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
};

