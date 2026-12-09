import { useState } from 'react';
import { Check, Copy, Trash2, UserPlus } from 'lucide-react';
import { LIMITS, PRIMARY_ADMIN_EMAIL, type AdminDelegate } from '../../types';

interface AdminAccessTabProps {
  currentUid: string;
  currentEmail: string;
  delegates: AdminDelegate[];
  onAddDelegate: (uid: string, label: string, email: string) => Promise<void>;
  onRemoveDelegate: (uid: string) => Promise<void>;
}

const HOSTING_PROVIDERS = [
  {
    name: 'Cloudflare R2',
    tier: '10 GB/mes gratis · 0 € tráfico de salida',
    mode: 'Integrado (MP4 / HLS .m3u8)',
    bestFor: 'Vídeos propios en MP4 o HLS sin cargos por ancho de banda. Compatible con API S3 y dominios personalizados.',
    template: 'https://pub-TU_ID.r2.dev/peliculas/mi-titulo/master.m3u8',
  },
  {
    name: 'YouTube oculto / Vimeo',
    tier: 'Escalado masivo gratuito',
    mode: 'Embebido (iframe HTTPS)',
    bestFor: 'Subes el vídeo como «Oculto» y pegas la URL normal: CinePulse la convierte automáticamente en reproductor embebido.',
    template: 'https://www.youtube.com/watch?v=VIDEO_ID',
  },
  {
    name: 'Archive.org',
    tier: 'Gratuito (contenido abierto / dominio público)',
    mode: 'Integrado (MP4) o Nueva pestaña',
    bestFor: 'Ideal para cine clásico de dominio público, documentales libres y archivos Creative Commons.',
    template: 'https://archive.org/download/ID_ELEMENTO/archivo.mp4',
  },
  {
    name: 'Servidor HLS propio (Nginx / Caddy)',
    tier: 'VPS económico + FFmpeg',
    mode: 'Integrado (HLS .m3u8)',
    bestFor: 'Control total de calidades adaptativas (720p/1080p) habilitando cabecera CORS Access-Control-Allow-Origin.',
    template: 'https://stream.tudominio.com/hls/titulo/index.m3u8',
  },
];

export function AdminAccessTab({
  currentUid,
  currentEmail,
  delegates,
  onAddDelegate,
  onRemoveDelegate,
}: AdminAccessTabProps) {
  const [uid, setUid] = useState('');
  const [label, setLabel] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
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

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanUid = uid.trim();
    if (!cleanUid || !LIMITS.idPattern.test(cleanUid)) {
      setErr('Introduce un UID de Firebase válido (solo letras, números, guiones y _).');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await onAddDelegate(cleanUid, label.trim(), email.trim());
      setUid('');
      setLabel('');
      setEmail('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'No se pudo autorizar el UID.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      {/* Admin access management */}
      <section className="space-y-5 pb-8 border-b border-white/8">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Administradores y permisos</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Solo la cuenta principal verificada y los UIDs listados aquí pueden modificar el catálogo,
            ajustes globales o consultar el importador de TMDB.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0D1016] border border-white/10 p-4 space-y-1">
            <p className="text-xs text-zinc-400">Administrador principal (fijo en reglas)</p>
            <p className="text-sm font-semibold text-white">{PRIMARY_ADMIN_EMAIL}</p>
            <p className="text-[11px] text-emerald-400">Verificación de correo exigida en servidor</p>
          </div>
          <div className="rounded-xl bg-[#0D1016] border border-white/10 p-4 space-y-1">
            <p className="text-xs text-zinc-400">Tu sesión actual ({currentEmail})</p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-xs font-mono text-zinc-200 truncate">{currentUid}</code>
              <button
                type="button"
                onClick={() => void copyText('my-uid', currentUid)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-[11px] text-zinc-200 shrink-0 cursor-pointer"
              >
                {copiedKey === 'my-uid' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'my-uid' ? 'Copiado' : 'Copiar UID'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Add delegated admin */}
        <form onSubmit={handleAdd} className="rounded-xl bg-[#0D1016] border border-white/10 p-4 space-y-3">
          <p className="text-xs font-semibold text-white">Autorizar administrador delegado por UID</p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              required
              maxLength={LIMITS.idMax}
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="UID de Firebase Auth"
              className="sm:col-span-5 h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs font-mono text-white"
            />
            <input
              type="text"
              maxLength={LIMITS.adminLabelMax}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Nombre o nota (opcional)"
              className="sm:col-span-3 h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white"
            />
            <input
              type="email"
              maxLength={LIMITS.adminEmailMax}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo de referencia"
              className="sm:col-span-2 h-9 px-3 rounded-lg bg-[#080A0F] border border-white/12 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="sm:col-span-2 h-9 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Autorizar</span>
            </button>
          </div>
          {err && <p className="text-xs text-rose-300">{err}</p>}
        </form>

        {/* Delegated list */}
        {delegates.length > 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0D1016] divide-y divide-white/8">
            {delegates.map((d) => (
              <div key={d.uid} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">
                    {d.label || 'Administrador delegado'}
                    {d.email ? ` · ${d.email}` : ''}
                  </p>
                  <p className="font-mono text-zinc-500 truncate">{d.uid}</p>
                </div>
                {d.uid !== currentUid && (
                  <button
                    type="button"
                    onClick={() => void onRemoveDelegate(d.uid)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Revocar</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">
            No hay administradores delegados adicionales. Solo {PRIMARY_ADMIN_EMAIL} tiene acceso de edición.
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
            Firestore guarda únicamente los metadatos (muy ligeros). Aloja los archivos de vídeo en
            cualquiera de estos proveedores y pega el enlace en el botón «Ver» de cada ficha.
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
                <code className="text-[11px] font-mono text-zinc-300 truncate flex-1">{p.template}</code>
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

      {/* Netlify publishing checklist */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Publicar en Netlify (con edición en vivo)</h2>
        <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
          El proyecto incluye <code className="font-mono text-zinc-200">netlify.toml</code> y la
          función segura <code className="font-mono text-zinc-200">netlify/functions/tmdb.ts</code>.
          Tras publicar, podrás seguir añadiendo títulos, enlaces y ajustes desde el navegador sin
          volver a compilar.
        </p>
        <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside bg-[#0D1016] border border-white/10 rounded-xl p-5">
          <li>Exporta o conecta el repositorio a Netlify (Build command: <code className="font-mono text-white">npm run build</code> · Publish: <code className="font-mono text-white">dist</code>).</li>
          <li>Añade <code className="font-mono text-white">TMDB_API_KEY</code> en Netlify → Site configuration → Environment variables.</li>
          <li>Añade tu dominio <code className="font-mono text-white">tu-sitio.netlify.app</code> en Firebase Console → Authentication → Settings → Authorized domains para que funcione el botón de Google.</li>
        </ol>
      </section>
    </div>
  );
}
