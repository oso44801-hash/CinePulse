import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarCheck,
  Check,
  ExternalLink,
  Info,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  formatRating,
  isSafeMediaUrl,
  resolvePlaybackMode,
  type GlobalSettings,
  type LibraryItem,
  type RowCardStyle,
  type TitleRecord,
} from '../types';
import {
  buildHomeDiscoveryRows,
  buildShortWatchList,
  collectTopGenres,
  pickDailySelection,
  seededShuffle,
} from '../utils/homeCatalogRows';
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
  isAdmin: boolean;
  onSelectTitle: (title: TitleRecord) => void;
  onQuickPlay: (title: TitleRecord) => void;
  onExternalLaunch: (title: TitleRecord) => void;
  onToggleList: (title: TitleRecord) => void;
  onOpenExplore: () => void;
  onOpenAdmin?: () => void;
}

type HomeCategoryFilter =
  | { kind: 'all' }
  | { kind: 'movie' }
  | { kind: 'series' }
  | { kind: 'genre'; genre: string };

type FilteredSort = 'random' | 'rating' | 'recent';

function resolveRowVariant(rowCardStyle: RowCardStyle, defaultVariant: 'poster' | 'wide'): 'poster' | 'wide' {
  if (rowCardStyle === 'poster') return 'poster';
  if (rowCardStyle === 'backdrop') return 'wide';
  return defaultVariant;
}

export function HomeCatalogFeed({
  publishedTitles,
  continueWatchingTitles,
  trendingTitles,
  newReleaseTitles,
  top10Titles,
  originalTitles,
  settings,
  library,
  isAdmin,
  onSelectTitle,
  onQuickPlay,
  onExternalLaunch,
  onToggleList,
  onOpenExplore,
  onOpenAdmin,
}: HomeCatalogFeedProps) {
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000) + 1);
  const [categoryFilter, setCategoryFilter] = useState<HomeCategoryFilter>({ kind: 'all' });
  const [filteredSort, setFilteredSort] = useState<FilteredSort>('random');
  const [gridLimit, setGridLimit] = useState<number>(12);

  // Curated Home lists in exact requested order
  const forYouTitles = useMemo(
    () => publishedTitles.filter((t) => t.isForYou),
    [publishedTitles],
  );

  const hiddenGemTitles = useMemo(
    () => publishedTitles.filter((t) => t.isHiddenGem),
    [publishedTitles],
  );

  const randomNewTitles = useMemo(
    () => seededShuffle(publishedTitles, shuffleSeed).slice(0, 16),
    [publishedTitles, shuffleSeed],
  );

  const shortWatchTitles = useMemo(
    () => buildShortWatchList(publishedTitles),
    [publishedTitles],
  );

  const dailySelection = useMemo(
    () => pickDailySelection(publishedTitles, settings),
    [publishedTitles, settings],
  );

  const topGenres = useMemo(() => collectTopGenres(publishedTitles, 10), [publishedTitles]);

  const { extraCategoryRows, discoveryPool } = useMemo(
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
          className="relative block w-full aspect-[2/3] cp-card overflow-hidden cp-surface border border-white/8 transition-transform duration-200 group-hover:scale-[1.02] cursor-pointer text-left"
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

  function renderAdminEmptyShelfHint(heading: string, description: string) {
    if (!isAdmin) return null;
    return (
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10">
        <div className="cp-card cp-surface border border-dashed border-white/15 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent-text)]" />
              <span>{heading}</span>
            </p>
            <p className="text-xs text-zinc-400">{description}</p>
          </div>
          {onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 cp-btn bg-[var(--accent-soft)] hover:bg-[var(--accent)]/25 border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent-text)] cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Elegir en Admin
            </button>
          )}
        </div>
      </section>
    );
  }

  const dailyTitle = dailySelection.title;
  const dailyHasLink = dailyTitle ? isSafeMediaUrl(dailyTitle.watchUrl) : false;
  const dailyMode = dailyTitle
    ? resolvePlaybackMode(dailyTitle.playbackMode, settings.defaultPlaybackMode)
    : 'external';
  const dailyInList = dailyTitle ? Boolean(library[dailyTitle.id]?.inMyList) : false;

  const gridColsClass =
    settings.cardDensity === 'large'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-5';

  return (
    <div className="pt-6 sm:pt-8 space-y-10 sm:space-y-12">
      {/* 2. CONTINUAR VIENDO */}
      {settings.showContinueWatching && continueWatchingTitles.length > 0 && (
        <ContentRow
          heading="Continuar viendo"
          subtitle="Retoma exactamente donde lo dejaste"
          titles={continueWatchingTitles}
          variant="continue"
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
          onQuickPlay={onQuickPlay}
        />
      )}

      {/* 3. PARA TI (Admin curated recommendations) */}
      {settings.showForYou &&
        (forYouTitles.length > 0 ? (
          <ContentRow
            heading={settings.labelForYou || 'Para ti'}
            subtitle="Recomendaciones seleccionadas especialmente"
            titles={forYouTitles}
            variant={resolveRowVariant(settings.rowCardStyle, 'poster')}
            cardDensity={settings.cardDensity}
            library={library}
            onSelect={onSelectTitle}
          />
        ) : (
          renderAdminEmptyShelfHint(
            settings.labelForYou || 'Para ti',
            'Aún no has marcado recomendaciones personales. Solo tú ves este aviso hasta añadir títulos en Curación Inicio.',
          )
        ))}

      {/* 4. DESCUBRIMIENTOS OCULTOS (Admin curated little-known gems) */}
      {settings.showHiddenGems &&
        (hiddenGemTitles.length > 0 ? (
          <ContentRow
            heading={settings.labelHiddenGems || 'Descubrimientos ocultos'}
            subtitle="Joyas poco conocidas que merece la pena ver"
            titles={hiddenGemTitles}
            variant={resolveRowVariant(settings.rowCardStyle, 'wide')}
            cardDensity={settings.cardDensity}
            library={library}
            onSelect={onSelectTitle}
          />
        ) : (
          renderAdminEmptyShelfHint(
            settings.labelHiddenGems || 'Descubrimientos ocultos',
            'Aún no has marcado títulos poco conocidos. Etiquétalos desde Curación Inicio o la ficha del título.',
          )
        ))}

      {/* 5. ALGO NUEVO (Random content with instant shuffle) */}
      {settings.showRandomNew && randomNewTitles.length > 0 && (
        <ContentRow
          heading={settings.labelRandomNew || 'Algo nuevo'}
          subtitle="Propuestas aleatorias para sorprenderte"
          titles={randomNewTitles}
          variant={resolveRowVariant(settings.rowCardStyle, 'poster')}
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
          headerAction={
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 cp-btn cp-surface hover:bg-white/12 border border-white/12 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Otro azar</span>
            </button>
          }
        />
      )}

      {/* 6. VER EN MINUTOS (Short watches) */}
      {settings.showShortWatch && shortWatchTitles.length > 0 && (
        <ContentRow
          heading={settings.labelShortWatch || 'Ver en minutos'}
          subtitle="Para cuando tienes poco tiempo y quieres algo directo"
          titles={shortWatchTitles}
          variant={resolveRowVariant(settings.rowCardStyle, 'wide')}
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
        />
      )}

      {/* 7. SELECCIÓN DEL DÍA (Daily Spotlight Card) */}
      {settings.showDailyPick && dailyTitle && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 space-y-3 sm:space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
                <span>{settings.labelDailyPick || 'Selección del día'}</span>
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400">
                {dailySelection.dateLabel} · Recomendación destacada de hoy
              </p>
            </div>
          </div>

          <article className="relative overflow-hidden cp-card cp-surface border border-white/12 shadow-2xl shadow-black/60">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Backdrop / Poster artwork */}
              <div className="relative lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[340px] bg-black/50">
                <MediaArtwork
                  src={dailyTitle.backdropUrl || dailyTitle.posterUrl}
                  alt={dailyTitle.title}
                  title={dailyTitle.title}
                  tone={dailyTitle.accentTone}
                  variant="backdrop"
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 lg:bg-gradient-to-r lg:from-transparent lg:to-[var(--bg-surface)]" />
              </div>

              {/* Editorial content */}
              <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                    <span className="text-[var(--accent-text)] font-semibold">
                      {dailyTitle.mediaType === 'series' ? 'Serie del día' : 'Película del día'}
                    </span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="tabular-nums">{dailyTitle.year}</span>
                    {dailyTitle.rating > 0 && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-white font-semibold">
                          <Star className="w-3.5 h-3.5 fill-current text-[var(--accent-text)]" />
                          {formatRating(dailyTitle.rating)}
                        </span>
                      </>
                    )}
                    {dailyTitle.runtimeLabel && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span>{dailyTitle.runtimeLabel}</span>
                      </>
                    )}
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    {dailyTitle.title}
                  </h3>

                  {dailyTitle.genres.length > 0 && (
                    <p className="text-xs text-zinc-400">
                      {dailyTitle.genres.slice(0, 4).join(' · ')}
                    </p>
                  )}

                  {settings.dailyPickNote.trim() ? (
                    <blockquote className="border-l-2 border-[var(--accent)] pl-3 py-0.5 text-sm text-zinc-100 leading-relaxed">
                      «{settings.dailyPickNote.trim()}»
                    </blockquote>
                  ) : dailyTitle.synopsis ? (
                    <p className="text-sm text-zinc-300 leading-relaxed line-clamp-3">
                      {dailyTitle.synopsis}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {dailyHasLink && dailyMode === 'external' ? (
                    <a
                      href={dailyTitle.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onExternalLaunch(dailyTitle)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] cp-btn bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{dailyTitle.watchLabel || 'Ver ahora'}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (dailyHasLink ? onQuickPlay(dailyTitle) : onSelectTitle(dailyTitle))}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] cp-btn bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>{dailyHasLink ? dailyTitle.watchLabel || 'Ver ahora' : 'Ver ficha'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectTitle(dailyTitle)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] cp-btn bg-white/10 hover:bg-white/18 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Info className="w-4 h-4" />
                    <span>Detalles</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleList(dailyTitle)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] cp-btn bg-white/8 hover:bg-white/15 text-zinc-200 hover:text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {dailyInList ? (
                      <Check className="w-4 h-4 text-[var(--accent-text)]" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                    <span>{dailyInList ? 'En Mi Lista' : 'Mi Lista'}</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Optional classic rows if Admin enabled them */}
      {settings.showTrending && trendingTitles.length > 0 && (
        <ContentRow
          heading="Tendencias"
          subtitle="Lo más visto del catálogo"
          titles={trendingTitles}
          variant={resolveRowVariant(settings.rowCardStyle, 'poster')}
          cardDensity={settings.cardDensity}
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
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
        />
      )}

      {settings.showNewReleases && newReleaseTitles.length > 0 && (
        <ContentRow
          heading="Estrenos"
          subtitle="Recién incorporados"
          titles={newReleaseTitles}
          variant={resolveRowVariant(settings.rowCardStyle, 'poster')}
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
        />
      )}

      {settings.showOriginals && originalTitles.length > 0 && (
        <ContentRow
          heading="Originales"
          subtitle="Títulos destacados en formato panorámico"
          titles={originalTitles}
          variant="wide"
          cardDensity={settings.cardDensity}
          library={library}
          onSelect={onSelectTitle}
        />
      )}

      {/* 8. EXTRA CATEGORY & DISCOVERY BROWSER */}
      {settings.showExtraDiscovery && publishedTitles.length > 0 && (
        <div className="pt-4 border-t border-white/8 space-y-8">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filtrar por categoría"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter.kind === 'all'}
                  onClick={() => handleSelectCategory({ kind: 'all' })}
                  className={`min-h-[40px] px-4 py-2 cp-btn text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    categoryFilter.kind === 'all'
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'cp-surface text-zinc-300 hover:text-white border border-white/10'
                  }`}
                >
                  Todo
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter.kind === 'movie'}
                  onClick={() => handleSelectCategory({ kind: 'movie' })}
                  className={`min-h-[40px] px-4 py-2 cp-btn text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    categoryFilter.kind === 'movie'
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'cp-surface text-zinc-300 hover:text-white border border-white/10'
                  }`}
                >
                  Películas
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter.kind === 'series'}
                  onClick={() => handleSelectCategory({ kind: 'series' })}
                  className={`min-h-[40px] px-4 py-2 cp-btn text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    categoryFilter.kind === 'series'
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'cp-surface text-zinc-300 hover:text-white border border-white/10'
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
                      className={`min-h-[40px] px-4 py-2 cp-btn text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                          : 'cp-surface text-zinc-300 hover:text-white border border-white/10'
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
                title="Mezclar categorías y orden"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 cp-btn cp-surface hover:bg-white/12 border border-white/12 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span className="hidden sm:inline">Mezclar</span>
              </button>
            </div>
          </div>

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
                  <div className="inline-flex items-center gap-1 p-1 cp-btn cp-surface border border-white/10">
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
                        className={`min-h-[34px] px-3 py-1 cp-btn text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 cp-btn bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Ver todo</span>
                  </button>
                </div>
              </div>

              {activeCategoryItems.length === 0 ? (
                <div className="cp-card cp-surface border border-white/8 py-16 px-6 text-center space-y-3">
                  <p className="text-base font-semibold text-white">No hay títulos en esta categoría</p>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory({ kind: 'all' })}
                    className="px-4 py-2.5 cp-btn bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer"
                  >
                    Volver a Todo
                  </button>
                </div>
              ) : (
                <div className={`grid ${gridColsClass}`}>
                  {activeCategoryItems.map(renderPosterCard)}
                </div>
              )}
            </section>
          ) : (
            <div className="space-y-10">
              {extraCategoryRows.map((row) => (
                <ContentRow
                  key={row.id}
                  heading={row.heading}
                  subtitle={row.subtitle}
                  titles={row.titles}
                  variant={resolveRowVariant(settings.rowCardStyle, row.variant)}
                  cardDensity={settings.cardDensity}
                  library={library}
                  onSelect={onSelectTitle}
                />
              ))}

              <section className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-0.5">
                    <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white">
                      Explora más del catálogo
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Desliza hacia abajo o abre el buscador completo
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenExplore}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 cp-btn bg-white/8 hover:bg-white/15 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <span>Buscador completo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className={`grid ${gridColsClass}`}>
                  {discoveryPool.slice(0, gridLimit).map(renderPosterCard)}
                </div>

                {discoveryPool.length > gridLimit && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setGridLimit((n) => n + 18)}
                      className="w-full sm:w-auto min-h-[46px] px-7 py-3 cp-btn cp-surface hover:bg-white/12 border border-white/15 text-sm font-semibold text-white transition-colors cursor-pointer"
                    >
                      Mostrar más títulos ({discoveryPool.length - gridLimit} restantes)
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
