import { useEffect, useState } from 'react';
import { Bookmark, Check, ChevronLeft, ChevronRight, ExternalLink, Info, Play, Star } from 'lucide-react';
import {
  formatRating,
  isSafeMediaUrl,
  resolvePlaybackMode,
  type DefaultPlaybackMode,
  type HeroStyle,
  type LibraryItem,
  type TitleRecord,
} from '../types';
import { MediaArtwork } from './MediaArtwork';

interface HeroCarouselProps {
  titles: TitleRecord[];
  defaultPlaybackMode: DefaultPlaybackMode;
  heroStyle?: HeroStyle;
  library: Record<string, LibraryItem>;
  onPlay: (title: TitleRecord) => void;
  onExternalLaunch: (title: TitleRecord) => void;
  onOpenDetail: (title: TitleRecord) => void;
  onToggleList: (title: TitleRecord) => void;
}

export function HeroCarousel({
  titles,
  defaultPlaybackMode,
  heroStyle = 'full',
  library,
  onPlay,
  onExternalLaunch,
  onOpenDetail,
  onToggleList,
}: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = titles.length;
  const safeIndex = count > 0 ? index % count : 0;
  const current = titles[safeIndex];

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!current) return null;

  const hasWatchLink = isSafeMediaUrl(current.watchUrl);
  const effectiveMode = resolvePlaybackMode(current.playbackMode, defaultPlaybackMode);
  const libItem = library[current.id];
  const inMyList = Boolean(libItem?.inMyList);
  const resumePct = libItem?.progressPercent || 0;
  const watchText =
    resumePct >= 3 && resumePct < 95 ? `Reanudar (${Math.round(resumePct)}%)` : current.watchLabel || 'Ver ahora';

  const isFramed = heroStyle === 'framed';

  const heroBody = (
    <section
      aria-label="Hero principal"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative w-full flex items-end overflow-hidden cp-app-bg ${
        isFramed
          ? 'min-h-[54vh] sm:min-h-[60vh] md:min-h-[66vh] max-h-[680px] cp-card border border-white/12 shadow-2xl shadow-black/70'
          : 'min-h-[60vh] sm:min-h-[68vh] md:min-h-[78vh] max-h-[820px]'
      }`}
    >
      {/* Active backdrop */}
      <div className="absolute inset-0 transition-opacity duration-500">
        <MediaArtwork
          key={current.id}
          src={current.backdropUrl || current.posterUrl}
          alt={`Fondo de ${current.title}`}
          title={current.title}
          tone={current.accentTone}
          variant="backdrop"
          loading="eager"
          className="w-full h-full"
          imgClassName="object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to right, var(--bg-app) 0%, color-mix(in srgb, var(--bg-app) 70%, transparent) 52%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, var(--bg-app) 0%, color-mix(in srgb, var(--bg-app) 35%, transparent) 45%, color-mix(in srgb, var(--bg-app) 45%, transparent) 100%)',
          }}
        />
      </div>

      {/* Content */}
      <div
        className={`relative z-10 w-full mx-auto ${
          isFramed
            ? 'px-5 sm:px-8 md:px-10 pb-7 sm:pb-10 pt-16'
            : 'max-w-[1400px] px-4 sm:px-6 md:px-10 pb-8 sm:pb-14 md:pb-18 pt-24 sm:pt-28'
        }`}
      >
        <div className="max-w-2xl space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-zinc-300">
            <span className="text-[var(--accent-text)] font-semibold">
              {current.mediaType === 'series' ? 'Serie destacada' : 'Película destacada'}
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span className="tabular-nums">{current.year}</span>
            {current.rating > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-white font-medium">
                  <Star className="w-3.5 h-3.5 fill-current text-[var(--accent-text)]" />
                  {formatRating(current.rating)}
                </span>
              </>
            )}
            {current.ageRating && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span>{current.ageRating}</span>
              </>
            )}
            {current.runtimeLabel && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span>{current.runtimeLabel}</span>
              </>
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.04] text-white">
            {current.title}
          </h1>

          {current.genres.length > 0 && (
            <p className="text-xs sm:text-sm text-zinc-300/90">
              {current.genres.slice(0, 4).join(' · ')}
            </p>
          )}

          {current.synopsis && (
            <p className="text-sm sm:text-base leading-relaxed text-zinc-200/90 line-clamp-3 max-w-xl">
              {current.synopsis}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
            {hasWatchLink && effectiveMode === 'external' ? (
              <a
                href={current.watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onExternalLaunch(current)}
                className="inline-flex items-center gap-2 px-6 py-3 cp-btn bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-semibold text-sm transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{watchText}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => (hasWatchLink ? onPlay(current) : onOpenDetail(current))}
                className="inline-flex items-center gap-2 px-6 py-3 cp-btn bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-semibold text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{hasWatchLink ? watchText : 'Sin enlace aún'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenDetail(current)}
              className="inline-flex items-center gap-2 px-5 py-3 cp-btn bg-white/12 hover:bg-white/20 text-white font-medium text-sm backdrop-blur-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Info className="w-4 h-4" />
              <span>Detalles</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleList(current)}
              className={`inline-flex items-center gap-2 px-4 py-3 cp-btn text-sm font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                inMyList
                  ? 'bg-white/18 text-white'
                  : 'bg-white/8 hover:bg-white/15 text-zinc-200 hover:text-white'
              }`}
            >
              {inMyList ? <Check className="w-4 h-4 text-[var(--accent-text)]" /> : <Bookmark className="w-4 h-4" />}
              <span>{inMyList ? 'En Mi Lista' : 'Mi Lista'}</span>
            </button>
          </div>
        </div>

        {/* Slide navigation controls */}
        {count > 1 && (
          <div className="mt-7 sm:mt-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1" role="tablist" aria-label="Seleccionar destacado">
              {titles.map((t, i) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={i === safeIndex}
                  aria-label={`Ver destacado ${i + 1}: ${t.title}`}
                  onClick={() => setIndex(i)}
                  className="py-2.5 px-1 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      i === safeIndex ? 'w-10 bg-[var(--accent)]' : 'w-5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Anterior destacado"
                onClick={() => setIndex((prev) => (prev - 1 + count) % count)}
                className="w-11 h-11 cp-btn bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Siguiente destacado"
                onClick={() => setIndex((prev) => (prev + 1) % count)}
                className="w-11 h-11 cp-btn bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );

  if (isFramed) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 pt-20 sm:pt-24">
        {heroBody}
      </div>
    );
  }

  return heroBody;
}
