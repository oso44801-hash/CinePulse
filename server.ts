import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_ADMIN_EMAIL = 'sptifi944@gmail.com';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  return {
    projectId: String(parsed.projectId || ''),
    firestoreDatabaseId: String(parsed.firestoreDatabaseId || '(default)'),
  };
}

const firebaseCfg = loadFirebaseConfig();
const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

function getTmdbCredential(): { key: string; mode: 'v4-bearer' | 'v3-key' | 'none' } {
  const raw = (process.env.TMDB_API_KEY || '').trim();
  if (!raw || raw === 'MY_TMDB_API_KEY') {
    return { key: '', mode: 'none' };
  }
  const looksLikeJwt = raw.split('.').length === 3 || raw.length > 64;
  return { key: raw, mode: looksLikeJwt ? 'v4-bearer' : 'v3-key' };
}

async function isDelegatedAdmin(uid: string, idToken: string): Promise<boolean> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid) || !firebaseCfg.projectId) {
    return false;
  }
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseCfg.projectId,
  )}/databases/${encodeURIComponent(
    firebaseCfg.firestoreDatabaseId,
  )}/documents/admins/${encodeURIComponent(uid)}`;
  try {
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(5000),
    });
    return resp.status === 200;
  } catch {
    return false;
  }
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Se requiere iniciar sesión para consultar TMDB.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Token de sesión inválido.' });
    return;
  }

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${firebaseCfg.projectId}`,
      audience: firebaseCfg.projectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const emailVerified = payload.email_verified === true;

    if (!uid || !emailVerified) {
      res.status(403).json({ error: 'Tu correo debe estar verificado.' });
      return;
    }

    if (email === PRIMARY_ADMIN_EMAIL) {
      next();
      return;
    }

    const delegated = await isDelegatedAdmin(uid, token);
    if (!delegated) {
      res.status(403).json({ error: 'Solo los administradores pueden usar el importador de TMDB.' });
      return;
    }

    next();
  } catch {
    res.status(401).json({ error: 'Sesión expirada o no válida. Vuelve a iniciar sesión.' });
  }
}

async function tmdbGet<T = unknown>(endpointPath: string, params: Record<string, string> = {}): Promise<T> {
  const cred = getTmdbCredential();
  if (cred.mode === 'none') {
    throw new Error('TMDB_NOT_CONFIGURED');
  }
  const url = new URL(`${TMDB_BASE}${endpointPath}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cred.mode === 'v4-bearer') {
    headers.Authorization = `Bearer ${cred.key}`;
  } else {
    url.searchParams.set('api_key', cred.key);
  }

  const resp = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    if (resp.status === 401) {
      throw new Error('TMDB_INVALID_KEY');
    }
    throw new Error(`TMDB_HTTP_${resp.status}`);
  }
  return (await resp.json()) as T;
}

interface TmdbSearchItemRaw {
  id?: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
}

const GENRE_MAP_ES: Record<number, string> = {
  28: 'Acción',
  12: 'Aventura',
  16: 'Animación',
  35: 'Comedia',
  80: 'Crimen',
  99: 'Documental',
  18: 'Drama',
  10751: 'Familia',
  14: 'Fantasía',
  36: 'Historia',
  27: 'Terror',
  10402: 'Música',
  9648: 'Misterio',
  10749: 'Romance',
  878: 'Ciencia ficción',
  10770: 'Película de TV',
  53: 'Suspense',
  10752: 'Bélica',
  37: 'Western',
  10759: 'Acción y Aventura',
  10762: 'Infantil',
  10763: 'Noticias',
  10764: 'Reality',
  10765: 'Ciencia ficción y Fantasía',
  10766: 'Telenovela',
  10767: 'Talk show',
  10768: 'Guerra y Política',
};

function parseYear(dateStr?: string): number {
  if (!dateStr || dateStr.length < 4) return new Date().getFullYear();
  const parsed = Number.parseInt(dateStr.slice(0, 4), 10);
  if (Number.isNaN(parsed) || parsed < 1888 || parsed > 2100) return new Date().getFullYear();
  return parsed;
}

function formatRuntime(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

function normalizeCertification(raw: string): string {
  const clean = raw.trim().toUpperCase();
  if (!clean) return '+12';
  if (['APTA', 'TP', 'A', 'G', 'TV-G', 'TV-Y', '0'].includes(clean)) return 'TP';
  if (['7', '+7', 'PG', 'TV-Y7', 'TV-PG'].includes(clean)) return '+7';
  if (['12', '+12', '13', 'PG-13', 'TV-14', 'B'].includes(clean)) return '+12';
  if (['16', '+16', '15', 'B15'].includes(clean)) return '+16';
  if (['18', '+18', 'R', 'NC-17', 'TV-MA', 'C', 'X'].includes(clean)) return '+18';
  return clean.slice(0, 8);
}

function mapSummary(item: TmdbSearchItemRaw, forcedType?: 'movie' | 'series') {
  const type: 'movie' | 'series' =
    forcedType || (item.media_type === 'tv' || (!item.title && Boolean(item.name)) ? 'series' : 'movie');
  const title = String(item.title || item.name || '').trim().slice(0, 160);
  const originalTitle = String(item.original_title || item.original_name || title).trim().slice(0, 160);
  const dateStr = item.release_date || item.first_air_date;
  const genres = Array.isArray(item.genre_ids)
    ? item.genre_ids
        .map((id) => GENRE_MAP_ES[id])
        .filter((g): g is string => Boolean(g))
        .slice(0, 6)
    : [];
  return {
    tmdbId: Number(item.id || 0),
    mediaType: type,
    title,
    originalTitle,
    synopsis: String(item.overview || '').trim().slice(0, 2000),
    year: parseYear(dateStr),
    rating: Math.round(Math.min(10, Math.max(0, Number(item.vote_average || 0))) * 10) / 10,
    posterUrl: item.poster_path ? `${TMDB_IMG_POSTER}${item.poster_path}` : '',
    backdropUrl: item.backdrop_path ? `${TMDB_IMG_BACKDROP}${item.backdrop_path}` : '',
    genres,
  };
}

interface TmdbVideo {
  site?: string;
  type?: string;
  key?: string;
  official?: boolean;
}

function pickTrailerUrl(videos?: TmdbVideo[]): string {
  if (!Array.isArray(videos) || videos.length === 0) return '';
  const yt = videos.filter((v) => v.site === 'YouTube' && v.key && /^[a-zA-Z0-9_-]{6,20}$/.test(v.key));
  const best =
    yt.find((v) => v.type === 'Trailer' && v.official) ||
    yt.find((v) => v.type === 'Trailer') ||
    yt.find((v) => v.type === 'Teaser') ||
    yt[0];
  return best?.key ? `https://www.youtube.com/watch?v=${best.key}` : '';
}

async function fetchFullDetails(mediaType: 'movie' | 'series', tmdbId: number) {
  const pathKind = mediaType === 'series' ? 'tv' : 'movie';
  const append = mediaType === 'series' ? 'videos,content_ratings' : 'videos,release_dates';

  const raw = await tmdbGet<Record<string, unknown>>(`/${pathKind}/${tmdbId}`, {
    language: 'es-ES',
    append_to_response: append,
    include_video_language: 'es,en,null',
  });

  const genresArr = Array.isArray(raw.genres)
    ? (raw.genres as Array<{ name?: string }>)
        .map((g) => String(g.name || '').trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];

  let runtimeLabel = '';
  if (mediaType === 'movie') {
    runtimeLabel = formatRuntime(typeof raw.runtime === 'number' ? raw.runtime : undefined);
  } else {
    const seasons = typeof raw.number_of_seasons === 'number' ? raw.number_of_seasons : 0;
    const episodes = typeof raw.number_of_episodes === 'number' ? raw.number_of_episodes : 0;
    if (seasons > 0 && episodes > 0) {
      runtimeLabel = `${seasons} ${seasons === 1 ? 'temporada' : 'temporadas'} · ${episodes} ep.`;
    } else if (seasons > 0) {
      runtimeLabel = `${seasons} ${seasons === 1 ? 'temporada' : 'temporadas'}`;
    }
  }

  let ageRating = '+12';
  if (mediaType === 'movie') {
    const rd = (raw.release_dates as { results?: Array<{ iso_3166_1?: string; release_dates?: Array<{ certification?: string }> }> })?.results || [];
    const pickCert = (code: string) =>
      rd
        .find((r) => r.iso_3166_1 === code)
        ?.release_dates?.find((x) => x.certification && x.certification.trim())?.certification || '';
    const cert = pickCert('ES') || pickCert('MX') || pickCert('US');
    if (cert) ageRating = normalizeCertification(cert);
  } else {
    const cr = (raw.content_ratings as { results?: Array<{ iso_3166_1?: string; rating?: string }> })?.results || [];
    const pickCert = (code: string) => cr.find((r) => r.iso_3166_1 === code)?.rating || '';
    const cert = pickCert('ES') || pickCert('MX') || pickCert('US');
    if (cert) ageRating = normalizeCertification(cert);
  }

  const videosList = (raw.videos as { results?: TmdbVideo[] })?.results || [];
  const trailerUrl = pickTrailerUrl(videosList);

  const dateStr = String(raw.release_date || raw.first_air_date || '');
  const title = String(raw.title || raw.name || '').trim().slice(0, 160);
  const originalTitle = String(raw.original_title || raw.original_name || title).trim().slice(0, 160);

  return {
    tmdbId: Number(raw.id || tmdbId),
    mediaType,
    title,
    originalTitle,
    synopsis: String(raw.overview || '').trim().slice(0, 2000),
    year: parseYear(dateStr),
    rating: Math.round(Math.min(10, Math.max(0, Number(raw.vote_average || 0))) * 10) / 10,
    ageRating: ageRating.slice(0, 16),
    runtimeLabel: runtimeLabel.slice(0, 48),
    genres: genresArr,
    posterUrl: typeof raw.poster_path === 'string' && raw.poster_path ? `${TMDB_IMG_POSTER}${raw.poster_path}` : '',
    backdropUrl:
      typeof raw.backdrop_path === 'string' && raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}` : '',
    trailerUrl: trailerUrl.slice(0, 1000),
  };
}

function sendTmdbError(res: Response, err: unknown): void {
  const msg = err instanceof Error ? err.message : 'UNKNOWN';
  if (msg === 'TMDB_NOT_CONFIGURED') {
    res.status(503).json({
      error: 'TMDB_API_KEY no está configurada. Agrégala en Secrets de AI Studio (o variables de entorno en Netlify).',
      code: 'TMDB_NOT_CONFIGURED',
    });
    return;
  }
  if (msg === 'TMDB_INVALID_KEY') {
    res.status(401).json({
      error: 'La clave TMDB_API_KEY fue rechazada por TMDB. Comprueba que tu clave v3 o token Bearer v4 sea correcto.',
      code: 'TMDB_INVALID_KEY',
    });
    return;
  }
  res.status(502).json({ error: 'No se pudo consultar TMDB en este momento.' });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/tmdb/status', requireAdmin, (_req, res) => {
    const cred = getTmdbCredential();
    res.json({ configured: cred.mode !== 'none', authMode: cred.mode });
  });

  app.get('/api/tmdb/search', requireAdmin, async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 150);
    const typeParam = String(req.query.type || 'multi');
    if (!q) {
      res.json({ results: [] });
      return;
    }
    const endpoint =
      typeParam === 'movie'
        ? '/search/movie'
        : typeParam === 'series' || typeParam === 'tv'
          ? '/search/tv'
          : '/search/multi';
    const forced: 'movie' | 'series' | undefined =
      typeParam === 'movie' ? 'movie' : typeParam === 'series' || typeParam === 'tv' ? 'series' : undefined;

    try {
      const data = await tmdbGet<{ results?: TmdbSearchItemRaw[] }>(endpoint, {
        query: q,
        language: 'es-ES',
        include_adult: 'false',
        page: '1',
      });
      const results = (data.results || [])
        .filter((item) => forced || item.media_type === 'movie' || item.media_type === 'tv')
        .slice(0, 16)
        .map((item) => mapSummary(item, forced));
      res.json({ results });
    } catch (err) {
      sendTmdbError(res, err);
    }
  });

  app.get('/api/tmdb/trending', requireAdmin, async (req, res) => {
    const typeParam = String(req.query.type || 'all');
    const kind = typeParam === 'movie' ? 'movie' : typeParam === 'series' || typeParam === 'tv' ? 'tv' : 'all';
    const forced: 'movie' | 'series' | undefined =
      kind === 'movie' ? 'movie' : kind === 'tv' ? 'series' : undefined;

    try {
      const data = await tmdbGet<{ results?: TmdbSearchItemRaw[] }>(`/trending/${kind}/week`, {
        language: 'es-ES',
      });
      const results = (data.results || [])
        .filter((item) => forced || item.media_type === 'movie' || item.media_type === 'tv')
        .slice(0, 18)
        .map((item) => mapSummary(item, forced));
      res.json({ results });
    } catch (err) {
      sendTmdbError(res, err);
    }
  });

  app.get('/api/tmdb/details/:mediaType/:tmdbId', requireAdmin, async (req, res) => {
    const mediaParam = String(req.params.mediaType || '');
    const idParam = String(req.params.tmdbId || '');
    if (mediaParam !== 'movie' && mediaParam !== 'series' && mediaParam !== 'tv') {
      res.status(400).json({ error: 'Tipo de contenido inválido.' });
      return;
    }
    if (!/^\d{1,9}$/.test(idParam)) {
      res.status(400).json({ error: 'ID de TMDB inválido.' });
      return;
    }
    const mediaType: 'movie' | 'series' = mediaParam === 'movie' ? 'movie' : 'series';
    try {
      const detail = await fetchFullDetails(mediaType, Number.parseInt(idParam, 10));
      res.json(detail);
    } catch (err) {
      sendTmdbError(res, err);
    }
  });

  app.post('/api/tmdb/batch-match', requireAdmin, async (req, res) => {
    const body = req.body as { items?: Array<{ query?: unknown; hint?: unknown }> };
    if (!Array.isArray(body?.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Envía al menos un título para buscar.' });
      return;
    }
    if (body.items.length > 15) {
      res.status(400).json({ error: 'Máximo 15 títulos por petición de lote.' });
      return;
    }

    const cred = getTmdbCredential();
    if (cred.mode === 'none') {
      sendTmdbError(res, new Error('TMDB_NOT_CONFIGURED'));
      return;
    }

    try {
      const matches = await Promise.all(
        body.items.map(async (entry) => {
          const query = String(entry?.query || '').trim().slice(0, 150);
          const hintRaw = String(entry?.hint || 'auto');
          const hint: 'auto' | 'movie' | 'series' =
            hintRaw === 'movie' ? 'movie' : hintRaw === 'series' ? 'series' : 'auto';
          if (!query) return { query, found: false, detail: null };

          const endpoint =
            hint === 'movie' ? '/search/movie' : hint === 'series' ? '/search/tv' : '/search/multi';
          const forced: 'movie' | 'series' | undefined = hint === 'auto' ? undefined : hint;

          try {
            const searchRes = await tmdbGet<{ results?: TmdbSearchItemRaw[] }>(endpoint, {
              query,
              language: 'es-ES',
              include_adult: 'false',
              page: '1',
            });
            const hit = (searchRes.results || []).find(
              (r) => forced || r.media_type === 'movie' || r.media_type === 'tv',
            );
            if (!hit?.id) {
              return { query, found: false, detail: null };
            }
            const resolvedType: 'movie' | 'series' =
              forced || (hit.media_type === 'tv' ? 'series' : 'movie');
            const detail = await fetchFullDetails(resolvedType, Number(hit.id));
            return { query, found: true, detail };
          } catch (innerErr) {
            const msg = innerErr instanceof Error ? innerErr.message : '';
            if (msg === 'TMDB_INVALID_KEY') throw innerErr;
            return { query, found: false, detail: null };
          }
        }),
      );
      res.json({ matches });
    } catch (err) {
      sendTmdbError(res, err);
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
