export type MediaType = 'movie' | 'series';
export type PlaybackMode = 'default' | 'native' | 'embed' | 'external';
export type DefaultPlaybackMode = 'native' | 'embed' | 'external';
export type TitleStatus = 'published' | 'draft';
export type AccentPalette = 'emerald' | 'crimson' | 'amber';
export type AccentTone = 'slate' | 'emerald' | 'crimson' | 'amber';
export type AppTab = 'home' | 'explore' | 'mylist' | 'admin';

export const PRIMARY_ADMIN_EMAIL = 'sptifi944@gmail.com';

/**
 * Verbatim validation limits synchronized with firebase-blueprint.json & firestore.rules.
 */
export const LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  titleMax: 160,
  originalTitleMax: 160,
  synopsisMax: 2000,
  yearMin: 1888,
  yearMax: 2100,
  ageRatingMax: 16,
  runtimeMax: 48,
  genresMaxCount: 8,
  genreMaxLen: 40,
  urlMax: 1000,
  watchLabelMax: 48,
  serverNameMax: 64,
  appNameMax: 60,
  subtitleMax: 140,
  announcementMax: 280,
  maintenanceMsgMax: 300,
  adminLabelMax: 80,
  adminEmailMax: 160,
  displayNameMax: 100,
  batchMaxLines: 80,
} as const;

export const LOCAL_ASSET_PATTERN = /^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
export const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/;

export interface TitleRecord {
  id: string;
  title: string;
  originalTitle: string;
  mediaType: MediaType;
  synopsis: string;
  year: number;
  rating: number;
  ageRating: string;
  runtimeLabel: string;
  genres: string[];
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  watchUrl: string;
  watchLabel: string;
  serverName: string;
  playbackMode: PlaybackMode;
  status: TitleStatus;
  featuredHero: boolean;
  isTrending: boolean;
  isNewRelease: boolean;
  isOriginal: boolean;
  top10Rank: number;
  tmdbId: number;
  accentTone: AccentTone;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type TitleFormInput = Omit<TitleRecord, 'id' | 'createdBy' | 'createdAtMs' | 'updatedAtMs'>;

export interface GlobalSettings {
  appName: string;
  subtitle: string;
  announcementText: string;
  announcementEnabled: boolean;
  accentPalette: AccentPalette;
  defaultPlaybackMode: DefaultPlaybackMode;
  showContinueWatching: boolean;
  showTrending: boolean;
  showNewReleases: boolean;
  showTop10: boolean;
  showOriginals: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedBy: string;
  updatedAtMs: number;
}

export const DEFAULT_SETTINGS: GlobalSettings = {
  appName: 'CinePulse',
  subtitle: 'Tu catálogo privado de cine y series',
  announcementText: '',
  announcementEnabled: false,
  accentPalette: 'emerald',
  defaultPlaybackMode: 'external',
  showContinueWatching: true,
  showTrending: true,
  showNewReleases: true,
  showTop10: true,
  showOriginals: true,
  maintenanceMode: false,
  maintenanceMessage: 'Estamos actualizando el catálogo y los servidores. Volvemos enseguida.',
  updatedBy: '',
  updatedAtMs: 0,
};

export interface AdminDelegate {
  uid: string;
  label: string;
  email: string;
  addedBy: string;
  addedAtMs: number;
}

export interface LibraryItem {
  userId: string;
  titleId: string;
  inMyList: boolean;
  progressPercent: number;
  lastPositionSec: number;
  durationSec: number;
  lastWatchedAtMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TmdbSummary {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  synopsis: string;
  year: number;
  rating: number;
  posterUrl: string;
  backdropUrl: string;
  genres: string[];
}

export interface TmdbDetail extends TmdbSummary {
  ageRating: string;
  runtimeLabel: string;
  trailerUrl: string;
}

export interface PaletteMeta {
  id: AccentPalette;
  name: string;
  swatch: string;
  description: string;
}

export const ACCENT_PALETTES: PaletteMeta[] = [
  {
    id: 'emerald',
    name: 'Esmeralda',
    swatch: '#10B981',
    description: 'Verde cinematográfico equilibrado de alto contraste.',
  },
  {
    id: 'crimson',
    name: 'Carmesí',
    swatch: '#E11D48',
    description: 'Rojo sala de estreno con presencia intensa.',
  },
  {
    id: 'amber',
    name: 'Ámbar',
    swatch: '#F59E0B',
    description: 'Dorado cálido inspirado en proyección clásica.',
  },
];

export const PLAYBACK_MODE_LABELS: Record<PlaybackMode, string> = {
  default: 'Según ajuste global',
  native: 'Reproductor integrado (MP4 / HLS)',
  embed: 'Reproductor embebido (iframe)',
  external: 'Abrir enlace directamente',
};

export const AGE_RATINGS = ['TP', '+7', '+12', '+16', '+18'] as const;

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.length > LIMITS.urlMax) return false;
  if (LOCAL_ASSET_PATTERN.test(trimmed)) return true;
  if (!HTTP_URL_PATTERN.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeUrlOrEmpty(raw: string): string {
  const trimmed = raw.trim().slice(0, LIMITS.urlMax);
  if (!trimmed) return '';
  return isSafeMediaUrl(trimmed) ? trimmed : '';
}

export function isValidUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return isSafeMediaUrl(trimmed);
}

export function isHlsUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.pathname.toLowerCase().endsWith('.m3u8') || u.search.toLowerCase().includes('.m3u8');
  } catch {
    return url.toLowerCase().includes('.m3u8');
  }
}

/**
 * Converts standard YouTube/Vimeo watch links into clean HTTPS embed URLs.
 * Returns empty string for non-HTTP(S) schemes to prevent XSS/injection.
 */
export function toEmbedUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isSafeMediaUrl(trimmed) || trimmed.startsWith('/')) return '';
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}?rel=0&modestbranding=1`;
      }
      const embedMatch = u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]{6,20})/);
      if (embedMatch) {
        return `https://www.youtube-nocookie.com/embed/${embedMatch[1]}?rel=0&modestbranding=1`;
      }
      const shortsMatch = u.pathname.match(/^\/shorts\/([a-zA-Z0-9_-]{6,20})/);
      if (shortsMatch) {
        return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}?rel=0&modestbranding=1`;
      }
    }

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
      }
    }

    if (host === 'vimeo.com') {
      const match = u.pathname.match(/^\/(\d{5,14})/);
      if (match) {
        return `https://player.vimeo.com/video/${match[1]}`;
      }
    }

    if (host === 'drive.google.com') {
      const fileMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,80})/);
      if (fileMatch) {
        return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      }
    }

    return u.toString();
  } catch {
    return '';
  }
}

export function resolvePlaybackMode(
  titleMode: PlaybackMode,
  defaultMode: DefaultPlaybackMode,
): DefaultPlaybackMode {
  return titleMode === 'default' ? defaultMode : titleMode;
}

export function makeSafeDocId(prefix: string, seed = ''): string {
  const slug = seed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const rand = Math.random().toString(36).slice(2, 10);
  const base = slug ? `${prefix}_${slug}_${rand}` : `${prefix}_${Date.now().toString(36)}_${rand}`;
  return base.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.idMax);
}

export function formatRating(rating: number): string {
  return rating.toFixed(1).replace('.', ',');
}

export function formatSeconds(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function emptyTitleForm(): TitleFormInput {
  return {
    title: '',
    originalTitle: '',
    mediaType: 'movie',
    synopsis: '',
    year: new Date().getFullYear(),
    rating: 7.5,
    ageRating: '+12',
    runtimeLabel: '',
    genres: [],
    posterUrl: '',
    backdropUrl: '',
    trailerUrl: '',
    watchUrl: '',
    watchLabel: 'Ver ahora',
    serverName: 'Servidor Principal',
    playbackMode: 'default',
    status: 'published',
    featuredHero: false,
    isTrending: false,
    isNewRelease: true,
    isOriginal: false,
    top10Rank: 0,
    tmdbId: 0,
    accentTone: 'slate',
  };
}
