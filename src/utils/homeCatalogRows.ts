import type { TitleRecord } from '../types';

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
    id: 'recomendaciones',
    heading: 'Recomendaciones para ti',
    subtitle: 'Selección variada del catálogo',
    variant: 'poster',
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
  {
    id: 'al_azar',
    heading: 'Elección al azar',
    subtitle: '¿No sabes qué ver? Prueba uno de estos',
    variant: 'poster',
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
 * Builds a rich, varied, and randomized list of streaming rows (mood shelves, format shelves,
 * and genre shelves) so users scrolling down on mobile continuously discover content beyond
 * just New Releases and Trending.
 */
export function buildHomeDiscoveryRows(
  publishedTitles: TitleRecord[],
  seed: number,
): {
  topMoodRows: HomeDynamicRow[];
  midWideRow: HomeDynamicRow | null;
  bottomCategoryRows: HomeDynamicRow[];
  discoveryPool: TitleRecord[];
} {
  if (publishedTitles.length === 0) {
    return { topMoodRows: [], midWideRow: null, bottomCategoryRows: [], discoveryPool: [] };
  }

  const minItemsForRow = publishedTitles.length >= 6 ? 3 : 1;
  const shuffledAll = seededShuffle(publishedTitles, seed);

  // Pick randomized mood shelves
  const shuffledMoods = seededShuffle(MOOD_POOL, seed + 17);
  const builtMoodRows: HomeDynamicRow[] = [];

  for (let i = 0; i < shuffledMoods.length; i += 1) {
    const def = shuffledMoods[i];
    const pool = def.match ? publishedTitles.filter(def.match) : publishedTitles;
    const effectivePool = pool.length >= minItemsForRow ? pool : publishedTitles;
    const picked = seededShuffle(effectivePool, seed + 101 + i * 31).slice(0, 14);
    if (picked.length > 0) {
      builtMoodRows.push({
        id: `mood_${def.id}`,
        heading: def.heading,
        subtitle: def.subtitle,
        variant: def.variant,
        titles: picked,
      });
    }
  }

  const posterMoods = builtMoodRows.filter((r) => r.variant === 'poster');
  const wideMoods = builtMoodRows.filter((r) => r.variant === 'wide');

  const topMoodRows = posterMoods.slice(0, 2);
  const midWideRow = wideMoods[0] || null;

  // Format rows (Películas / Series)
  const movies = seededShuffle(
    publishedTitles.filter((t) => t.mediaType === 'movie'),
    seed + 313,
  );
  const series = seededShuffle(
    publishedTitles.filter((t) => t.mediaType === 'series'),
    seed + 419,
  );

  // Dynamic genre rows in randomized order
  const genreNames = collectTopGenres(publishedTitles, 10);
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

  const bottomCategoryRows: HomeDynamicRow[] = [];
  if (movies.length >= minItemsForRow) {
    bottomCategoryRows.push({
      id: 'format_movies',
      heading: 'Películas recomendadas',
      subtitle: 'Cine listo para darle al play',
      variant: 'poster',
      titles: movies.slice(0, 14),
    });
  }
  if (shuffledGenreRows[0]) bottomCategoryRows.push(shuffledGenreRows[0]);
  if (series.length >= minItemsForRow) {
    bottomCategoryRows.push({
      id: 'format_series',
      heading: 'Series para maratonear',
      subtitle: 'Temporadas y capítulos disponibles',
      variant: 'wide',
      titles: series.slice(0, 14),
    });
  }
  if (posterMoods[2]) bottomCategoryRows.push(posterMoods[2]);
  for (let i = 1; i < shuffledGenreRows.length && bottomCategoryRows.length < 8; i += 1) {
    bottomCategoryRows.push(shuffledGenreRows[i]);
  }
  if (wideMoods[1] && bottomCategoryRows.length < 9) {
    bottomCategoryRows.push(wideMoods[1]);
  }

  return {
    topMoodRows,
    midWideRow,
    bottomCategoryRows,
    discoveryPool: shuffledAll,
  };
}
