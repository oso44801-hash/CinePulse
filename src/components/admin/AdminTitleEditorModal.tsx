import { useEffect, useState } from 'react';
import { Loader2, Search, Star, X } from 'lucide-react';
import {
  AGE_RATINGS,
  emptyTitleForm,
  formatRating,
  isValidUrlInput,
  LIMITS,
  PLAYBACK_MODE_LABELS,
  type AccentTone,
  type MediaType,
  type PlaybackMode,
  type TitleFormInput,
  type TitleRecord,
  type TitleStatus,
  type TmdbSummary,
} from '../../types';
import { fetchTmdbDetails, searchTmdb } from '../../services/tmdbClient';
import { MediaArtwork } from '../MediaArtwork';

interface AdminTitleEditorModalProps {
  initial?: TitleRecord | null;
  onClose: () => void;
  onSave: (data: TitleFormInput, existingId?: string) => Promise<void>;
}

export function AdminTitleEditorModal({ initial, onClose, onSave }: AdminTitleEditorModalProps) {
  const [form, setForm] = useState<TitleFormInput>(() =>
    initial
      ? {
          title: initial.title,
          originalTitle: initial.originalTitle,
          mediaType: initial.mediaType,
          synopsis: initial.synopsis,
          year: initial.year,
          rating: initial.rating,
          ageRating: initial.ageRating,
          runtimeLabel: initial.runtimeLabel,
          genres: initial.genres,
          posterUrl: initial.posterUrl,
          backdropUrl: initial.backdropUrl,
          trailerUrl: initial.trailerUrl,
          watchUrl: initial.watchUrl,
          watchLabel: initial.watchLabel,
          serverName: initial.serverName,
          playbackMode: initial.playbackMode,
          status: initial.status,
          featuredHero: initial.featuredHero,
          isTrending: initial.isTrending,
          isNewRelease: initial.isNewRelease,
          isOriginal: initial.isOriginal,
          isForYou: initial.isForYou,
          isHiddenGem: initial.isHiddenGem,
          isShortWatch: initial.isShortWatch,
          isDailyPick: initial.isDailyPick,
          top10Rank: initial.top10Rank,
          tmdbId: initial.tmdbId,
          accentTone: initial.accentTone,
        }
      : emptyTitleForm(),
  );
  const [genresText, setGenresText] = useState((initial?.genres || []).join(', '));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Inline TMDB Autocomplete state
  const [tmdbOpen, setTmdbOpen] = useState(false);
  const [tmdbQuery, setTmdbQuery] = useState(initial?.title || '');
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [tmdbPickingId, setTmdbPickingId] = useState<number | null>(null);
  const [tmdbResults, setTmdbResults] = useState<TmdbSummary[]>([]);
  const [tmdbNotice, setTmdbNotice] = useState('');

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

  async function runTmdbLookup(customQuery?: string) {
    const q = (customQuery ?? tmdbQuery ?? form.title).trim();
    if (!q) {
      setTmdbNotice('Escribe un título primero para buscar en TMDB.');
      return;
    }
    setTmdbOpen(true);
    setTmdbQuery(q);
    setTmdbLoading(true);
    setTmdbNotice('');
    try {
      const hits = await searchTmdb(q, 'multi');
      setTmdbResults(hits.slice(0, 8));
      if (hits.length === 0) {
        setTmdbNotice('No hubo coincidencias en TMDB. Prueba con el título original.');
      }
    } catch (err) {
      setTmdbNotice(err instanceof Error ? err.message : 'No se pudo consultar TMDB.');
      setTmdbResults([]);
    } finally {
      setTmdbLoading(false);
    }
  }

  async function applyTmdbHit(hit: TmdbSummary) {
    setTmdbPickingId(hit.tmdbId);
    setTmdbNotice('');
    try {
      const detail = await fetchTmdbDetails(hit.mediaType, hit.tmdbId);
      setForm((prev) => ({
        ...prev,
        title: detail.title || prev.title,
        originalTitle: detail.originalTitle || prev.originalTitle,
        mediaType: detail.mediaType,
        synopsis: detail.synopsis || prev.synopsis,
        year: detail.year || prev.year,
        rating: detail.rating || prev.rating,
        ageRating: detail.ageRating || prev.ageRating,
        runtimeLabel: detail.runtimeLabel || prev.runtimeLabel,
        genres: detail.genres.length > 0 ? detail.genres : prev.genres,
        posterUrl: detail.posterUrl || prev.posterUrl,
        backdropUrl: detail.backdropUrl || prev.backdropUrl,
        trailerUrl: detail.trailerUrl || prev.trailerUrl,
        tmdbId: detail.tmdbId,
        // Critically preserve existing Watch link & playback configuration
        watchUrl: prev.watchUrl,
        watchLabel: prev.watchLabel,
        serverName: prev.serverName,
        playbackMode: prev.playbackMode,
      }));
      if (detail.genres.length > 0) {
        setGenresText(detail.genres.join(', '));
      }
      setTmdbOpen(false);
      setTmdbNotice('Datos completados desde TMDB. Tu enlace de «Ver» se mantuvo intacto.');
    } catch (err) {
      setTmdbNotice(err instanceof Error ? err.message : 'Error al cargar los detalles de TMDB.');
    } finally {
      setTmdbPickingId(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('El título es obligatorio.');
      return;
    }
    for (const [label, url] of [
      ['Póster', form.posterUrl],
      ['Fondo', form.backdropUrl],
      ['Tráiler', form.trailerUrl],
      ['Enlace Ver', form.watchUrl],
    ] as const) {
      if (!isValidUrlInput(url)) {
        setError(`La URL de ${label} no es válida. Debe empezar por https:// o http://.`);
        return;
      }
    }

    const parsedGenres = genresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean)
      .slice(0, LIMITS.genresMaxCount);

    setSaving(true);
    setError('');
    try {
      await onSave({ ...form, genres: parsedGenres }, initial?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el título.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-0 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-heading"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl min-h-screen sm:min-h-0 sm:max-h-[92vh] overflow-y-auto sm:rounded-2xl bg-[#0D1016] border border-white/10 shadow-2xl flex flex-col"
      >
        {/* Sticky header */}
        <div className="sticky top-0 z-10 bg-[#0D1016]/95 backdrop-blur-md px-6 py-4 border-b border-white/8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="editor-heading" className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {initial ? `Editar · ${initial.title}` : 'Nuevo título'}
            </h2>
            <p className="text-xs text-zinc-400">
              Completa manualmente o usa Autocompletar desde TMDB conservando tu enlace de «Ver».
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!tmdbOpen) {
                  setTmdbQuery(form.title);
                  if (form.title.trim()) void runTmdbLookup(form.title);
                  else setTmdbOpen(true);
                } else {
                  setTmdbOpen(false);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent)]/25 border border-[var(--accent-border)] text-[var(--accent-text)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Autocompletar desde TMDB
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar editor"
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-white/8 text-zinc-200 hover:text-white hover:bg-white/15 text-xs font-medium cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="sm:hidden">Volver</span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* TMDB inline lookup panel */}
          {tmdbOpen && (
            <div className="rounded-xl bg-[#11151E] border border-[var(--accent-border)] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={tmdbQuery}
                    onChange={(e) => setTmdbQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void runTmdbLookup();
                      }
                    }}
                    placeholder="Buscar película o serie en TMDB (es-ES)..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={tmdbLoading}
                  onClick={() => void runTmdbLookup()}
                  className="px-4 h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {tmdbLoading ? 'Buscando...' : 'Buscar en TMDB'}
                </button>
              </div>

              {tmdbNotice && <p className="text-xs text-amber-300">{tmdbNotice}</p>}

              {tmdbResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {tmdbResults.map((hit) => (
                    <button
                      key={`${hit.mediaType}-${hit.tmdbId}`}
                      type="button"
                      disabled={tmdbPickingId === hit.tmdbId}
                      onClick={() => void applyTmdbHit(hit)}
                      className="flex items-center gap-3 p-2 rounded-lg bg-[#0A0D13] hover:bg-white/8 border border-white/8 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-10 h-14 shrink-0 rounded overflow-hidden bg-zinc-900">
                        <MediaArtwork
                          src={hit.posterUrl}
                          alt={hit.title}
                          title={hit.title}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white truncate">{hit.title}</p>
                        <p className="text-[11px] text-zinc-400 flex items-center gap-1 tabular-nums">
                          <span>{hit.mediaType === 'series' ? 'Serie' : 'Película'}</span>
                          <span>·</span>
                          <span>{hit.year}</span>
                          {hit.rating > 0 && (
                            <>
                              <span>·</span>
                              <Star className="w-2.5 h-2.5 fill-current text-[var(--accent-text)]" />
                              <span>{formatRating(hit.rating)}</span>
                            </>
                          )}
                        </p>
                      </div>
                      {tmdbPickingId === hit.tmdbId && (
                        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-text)] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!tmdbOpen && tmdbNotice && (
            <p className="text-xs text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] rounded-lg px-3.5 py-2.5">
              {tmdbNotice}
            </p>
          )}

          {/* Watch button section */}
          <div className="space-y-3 pb-5 border-b border-white/8">
            <h3 className="text-sm font-semibold text-white">Botón «Ver» y reproducción</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs text-zinc-300">URL del vídeo o página (MP4, HLS .m3u8 o HTTPS)</span>
                <input
                  type="url"
                  value={form.watchUrl}
                  maxLength={LIMITS.urlMax}
                  onChange={(e) => setForm({ ...form, watchUrl: e.target.value })}
                  placeholder="https://pub-xxx.r2.dev/peliculas/ejemplo/master.m3u8"
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white font-mono placeholder:text-zinc-600 focus:border-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-zinc-300">Texto del botón</span>
                <input
                  type="text"
                  value={form.watchLabel}
                  maxLength={LIMITS.watchLabelMax}
                  onChange={(e) => setForm({ ...form, watchLabel: e.target.value })}
                  placeholder="Ver ahora"
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-zinc-300">Nombre del servidor</span>
                <input
                  type="text"
                  value={form.serverName}
                  maxLength={LIMITS.serverNameMax}
                  onChange={(e) => setForm({ ...form, serverName: e.target.value })}
                  placeholder="Cloudflare R2"
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-zinc-300">Modo de reproducción</span>
                <select
                  value={form.playbackMode}
                  onChange={(e) => setForm({ ...form, playbackMode: e.target.value as PlaybackMode })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  {(['default', 'native', 'embed', 'external'] as PlaybackMode[]).map((m) => (
                    <option key={m} value={m}>
                      {PLAYBACK_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-zinc-300">Estado de publicación</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as TitleStatus })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  <option value="published">Publicado (visible para usuarios)</option>
                  <option value="draft">Borrador (solo admin)</option>
                </select>
              </label>
            </div>
          </div>

          {/* Core metadata */}
          <div className="space-y-3 pb-5 border-b border-white/8">
            <h3 className="text-sm font-semibold text-white">Datos de la ficha</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <label className="block space-y-1.5 md:col-span-6">
                <span className="text-xs text-zinc-300">Título *</span>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.titleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1.5 md:col-span-4">
                <span className="text-xs text-zinc-300">Título original</span>
                <input
                  type="text"
                  maxLength={LIMITS.originalTitleMax}
                  value={form.originalTitle}
                  onChange={(e) => setForm({ ...form, originalTitle: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
                />
              </label>
              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs text-zinc-300">Tipo</span>
                <select
                  value={form.mediaType}
                  onChange={(e) => setForm({ ...form, mediaType: e.target.value as MediaType })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  <option value="movie">Película</option>
                  <option value="series">Serie</option>
                </select>
              </label>

              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs text-zinc-300">Año</span>
                <input
                  type="number"
                  min={LIMITS.yearMin}
                  max={LIMITS.yearMax}
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white tabular-nums"
                />
              </label>
              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs text-zinc-300">Nota (0-10)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={10}
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white tabular-nums"
                />
              </label>
              <label className="block space-y-1.5 md:col-span-2">
                <span className="text-xs text-zinc-300">Edad</span>
                <select
                  value={AGE_RATINGS.includes(form.ageRating as (typeof AGE_RATINGS)[number]) ? form.ageRating : '+12'}
                  onChange={(e) => setForm({ ...form, ageRating: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  {AGE_RATINGS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5 md:col-span-3">
                <span className="text-xs text-zinc-300">Duración / Temporadas</span>
                <input
                  type="text"
                  maxLength={LIMITS.runtimeMax}
                  value={form.runtimeLabel}
                  onChange={(e) => setForm({ ...form, runtimeLabel: e.target.value })}
                  placeholder="2 h 14 min o 2 temporadas"
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white"
                />
              </label>
              <label className="block space-y-1.5 md:col-span-3">
                <span className="text-xs text-zinc-300">Tono de respaldo</span>
                <select
                  value={form.accentTone}
                  onChange={(e) => setForm({ ...form, accentTone: e.target.value as AccentTone })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  <option value="slate">Grafito</option>
                  <option value="emerald">Esmeralda</option>
                  <option value="crimson">Carmesí</option>
                  <option value="amber">Ámbar</option>
                </select>
              </label>

              <label className="block space-y-1.5 md:col-span-12">
                <span className="text-xs text-zinc-300">Géneros (separados por comas, máx. 8)</span>
                <input
                  type="text"
                  value={genresText}
                  onChange={(e) => setGenresText(e.target.value)}
                  placeholder="Ciencia ficción, Suspense, Drama"
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white"
                />
              </label>

              <label className="block space-y-1.5 md:col-span-12">
                <span className="text-xs text-zinc-300">Sinopsis</span>
                <textarea
                  rows={3}
                  maxLength={LIMITS.synopsisMax}
                  value={form.synopsis}
                  onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                  className="w-full p-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white leading-relaxed focus:border-[var(--accent)]"
                />
              </label>
            </div>
          </div>

          {/* Media URLs + live preview */}
          <div className="space-y-3 pb-5 border-b border-white/8">
            <h3 className="text-sm font-semibold text-white">Imágenes y tráiler</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-8 space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs text-zinc-300">URL del póster (vertical 2:3)</span>
                  <input
                    type="text"
                    maxLength={LIMITS.urlMax}
                    value={form.posterUrl}
                    onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
                    placeholder="https://image.tmdb.org/t/p/w500/..."
                    className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white font-mono"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-zinc-300">URL del fondo panorámico (16:9)</span>
                  <input
                    type="text"
                    maxLength={LIMITS.urlMax}
                    value={form.backdropUrl}
                    onChange={(e) => setForm({ ...form, backdropUrl: e.target.value })}
                    placeholder="https://image.tmdb.org/t/p/w1280/..."
                    className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white font-mono"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs text-zinc-300">URL del tráiler (YouTube / Vimeo)</span>
                  <input
                    type="url"
                    maxLength={LIMITS.urlMax}
                    value={form.trailerUrl}
                    onChange={(e) => setForm({ ...form, trailerUrl: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white font-mono"
                  />
                </label>
              </div>
              <div className="md:col-span-4 flex items-end gap-3">
                <div className="w-24 aspect-[2/3] rounded-lg overflow-hidden border border-white/10 shrink-0">
                  <MediaArtwork
                    src={form.posterUrl}
                    alt="Vista previa póster"
                    title={form.title || 'Póster'}
                    tone={form.accentTone}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 aspect-video rounded-lg overflow-hidden border border-white/10">
                  <MediaArtwork
                    src={form.backdropUrl || form.posterUrl}
                    alt="Vista previa fondo"
                    title={form.title || 'Fondo'}
                    tone={form.accentTone}
                    variant="backdrop"
                    className="w-full h-full"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Home placement */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Ubicación en Inicio</h3>
              <p className="text-xs text-zinc-400">
                Elige en qué filas curadas de la pantalla principal aparecerá este título.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 items-center">
              {(
                [
                  { key: 'featuredHero', label: 'Hero principal' },
                  { key: 'isForYou', label: 'Para ti' },
                  { key: 'isHiddenGem', label: 'Descubrimientos ocultos' },
                  { key: 'isShortWatch', label: 'Ver en minutos' },
                  { key: 'isDailyPick', label: 'Pool Selección del día' },
                  { key: 'isTrending', label: 'Tendencias (extra)' },
                  { key: 'isNewRelease', label: 'Estrenos (extra)' },
                  { key: 'isOriginal', label: 'Originales (extra)' },
                ] as const
              ).map((flag) => (
                <label
                  key={flag.key}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-zinc-200 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={form[flag.key]}
                    onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                    className="accent-[var(--accent)] w-4 h-4 shrink-0"
                  />
                  <span className="leading-tight">{flag.label}</span>
                </label>
              ))}
              <label className="block col-span-2 sm:col-span-1">
                <span className="sr-only">Puesto Top 10</span>
                <select
                  value={form.top10Rank}
                  onChange={(e) => setForm({ ...form, top10Rank: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white cursor-pointer"
                >
                  <option value={0}>Top 10: No</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      Top 10: #{n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-4 py-3">
              {error}
            </p>
          )}
        </div>

        {/* Sticky footer */}
        <div className="sticky bottom-0 bg-[#0D1016]/95 backdrop-blur-md px-6 pt-4 pb-14 sm:pb-4 border-t border-white/8 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Crear título'}
          </button>
        </div>
      </form>
    </div>
  );
}
