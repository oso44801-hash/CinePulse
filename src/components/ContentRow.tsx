import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Play, Star } from 'lucide-react';
import { formatRating, type CardDensity, type LibraryItem, type TitleRecord } from '../types';
import { MediaArtwork } from './MediaArtwork';

interface ContentRowProps {
  heading: string;
  subtitle?: string;
  titles: TitleRecord[];
  variant?: 'poster' | 'top10' | 'continue' | 'wide';
  cardDensity?: CardDensity;
  library?: Record<string, LibraryItem>;
  onSelect: (title: TitleRecord) => void;
  onQuickPlay?: (title: TitleRecord) => void;
  onSeeAll?: () => void;
  headerAction?: ReactNode;
}

export function ContentRow({
  heading,
  subtitle,
  titles,
  variant = 'poster',
  cardDensity = 'compact',
  library,
  onSelect,
  onQuickPlay,
  onSeeAll,
  headerAction,
}: ContentRowProps) {
  const railRef = useRef<HTMLDivElement>(null);

  if (titles.length === 0) return null;

  const isLarge = cardDensity === 'large';
  const posterCardWidth = isLarge
    ? 'w-[160px] sm:w-[196px] md:w-[208px]'
    : 'w-[138px] sm:w-[170px] md:w-[180px]';
  const wideCardWidth = isLarge
    ? 'w-[266px] sm:w-[328px]'
    : 'w-[240px] sm:w-[294px]';

  function scrollByDir(dir: -1 | 1) {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(280, el.clientWidth * 0.78);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }

  return (
    <section className="relative space-y-3 sm:space-y-4">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 flex items-end justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white truncate">
            {heading}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-zinc-400 truncate">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerAction}
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="text-xs font-semibold text-[var(--accent-text)] hover:text-white transition-colors px-2 py-1.5 cursor-pointer whitespace-nowrap"
            >
              Ver todo
            </button>
          )}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByDir(-1)}
              aria-label={`Desplazar ${heading} a la izquierda`}
              className="w-9 h-9 cp-btn cp-surface hover:bg-white/12 border border-white/8 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDir(1)}
              aria-label={`Desplazar ${heading} a la derecha`}
              className="w-9 h-9 cp-btn cp-surface hover:bg-white/12 border border-white/8 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-3 sm:gap-4 md:gap-5 overflow-x-auto no-scrollbar px-4 sm:px-6 md:px-10 max-w-[1400px] mx-auto scroll-smooth snap-x snap-proximity pb-1"
      >
        {titles.map((item, idx) => {
          const lib = library?.[item.id];
          const pct = Math.min(100, Math.max(0, lib?.progressPercent || 0));

          if (variant === 'continue') {
            return (
              <article
                key={item.id}
                className={`group ${wideCardWidth} shrink-0 space-y-2 snap-start`}
              >
                <button
                  type="button"
                  onClick={() => (onQuickPlay && item.watchUrl ? onQuickPlay(item) : onSelect(item))}
                  className="relative block w-full aspect-video cp-card overflow-hidden cp-surface border border-white/8 transition-transform duration-200 group-hover:scale-[1.02] cursor-pointer text-left"
                >
                  <MediaArtwork
                    src={item.backdropUrl || item.posterUrl}
                    alt={item.title}
                    title={item.title}
                    subtitle={String(item.year)}
                    tone={item.accentTone}
                    variant="backdrop"
                    className="w-full h-full"
                    imgClassName="transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  <span className="absolute inset-0 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
                    <span className="w-11 h-11 rounded-full bg-black/65 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center shadow-lg">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </span>
                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
                <div className="flex items-start justify-between gap-2 px-0.5">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <h3 className="text-sm font-semibold text-white group-hover:text-[var(--accent-text)] transition-colors truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      {Math.round(pct)}% visto · {item.mediaType === 'series' ? 'Serie' : 'Película'}
                    </p>
                  </button>
                </div>
              </article>
            );
          }

          if (variant === 'wide') {
            return (
              <article
                key={item.id}
                className={`group ${wideCardWidth} shrink-0 space-y-2 snap-start`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="relative block w-full aspect-video cp-card overflow-hidden cp-surface border border-white/8 transition-transform duration-200 group-hover:scale-[1.02] cursor-pointer text-left"
                >
                  <MediaArtwork
                    src={item.backdropUrl || item.posterUrl}
                    alt={item.title}
                    title={item.title}
                    subtitle={String(item.year)}
                    tone={item.accentTone}
                    variant="backdrop"
                    className="w-full h-full"
                    imgClassName="transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                  <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-black/65 backdrop-blur-sm border border-white/20 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)] transition-colors">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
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
                    {item.runtimeLabel ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.runtimeLabel}</span>
                      </>
                    ) : item.genres[0] ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.genres[0]}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </article>
            );
          }

          if (variant === 'top10') {
            const rank = item.top10Rank > 0 ? item.top10Rank : idx + 1;
            const isDouble = rank >= 10;
            return (
              <article
                key={item.id}
                className="group relative flex items-end shrink-0 pl-9 sm:pl-12 snap-start"
              >
                <svg
                  aria-hidden="true"
                  viewBox={isDouble ? '0 0 112 130' : '0 0 78 130'}
                  className={`absolute left-0 bottom-10 h-[108px] sm:h-[138px] pointer-events-none select-none z-0 transition-transform duration-200 group-hover:-translate-y-1 ${
                    isDouble ? 'w-[80px] sm:w-[98px]' : 'w-[58px] sm:w-[74px]'
                  }`}
                >
                  <text
                    x="4"
                    y="114"
                    fontFamily="Outfit, sans-serif"
                    fontWeight="800"
                    fontSize={isDouble ? '96' : '116'}
                    letterSpacing="-0.06em"
                    fill="#0B0D12"
                    stroke="rgba(255,255,255,0.42)"
                    strokeWidth="2.6"
                  >
                    {rank}
                  </text>
                </svg>

                <div className="relative z-10 w-[134px] sm:w-[168px] space-y-2">
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="relative block w-full aspect-[2/3] cp-card overflow-hidden cp-surface border border-white/10 shadow-xl shadow-black/50 transition-transform duration-200 group-hover:scale-[1.03] cursor-pointer text-left"
                  >
                    <MediaArtwork
                      src={item.posterUrl || item.backdropUrl}
                      alt={`Top ${rank}: ${item.title}`}
                      title={item.title}
                      subtitle={`#${rank}`}
                      tone={item.accentTone}
                      className="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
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
                    </p>
                  </div>
                </div>
              </article>
            );
          }

          return (
            <article key={item.id} className={`group ${posterCardWidth} shrink-0 space-y-2 snap-start`}>
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="relative block w-full aspect-[2/3] cp-card overflow-hidden cp-surface border border-white/8 transition-transform duration-200 group-hover:scale-[1.03] cursor-pointer text-left"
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
        })}
      </div>
    </section>
  );
}
