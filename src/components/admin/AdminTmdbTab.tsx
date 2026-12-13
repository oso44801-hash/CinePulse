import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Flame,
  ListPlus,
  Loader2,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  formatRating,
  isShortRuntimeLabel,
  isValidUrlInput,
  LIMITS,
  PLAYBACK_MODE_LABELS,
  type MediaType,
  type PlaybackMode,
  type TitleFormInput,
  type TitleStatus,
  type TmdbDetail,
  type TmdbSummary,
} from '../../types';
import {
  batchMatchTmdb,
  fetchTmdbDetails,
  fetchTmdbStatus,
  fetchTmdbTrending,
  searchTmdb,
  type TmdbStatus,
} from '../../services/tmdbClient';
import { MediaArtwork } from '../MediaArtwork';

interface AdminTmdbTabProps {
  existingTmdbIds: Set<number>;
  onImportSingle: (input: TitleFormInput) => Promise<void>;
  onImportBatch: (inputs: TitleFormInput[]) => Promise<number>;
}

type SubMode = 'search' | 'trending' | 'batch';

interface ParsedBatchLine {
  id: string;
  rawLine: string;
  query: string;
  hint: 'auto' | 'movie' | 'series';
  watchUrl: string;
}

interface BatchPreviewRow {
  id: string;
  selected: boolean;
  found: boolean;
  query: string;
  title: string;
  originalTitle: string;
  mediaType: MediaType;
  year: number;
  rating: number;
  ageRating: string;
  runtimeLabel: string;
  synopsis: string;
  genres: string[];
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  tmdbId: number;
  watchUrl: string;
  serverName: string;
  playbackMode: PlaybackMode;
  status: TitleStatus;
  alreadyExists: boolean;
}

function parseBatchLines(text: string): ParsedBatchLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  return lines.slice(0, LIMITS.batchMaxLines).map((rawLine, idx) => {
    const parts = rawLine.split('|');
    let left = (parts[0] || '').trim();
    const watchUrl = parts.slice(1).join('|').trim();

    let hint: 'auto' | 'movie' | 'series' = 'auto';
    const serieMatch = left.match(/^\[(serie|series|tv)\]\s*/i);
    const movieMatch = left.match(/^\[(pelicula|película|cine|movie)\]\s*/i);
    if (serieMatch) {
      hint = 'series';
      left = left.slice(serieMatch[0].length).trim();
    } else if (movieMatch) {
      hint = 'movie';
      left = left.slice(movieMatch[0].length).trim();
    }

    return {
      id: `row_${idx}_${Date.now()}`,
      rawLine,
      query: left.slice(0, 150),
      hint,
      watchUrl: watchUrl.slice(0, LIMITS.urlMax),
    };
  });
}

export function AdminTmdbTab({
  existingTmdbIds,
  onImportSingle,
  onImportBatch,
}: AdminTmdbTabProps) {
  const [subMode, setSubMode] = useState<SubMode>('search');
  const [status, setStatus] = useState<TmdbStatus | null>(null);
  const [statusError, setStatusError] = useState('');

  // Quick search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<'multi' | 'movie' | 'series'>('multi');
  const [searchResults, setSearchResults] = useState<TmdbSummary[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Trending
  const [trendType, setTrendType] = useState<'all' | 'movie' | 'series'>('all');
  const [trendResults, setTrendResults] = useState<TmdbSummary[]>([]);
  const [trendBusy, setTrendBusy] = useState(false);
  const [trendError, setTrendError] = useState('');

  // Quick single-paste modal
  const [pickedDetail, setPickedDetail] = useState<TmdbDetail | null>(null);
  const [pickingId, setPickingId] = useState<number | null>(null);
  const [singleWatchUrl, setSingleWatchUrl] = useState('');
  const [singleWatchLabel, setSingleWatchLabel] = useState('Ver ahora');
  const [singleServer, setSingleServer] = useState('Servidor Principal');
  const [singleMode, setSingleMode] = useState<PlaybackMode>('default');
  const [singleStatus, setSingleStatus] = useState<TitleStatus>('published');
  const [singleHero, setSingleHero] = useState(false);
  const [singleTrending, setSingleTrending] = useState(false);
  const [singleRelease, setSingleRelease] = useState(true);
  const [singleOriginal, setSingleOriginal] = useState(false);
  const [singleForYou, setSingleForYou] = useState(false);
  const [singleHiddenGem, setSingleHiddenGem] = useState(false);
  const [singleShortWatch, setSingleShortWatch] = useState(false);
  const [singleDailyPick, setSingleDailyPick] = useState(false);
  const [singleSaving, setSingleSaving] = useState(false);
  const [singleErr, setSingleErr] = useState('');

  // Batch import
  const [batchText, setBatchText] = useState('');
  const [batchServer, setBatchServer] = useState('Servidor Principal');
  const [batchMode, setBatchMode] = useState<PlaybackMode>('default');
  const [batchDefaultStatus, setBatchDefaultStatus] = useState<TitleStatus>('published');
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [batchRows, setBatchRows] = useState<BatchPreviewRow[]>([]);
  const [batchError, setBatchError] = useState('');
  const [batchSaving, setBatchSaving] = useState(false);
  const cancelRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetchTmdbStatus()
      .then((s) => {
        if (active) setStatus(s);
      })
      .catch((err) => {
        if (active) setStatusError(err instanceof Error ? err.message : 'No se pudo verificar TMDB.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (subMode !== 'trending' || !status?.configured) return;
    let active = true;
    setTrendBusy(true);
    setTrendError('');
    fetchTmdbTrending(trendType)
      .then((list) => {
        if (active) setTrendResults(list);
      })
      .catch((err) => {
        if (active) setTrendError(err instanceof Error ? err.message : 'Error cargando tendencias.');
      })
      .finally(() => {
        if (active) setTrendBusy(false);
      });
    return () => {
      active = false;
    };
  }, [subMode, trendType, status?.configured]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchBusy(true);
    setSearchError('');
    try {
      const list = await searchTmdb(searchQuery, searchType);
      setSearchResults(list);
      if (list.length === 0) setSearchError('Sin resultados en español para esa búsqueda.');
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Error consultando TMDB.');
      setSearchResults([]);
    } finally {
      setSearchBusy(false);
    }
  }

  async function openQuickImport(item: TmdbSummary) {
    setPickingId(item.tmdbId);
    setSingleErr('');
    try {
      const full = await fetchTmdbDetails(item.mediaType, item.tmdbId);
      setPickedDetail(full);
      setSingleWatchUrl('');
      setSingleWatchLabel('Ver ahora');
      setSingleServer('Servidor Principal');
      setSingleMode('default');
      setSingleStatus('published');
      setSingleHero(false);
      setSingleTrending(subMode === 'trending');
      setSingleRelease(full.year >= new Date().getFullYear() - 1);
      setSingleOriginal(false);
      setSingleForYou(false);
      setSingleHiddenGem(false);
      setSingleShortWatch(isShortRuntimeLabel(full.runtimeLabel));
      setSingleDailyPick(false);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'No se pudieron obtener los detalles.');
    } finally {
      setPickingId(null);
    }
  }

  async function saveQuickImport(e: React.FormEvent) {
    e.preventDefault();
    if (!pickedDetail) return;
    if (!isValidUrlInput(singleWatchUrl)) {
      setSingleErr('La URL de «Ver» debe comenzar con https:// o http:// (o quedar vacía).');
      return;
    }
    setSingleSaving(true);
    setSingleErr('');
    try {
      await onImportSingle({
        title: pickedDetail.title,
        originalTitle: pickedDetail.originalTitle,
        mediaType: pickedDetail.mediaType,
        synopsis: pickedDetail.synopsis,
        year: pickedDetail.year,
        rating: pickedDetail.rating,
        ageRating: pickedDetail.ageRating,
        runtimeLabel: pickedDetail.runtimeLabel,
        genres: pickedDetail.genres,
        posterUrl: pickedDetail.posterUrl,
        backdropUrl: pickedDetail.backdropUrl,
        trailerUrl: pickedDetail.trailerUrl,
        watchUrl: singleWatchUrl.trim(),
        watchLabel: singleWatchLabel.trim() || 'Ver ahora',
        serverName: singleServer.trim(),
        playbackMode: singleMode,
        status: singleStatus,
        featuredHero: singleHero,
        isTrending: singleTrending,
        isNewRelease: singleRelease,
        isOriginal: singleOriginal,
        isForYou: singleForYou,
        isHiddenGem: singleHiddenGem,
        isShortWatch: singleShortWatch,
        isDailyPick: singleDailyPick,
        top10Rank: 0,
        tmdbId: pickedDetail.tmdbId,
        accentTone: 'slate',
      });
      setPickedDetail(null);
    } catch (err) {
      setSingleErr(err instanceof Error ? err.message : 'No se pudo guardar en el catálogo.');
    } finally {
      setSingleSaving(false);
    }
  }

  async function runBatchResolve() {
    const parsed = parseBatchLines(batchText);
    if (parsed.length === 0) {
      setBatchError('Pega al menos una línea con formato «Título | URL» (o solo el título).');
      return;
    }
    cancelRef.current = false;
    setBatchRunning(true);
    setBatchError('');
    setBatchRows([]);
    setBatchProgress({ done: 0, total: parsed.length });

    const CHUNK = 5;
    const accumulated: BatchPreviewRow[] = [];

    try {
      for (let i = 0; i < parsed.length; i += CHUNK) {
        if (cancelRef.current) break;
        const slice = parsed.slice(i, i + CHUNK);
        const matches = await batchMatchTmdb(
          slice.map((s) => ({ query: s.query, hint: s.hint })),
        );

        slice.forEach((line, idx) => {
          const match = matches[idx];
          const detail = match?.detail;
          const dup = detail ? existingTmdbIds.has(detail.tmdbId) : false;
          if (detail) {
            accumulated.push({
              id: line.id,
              selected: !dup,
              found: true,
              query: line.query,
              title: detail.title,
              originalTitle: detail.originalTitle,
              mediaType: detail.mediaType,
              year: detail.year,
              rating: detail.rating,
              ageRating: detail.ageRating,
              runtimeLabel: detail.runtimeLabel,
              synopsis: detail.synopsis,
              genres: detail.genres,
              posterUrl: detail.posterUrl,
              backdropUrl: detail.backdropUrl,
              trailerUrl: detail.trailerUrl,
              tmdbId: detail.tmdbId,
              watchUrl: line.watchUrl,
              serverName: batchServer.trim(),
              playbackMode: batchMode,
              status: batchDefaultStatus,
              alreadyExists: dup,
            });
          } else {
            accumulated.push({
              id: line.id,
              selected: false,
              found: false,
              query: line.query,
              title: line.query,
              originalTitle: line.query,
              mediaType: line.hint === 'series' ? 'series' : 'movie',
              year: new Date().getFullYear(),
              rating: 0,
              ageRating: '+12',
              runtimeLabel: '',
              synopsis: '',
              genres: [],
              posterUrl: '',
              backdropUrl: '',
              trailerUrl: '',
              tmdbId: 0,
              watchUrl: line.watchUrl,
              serverName: batchServer.trim(),
              playbackMode: batchMode,
              status: 'draft',
              alreadyExists: false,
            });
          }
        });

        setBatchRows([...accumulated]);
        setBatchProgress({ done: Math.min(parsed.length, i + slice.length), total: parsed.length });
      }
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Error durante la importación en lote.');
    } finally {
      setBatchRunning(false);
    }
  }

  async function saveBatchSelected() {
    const selected = batchRows.filter((r) => r.selected && r.title.trim().length > 0);
    if (selected.length === 0) {
      setBatchError('Marca al menos una fila para guardar.');
      return;
    }
    const invalidRow = selected.find((r) => !isValidUrlInput(r.watchUrl));
    if (invalidRow) {
      setBatchError(`URL inválida en «${invalidRow.title}». Debe iniciar con https:// o http://.`);
      return;
    }

    setBatchSaving(true);
    setBatchError('');
    try {
      const inputs: TitleFormInput[] = selected.map((r) => ({
        title: r.title.trim(),
        originalTitle: r.originalTitle || r.title.trim(),
        mediaType: r.mediaType,
        synopsis: r.synopsis,
        year: r.year,
        rating: r.rating,
        ageRating: r.ageRating,
        runtimeLabel: r.runtimeLabel,
        genres: r.genres,
        posterUrl: r.posterUrl,
        backdropUrl: r.backdropUrl,
        trailerUrl: r.trailerUrl,
        watchUrl: r.watchUrl.trim(),
        watchLabel: 'Ver ahora',
        serverName: r.serverName.trim(),
        playbackMode: r.playbackMode,
        status: r.status,
        featuredHero: false,
        isTrending: false,
        isNewRelease: r.year >= new Date().getFullYear() - 1,
        isOriginal: false,
        isForYou: false,
        isHiddenGem: false,
        isShortWatch: isShortRuntimeLabel(r.runtimeLabel),
        isDailyPick: false,
        top10Rank: 0,
        tmdbId: r.tmdbId,
        accentTone: 'slate',
      }));
      await onImportBatch(inputs);
      setBatchRows([]);
      setBatchText('');
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'No se pudieron guardar los títulos.');
    } finally {
      setBatchSaving(false);
    }
  }

  const totalRawLines = batchText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#')).length;

  const selectedCount = batchRows.filter((r) => r.selected).length;

  function renderResultGrid(items: TmdbSummary[]) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {items.map((item) => {
          const exists = existingTmdbIds.has(item.tmdbId);
          const loadingThis = pickingId === item.tmdbId;
          return (
            <article key={`${item.mediaType}-${item.tmdbId}`} className="group space-y-2">
              <button
                type="button"
                disabled={loadingThis}
                onClick={() => void openQuickImport(item)}
                className="relative block w-full aspect-[2/3] rounded-xl overflow-hidden bg-[#10131A] border border-white/10 hover:border-[var(--accent)] transition-all cursor-pointer text-left"
              >
                <MediaArtwork
                  src={item.posterUrl}
                  alt={item.title}
                  title={item.title}
                  subtitle={String(item.year)}
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent flex items-end p-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <span className="text-xs font-semibold text-white">
                    {loadingThis ? 'Cargando ficha...' : exists ? 'Importar otra vez' : 'Elegir y pegar link'}
                  </span>
                </div>
                {loadingThis && (
                  <span className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-text)]" />
                  </span>
                )}
              </button>
              <div className="space-y-0.5 px-0.5">
                <h3 className="text-xs font-semibold text-white truncate">{item.title}</h3>
                <p className="text-[11px] text-zinc-400 flex items-center gap-1 tabular-nums">
                  <span>{item.mediaType === 'series' ? 'Serie' : 'Cine'}</span>
                  <span>·</span>
                  <span>{item.year}</span>
                  {item.rating > 0 && (
                    <>
                      <span>·</span>
                      <Star className="w-2.5 h-2.5 fill-current text-[var(--accent-text)]" />
                      <span>{formatRating(item.rating)}</span>
                    </>
                  )}
                </p>
                {exists && (
                  <p className="text-[11px] text-emerald-400">Ya en catálogo</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status notice if TMDB_API_KEY missing */}
      {statusError && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-500/30 p-4 text-sm text-rose-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{statusError}</p>
        </div>
      )}

      {status && !status.configured && (
        <div className="rounded-xl bg-[#0F1219] border border-amber-500/30 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-amber-300">
            Configura tu clave gratuita de TMDB en el servidor
          </h3>
          <p className="text-sm text-zinc-300 leading-relaxed">
            La clave <code className="font-mono text-white">TMDB_API_KEY</code> se guarda solo en el
            servidor (nunca se expone en el navegador). Acepta tanto la clave API v3 como el token
            Bearer v4 de{' '}
            <a
              href="https://www.themoviedb.org/settings/api"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent-text)] underline"
            >
              themoviedb.org/settings/api
            </a>
            .
          </p>
          <ol className="text-xs text-zinc-400 space-y-1 list-decimal list-inside">
            <li>En AI Studio: abre Ajustes → Secrets y crea <code className="font-mono text-zinc-200">TMDB_API_KEY</code>.</li>
            <li>En Netlify: Site configuration → Environment variables → <code className="font-mono text-zinc-200">TMDB_API_KEY</code>.</li>
            <li>Reinicia o redespliega y vuelve a esta pestaña.</li>
          </ol>
        </div>
      )}

      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#10131A] border border-white/10">
          {(
            [
              { id: 'search', label: 'Búsqueda rápida', icon: Search },
              { id: 'trending', label: 'Tendencias semanales', icon: Flame },
              { id: 'batch', label: 'Lote (Título | URL)', icon: ListPlus },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  subMode === tab.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {status?.configured && (
          <span className="text-xs text-zinc-400">
            TMDB conectado en es-ES ({status.authMode === 'v4-bearer' ? 'Token Bearer v4' : 'Clave API v3'})
          </span>
        )}
      </div>

      {/* Mode 1: Quick Search */}
      {subMode === 'search' && (
        <div className="space-y-6">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ej. Dune: Parte Dos, Severance, Interstellar..."
                className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#10131A] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-[var(--accent)]"
              />
            </div>
            <select
              value={searchType}
              onChange={(e) => setSearchType(e.target.value as 'multi' | 'movie' | 'series')}
              className="h-11 px-3 rounded-lg bg-[#10131A] border border-white/10 text-sm text-zinc-200 cursor-pointer"
            >
              <option value="multi">Películas y series</option>
              <option value="movie">Solo películas</option>
              <option value="series">Solo series</option>
            </select>
            <button
              type="submit"
              disabled={searchBusy || !status?.configured}
              className="h-11 px-5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {searchBusy ? 'Buscando...' : 'Buscar'}
            </button>
          </form>

          {searchError && <p className="text-sm text-amber-300">{searchError}</p>}

          {searchResults.length > 0 ? (
            renderResultGrid(searchResults)
          ) : (
            !searchBusy &&
            !searchError && (
              <div className="rounded-xl bg-[#0D1016] border border-white/8 py-14 px-6 text-center space-y-2">
                <p className="text-sm font-medium text-white">Busca un título para importarlo en segundos</p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Al hacer clic en un resultado se rellenan sinopsis, año, nota, géneros, duración,
                  póster, fondo y tráiler en español. Solo tendrás que pegar tu enlace de «Ver».
                </p>
              </div>
            )
          )}
        </div>
      )}

      {/* Mode 2: Weekly Trending */}
      {subMode === 'trending' && (
        <div className="space-y-5">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'Todo' },
                { id: 'movie', label: 'Películas' },
                { id: 'series', label: 'Series' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrendType(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  trendType === t.id
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-[#10131A] text-zinc-400 hover:text-white border border-white/8'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {trendBusy ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-zinc-400">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-text)]" />
              <span>Cargando tendencias de la semana...</span>
            </div>
          ) : trendError ? (
            <p className="text-sm text-amber-300">{trendError}</p>
          ) : (
            renderResultGrid(trendResults)
          )}
        </div>
      )}

      {/* Mode 3: Batch Import */}
      {subMode === 'batch' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="batch-textarea" className="font-medium text-zinc-200">
                  Lista de títulos (una línea por entrada, formato <code className="font-mono text-white">Título | URL</code>)
                </label>
                <span className={`font-mono tabular-nums ${totalRawLines > LIMITS.batchMaxLines ? 'text-amber-300' : 'text-zinc-500'}`}>
                  {Math.min(totalRawLines, LIMITS.batchMaxLines)} / {LIMITS.batchMaxLines} líneas
                </span>
              </div>
              <textarea
                id="batch-textarea"
                rows={8}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={`Dune: Parte Dos | https://cdn.ejemplo.com/dune2.m3u8\n[serie] Severance | https://cdn.ejemplo.com/severance-s1.m3u8\n[pelicula] Interstellar | https://cdn.ejemplo.com/interstellar.mp4\nEl problema de los 3 cuerpos |`}
                className="w-full p-3.5 rounded-xl bg-[#080A0F] border border-white/12 text-xs font-mono text-white placeholder:text-zinc-600 leading-relaxed focus:border-[var(--accent)]"
              />
              <p className="text-[11px] text-zinc-500">
                Prefijos opcionales: <code className="text-zinc-300">[serie]</code> o{' '}
                <code className="text-zinc-300">[pelicula]</code>. También puedes omitir la URL para
                rellenarla después. Las líneas que empiezan por # se ignoran.
              </p>
            </div>

            <div className="lg:col-span-4 space-y-3 rounded-xl bg-[#0D1016] border border-white/8 p-4 self-start">
              <h3 className="text-xs font-semibold text-white">Valores por defecto del lote</h3>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Nombre del servidor</span>
                <input
                  type="text"
                  maxLength={LIMITS.serverNameMax}
                  value={batchServer}
                  onChange={(e) => setBatchServer(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Modo de reproducción</span>
                <select
                  value={batchMode}
                  onChange={(e) => setBatchMode(e.target.value as PlaybackMode)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white cursor-pointer"
                >
                  {(['default', 'native', 'embed', 'external'] as PlaybackMode[]).map((m) => (
                    <option key={m} value={m}>
                      {PLAYBACK_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Estado inicial</span>
                <select
                  value={batchDefaultStatus}
                  onChange={(e) => setBatchDefaultStatus(e.target.value as TitleStatus)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white cursor-pointer"
                >
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                </select>
              </label>

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  disabled={batchRunning || !status?.configured || totalRawLines === 0}
                  onClick={() => void runBatchResolve()}
                  className="flex-1 h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {batchRunning ? 'Consultando TMDB...' : 'Buscar y previsualizar'}
                </button>
                {batchRunning && (
                  <button
                    type="button"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                    className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
                  >
                    Detener
                  </button>
                )}
              </div>
            </div>
          </div>

          {totalRawLines > LIMITS.batchMaxLines && (
            <p className="text-xs text-amber-300">
              Pegaste {totalRawLines} líneas; se procesarán las primeras {LIMITS.batchMaxLines} en esta tanda.
            </p>
          )}

          {/* Progress bar */}
          {(batchRunning || (batchProgress.total > 0 && batchRows.length > 0)) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-300 tabular-nums">
                <span>
                  {batchRunning ? 'Consultando TMDB en español...' : 'Vista previa lista'}
                </span>
                <span>
                  {batchProgress.done} / {batchProgress.total}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-200"
                  style={{
                    width: `${
                      batchProgress.total > 0
                        ? Math.round((batchProgress.done / batchProgress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {batchError && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-4 py-3">
              {batchError}
            </p>
          )}

          {/* Editable preview table */}
          {batchRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-zinc-300">
                  <button
                    type="button"
                    onClick={() =>
                      setBatchRows((prev) => prev.map((r) => ({ ...r, selected: true })))
                    }
                    className="underline hover:text-white cursor-pointer"
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBatchRows((prev) => prev.map((r) => ({ ...r, selected: false })))
                    }
                    className="underline hover:text-white cursor-pointer"
                  >
                    Desmarcar todas
                  </button>
                  <span className="text-zinc-500 tabular-nums">
                    {selectedCount} de {batchRows.length} seleccionadas
                  </span>
                </div>

                <button
                  type="button"
                  disabled={batchSaving || batchRunning || selectedCount === 0}
                  onClick={() => void saveBatchSelected()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {batchSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {batchSaving
                      ? 'Guardando en el catálogo...'
                      : `Guardar ${selectedCount} en catálogo`}
                  </span>
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0D1016] overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px] text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-[11px] text-zinc-400">
                      <th className="py-2.5 px-3 w-10">Inc.</th>
                      <th className="py-2.5 px-3">Resultado TMDB</th>
                      <th className="py-2.5 px-3 w-28">Tipo</th>
                      <th className="py-2.5 px-3">URL «Ver»</th>
                      <th className="py-2.5 px-3 w-36">Modo</th>
                      <th className="py-2.5 px-3 w-28">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {batchRows.map((row) => (
                      <tr key={row.id} className={row.selected ? '' : 'opacity-55'}>
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) =>
                              setBatchRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, selected: e.target.checked } : r,
                                ),
                              )
                            }
                            className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-10 rounded overflow-hidden bg-zinc-900 shrink-0">
                              <MediaArtwork
                                src={row.posterUrl}
                                alt={row.title}
                                title={row.title}
                                className="w-full h-full"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <input
                                type="text"
                                value={row.title}
                                maxLength={LIMITS.titleMax}
                                onChange={(e) =>
                                  setBatchRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, title: e.target.value } : r,
                                    ),
                                  )
                                }
                                className="w-full bg-transparent text-white font-medium border-b border-transparent focus:border-[var(--accent)] pb-0.5"
                              />
                              <p className="text-[11px] text-zinc-500 tabular-nums">
                                {row.found
                                  ? `${row.year} · ★ ${formatRating(row.rating)}${row.alreadyExists ? ' · Ya existe' : ''}`
                                  : `No encontrado en TMDB («${row.query}»)`}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={row.mediaType}
                            onChange={(e) =>
                              setBatchRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, mediaType: e.target.value as MediaType }
                                    : r,
                                ),
                              )
                            }
                            className="w-full h-8 px-2 rounded bg-[#080A0F] border border-white/10 text-zinc-200"
                          >
                            <option value="movie">Película</option>
                            <option value="series">Serie</option>
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="url"
                            value={row.watchUrl}
                            onChange={(e) =>
                              setBatchRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, watchUrl: e.target.value } : r,
                                ),
                              )
                            }
                            placeholder="https://..."
                            className="w-full h-8 px-2.5 rounded bg-[#080A0F] border border-white/10 font-mono text-[11px] text-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={row.playbackMode}
                            onChange={(e) =>
                              setBatchRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, playbackMode: e.target.value as PlaybackMode }
                                    : r,
                                ),
                              )
                            }
                            className="w-full h-8 px-2 rounded bg-[#080A0F] border border-white/10 text-zinc-200"
                          >
                            <option value="default">Global</option>
                            <option value="native">Integrado</option>
                            <option value="embed">Embebido</option>
                            <option value="external">Pestaña</option>
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              setBatchRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, status: e.target.value as TitleStatus }
                                    : r,
                                ),
                              )
                            }
                            className="w-full h-8 px-2 rounded bg-[#080A0F] border border-white/10 text-zinc-200"
                          >
                            <option value="published">Publicado</option>
                            <option value="draft">Borrador</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick 1-paste import modal */}
      {pickedDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setPickedDetail(null)}
        >
          <form
            onSubmit={saveQuickImport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl bg-[#0F1219] border border-white/10 overflow-hidden shadow-2xl"
          >
            <div className="relative h-36 bg-[#10131A]">
              <MediaArtwork
                src={pickedDetail.backdropUrl || pickedDetail.posterUrl}
                alt={pickedDetail.title}
                title={pickedDetail.title}
                variant="backdrop"
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1219] via-[#0F1219]/45 to-black/25" />
              <button
                type="button"
                onClick={() => setPickedDetail(null)}
                aria-label="Cerrar"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pb-6 -mt-12 relative space-y-5">
              <div className="flex items-end gap-4">
                <div className="w-20 aspect-[2/3] rounded-lg overflow-hidden border border-white/15 shrink-0 shadow-lg">
                  <MediaArtwork
                    src={pickedDetail.posterUrl}
                    alt={pickedDetail.title}
                    title={pickedDetail.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 pb-0.5 space-y-0.5">
                  <h3 className="font-display text-lg font-bold text-white truncate">
                    {pickedDetail.title}
                  </h3>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {pickedDetail.mediaType === 'series' ? 'Serie' : 'Película'} · {pickedDetail.year}
                    {pickedDetail.rating > 0 ? ` · ★ ${formatRating(pickedDetail.rating)}` : ''}
                    {pickedDetail.runtimeLabel ? ` · ${pickedDetail.runtimeLabel}` : ''}
                  </p>
                  {pickedDetail.genres.length > 0 && (
                    <p className="text-[11px] text-zinc-500 truncate">
                      {pickedDetail.genres.join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              {pickedDetail.synopsis && (
                <p className="text-xs text-zinc-300 leading-relaxed line-clamp-3">
                  {pickedDetail.synopsis}
                </p>
              )}

              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-white">
                    Pega aquí tu enlace de «Ver» (opcional, puedes añadirlo después)
                  </span>
                  <input
                    type="url"
                    autoFocus
                    maxLength={LIMITS.urlMax}
                    value={singleWatchUrl}
                    onChange={(e) => setSingleWatchUrl(e.target.value)}
                    placeholder="https://cdn.tudominio.com/video.m3u8"
                    className="w-full h-11 px-3 rounded-lg bg-[#080A0F] border border-[var(--accent-border)] text-sm font-mono text-white placeholder:text-zinc-600 focus:border-[var(--accent)]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">Texto del botón</span>
                    <input
                      type="text"
                      maxLength={LIMITS.watchLabelMax}
                      value={singleWatchLabel}
                      onChange={(e) => setSingleWatchLabel(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">Servidor</span>
                    <input
                      type="text"
                      maxLength={LIMITS.serverNameMax}
                      value={singleServer}
                      onChange={(e) => setSingleServer(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">Modo de reproducción</span>
                    <select
                      value={singleMode}
                      onChange={(e) => setSingleMode(e.target.value as PlaybackMode)}
                      className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white"
                    >
                      {(['default', 'native', 'embed', 'external'] as PlaybackMode[]).map((m) => (
                        <option key={m} value={m}>
                          {PLAYBACK_MODE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">Estado</span>
                    <select
                      value={singleStatus}
                      onChange={(e) => setSingleStatus(e.target.value as TitleStatus)}
                      className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white"
                    >
                      <option value="published">Publicado</option>
                      <option value="draft">Borrador</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs text-zinc-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleHero}
                      onChange={(e) => setSingleHero(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Hero principal
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleForYou}
                      onChange={(e) => setSingleForYou(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Para ti
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleHiddenGem}
                      onChange={(e) => setSingleHiddenGem(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Ocultos
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleShortWatch}
                      onChange={(e) => setSingleShortWatch(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Ver en minutos
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleDailyPick}
                      onChange={(e) => setSingleDailyPick(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Pool del día
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleTrending}
                      onChange={(e) => setSingleTrending(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Tendencias
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleRelease}
                      onChange={(e) => setSingleRelease(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Estrenos
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={singleOriginal}
                      onChange={(e) => setSingleOriginal(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Originales
                  </label>
                </div>

                {singleErr && <p className="text-xs text-rose-300">{singleErr}</p>}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/8">
                <button
                  type="button"
                  onClick={() => setPickedDetail(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/8 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={singleSaving}
                  className="px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {singleSaving ? 'Importando...' : 'Guardar en catálogo'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
