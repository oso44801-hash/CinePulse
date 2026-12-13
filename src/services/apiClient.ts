import type {
  GlobalSettings,
  PlaybackMode,
  TitleFormInput,
  TitleRecord,
  TitleStatus,
} from '../types';

/**
 * Admin Bearer token kept strictly in JS memory (never localStorage or sessionStorage).
 */
let memoryAdminToken: string | null = null;
let unauthorizedListener: (() => void) | null = null;

export function setAdminToken(token: string | null): void {
  memoryAdminToken = token;
}

export function getAdminToken(): string | null {
  return memoryAdminToken;
}

export function setOnUnauthorized(listener: (() => void) | null): void {
  unauthorizedListener = listener;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  url: string,
  options: RequestInit & { requireAuth?: boolean } = {},
): Promise<T> {
  const { requireAuth = false, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
  };

  if (customHeaders && !(customHeaders instanceof Headers) && !Array.isArray(customHeaders)) {
    Object.assign(headers, customHeaders);
  }

  if (requireAuth) {
    if (!memoryAdminToken) {
      throw new ApiError('Debes introducir el PIN de administrador.', 401);
    }
    headers.Authorization = `Bearer ${memoryAdminToken}`;
  }

  const resp = await fetch(url, { ...rest, headers, cache: 'no-store' });
  const data = (await resp.json().catch(() => ({}))) as { error?: string; code?: string };

  if (!resp.ok) {
    if (resp.status === 401 && requireAuth) {
      memoryAdminToken = null;
      unauthorizedListener?.();
    }
    throw new ApiError(data.error || `Error de servidor (HTTP ${resp.status}).`, resp.status, data.code);
  }

  return data as T;
}

export interface BootstrapResponse {
  settings: GlobalSettings;
  titles: TitleRecord[];
  auth: {
    pinConfigured: boolean;
    envManaged: boolean;
  };
}

export function fetchBootstrap(): Promise<BootstrapResponse> {
  return request<BootstrapResponse>('/api/bootstrap');
}

export async function claimAdminPin(
  pin: string,
  confirmPin: string,
): Promise<{ token: string; envManaged: boolean }> {
  const res = await request<{ token: string; envManaged: boolean }>('/api/admin/claim-pin', {
    method: 'POST',
    body: JSON.stringify({ pin, confirmPin }),
  });
  memoryAdminToken = res.token;
  return res;
}

export async function loginAdminPin(
  pin: string,
): Promise<{ token: string; envManaged: boolean }> {
  const res = await request<{ token: string; envManaged: boolean }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  memoryAdminToken = res.token;
  return res;
}

export async function changeAdminPin(
  currentPin: string,
  newPin: string,
  confirmPin: string,
): Promise<void> {
  const res = await request<{ token: string }>('/api/admin/change-pin', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ currentPin, newPin, confirmPin }),
  });
  memoryAdminToken = res.token;
}

export function fetchAdminCatalog(): Promise<{ titles: TitleRecord[]; settings: GlobalSettings }> {
  return request<{ titles: TitleRecord[]; settings: GlobalSettings }>('/api/admin/titles', {
    requireAuth: true,
  });
}

export function apiCreateTitle(
  input: TitleFormInput,
): Promise<{ title: TitleRecord; titles: TitleRecord[] }> {
  return request('/api/admin/titles', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(input),
  });
}

export function apiUpdateTitleFull(
  id: string,
  input: TitleFormInput,
): Promise<{ title: TitleRecord; titles: TitleRecord[] }> {
  return request(`/api/admin/titles/${encodeURIComponent(id)}`, {
    method: 'PUT',
    requireAuth: true,
    body: JSON.stringify(input),
  });
}

export function apiUpdateQuickLink(
  id: string,
  fields: { watchUrl: string; watchLabel: string; serverName: string; playbackMode: PlaybackMode },
): Promise<{ title: TitleRecord; titles: TitleRecord[] }> {
  return request(`/api/admin/titles/${encodeURIComponent(id)}/link`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify(fields),
  });
}

export function apiToggleTitleStatus(
  id: string,
  status: TitleStatus,
): Promise<{ title: TitleRecord; titles: TitleRecord[] }> {
  return request(`/api/admin/titles/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify({ status }),
  });
}

export function apiDeleteTitle(id: string): Promise<{ deleted: boolean; titles: TitleRecord[] }> {
  return request(`/api/admin/titles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuth: true,
  });
}

export function apiBatchCreateTitles(
  items: TitleFormInput[],
): Promise<{ created: number; titles: TitleRecord[] }> {
  return request('/api/admin/titles/batch', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ items }),
  });
}

export function apiSeedSampleCatalog(): Promise<{ added: number; titles: TitleRecord[] }> {
  return request('/api/admin/titles/seed', {
    method: 'POST',
    requireAuth: true,
  });
}

export function apiImportBackup(payload: {
  titles: Partial<TitleRecord>[];
  settings?: Partial<GlobalSettings>;
  replace?: boolean;
}): Promise<{ imported: number; titles: TitleRecord[]; settings: GlobalSettings }> {
  return request('/api/admin/import-backup', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify(payload),
  });
}

export function apiSaveGlobalSettings(
  settings: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>,
): Promise<{ settings: GlobalSettings }> {
  return request('/api/admin/settings', {
    method: 'PUT',
    requireAuth: true,
    body: JSON.stringify(settings),
  });
}

export function apiBulkPatchTitles(
  ids: string[],
  patch: Partial<{
    status: TitleStatus;
    playbackMode: PlaybackMode;
    featuredHero: boolean;
    isForYou: boolean;
    isHiddenGem: boolean;
    isShortWatch: boolean;
    isDailyPick: boolean;
    isTrending: boolean;
    isNewRelease: boolean;
  }>,
): Promise<{ updated: number; titles: TitleRecord[] }> {
  return request('/api/admin/titles/bulk-patch', {
    method: 'POST',
    requireAuth: true,
    body: JSON.stringify({ ids, patch }),
  });
}
