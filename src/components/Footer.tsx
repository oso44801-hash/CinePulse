import { Lock, LogOut, ShieldCheck } from 'lucide-react';

interface FooterProps {
  appName: string;
  subtitle: string;
  isAdmin: boolean;
  pinConfigured: boolean;
  onOpenAdmin: () => void;
  onLockAdmin: () => void;
}

export function Footer({
  appName,
  subtitle,
  isAdmin,
  pinConfigured,
  onOpenAdmin,
  onLockAdmin,
}: FooterProps) {
  return (
    <footer className="border-t border-white/8 bg-[#07080A] mt-16 pb-40 md:pb-20">
      <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-display font-bold text-base tracking-tight text-white">{appName}</p>
            {isAdmin ? (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent)]/25 border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent-text)] cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Ir al Panel Admin</span>
                </button>
                <button
                  type="button"
                  onClick={onLockAdmin}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10131A] hover:bg-[#171C26] border border-white/12 text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>{pinConfigured ? 'Panel Admin' : 'Crear PIN Admin'}</span>
              </button>
            )}
          </div>

          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
          <p className="text-xs text-zinc-600 pt-0.5">
            © {new Date().getFullYear()} {appName}. Catálogo gestionado en la nube.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 max-w-xl">
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="The Movie Database (TMDB)"
            className="shrink-0 opacity-85 hover:opacity-100 transition-opacity"
          >
            <svg
              width="112"
              height="16"
              viewBox="0 0 112 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="tmdbGrad" x1="0" y1="8" x2="112" y2="8" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#90CEA1" />
                  <stop offset="1" stopColor="#01B4E4" />
                </linearGradient>
              </defs>
              <text
                x="0"
                y="13"
                fill="url(#tmdbGrad)"
                fontFamily="Outfit, sans-serif"
                fontWeight="800"
                fontSize="14"
                letterSpacing="0.08em"
              >
                TMDB
              </text>
              <rect x="52" y="4" width="38" height="8" rx="4" fill="url(#tmdbGrad)" />
              <circle cx="99" cy="8" r="4" fill="#01B4E4" />
            </svg>
          </a>
          <p className="text-xs leading-relaxed text-zinc-500">
            Este producto utiliza la API de TMDB, pero no está respaldado ni certificado por TMDB.
          </p>
        </div>
      </div>
    </footer>
  );
}
