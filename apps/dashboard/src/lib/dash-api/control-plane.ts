/**
 * 🔌 Dash API Client — Growth OS / Control Plane Adapter
 * src/lib/dash-api/control-plane.ts
 */

import type { ControlPlaneOverviewDTO, GetPendingIntentsResponseDTO, OperationalIntentDTO } from '@saasfly/shared';
import type { DashApiError } from '@saasfly/shared';
import { resolveApiBaseUrl, getServerAuthHeaders, dashFetch } from './utils';

export class DashApiControlPlaneClient {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? resolveApiBaseUrl();
  }

  async getOverview(organizationId: string, init?: RequestInit): Promise<ControlPlaneOverviewDTO> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/overview?organizationId=${encodeURIComponent(organizationId)}`;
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
        message: `HTTP ${res.status}: Failed to fetch control plane overview`,
      }));
      throw new Error(`[DashApi.controlPlane.getOverview] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }

  async getPendingIntents(organizationId: string, init?: RequestInit): Promise<OperationalIntentDTO[]> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/intents?organizationId=${encodeURIComponent(organizationId)}`;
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
        message: `HTTP ${res.status}: Failed to fetch pending intents`,
      }));
      throw new Error(`[DashApi.controlPlane.getPendingIntents] ${error.code}: ${error.message}`);
    }

    const data: GetPendingIntentsResponseDTO = await res.json();
    return data.pendingIntents || [];
  }

  async approveIntent(organizationId: string, intentId: string, reason?: string, init?: RequestInit): Promise<{ success: boolean }> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/intents`;
    const res = await dashFetch(url, {
      ...init,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers || {}),
      },
      body: JSON.stringify({ action: 'APPROVE', organizationId, intentId, reason }),
    });

    if (!res.ok) {
      const error: DashApiError = await res.json().catch(() => ({
        code: 'INTERNAL_ERROR',
        message: `HTTP ${res.status}: Failed to approve intent`,
      }));
      throw new Error(`[DashApi.controlPlane.approveIntent] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }

  async rejectIntent(organizationId: string, intentId: string, reason?: string, init?: RequestInit): Promise<{ success: boolean }> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/intents`;
    const res = await dashFetch(url, {
      ...init,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers || {}),
      },
      body: JSON.stringify({ action: 'REJECT', organizationId, intentId, reason }),
    });

    if (!res.ok) {
      const error: DashApiError = await res.json().catch(() => ({
        code: 'INTERNAL_ERROR',
        message: `HTTP ${res.status}: Failed to reject intent`,
      }));
      throw new Error(`[DashApi.controlPlane.rejectIntent] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }

  async simulateIntent(organizationId: string, init?: RequestInit): Promise<{ success: boolean; intentId: string }> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/intents`;
    const res = await dashFetch(url, {
      ...init,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init?.headers || {}),
      },
      body: JSON.stringify({ action: 'SIMULATE', organizationId }),
    });

    if (!res.ok) {
      const error: DashApiError = await res.json().catch(() => ({
        code: 'INTERNAL_ERROR',
        message: `HTTP ${res.status}: Failed to simulate intent`,
      }));
      throw new Error(`[DashApi.controlPlane.simulateIntent] ${error.code}: ${error.message}`);
    }

    return await res.json();
  }

  async getTenantProject(slug: string, init?: RequestInit): Promise<any> {
    const authHeaders = await getServerAuthHeaders();
    const url = `${this.baseUrl}/api/v1/control-plane/tenant-project?slug=${encodeURIComponent(slug)}`;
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

    if (!res.ok) return null;
    return await res.json();
  }
}

export const dashControlPlaneApi = new DashApiControlPlaneClient();
