/**
 * 🔌 Dash API Client — Hermes Activity Adapter
 * src/lib/dash-api/activity.ts
 */

import type { GetActivityResponseDTO } from '@saasfly/shared';
import type { DashApiError } from '@saasfly/shared';
import { resolveApiBaseUrl, getServerAuthHeaders, dashFetch } from './utils';

export class DashApiActivityClient {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? resolveApiBaseUrl();
  }

  async get(organizationSlug: string, init?: RequestInit): Promise<GetActivityResponseDTO> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/hermes/activity?organizationSlug=${encodeURIComponent(organizationSlug)}`;
    const res = await dashFetch(url, {
      ...init,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers || {}),
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      const error: DashApiError = await res.json().catch(() => ({
        code: 'INTERNAL_ERROR',
        message: `HTTP ${res.status}: Failed to fetch activity`,
      }));
      throw new Error(`[DashApi.activity.get] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }
}

export const dashActivityApi = new DashApiActivityClient();
