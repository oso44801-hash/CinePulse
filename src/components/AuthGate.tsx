import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { HERO_AUTH_BACKDROP } from '../data/sampleCatalog';
import { MediaArtwork } from './MediaArtwork';

interface AuthGateProps {
  appName: string;
}

export function AuthGate({ appName }: AuthGateProps) {
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleGoogleLogin() {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setErrorMsg('Inicio de sesión cancelado. Puedes volver a intentarlo cuando quieras.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg('El navegador bloqueó la ventana emergente. Permite ventanas emergentes para continuar.');
      } else if (msg.includes('unauthorized-domain')) {
        setErrorMsg(
          'Este dominio aún no está autorizado en Firebase Auth. Agrégalo en Firebase Console → Authentication → Settings → Authorized domains.',
        );
      } else {
        setErrorMsg('No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full bg-[#07080A] text-[#F3F4F6] flex flex-col justify-between overflow-hidden">
      <div className="absolute inset-0">
        <MediaArtwork
          src={HERO_AUTH_BACKDROP}
          alt="Escena cinematográfica orbital de CinePulse"
          title={appName}
          variant="backdrop"
          tone="emerald"
          loading="eager"
          className="w-full h-full"
          imgClassName="scale-[1.03] object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07080A] via-[#07080A]/82 to-[#07080A]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080A] via-transparent to-[#07080A]/65" />
      </div>

      <header className="relative z-10 max-w-[1400px] w-full mx-auto px-6 md:px-12 py-7 flex items-center justify-between">
        <span className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          {appName}
        </span>
      </header>

      <main className="relative z-10 max-w-[1400px] w-full mx-auto px-6 md:px-12 py-12 my-auto">
        <div className="max-w-xl space-y-7">
          <p className="text-sm font-medium text-[var(--accent-text)] tracking-wide">
            Catálogo privado de cine y series
          </p>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.06] text-white">
            Tu cine personal, sincronizado al instante.
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-zinc-300 max-w-lg">
            Inicia sesión con Google para explorar los títulos publicados, reproducir desde tus
            enlaces configurados y guardar tu progreso en Mi Lista privada.
          </p>

          <div className="pt-2 space-y-4">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-lg bg-white text-zinc-950 font-semibold text-sm sm:text-base hover:bg-zinc-100 active:scale-[0.99] transition-all duration-150 disabled:opacity-60 cursor-pointer shadow-lg shadow-black/40 whitespace-nowrap"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#FFC107"
                  d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z"
                />
                <path
                  fill="#FF3D00"
                  d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
                />
                <path
                  fill="#4CAF50"
                  d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
                />
                <path
                  fill="#1976D2"
                  d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
                />
              </svg>
              <span>{busy ? 'Conectando con Google...' : 'Continuar con Google'}</span>
            </button>

            {errorMsg && (
              <p className="text-sm text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg px-4 py-3 max-w-md">
                {errorMsg}
              </p>
            )}

            <p className="text-xs text-zinc-400">
              Acceso en modo lectura para usuarios · Edición exclusiva para administradores autorizados.
            </p>
          </div>
        </div>
      </main>

      <footer className="relative z-10 max-w-[1400px] w-full mx-auto px-6 md:px-12 py-6 border-t border-white/8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-zinc-500">
        <span>© {new Date().getFullYear()} {appName}</span>
        <span>Este producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB.</span>
      </footer>
    </div>
  );
}
