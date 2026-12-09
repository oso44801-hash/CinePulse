import { useRef, useState } from 'react';
import { Check, Copy, Download, KeyRound, Upload } from 'lucide-react';
import type { GlobalSettings, TitleRecord } from '../../types';

interface AdminAccessTabProps {
  envManagedPin: boolean;
  titles: TitleRecord[];
  settings: GlobalSettings;
  onChangePin: (currentPin: string, newPin: string, confirmPin: string) => Promise<void>;
  onImportBackup: (payload: {
    titles: Partial<TitleRecord>[];
    settings?: Partial<GlobalSettings>;
    replace?: boolean;
  }) => Promise<number>;
}

const HOSTING_PROVIDERS = [
  {
    name: 'Cloudflare R2',
    tier: '10 GB/mes gratis · 0 € tráfico de salida',
    mode: 'Integrado (MP4 / HLS .m3u8)',
    bestFor:
      'Vídeos propios en MP4 o HLS sin cargos por ancho de banda. Compatible con API S3 y dominios personalizados.',
    template: 'https://pub-TU_ID.r2.dev/peliculas/mi-titulo/master.m3u8',
  },
  {
    name: 'YouTube oculto / Vimeo',
    tier: 'Escalado masivo gratuito',
    mode: 'Embebido (iframe HTTPS)',
    bestFor:
      'Subes el vídeo como «Oculto» y pegas la URL normal: CinePulse la convierte automáticamente en reproductor embebido.',
    template: 'https://www.youtube.com/watch?v=VIDEO_ID',
  },
  {
    name: 'Archive.org',
    tier: 'Gratuito (contenido abierto / dominio público)',
    mode: 'Integrado (MP4) o Nueva pestaña',
    bestFor:
      'Ideal para cine clásico de dominio público, documentales libres y archivos Creative Commons.',
    template: 'https://archive.org/download/ID_ELEMENTO/archivo.mp4',
  },
  {
    name: 'Servidor HLS propio (Nginx / Caddy)',
    tier: 'VPS económico + FFmpeg',
    mode: 'Integrado (HLS .m3u8)',
    bestFor:
      'Control total de calidades adaptativas (720p/1080p) habilitando cabecera CORS Access-Control-Allow-Origin.',
    template: 'https://stream.tudominio.com/hls/titulo/index.m3u8',
  },
];

export function AdminAccessTab({
  envManagedPin,
  titles,
  settings,
  onChangePin,
  onImportBackup,
}: AdminAccessTabProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [copiedKey, setCopiedKey] = useState('');

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // Clipboard blocked silently
    }
  }

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      setPinMsg({ text: 'El nuevo PIN debe tener al menos 4 caracteres.', tone: 'err' });
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinMsg({ text: 'El nuevo PIN y su confirmación no coinciden.', tone: 'err' });
      return;
    }
    setPinBusy(true);
    setPinMsg(null);
    try {
      await onChangePin(currentPin.trim(), newPin.trim(), confirmPin.trim());
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg({
        text: 'PIN actualizado correctamente. Cualquier sesión anterior quedó invalidada.',
        tone: 'ok',
      });
    } catch (err) {
      setPinMsg({
        text: err instanceof Error ? err.message : 'No se pudo cambiar el PIN.',
        tone: 'err',
      });
    } finally {
      setPinBusy(false);
    }
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      settings,
      titles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cinepulse-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupBusy(true);
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        titles?: Partial<TitleRecord>[];
        settings?: Partial<GlobalSettings>;
      };
      if (!parsed || !Array.isArray(parsed.titles)) {
        throw new Error('El archivo no contiene una lista válida de títulos.');
      }
      const imported = await onImportBackup({
        titles: parsed.titles,
        settings: parsed.settings,
        replace: false,
      });
      setBackupMsg({
        text: `Se importaron ${imported} ${imported === 1 ? 'título' : 'títulos'} correctamente.`,
        tone: 'ok',
      });
    } catch (err) {
      setBackupMsg({
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.',
        tone: 'err',
      });
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      {/* Admin PIN security */}
      <section className="space-y-5 pb-8 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">PIN de administrador</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            El PIN se verifica siempre en el servidor (cifrado con scrypt y límite de intentos). Los
            visitantes ven solo el catálogo publicado sin iniciar sesión.
          </p>
        </div>

        {envManagedPin ? (
          <div className="rounded-xl bg-[#0D1016] border border-white/10 p-5 space-y-1.5 max-w-xl">
            <p className="text-sm font-semibold text-white">
              PIN fijo gestionado por variable de entorno (<code className="font-mono">ADMIN_PIN</code>)
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Para cambiarlo, modifica <code className="font-mono text-zinc-200">ADMIN_PIN</code> en
              Netlify (*Site configuration → Environment variables*) o en *Secrets* de AI Studio y
              reinicia el despliegue.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handlePinSubmit}
            className="rounded-xl bg-[#0D1016] border border-white/10 p-5 space-y-4 max-w-xl"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <KeyRound className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Cambiar PIN actual</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">PIN actual</span>
                <input
                  type="password"
                  required
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs font-mono text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Nuevo PIN</span>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={64}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs font-mono text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Confirmar nuevo</span>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={64}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs font-mono text-white"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-zinc-500">
                Si alguna vez lo olvidas, define <code className="font-mono text-zinc-300">ADMIN_PIN</code> en Netlify para reemplazarlo.
              </p>
              <button
                type="submit"
                disabled={pinBusy}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {pinBusy ? 'Actualizando...' : 'Actualizar PIN'}
              </button>
            </div>
            {pinMsg && (
              <p
                className={`text-xs ${
                  pinMsg.tone === 'ok' ? 'text-emerald-400' : 'text-rose-300'
                }`}
              >
                {pinMsg.text}
              </p>
            )}
          </form>
        )}
      </section>

      {/* JSON Backup export/import */}
      <section className="space-y-4 pb-8 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Copia de seguridad del catálogo</h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-2xl">
            Descarga tu catálogo y ajustes en un archivo JSON para respaldarlos o moverlos entre AI
            Studio y tu sitio publicado en Netlify en segundos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10131A] hover:bg-[#171C26] border border-white/12 text-xs font-medium text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>Exportar JSON ({titles.length} títulos)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileImport(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10131A] hover:bg-[#171C26] border border-white/12 text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{backupBusy ? 'Importando...' : 'Importar respaldo JSON'}</span>
          </button>
        </div>
        {backupMsg && (
          <p className={`text-xs ${backupMsg.tone === 'ok' ? 'text-emerald-400' : 'text-rose-300'}`}>
            {backupMsg.text}
          </p>
        )}
      </section>

      {/* Free/scalable video hosting guide */}
      <section className="space-y-4 pb-8 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Guía de alojamiento multimedia gratuito y escalable
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 max-w-2xl">
            El catálogo guarda únicamente los metadatos (muy ligeros). Aloja tus vídeos en uno de
            estos proveedores y pega el enlace en el botón «Ver» de cada ficha.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HOSTING_PROVIDERS.map((p) => (
            <div
              key={p.name}
              className="rounded-xl bg-[#0D1016] border border-white/10 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-white">{p.name}</h3>
                  <span className="text-[11px] text-[var(--accent-text)] font-medium">{p.mode}</span>
                </div>
                <p className="text-xs text-zinc-300 font-medium">{p.tier}</p>
                <p className="text-xs text-zinc-400 leading-relaxed">{p.bestFor}</p>
              </div>
              <div className="flex items-center gap-2 bg-[#080A0F] border border-white/8 rounded-lg px-3 py-2">
                <code className="text-[11px] font-mono text-zinc-300 truncate flex-1">
                  {p.template}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(p.name, p.template)}
                  className="text-[11px] text-zinc-300 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === p.name ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === p.name ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Simplified Netlify guide */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">
          Publicar en Netlify (sin configurar Firebase)
        </h2>
        <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
          Al subir los cambios a GitHub, Netlify despliega automáticamente la web y la función{' '}
          <code className="font-mono text-zinc-200">/api/*</code> usando{' '}
          <strong className="text-zinc-200">Netlify Blobs</strong> (almacenamiento gratuito en la
          nube integrado en tu sitio).
        </p>
        <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside bg-[#0D1016] border border-white/10 rounded-xl p-5">
          <li>Haz <strong>Commit &amp; Push</strong> a tu repositorio de GitHub para que Netlify recompile solo.</li>
          <li>Abre tu web en Netlify, pulsa <strong>Crear PIN</strong> arriba a la derecha y elige tu PIN de administrador.</li>
          <li>(Opcional) En Netlify → <em>Environment variables</em> añade <code className="font-mono text-white">TMDB_API_KEY</code> para el importador automático y, si quieres, <code className="font-mono text-white">ADMIN_PIN</code> para fijar tu PIN desde el panel.</li>
        </ol>
      </section>
    </div>
  );
}
