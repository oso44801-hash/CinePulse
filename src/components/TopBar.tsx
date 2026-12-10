import { Bookmark, Compass, Home, Lock, LogOut, ShieldCheck } from 'lucide-react';
import type { AppTab } from '../types';

interface TopBarProps {
  appName: string;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isAdmin: boolean;
  pinConfigured: boolean;
  onOpenAdminPin: () => void;
  onLockAdmin: () => void;
  scrolled: boolean;
}

export function TopBar({
  appName,
  activeTab,
  onSelectTab,
  isAdmin,
  pinConfigured,
  onOpenAdminPin,
  onLockAdmin,
  scrolled,
}: TopBarProps) {
  const desktopNavItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Inicio', icon: Home },
    { id: 'explore', label: 'Explorar', icon: Compass },
    { id: 'mylist', label: 'Mi Lista', icon: Bookmark },
    ...(isAdmin ? [{ id: 'admin' as AppTab, label: 'Admin', icon: ShieldCheck }] : []),
  ];

  function handleMobileAdminTap() {
    if (isAdmin) {
      onSelectTab('admin');
    } else {
      onOpenAdminPin();
    }
  }

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
          scrolled || activeTab !== 'home'
            ? 'bg-[#07080A]/92 backdrop-blur-md border-b border-white/8'
            : 'bg-gradient-to-b from-[#07080A]/90 via-[#07080A]/45 to-transparent'
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-5 md:px-10 h-14 md:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="font-display text-xl md:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
          >
            {appName}
          </button>

          {/* Zone 2: Clean single-line text navigation links (desktop) */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {desktopNavItems.map((item) => {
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

          {/* Zone 3: Desktop Admin / Lock button (on mobile, Admin lives in the lower dock & footer) */}
          <div className="shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={onLockAdmin}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Salir Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminPin}
                className="hidden md:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-medium text-zinc-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>{pinConfigured ? 'Admin' : 'Crear PIN'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile elevated floating navigation dock (lifted clear of bottom badges & gesture bars) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed left-3 right-3 z-40 h-16 rounded-2xl bg-[#0B0E14]/95 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/90 grid grid-cols-4 px-1"
        style={{ bottom: 'calc(3.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {(
          [
            { id: 'home', label: 'Inicio', icon: Home },
            { id: 'explore', label: 'Explorar', icon: Compass },
            { id: 'mylist', label: 'Mi Lista', icon: Bookmark },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--accent-text)] bg-white/6 font-semibold' : 'text-zinc-300 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="whitespace-nowrap leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleMobileAdminTap}
          className={`flex flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'admin'
              ? 'text-[var(--accent-text)] bg-white/6 font-semibold'
              : isAdmin
                ? 'text-emerald-300 hover:text-white'
                : 'text-zinc-300 hover:text-white'
          }`}
        >
          {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          <span className="whitespace-nowrap leading-none">
            {isAdmin ? 'Admin' : pinConfigured ? 'Admin' : 'Crear PIN'}
          </span>
        </button>
      </nav>
    </>
  );
}
