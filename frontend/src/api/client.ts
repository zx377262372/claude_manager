// API client for Claude Manager backend

import type { Provider, ProviderForm, Instance, LogEntry, DiscoveredConfig } from './types';

const BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

export const api = {
  // Providers
  listProviders: () => request<Provider[]>('/providers'),
  getProvider: (id: number) => request<Provider>(`/providers/${id}`),
  createProvider: (data: ProviderForm) =>
    request<Provider>('/providers', { method: 'POST', body: JSON.stringify(data) }),
  updateProvider: (id: number, data: Partial<ProviderForm>) =>
    request<Provider>(`/providers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProvider: (id: number) =>
    request<void>(`/providers/${id}`, { method: 'DELETE' }),
  testProvider: (id: number) =>
    request<{ success: boolean; message: string; command_path?: string }>(
      `/providers/${id}/test`,
      { method: 'POST' }
    ),

  // Instances
  listInstances: (configId?: number) =>
    request<Instance[]>(`/instances${configId ? `?config_id=${configId}` : ''}`),
  getInstance: (id: number) => request<Instance>(`/instances/${id}`),
  startInstance: (providerId: number) =>
    request<Instance>(`/instances/${providerId}/start`, { method: 'POST' }),
  stopInstance: (instanceId: number) =>
    request<Instance>(`/instances/${instanceId}/stop`, { method: 'POST' }),
  getLogs: (instanceId: number, since?: string) =>
    request<LogEntry[]>(`/instances/${instanceId}/logs${since ? `?since=${since}` : ''}`),

  // Filesystem
  browseDirectory: (path?: string) =>
    request<{ path: string; items: { name: string; is_dir: boolean }[] }>(
      `/fs/browse${path ? `?path=${encodeURIComponent(path)}` : ''}`
    ),

  // Discovery
  listPendingDiscoveries: () => request<DiscoveredConfig[]>('/discovery/'),
  scanDirectory: (directory: string) =>
    request<DiscoveredConfig[]>('/discovery/scan', { method: 'POST', body: JSON.stringify({ directory }) }),
  importDiscovery: (id: number, overrides: Partial<ProviderForm>) =>
    request<Provider>(`/discovery/${id}/import`, { method: 'POST', body: JSON.stringify(overrides) }),
  dismissDiscovery: (id: number) =>
    request<{ status: string }>(`/discovery/${id}/dismiss`, { method: 'POST' }),
};
