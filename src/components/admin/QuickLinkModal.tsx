import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  isValidUrlInput,
  LIMITS,
  PLAYBACK_MODE_LABELS,
  type PlaybackMode,
  type TitleRecord,
} from '../../types';

interface QuickLinkModalProps {
  title: TitleRecord;
  onClose: () => void;
  onSave: (fields: {
    watchUrl: string;
    watchLabel: string;
    serverName: string;
    playbackMode: PlaybackMode;
  }) => Promise<void>;
}

export function QuickLinkModal({ title, onClose, onSave }: QuickLinkModalProps) {
  const [watchUrl, setWatchUrl] = useState(title.watchUrl);
  const [watchLabel, setWatchLabel] = useState(title.watchLabel || 'Ver ahora');
  const [serverName, setServerName] = useState(title.serverName || 'Servidor Principal');
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(title.playbackMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidUrlInput(watchUrl)) {
      setError('Introduce una URL válida que empiece por https:// o http:// (o déjala vacía).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        watchUrl: watchUrl.trim(),
        watchLabel: watchLabel.trim() || 'Ver ahora',
        serverName: serverName.trim(),
        playbackMode,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el enlace.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-link-heading"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-[#0F1219] border border-white/10 p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="quick-link-heading" className="font-display text-lg font-bold text-white">
              Editar botón «Ver»
            </h2>
            <p className="text-xs text-zinc-400 truncate mt-0.5">{title.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">URL de reproducción (MP4, .m3u8 o web HTTPS)</span>
            <input
              type="url"
              value={watchUrl}
              maxLength={LIMITS.urlMax}
              onChange={(e) => setWatchUrl(e.target.value)}
              placeholder="https://cdn.tudominio.com/video.m3u8"
              className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white font-mono placeholder:text-zinc-600 focus:border-[var(--accent)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Texto del botón</span>
              <input
                type="text"
                value={watchLabel}
                maxLength={LIMITS.watchLabelMax}
                onChange={(e) => setWatchLabel(e.target.value)}
                placeholder="Ver ahora"
                className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Nombre del servidor</span>
              <input
                type="text"
                value={serverName}
                maxLength={LIMITS.serverNameMax}
                onChange={(e) => setServerName(e.target.value)}
                placeholder="Cloudflare R2"
                className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">Modo de reproducción</span>
            <select
              value={playbackMode}
              onChange={(e) => setPlaybackMode(e.target.value as PlaybackMode)}
              className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)] cursor-pointer"
            >
              {(['default', 'native', 'embed', 'external'] as PlaybackMode[]).map((m) => (
                <option key={m} value={m}>
                  {PLAYBACK_MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Guardando...' : 'Guardar enlace'}
          </button>
        </div>
      </form>
    </div>
  );
}
