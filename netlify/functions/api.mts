/**
 * Netlify Functions v2 unified API handler (/api/*).
 * Uses Netlify Blobs (built-in persistent cloud storage) for catalog, settings, and hashed admin PIN.
 */
import { randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { DEFAULT_SETTINGS, type GlobalSettings, type TitleRecord } from '../../src/types';
import { handleApiRequest, type AdminAuthState, type StorageAdapter } from '../../server/apiCore';

const STORE_NAME = 'cinepulse-store';

function createBlobStorage(): StorageAdapter {
  const store = getStore({ name: STORE_NAME, consistency: 'strong' });

  return {
    async getTitles() {
      const data = (await store.get('titles', { type: 'json' })) as TitleRecord[] | null;
      return Array.isArray(data) ? data : [];
    },
    async saveTitles(titles) {
      await store.setJSON('titles', titles);
    },
    async getSettings() {
      const data = (await store.get('settings', { type: 'json' })) as Partial<GlobalSettings> | null;
      return data ? { ...DEFAULT_SETTINGS, ...data } : { ...DEFAULT_SETTINGS };
    },
    async saveSettings(settings) {
      await store.setJSON('settings', settings);
    },
    async getAuthState() {
      const data = (await store.get('admin_auth', { type: 'json' })) as Partial<AdminAuthState> | null;
      if (!data || typeof data.pinHash !== 'string') {
        return { pinHash: null, pinVersion: 0 };
      }
      return {
        pinHash: data.pinHash,
        pinVersion: Number(data.pinVersion || 1),
      };
    },
    async saveAuthState(auth) {
      await store.setJSON('admin_auth', auth);
    },
    async claimPinAtomic(pinHash) {
      const result = await store.setJSON(
        'admin_auth',
        { pinHash, pinVersion: 1 },
        { onlyIfNew: true },
      );
      return result.modified === true;
    },
    async getSessionSecret() {
      const envSecret = (process.env.SESSION_SECRET || '').trim();
      if (envSecret) {
        return new TextEncoder().encode(envSecret);
      }
      const existing = await store.get('internal_session_key', { type: 'text' });
      if (existing && existing.length >= 64) {
        return new Uint8Array(Buffer.from(existing, 'hex'));
      }
      const generated = randomBytes(32).toString('hex');
      const writeRes = await store.set('internal_session_key', generated, { onlyIfNew: true });
      if (writeRes.modified) {
        return new Uint8Array(Buffer.from(generated, 'hex'));
      }
      const raced = await store.get('internal_session_key', { type: 'text' });
      return new Uint8Array(Buffer.from(raced || generated, 'hex'));
    },
  };
}

export default async function handler(req: Request): Promise<Response> {
  try {
    const storage = createBlobStorage();
    const clientIp =
      req.headers.get('x-nf-client-connection-ip') ||
      (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
      'netlify';
    return await handleApiRequest(req, storage, clientIp);
  } catch (err) {
    console.error('Netlify API error:', err instanceof Error ? err.message : String(err));
    return new Response(
      JSON.stringify({ error: 'Error al conectar con el almacenamiento en la nube.' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    );
  }
}

export const config = {
  path: '/api/*',
};
