import { getAdminToken } from './apiClient';
import type { MediaType, TmdbDetail, TmdbSummary } from '../types';

export interface TmdbStatus {
  configured: boolean;
  authMode: 'v4-bearer' | 'v3-key' | 'none';
}

export interface TmdbBatchMatchResult {
  query: string;
  found: boolean;
  detail: TmdbDetail | null;
}

export class TmdbApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  if (!token) {
    throw new TmdbApiError('Introduce tu PIN de administrador para consultar TMDB.', 401);
  }
  const resp = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  const data = (await resp.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!resp.ok) {
    throw new TmdbApiError(
      data.error || `Error al consultar TMDB (HTTP ${resp.status}).`,
      resp.status,
      data.code,
    );
  }
  return data as T;
}

export function fetchTmdbStatus(): Promise<TmdbStatus> {
  return requestJson<TmdbStatus>('/api/tmdb/status');
}

export async function searchTmdb(
  query: string,
  type: 'multi' | 'movie' | 'series' = 'multi',
): Promise<TmdbSummary[]> {
  const params = new URLSearchParams({ q: query.trim(), type });
  const res = await requestJson<{ results: TmdbSummary[] }>(`/api/tmdb/search?${params.toString()}`);
  return res.results || [];
}

export async function fetchTmdbTrending(
  type: 'all' | 'movie' | 'series' = 'all',
): Promise<TmdbSummary[]> {
  const params = new URLSearchParams({ type });
  const res = await requestJson<{ results: TmdbSummary[] }>(`/api/tmdb/trending?${params.toString()}`);
  return res.results || [];
}

export function fetchTmdbDetails(mediaType: MediaType, tmdbId: number): Promise<TmdbDetail> {
  return requestJson<TmdbDetail>(`/api/tmdb/details/${mediaType}/${tmdbId}`);
}

export async function batchMatchTmdb(
  items: Array<{ query: string; hint: 'auto' | 'movie' | 'series' }>,
): Promise<TmdbBatchMatchResult[]> {
  const res = await requestJson<{ matches: TmdbBatchMatchResult[] }>('/api/tmdb/batch-match', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
  return res.matches || [];
}
