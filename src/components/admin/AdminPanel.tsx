import { useState } from 'react';
import { Download, Film, KeyRound, Settings } from 'lucide-react';
import type { AccentPalette, GlobalSettings, TitleFormInput, TitleRecord } from '../../types';
import { AdminCatalogTab } from './AdminCatalogTab';
import { AdminTmdbTab } from './AdminTmdbTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminAccessTab } from './AdminAccessTab';

export type AdminSection = 'catalog' | 'tmdb' | 'settings' | 'access';

interface AdminPanelProps {
  titles: TitleRecord[];
  settings: GlobalSettings;
  envManagedPin: boolean;
  onCreateNew: () => void;
  onEditFull: (title: TitleRecord) => void;
  onEditLink: (title: TitleRecord) => void;
  onDuplicate: (title: TitleRecord) => Promise<void>;
  onToggleStatus: (title: TitleRecord) => Promise<void>;
  onDelete: (title: TitleRecord) => Promise<void>;
  onSeedSamples: () => Promise<void>;
  onImportSingle: (input: TitleFormInput) => Promise<void>;
  onImportBatch: (inputs: TitleFormInput[]) => Promise<number>;
  onSaveSettings: (next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) => Promise<void>;
  onPreviewPalette: (palette: AccentPalette) => void;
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
  onCreateNew,
  onEditFull,
  onEditLink,
  onDuplicate,
  onToggleStatus,
  onDelete,
  onSeedSamples,
  onImportSingle,
  onImportBatch,
  onSaveSettings,
  onPreviewPalette,
  onChangePin,
  onImportBackup,
}: AdminPanelProps) {
  const [section, setSection] = useState<AdminSection>('catalog');
  const existingTmdbIds = new Set(titles.map((t) => t.tmdbId).filter((id) => id > 0));

  const tabs: Array<{ id: AdminSection; label: string; icon: typeof Film }> = [
    { id: 'catalog', label: 'Catálogo', icon: Film },
    { id: 'tmdb', label: 'TMDB', icon: Download },
    { id: 'settings', label: 'Ajustes globales', icon: Settings },
    { id: 'access', label: 'PIN y Nube', icon: KeyRound },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-5 md:px-10 pt-24 pb-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b border-white/8 pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-white">
            Panel de administración
          </h1>
          <p className="text-sm text-zinc-400">
            Gestiona títulos, enlaces de reproducción, importaciones con TMDB y configuración global.
          </p>
        </div>

        <nav
          aria-label="Secciones de administración"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-white/6'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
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
          onSeedSamples={onSeedSamples}
          onOpenTmdb={() => setSection('tmdb')}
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
          onPreviewPalette={onPreviewPalette}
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
