import { useEffect, useRef, useState } from 'react';
import { Bookmark, Compass, Home, LogOut, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTab } from '../types';

interface TopBarProps {
  appName: string;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isAdmin: boolean;
  user: User;
  onSignOut: () => void;
  scrolled: boolean;
}

export function TopBar({
  appName,
  activeTab,
  onSelectTab,
  isAdmin,
  user,
  onSignOut,
  scrolled,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Inicio', icon: Home },
    { id: 'explore', label: 'Explorar', icon: Compass },
    { id: 'mylist', label: 'Mi Lista', icon: Bookmark },
    ...(isAdmin ? [{ id: 'admin' as AppTab, label: 'Admin', icon: ShieldCheck }] : []),
  ];

  const initials = (user.displayName || user.email || 'U')
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
          scrolled || activeTab !== 'home'
            ? 'bg-[#07080A]/92 backdrop-blur-md border-b border-white/8'
            : 'bg-gradient-to-b from-[#07080A]/90 via-[#07080A]/45 to-transparent'
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-5 md:px-10 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="font-display text-xl md:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          >
            {appName}
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    active ? 'text-white font-semibold' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[var(--accent)] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single account action */}
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Cuenta"
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-zinc-200 hover:text-white hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover bg-zinc-800"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold flex items-center justify-center">
                  {initials}
                </span>
              )}
              <span className="hidden sm:inline max-w-[120px] truncate">
                {user.displayName?.split(' ')[0] || 'Cuenta'}
              </span>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#11141B] border border-white/10 shadow-2xl shadow-black/70 p-2 text-sm z-50">
                <div className="px-3 py-2.5 border-b border-white/8 space-y-0.5">
                  <p className="font-medium text-white truncate">
                    {user.displayName || 'Usuario'}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">{user.email}</p>
                  <p className="text-[11px] text-[var(--accent-text)] pt-1">
                    {isAdmin ? 'Administrador' : 'Modo lectura'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full mt-1 flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-zinc-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation bar (56px, total sticky height stays under 15% of viewport) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#07080A]/95 backdrop-blur-md border-t border-white/8 grid"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
