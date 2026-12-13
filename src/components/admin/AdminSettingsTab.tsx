import { useEffect, useState } from 'react';
import { Check, LayoutTemplate, Palette, RotateCcw, Save, Shapes } from 'lucide-react';
import {
  ACCENT_PALETTES,
  BUTTON_SHAPES,
  CARD_SHAPES,
  DEFAULT_SETTINGS,
  LIMITS,
  sanitizeHexColor,
  SURFACE_THEMES,
  type CardDensity,
  type DefaultPlaybackMode,
  type GlobalSettings,
  type HeroStyle,
  type RowCardStyle,
} from '../../types';

interface AdminSettingsTabProps {
  settings: GlobalSettings;
  onSave: (next: Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>) => Promise<void>;
  onPreviewTheme: (preview: Partial<GlobalSettings> | null) => void;
}

type EditableSettings = Omit<GlobalSettings, 'updatedBy' | 'updatedAtMs'>;

function toEditable(settings: GlobalSettings): EditableSettings {
  const { updatedBy: _u, updatedAtMs: _t, ...rest } = settings;
  return { ...rest };
}

export function AdminSettingsTab({ settings, onSave, onPreviewTheme }: AdminSettingsTabProps) {
  const [form, setForm] = useState<EditableSettings>(() => toEditable(settings));
  const [hexDraft, setHexDraft] = useState(settings.customAccentHex || '#10b981');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(toEditable(settings));
    setHexDraft(settings.customAccentHex || '#10b981');
  }, [settings]);

  function updateVisual<K extends keyof EditableSettings>(key: K, value: EditableSettings[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      onPreviewTheme(next);
      return next;
    });
  }

  function handleResetVisualDefaults() {
    setForm((prev) => {
      const next: EditableSettings = {
        ...prev,
        accentPalette: DEFAULT_SETTINGS.accentPalette,
        customAccentHex: DEFAULT_SETTINGS.customAccentHex,
        surfaceTheme: DEFAULT_SETTINGS.surfaceTheme,
        cardShape: DEFAULT_SETTINGS.cardShape,
        buttonShape: DEFAULT_SETTINGS.buttonShape,
        heroStyle: DEFAULT_SETTINGS.heroStyle,
        rowCardStyle: DEFAULT_SETTINGS.rowCardStyle,
        cardDensity: DEFAULT_SETTINGS.cardDensity,
      };
      onPreviewTheme(next);
      return next;
    });
    setHexDraft(DEFAULT_SETTINGS.customAccentHex);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...form,
        customAccentHex: sanitizeHexColor(hexDraft, form.customAccentHex),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-8">
      {/* Branding */}
      <section className="space-y-4 pb-6 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Identidad y aviso global</h2>
          <p className="text-xs text-zinc-400">
            Personaliza el nombre de tu plataforma y muestra un aviso destacado debajo de la portada.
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

      {/* Colors & Surface Theme Studio */}
      <section className="space-y-6 pb-6 border-b border-white/8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Palette className="w-5 h-5 text-[var(--accent-text)]" />
              <span>Colores y atmósfera visual</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Vista previa en vivo al instante. Pulsa «Guardar cambios» abajo para aplicarlo a todos tus usuarios.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetVisualDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar estilo</span>
          </button>
        </div>

        {/* 8 Accent Palettes + Custom HEX */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-zinc-300">Color de acento principal</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ACCENT_PALETTES.map((p) => {
              const active = form.accentPalette === p.id;
              const swatchColor = p.id === 'custom' ? sanitizeHexColor(hexDraft, p.swatch) : p.swatch;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateVisual('accentPalette', p.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                    active
                      ? 'bg-[#141925] border-white/45'
                      : 'bg-[#0D1016] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-6 h-6 rounded-md shrink-0 border border-white/15"
                      style={{ backgroundColor: swatchColor }}
                    />
                    {active && <Check className="w-4 h-4 text-white" />}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-white">{p.name}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{p.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {form.accentPalette === 'custom' && (
            <div className="rounded-xl bg-[#0D1016] border border-[var(--accent-border)] p-4 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="color"
                  value={sanitizeHexColor(hexDraft, '#3b82f6')}
                  onChange={(e) => {
                    const hex = e.target.value.toLowerCase();
                    setHexDraft(hex);
                    updateVisual('customAccentHex', hex);
                  }}
                  className="w-11 h-11 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                />
                <div>
                  <span className="block text-xs font-semibold text-white">Selector libre de color</span>
                  <span className="text-[11px] text-zinc-400">
                    Ajusta automáticamente contraste de texto para botones
                  </span>
                </div>
              </label>

              <input
                type="text"
                value={hexDraft}
                maxLength={7}
                onChange={(e) => {
                  const val = e.target.value;
                  setHexDraft(val);
                  if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                    updateVisual('customAccentHex', val.toLowerCase());
                  }
                }}
                placeholder="#3b82f6"
                className="w-28 h-9 px-3 rounded-lg bg-[#080A0F] border border-white/15 text-xs font-mono text-white"
              />
            </div>
          )}
        </div>

        {/* Surface Themes */}
        <div className="space-y-3">
          <p className="text-xs font-semibold text-zinc-300">Fondo y ambiente de pantalla</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SURFACE_THEMES.map((theme) => {
              const active = form.surfaceTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => updateVisual('surfaceTheme', theme.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-2.5 ${
                    active
                      ? 'bg-[#141925] border-white/45'
                      : 'bg-[#0D1016] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-6 h-6 rounded-md border border-white/20"
                        style={{ backgroundColor: theme.bg }}
                      />
                      <span
                        className="w-6 h-6 rounded-md border border-white/20"
                        style={{ backgroundColor: theme.surface }}
                      />
                    </div>
                    {active && <Check className="w-4 h-4 text-white" />}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-white">{theme.name}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{theme.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Shapes & Layout Customization */}
      <section className="space-y-6 pb-6 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Shapes className="w-5 h-5 text-[var(--accent-text)]" />
            <span>Formas, estilo de tarjetas y portada</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Cambia la geometría de pósteres, botones y la presentación de las filas en móvil y escritorio.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card Shape */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-zinc-300">Forma de tarjetas y pósteres</p>
            <div className="grid grid-cols-3 gap-2">
              {CARD_SHAPES.map((s) => {
                const active = form.cardShape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => updateVisual('cardShape', s.id)}
                    className={`p-3 rounded-xl border text-center cursor-pointer space-y-2 transition-colors ${
                      active
                        ? 'bg-[#141925] border-white/45 text-white'
                        : 'bg-[#0D1016] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`w-10 h-12 mx-auto bg-white/12 border border-white/25 ${s.previewClass}`}
                    />
                    <span className="block text-[11px] font-medium leading-tight">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Button Shape */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-zinc-300">Forma de botones principales</p>
            <div className="grid grid-cols-3 gap-2">
              {BUTTON_SHAPES.map((b) => {
                const active = form.buttonShape === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => updateVisual('buttonShape', b.id)}
                    className={`p-3 rounded-xl border text-center cursor-pointer space-y-2.5 transition-colors ${
                      active
                        ? 'bg-[#141925] border-white/45 text-white'
                        : 'bg-[#0D1016] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`h-7 px-3 mx-auto inline-flex items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-bold ${b.previewClass}`}
                    >
                      Ver
                    </div>
                    <span className="block text-[11px] font-medium leading-tight">{b.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hero style, Row Card Style, Density */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <LayoutTemplate className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Estilo del Hero principal
            </span>
            <select
              value={form.heroStyle}
              onChange={(e) => updateVisual('heroStyle', e.target.value as HeroStyle)}
              className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-xs sm:text-sm text-white cursor-pointer"
            >
              <option value="full">Portada completa inmersiva</option>
              <option value="framed">Tarjeta enmarcada moderna</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-zinc-300">Formato de tarjetas en filas</span>
            <select
              value={form.rowCardStyle}
              onChange={(e) => updateVisual('rowCardStyle', e.target.value as RowCardStyle)}
              className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-xs sm:text-sm text-white cursor-pointer"
            >
              <option value="mixed">Mixto (verticales y panorámicas)</option>
              <option value="poster">Solo póster vertical (2:3)</option>
              <option value="backdrop">Solo panorámico horizontal (16:9)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-zinc-300">Tamaño de portadas en móvil</span>
            <select
              value={form.cardDensity}
              onChange={(e) => updateVisual('cardDensity', e.target.value as CardDensity)}
              className="w-full h-10 px-3 rounded-lg bg-[#0D1016] border border-white/12 text-xs sm:text-sm text-white cursor-pointer"
            >
              <option value="compact">Compacto (más contenido visible)</option>
              <option value="large">Grande (portadas protagonistas)</option>
            </select>
          </label>
        </div>
      </section>

      {/* Playback mode & Home Sections Visibility */}
      <section className="space-y-5 pb-6 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Reproducción y visibilidad en Inicio</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Activa o desactiva cada bloque de tu pantalla principal. El orden principal se mantiene de arriba a abajo.
          </p>
        </div>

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
            <option value="external">Abrir enlace directamente (Telegram / nueva pestaña)</option>
            <option value="native">Reproductor integrado (MP4 / HLS .m3u8)</option>
            <option value="embed">Reproductor embebido (iframe HTTPS)</option>
          </select>
        </label>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-zinc-300">Secciones principales de Inicio (en orden)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(
              [
                { key: 'showContinueWatching', label: '2. Continuar viendo' },
                { key: 'showForYou', label: `3. ${form.labelForYou || 'Para ti'}` },
                { key: 'showHiddenGems', label: `4. ${form.labelHiddenGems || 'Descubrimientos ocultos'}` },
                { key: 'showRandomNew', label: `5. ${form.labelRandomNew || 'Algo nuevo'}` },
                { key: 'showShortWatch', label: `6. ${form.labelShortWatch || 'Ver en minutos'}` },
                { key: 'showDailyPick', label: `7. ${form.labelDailyPick || 'Selección del día'}` },
                { key: 'showExtraDiscovery', label: '8. Explorar por categorías abajo' },
              ] as const
            ).map((sec) => (
              <label
                key={sec.key}
                className="flex items-center justify-between px-3.5 py-3 rounded-lg bg-[#0D1016] border border-white/10 text-xs sm:text-sm text-zinc-200 cursor-pointer"
              >
                <span className="truncate pr-2">{sec.label}</span>
                <input
                  type="checkbox"
                  checked={form[sec.key]}
                  onChange={(e) => setForm({ ...form, [sec.key]: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-zinc-400">Filas clásicas adicionales (opcionales abajo)</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                { key: 'showTrending', label: 'Tendencias' },
                { key: 'showNewReleases', label: 'Estrenos' },
                { key: 'showTop10', label: 'Top 10 numerado' },
                { key: 'showOriginals', label: 'Originales' },
              ] as const
            ).map((sec) => (
              <label
                key={sec.key}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#0D1016] border border-white/8 text-xs text-zinc-300 cursor-pointer"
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
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Guardando cambios...' : 'Guardar personalización y ajustes'}</span>
        </button>
      </div>
    </form>
  );
}
