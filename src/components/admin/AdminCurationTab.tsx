import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Clock,
  EyeOff,
  Flame,
  Heart,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  LIMITS,
  type GlobalSettings,
  type TitleRecord,
} from '../../types';
import { MediaArtwork } from '../MediaArtwork';

interface AdminCurationTabProps {
  titles: TitleRecord[];
  settings: GlobalSettings;
  onSaveSettings: (next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) => Promise<void>;
  onBulkPatch: (
    ids: string[],
    patch: Partial<
      Pick<
        TitleRecord,
        'status' | 'featuredHero' | 'isForYou' | 'isHiddenGem' | 'isShortWatch' | 'isDailyPick' | 'playbackMode'
      >
    >,
  ) => Promise<void>;
}

type CurationFlagKey =
  | 'featuredHero'
  | 'isForYou'
  | 'isHiddenGem'
  | 'isShortWatch'
  | 'isDailyPick';

export function AdminCurationTab({
  titles,
  settings,
  onSaveSettings,
  onBulkPatch,
}: AdminCurationTabProps) {
  const published = useMemo(
    () => titles.filter((t) => t.status === 'published'),
    [titles],
  );

  const [dailyPickTitleId, setDailyPickTitleId] = useState(settings.dailyPickTitleId);
  const [dailyPickNote, setDailyPickNote] = useState(settings.dailyPickNote);
  const [labelForYou, setLabelForYou] = useState(settings.labelForYou);
  const [labelHiddenGems, setLabelHiddenGems] = useState(settings.labelHiddenGems);
  const [labelRandomNew, setLabelRandomNew] = useState(settings.labelRandomNew);
  const [labelShortWatch, setLabelShortWatch] = useState(settings.labelShortWatch);
  const [labelDailyPick, setLabelDailyPick] = useState(settings.labelDailyPick);
  const [savingConfig, setSavingConfig] = useState(false);

  const [search, setSearch] = useState('');
  const [onlyFlag, setOnlyFlag] = useState<'all' | CurationFlagKey>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const selectedDailyTitle = useMemo(
    () => published.find((t) => t.id === dailyPickTitleId) || null,
    [published, dailyPickTitleId],
  );

  const sectionCounts = useMemo(
    () => ({
      featuredHero: published.filter((t) => t.featuredHero).length,
      isForYou: published.filter((t) => t.isForYou).length,
      isHiddenGem: published.filter((t) => t.isHiddenGem).length,
      isShortWatch: published.filter((t) => t.isShortWatch).length,
      isDailyPick: published.filter((t) => t.isDailyPick).length,
    }),
    [published],
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return published.filter((t) => {
      if (onlyFlag !== 'all' && !t[onlyFlag]) return false;
      if (q) {
        const hay = `${t.title} ${t.originalTitle} ${t.genres.join(' ')} ${t.year}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [published, search, onlyFlag]);

  async function handleSaveCurationSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const { updatedBy: _u, updatedAtMs: _t, ...rest } = settings;
      await onSaveSettings({
        ...rest,
        dailyPickTitleId,
        dailyPickNote,
        labelForYou: labelForYou.trim() || 'Para ti',
        labelHiddenGems: labelHiddenGems.trim() || 'Descubrimientos ocultos',
        labelRandomNew: labelRandomNew.trim() || 'Algo nuevo',
        labelShortWatch: labelShortWatch.trim() || 'Ver en minutos',
        labelDailyPick: labelDailyPick.trim() || 'Selección del día',
      });
    } finally {
      setSavingConfig(false);
    }
  }

  function pickRandomDaily() {
    if (published.length === 0) return;
    const pool = published.filter((t) => t.id !== dailyPickTitleId);
    const source = pool.length > 0 ? pool : published;
    const picked = source[Math.floor(Math.random() * source.length)];
    if (picked) setDailyPickTitleId(picked.id);
  }

  async function toggleTitleFlag(item: TitleRecord, flag: CurationFlagKey) {
    const k = `${item.id}:${flag}`;
    setBusyKey(k);
    try {
      await onBulkPatch([item.id], { [flag]: !item[flag] });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top 2 columns: Selección del día + Nombres de secciones */}
      <form onSubmit={handleSaveCurationSettings} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Pick Studio Card */}
        <section className="lg:col-span-7 rounded-2xl bg-[#0D1016] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[var(--accent-text)]" />
                <span>Selección del día</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Fija un título manual hoy o déjalo en «Rotación automática diaria» para que cambie cada día solo.
              </p>
            </div>
            <button
              type="button"
              onClick={pickRandomDaily}
              disabled={published.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
            >
              <Shuffle className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Elegir al azar</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-4 aspect-video sm:aspect-[2/3] rounded-xl overflow-hidden bg-[#080A0F] border border-white/10">
              {selectedDailyTitle ? (
                <MediaArtwork
                  src={selectedDailyTitle.posterUrl || selectedDailyTitle.backdropUrl}
                  alt={selectedDailyTitle.title}
                  title={selectedDailyTitle.title}
                  tone={selectedDailyTitle.accentTone}
                  className="w-full h-full"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-zinc-400 gap-2">
                  <Sparkles className="w-6 h-6 text-[var(--accent-text)]" />
                  <span>Rotación automática diaria activa</span>
                </div>
              )}
            </div>

            <div className="sm:col-span-8 space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">Título destacado de hoy</span>
                <select
                  value={dailyPickTitleId}
                  onChange={(e) => setDailyPickTitleId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white cursor-pointer"
                >
                  <option value="">Automático (cambia cada día entre tus elegidos)</option>
                  {published.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.year}) {t.isDailyPick ? '★' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-zinc-300">
                  Nota personal / comentario del día (opcional)
                </span>
                <textarea
                  rows={3}
                  maxLength={LIMITS.dailyPickNoteMax}
                  value={dailyPickNote}
                  onChange={(e) => setDailyPickNote(e.target.value)}
                  placeholder="Ej. Ideal para ver hoy por la noche: fotografía increíble y final inesperado."
                  className="w-full p-3 rounded-lg bg-[#080A0F] border border-white/12 text-sm text-white placeholder:text-zinc-600 focus:border-[var(--accent)]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Custom Home Section Names */}
        <section className="lg:col-span-5 rounded-2xl bg-[#0D1016] border border-white/10 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Type className="w-5 h-5 text-[var(--accent-text)]" />
                <span>Títulos de cada fila en Inicio</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Personaliza cómo se llaman tus secciones en la pantalla principal.
              </p>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { label: 'Fila 3 (tus recomendaciones)', value: labelForYou, set: setLabelForYou },
                  { label: 'Fila 4 (poco conocidos)', value: labelHiddenGems, set: setLabelHiddenGems },
                  { label: 'Fila 5 (contenido aleatorio)', value: labelRandomNew, set: setLabelRandomNew },
                  { label: 'Fila 6 (corta duración)', value: labelShortWatch, set: setLabelShortWatch },
                  { label: 'Fila 7 (destacado diario)', value: labelDailyPick, set: setLabelDailyPick },
                ] as const
              ).map((field) => (
                <label key={field.label} className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">{field.label}</span>
                  <input
                    type="text"
                    maxLength={LIMITS.sectionLabelMax}
                    value={field.value}
                    onChange={(e) => field.set(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white focus:border-[var(--accent)]"
                  />
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingConfig ? 'Guardando curación...' : 'Guardar Selección y Nombres'}</span>
          </button>
        </section>
      </form>

      {/* Quick 1-Tap Matrix for assigning titles to Hero / Para ti / Ocultos / Ver en minutos / Pool del día */}
      <section className="rounded-2xl bg-[#0D1016] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Asignación rápida a las filas de Inicio
            </h2>
            <p className="text-xs text-zinc-400">
              Toca cualquier botón junto a una película o serie para incluirla o quitarla al instante sin abrir toda la ficha.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#080A0F] border border-white/10 text-xs text-white"
            />
          </div>
        </div>

        {/* Summary filter pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Publicados (${published.length})` },
              { id: 'featuredHero', label: `Hero (${sectionCounts.featuredHero})` },
              { id: 'isForYou', label: `${labelForYou || 'Para ti'} (${sectionCounts.isForYou})` },
              { id: 'isHiddenGem', label: `${labelHiddenGems || 'Ocultos'} (${sectionCounts.isHiddenGem})` },
              { id: 'isShortWatch', label: `${labelShortWatch || 'En minutos'} (${sectionCounts.isShortWatch})` },
              { id: 'isDailyPick', label: `Pool del día (${sectionCounts.isDailyPick})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setOnlyFlag(pill.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                onlyFlag === pill.id
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'bg-[#080A0F] text-zinc-300 hover:text-white border border-white/10'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {filteredList.length === 0 ? (
          <p className="text-sm text-zinc-400 py-8 text-center">
            No hay títulos publicados que coincidan con ese filtro.
          </p>
        ) : (
          <div className="divide-y divide-white/6 border border-white/8 rounded-xl overflow-hidden bg-[#080A0F]">
            {filteredList.map((item) => (
              <div
                key={item.id}
                className="p-3 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-white/[0.02]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-14 rounded overflow-hidden bg-zinc-900 border border-white/10 shrink-0">
                    <MediaArtwork
                      src={item.posterUrl || item.backdropUrl}
                      alt={item.title}
                      title={item.title}
                      tone={item.accentTone}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                    <p className="text-xs text-zinc-400 truncate">
                      {item.mediaType === 'series' ? 'Serie' : 'Película'} · {item.year}
                      {item.runtimeLabel ? ` · ${item.runtimeLabel}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'featuredHero', label: 'Hero', icon: Flame },
                      { key: 'isForYou', label: 'Para ti', icon: Heart },
                      { key: 'isHiddenGem', label: 'Oculto', icon: EyeOff },
                      { key: 'isShortWatch', label: 'En minutos', icon: Clock },
                      { key: 'isDailyPick', label: 'Pool día', icon: CalendarCheck },
                    ] as const
                  ).map((btn) => {
                    const active = item[btn.key];
                    const busy = busyKey === `${item.id}:${btn.key}`;
                    const Icon = btn.icon;
                    return (
                      <button
                        key={btn.key}
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleTitleFlag(item, btn.key)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                            : 'bg-[#12161F] text-zinc-300 hover:text-white border border-white/10'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
