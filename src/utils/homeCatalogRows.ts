import { isShortRuntimeLabel, type GlobalSettings, type TitleRecord } from '../types';

export interface HomeDynamicRow {
  id: string;
  heading: string;
  subtitle?: string;
  variant: 'poster' | 'wide';
  titles: TitleRecord[];
}

interface MoodDefinition {
  id: string;
  heading: string;
  subtitle: string;
  variant: 'poster' | 'wide';
  match?: (t: TitleRecord) => boolean;
}

const MOOD_POOL: MoodDefinition[] = [
  {
    id: 'palomitas',
    heading: 'Prepara tus palomitas',
    subtitle: 'Ritmo ágil, acción y entretenimiento directo',
    variant: 'poster',
    match: (t) =>
      t.genres.some((g) =>
        ['Acción', 'Aventura', 'Comedia', 'Ciencia ficción', 'Animación', 'Fantasía'].includes(g),
      ) || t.rating >= 7.2,
  },
  {
    id: 'fin_de_semana',
    heading: 'Para este fin de semana',
    subtitle: 'Historias perfectas para ver sin prisas',
    variant: 'wide',
  },
  {
    id: 'maraton_noche',
    heading: 'Maratón de noche',
    subtitle: 'Suspense, misterio e historias intensas',
    variant: 'poster',
    match: (t) =>
      t.genres.some((g) => ['Suspense', 'Misterio', 'Crimen', 'Terror', 'Drama'].includes(g)),
  },
  {
    id: 'pantalla_ancha',
    heading: 'Imprescindibles del catálogo',
    subtitle: 'Títulos mejor valorados para descubrir hoy',
    variant: 'wide',
    match: (t) => t.rating >= 7.0 || t.featuredHero || t.isOriginal,
  },
];

const GENRE_HEADINGS: Record<string, { heading: string; subtitle: string }> = {
  'Acción': {
    heading: 'Adrenalina y Acción',
    subtitle: 'Persecuciones, combates y ritmo sin tregua',
  },
  'Ciencia ficción': {
    heading: 'Ciencia ficción y otros mundos',
    subtitle: 'Futuros posibles, espacio y tecnología',
  },
  'Suspense': {
    heading: 'Tensión y Suspense',
    subtitle: 'Giros inesperados hasta el último minuto',
  },
  'Drama': {
    heading: 'Historias de Drama',
    subtitle: 'Relatos intensos y grandes actuaciones',
  },
  'Comedia': {
    heading: 'Comedia para desconectar',
    subtitle: 'Ligereza y buen humor para cualquier momento',
  },
  'Terror': {
    heading: 'Noche de Terror',
    subtitle: 'Solo si te atreves a apagar la luz',
  },
  'Aventura': {
    heading: 'Grandes Aventuras',
    subtitle: 'Viajes, expediciones y épica',
  },
  'Misterio': {
    heading: 'Casos y Misterio',
    subtitle: 'Enigmas por resolver paso a paso',
  },
  'Crimen': {
    heading: 'Crimen e Intriga',
    subtitle: 'Thrillers policiales y bajos fondos',
  },
  'Animación': {
    heading: 'Animación para disfrutar',
    subtitle: 'Joyas animadas para todas las edades',
  },
  'Fantasía': {
    heading: 'Mundos de Fantasía',
    subtitle: 'Magia, mitos e imaginación sin límites',
  },
  'Documental': {
    heading: 'Documentales e Historia',
    subtitle: 'Historias reales y miradas de cerca',
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function collectTopGenres(titles: TitleRecord[], limit = 12): string[] {
  const counts = new Map<string, number>();
  for (const t of titles) {
    for (const raw of t.genres) {
      const g = raw.trim();
      if (g) counts.set(g, (counts.get(g) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .slice(0, limit)
    .map(([g]) => g);
}

/**
 * Picks today's featured spotlight ("Selección del día"):
 * 1) Admin manual pick (`settings.dailyPickTitleId`) if published
 * 2) Deterministic daily rotation over `isDailyPick` titles (or full catalog if none flagged)
 */
export function pickDailySelection(
  publishedTitles: TitleRecord[],
  settings: GlobalSettings,
): { title: TitleRecord | null; dateLabel: string; isAutomatic: boolean } {
  const now = new Date();
  const formatted = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(now);
  const dateLabel = `Hoy · ${formatted.charAt(0).toUpperCase()}${formatted.slice(1)}`;

  if (publishedTitles.length === 0) {
    return { title: null, dateLabel, isAutomatic: true };
  }

  if (settings.dailyPickTitleId) {
    const manual = publishedTitles.find((t) => t.id === settings.dailyPickTitleId);
    if (manual) {
      return { title: manual, dateLabel, isAutomatic: false };
    }
  }

  const flagged = publishedTitles.filter((t) => t.isDailyPick);
  const pool = flagged.length > 0 ? flagged : publishedTitles;

  // Deterministic day hash YYYYMMDD
  const daySeed =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const ordered = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  const idx = daySeed % ordered.length;
  return { title: ordered[idx] || ordered[0] || null, dateLabel, isAutomatic: true };
}

/**
 * Builds "Ver en minutos" prioritizing admin-tagged `isShortWatch` titles,
 * supplemented cleanly by short-runtime titles (<= 95 min).
 */
export function buildShortWatchList(publishedTitles: TitleRecord[]): TitleRecord[] {
  const manual = publishedTitles.filter((t) => t.isShortWatch);
  const seen = new Set(manual.map((t) => t.id));
  const autoShort = publishedTitles.filter(
    (t) => !seen.has(t.id) && isShortRuntimeLabel(t.runtimeLabel),
  );
  return [...manual, ...autoShort];
}

export function buildHomeDiscoveryRows(
  publishedTitles: TitleRecord[],
  seed: number,
): {
  extraCategoryRows: HomeDynamicRow[];
  discoveryPool: TitleRecord[];
} {
  if (publishedTitles.length === 0) {
    return { extraCategoryRows: [], discoveryPool: [] };
  }

  const minItemsForRow = publishedTitles.length >= 6 ? 3 : 1;
  const shuffledAll = seededShuffle(publishedTitles, seed);

  const shuffledMoods = seededShuffle(MOOD_POOL, seed + 17);
  const extraCategoryRows: HomeDynamicRow[] = [];

  for (let i = 0; i < Math.min(2, shuffledMoods.length); i += 1) {
    const def = shuffledMoods[i];
    const pool = def.match ? publishedTitles.filter(def.match) : publishedTitles;
    const effectivePool = pool.length >= minItemsForRow ? pool : publishedTitles;
    const picked = seededShuffle(effectivePool, seed + 101 + i * 31).slice(0, 14);
    if (picked.length > 0) {
      extraCategoryRows.push({
        id: `mood_${def.id}`,
        heading: def.heading,
        subtitle: def.subtitle,
        variant: def.variant,
        titles: picked,
      });
    }
  }

  const genreNames = collectTopGenres(publishedTitles, 8);
  const genreRows: HomeDynamicRow[] = [];
  genreNames.forEach((genre, idx) => {
    const matching = publishedTitles.filter((t) => t.genres.includes(genre));
    if (matching.length >= minItemsForRow) {
      const meta = GENRE_HEADINGS[genre];
      genreRows.push({
        id: `genre_${genre}`,
        heading: meta ? meta.heading : `Lo mejor de ${genre}`,
        subtitle: meta ? meta.subtitle : `${matching.length} títulos disponibles`,
        variant: idx % 3 === 2 ? 'wide' : 'poster',
        titles: seededShuffle(matching, seed + 521 + idx * 19).slice(0, 14),
      });
    }
  });

  const shuffledGenreRows = seededShuffle(genreRows, seed + 677);
  for (let i = 0; i < Math.min(4, shuffledGenreRows.length); i += 1) {
    extraCategoryRows.push(shuffledGenreRows[i]);
  }

  return {
    extraCategoryRows,
    discoveryPool: shuffledAll,
  };
}
