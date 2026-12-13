import { useState } from 'react';
import { ArrowLeft, Download, Film, KeyRound, LogOut, Palette, Sparkles } from 'lucide-react';
import type { GlobalSettings, TitleFormInput, TitleRecord } from '../../types';
import { AdminCatalogTab } from './AdminCatalogTab';
import { AdminCurationTab } from './AdminCurationTab';
import { AdminTmdbTab } from './AdminTmdbTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminAccessTab } from './AdminAccessTab';

export type AdminSection = 'catalog' | 'curation' | 'tmdb' | 'settings' | 'access';

interface AdminPanelProps {
  titles: TitleRecord[];
  settings: GlobalSettings;
  envManagedPin: boolean;
  onBackHome: () => void;
  onLockAdmin: () => void;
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
  onImportSingle: (input: TitleFormInput) => Promise<void>;
  onImportBatch: (inputs: TitleFormInput[]) => Promise<number>;
  onSaveSettings: (next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) => Promise<void>;
  onPreviewTheme: (preview: Partial<GlobalSettings> | null) => void;
  onChangePin: (currentPin: string, newPin: string, confirmPin: string) => Promise<void>;
  onImportBackup: (payload: {
    titles: Partial<TitleRecord>[];
    settings?: Partial<GlobalSettings>;
    replace?: boolean;
  }) => Promise<number>;
}

export function AdminPanel({
  titles,
  settings,
  envManagedPin,
  onBackHome,
  onLockAdmin,
  onCreateNew,
  onEditFull,
  onEditLink,
  onDuplicate,
  onToggleStatus,
  onDelete,
  onBulkPatch,
  onSeedSamples,
  onImportSingle,
  onImportBatch,
  onSaveSettings,
  onPreviewTheme,
  onChangePin,
  onImportBackup,
}: AdminPanelProps) {
  const [section, setSection] = useState<AdminSection>('catalog');
  const existingTmdbIds = new Set(titles.map((t) => t.tmdbId).filter((id) => id > 0));

  const tabs: Array<{ id: AdminSection; label: string; icon: typeof Film }> = [
    { id: 'catalog', label: 'Catálogo', icon: Film },
    { id: 'curation', label: 'Curación Inicio', icon: Sparkles },
    { id: 'tmdb', label: 'TMDB', icon: Download },
    { id: 'settings', label: 'Estilo y Ajustes', icon: Palette },
    { id: 'access', label: 'PIN y Nube', icon: KeyRound },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 pt-24 pb-16 space-y-8">
      <div className="flex flex-col gap-5 border-b border-white/8 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al menú principal</span>
          </button>

          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs sm:text-sm font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Salir Admin</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white">
              Panel de administración
            </h1>
            <p className="text-sm text-zinc-400">
              Gestiona títulos, curación de Inicio, diseño visual, colores y configuración global.
            </p>
          </div>

          <nav
            aria-label="Secciones de administración"
            className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center justify-center sm:justify-start gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                      : 'bg-[#10131A] sm:bg-transparent text-zinc-300 hover:text-white hover:bg-white/8 border border-white/10 sm:border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {section === 'catalog' && (
        <AdminCatalogTab
          titles={titles}
          onCreateNew={onCreateNew}
          onEditFull={onEditFull}
          onEditLink={onEditLink}
          onDuplicate={onDuplicate}
          onToggleStatus={onToggleStatus}
          onDelete={onDelete}
          onBulkPatch={onBulkPatch}
          onSeedSamples={onSeedSamples}
          onOpenTmdb={() => setSection('tmdb')}
        />
      )}

      {section === 'curation' && (
        <AdminCurationTab
          titles={titles}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onBulkPatch={onBulkPatch}
        />
      )}

      {section === 'tmdb' && (
        <AdminTmdbTab
          existingTmdbIds={existingTmdbIds}
          onImportSingle={onImportSingle}
          onImportBatch={onImportBatch}
        />
      )}

      {section === 'settings' && (
        <AdminSettingsTab
          settings={settings}
          onSave={onSaveSettings}
          onPreviewTheme={onPreviewTheme}
        />
      )}

      {section === 'access' && (
        <AdminAccessTab
          envManagedPin={envManagedPin}
          titles={titles}
          settings={settings}
          onChangePin={onChangePin}
          onImportBackup={onImportBackup}
        />
      )}
    </div>
  );
}
