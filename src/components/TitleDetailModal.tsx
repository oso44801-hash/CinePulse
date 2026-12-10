import { useEffect } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ExternalLink,
  Film,
  Link2,
  Pencil,
  Play,
  Star,
  X,
} from 'lucide-react';
import {
  formatRating,
  formatSeconds,
  isSafeMediaUrl,
  PLAYBACK_MODE_LABELS,
  resolvePlaybackMode,
  type DefaultPlaybackMode,
  type LibraryItem,
  type TitleRecord,
} from '../types';
import { MediaArtwork } from './MediaArtwork';

interface TitleDetailModalProps {
  title: TitleRecord;
  defaultPlaybackMode: DefaultPlaybackMode;
  libraryItem?: LibraryItem;
  isAdmin: boolean;
  onClose: () => void;
  onPlay: (title: TitleRecord) => void;
  onPlayTrailer: (title: TitleRecord) => void;
  onExternalLaunch: (title: TitleRecord) => void;
  onToggleList: (title: TitleRecord) => void;
  onAdminEditLink?: (title: TitleRecord) => void;
  onAdminEditFull?: (title: TitleRecord) => void;
}

export function TitleDetailModal({
  title,
  defaultPlaybackMode,
  libraryItem,
  isAdmin,
  onClose,
  onPlay,
  onPlayTrailer,
  onExternalLaunch,
  onToggleList,
  onAdminEditLink,
  onAdminEditFull,
}: TitleDetailModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const hasWatchLink = isSafeMediaUrl(title.watchUrl);
  const hasTrailer = isSafeMediaUrl(title.trailerUrl);
  const effectiveMode = resolvePlaybackMode(title.playbackMode, defaultPlaybackMode);
  const inMyList = Boolean(libraryItem?.inMyList);
  const progress = Math.round(libraryItem?.progressPercent || 0);

  const watchButtonLabel =
    progress >= 3 && progress < 95
      ? `Reanudar (${progress}%)`
      : title.watchLabel || 'Ver ahora';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-0 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl min-h-screen sm:min-h-0 sm:max-h-[92vh] overflow-y-auto sm:rounded-2xl bg-[#0D1016] border border-white/10 shadow-2xl shadow-black/80"
      >
        {/* Sticky top navigation bar so Volver & Close are always accessible even while scrolling */}
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-gradient-to-b from-[#0D1016]/95 via-[#0D1016]/75 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-black/75 hover:bg-black/95 backdrop-blur-md border border-white/18 text-sm font-semibold text-white transition-colors cursor-pointer shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha"
            className="pointer-events-auto w-11 h-11 rounded-full bg-black/75 hover:bg-black/95 backdrop-blur-md border border-white/18 text-white flex items-center justify-center transition-colors cursor-pointer shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Panoramic backdrop */}
        <div className="relative -mt-[68px] h-64 sm:h-80 md:h-96 w-full overflow-hidden bg-[#10131A]">
          <MediaArtwork
            src={title.backdropUrl || title.posterUrl}
            alt={`Fondo de ${title.title}`}
            title={title.title}
            tone={title.accentTone}
            variant="backdrop"
            loading="eager"
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1016] via-[#0D1016]/40 to-black/30" />
        </div>

        {/* Body */}
        <div className="relative -mt-28 sm:-mt-32 px-5 sm:px-8 pb-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            {/* Poster */}
            <div className="w-32 sm:w-44 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-[#10131A] border border-white/15 shadow-2xl shadow-black/70">
              <MediaArtwork
                src={title.posterUrl || title.backdropUrl}
                alt={`Póster de ${title.title}`}
                title={title.title}
                subtitle={String(title.year)}
                tone={title.accentTone}
                className="w-full h-full"
              />
            </div>

            {/* Primary info */}
            <div className="flex-1 min-w-0 sm:pt-14 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-zinc-300">
                <span className="text-[var(--accent-text)] font-semibold">
                  {title.mediaType === 'series' ? 'Serie' : 'Película'}
                </span>
                {title.status === 'draft' && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="text-amber-300 font-medium">Borrador oculto</span>
                  </>
                )}
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="tabular-nums">{title.year}</span>
                {title.rating > 0 && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-white font-semibold">
                      <Star className="w-3.5 h-3.5 fill-current text-[var(--accent-text)]" />
                      {formatRating(title.rating)} / 10
                    </span>
                  </>
                )}
                {title.ageRating && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span>{title.ageRating}</span>
                  </>
                )}
                {title.runtimeLabel && (
                  <>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span>{title.runtimeLabel}</span>
                  </>
                )}
              </div>

              <h2
                id="detail-modal-title"
                className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
              >
                {title.title}
              </h2>

              {title.originalTitle && title.originalTitle !== title.title && (
                <p className="text-xs text-zinc-500">Título original: {title.originalTitle}</p>
              )}

              {title.genres.length > 0 && (
                <p className="text-xs sm:text-sm text-zinc-300">{title.genres.join(' · ')}</p>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {hasWatchLink && effectiveMode === 'external' ? (
                  <a
                    href={title.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onExternalLaunch(title)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{watchButtonLabel}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={!hasWatchLink}
                    onClick={() => onPlay(title)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:bg-zinc-800 disabled:text-zinc-500 text-[var(--accent-ink)] font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{hasWatchLink ? watchButtonLabel : 'Enlace no disponible'}</span>
                  </button>
                )}

                {hasTrailer && (
                  <button
                    type="button"
                    onClick={() => onPlayTrailer(title)}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-white/10 hover:bg-white/18 text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Film className="w-4 h-4" />
                    <span>Tráiler</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleList(title)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-white/8 hover:bg-white/15 text-zinc-200 hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {inMyList ? (
                    <Check className="w-4 h-4 text-[var(--accent-text)]" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                  <span>{inMyList ? 'En Mi Lista' : 'Añadir a Mi Lista'}</span>
                </button>
              </div>

              {hasWatchLink && effectiveMode !== 'external' && (
                <p className="text-xs text-zinc-500 pt-1">
                  {title.serverName ? `Servidor: ${title.serverName} · ` : ''}
                  {PLAYBACK_MODE_LABELS[effectiveMode]}
                </p>
              )}
              {hasWatchLink &&
                effectiveMode === 'external' &&
                title.serverName &&
                title.serverName !== 'Servidor Principal' && (
                  <p className="text-xs text-zinc-500 pt-1">Fuente: {title.serverName}</p>
                )}
            </div>
          </div>

          {progress > 0 && (
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-xs text-zinc-400 tabular-nums">
                <span>Tu progreso</span>
                <span>
                  {progress >= 95 ? 'Completado' : `${progress}%`}
                  {libraryItem?.durationSec
                    ? ` · ${formatSeconds(libraryItem.lastPositionSec)} / ${formatSeconds(libraryItem.durationSec)}`
                    : ''}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-[var(--accent)]" style={{ width: `${Math.min(100, progress)}%` }} />
              </div>
            </div>
          )}

          {/* Synopsis */}
          <div className="border-t border-white/8 pt-5 space-y-2">
            <h3 className="text-sm font-semibold text-white">Sinopsis</h3>
            <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-300 max-w-3xl">
              {title.synopsis || 'Sin sinopsis registrada todavía.'}
            </p>
          </div>

          {/* Admin shortcuts */}
          {isAdmin && (onAdminEditLink || onAdminEditFull) && (
            <div className="border-t border-white/8 pt-5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-400">Acciones de administrador</span>
              <div className="flex flex-wrap items-center gap-2">
                {onAdminEditLink && (
                  <button
                    type="button"
                    onClick={() => onAdminEditLink(title)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#151922] hover:bg-[#1E2430] border border-white/10 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    Cambiar link de «Ver»
                  </button>
                )}
                {onAdminEditFull && (
                  <button
                    type="button"
                    onClick={() => onAdminEditFull(title)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#151922] hover:bg-[#1E2430] border border-white/10 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar ficha completa
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bottom return button for comfortable one-handed mobile exit */}
          <div className="border-t border-white/8 pt-5 pb-10 sm:pb-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 rounded-xl bg-white/10 hover:bg-white/18 border border-white/10 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al menú principal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
