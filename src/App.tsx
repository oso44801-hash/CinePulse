import { useCallback, useEffect, useMemo, useState } from 'react';
import { Database, Loader2, Lock, Megaphone, Plus, ShieldAlert } from 'lucide-react';
import {
  apiBatchCreateTitles,
  apiBulkPatchTitles,
  apiCreateTitle,
  apiDeleteTitle,
  apiImportBackup,
  apiSaveGlobalSettings,
  apiSeedSampleCatalog,
  apiToggleTitleStatus,
  apiUpdateQuickLink,
  apiUpdateTitleFull,
  changeAdminPin,
  claimAdminPin,
  fetchAdminCatalog,
  fetchBootstrap,
  loginAdminPin,
  setAdminToken,
  setOnUnauthorized,
} from './services/apiClient';
import {
  loadLocalLibrary,
  toggleLocalMyList,
  updateLocalWatchProgress,
} from './services/localLibrary';
import {
  DEFAULT_SETTINGS,
  resolvePlaybackMode,
  sanitizeHexColor,
  type AppTab,
  type DefaultPlaybackMode,
  type GlobalSettings,
  type LibraryItem,
  type PlaybackMode,
  type TitleFormInput,
  type TitleRecord,
} from './types';
import { TopBar } from './components/TopBar';
import { HeroCarousel } from './components/HeroCarousel';
import { HomeCatalogFeed } from './components/HomeCatalogFeed';
import { ExploreView } from './components/ExploreView';
import { MyListView } from './components/MyListView';
import { TitleDetailModal } from './components/TitleDetailModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { Footer } from './components/Footer';
import { AdminPinModal } from './components/AdminPinModal';
import { AdminPanel } from './components/admin/AdminPanel';
import { AdminTitleEditorModal } from './components/admin/AdminTitleEditorModal';
import { QuickLinkModal } from './components/admin/QuickLinkModal';

interface ToastState {
  id: number;
  text: string;
  tone: 'default' | 'error';
}

function applyCustomAccentVars(rawHex: string) {
  const hex = sanitizeHexColor(rawHex, '#10b981');
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  const ink = luminance > 0.36 ? '#07080a' : '#ffffff';

  const darken = (v: number) => Math.max(0, Math.round(v * 0.84));
  const lighten = (v: number) => Math.min(255, Math.round(v + (255 - v) * 0.32));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');

  const hoverHex = `#${toHex(darken(r))}${toHex(darken(g))}${toHex(darken(b))}`;
  const textHex =
    luminance < 0.16
      ? `#${toHex(lighten(r))}${toHex(lighten(g))}${toHex(lighten(b))}`
      : hex;

  const root = document.documentElement.style;
  root.setProperty('--accent', hex);
  root.setProperty('--accent-hover', hoverHex);
  root.setProperty('--accent-text', textHex);
  root.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
  root.setProperty('--accent-border', `rgba(${r}, ${g}, ${b}, 0.38)`);
  root.setProperty('--accent-ink', ink);
}

function clearCustomAccentVars() {
  const root = document.documentElement.style;
  root.removeProperty('--accent');
  root.removeProperty('--accent-hover');
  root.removeProperty('--accent-text');
  root.removeProperty('--accent-soft');
  root.removeProperty('--accent-border');
  root.removeProperty('--accent-ink');
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [isAdmin, setIsAdmin] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [envManagedPin, setEnvManagedPin] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_SETTINGS);
  const [previewTheme, setPreviewTheme] = useState<Partial<GlobalSettings> | null>(null);
  const [titles, setTitles] = useState<TitleRecord[]>([]);
  const [library, setLibrary] = useState<Record<string, LibraryItem>>(() => loadLocalLibrary());

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [scrolled, setScrolled] = useState(false);
  const [detailTitleId, setDetailTitleId] = useState<string | null>(null);
  const [playerState, setPlayerState] = useState<{
    title: TitleRecord;
    mode: DefaultPlaybackMode | 'trailer';
  } | null>(null);

  // Admin modals
  const [editorTarget, setEditorTarget] = useState<{ open: boolean; title: TitleRecord | null }>({
    open: false,
    title: null,
  });
  const [quickLinkTarget, setQuickLinkTarget] = useState<TitleRecord | null>(null);
  const [seedingHero, setSeedingHero] = useState(false);

  // Toast feedback
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((text: string, tone: 'default' | 'error' = 'default') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const refreshPublic = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await fetchBootstrap();
      setSettings(data.settings);
      setTitles(data.titles);
      setPinConfigured(data.auth.pinConfigured);
      setEnvManagedPin(data.auth.envManaged);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + gentle refresh on window focus when browsing as visitor
  useEffect(() => {
    void refreshPublic(true);
  }, [refreshPublic]);

  useEffect(() => {
    const onFocus = () => {
      if (!isAdmin) {
        void refreshPublic(false);
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isAdmin, refreshPublic]);

  // Handle expired server admin session cleanly
  useEffect(() => {
    setOnUnauthorized(() => {
      setIsAdmin(false);
      setActiveTab((prev) => (prev === 'admin' ? 'home' : prev));
      setEditorTarget({ open: false, title: null });
      setQuickLinkTarget(null);
      notify('Tu sesión de administrador expiró. Vuelve a introducir tu PIN.', 'error');
      void refreshPublic(false);
    });
    return () => setOnUnauthorized(null);
  }, [notify, refreshPublic]);

  // Scroll detection for translucent TopBar
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Apply dynamic accent palette, surfaces, card/button shapes & document title
  const effectiveTheme = useMemo<GlobalSettings>(
    () => ({ ...settings, ...(previewTheme || {}) }),
    [settings, previewTheme],
  );

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.accent = effectiveTheme.accentPalette || 'emerald';
    html.dataset.surface = effectiveTheme.surfaceTheme || 'obsidian';
    html.dataset.cardShape = effectiveTheme.cardShape || 'rounded';
    html.dataset.btnShape = effectiveTheme.buttonShape || 'rounded';
    if (effectiveTheme.accentPalette === 'custom') {
      applyCustomAccentVars(effectiveTheme.customAccentHex);
    } else {
      clearCustomAccentVars();
    }
  }, [
    effectiveTheme.accentPalette,
    effectiveTheme.customAccentHex,
    effectiveTheme.surfaceTheme,
    effectiveTheme.cardShape,
    effectiveTheme.buttonShape,
  ]);

  useEffect(() => {
    document.title = `${settings.appName || 'CinePulse'} — Catálogo de streaming`;
  }, [settings.appName]);

  useEffect(() => {
    if (activeTab !== 'admin' && previewTheme) {
      setPreviewTheme(null);
    }
  }, [activeTab, previewTheme]);

  // Derived published catalog for viewer pages
  const publishedTitles = useMemo(
    () => titles.filter((t) => t.status === 'published'),
    [titles],
  );

  const heroTitles = useMemo(() => {
    const flagged = publishedTitles.filter((t) => t.featuredHero);
    return (flagged.length > 0 ? flagged : publishedTitles).slice(0, 6);
  }, [publishedTitles]);

  const continueWatchingTitles = useMemo(() => {
    const byId = new Map(publishedTitles.map((t) => [t.id, t]));
    return Object.values(library)
      .filter((item) => item.progressPercent > 0 && item.progressPercent < 96 && byId.has(item.titleId))
      .sort((a, b) => (b.lastWatchedAtMs || b.updatedAtMs) - (a.lastWatchedAtMs || a.updatedAtMs))
      .map((item) => byId.get(item.titleId)!);
  }, [publishedTitles, library]);

  const trendingTitles = useMemo(
    () => publishedTitles.filter((t) => t.isTrending),
    [publishedTitles],
  );

  const newReleaseTitles = useMemo(
    () => publishedTitles.filter((t) => t.isNewRelease),
    [publishedTitles],
  );

  const top10Titles = useMemo(
    () =>
      publishedTitles
        .filter((t) => t.top10Rank >= 1 && t.top10Rank <= 10)
        .sort((a, b) => a.top10Rank - b.top10Rank),
    [publishedTitles],
  );

  const originalTitles = useMemo(
    () => publishedTitles.filter((t) => t.isOriginal),
    [publishedTitles],
  );

  const activeDetailTitle = useMemo(
    () => (detailTitleId ? titles.find((t) => t.id === detailTitleId) || null : null),
    [detailTitleId, titles],
  );

  // Admin PIN handlers
  async function enterAdminState(envManaged: boolean, message: string) {
    setIsAdmin(true);
    setPinConfigured(true);
    setEnvManagedPin(envManaged);
    const full = await fetchAdminCatalog();
    setTitles(full.titles);
    setSettings(full.settings);
    setActiveTab('admin');
    notify(message);
  }

  async function handleClaimPin(pin: string, confirmPin: string) {
    const res = await claimAdminPin(pin, confirmPin);
    await enterAdminState(res.envManaged, 'PIN creado y panel de administración desbloqueado.');
  }

  async function handleLoginPin(pin: string) {
    const res = await loginAdminPin(pin);
    await enterAdminState(res.envManaged, 'Modo administrador activado.');
  }

  function handleLockAdmin() {
    setAdminToken(null);
    setIsAdmin(false);
    setPreviewTheme(null);
    setEditorTarget({ open: false, title: null });
    setQuickLinkTarget(null);
    if (activeTab === 'admin') setActiveTab('home');
    void refreshPublic(false);
    notify('Sesión de administrador cerrada.');
  }

  async function handleChangePin(currentPin: string, newPin: string, confirmPin: string) {
    await changeAdminPin(currentPin, newPin, confirmPin);
    notify('PIN actualizado.');
  }

  // Viewer playback & local Mi Lista handlers
  function handlePlayTitle(title: TitleRecord) {
    const effective = resolvePlaybackMode(title.playbackMode, settings.defaultPlaybackMode);
    if (effective === 'external') {
      handleExternalLaunch(title);
      return;
    }
    setPlayerState({ title, mode: effective });
  }

  function handleExternalLaunch(title: TitleRecord) {
    setLibrary((prev) => {
      const current = prev[title.id];
      if (current && current.progressPercent >= 5) return prev;
      return updateLocalWatchProgress(prev, title.id, {
        progressPercent: 10,
        lastPositionSec: 0,
        durationSec: 0,
      });
    });
  }

  function handleToggleList(title: TitleRecord) {
    setLibrary((prev) => {
      const { next, added } = toggleLocalMyList(prev, title.id);
      notify(added ? `«${title.title}» añadido a Mi Lista.` : `«${title.title}» quitado de Mi Lista.`);
      return next;
    });
  }

  function handleResetProgress(title: TitleRecord) {
    setLibrary((prev) =>
      updateLocalWatchProgress(prev, title.id, {
        progressPercent: 0,
        lastPositionSec: 0,
        durationSec: 0,
      }),
    );
    notify(`Progreso borrado para «${title.title}».`);
  }

  function handleSaveProgress(
    title: TitleRecord,
    progress: { progressPercent: number; lastPositionSec: number; durationSec: number },
  ) {
    setLibrary((prev) => updateLocalWatchProgress(prev, title.id, progress));
  }

  // Admin CRUD handlers
  async function handleSaveTitle(data: TitleFormInput, existingId?: string) {
    if (existingId) {
      const res = await apiUpdateTitleFull(existingId, data);
      setTitles(res.titles);
      notify(`«${data.title}» actualizado.`);
    } else {
      const res = await apiCreateTitle(data);
      setTitles(res.titles);
      notify(`«${data.title}» añadido al catálogo.`);
    }
  }

  async function handleSaveQuickLink(
    id: string,
    titleName: string,
    fields: { watchUrl: string; watchLabel: string; serverName: string; playbackMode: PlaybackMode },
  ) {
    const res = await apiUpdateQuickLink(id, fields);
    setTitles(res.titles);
    notify(`Enlace de «${titleName}» guardado.`);
  }

  async function handleDuplicateTitle(title: TitleRecord) {
    const res = await apiCreateTitle({
      title: `${title.title} (copia)`,
      originalTitle: title.originalTitle,
      mediaType: title.mediaType,
      synopsis: title.synopsis,
      year: title.year,
      rating: title.rating,
      ageRating: title.ageRating,
      runtimeLabel: title.runtimeLabel,
      genres: title.genres,
      posterUrl: title.posterUrl,
      backdropUrl: title.backdropUrl,
      trailerUrl: title.trailerUrl,
      watchUrl: title.watchUrl,
      watchLabel: title.watchLabel,
      serverName: title.serverName,
      playbackMode: title.playbackMode,
      status: 'draft',
      featuredHero: false,
      isTrending: false,
      isNewRelease: false,
      isOriginal: title.isOriginal,
      isForYou: false,
      isHiddenGem: false,
      isShortWatch: title.isShortWatch,
      isDailyPick: false,
      top10Rank: 0,
      tmdbId: title.tmdbId,
      accentTone: title.accentTone,
    });
    setTitles(res.titles);
    notify(`Copia en borrador creada para «${title.title}».`);
  }

  async function handleToggleStatus(title: TitleRecord) {
    const next = title.status === 'published' ? 'draft' : 'published';
    const res = await apiToggleTitleStatus(title.id, next);
    setTitles(res.titles);
    notify(
      next === 'published'
        ? `«${title.title}» publicado.`
        : `«${title.title}» ocultado como borrador.`,
    );
  }

  async function handleDeleteTitle(title: TitleRecord) {
    const res = await apiDeleteTitle(title.id);
    setTitles(res.titles);
    if (detailTitleId === title.id) setDetailTitleId(null);
    notify(`«${title.title}» eliminado.`);
  }

  async function handleBulkPatchTitles(
    ids: string[],
    patch: Partial<
      Pick<
        TitleRecord,
        'status' | 'featuredHero' | 'isForYou' | 'isHiddenGem' | 'isShortWatch' | 'isDailyPick' | 'playbackMode'
      >
    >,
  ) {
    const res = await apiBulkPatchTitles(ids, patch);
    setTitles(res.titles);
    if (ids.length === 1) {
      notify('Curación actualizada.');
    } else {
      notify(`Actualizados ${res.updated} títulos.`);
    }
  }

  async function handleSeedSamples() {
    const res = await apiSeedSampleCatalog();
    setTitles(res.titles);
    notify(
      res.added > 0
        ? `Se cargaron ${res.added} títulos de ejemplo listos para probar y editar.`
        : 'Los 8 títulos de ejemplo ya están en tu catálogo.',
    );
  }

  async function handleImportSingleTmdb(input: TitleFormInput) {
    const res = await apiCreateTitle(input);
    setTitles(res.titles);
    notify(`«${input.title}» importado desde TMDB.`);
  }

  async function handleImportBatchTmdb(inputs: TitleFormInput[]): Promise<number> {
    const res = await apiBatchCreateTitles(inputs);
    setTitles(res.titles);
    notify(`${res.created} ${res.created === 1 ? 'título importado' : 'títulos importados'}.`);
    return res.created;
  }

  async function handleImportBackup(payload: {
    titles: Partial<TitleRecord>[];
    settings?: Partial<GlobalSettings>;
    replace?: boolean;
  }): Promise<number> {
    const res = await apiImportBackup(payload);
    setTitles(res.titles);
    setSettings(res.settings);
    notify(`Respaldo importado (${res.imported} títulos).`);
    return res.imported;
  }

  async function handleSaveSettings(next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) {
    const res = await apiSaveGlobalSettings(next);
    setSettings(res.settings);
    setPreviewTheme(null);
    notify('Personalización y ajustes guardados.');
  }

  // Initial boot screen
  if (loading) {
    return (
      <div className="min-h-screen cp-app-bg flex items-center justify-center gap-3 text-sm text-zinc-400">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
        <span>Cargando {settings.appName}...</span>
      </div>
    );
  }

  // Hard load failure
  if (loadError && titles.length === 0) {
    return (
      <div className="min-h-screen bg-[#07080A] text-[#F3F4F6] flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl bg-[#0F1219] border border-white/10 p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-white">No se pudo conectar</h1>
          <p className="text-sm text-zinc-400">{loadError}</p>
          <button
            type="button"
            onClick={() => void refreshPublic(true)}
            className="px-5 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // Maintenance gate for visitors (with discreet Admin PIN button)
  if (settings.maintenanceMode && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#07080A] text-[#F3F4F6] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full rounded-2xl bg-[#0F1219] border border-white/10 p-8 space-y-5">
          <p className="font-display text-xl font-extrabold tracking-tight text-white">
            {settings.appName}
          </p>
          <div className="h-px w-12 bg-[var(--accent)] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">En mantenimiento</h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            {settings.maintenanceMessage || DEFAULT_SETTINGS.maintenanceMessage}
          </p>
          <button
            type="button"
            onClick={() => setPinModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Acceso administrador</span>
          </button>
        </div>

        {pinModalOpen && (
          <AdminPinModal
            pinConfigured={pinConfigured}
            onClose={() => setPinModalOpen(false)}
            onClaimPin={handleClaimPin}
            onLoginPin={handleLoginPin}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen cp-app-bg text-[#F3F4F6] flex flex-col">
      <TopBar
        appName={effectiveTheme.appName}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isAdmin={isAdmin}
        pinConfigured={pinConfigured}
        onOpenAdminPin={() => setPinModalOpen(true)}
        onLockAdmin={handleLockAdmin}
        scrolled={scrolled}
      />

      <main className="flex-1">
        {/* Maintenance admin-only reminder */}
        {isAdmin && settings.maintenanceMode && activeTab !== 'admin' && (
          <div className="pt-14 md:pt-16 bg-amber-950/50 border-b border-amber-500/25">
            <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-200">
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Modo mantenimiento activo: solo tú puedes ver el catálogo mientras esté desbloqueado.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="underline font-semibold whitespace-nowrap cursor-pointer"
              >
                Desactivar
              </button>
            </div>
          </div>
        )}

        {/* HOME VIEW */}
        {activeTab === 'home' && (
          <div>
            {publishedTitles.length === 0 ? (
              <section className="max-w-[1400px] mx-auto px-5 md:px-10 pt-32 pb-20">
                <div className="max-w-2xl rounded-2xl bg-[#0D1016] border border-white/10 p-8 sm:p-12 space-y-6">
                  <p className="text-xs font-semibold text-[var(--accent-text)]">
                    {settings.subtitle || 'Catálogo listo en la nube'}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    {isAdmin
                      ? `Bienvenido a ${settings.appName}`
                      : !pinConfigured
                        ? `Estrena ${settings.appName} en un paso`
                        : 'El catálogo se está preparando'}
                  </h1>
                  <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                    {isAdmin
                      ? 'Aún no hay títulos publicados. Añade tu primer título manualmente, importa fichas en español desde TMDB o carga 8 ejemplos listos para probar el reproductor y editar sus enlaces.'
                      : !pinConfigured
                        ? 'Crea tu PIN de administrador para desbloquear el panel, cargar 8 ejemplos de prueba o importar tus películas y series desde TMDB. Los visitantes entrarán directo sin iniciar sesión.'
                        : 'Todavía no hay películas ni series publicadas. Si eres el administrador, entra con tu PIN para añadir contenido.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditorTarget({ open: true, title: null })}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          Añadir primer título
                        </button>
                        <button
                          type="button"
                          disabled={seedingHero}
                          onClick={async () => {
                            setSeedingHero(true);
                            try {
                              await handleSeedSamples();
                            } finally {
                              setSeedingHero(false);
                            }
                          }}
                          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <Database className="w-4 h-4" />
                          {seedingHero ? 'Cargando ejemplos...' : 'Cargar 8 ejemplos'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('admin')}
                          className="px-4 py-3 rounded-lg bg-white/8 hover:bg-white/15 text-sm font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
                        >
                          Ir a Panel Admin
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPinModalOpen(true)}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Lock className="w-4 h-4" />
                        <span>{pinConfigured ? 'Entrar con PIN Admin' : 'Crear PIN de administrador'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <>
                <HeroCarousel
                  titles={heroTitles}
                  defaultPlaybackMode={effectiveTheme.defaultPlaybackMode}
                  heroStyle={effectiveTheme.heroStyle}
                  library={library}
                  onPlay={handlePlayTitle}
                  onExternalLaunch={handleExternalLaunch}
                  onOpenDetail={(t) => setDetailTitleId(t.id)}
                  onToggleList={handleToggleList}
                />

                {/* Optional global announcement banner */}
                {effectiveTheme.announcementEnabled && effectiveTheme.announcementText.trim() && (
                  <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 pt-6">
                    <div className="cp-card cp-surface border border-white/10 px-4 py-3 flex items-center gap-3 text-sm text-zinc-200">
                      <Megaphone className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <p className="leading-snug">{effectiveTheme.announcementText}</p>
                    </div>
                  </div>
                )}

                <HomeCatalogFeed
                  publishedTitles={publishedTitles}
                  continueWatchingTitles={continueWatchingTitles}
                  trendingTitles={trendingTitles}
                  newReleaseTitles={newReleaseTitles}
                  top10Titles={top10Titles}
                  originalTitles={originalTitles}
                  settings={effectiveTheme}
                  library={library}
                  isAdmin={isAdmin}
                  onSelectTitle={(t) => setDetailTitleId(t.id)}
                  onQuickPlay={handlePlayTitle}
                  onExternalLaunch={handleExternalLaunch}
                  onToggleList={handleToggleList}
                  onOpenExplore={() => {
                    setActiveTab('explore');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenAdmin={() => {
                    setActiveTab('admin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </div>
        )}

        {/* EXPLORE VIEW */}
        {activeTab === 'explore' && (
          <ExploreView
            titles={publishedTitles}
            library={library}
            onSelect={(t) => setDetailTitleId(t.id)}
            onBackHome={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* MY LIST VIEW */}
        {activeTab === 'mylist' && (
          <MyListView
            titles={publishedTitles}
            library={library}
            defaultPlaybackMode={settings.defaultPlaybackMode}
            onSelect={(t) => setDetailTitleId(t.id)}
            onPlay={handlePlayTitle}
            onExternalLaunch={handleExternalLaunch}
            onToggleList={handleToggleList}
            onResetProgress={handleResetProgress}
            onGoExplore={() => setActiveTab('explore')}
            onBackHome={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* ADMIN VIEW (strictly guarded by server-verified PIN session) */}
        {activeTab === 'admin' && isAdmin && (
          <AdminPanel
            titles={titles}
            settings={effectiveTheme}
            envManagedPin={envManagedPin}
            onBackHome={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLockAdmin={handleLockAdmin}
            onCreateNew={() => setEditorTarget({ open: true, title: null })}
            onEditFull={(t) => setEditorTarget({ open: true, title: t })}
            onEditLink={(t) => setQuickLinkTarget(t)}
            onDuplicate={handleDuplicateTitle}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDeleteTitle}
            onBulkPatch={handleBulkPatchTitles}
            onSeedSamples={handleSeedSamples}
            onImportSingle={handleImportSingleTmdb}
            onImportBatch={handleImportBatchTmdb}
            onSaveSettings={handleSaveSettings}
            onPreviewTheme={(preview) => setPreviewTheme(preview)}
            onChangePin={handleChangePin}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      <Footer
        appName={effectiveTheme.appName}
        subtitle={effectiveTheme.subtitle}
        isAdmin={isAdmin}
        pinConfigured={pinConfigured}
        onOpenAdmin={() => {
          if (isAdmin) {
            setActiveTab('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            setPinModalOpen(true);
          }
        }}
        onLockAdmin={handleLockAdmin}
      />

      {/* Admin PIN modal */}
      {pinModalOpen && (
        <AdminPinModal
          pinConfigured={pinConfigured}
          onClose={() => setPinModalOpen(false)}
          onClaimPin={handleClaimPin}
          onLoginPin={handleLoginPin}
        />
      )}

      {/* Title detail modal */}
      {activeDetailTitle && (
        <TitleDetailModal
          title={activeDetailTitle}
          defaultPlaybackMode={settings.defaultPlaybackMode}
          libraryItem={library[activeDetailTitle.id]}
          isAdmin={isAdmin}
          onClose={() => setDetailTitleId(null)}
          onPlay={handlePlayTitle}
          onPlayTrailer={(t) => setPlayerState({ title: t, mode: 'trailer' })}
          onExternalLaunch={handleExternalLaunch}
          onToggleList={handleToggleList}
          onAdminEditLink={isAdmin ? (t) => setQuickLinkTarget(t) : undefined}
          onAdminEditFull={isAdmin ? (t) => setEditorTarget({ open: true, title: t }) : undefined}
        />
      )}

      {/* Integrated video / embed / trailer modal */}
      {playerState && (
        <VideoPlayerModal
          title={playerState.title}
          mode={playerState.mode}
          libraryItem={library[playerState.title.id]}
          onClose={() => setPlayerState(null)}
          onSaveProgress={(prog) => handleSaveProgress(playerState.title, prog)}
        />
      )}

      {/* Admin full editor modal */}
      {isAdmin && editorTarget.open && (
        <AdminTitleEditorModal
          initial={editorTarget.title}
          onClose={() => setEditorTarget({ open: false, title: null })}
          onSave={handleSaveTitle}
        />
      )}

      {/* Admin quick watch link modal */}
      {isAdmin && quickLinkTarget && (
        <QuickLinkModal
          title={quickLinkTarget}
          onClose={() => setQuickLinkTarget(null)}
          onSave={(fields) => handleSaveQuickLink(quickLinkTarget.id, quickLinkTarget.title, fields)}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-32 md:bottom-16 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-xs sm:text-sm font-medium shadow-2xl border transition-opacity ${
            toast.tone === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
              : 'bg-[#12161F]/95 border-white/15 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
