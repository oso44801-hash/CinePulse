/**
 * Netlify Function proxy for /api/tmdb/* (configured via netlify.toml).
 * Keeps TMDB_API_KEY strictly server-side when deploying to Netlify.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseCfg from '../../firebase-applet-config.json';

const PRIMARY_ADMIN_EMAIL = 'sptifi944@gmail.com';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  headers: Record<string, string | undefined>;
  queryStringParameters?: Record<string, string | undefined>;
  body?: string | null;
}

function json(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  };
}

function getTmdbCredential(): { key: string; mode: 'v4-bearer' | 'v3-key' | 'none' } {
  const raw = (process.env.TMDB_API_KEY || '').trim();
  if (!raw || raw === 'MY_TMDB_API_KEY') return { key: '', mode: 'none' };
  const looksLikeJwt = raw.split('.').length === 3 || raw.length > 64;
  return { key: raw, mode: looksLikeJwt ? 'v4-bearer' : 'v3-key' };
}

async function verifyAdmin(authHeader: string): Promise<string | null> {
  if (!authHeader.startsWith('Bearer ')) return 'Se requiere iniciar sesión.';
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) return 'Token inválido.';
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${firebaseCfg.projectId}`,
      audience: firebaseCfg.projectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    if (!uid || payload.email_verified !== true) return 'Correo no verificado.';
    if (email === PRIMARY_ADMIN_EMAIL) return null;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) return 'Sin permisos.';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseCfg.projectId,
    )}/databases/${encodeURIComponent(
      firebaseCfg.firestoreDatabaseId,
    )}/documents/admins/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    return resp.status === 200 ? null : 'Solo administradores.';
  } catch {
    return 'Sesión expirada o no válida.';
  }
}

async function tmdbGet<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
  const cred = getTmdbCredential();
  if (cred.mode === 'none') throw new Error('TMDB_NOT_CONFIGURED');
  const url = new URL(`${TMDB_BASE}${endpoint}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cred.mode === 'v4-bearer') headers.Authorization = `Bearer ${cred.key}`;
  else url.searchParams.set('api_key', cred.key);
  const resp = await fetch(url.toString(), { headers });
  if (!resp.ok) throw new Error(resp.status === 401 ? 'TMDB_INVALID_KEY' : `TMDB_HTTP_${resp.status}`);
  return (await resp.json()) as T;
}

const GENRES: Record<number, string> = {
  28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia', 80: 'Crimen',
  99: 'Documental', 18: 'Drama', 10751: 'Familia', 14: 'Fantasía', 36: 'Historia',
  27: 'Terror', 10402: 'Música', 9648: 'Misterio', 10749: 'Romance',
  878: 'Ciencia ficción', 53: 'Suspense', 10752: 'Bélica', 37: 'Western',
  10759: 'Acción y Aventura', 10765: 'Ciencia ficción y Fantasía',
};

function parseYear(d?: string): number {
  const n = Number.parseInt(String(d || '').slice(0, 4), 10);
  return n >= 1888 && n <= 2100 ? n : new Date().getFullYear();
}

function mapSummary(item: Record<string, unknown>, forced?: 'movie' | 'series') {
  const mediaType: 'movie' | 'series' =
    forced || (item.media_type === 'tv' || (!item.title && Boolean(item.name)) ? 'series' : 'movie');
  const title = String(item.title || item.name || '').trim().slice(0, 160);
  const ids = Array.isArray(item.genre_ids) ? (item.genre_ids as number[]) : [];
  return {
    tmdbId: Number(item.id || 0),
    mediaType,
    title,
    originalTitle: String(item.original_title || item.original_name || title).trim().slice(0, 160),
    synopsis: String(item.overview || '').trim().slice(0, 2000),
    year: parseYear(String(item.release_date || item.first_air_date || '')),
    rating: Math.round(Math.min(10, Math.max(0, Number(item.vote_average || 0))) * 10) / 10,
    posterUrl: item.poster_path ? `${TMDB_IMG_POSTER}${String(item.poster_path)}` : '',
    backdropUrl: item.backdrop_path ? `${TMDB_IMG_BACKDROP}${String(item.backdrop_path)}` : '',
    genres: ids.map((id) => GENRES[id]).filter(Boolean).slice(0, 6),
  };
}

async function fetchDetail(mediaType: 'movie' | 'series', id: number) {
  const kind = mediaType === 'series' ? 'tv' : 'movie';
  const raw = await tmdbGet<Record<string, unknown>>(`/${kind}/${id}`, {
    language: 'es-ES',
    append_to_response: mediaType === 'series' ? 'videos,content_ratings' : 'videos,release_dates',
    include_video_language: 'es,en,null',
  });
  const mins = typeof raw.runtime === 'number' ? raw.runtime : 0;
  const seasons = typeof raw.number_of_seasons === 'number' ? raw.number_of_seasons : 0;
  const episodes = typeof raw.number_of_episodes === 'number' ? raw.number_of_episodes : 0;
  const runtimeLabel =
    mediaType === 'movie'
      ? mins > 0 ? `${Math.floor(mins / 60) ? `${Math.floor(mins / 60)} h ` : ''}${mins % 60 ? `${mins % 60} min` : ''}`.trim() : ''
      : seasons > 0 ? `${seasons} ${seasons === 1 ? 'temporada' : 'temporadas'}${episodes > 0 ? ` · ${episodes} ep.` : ''}` : '';
  const vids = ((raw.videos as { results?: Array<{ site?: string; type?: string; key?: string }> })?.results || []).filter(
    (v) => v.site === 'YouTube' && v.key && /^[a-zA-Z0-9_-]{6,20}$/.test(v.key),
  );
  const trailer = vids.find((v) => v.type === 'Trailer') || vids[0];
  const title = String(raw.title || raw.name || '').trim().slice(0, 160);
  return {
    tmdbId: Number(raw.id || id),
    mediaType,
    title,
    originalTitle: String(raw.original_title || raw.original_name || title).trim().slice(0, 160),
    synopsis: String(raw.overview || '').trim().slice(0, 2000),
    year: parseYear(String(raw.release_date || raw.first_air_date || '')),
    rating: Math.round(Math.min(10, Math.max(0, Number(raw.vote_average || 0))) * 10) / 10,
    ageRating: '+12',
    runtimeLabel: runtimeLabel.slice(0, 48),
    genres: Array.isArray(raw.genres)
      ? (raw.genres as Array<{ name?: string }>).map((g) => String(g.name || '').trim()).filter(Boolean).slice(0, 6)
      : [],
    posterUrl: raw.poster_path ? `${TMDB_IMG_POSTER}${String(raw.poster_path)}` : '',
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG_BACKDROP}${String(raw.backdrop_path)}` : '',
    trailerUrl: trailer?.key ? `https://www.youtube.com/watch?v=${trailer.key}` : '',
  };
}

export async function handler(event: NetlifyEvent) {
  const authErr = await verifyAdmin(event.headers.authorization || event.headers.Authorization || '');
  if (authErr) return json(authErr.includes('Solo') ? 403 : 401, { error: authErr });

  const subPath = event.path.replace(/^\/(\.netlify\/functions\/tmdb|api\/tmdb)/, '') || '/';
  const qs = event.queryStringParameters || {};

  try {
    if (subPath === '/status') {
      const cred = getTmdbCredential();
      return json(200, { configured: cred.mode !== 'none', authMode: cred.mode });
    }
    if (subPath === '/search') {
      const q = String(qs.q || '').trim().slice(0, 150);
      if (!q) return json(200, { results: [] });
      const t = String(qs.type || 'multi');
      const ep = t === 'movie' ? '/search/movie' : t === 'series' || t === 'tv' ? '/search/tv' : '/search/multi';
      const forced = t === 'movie' ? 'movie' : t === 'series' || t === 'tv' ? 'series' : undefined;
      const data = await tmdbGet<{ results?: Record<string, unknown>[] }>(ep, {
        query: q, language: 'es-ES', include_adult: 'false', page: '1',
      });
      return json(200, {
        results: (data.results || [])
          .filter((r) => forced || r.media_type === 'movie' || r.media_type === 'tv')
          .slice(0, 16)
          .map((r) => mapSummary(r, forced)),
      });
    }
    if (subPath === '/trending') {
      const t = String(qs.type || 'all');
      const kind = t === 'movie' ? 'movie' : t === 'series' || t === 'tv' ? 'tv' : 'all';
      const forced = kind === 'movie' ? 'movie' : kind === 'tv' ? 'series' : undefined;
      const data = await tmdbGet<{ results?: Record<string, unknown>[] }>(`/trending/${kind}/week`, { language: 'es-ES' });
      return json(200, {
        results: (data.results || [])
          .filter((r) => forced || r.media_type === 'movie' || r.media_type === 'tv')
          .slice(0, 18)
          .map((r) => mapSummary(r, forced)),
      });
    }
    const detailMatch = subPath.match(/^\/details\/(movie|series|tv)\/(\d{1,9})$/);
    if (detailMatch) {
      const mt = detailMatch[1] === 'movie' ? 'movie' : 'series';
      return json(200, await fetchDetail(mt, Number.parseInt(detailMatch[2], 10)));
    }
    if (subPath === '/batch-match' && event.httpMethod === 'POST') {
      const parsed = JSON.parse(event.body || '{}') as { items?: Array<{ query?: unknown; hint?: unknown }> };
      const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 15) : [];
      const matches = await Promise.all(
        items.map(async (it) => {
          const query = String(it?.query || '').trim().slice(0, 150);
          const h = it?.hint === 'movie' ? 'movie' : it?.hint === 'series' ? 'series' : 'auto';
          if (!query) return { query, found: false, detail: null };
          const ep = h === 'movie' ? '/search/movie' : h === 'series' ? '/search/tv' : '/search/multi';
          const forced = h === 'auto' ? undefined : h;
          const res = await tmdbGet<{ results?: Record<string, unknown>[] }>(ep, {
            query, language: 'es-ES', include_adult: 'false', page: '1',
          });
          const hit = (res.results || []).find((r) => forced || r.media_type === 'movie' || r.media_type === 'tv');
          if (!hit?.id) return { query, found: false, detail: null };
          const mt = forced || (hit.media_type === 'tv' ? 'series' : 'movie');
          return { query, found: true, detail: await fetchDetail(mt, Number(hit.id)) };
        }),
      );
      return json(200, { matches });
    }
    return json(404, { error: 'Ruta no encontrada.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'TMDB_NOT_CONFIGURED') return json(503, { error: 'Falta TMDB_API_KEY en Netlify.', code: msg });
    if (msg === 'TMDB_INVALID_KEY') return json(401, { error: 'TMDB_API_KEY inválida.', code: msg });
    return json(502, { error: 'Error consultando TMDB.' });
  }
}
