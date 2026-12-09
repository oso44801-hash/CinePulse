interface FooterProps {
  appName: string;
  subtitle: string;
}

export function Footer({ appName, subtitle }: FooterProps) {
  return (
    <footer className="border-t border-white/8 bg-[#07080A] mt-16 pb-20 md:pb-10">
      <div className="max-w-[1400px] mx-auto px-5 md:px-10 py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="space-y-1">
          <p className="font-display font-bold text-base tracking-tight text-white">{appName}</p>
          {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
          <p className="text-xs text-zinc-600 pt-1">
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
