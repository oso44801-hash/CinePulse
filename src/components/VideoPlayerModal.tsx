import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { AlertCircle, ArrowLeft, Check, ExternalLink, X } from 'lucide-react';
import {
  isHlsUrl,
  isSafeMediaUrl,
  toEmbedUrl,
  type DefaultPlaybackMode,
  type LibraryItem,
  type TitleRecord,
} from '../types';

interface VideoPlayerModalProps {
  title: TitleRecord;
  mode: DefaultPlaybackMode | 'trailer';
  libraryItem?: LibraryItem;
  onClose: () => void;
  onSaveProgress: (progress: {
    progressPercent: number;
    lastPositionSec: number;
    durationSec: number;
  }) => void;
}

export function VideoPlayerModal({
  title,
  mode,
  libraryItem,
  onClose,
  onSaveProgress,
}: VideoPlayerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSavedAtRef = useRef<number>(0);
  const lastSavedPctRef = useRef<number>(libraryItem?.progressPercent || 0);
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const [streamError, setStreamError] = useState('');
  const [markedPct, setMarkedPct] = useState<number>(Math.round(libraryItem?.progressPercent || 0));

  const isTrailer = mode === 'trailer';
  const rawUrl = isTrailer ? title.trailerUrl : title.watchUrl;
  const safeUrl = isSafeMediaUrl(rawUrl) && !rawUrl.startsWith('/') ? rawUrl : '';
  const embedSrc = mode === 'embed' || isTrailer ? toEmbedUrl(safeUrl) : '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    if (mode !== 'native' || !safeUrl) return;
    const video = videoRef.current;
    if (!video) return;

    setStreamError('');
    let hls: Hls | null = null;
    const resumeSec = libraryItem && libraryItem.progressPercent < 95 ? libraryItem.lastPositionSec : 0;

    const handleLoadedMetadata = () => {
      if (resumeSec > 5 && Number.isFinite(video.duration) && resumeSec < video.duration - 10) {
        video.currentTime = resumeSec;
      }
    };

    const flushProgress = (force: boolean) => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const now = Date.now();
      const pct = Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100));
      if (!force) {
        if (now - lastSavedAtRef.current < 10000) return;
        if (Math.abs(pct - lastSavedPctRef.current) < 1.5) return;
      }
      if (pct < 1) return;
      lastSavedAtRef.current = now;
      lastSavedPctRef.current = pct;
      onSaveRef.current({
        progressPercent: pct,
        lastPositionSec: video.currentTime,
        durationSec: video.duration,
      });
    };

    const onTimeUpdate = () => flushProgress(false);
    const onPause = () => flushProgress(true);
    const onEnded = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      onSaveRef.current({
        progressPercent: 100,
        lastPositionSec: video.duration,
        durationSec: video.duration,
      });
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);

    if (isHlsUrl(safeUrl)) {
      if (Hls.isSupported()) {
        hls = new Hls({ enableWorker: true });
        hls.loadSource(safeUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            setStreamError(
              'No se pudo cargar el flujo HLS (.m3u8). Puede deberse a restricciones CORS del servidor o a un enlace caducado.',
            );
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = safeUrl;
      } else {
        setStreamError('Tu navegador no admite reproducción HLS nativa.');
      }
    } else {
      video.src = safeUrl;
      video.onerror = () => {
        setStreamError(
          'No se pudo reproducir este enlace directamente en el reproductor nativo. Prueba cambiar el modo a «Embebido (iframe)» o «Abrir en nueva pestaña».',
        );
      };
    }

    return () => {
      flushProgress(true);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.onerror = null;
      if (hls) {
        hls.destroy();
      } else {
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [mode, safeUrl, libraryItem]);

  function handleQuickMark(pct: number) {
    setMarkedPct(pct);
    onSaveProgress({
      progressPercent: pct,
      lastPositionSec: 0,
      durationSec: 0,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Reproduciendo ${title.title}`}
    >
      {/* Header */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-white truncate">
              {isTrailer ? `Tráiler · ${title.title}` : title.title}
            </h2>
            <p className="text-xs text-zinc-400 truncate">
              {isTrailer
                ? 'Vista previa oficial'
                : `${title.serverName || 'Servidor'} · ${
                    mode === 'native'
                      ? isHlsUrl(safeUrl)
                        ? 'HLS (.m3u8) integrado'
                        : 'MP4 integrado'
                      : 'Reproductor embebido'
                  }`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir enlace
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar reproductor"
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="max-w-6xl w-full mx-auto flex-1 flex items-center justify-center min-h-0">
        {!safeUrl ? (
          <div className="rounded-xl bg-[#10131A] border border-white/10 p-8 text-center max-w-md space-y-3">
            <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="font-semibold text-white">Enlace no válido o vacío</p>
            <p className="text-sm text-zinc-400">
              Solo se permiten direcciones HTTPS o HTTP válidas.
            </p>
          </div>
        ) : mode === 'native' ? (
          <div className="relative w-full aspect-video max-h-[76vh] rounded-xl overflow-hidden bg-black border border-white/10">
            <video
              ref={videoRef}
              controls
              autoPlay
              playsInline
              poster={isSafeMediaUrl(title.backdropUrl) ? title.backdropUrl : undefined}
              className="w-full h-full bg-black"
            />
            {streamError && (
              <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-6 text-center space-y-4">
                <AlertCircle className="w-9 h-9 text-amber-400" />
                <p className="text-sm text-zinc-200 max-w-md leading-relaxed">{streamError}</p>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold"
                >
                  <ExternalLink className="w-4 h-4" />
                  Abrir en nueva pestaña
                </a>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full aspect-video max-h-[76vh] rounded-xl overflow-hidden bg-black border border-white/10">
            <iframe
              src={embedSrc}
              title={title.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-forms allow-popups"
              className="w-full h-full border-0"
            />
          </div>
        )}
      </div>

      {/* Footer helper for embedded playback manual progress */}
      <div className="max-w-6xl w-full mx-auto pt-3 pb-10 sm:pb-2 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
        {mode === 'embed' && !isTrailer ? (
          <>
            <span>Los vídeos embebidos no informan su minuto exacto. Marca tu progreso:</span>
            <div className="flex items-center gap-1.5">
              {[25, 50, 75, 100].map((val) => {
                const active = markedPct === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleQuickMark(val)}
                    className={`px-2.5 py-1.5 rounded-md font-medium tabular-nums transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                        : 'bg-white/8 hover:bg-white/15 text-zinc-200'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {val === 100 ? 'Visto' : `${val}%`}
                  </button>
                );
              })}
            </div>
          </>
        ) : mode === 'native' ? (
          <span>Tu progreso se guarda automáticamente en este navegador al pausar o salir.</span>
        ) : (
          <span>Pulsa Esc para cerrar la vista previa.</span>
        )}
      </div>
    </div>
  );
}
