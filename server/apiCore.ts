import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import {
  DEFAULT_SETTINGS,
  LIMITS,
  makeSafeDocId,
  sanitizeHexColor,
  sanitizeUrlOrEmpty,
  type AccentPalette,
  type AccentTone,
  type ButtonShape,
  type CardDensity,
  type CardShape,
  type DefaultPlaybackMode,
  type GlobalSettings,
  type HeroStyle,
  type MediaType,
  type PlaybackMode,
  type RowCardStyle,
  type SurfaceTheme,
  type TitleFormInput,
  type TitleRecord,
  type TitleStatus,
} from '../src/types';
import { SAMPLE_CATALOG_ENTRIES } from '../src/data/sampleCatalog';

export interface AdminAuthState {
  pinHash: string | null;
  pinVersion: number;
}

export interface StorageAdapter {
  getTitles(): Promise<TitleRecord[]>;
  saveTitles(titles: TitleRecord[]): Promise<void>;
  getSettings(): Promise<GlobalSettings>;
  saveSettings(settings: GlobalSettings): Promise<void>;
  getAuthState(): Promise<AdminAuthState>;
  saveAuthState(state: AdminAuthState): Promise<void>;
  claimPinAtomic(pinHash: string): Promise<boolean>;
  getSessionSecret(): Promise<Uint8Array>;
}

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

const PIN_MIN_LEN = 4;
const PIN_MAX_LEN = 64;
const MAX_CATALOG_ITEMS = 500;

// In-memory brute-force protection for PIN attempts
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 10;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): { allowed: boolean; retryMin: number } {
  const now = Date.now();
  const entry = failedAttempts.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    failedAttempts.delete(clientKey);
    return { allowed: true, retryMin: 0 };
  }
  if (entry.count >= RATE_MAX_FAILS) {
    return { allowed: false, retryMin: Math.max(1, Math.ceil((entry.resetAt - now) / 60000)) };
  }
  return { allowed: true, retryMin: 0 };
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    failedAttempts.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(clientKey: string): void {
  failedAttempts.delete(clientKey);
}

// ─── PIN Hashing & Verification ──────────────────────────────────────────────

function getEnvAdminPin(): string {
  return (process.env.ADMIN_PIN || '').trim();
}

function hashPin(pin: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyScryptPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;
  try {
    const actual = scryptSync(pin, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a, 'utf8').digest();
  const hb = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(ha, hb);
}

function validatePinFormat(raw: unknown): string | null {
  if (typeof raw !== 'string') return 'Introduce un PIN válido.';
  const pin = raw.trim();
  if (pin.length < PIN_MIN_LEN) {
    return `El PIN debe tener al menos ${PIN_MIN_LEN} caracteres.`;
  }
  if (pin.length > PIN_MAX_LEN) {
    return `El PIN no puede superar ${PIN_MAX_LEN} caracteres.`;
  }
  return null;
}

async function issueAdminToken(storage: StorageAdapter, pinVersion: number): Promise<string> {
  const secret = await storage.getSessionSecret();
  return new SignJWT({ role: 'admin', pv: pinVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('cinepulse')
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(secret);
}

async function verifyAdminRequest(
  req: Request,
  storage: StorageAdapter,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Introduce tu PIN de administrador para continuar.' };
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    return { ok: false, status: 401, error: 'Sesión inválida.' };
  }
  try {
    const secret = await storage.getSessionSecret();
    const { payload } = await jwtVerify(token, secret, { issuer: 'cinepulse' });
    if (payload.role !== 'admin') {
      return { ok: false, status: 403, error: 'Sin permisos de administrador.' };
    }
    const envPin = getEnvAdminPin();
    if (!envPin) {
      const authState = await storage.getAuthState();
      if (!authState.pinHash || Number(payload.pv) !== authState.pinVersion) {
        return { ok: false, status: 401, error: 'Tu sesión expiró. Vuelve a introducir el PIN.' };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 401, error: 'Tu sesión expiró. Vuelve a introducir el PIN.' };
  }
}

// ─── Data Normalization ──────────────────────────────────────────────────────

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampNum(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

function sanitizeGenres(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((g) => String(g || '').trim().slice(0, LIMITS.genreMaxLen))
        .filter((g) => g.length > 0),
    ),
  ).slice(0, LIMITS.genresMaxCount);
}

function normalizeTitleInput(raw: Partial<TitleFormInput>): TitleFormInput {
  const mediaType: MediaType = raw.mediaType === 'series' ? 'series' : 'movie';
  const playbackMode: PlaybackMode = ['default', 'native', 'embed', 'external'].includes(
    String(raw.playbackMode),
  )
    ? (raw.playbackMode as PlaybackMode)
    : 'default';
  const status: TitleStatus = raw.status === 'draft' ? 'draft' : 'published';
  const accentTone: AccentTone = ['slate', 'emerald', 'crimson', 'amber'].includes(
    String(raw.accentTone),
  )
    ? (raw.accentTone as AccentTone)
    : 'slate';
  const title = String(raw.title || '').trim().slice(0, LIMITS.titleMax) || 'Sin título';
  const watchLabel = String(raw.watchLabel || '').trim().slice(0, LIMITS.watchLabelMax) || 'Ver ahora';

  return {
    title,
    originalTitle: String(raw.originalTitle || title).trim().slice(0, LIMITS.originalTitleMax),
    mediaType,
    synopsis: String(raw.synopsis || '').trim().slice(0, LIMITS.synopsisMax),
    year: clampInt(Number(raw.year) || new Date().getFullYear(), LIMITS.yearMin, LIMITS.yearMax),
    rating: clampNum(Number(raw.rating) || 0, 0, 10),
    ageRating: String(raw.ageRating || '+12').trim().slice(0, LIMITS.ageRatingMax),
    runtimeLabel: String(raw.runtimeLabel || '').trim().slice(0, LIMITS.runtimeMax),
    genres: sanitizeGenres(raw.genres),
    posterUrl: sanitizeUrlOrEmpty(String(raw.posterUrl || '')),
    backdropUrl: sanitizeUrlOrEmpty(String(raw.backdropUrl || '')),
    trailerUrl: sanitizeUrlOrEmpty(String(raw.trailerUrl || '')),
    watchUrl: sanitizeUrlOrEmpty(String(raw.watchUrl || '')),
    watchLabel,
    serverName: String(raw.serverName || '').trim().slice(0, LIMITS.serverNameMax),
    playbackMode,
    status,
    featuredHero: Boolean(raw.featuredHero),
    isTrending: Boolean(raw.isTrending),
    isNewRelease: Boolean(raw.isNewRelease),
    isOriginal: Boolean(raw.isOriginal),
    isForYou: Boolean(raw.isForYou),
    isHiddenGem: Boolean(raw.isHiddenGem),
    isShortWatch: Boolean(raw.isShortWatch),
    isDailyPick: Boolean(raw.isDailyPick),
    top10Rank: clampInt(Number(raw.top10Rank) || 0, 0, 10),
    tmdbId: clampInt(Number(raw.tmdbId) || 0, 0, 999999999),
    accentTone,
  };
}

function normalizeStoredTitle(t: TitleRecord): TitleRecord {
  return {
    ...t,
    isForYou: Boolean(t.isForYou),
    isHiddenGem: Boolean(t.isHiddenGem),
    isShortWatch: Boolean(t.isShortWatch),
    isDailyPick: Boolean(t.isDailyPick),
  };
}

function normalizeSettingsInput(raw: Partial<GlobalSettings>): GlobalSettings {
  const validPalettes: AccentPalette[] = [
    'emerald',
    'crimson',
    'amber',
    'violet',
    'cyan',
    'magenta',
    'gold',
    'custom',
  ];
  const accentPalette: AccentPalette = validPalettes.includes(raw.accentPalette as AccentPalette)
    ? (raw.accentPalette as AccentPalette)
    : 'emerald';

  const validSurfaces: SurfaceTheme[] = ['obsidian', 'midnight', 'graphite', 'burgundy'];
  const surfaceTheme: SurfaceTheme = validSurfaces.includes(raw.surfaceTheme as SurfaceTheme)
    ? (raw.surfaceTheme as SurfaceTheme)
    : 'obsidian';

  const validCardShapes: CardShape[] = ['sharp', 'rounded', 'soft'];
  const cardShape: CardShape = validCardShapes.includes(raw.cardShape as CardShape)
    ? (raw.cardShape as CardShape)
    : 'rounded';

  const validBtnShapes: ButtonShape[] = ['square', 'rounded', 'pill'];
  const buttonShape: ButtonShape = validBtnShapes.includes(raw.buttonShape as ButtonShape)
    ? (raw.buttonShape as ButtonShape)
    : 'rounded';

  const heroStyle: HeroStyle = raw.heroStyle === 'framed' ? 'framed' : 'full';
  const rowCardStyle: RowCardStyle = ['poster', 'backdrop', 'mixed'].includes(String(raw.rowCardStyle))
    ? (raw.rowCardStyle as RowCardStyle)
    : 'mixed';
  const cardDensity: CardDensity = raw.cardDensity === 'large' ? 'large' : 'compact';

  const defaultPlaybackMode: DefaultPlaybackMode = ['native', 'embed', 'external'].includes(
    String(raw.defaultPlaybackMode),
  )
    ? (raw.defaultPlaybackMode as DefaultPlaybackMode)
    : 'external';

  const rawDailyId = String(raw.dailyPickTitleId || '').trim();
  const dailyPickTitleId =
    rawDailyId && LIMITS.idPattern.test(rawDailyId) ? rawDailyId.slice(0, LIMITS.idMax) : '';

  const labelOr = (val: unknown, fallback: string) =>
    (String(val ?? '').trim() || fallback).slice(0, LIMITS.sectionLabelMax);

  return {
    appName: (String(raw.appName || '').trim() || DEFAULT_SETTINGS.appName).slice(0, LIMITS.appNameMax),
    subtitle: String(raw.subtitle ?? DEFAULT_SETTINGS.subtitle).trim().slice(0, LIMITS.subtitleMax),
    announcementText: String(raw.announcementText || '').trim().slice(0, LIMITS.announcementMax),
    announcementEnabled: Boolean(raw.announcementEnabled),
    accentPalette,
    customAccentHex: sanitizeHexColor(String(raw.customAccentHex || DEFAULT_SETTINGS.customAccentHex)),
    surfaceTheme,
    cardShape,
    buttonShape,
    heroStyle,
    rowCardStyle,
    cardDensity,
    defaultPlaybackMode,
    showContinueWatching: raw.showContinueWatching !== false,
    showForYou: raw.showForYou !== false,
    showHiddenGems: raw.showHiddenGems !== false,
    showRandomNew: raw.showRandomNew !== false,
    showShortWatch: raw.showShortWatch !== false,
    showDailyPick: raw.showDailyPick !== false,
    showExtraDiscovery: raw.showExtraDiscovery !== false,
    showTrending: Boolean(raw.showTrending),
    showNewReleases: Boolean(raw.showNewReleases),
    showTop10: Boolean(raw.showTop10),
    showOriginals: Boolean(raw.showOriginals),
    labelForYou: labelOr(raw.labelForYou, DEFAULT_SETTINGS.labelForYou),
    labelHiddenGems: labelOr(raw.labelHiddenGems, DEFAULT_SETTINGS.labelHiddenGems),
    labelRandomNew: labelOr(raw.labelRandomNew, DEFAULT_SETTINGS.labelRandomNew),
    labelShortWatch: labelOr(raw.labelShortWatch, DEFAULT_SETTINGS.labelShortWatch),
    labelDailyPick: labelOr(raw.labelDailyPick, DEFAULT_SETTINGS.labelDailyPick),
    dailyPickTitleId,
    dailyPickNote: String(raw.dailyPickNote || '').trim().slice(0, LIMITS.dailyPickNoteMax),
    maintenanceMode: Boolean(raw.maintenanceMode),
    maintenanceMessage: (
      String(raw.maintenanceMessage || '').trim() || DEFAULT_SETTINGS.maintenanceMessage
    ).slice(0, LIMITS.maintenanceMsgMax),
    updatedBy: 'admin',
    updatedAtMs: Date.now(),
  };
}

function sortTitles(list: TitleRecord[]): TitleRecord[] {
  return [...list]
    .map(normalizeStoredTitle)
    .sort((a, b) => (b.createdAtMs || b.updatedAtMs) - (a.createdAtMs || a.updatedAtMs));
}

// ─── TMDB Proxy Helpers ──────────────────────────────────────────────────────

function getTmdbCredential(): { key: string; mode: 'v4-bearer' | 'v3-key' | 'none' } {
  const raw = (process.env.TMDB_API_KEY || '').trim();
  if (!raw || raw === 'MY_TMDB_API_KEY') return { key: '', mode: 'none' };
  const looksLikeJwt = raw.split('.').length === 3 || raw.length > 64;
  return { key: raw, mode: looksLikeJwt ? 'v4-bearer' : 'v3-key' };
}

async function tmdbGet<T = unknown>(
  endpointPath: string,
  params: Record<string, string> = {},
): Promise<T> {
  const cred = getTmdbCredential();
  if (cred.mode === 'none') throw new Error('TMDB_NOT_CONFIGURED');
  const url = new URL(`${TMDB_BASE}${endpointPath}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cred.mode === 'v4-bearer') {
    headers.Authorization = `Bearer ${cred.key}`;
  } else {
    url.searchParams.set('api_key', cred.key);
  }
  const resp = await fetch(url.toString(), { headers, signal: AbortSignal.timeout(10000) });
  if (!resp.ok) {
    if (resp.status === 401) throw new Error('TMDB_INVALID_KEY');
    throw new Error(`TMDB_HTTP_${resp.status}`);
  }
  return (await resp.json()) as T;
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

function parseYear(dateStr?: string): number {
  const n = Number.parseInt(String(dateStr || '').slice(0, 4), 10);
  return n >= 1888 && n <= 2100 ? n : new Date().getFullYear();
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
    year: parseYear(item.release_date || item.first_air_date),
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
    const rd =
      (
        raw.release_dates as {
          results?: Array<{ iso_3166_1?: string; release_dates?: Array<{ certification?: string }> }>;
        }
      )?.results || [];
    const pickCert = (code: string) =>
      rd
        .find((r) => r.iso_3166_1 === code)
        ?.release_dates?.find((x) => x.certification && x.certification.trim())?.certification || '';
    const cert = pickCert('ES') || pickCert('MX') || pickCert('US');
    if (cert) ageRating = normalizeCertification(cert);
  } else {
    const cr =
      (raw.content_ratings as { results?: Array<{ iso_3166_1?: string; rating?: string }> })
        ?.results || [];
    const pickCert = (code: string) => cr.find((r) => r.iso_3166_1 === code)?.rating || '';
    const cert = pickCert('ES') || pickCert('MX') || pickCert('US');
    if (cert) ageRating = normalizeCertification(cert);
  }

  const videosList = (raw.videos as { results?: TmdbVideo[] })?.results || [];
  const title = String(raw.title || raw.name || '').trim().slice(0, 160);
  const originalTitle = String(raw.original_title || raw.original_name || title).trim().slice(0, 160);

  return {
    tmdbId: Number(raw.id || tmdbId),
    mediaType,
    title,
    originalTitle,
    synopsis: String(raw.overview || '').trim().slice(0, 2000),
    year: parseYear(String(raw.release_date || raw.first_air_date || '')),
    rating: Math.round(Math.min(10, Math.max(0, Number(raw.vote_average || 0))) * 10) / 10,
    ageRating: ageRating.slice(0, 16),
    runtimeLabel: runtimeLabel.slice(0, 48),
    genres: genresArr,
    posterUrl:
      typeof raw.poster_path === 'string' && raw.poster_path
        ? `${TMDB_IMG_POSTER}${raw.poster_path}`
        : '',
    backdropUrl:
      typeof raw.backdrop_path === 'string' && raw.backdrop_path
        ? `${TMDB_IMG_BACKDROP}${raw.backdrop_path}`
        : '',
    trailerUrl: pickTrailerUrl(videosList).slice(0, 1000),
  };
}

// ─── Response Helpers ────────────────────────────────────────────────────────

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function tmdbErrorRes(err: unknown): Response {
  const msg = err instanceof Error ? err.message : 'UNKNOWN';
  if (msg === 'TMDB_NOT_CONFIGURED') {
    return jsonRes(503, {
      error:
        'TMDB_API_KEY no está configurada. Agrégala en Secrets de AI Studio o en Environment variables de Netlify.',
      code: 'TMDB_NOT_CONFIGURED',
    });
  }
  if (msg === 'TMDB_INVALID_KEY') {
    return jsonRes(401, {
      error:
        'La clave TMDB_API_KEY fue rechazada por TMDB. Comprueba que tu clave v3 o token Bearer v4 sea correcto.',
      code: 'TMDB_INVALID_KEY',
    });
  }
  return jsonRes(502, { error: 'No se pudo consultar TMDB en este momento.' });
}

async function readJsonBody<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    const text = await req.text();
    if (!text) return {} as T;
    if (text.length > 1024 * 1024) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

// ─── Unified Router ──────────────────────────────────────────────────────────

export async function handleApiRequest(
  req: Request,
  storage: StorageAdapter,
  clientIp = 'unknown',
): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();
  const pathname = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '/api')
    .replace(/\/+$/, '') || '/';

  // ── Public endpoints ───────────────────────────────────────────────────────
  if (pathname === '/api/health' && method === 'GET') {
    return jsonRes(200, { ok: true });
  }

  if (pathname === '/api/bootstrap' && method === 'GET') {
    const [allTitles, settings, authState] = await Promise.all([
      storage.getTitles(),
      storage.getSettings(),
      storage.getAuthState(),
    ]);
    const envManaged = getEnvAdminPin().length > 0;
    const pinConfigured = envManaged || Boolean(authState.pinHash);
    const published = sortTitles(allTitles.filter((t) => t.status === 'published'));
    return jsonRes(200, {
      settings,
      titles: published,
      auth: { pinConfigured, envManaged },
    });
  }

  // One-time first-run PIN setup (locks atomically once claimed or when ADMIN_PIN is configured)
  if (pathname === '/api/admin/claim-pin' && method === 'POST') {
    if (getEnvAdminPin().length > 0) {
      return jsonRes(409, {
        error: 'El PIN ya está configurado mediante la variable de entorno ADMIN_PIN.',
      });
    }
    const body = await readJsonBody<{ pin?: unknown; confirmPin?: unknown }>(req);
    if (!body) return jsonRes(400, { error: 'Cuerpo de solicitud inválido.' });

    const fmtErr = validatePinFormat(body.pin);
    if (fmtErr) return jsonRes(400, { error: fmtErr });

    const pin = String(body.pin).trim();
    const confirmPin = String(body.confirmPin ?? '').trim();
    if (confirmPin !== pin) {
      return jsonRes(400, { error: 'Los dos PIN no coinciden.' });
    }

    const hashed = hashPin(pin);
    const claimed = await storage.claimPinAtomic(hashed);
    if (!claimed) {
      return jsonRes(409, { error: 'Ya existe un PIN de administrador configurado. Inicia sesión con él.' });
    }

    const token = await issueAdminToken(storage, 1);
    clearFailedAttempts(clientIp);
    return jsonRes(201, { token, envManaged: false });
  }

  // Admin PIN login
  if (pathname === '/api/admin/login' && method === 'POST') {
    const limitCheck = checkRateLimit(clientIp);
    if (!limitCheck.allowed) {
      return jsonRes(429, {
        error: `Demasiados intentos fallidos. Espera ${limitCheck.retryMin} min antes de volver a probar.`,
      });
    }

    const body = await readJsonBody<{ pin?: unknown }>(req);
    if (!body || typeof body.pin !== 'string' || !body.pin.trim()) {
      return jsonRes(400, { error: 'Introduce tu PIN de administrador.' });
    }
    const pin = body.pin.trim();
    const envPin = getEnvAdminPin();

    if (envPin.length > 0) {
      if (!constantTimeStringEqual(pin, envPin)) {
        recordFailedAttempt(clientIp);
        return jsonRes(401, { error: 'PIN incorrecto.' });
      }
      clearFailedAttempts(clientIp);
      const token = await issueAdminToken(storage, 0);
      return jsonRes(200, { token, envManaged: true });
    }

    const authState = await storage.getAuthState();
    if (!authState.pinHash) {
      return jsonRes(409, {
        error: 'Todavía no hay ningún PIN creado. Configura tu PIN primero.',
        code: 'PIN_NOT_SETUP',
      });
    }

    if (!verifyScryptPin(pin, authState.pinHash)) {
      recordFailedAttempt(clientIp);
      return jsonRes(401, { error: 'PIN incorrecto.' });
    }

    clearFailedAttempts(clientIp);
    const token = await issueAdminToken(storage, authState.pinVersion);
    return jsonRes(200, { token, envManaged: false });
  }

  // ── Protected admin routes ─────────────────────────────────────────────────
  const gate = await verifyAdminRequest(req, storage);
  if (!gate.ok) {
    return jsonRes(gate.status, { error: gate.error });
  }

  // Change PIN (only when not overridden by ADMIN_PIN env var)
  if (pathname === '/api/admin/change-pin' && method === 'POST') {
    if (getEnvAdminPin().length > 0) {
      return jsonRes(409, {
        error: 'El PIN está gestionado por la variable de entorno ADMIN_PIN. Cámbialo desde Netlify o AI Studio Secrets.',
      });
    }
    const body = await readJsonBody<{ currentPin?: unknown; newPin?: unknown; confirmPin?: unknown }>(req);
    if (!body) return jsonRes(400, { error: 'Solicitud inválida.' });

    const authState = await storage.getAuthState();
    if (!authState.pinHash || !verifyScryptPin(String(body.currentPin || '').trim(), authState.pinHash)) {
      return jsonRes(401, { error: 'El PIN actual no es correcto.' });
    }

    const fmtErr = validatePinFormat(body.newPin);
    if (fmtErr) return jsonRes(400, { error: fmtErr });

    const newPin = String(body.newPin).trim();
    if (newPin !== String(body.confirmPin ?? '').trim()) {
      return jsonRes(400, { error: 'El nuevo PIN y su confirmación no coinciden.' });
    }

    const nextVersion = authState.pinVersion + 1;
    await storage.saveAuthState({ pinHash: hashPin(newPin), pinVersion: nextVersion });
    const token = await issueAdminToken(storage, nextVersion);
    return jsonRes(200, { token });
  }

  // Admin catalog read (includes drafts)
  if (pathname === '/api/admin/titles' && method === 'GET') {
    const [titles, settings] = await Promise.all([storage.getTitles(), storage.getSettings()]);
    return jsonRes(200, { titles: sortTitles(titles), settings });
  }

  // Create single title
  if (pathname === '/api/admin/titles' && method === 'POST') {
    const body = await readJsonBody<Partial<TitleFormInput>>(req);
    if (!body || !String(body.title || '').trim()) {
      return jsonRes(400, { error: 'El título es obligatorio.' });
    }
    const existing = await storage.getTitles();
    if (existing.length >= MAX_CATALOG_ITEMS) {
      return jsonRes(400, { error: `Límite máximo de ${MAX_CATALOG_ITEMS} títulos alcanzado.` });
    }
    const clean = normalizeTitleInput(body);
    const now = Date.now();
    const record: TitleRecord = {
      id: makeSafeDocId('title', clean.title),
      ...clean,
      createdBy: 'admin',
      createdAtMs: now,
      updatedAtMs: now,
    };
    const next = sortTitles([record, ...existing]);
    await storage.saveTitles(next);
    return jsonRes(201, { title: record, titles: next });
  }

  // Batch create (from TMDB)
  if (pathname === '/api/admin/titles/batch' && method === 'POST') {
    const body = await readJsonBody<{ items?: Array<Partial<TitleFormInput>> }>(req);
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonRes(400, { error: 'Envía al menos un título para importar.' });
    }
    if (body.items.length > LIMITS.batchMaxLines) {
      return jsonRes(400, { error: `Máximo ${LIMITS.batchMaxLines} títulos por lote.` });
    }
    const existing = await storage.getTitles();
    if (existing.length + body.items.length > MAX_CATALOG_ITEMS) {
      return jsonRes(400, { error: `Supera el límite máximo de ${MAX_CATALOG_ITEMS} títulos.` });
    }
    const now = Date.now();
    const created: TitleRecord[] = body.items.map((item, idx) => {
      const clean = normalizeTitleInput(item);
      return {
        id: makeSafeDocId('tmdb', clean.title),
        ...clean,
        createdBy: 'admin',
        createdAtMs: now + idx,
        updatedAtMs: now + idx,
      };
    });
    const next = sortTitles([...created, ...existing]);
    await storage.saveTitles(next);
    return jsonRes(201, { created: created.length, titles: next });
  }

  // Seed 8 sample titles (idempotent by fixed sample IDs)
  if (pathname === '/api/admin/titles/seed' && method === 'POST') {
    const existing = await storage.getTitles();
    const existingIds = new Set(existing.map((t) => t.id));
    const now = Date.now();
    const toAdd: TitleRecord[] = [];
    SAMPLE_CATALOG_ENTRIES.forEach((entry, idx) => {
      if (existingIds.has(entry.id)) return;
      toAdd.push({
        id: entry.id,
        ...normalizeTitleInput(entry.data),
        createdBy: 'admin',
        createdAtMs: now - idx * 1000,
        updatedAtMs: now - idx * 1000,
      });
    });
    const next = toAdd.length > 0 ? sortTitles([...toAdd, ...existing]) : sortTitles(existing);
    if (toAdd.length > 0) {
      await storage.saveTitles(next);
    }
    return jsonRes(200, { added: toAdd.length, titles: next });
  }

  // Import JSON backup
  if (pathname === '/api/admin/import-backup' && method === 'POST') {
    const body = await readJsonBody<{
      titles?: Array<Partial<TitleRecord>>;
      settings?: Partial<GlobalSettings>;
      replace?: boolean;
    }>(req);
    if (!body || !Array.isArray(body.titles)) {
      return jsonRes(400, { error: 'Archivo de respaldo inválido: falta la lista de títulos.' });
    }
    const incoming = body.titles.slice(0, MAX_CATALOG_ITEMS);
    const existing = body.replace ? [] : await storage.getTitles();
    const byId = new Map<string, TitleRecord>(existing.map((t) => [t.id, t]));
    const now = Date.now();
    let count = 0;

    for (const raw of incoming) {
      if (!raw || !String(raw.title || '').trim()) continue;
      const rawId = typeof raw.id === 'string' && LIMITS.idPattern.test(raw.id) && raw.id.length <= LIMITS.idMax
        ? raw.id
        : makeSafeDocId('imp', String(raw.title));
      const clean = normalizeTitleInput(raw);
      byId.set(rawId, {
        id: rawId,
        ...clean,
        createdBy: 'admin',
        createdAtMs: typeof raw.createdAtMs === 'number' && raw.createdAtMs > 0 ? raw.createdAtMs : now,
        updatedAtMs: now,
      });
      count += 1;
      if (byId.size >= MAX_CATALOG_ITEMS) break;
    }

    const nextTitles = sortTitles(Array.from(byId.values()));
    await storage.saveTitles(nextTitles);

    let nextSettings = await storage.getSettings();
    if (body.settings && typeof body.settings === 'object') {
      nextSettings = normalizeSettingsInput(body.settings);
      await storage.saveSettings(nextSettings);
    }

    return jsonRes(200, { imported: count, titles: nextTitles, settings: nextSettings });
  }

  // Bulk patch selected titles (status, home sections, or playbackMode)
  if (pathname === '/api/admin/titles/bulk-patch' && method === 'POST') {
    const body = await readJsonBody<{
      ids?: unknown;
      patch?: {
        status?: unknown;
        playbackMode?: unknown;
        featuredHero?: unknown;
        isForYou?: unknown;
        isHiddenGem?: unknown;
        isShortWatch?: unknown;
        isDailyPick?: unknown;
        isTrending?: unknown;
        isNewRelease?: unknown;
      };
    }>(req);
    if (!body || !Array.isArray(body.ids) || !body.patch || typeof body.patch !== 'object') {
      return jsonRes(400, { error: 'Solicitud de edición múltiple inválida.' });
    }
    const idSet = new Set(
      body.ids
        .map((x) => String(x || '').trim())
        .filter((x) => x.length > 0 && LIMITS.idPattern.test(x)),
    );
    if (idSet.size === 0) {
      return jsonRes(400, { error: 'Selecciona al menos un título.' });
    }
    const patch = body.patch;
    const existing = await storage.getTitles();
    const now = Date.now();
    let updatedCount = 0;

    const next = sortTitles(
      existing.map((item) => {
        if (!idSet.has(item.id)) return item;
        updatedCount += 1;
        const nextItem: TitleRecord = { ...item, updatedAtMs: now };
        if (patch.status === 'published' || patch.status === 'draft') {
          nextItem.status = patch.status;
        }
        if (
          typeof patch.playbackMode === 'string' &&
          ['default', 'native', 'embed', 'external'].includes(patch.playbackMode)
        ) {
          nextItem.playbackMode = patch.playbackMode as PlaybackMode;
        }
        if (typeof patch.featuredHero === 'boolean') nextItem.featuredHero = patch.featuredHero;
        if (typeof patch.isForYou === 'boolean') nextItem.isForYou = patch.isForYou;
        if (typeof patch.isHiddenGem === 'boolean') nextItem.isHiddenGem = patch.isHiddenGem;
        if (typeof patch.isShortWatch === 'boolean') nextItem.isShortWatch = patch.isShortWatch;
        if (typeof patch.isDailyPick === 'boolean') nextItem.isDailyPick = patch.isDailyPick;
        if (typeof patch.isTrending === 'boolean') nextItem.isTrending = patch.isTrending;
        if (typeof patch.isNewRelease === 'boolean') nextItem.isNewRelease = patch.isNewRelease;
        return nextItem;
      }),
    );

    await storage.saveTitles(next);
    return jsonRes(200, { updated: updatedCount, titles: next });
  }

  // Single title operations: /api/admin/titles/:id(/link|/status)?
  const titleSubMatch = pathname.match(/^\/api\/admin\/titles\/([a-zA-Z0-9_-]{1,128})(?:\/(link|status))?$/);
  if (titleSubMatch) {
    const id = titleSubMatch[1];
    const action = titleSubMatch[2];
    const existing = await storage.getTitles();
    const idx = existing.findIndex((t) => t.id === id);
    if (idx === -1) {
      return jsonRes(404, { error: 'Título no encontrado.' });
    }
    const current = existing[idx];

    if (!action && method === 'PUT') {
      const body = await readJsonBody<Partial<TitleFormInput>>(req);
      if (!body || !String(body.title || '').trim()) {
        return jsonRes(400, { error: 'El título es obligatorio.' });
      }
      const updated: TitleRecord = {
        ...current,
        ...normalizeTitleInput(body),
        id: current.id,
        createdBy: current.createdBy,
        createdAtMs: current.createdAtMs,
        updatedAtMs: Date.now(),
      };
      existing[idx] = updated;
      const next = sortTitles(existing);
      await storage.saveTitles(next);
      return jsonRes(200, { title: updated, titles: next });
    }

    if (action === 'link' && method === 'PATCH') {
      const body = await readJsonBody<{
        watchUrl?: unknown;
        watchLabel?: unknown;
        serverName?: unknown;
        playbackMode?: unknown;
      }>(req);
      if (!body) return jsonRes(400, { error: 'Datos inválidos.' });
      const playbackMode: PlaybackMode = ['default', 'native', 'embed', 'external'].includes(
        String(body.playbackMode),
      )
        ? (body.playbackMode as PlaybackMode)
        : current.playbackMode;
      const updated: TitleRecord = {
        ...current,
        watchUrl: sanitizeUrlOrEmpty(String(body.watchUrl ?? '')),
        watchLabel: (String(body.watchLabel ?? '').trim() || 'Ver ahora').slice(0, LIMITS.watchLabelMax),
        serverName: String(body.serverName ?? '').trim().slice(0, LIMITS.serverNameMax),
        playbackMode,
        updatedAtMs: Date.now(),
      };
      existing[idx] = updated;
      const next = sortTitles(existing);
      await storage.saveTitles(next);
      return jsonRes(200, { title: updated, titles: next });
    }

    if (action === 'status' && method === 'PATCH') {
      const body = await readJsonBody<{ status?: unknown }>(req);
      const nextStatus: TitleStatus = body?.status === 'draft' ? 'draft' : 'published';
      const updated: TitleRecord = {
        ...current,
        status: nextStatus,
        updatedAtMs: Date.now(),
      };
      existing[idx] = updated;
      const next = sortTitles(existing);
      await storage.saveTitles(next);
      return jsonRes(200, { title: updated, titles: next });
    }

    if (!action && method === 'DELETE') {
      const next = sortTitles(existing.filter((t) => t.id !== id));
      await storage.saveTitles(next);
      return jsonRes(200, { deleted: true, titles: next });
    }
  }

  // Save global settings
  if (pathname === '/api/admin/settings' && method === 'PUT') {
    const body = await readJsonBody<Partial<GlobalSettings>>(req);
    if (!body) return jsonRes(400, { error: 'Ajustes inválidos.' });
    const next = normalizeSettingsInput(body);
    await storage.saveSettings(next);
    return jsonRes(200, { settings: next });
  }

  // ── Protected TMDB proxy endpoints ─────────────────────────────────────────
  if (pathname === '/api/tmdb/status' && method === 'GET') {
    const cred = getTmdbCredential();
    return jsonRes(200, { configured: cred.mode !== 'none', authMode: cred.mode });
  }

  if (pathname === '/api/tmdb/search' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 150);
    const typeParam = url.searchParams.get('type') || 'multi';
    if (!q) return jsonRes(200, { results: [] });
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
      return jsonRes(200, { results });
    } catch (err) {
      return tmdbErrorRes(err);
    }
  }

  if (pathname === '/api/tmdb/trending' && method === 'GET') {
    const typeParam = url.searchParams.get('type') || 'all';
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
      return jsonRes(200, { results });
    } catch (err) {
      return tmdbErrorRes(err);
    }
  }

  const tmdbDetailMatch = pathname.match(/^\/api\/tmdb\/details\/(movie|series|tv)\/(\d{1,9})$/);
  if (tmdbDetailMatch && method === 'GET') {
    const mediaType: 'movie' | 'series' = tmdbDetailMatch[1] === 'movie' ? 'movie' : 'series';
    try {
      const detail = await fetchFullDetails(mediaType, Number.parseInt(tmdbDetailMatch[2], 10));
      return jsonRes(200, detail);
    } catch (err) {
      return tmdbErrorRes(err);
    }
  }

  if (pathname === '/api/tmdb/batch-match' && method === 'POST') {
    const body = await readJsonBody<{ items?: Array<{ query?: unknown; hint?: unknown }> }>(req);
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonRes(400, { error: 'Envía al menos un título para buscar.' });
    }
    if (body.items.length > 15) {
      return jsonRes(400, { error: 'Máximo 15 títulos por petición de lote.' });
    }
    if (getTmdbCredential().mode === 'none') {
      return tmdbErrorRes(new Error('TMDB_NOT_CONFIGURED'));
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
            if (!hit?.id) return { query, found: false, detail: null };
            const resolvedType: 'movie' | 'series' =
              forced || (hit.media_type === 'tv' ? 'series' : 'movie');
            const detail = await fetchFullDetails(resolvedType, Number(hit.id));
            return { query, found: true, detail };
          } catch (innerErr) {
            if (innerErr instanceof Error && innerErr.message === 'TMDB_INVALID_KEY') throw innerErr;
            return { query, found: false, detail: null };
          }
        }),
      );
      return jsonRes(200, { matches });
    } catch (err) {
      return tmdbErrorRes(err);
    }
  }

  return jsonRes(404, { error: 'Ruta de API no encontrada.' });
}
