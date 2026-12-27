import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Filter,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShoppingCart,
  Trophy,
} from 'lucide-react';
import {
  LEADERBOARD_ENTRIES,
  MOCK_TESTS,
} from '../data/catalog';
import type {
  BrowseCategory,
  CategoryId,
  CourseItem,
  MockTestItem,
  SiteSettings,
  UserSession,
} from '../types';
import { isPdfProduct } from '../utils/courseType';
import { CourseThumbnail } from './CourseThumbnail';
import { formatPrice } from '../utils/format';

interface CategoryViewProps {
  category: Exclude<CategoryId, 'home'>;
  categories: BrowseCategory[];
  courses: CourseItem[];
  siteSettings: SiteSettings;
  user: UserSession | null;
  enrolledIds: string[];
  cartIds?: string[];
  quizScores: Record<string, { score: number; total: number }>;
  onBack: () => void;
  onSelectCourse: (course: CourseItem) => void;
  onToggleCart?: (course: CourseItem) => void;
  onOpenAuth: () => void;
  onStartQuiz: (quiz: MockTestItem) => void;
  onOpenResource: (title: string, description: string, actionUrl?: string) => void;
}

export function CategoryViews({
  category,
  categories,
  courses,
  siteSettings,
  user,
  enrolledIds,
  cartIds = [],
  quizScores,
  onBack,
  onSelectCourse,
  onToggleCart,
  onOpenAuth,
  onStartQuiz,
  onOpenResource,
}: CategoryViewProps) {
  const [mockFilter, setMockFilter] = useState<'All' | 'Grammar' | 'Class 10' | 'Class 12'>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | 'helpline' | 'updates'>('all');
  const [showChannels, setShowChannels] = useState(false);

  const list = categories;
  const meta: BrowseCategory = list.find((c) => c.id === category) || {
    id: category,
    label: category.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()),
    drawerLabel: category,
    icon: 'book',
    description: 'Explore items in this section.',
  };

  const renderBackBar = (title: string, rightSlot?: React.ReactNode) => (
    <div className="mb-6 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-800 transition-colors hover:bg-gray-100 dark:border-[#272A33] dark:bg-[#181A20] dark:text-gray-100 dark:hover:bg-[#22252E]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-xl">
            {title}
          </h1>
          <p className="hidden truncate text-xs text-gray-500 dark:text-gray-400 sm:block">
            {meta.description}
          </p>
        </div>
      </div>
      {rightSlot}
    </div>
  );

  // WhatsApp Group view
  if (category === 'whatsapp-group') {
    const waItem = courses.find((c) => c.category === 'whatsapp-group') || {
      id: 'official-whatsapp-group',
      title: 'Join Our Official WhatsApp Group',
      shortDesc: 'Daily class updates, free PDF notes, and instant announcements.',
      fullDescription: [],
      category: 'whatsapp-group' as const,
      categoryLabel: 'WhatsApp Group',
      priceINR: 0,
      thumbnailType: 'whatsapp' as const,
      thumbnailEyebrow: 'Official Community',
      thumbnailBadge: 'WhatsApp Group',
      modules: [],
      whatsappUrl: siteSettings.whatsappGroupUrl,
    };
    const waUrl = siteSettings.whatsappGroupUrl || waItem.whatsappUrl;
    return (
      <div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
        {renderBackBar('Home / Join WhatsApp Group')}
        <button
          type="button"
          onClick={() =>
            onOpenResource(
              'Official Friendly Learning WhatsApp Group',
              'Tap below to open WhatsApp and join our official student community for free PDFs, daily class links, and exam updates.',
              waUrl
            )
          }
          className="group flex w-full cursor-pointer flex-col gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 text-left transition-all hover:border-emerald-400 hover:shadow-sm dark:border-[#272A33] dark:bg-[#181A20] sm:flex-row sm:items-center"
        >
          <CourseThumbnail
            item={waItem}
            className="aspect-[16/9] w-full shrink-0 rounded-xl sm:w-60"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              14 Dec 2026 · 04:12 PM
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#111827] dark:text-white">
              {waItem.title}
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {waItem.shortDesc}
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center self-end rounded-full bg-[#111827] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:bg-white dark:text-[#111827] sm:self-center">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    );
  }

  // Mock Test view
  if (category === 'mock-test') {
    const filteredTests =
      mockFilter === 'All'
        ? MOCK_TESTS
        : MOCK_TESTS.filter((t) => t.category === mockFilter);

    return (
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">
        {renderBackBar('Mock Test')}

        <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl bg-amber-100/70 p-1 dark:bg-[#17181D] sm:inline-flex">
          {(['All', 'Grammar', 'Class 10', 'Class 12'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMockFilter(tab)}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                mockFilter === tab
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827] shadow-sm'
                  : 'text-gray-700 hover:text-[#111827] dark:text-gray-300 dark:hover:text-amber-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredTests.map((test, idx) => {
            const best = quizScores[test.id];
            return (
              <article
                key={test.id}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="animate-card-rise hover-lift flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-white p-5 hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#17181D] dark:hover:border-amber-400/60"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {test.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {test.durationMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{test.totalMarks} marks</span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#111827] dark:text-white">
                    {test.title}
                  </h2>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    {test.questions.length} multiple-choice questions with instant explanations.
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-[#272A33]">
                  {best ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      <CheckCircle2 className="h-4 w-4" />
                      Last score: {best.score}/{best.total}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      Free practice
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onStartQuiz(test)}
                    className="btn-yellow cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    {best ? 'Retake Quiz' : 'Start Test'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  // Helpline / Support view
  if (category === 'helpline') {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
        {renderBackBar(
          'Helpline/Support',
          <button
            type="button"
            onClick={() => setShowChannels((v) => !v)}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-100 dark:border-[#272A33] dark:bg-[#181A20] dark:text-gray-200 dark:hover:bg-[#22252E]"
          >
            <Filter className="h-3.5 w-3.5" />
            Channels
          </button>
        )}

        {showChannels && (
          <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-gray-200/80 bg-white p-3 dark:border-[#272A33] dark:bg-[#181A20]">
            {[
              { id: 'all', label: 'All Posts' },
              { id: 'helpline', label: 'Helpline Numbers' },
              { id: 'updates', label: 'Leaderboard' },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelFilter(ch.id as 'all' | 'helpline' | 'updates')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  channelFilter === ch.id
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#111827]'
                    : 'bg-amber-50 text-gray-700 hover:bg-amber-100 dark:bg-[#23211A] dark:text-gray-300'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-5">
          {/* Leaderboard Card */}
          {(channelFilter === 'all' || channelFilter === 'updates') && (
            <section className="rounded-2xl border border-gray-200/80 bg-white p-5 dark:border-[#272A33] dark:bg-[#181A20]">
              <h2 className="text-base font-bold text-[#111827] dark:text-white">Leaderboard</h2>
              {!user ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Trophy className="h-10 w-10 text-gray-300 dark:text-gray-600" />
                  <p className="mt-3 text-sm font-medium text-gray-500 dark:text-gray-400">
                    Login to view leaderboard.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="btn-yellow mt-4 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold"
                  >
                    Sign in
                  </button>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-gray-100 dark:divide-[#272A33]">
                  {LEADERBOARD_ENTRIES.map((row) => (
                    <div
                      key={row.rank}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                          {row.rank}
                        </span>
                        <div>
                          <p className="font-semibold text-[#111827] dark:text-white">
                            {row.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{row.batch}</p>
                        </div>
                      </div>
                      <span className="font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {row.score} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Helpline Announcement Card */}
          {(channelFilter === 'all' || channelFilter === 'helpline') && (
            <section className="rounded-2xl border border-amber-200/70 bg-white p-5 dark:border-[#2C2A22] dark:bg-[#17181D]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-xs font-extrabold text-[#111827]">
                  {(siteSettings.siteName || 'S').trim().slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#111827] dark:text-white">
                    {siteSettings.siteName || 'Support Team'}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Official Helpline</p>
                </div>
              </div>

              <h2 className="mt-4 text-lg font-extrabold text-[#111827] dark:text-white">
                Helpline Numbers
              </h2>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                Need help with admission, batch access, or suggestion PDFs? Reach our team directly.
              </p>

              <div className="mt-4 space-y-2.5">
                {[
                  { number: siteSettings.helplinePrimary, label: 'WhatsApp / Call' },
                  { number: siteSettings.helplineSecondary, label: 'WhatsApp / Call' },
                  { number: siteSettings.helplineTertiary, label: 'Call Support' },
                ]
                  .filter((item) => item.number && item.number.trim().length > 0)
                  .map((item) => {
                    const digits = item.number.replace(/[^0-9]/g, '');
                    const waDigits = digits.length === 10 ? `91${digits}` : digits;
                    const telHref = digits.length === 10 ? `tel:+91${digits}` : `tel:+${digits}`;
                    return (
                      <div
                        key={`${item.number}-${item.label}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200/80 bg-gray-50/70 px-4 py-3 dark:border-[#272A33] dark:bg-[#14161B]"
                      >
                        <div>
                          <p className="text-lg font-extrabold tracking-wide tabular-nums text-[#111827] dark:text-white">
                            {item.number}
                          </p>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                            {item.label}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={telHref}
                            className="flex h-9 items-center gap-1.5 rounded-lg bg-[#111827] px-3 text-xs font-semibold text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-[#111827]"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            Call
                          </a>
                          {item.label.includes('WhatsApp') && (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Direct Student Contact Channels */}
              {(siteSettings.contactWhatsapp?.trim() ||
                siteSettings.contactEmail?.trim() ||
                siteSettings.contactTelegramUrl?.trim() ||
                siteSettings.whatsappGroupUrl?.trim()) && (
                <div className="mt-5 border-t border-gray-100 pt-4 dark:border-[#272A33]">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Direct Contact Options
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {siteSettings.contactWhatsapp?.trim() && (() => {
                      const digits = siteSettings.contactWhatsapp.replace(/[^0-9]/g, '');
                      const waDigits = digits.length === 10 ? `91${digits}` : digits;
                      if (!waDigits) return null;
                      return (
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                            `Hello ${siteSettings.siteName || 'Support'}, I need help.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                        >
                          <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span className="min-w-0 flex-1 truncate">Chat on WhatsApp</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        </a>
                      );
                    })()}

                    {siteSettings.contactEmail?.trim() && (
                      <a
                        href={`mailto:${siteSettings.contactEmail.trim()}`}
                        className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs font-bold text-blue-900 transition-colors hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200"
                      >
                        <Mail className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="min-w-0 flex-1 truncate">
                          {siteSettings.contactEmail.trim()}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      </a>
                    )}

                    {siteSettings.contactTelegramUrl?.trim() && (
                      <a
                        href={siteSettings.contactTelegramUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs font-bold text-sky-900 transition-colors hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
                      >
                        <Send className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                        <span className="min-w-0 flex-1 truncate">Contact on Telegram</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      </a>
                    )}

                    {siteSettings.whatsappGroupUrl?.trim() && (
                      <a
                        href={siteSettings.whatsappGroupUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span className="min-w-0 flex-1 truncate">Join Official WhatsApp Group</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          <p className="py-4 text-center text-xs font-medium text-gray-500 dark:text-gray-400">
            You&apos;re all caught up
          </p>
        </div>
      </div>
    );
  }

  // All course/item list categories
  const items = courses.filter((course) => course.category === category);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
      {renderBackBar(meta.label)}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-amber-200/70 bg-white p-10 text-center dark:border-[#2C2A22] dark:bg-[#17181D]">
          {meta.imageUrl && (
            <img
              src={meta.imageUrl}
              alt={meta.label}
              referrerPolicy="no-referrer"
              className="mx-auto mb-4 h-20 w-20 rounded-2xl object-cover"
            />
          )}
          <h2 className="text-lg font-bold text-[#111827] dark:text-white">
            {meta.label}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            No courses or PDFs added to this section yet. Add items from the Admin Panel anytime.
          </p>
        </div>
      ) : (
      <div
        className={
          category === 'suggestion-pdf'
            ? 'grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4'
            : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'
        }
      >
        {items.map((course, idx) => {
          const isEnrolled = enrolledIds.includes(course.id);
          const isFreeResource = category === 'free-classes';
          const isPortraitPdf = course.category === 'suggestion-pdf';
          const isPdf = isPdfProduct(course);

          const handleClick = () => {
            if (isFreeResource) {
              onOpenResource(course.title, course.fullDescription.join(' '));
              return;
            }
            onSelectCourse(course);
          };

          return (
            <article
              key={course.id}
              style={{ animationDelay: `${idx * 45}ms` }}
              onClick={handleClick}
              className="animate-card-rise hover-lift group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-amber-200/70 bg-white hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#17181D] dark:hover:border-amber-400/60"
            >
              <div className="p-2.5 pb-0">
                <CourseThumbnail
                  item={course}
                  className={
                    isPortraitPdf
                      ? 'aspect-[3/4] w-full rounded-xl shadow-sm'
                      : 'aspect-[16/9] w-full rounded-xl'
                  }
                />
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="mb-1 flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {course.isNew && (
                    <>
                      <span className="font-bold text-amber-600 dark:text-amber-400">New</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{course.categoryLabel}</span>
                  {isEnrolled && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {isPdf ? 'Purchased' : 'Enrolled'}
                      </span>
                    </>
                  )}
                </div>

                <h2 className="text-lg font-bold leading-snug text-[#111827] dark:text-white">
                  {course.title}
                </h2>

                <p className="font-bn mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-gray-600 dark:text-gray-400">
                  {course.mode === 'WhatsApp Community' ? 'WhatsApp' : course.shortDesc}
                </p>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-amber-100/80 pt-3.5 dark:border-[#2C2A22]">
                  <span className="text-base font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                    {isFreeResource
                      ? 'View More'
                      : isEnrolled
                      ? isPdf
                        ? 'PDF Ready'
                        : 'Unlocked'
                      : course.priceINR > 0
                      ? formatPrice(course.priceINR)
                      : 'View More'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onToggleCart && !isFreeResource && !isEnrolled && course.priceINR > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleCart(course);
                        }}
                        aria-label={
                          cartIds.includes(course.id)
                            ? `Remove ${course.title} from cart`
                            : `Add ${course.title} to cart`
                        }
                        title={cartIds.includes(course.id) ? 'In Cart' : 'Add to Cart'}
                        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all ${
                          cartIds.includes(course.id)
                            ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/35'
                            : 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                        }`}
                      >
                        {cartIds.includes(course.id) ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <ShoppingCart className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111827] text-white transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-gradient-to-br group-hover:from-amber-400 group-hover:to-yellow-500 group-hover:text-[#111827] dark:bg-white dark:text-[#111827]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
