import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Database, Loader2, LogOut, Megaphone, Plus, ShieldAlert } from 'lucide-react';
import { auth, isQuotaError } from './firebase';
import {
  addAdminDelegate,
  batchCreateTitles,
  checkDelegatedAdmin,
  createTitle,
  ensureUserRootDoc,
  removeAdminDelegate,
  removeTitle,
  saveGlobalSettings,
  saveWatchProgress,
  seedSampleCatalog,
  subscribeAdminDelegates,
  subscribeSettings,
  subscribeTitles,
  subscribeUserLibrary,
  toggleMyListItem,
  toggleTitleStatus,
  updateTitleFull,
  updateTitleQuickLink,
} from './services/firestoreService';
import {
  DEFAULT_SETTINGS,
  PRIMARY_ADMIN_EMAIL,
  resolvePlaybackMode,
  type AccentPalette,
  type AdminDelegate,
  type AppTab,
  type DefaultPlaybackMode,
  type GlobalSettings,
  type LibraryItem,
  type PlaybackMode,
  type TitleFormInput,
  type TitleRecord,
} from './types';
import { AuthGate } from './components/AuthGate';
import { TopBar } from './components/TopBar';
import { HeroCarousel } from './components/HeroCarousel';
import { ContentRow } from './components/ContentRow';
import { ExploreView } from './components/ExploreView';
import { MyListView } from './components/MyListView';
import { TitleDetailModal } from './components/TitleDetailModal';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { Footer } from './components/Footer';
import { AdminPanel } from './components/admin/AdminPanel';
import { AdminTitleEditorModal } from './components/admin/AdminTitleEditorModal';
import { QuickLinkModal } from './components/admin/QuickLinkModal';

interface ToastState {
  id: number;
  text: string;
  tone: 'default' | 'error';
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [roleReady, setRoleReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<GlobalSettings>(DEFAULT_SETTINGS);
  const [previewPalette, setPreviewPalette] = useState<AccentPalette | null>(null);
  const [titles, setTitles] = useState<TitleRecord[]>([]);
  const [titlesLoaded, setTitlesLoaded] = useState(false);
  const [library, setLibrary] = useState<Record<string, LibraryItem>>({});
  const [delegates, setDelegates] = useState<AdminDelegate[]>([]);
  const [fatalError, setFatalError] = useState<Error | null>(null);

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

  if (fatalError) {
    throw fatalError;
  }

  // Track scroll for translucent TopBar
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Apply dynamic accent palette & document title
  const effectivePalette = previewPalette || settings.accentPalette || 'emerald';
  useEffect(() => {
    document.documentElement.dataset.accent = effectivePalette;
  }, [effectivePalette]);

  useEffect(() => {
    document.title = `${settings.appName || 'CinePulse'} — Catálogo de streaming`;
  }, [settings.appName]);

  // Clear preview palette when leaving admin
  useEffect(() => {
    if (activeTab !== 'admin' && previewPalette) {
      setPreviewPalette(null);
    }
  }, [activeTab, previewPalette]);

  // Firebase Auth listener & role verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setTitlesLoaded(false);

      if (!nextUser) {
        setIsAdmin(false);
        setRoleReady(true);
        setTitles([]);
        setLibrary({});
        setDelegates([]);
        setActiveTab('home');
        return;
      }

      setRoleReady(false);
      try {
        await ensureUserRootDoc(nextUser.uid, nextUser.displayName || nextUser.email || 'Usuario');
        const emailLower = (nextUser.email || '').toLowerCase();
        if (nextUser.emailVerified && emailLower === PRIMARY_ADMIN_EMAIL) {
          setIsAdmin(true);
        } else if (nextUser.emailVerified) {
          const delegated = await checkDelegatedAdmin(nextUser.uid);
          setIsAdmin(delegated);
        } else {
          setIsAdmin(false);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        } else {
          console.error(err);
          setIsAdmin(false);
        }
      } finally {
        setRoleReady(true);
      }
    });
    return unsub;
  }, []);

  // Keep non-admins off Admin tab
  useEffect(() => {
    if (roleReady && !isAdmin && activeTab === 'admin') {
      setActiveTab('home');
    }
  }, [roleReady, isAdmin, activeTab]);

  // Live Firestore subscriptions (strictly gated on authReady & roleReady)
  const uid = user?.uid || '';

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubSettings = subscribeSettings(
      (s) => {
        setSettings(s);
        setPreviewPalette(null);
      },
      (err) => {
        if (isQuotaError(err)) setFatalError(err);
        else notify('No se pudieron sincronizar los ajustes globales.', 'error');
      },
    );
    return unsubSettings;
  }, [authReady, uid, notify]);

  useEffect(() => {
    if (!authReady || !roleReady || !uid) return;
    const unsubTitles = subscribeTitles(
      isAdmin,
      (items) => {
        setTitles(items);
        setTitlesLoaded(true);
      },
      (err) => {
        if (isQuotaError(err)) setFatalError(err);
        else {
          setTitlesLoaded(true);
          notify('Error al cargar el catálogo desde Firestore.', 'error');
        }
      },
    );
    return unsubTitles;
  }, [authReady, roleReady, uid, isAdmin, notify]);

  useEffect(() => {
    if (!authReady || !roleReady || !uid) return;
    const unsubLib = subscribeUserLibrary(
      uid,
      (map) => setLibrary(map),
      (err) => {
        if (isQuotaError(err)) setFatalError(err);
        else notify('No se pudo cargar tu lista privada.', 'error');
      },
    );
    return unsubLib;
  }, [authReady, roleReady, uid, notify]);

  useEffect(() => {
    if (!authReady || !roleReady || !uid || !isAdmin) {
      setDelegates([]);
      return;
    }
    const unsubAdmins = subscribeAdminDelegates(
      (list) => setDelegates(list),
      (err) => {
        if (isQuotaError(err)) setFatalError(err);
      },
    );
    return unsubAdmins;
  }, [authReady, roleReady, uid, isAdmin]);

  // Derived viewer catalog (published only)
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

  // Handlers
  async function handleSignOut() {
    await signOut(auth);
  }

  function handlePlayTitle(title: TitleRecord) {
    const effective = resolvePlaybackMode(title.playbackMode, settings.defaultPlaybackMode);
    if (effective === 'external') {
      handleExternalLaunch(title);
      return;
    }
    setPlayerState({ title, mode: effective });
  }

  function handleExternalLaunch(title: TitleRecord) {
    if (!uid) return;
    const current = library[title.id];
    if (!current || current.progressPercent < 5) {
      void saveWatchProgress(uid, title.id, current, {
        progressPercent: 10,
        lastPositionSec: 0,
        durationSec: 0,
      }).catch(() => {});
    }
  }

  async function handleToggleList(title: TitleRecord) {
    if (!uid) return;
    try {
      const added = await toggleMyListItem(uid, title.id, library[title.id]);
      notify(added ? `«${title.title}» añadido a Mi Lista.` : `«${title.title}» quitado de Mi Lista.`);
    } catch (err) {
      if (isQuotaError(err)) setFatalError(err instanceof Error ? err : new Error(String(err)));
      else notify('No se pudo actualizar Mi Lista.', 'error');
    }
  }

  async function handleResetProgress(title: TitleRecord) {
    if (!uid) return;
    try {
      await saveWatchProgress(uid, title.id, library[title.id], {
        progressPercent: 0,
        lastPositionSec: 0,
        durationSec: 0,
      });
      notify(`Progreso borrado para «${title.title}».`);
    } catch {
      notify('No se pudo borrar el progreso.', 'error');
    }
  }

  async function handleSaveProgress(
    title: TitleRecord,
    progress: { progressPercent: number; lastPositionSec: number; durationSec: number },
  ) {
    if (!uid) return;
    try {
      await saveWatchProgress(uid, title.id, library[title.id], progress);
    } catch (err) {
      if (isQuotaError(err)) setFatalError(err instanceof Error ? err : new Error(String(err)));
    }
  }

  // Admin handlers
  async function handleSaveTitle(data: TitleFormInput, existingId?: string) {
    if (!uid) return;
    if (existingId) {
      await updateTitleFull(existingId, data);
      notify(`«${data.title}» actualizado.`);
    } else {
      await createTitle(data, uid);
      notify(`«${data.title}» añadido al catálogo.`);
    }
  }

  async function handleSaveQuickLink(
    id: string,
    titleName: string,
    fields: { watchUrl: string; watchLabel: string; serverName: string; playbackMode: PlaybackMode },
  ) {
    await updateTitleQuickLink(id, fields);
    notify(`Enlace de «${titleName}» guardado.`);
  }

  async function handleDuplicateTitle(title: TitleRecord) {
    if (!uid) return;
    await createTitle(
      {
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
        top10Rank: 0,
        tmdbId: title.tmdbId,
        accentTone: title.accentTone,
      },
      uid,
    );
    notify(`Copia en borrador creada para «${title.title}».`);
  }

  async function handleToggleStatus(title: TitleRecord) {
    const next = title.status === 'published' ? 'draft' : 'published';
    await toggleTitleStatus(title.id, next);
    notify(next === 'published' ? `«${title.title}» publicado.` : `«${title.title}» ocultado como borrador.`);
  }

  async function handleDeleteTitle(title: TitleRecord) {
    await removeTitle(title.id);
    if (detailTitleId === title.id) setDetailTitleId(null);
    notify(`«${title.title}» eliminado.`);
  }

  async function handleSeedSamples() {
    if (!uid) return;
    const count = await seedSampleCatalog(uid);
    notify(
      count > 0
        ? `Se cargaron ${count} títulos de ejemplo listos para probar y editar.`
        : 'Los 8 títulos de ejemplo ya están en tu catálogo.',
    );
  }

  async function handleImportSingleTmdb(input: TitleFormInput) {
    if (!uid) return;
    await createTitle(input, uid);
    notify(`«${input.title}» importado desde TMDB.`);
  }

  async function handleImportBatchTmdb(inputs: TitleFormInput[]): Promise<number> {
    if (!uid) return 0;
    const count = await batchCreateTitles(inputs, uid);
    notify(`${count} ${count === 1 ? 'título importado' : 'títulos importados'} en Firestore.`);
    return count;
  }

  async function handleSaveSettings(next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) {
    if (!uid) return;
    await saveGlobalSettings(next, uid);
    setPreviewPalette(null);
    notify('Ajustes globales sincronizados en tiempo real.');
  }

  async function handleAddDelegate(delegateUid: string, label: string, email: string) {
    if (!uid) return;
    await addAdminDelegate(delegateUid, label, email, uid);
    notify('Administrador delegado autorizado.');
  }

  async function handleRemoveDelegate(delegateUid: string) {
    await removeAdminDelegate(delegateUid);
    notify('Acceso delegado revocado.');
  }

  // Boot loading state
  if (!authReady || (user && !roleReady)) {
    return (
      <div className="min-h-screen bg-[#07080A] flex items-center justify-center gap-3 text-sm text-zinc-400">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
        <span>Cargando {settings.appName}...</span>
      </div>
    );
  }

  // Unauthenticated gate
  if (!user) {
    return <AuthGate appName={settings.appName} />;
  }

  // Maintenance gate for non-admins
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
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/18 text-sm font-medium text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  const hasAnySectionRow =
    (settings.showContinueWatching && continueWatchingTitles.length > 0) ||
    (settings.showTrending && trendingTitles.length > 0) ||
    (settings.showNewReleases && newReleaseTitles.length > 0) ||
    (settings.showTop10 && top10Titles.length > 0) ||
    (settings.showOriginals && originalTitles.length > 0);

  return (
    <div className="min-h-screen bg-[#07080A] text-[#F3F4F6] flex flex-col">
      <TopBar
        appName={settings.appName}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isAdmin={isAdmin}
        user={user}
        onSignOut={() => void handleSignOut()}
        scrolled={scrolled}
      />

      <main className="flex-1">
        {/* Maintenance admin-only reminder */}
        {isAdmin && settings.maintenanceMode && activeTab !== 'admin' && (
          <div className="pt-14 md:pt-16 bg-amber-950/50 border-b border-amber-500/25">
            <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-2.5 flex items-center justify-between gap-4 text-xs text-amber-200">
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Modo mantenimiento activo: solo los administradores pueden acceder ahora mismo.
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
            {!titlesLoaded ? (
              <div className="min-h-[75vh] flex items-center justify-center gap-3 text-sm text-zinc-400">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
                <span>Sincronizando catálogo...</span>
              </div>
            ) : publishedTitles.length === 0 ? (
              <section className="max-w-[1400px] mx-auto px-5 md:px-10 pt-32 pb-20">
                <div className="max-w-2xl rounded-2xl bg-[#0D1016] border border-white/10 p-8 sm:p-12 space-y-6">
                  <p className="text-xs font-semibold text-[var(--accent-text)]">
                    {settings.subtitle || 'Catálogo listo en la nube'}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    {isAdmin
                      ? `Bienvenido a ${settings.appName}`
                      : 'El catálogo se está preparando'}
                  </h1>
                  <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                    {isAdmin
                      ? 'Aún no hay títulos publicados. Añade tu primer título manualmente, importa fichas en español desde TMDB o carga 8 ejemplos listos para probar el reproductor y editar sus enlaces.'
                      : 'Todavía no hay películas ni series publicadas. Vuelve más tarde.'}
                  </p>
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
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
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <>
                <HeroCarousel
                  titles={heroTitles}
                  defaultPlaybackMode={settings.defaultPlaybackMode}
                  library={library}
                  onPlay={handlePlayTitle}
                  onExternalLaunch={handleExternalLaunch}
                  onOpenDetail={(t) => setDetailTitleId(t.id)}
                  onToggleList={(t) => void handleToggleList(t)}
                />

                {/* Optional global announcement banner */}
                {settings.announcementEnabled && settings.announcementText.trim() && (
                  <div className="max-w-[1400px] mx-auto px-5 md:px-10 pt-6">
                    <div className="rounded-xl bg-[#0F131B] border border-white/10 px-4 py-3 flex items-center gap-3 text-sm text-zinc-200">
                      <Megaphone className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <p className="leading-snug">{settings.announcementText}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-11 md:space-y-14 pt-8 md:pt-10">
                  {settings.showContinueWatching && continueWatchingTitles.length > 0 && (
                    <ContentRow
                      heading="Seguir viendo"
                      subtitle="Retoma exactamente donde lo dejaste"
                      titles={continueWatchingTitles}
                      variant="continue"
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                      onQuickPlay={handlePlayTitle}
                    />
                  )}

                  {settings.showTrending && trendingTitles.length > 0 && (
                    <ContentRow
                      heading="Tendencias"
                      titles={trendingTitles}
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                    />
                  )}

                  {settings.showNewReleases && newReleaseTitles.length > 0 && (
                    <ContentRow
                      heading="Estrenos"
                      titles={newReleaseTitles}
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                    />
                  )}

                  {settings.showTop10 && top10Titles.length > 0 && (
                    <ContentRow
                      heading="Top 10"
                      subtitle="Los títulos más destacados del catálogo"
                      titles={top10Titles}
                      variant="top10"
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                    />
                  )}

                  {settings.showOriginals && originalTitles.length > 0 && (
                    <ContentRow
                      heading="Originales"
                      titles={originalTitles}
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                    />
                  )}

                  {!hasAnySectionRow && (
                    <ContentRow
                      heading="Añadidos recientemente"
                      titles={publishedTitles}
                      library={library}
                      onSelect={(t) => setDetailTitleId(t.id)}
                    />
                  )}
                </div>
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
          />
        )}

        {/* MY LIST VIEW */}
        {activeTab === 'mylist' && (
          <MyListView
            titles={publishedTitles}
            library={library}
            onSelect={(t) => setDetailTitleId(t.id)}
            onPlay={handlePlayTitle}
            onToggleList={(t) => void handleToggleList(t)}
            onResetProgress={(t) => void handleResetProgress(t)}
            onGoExplore={() => setActiveTab('explore')}
          />
        )}

        {/* ADMIN VIEW (strictly guarded) */}
        {activeTab === 'admin' && isAdmin && (
          <AdminPanel
            titles={titles}
            settings={settings}
            delegates={delegates}
            currentUid={user.uid}
            currentEmail={user.email || ''}
            onCreateNew={() => setEditorTarget({ open: true, title: null })}
            onEditFull={(t) => setEditorTarget({ open: true, title: t })}
            onEditLink={(t) => setQuickLinkTarget(t)}
            onDuplicate={handleDuplicateTitle}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDeleteTitle}
            onSeedSamples={handleSeedSamples}
            onImportSingle={handleImportSingleTmdb}
            onImportBatch={handleImportBatchTmdb}
            onSaveSettings={handleSaveSettings}
            onPreviewPalette={(p) => setPreviewPalette(p)}
            onAddDelegate={handleAddDelegate}
            onRemoveDelegate={handleRemoveDelegate}
          />
        )}
      </main>

      <Footer appName={settings.appName} subtitle={settings.subtitle} />

      {/* Title detail modal */}
      {activeDetailTitle && (
        <TitleDetailModal
          title={activeDetailTitle}
          defaultPlaybackMode={settings.defaultPlaybackMode}
          libraryItem={library[activeDetailTitle.id]}
          isAdmin={isAdmin}
          onClose={() => setDetailTitleId(null)}
          onPlay={(t) => handlePlayTitle(t)}
          onPlayTrailer={(t) => setPlayerState({ title: t, mode: 'trailer' })}
          onExternalLaunch={handleExternalLaunch}
          onToggleList={(t) => void handleToggleList(t)}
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
          onSaveProgress={(prog) => void handleSaveProgress(playerState.title, prog)}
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
          className={`fixed bottom-20 md:bottom-6 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-xs sm:text-sm font-medium shadow-2xl border transition-opacity ${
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
