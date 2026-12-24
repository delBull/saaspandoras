/**
 * 🔌 Dash API Client — Hermes Overview Adapter
 * src/lib/dash-api/overview.ts
 */

import type { GetOverviewResponseDTO } from '@saasfly/shared';
import type { DashApiError } from '@saasfly/shared';
import { resolveApiBaseUrl, getServerAuthHeaders, dashFetch } from './utils';

export class DashApiOverviewClient {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? resolveApiBaseUrl();
  }

  async get(organizationSlug: string, init?: RequestInit): Promise<GetOverviewResponseDTO> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/hermes/overview?organizationSlug=${encodeURIComponent(organizationSlug)}`;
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
        message: `HTTP ${res.status}: Failed to fetch overview`,
      }));
      throw new Error(`[DashApi.overview.get] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }
}

export const dashOverviewApi = new DashApiOverviewClient();
