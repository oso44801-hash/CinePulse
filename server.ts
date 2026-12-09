import 'dotenv/config';
import express from 'express';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SETTINGS, type GlobalSettings, type TitleRecord } from './src/types';
import { handleApiRequest, type AdminAuthState, type StorageAdapter } from './server/apiCore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.cinepulse-data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface PersistedFile {
  titles: TitleRecord[];
  settings: GlobalSettings;
  auth: AdminAuthState;
}

const inMemorySessionSecret = process.env.SESSION_SECRET
  ? new TextEncoder().encode(process.env.SESSION_SECRET)
  : new Uint8Array(randomBytes(32));

function readStoreFile(): PersistedFile {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return {
        titles: [],
        settings: { ...DEFAULT_SETTINGS },
        auth: { pinHash: null, pinVersion: 0 },
      };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedFile>;
    return {
      titles: Array.isArray(parsed.titles) ? parsed.titles : [],
      settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : { ...DEFAULT_SETTINGS },
      auth:
        parsed.auth && typeof parsed.auth === 'object'
          ? {
              pinHash: typeof parsed.auth.pinHash === 'string' ? parsed.auth.pinHash : null,
              pinVersion: Number(parsed.auth.pinVersion || 0),
            }
          : { pinHash: null, pinVersion: 0 },
    };
  } catch {
    return {
      titles: [],
      settings: { ...DEFAULT_SETTINGS },
      auth: { pinHash: null, pinVersion: 0 },
    };
  }
}

function writeStoreFile(data: PersistedFile): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

let writeQueue = Promise.resolve();
function serialized<T>(fn: () => T): Promise<T> {
  const result = writeQueue.then(fn, fn);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

const fileStorage: StorageAdapter = {
  async getTitles() {
    return readStoreFile().titles;
  },
  async saveTitles(titles) {
    await serialized(() => {
      const state = readStoreFile();
      state.titles = titles;
      writeStoreFile(state);
    });
  },
  async getSettings() {
    return readStoreFile().settings;
  },
  async saveSettings(settings) {
    await serialized(() => {
      const state = readStoreFile();
      state.settings = settings;
      writeStoreFile(state);
    });
  },
  async getAuthState() {
    return readStoreFile().auth;
  },
  async saveAuthState(auth) {
    await serialized(() => {
      const state = readStoreFile();
      state.auth = auth;
      writeStoreFile(state);
    });
  },
  async claimPinAtomic(pinHash) {
    return serialized(() => {
      const state = readStoreFile();
      if (state.auth.pinHash) return false;
      state.auth = { pinHash, pinVersion: 1 };
      writeStoreFile(state);
      return true;
    });
  },
  async getSessionSecret() {
    return inMemorySessionSecret;
  },
};

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.raw({ type: '*/*', limit: '1mb' }));

  app.all('/api/*', async (req, res) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
      const fullUrl = `${proto}://${host}${req.originalUrl}`;

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') headers.set(k, v);
        else if (Array.isArray(v)) headers.set(k, v.join(', '));
      }

      const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
      const rawBody = hasBody && Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined;

      const webReq = new Request(fullUrl, {
        method: req.method,
        headers,
        body: rawBody,
      });

      const forwardedFor = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const clientIp = forwardedFor || req.socket.remoteAddress || 'local';

      const webRes = await handleApiRequest(webReq, fileStorage, clientIp);
      res.status(webRes.status);
      webRes.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const buf = Buffer.from(await webRes.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('API error:', err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: 'Error interno del servidor.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`CinePulse server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CinePulse server:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
