import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';

interface AdminPinModalProps {
  pinConfigured: boolean;
  onClose: () => void;
  onClaimPin: (pin: string, confirmPin: string) => Promise<void>;
  onLoginPin: (pin: string) => Promise<void>;
}

export function AdminPinModal({
  pinConfigured,
  onClose,
  onClaimPin,
  onLoginPin,
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = pin.trim();
    if (clean.length < 4) {
      setError('El PIN debe tener al menos 4 caracteres o dígitos.');
      return;
    }
    if (!pinConfigured && clean !== confirmPin.trim()) {
      setError('Los dos PIN no coinciden.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (pinConfigured) {
        await onLoginPin(clean);
      } else {
        await onClaimPin(clean, confirmPin.trim());
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo validar el PIN.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#0F1219] border border-white/10 p-6 sm:p-7 space-y-5 shadow-2xl shadow-black/80"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <Lock className="w-3.5 h-3.5" />
              <span>{pinConfigured ? 'Acceso privado' : 'Configuración inicial'}</span>
            </div>
            <h2 id="pin-modal-title" className="font-display text-xl font-bold text-white">
              {pinConfigured ? 'Entrar como administrador' : 'Crea tu PIN de administrador'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
          {pinConfigured
            ? 'Introduce tu PIN para gestionar el catálogo, enlaces de «Ver», importaciones con TMDB y ajustes globales.'
            : 'Todavía no hay ningún PIN creado. Elige el tuyo (mínimo 4 dígitos o letras); se guardará cifrado en el servidor y bloqueará esta pantalla para otros visitantes.'}
        </p>

        <div className="space-y-3.5">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              {pinConfigured ? 'PIN de administrador' : 'Nuevo PIN'}
            </span>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                autoFocus
                autoComplete={pinConfigured ? 'current-password' : 'new-password'}
                minLength={4}
                maxLength={64}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={pinConfigured ? '••••••' : 'Ej. 482910 o una clave'}
                className="w-full h-11 pl-3.5 pr-10 rounded-lg bg-[#080A0F] border border-white/12 text-base font-mono tracking-widest text-white placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[var(--accent)]"
              />
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {!pinConfigured && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Repite el PIN</span>
              <input
                type={showPin ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={4}
                maxLength={64}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Vuelve a escribirlo"
                className="w-full h-11 px-3.5 rounded-lg bg-[#080A0F] border border-white/12 text-base font-mono tracking-widest text-white placeholder:tracking-normal placeholder:text-zinc-600 focus:border-[var(--accent)]"
              />
            </label>
          )}

          {error && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-ink)] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {busy
              ? 'Verificando...'
              : pinConfigured
                ? 'Desbloquear Admin'
                : 'Guardar PIN y entrar'}
          </button>
        </div>
      </form>
    </div>
  );
}
