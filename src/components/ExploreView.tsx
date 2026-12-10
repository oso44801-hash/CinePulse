import { useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, Search, Star } from 'lucide-react';
import { formatRating, type LibraryItem, type TitleRecord } from '../types';
import { MediaArtwork } from './MediaArtwork';

interface ExploreViewProps {
  titles: TitleRecord[];
  library: Record<string, LibraryItem>;
  onSelect: (title: TitleRecord) => void;
  onBackHome: () => void;
}

type TypeFilter = 'all' | 'movie' | 'series';
type SortOption = 'recent' | 'rating' | 'year' | 'alpha';

export function ExploreView({ titles, library, onSelect, onBackHome }: ExploreViewProps) {
  const [queryText, setQueryText] = useState('');
  const [mediaFilter, setMediaFilter] = useState<TypeFilter>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const allGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of titles) {
      for (const g of t.genres) {
        const clean = g.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .map(([g]) => g);
  }, [titles]);

  const filtered = useMemo(() => {
    const q = queryText
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const list = titles.filter((item) => {
      if (mediaFilter !== 'all' && item.mediaType !== mediaFilter) return false;
      if (selectedGenre && !item.genres.includes(selectedGenre)) return false;
      if (minRating > 0 && item.rating < minRating) return false;
      if (q) {
        const hay = `${item.title} ${item.originalTitle} ${item.synopsis} ${item.genres.join(' ')} ${item.year}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating || b.year - a.year;
      if (sortBy === 'year') return b.year - a.year || b.rating - a.rating;
      if (sortBy === 'alpha') return a.title.localeCompare(b.title, 'es');
      return (b.createdAtMs || b.updatedAtMs) - (a.createdAtMs || a.updatedAtMs);
    });
  }, [titles, queryText, mediaFilter, selectedGenre, minRating, sortBy]);

  const hasActiveFilters =
    queryText.trim().length > 0 || mediaFilter !== 'all' || selectedGenre !== '' || minRating > 0;

  function resetFilters() {
    setQueryText('');
    setMediaFilter('all');
    setSelectedGenre('');
    setMinRating(0);
    setSortBy('recent');
  }

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 pt-24 pb-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al menú principal</span>
          </button>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white">
            Explorar catálogo
          </h1>
          <p className="text-sm text-zinc-400 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'título disponible' : 'títulos disponibles'}
            {hasActiveFilters ? ` de ${titles.length}` : ''}
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300 hover:text-white transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Controls bar */}
      <div className="space-y-4 pb-6 border-b border-white/8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search */}
          <div className="relative lg:col-span-5">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Buscar por título, año, género o sinopsis..."
              aria-label="Buscar en el catálogo"
              className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#10131A] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-[var(--accent)] transition-colors"
            />
          </div>

          {/* Media type segmented control */}
          <div
            role="group"
            aria-label="Filtrar por tipo"
            className="lg:col-span-3 h-11 p-1 rounded-lg bg-[#10131A] border border-white/10 grid grid-cols-3 gap-1"
          >
            {(
              [
                { id: 'all', label: 'Todo' },
                { id: 'movie', label: 'Películas' },
                { id: 'series', label: 'Series' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMediaFilter(opt.id)}
                className={`text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mediaFilter === opt.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Min rating */}
          <div className="lg:col-span-2">
            <select
              aria-label="Nota mínima"
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="w-full h-11 px-3 rounded-lg bg-[#10131A] border border-white/10 text-sm text-zinc-200 focus:border-[var(--accent)] cursor-pointer"
            >
              <option value={0}>Nota: cualquiera</option>
              <option value={6}>Nota: 6,0 o más</option>
              <option value={7}>Nota: 7,0 o más</option>
              <option value={8}>Nota: 8,0 o más</option>
              <option value={9}>Nota: 9,0 o más</option>
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <select
              aria-label="Ordenar por"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full h-11 px-3 rounded-lg bg-[#10131A] border border-white/10 text-sm text-zinc-200 focus:border-[var(--accent)] cursor-pointer"
            >
              <option value="recent">Más recientes</option>
              <option value="rating">Mejor valorados</option>
              <option value="year">Año de estreno</option>
              <option value="alpha">Alfabético (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Interactive genre buttons */}
        {allGenres.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1" role="group" aria-label="Filtrar por género">
            <button
              type="button"
              onClick={() => setSelectedGenre('')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedGenre === ''
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'bg-[#10131A] text-zinc-400 hover:text-white border border-white/8'
              }`}
            >
              Todos los géneros
            </button>
            {allGenres.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(active ? '' : genre)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                      : 'bg-[#10131A] text-zinc-400 hover:text-white border border-white/8'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center space-y-4">
          <p className="font-display text-xl font-semibold text-white">
            No encontramos títulos con esos filtros
          </p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Prueba con otra búsqueda, baja la nota mínima o muestra todos los géneros disponibles.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              Ver todo el catálogo
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7 md:gap-x-5">
          {filtered.map((item) => {
            const pct = library[item.id]?.progressPercent || 0;
            return (
              <article key={item.id} className="group space-y-2">
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="relative block w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#10131A] border border-white/8 transition-transform duration-200 group-hover:scale-[1.03] cursor-pointer text-left"
                >
                  <MediaArtwork
                    src={item.posterUrl || item.backdropUrl}
                    alt={item.title}
                    title={item.title}
                    subtitle={String(item.year)}
                    tone={item.accentTone}
                    className="w-full h-full"
                  />
                  {pct > 0 && pct < 98 && (
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                      <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </button>
                <div className="space-y-0.5 px-0.5">
                  <h2 className="text-sm font-semibold text-white truncate group-hover:text-[var(--accent-text)] transition-colors">
                    {item.title}
                  </h2>
                  <p className="text-xs text-zinc-400 flex items-center gap-1.5 tabular-nums truncate">
                    <span>{item.year}</span>
                    {item.rating > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-zinc-200">
                          <Star className="w-3 h-3 fill-current text-[var(--accent-text)]" />
                          {formatRating(item.rating)}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.mediaType === 'series' ? 'Serie' : 'Cine'}</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
