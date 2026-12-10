import { ArrowLeft, BookmarkX, ExternalLink, Play, RotateCcw, Star } from 'lucide-react';
import {
  formatRating,
  formatSeconds,
  isSafeMediaUrl,
  resolvePlaybackMode,
  type DefaultPlaybackMode,
  type LibraryItem,
  type TitleRecord,
} from '../types';
import { MediaArtwork } from './MediaArtwork';

interface MyListViewProps {
  titles: TitleRecord[];
  library: Record<string, LibraryItem>;
  defaultPlaybackMode: DefaultPlaybackMode;
  onSelect: (title: TitleRecord) => void;
  onPlay: (title: TitleRecord) => void;
  onExternalLaunch: (title: TitleRecord) => void;
  onToggleList: (title: TitleRecord) => void;
  onResetProgress: (title: TitleRecord) => void;
  onGoExplore: () => void;
  onBackHome: () => void;
}

export function MyListView({
  titles,
  library,
  defaultPlaybackMode,
  onSelect,
  onPlay,
  onExternalLaunch,
  onToggleList,
  onResetProgress,
  onGoExplore,
  onBackHome,
}: MyListViewProps) {
  const byId = new Map(titles.map((t) => [t.id, t]));

  const saved = Object.values(library)
    .filter((entry) => entry.inMyList && byId.has(entry.titleId))
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .map((entry) => ({ entry, title: byId.get(entry.titleId)! }));

  const inProgress = Object.values(library)
    .filter((entry) => entry.progressPercent > 0 && byId.has(entry.titleId))
    .sort((a, b) => (b.lastWatchedAtMs || b.updatedAtMs) - (a.lastWatchedAtMs || a.updatedAtMs))
    .map((entry) => ({ entry, title: byId.get(entry.titleId)! }));

  const isEmpty = saved.length === 0 && inProgress.length === 0;

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 pt-24 pb-12 space-y-12">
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
          Mi Lista
        </h1>
        <p className="text-sm text-zinc-400">
          Tus títulos guardados y progreso de visualización privados, guardados en este navegador.
        </p>
      </div>

      {isEmpty ? (
        <div className="rounded-xl bg-[#0F1115] border border-white/8 py-20 px-6 text-center space-y-4">
          <p className="font-display text-xl font-semibold text-white">Tu lista está vacía</p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Guarda películas y series desde cualquier ficha o empieza a reproducir un título para
            ver aquí tu progreso automáticamente.
          </p>
          <button
            type="button"
            onClick={onGoExplore}
            className="px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors cursor-pointer"
          >
            Explorar catálogo
          </button>
        </div>
      ) : (
        <>
          {inProgress.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-white/8 pb-3">
                <h2 className="font-display text-xl font-bold text-white">Progreso reciente</h2>
                <span className="text-xs text-zinc-500 tabular-nums">{inProgress.length}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {inProgress.map(({ entry, title }) => {
                  const pct = Math.min(100, Math.round(entry.progressPercent));
                  const hasWatchLink = Boolean(title.watchUrl && isSafeMediaUrl(title.watchUrl));
                  const effectiveMode = resolvePlaybackMode(title.playbackMode, defaultPlaybackMode);
                  const mediaThumb = (
                    <>
                      <MediaArtwork
                        src={title.backdropUrl || title.posterUrl}
                        alt={title.title}
                        title={title.title}
                        tone={title.accentTone}
                        variant="backdrop"
                        className="w-full h-full"
                        imgClassName="transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                      <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="w-12 h-12 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center">
                          {hasWatchLink && effectiveMode === 'external' ? (
                            <ExternalLink className="w-5 h-5" />
                          ) : (
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          )}
                        </span>
                      </span>
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                        <div className="h-full bg-[var(--accent)]" style={{ width: `${Math.max(4, pct)}%` }} />
                      </div>
                    </>
                  );
                  return (
                    <article
                      key={title.id}
                      className="group rounded-xl overflow-hidden bg-[#0F1115] border border-white/8 flex flex-col"
                    >
                      {hasWatchLink && effectiveMode === 'external' ? (
                        <a
                          href={title.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onExternalLaunch(title)}
                          className="relative block aspect-video w-full overflow-hidden bg-[#10131A] cursor-pointer text-left"
                        >
                          {mediaThumb}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => (hasWatchLink ? onPlay(title) : onSelect(title))}
                          className="relative aspect-video w-full overflow-hidden bg-[#10131A] cursor-pointer text-left"
                        >
                          {mediaThumb}
                        </button>
                      )}
                      <div className="p-4 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onSelect(title)}
                          className="min-w-0 text-left cursor-pointer"
                        >
                          <h3 className="text-sm font-semibold text-white truncate hover:text-[var(--accent-text)] transition-colors">
                            {title.title}
                          </h3>
                          <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                            {pct >= 95 ? 'Completado' : `${pct}% visto`}
                            {entry.durationSec > 0 && pct < 95
                              ? ` · ${formatSeconds(entry.lastPositionSec)} / ${formatSeconds(entry.durationSec)}`
                              : ''}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onResetProgress(title)}
                          title="Borrar progreso"
                          aria-label={`Borrar progreso de ${title.title}`}
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {saved.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-white/8 pb-3">
                <h2 className="font-display text-xl font-bold text-white">Guardados</h2>
                <span className="text-xs text-zinc-500 tabular-nums">{saved.length}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
                {saved.map(({ title }) => (
                  <article key={title.id} className="group space-y-2">
                    <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#10131A] border border-white/8">
                      <button
                        type="button"
                        onClick={() => onSelect(title)}
                        className="block w-full h-full cursor-pointer text-left"
                      >
                        <MediaArtwork
                          src={title.posterUrl || title.backdropUrl}
                          alt={title.title}
                          title={title.title}
                          subtitle={String(title.year)}
                          tone={title.accentTone}
                          className="w-full h-full"
                          imgClassName="transition-transform duration-200 group-hover:scale-105"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleList(title)}
                        title="Quitar de Mi Lista"
                        aria-label={`Quitar ${title.title} de Mi Lista`}
                        className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/70 hover:bg-black/90 text-zinc-200 hover:text-white flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <BookmarkX className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-0.5 px-0.5">
                      <h3 className="text-sm font-semibold text-white truncate">{title.title}</h3>
                      <p className="text-xs text-zinc-400 flex items-center gap-1.5 tabular-nums">
                        <span>{title.year}</span>
                        {title.rating > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-zinc-200">
                              <Star className="w-3 h-3 fill-current text-[var(--accent-text)]" />
                              {formatRating(title.rating)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
