import { useMemo, useState } from 'react';
import { ArrowRight, Play, RotateCcw, Shuffle, Star } from 'lucide-react';
import { formatRating, type GlobalSettings, type LibraryItem, type TitleRecord } from '../types';
import { buildHomeDiscoveryRows, collectTopGenres, seededShuffle } from '../utils/homeCatalogRows';
import { ContentRow } from './ContentRow';
import { MediaArtwork } from './MediaArtwork';

interface HomeCatalogFeedProps {
  publishedTitles: TitleRecord[];
  continueWatchingTitles: TitleRecord[];
  trendingTitles: TitleRecord[];
  newReleaseTitles: TitleRecord[];
  top10Titles: TitleRecord[];
  originalTitles: TitleRecord[];
  settings: GlobalSettings;
  library: Record<string, LibraryItem>;
  onSelectTitle: (title: TitleRecord) => void;
  onQuickPlay: (title: TitleRecord) => void;
  onOpenExplore: () => void;
}

type HomeCategoryFilter =
  | { kind: 'all' }
  | { kind: 'movie' }
  | { kind: 'series' }
  | { kind: 'genre'; genre: string };

type FilteredSort = 'random' | 'rating' | 'recent';

export function HomeCatalogFeed({
  publishedTitles,
  continueWatchingTitles,
  trendingTitles,
  newReleaseTitles,
  top10Titles,
  originalTitles,
  settings,
  library,
  onSelectTitle,
  onQuickPlay,
  onOpenExplore,
}: HomeCatalogFeedProps) {
  // Stable random seed per session; user can also tap "Mezclar" anytime
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000) + 1);
  const [categoryFilter, setCategoryFilter] = useState<HomeCategoryFilter>({ kind: 'all' });
  const [filteredSort, setFilteredSort] = useState<FilteredSort>('random');
  const [gridLimit, setGridLimit] = useState<number>(12);

  const topGenres = useMemo(() => collectTopGenres(publishedTitles, 10), [publishedTitles]);

  const { topMoodRows, midWideRow, bottomCategoryRows, discoveryPool } = useMemo(
    () => buildHomeDiscoveryRows(publishedTitles, shuffleSeed),
    [publishedTitles, shuffleSeed],
  );

  const activeCategoryItems = useMemo(() => {
    if (categoryFilter.kind === 'all') return [];
    const base = publishedTitles.filter((t) => {
      if (categoryFilter.kind === 'movie') return t.mediaType === 'movie';
      if (categoryFilter.kind === 'series') return t.mediaType === 'series';
      return t.genres.includes(categoryFilter.genre);
    });
    if (filteredSort === 'rating') {
      return [...base].sort((a, b) => b.rating - a.rating || b.year - a.year);
    }
    if (filteredSort === 'recent') {
      return [...base].sort((a, b) => b.year - a.year || (b.createdAtMs || 0) - (a.createdAtMs || 0));
    }
    return seededShuffle(base, shuffleSeed + 99);
  }, [categoryFilter, filteredSort, publishedTitles, shuffleSeed]);

  const activeLabel =
    categoryFilter.kind === 'movie'
      ? 'Películas'
      : categoryFilter.kind === 'series'
        ? 'Series'
        : categoryFilter.kind === 'genre'
          ? categoryFilter.genre
          : 'Todo';

  function handleSelectCategory(next: HomeCategoryFilter) {
    setCategoryFilter(next);
    setGridLimit(18);
  }

  function handleShuffle() {
    setShuffleSeed((prev) => prev + Math.floor(Math.random() * 997) + 13);
  }

  function renderPosterCard(item: TitleRecord) {
    const pct = Math.min(100, Math.max(0, library[item.id]?.progressPercent || 0));
    return (
      <article key={item.id} className="group space-y-2">
        <button
          type="button"
          onClick={() => onSelectTitle(item)}
          className="relative block w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#10131A] border border-white/8 transition-transform duration-200 group-hover:scale-[1.02] cursor-pointer text-left"
        >
          <MediaArtwork
            src={item.posterUrl || item.backdropUrl}
            alt={item.title}
            title={item.title}
            subtitle={String(item.year)}
            tone={item.accentTone}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-3">
            <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 fill-current text-[var(--accent-text)]" />
              Ver ficha
            </span>
          </div>
          {pct > 0 && pct < 98 && (
            <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
              <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
            </div>
          )}
        </button>
        <div className="space-y-0.5 px-0.5">
          <h3 className="text-sm font-semibold text-white truncate group-hover:text-[var(--accent-text)] transition-colors">
            {item.title}
          </h3>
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
  }

  return (
    <div className="pt-5 sm:pt-7 space-y-9 sm:space-y-12">
      {/* Quick Category & Genre Selector Bar (mobile-first horizontal swipe) */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar inicio por categoría"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={categoryFilter.kind === 'all'}
              onClick={() => handleSelectCategory({ kind: 'all' })}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter.kind === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[#10131A] text-zinc-300 hover:text-white border border-white/10'
              }`}
            >
              Todo
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={categoryFilter.kind === 'movie'}
              onClick={() => handleSelectCategory({ kind: 'movie' })}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter.kind === 'movie'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[#10131A] text-zinc-300 hover:text-white border border-white/10'
              }`}
            >
              Películas
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={categoryFilter.kind === 'series'}
              onClick={() => handleSelectCategory({ kind: 'series' })}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter.kind === 'series'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[#10131A] text-zinc-300 hover:text-white border border-white/10'
              }`}
            >
              Series
            </button>

            {topGenres.map((genre) => {
              const selected =
                categoryFilter.kind === 'genre' && categoryFilter.genre === genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectCategory({ kind: 'genre', genre })}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                      : 'bg-[#10131A] text-zinc-300 hover:text-white border border-white/10'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleShuffle}
            title="Mezclar categorías y recomendaciones"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#10131A] hover:bg-[#171C26] border border-white/12 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span className="hidden sm:inline">Mezclar</span>
          </button>
        </div>
      </div>

      {/* Filtered Category Grid View (when a category/genre tab is chosen) */}
      {categoryFilter.kind !== 'all' ? (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/8 pb-4">
            <div className="space-y-0.5">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {activeLabel}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 tabular-nums">
                {activeCategoryItems.length}{' '}
                {activeCategoryItems.length === 1 ? 'título disponible' : 'títulos disponibles'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#10131A] border border-white/10">
                {(
                  [
                    { id: 'random', label: 'Al azar' },
                    { id: 'rating', label: 'Mejor nota' },
                    { id: 'recent', label: 'Recientes' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilteredSort(opt.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      filteredSort === opt.id
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleSelectCategory({ kind: 'all' })}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ver todo</span>
              </button>
            </div>
          </div>

          {activeCategoryItems.length === 0 ? (
            <div className="rounded-2xl bg-[#0F1115] border border-white/8 py-16 px-6 text-center space-y-3">
              <p className="text-base font-semibold text-white">No hay títulos en esta categoría</p>
              <button
                type="button"
                onClick={() => handleSelectCategory({ kind: 'all' })}
                className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
              >
                Volver a Todo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-5">
              {activeCategoryItems.map(renderPosterCard)}
            </div>
          )}
        </section>
      ) : (
        /* Full Streaming Feed: Continue Watching + Random Moods + Trending + Wide Spotlights + Top 10 + Genres + Discovery Grid */
        <div className="space-y-10 sm:space-y-12">
          {settings.showContinueWatching && continueWatchingTitles.length > 0 && (
            <ContentRow
              heading="Seguir viendo"
              subtitle="Retoma exactamente donde lo dejaste"
              titles={continueWatchingTitles}
              variant="continue"
              library={library}
              onSelect={onSelectTitle}
              onQuickPlay={onQuickPlay}
            />
          )}

          {topMoodRows[0] && (
            <ContentRow
              heading={topMoodRows[0].heading}
              subtitle={topMoodRows[0].subtitle}
              titles={topMoodRows[0].titles}
              variant={topMoodRows[0].variant}
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {settings.showTrending && trendingTitles.length > 0 && (
            <ContentRow
              heading="Tendencias"
              subtitle="Lo más visto del catálogo"
              titles={trendingTitles}
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {midWideRow && (
            <ContentRow
              heading={midWideRow.heading}
              subtitle={midWideRow.subtitle}
              titles={midWideRow.titles}
              variant="wide"
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {settings.showTop10 && top10Titles.length > 0 && (
            <ContentRow
              heading="Top 10"
              subtitle="Los títulos más destacados"
              titles={top10Titles}
              variant="top10"
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {topMoodRows[1] && (
            <ContentRow
              heading={topMoodRows[1].heading}
              subtitle={topMoodRows[1].subtitle}
              titles={topMoodRows[1].titles}
              variant={topMoodRows[1].variant}
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {settings.showNewReleases && newReleaseTitles.length > 0 && (
            <ContentRow
              heading="Estrenos"
              subtitle="Recién incorporados"
              titles={newReleaseTitles}
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {settings.showOriginals && originalTitles.length > 0 && (
            <ContentRow
              heading="Selección especial"
              subtitle="Títulos destacados en formato panorámico"
              titles={originalTitles}
              variant="wide"
              library={library}
              onSelect={onSelectTitle}
            />
          )}

          {bottomCategoryRows.map((row) => (
            <ContentRow
              key={row.id}
              heading={row.heading}
              subtitle={row.subtitle}
              titles={row.titles}
              variant={row.variant}
              library={library}
              onSelect={onSelectTitle}
            />
          ))}

          {/* Continuous Mobile-First Discovery Grid at the bottom (like Image 3) */}
          {discoveryPool.length > 0 && (
            <section className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 pt-2 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-t border-white/8 pt-8">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white">
                    Explora más del catálogo
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400">
                    Selección aleatoria para seguir descubriendo contenido
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#10131A] hover:bg-[#171C26] border border-white/12 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    <span>Mezclar orden</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenExplore}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Buscador</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-5">
                {discoveryPool.slice(0, gridLimit).map(renderPosterCard)}
              </div>

              {discoveryPool.length > gridLimit && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setGridLimit((n) => n + 18)}
                    className="w-full sm:w-auto min-h-[46px] px-7 py-3 rounded-xl bg-[#10131A] hover:bg-[#171C26] border border-white/15 text-sm font-semibold text-white transition-colors cursor-pointer"
                  >
                    Mostrar más títulos ({discoveryPool.length - gridLimit} restantes)
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
