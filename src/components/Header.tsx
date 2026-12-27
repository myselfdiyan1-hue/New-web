import { Menu, Moon, ShoppingCart, Sun, User } from 'lucide-react';
import type { CategoryId, UserSession } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  siteName: string;
  logoUrl: string;
  activeCategory: CategoryId;
  isDark: boolean;
  user: UserSession | null;
  cartCount?: number;
  onOpenDrawer: () => void;
  onNavigate: (category: CategoryId) => void;
  onToggleTheme: () => void;
  onOpenCart?: () => void;
  onOpenAuth: () => void;
}

const DESKTOP_LINKS: Array<{ id: CategoryId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'paid-courses', label: 'Courses' },
  { id: 'suggestion-pdf', label: 'Suggestions' },
  { id: 'mock-test', label: 'Mock Tests' },
  { id: 'helpline', label: 'Support' },
];

export function Header({
  siteName,
  logoUrl,
  activeCategory,
  isDark,
  user,
  cartCount = 0,
  onOpenDrawer,
  onNavigate,
  onToggleTheme,
  onOpenCart,
  onOpenAuth,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-amber-200/60 bg-white/90 backdrop-blur-md transition-colors dark:border-[#2C2A22] dark:bg-[#141518]/90">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:gap-8">
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label="Open menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-gray-800 transition-colors hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-gray-100 dark:hover:bg-[#25231C] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block">
            <BrandLogo
              siteName={siteName}
              logoUrl={logoUrl}
              onClick={() => onNavigate('home')}
            />
          </div>
        </div>

        <div className="lg:hidden">
          <BrandLogo
            siteName={siteName}
            logoUrl={logoUrl}
            compact
            onClick={() => onNavigate('home')}
          />
        </div>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 text-sm font-medium lg:flex"
        >
          {DESKTOP_LINKS.map((link) => {
            const active = activeCategory === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  active
                    ? 'font-bold text-amber-700 dark:text-amber-400'
                    : 'text-gray-600 hover:text-[#111827] dark:text-gray-300 dark:hover:text-amber-300'
                }`}
              >
                {link.label}
                {active && (
                  <span className="animate-fade-in absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {onOpenCart && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open cart (${cartCount} item${cartCount === 1 ? '' : 's'})`}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition-all hover:scale-105 hover:bg-amber-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:bg-[#25231C] dark:text-amber-300 dark:hover:bg-[#312E24]"
            >
              <ShoppingCart className="h-[18px] w-[18px]" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-[#111827] shadow-sm ring-2 ring-white dark:ring-[#141518]">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition-all hover:scale-105 hover:bg-amber-100 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:bg-[#25231C] dark:text-amber-300 dark:hover:bg-[#312E24]"
          >
            {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            aria-label={user ? `Account: ${user.name}` : 'Sign in'}
            className="btn-yellow flex h-10 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-2.5 text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:px-3.5"
          >
            {user ? (
              <>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111827] text-xs font-bold text-amber-300">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[100px] truncate sm:inline">{user.name}</span>
              </>
            ) : (
              <>
                <User className="h-[18px] w-[18px]" />
                <span className="hidden sm:inline">Sign in</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
