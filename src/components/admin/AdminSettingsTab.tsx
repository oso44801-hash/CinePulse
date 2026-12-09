import { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import {
  ACCENT_PALETTES,
  LIMITS,
  type AccentPalette,
  type DefaultPlaybackMode,
  type GlobalSettings,
} from '../../types';

interface AdminSettingsTabProps {
  settings: GlobalSettings;
  onSave: (next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) => Promise<void>;
  onPreviewPalette: (palette: AccentPalette) => void;
}

export function AdminSettingsTab({ settings, onSave, onPreviewPalette }: AdminSettingsTabProps) {
  const [form, setForm] = useState({
    appName: settings.appName,
    subtitle: settings.subtitle,
    announcementText: settings.announcementText,
    announcementEnabled: settings.announcementEnabled,
    accentPalette: settings.accentPalette,
    defaultPlaybackMode: settings.defaultPlaybackMode,
    showContinueWatching: settings.showContinueWatching,
    showTrending: settings.showTrending,
    showNewReleases: settings.showNewReleases,
    showTop10: settings.showTop10,
    showOriginals: settings.showOriginals,
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      appName: settings.appName,
      subtitle: settings.subtitle,
      announcementText: settings.announcementText,
      announcementEnabled: settings.announcementEnabled,
      accentPalette: settings.accentPalette,
      defaultPlaybackMode: settings.defaultPlaybackMode,
      showContinueWatching: settings.showContinueWatching,
      showTrending: settings.showTrending,
      showNewReleases: settings.showNewReleases,
      showTop10: settings.showTop10,
      showOriginals: settings.showOriginals,
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage,
    });
  }, [settings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-8">
      {/* Branding */}
      <section className="space-y-4 pb-6 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Identidad y aviso global</h2>
          <p className="text-xs text-zinc-400">
            Los cambios se sincronizan en tiempo real con todos los visitantes conectados.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">Nombre de la plataforma</span>
            <input
              type="text"
              required
              maxLength={LIMITS.appNameMax}
              value={form.appName}
              onChange={(e) => setForm({ ...form, appName: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">Subtítulo</span>
            <input
              type="text"
              maxLength={LIMITS.subtitleMax}
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
            />
          </label>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="inline-flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span>Mostrar banner de aviso en Inicio</span>
          </label>
          <input
            type="text"
            maxLength={LIMITS.announcementMax}
            value={form.announcementText}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
            placeholder="Ej. Nuevos estrenos añadidos este fin de semana."
            className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-sm text-white placeholder:text-zinc-600 focus:border-[var(--accent)]"
          />
        </div>
      </section>

      {/* Accent palette */}
      <section className="space-y-4 pb-6 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Paleta de acento global</h2>
          <p className="text-xs text-zinc-400">
            Elige el color principal de botones, barras de progreso y destacados.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {ACCENT_PALETTES.map((p) => {
            const active = form.accentPalette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setForm({ ...form, accentPalette: p.id });
                  onPreviewPalette(p.id);
                }}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#12161F] border-white/40'
                    : 'bg-[#0D1016] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="w-6 h-6 rounded-md shrink-0"
                    style={{ backgroundColor: p.swatch }}
                  />
                  {active && <Check className="w-4 h-4 text-white" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{p.name}</p>
                  <p className="text-xs text-zinc-400 mt-0.5 leading-snug">{p.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Default playback mode & Home sections */}
      <section className="space-y-4 pb-6 border-b border-white/8">
        <h2 className="font-display text-lg font-bold text-white">Reproducción y secciones de Inicio</h2>

        <label className="block space-y-1.5 max-w-md">
          <span className="text-xs font-medium text-zinc-300">
            Modo de reproducción por defecto (cuando un título usa «Según ajuste global»)
          </span>
          <select
            value={form.defaultPlaybackMode}
            onChange={(e) =>
              setForm({ ...form, defaultPlaybackMode: e.target.value as DefaultPlaybackMode })
            }
            className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-sm text-white cursor-pointer"
          >
            <option value="native">Reproductor integrado (MP4 / HLS .m3u8)</option>
            <option value="embed">Reproductor embebido (iframe HTTPS)</option>
            <option value="external">Abrir enlace directamente (nueva pestaña)</option>
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
          {(
            [
              { key: 'showContinueWatching', label: 'Seguir viendo' },
              { key: 'showTrending', label: 'Tendencias' },
              { key: 'showNewReleases', label: 'Estrenos' },
              { key: 'showTop10', label: 'Top 10 numerado' },
              { key: 'showOriginals', label: 'Originales' },
            ] as const
          ).map((sec) => (
            <label
              key={sec.key}
              className="flex items-center justify-between px-3.5 py-3 rounded-lg bg-[#0D1016] border border-white/10 text-sm text-zinc-200 cursor-pointer"
            >
              <span>{sec.label}</span>
              <input
                type="checkbox"
                checked={form[sec.key]}
                onChange={(e) => setForm({ ...form, [sec.key]: e.target.checked })}
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Maintenance mode */}
      <section className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Modo mantenimiento</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Bloquea el acceso a usuarios finales con el mensaje inferior, pero te permite entrar y
              editar con normalidad como administrador.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span>{form.maintenanceMode ? 'Activo' : 'Desactivado'}</span>
          </label>
        </div>

        <textarea
          rows={2}
          maxLength={LIMITS.maintenanceMsgMax}
          value={form.maintenanceMessage}
          onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
          className="w-full p-3 rounded-lg bg-[#0D1016] border border-white/12 text-sm text-white focus:border-[var(--accent)]"
        />
      </section>

      <div className="pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Guardando ajustes...' : 'Guardar ajustes globales'}</span>
        </button>
      </div>
    </form>
  );
}
