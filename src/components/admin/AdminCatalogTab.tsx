import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Copy,
  Database,
  Eye,
  EyeOff,
  ImageOff,
  Link2,
  Pencil,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { formatRating, isSafeMediaUrl, type TitleRecord } from '../../types';
import { MediaArtwork } from '../MediaArtwork';

interface AdminCatalogTabProps {
  titles: TitleRecord[];
  onCreateNew: () => void;
  onEditFull: (title: TitleRecord) => void;
  onEditLink: (title: TitleRecord) => void;
  onDuplicate: (title: TitleRecord) => Promise<void>;
  onToggleStatus: (title: TitleRecord) => Promise<void>;
  onDelete: (title: TitleRecord) => Promise<void>;
  onBulkPatch: (
    ids: string[],
    patch: Partial<
      Pick<
        TitleRecord,
        'status' | 'featuredHero' | 'isForYou' | 'isHiddenGem' | 'isShortWatch' | 'isDailyPick' | 'playbackMode'
      >
    >,
  ) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  onOpenTmdb: () => void;
}

type QuickFilter = 'all' | 'published' | 'draft' | 'nolink' | 'noart';

export function AdminCatalogTab({
  titles,
  onCreateNew,
  onEditFull,
  onEditLink,
  onDuplicate,
  onToggleStatus,
  onDelete,
  onBulkPatch,
  onSeedSamples,
  onOpenTmdb,
}: AdminCatalogTabProps) {
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [seeding, setSeeding] = useState(false);

  const counts = useMemo(() => {
    let published = 0;
    let draft = 0;
    let nolink = 0;
    let noart = 0;
    for (const t of titles) {
      if (t.status === 'published') published += 1;
      else draft += 1;
      if (!isSafeMediaUrl(t.watchUrl)) nolink += 1;
      if (!isSafeMediaUrl(t.posterUrl) && !isSafeMediaUrl(t.backdropUrl)) noart += 1;
    }
    return { total: titles.length, published, draft, nolink, noart };
  }, [titles]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return titles.filter((t) => {
      if (filter === 'published' && t.status !== 'published') return false;
      if (filter === 'draft' && t.status !== 'draft') return false;
      if (filter === 'nolink' && isSafeMediaUrl(t.watchUrl)) return false;
      if (filter === 'noart' && (isSafeMediaUrl(t.posterUrl) || isSafeMediaUrl(t.backdropUrl))) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.originalTitle} ${t.serverName} ${t.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [titles, filter, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleSelectedCount = rows.filter((r) => selectedSet.has(r.id)).length;
  const allVisibleSelected = rows.length > 0 && visibleSelectedCount === rows.length;

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleIds = new Set(rows.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...rows.map((r) => r.id)]);
      setSelectedIds(Array.from(merged));
    }
  }

  async function runBulk(
    patch: Partial<
      Pick<
        TitleRecord,
        'status' | 'featuredHero' | 'isForYou' | 'isHiddenGem' | 'isShortWatch' | 'isDailyPick' | 'playbackMode'
      >
    >,
  ) {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await onBulkPatch(selectedIds, patch);
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  }

  async function runSeed() {
    setSeeding(true);
    try {
      await onSeedSamples();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-white/10 rounded-xl overflow-hidden bg-[#0D1016] divide-y lg:divide-y-0 divide-x divide-white/8">
        {[
          { label: 'Total catálogo', value: counts.total, tone: 'text-white' },
          { label: 'Publicados', value: counts.published, tone: 'text-emerald-400' },
          { label: 'Borradores', value: counts.draft, tone: 'text-amber-300' },
          {
            label: 'Sin enlace «Ver»',
            value: counts.nolink,
            tone: counts.nolink > 0 ? 'text-rose-400' : 'text-zinc-300',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="px-5 py-4 space-y-1">
            <p className="text-xs text-zinc-400">{kpi.label}</p>
            <p className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Catalog Health Audit quick warnings */}
      {(counts.nolink > 0 || counts.noart > 0) && (
        <div className="rounded-xl bg-[#0D1016] border border-amber-500/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-2 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Revisión rápida: {counts.nolink > 0 ? `${counts.nolink} sin enlace «Ver»` : ''}
              {counts.nolink > 0 && counts.noart > 0 ? ' · ' : ''}
              {counts.noart > 0 ? `${counts.noart} sin portada ni fondo` : ''}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {counts.nolink > 0 && (
              <button
                type="button"
                onClick={() => setFilter('nolink')}
                className="px-2.5 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-medium cursor-pointer"
              >
                Ver sin link
              </button>
            )}
            {counts.noart > 0 && (
              <button
                type="button"
                onClick={() => setFilter('noart')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-medium cursor-pointer"
              >
                <ImageOff className="w-3 h-3" />
                <span>Ver sin portada</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Action toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtros rápidos">
          {(
            [
              { id: 'all', label: `Todos (${counts.total})` },
              { id: 'published', label: `Publicados (${counts.published})` },
              { id: 'draft', label: `Borradores (${counts.draft})` },
              { id: 'nolink', label: `Sin link (${counts.nolink})` },
              ...(counts.noart > 0 ? [{ id: 'noart' as const, label: `Sin portada (${counts.noart})` }] : []),
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                filter === btn.id
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'bg-[#10131A] text-zinc-400 hover:text-white border border-white/8'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar título o servidor..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#10131A] border border-white/10 text-xs text-white placeholder:text-zinc-500"
            />
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void runSeed()}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#10131A] hover:bg-[#171C26] border border-white/10 text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Cargando...' : 'Cargar 8 ejemplos'}
          </button>
          <button
            type="button"
            onClick={onOpenTmdb}
            className="px-3 h-9 rounded-lg bg-[#10131A] hover:bg-[#171C26] border border-[var(--accent-border)] text-xs font-medium text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
          >
            Importar TMDB
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo título
          </button>
        </div>
      </div>

      {/* Bulk edit toolbar when >=1 selected */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#121722] border border-[var(--accent-border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <span>{selectedIds.length} seleccionados</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="p-1 rounded text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Limpiar selección"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ status: 'published' })}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 font-medium cursor-pointer disabled:opacity-50"
            >
              Publicar
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ status: 'draft' })}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 font-medium cursor-pointer disabled:opacity-50"
            >
              Pasar a borrador
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ isForYou: true })}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer disabled:opacity-50"
            >
              + Para ti
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ isHiddenGem: true })}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer disabled:opacity-50"
            >
              + Ocultos
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ isShortWatch: true })}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium cursor-pointer disabled:opacity-50"
            >
              + Ver en minutos
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void runBulk({ playbackMode: 'external' })}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] font-semibold cursor-pointer disabled:opacity-50"
            >
              Link directo
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      {rows.length === 0 ? (
        <div className="rounded-xl bg-[#0D1016] border border-white/8 py-16 px-6 text-center space-y-4">
          <p className="font-display text-lg font-semibold text-white">
            {titles.length === 0 ? 'Aún no hay títulos en el catálogo' : 'No hay títulos que coincidan'}
          </p>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            {titles.length === 0
              ? 'Puedes añadir tu primer título manualmente, importar desde TMDB o cargar 8 ejemplos listos para probar y editar sus enlaces.'
              : 'Cambia el filtro rápido o limpia la búsqueda.'}
          </p>
          {titles.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={seeding}
                onClick={() => void runSeed()}
                className="px-4 py-2.5 rounded-lg bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
              >
                {seeding ? 'Cargando ejemplos...' : 'Cargar 8 ejemplos'}
              </button>
              <button
                type="button"
                onClick={onCreateNew}
                className="px-4 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Añadir primer título
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#0D1016] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-white/8 text-[11px] font-medium text-zinc-400">
                <th className="py-3 pl-4 pr-2 w-9">
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    aria-label={allVisibleSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
                    className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="w-4 h-4 text-[var(--accent-text)]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3">Título</th>
                <th className="py-3 px-3">Tipo · Año</th>
                <th className="py-3 px-3 text-right">Nota</th>
                <th className="py-3 px-3">Enlace «Ver»</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-sm">
              {rows.map((item) => {
                const hasLink = isSafeMediaUrl(item.watchUrl);
                const isDeleting = confirmDeleteId === item.id;
                const isBusy = busyId === item.id;
                const isSelected = selectedSet.has(item.id);
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-[var(--accent-soft)]' : 'hover:bg-white/[0.025]'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        aria-label={`Seleccionar ${item.title}`}
                        className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[var(--accent-text)]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-12 rounded overflow-hidden bg-zinc-900 border border-white/8 shrink-0">
                          <MediaArtwork
                            src={item.posterUrl || item.backdropUrl}
                            alt={item.title}
                            title={item.title}
                            tone={item.accentTone}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate max-w-[240px]">{item.title}</p>
                          <p className="text-xs text-zinc-500 truncate max-w-[260px]">
                            {[
                              item.featuredHero ? 'Hero' : '',
                              item.isForYou ? 'Para ti' : '',
                              item.isHiddenGem ? 'Oculto' : '',
                              item.isShortWatch ? 'En minutos' : '',
                              item.isDailyPick ? 'Pool día' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Catálogo general'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                      {item.mediaType === 'series' ? 'Serie' : 'Película'} · {item.year}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-zinc-200 font-mono tabular-nums text-right whitespace-nowrap">
                      {item.rating > 0 ? formatRating(item.rating) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-xs max-w-[200px]">
                      {hasLink ? (
                        <div className="truncate">
                          <span className="text-zinc-200">{item.serverName || 'Configurado'}</span>
                          <span className="block text-[11px] text-zinc-500 font-mono truncate">
                            {item.watchUrl}
                          </span>
                        </div>
                      ) : (
                        <span className="text-rose-400 font-medium">Sin enlace</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          item.status === 'published'
                            ? 'text-emerald-400 font-medium'
                            : 'text-amber-300 font-medium'
                        }
                      >
                        {item.status === 'published' ? 'Publicado' : 'Borrador'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {isDeleting ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-xs text-rose-300 mr-1">¿Eliminar?</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(item.id);
                              try {
                                await onDelete(item);
                              } finally {
                                setBusyId(null);
                                setConfirmDeleteId(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-zinc-200 text-xs cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditLink(item)}
                            title="Cambiar link de Ver"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/6 hover:bg-white/12 text-xs font-medium text-[var(--accent-text)] cursor-pointer transition-colors"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Link</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditFull(item)}
                            title="Editar ficha completa"
                            aria-label={`Editar ${item.title}`}
                            className="p-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(item.id);
                              try {
                                await onToggleStatus(item);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            title={item.status === 'published' ? 'Ocultar como borrador' : 'Publicar'}
                            aria-label={item.status === 'published' ? `Ocultar ${item.title}` : `Publicar ${item.title}`}
                            className="p-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            {item.status === 'published' ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(item.id);
                              try {
                                await onDuplicate(item);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            title="Duplicar ficha"
                            aria-label={`Duplicar ${item.title}`}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Eliminar título"
                            aria-label={`Eliminar ${item.title}`}
                            className="p-1.5 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
