import { useMemo, useState } from 'react';
import { LogOut, Moon, Search, Sun, X } from 'lucide-react';
import { BROWSE_CATEGORIES } from '../data/catalog';
import type { BrowseCategory, CategoryId, CourseItem, UserSession } from '../types';
import { BrandLogo } from './BrandLogo';
import { formatPrice } from '../utils/format';

interface DrawerProps {
  open: boolean;
  siteName: string;
  logoUrl: string;
  categories: BrowseCategory[];
  courses: CourseItem[];
  activeCategory: CategoryId;
  isDark: boolean;
  user: UserSession | null;
  onClose: () => void;
  onNavigate: (category: CategoryId) => void;
  onSelectCourse: (course: CourseItem) => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Drawer({
  open,
  siteName,
  logoUrl,
  categories,
  courses,
  activeCategory,
  isDark,
  user,
  onClose,
  onNavigate,
  onSelectCourse,
  onToggleTheme,
  onOpenAuth,
  onLogout,
}: DrawerProps) {
  const activeCategories = categories.length > 0 ? categories : BROWSE_CATEGORIES;
  const [query, setQuery] = useState('');

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return courses.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmed) ||
        item.shortDesc.toLowerCase().includes(trimmed) ||
        item.categoryLabel.toLowerCase().includes(trimmed)
    ).slice(0, 6);
  }, [query, courses]);

  if (!open) return null;

  const handleNav = (id: CategoryId) => {
    onNavigate(id);
    onClose();
    setQuery('');
  };

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close menu"
        className="animate-fade-in fixed inset-0 cursor-default bg-black/50 backdrop-blur-[2px]"
      />

      <aside className="animate-drawer-in relative z-10 flex h-full w-[86%] max-w-[340px] flex-col bg-white shadow-2xl dark:bg-[#14161B]">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-[#272A33]">
          <BrandLogo
            siteName={siteName}
            logoUrl={logoUrl}
            compact
            onClick={() => handleNav('home')}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#22252E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-4 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses, PDFs..."
              className="w-full rounded-xl border border-amber-200/80 bg-amber-50/40 py-2.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-[#2E2B22] dark:bg-[#1D1C16] dark:text-white dark:focus:border-amber-400"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2">
          {query.trim() ? (
            <div className="space-y-1">
              <p className="px-2 pb-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                Search results ({searchResults.length})
              </p>
              {searchResults.length === 0 ? (
                <p className="px-2 py-4 text-sm text-gray-500 dark:text-gray-400">
                  No matching courses found for "{query}".
                </p>
              ) : (
                searchResults.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      onSelectCourse(course);
                      onClose();
                      setQuery('');
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-gray-100 dark:hover:bg-[#22252E]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {course.title}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {course.categoryLabel}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatPrice(course.priceINR)}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <nav className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className={`flex w-full cursor-pointer items-center rounded-xl px-3 py-2.5 text-left text-[15px] transition-colors ${
                  activeCategory === 'home'
                    ? 'bg-amber-100/80 font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'font-medium text-gray-700 hover:bg-amber-50 dark:text-gray-200 dark:hover:bg-[#23211A]'
                }`}
              >
                Home Page
              </button>

              {activeCategories.map((cat) => {
                const active = activeCategory === cat.id;
                const catImg =
                  cat.imageUrl && cat.imageUrl.startsWith('/src/assets/')
                    ? `${import.meta.env.BASE_URL}${cat.imageUrl.slice(1)}`
                    : cat.imageUrl;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleNav(cat.id)}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] transition-colors ${
                      active
                        ? 'bg-amber-100/80 font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                        : 'font-medium text-gray-700 hover:bg-amber-50 dark:text-gray-200 dark:hover:bg-[#23211A]'
                    }`}
                  >
                    {catImg && (
                      <img
                        src={catImg}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-6 w-6 shrink-0 rounded-md object-cover"
                      />
                    )}
                    <span className="truncate">{cat.drawerLabel || cat.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="border-t border-gray-100 px-3 py-3 dark:border-[#272A33]">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-[#22252E]"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-gray-600" />
              )}
              {isDark ? 'Light mode' : 'Dark mode'}
            </span>
            <span
              className={`h-5 w-9 rounded-full p-0.5 transition-colors ${
                isDark ? 'bg-amber-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  isDark ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <div className="mt-1 space-y-1 border-t border-gray-100 pt-2 dark:border-[#272A33]">
            {user ? (
              <>
                <div className="px-3 py-1.5">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{user.name}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                    {user.identifier}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="flex w-full cursor-pointer items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-[#22252E]"
                >
                  Sign up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="btn-yellow flex w-full cursor-pointer items-center rounded-xl px-3 py-2.5 text-left text-sm font-bold"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
