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
    let candidate = '';
    try {
      candidate = new URL(configured).host;
    } catch {
      candidate = configured.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    }
    // Never publish localhost URLs in public snippets/docs, even when running
    // local staging with NEXT_PUBLIC_APP_URL=http://localhost:<port>.
    if (candidate && !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(candidate)) {
      return candidate;
    }
  }

  if (typeof window !== 'undefined' && window.location.hostname.includes('staging')) {
    return 'staging.dash.pandoras.finance';
  }

  return 'dash.pandoras.finance';
}

export { sanitizeUrl, resolveIpfsUrl } from "./project-utils";

export const isUuid = (value?: string | null): boolean => {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
};

