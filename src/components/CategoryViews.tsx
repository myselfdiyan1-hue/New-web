import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Headphones,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  Send,
  ShoppingCart,
  Video,
  X,
} from 'lucide-react';
import { MOCK_TESTS } from '../data/catalog';
import type {
  BrowseCategory,
  CategoryIconName,
  CategoryId,
  CourseItem,
  HelplineCard,
  HelplineCardIcon,
  MockTestItem,
  SiteSettings,
  TabSubSection,
  UserSession,
} from '../types';
import { isPdfProduct } from '../utils/courseType';
import { CourseThumbnail } from './CourseThumbnail';
import { formatPrice } from '../utils/format';

const SUBSECTION_ICONS: Record<CategoryIconName, typeof BookOpen> = {
  book: BookOpen,
  message: MessageCircle,
  file: FileText,
  graduation: GraduationCap,
  mic: Mic,
  brain: Brain,
  video: Video,
  clipboard: ClipboardCheck,
  headphones: Headphones,
};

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
  onOpenPreview?: (course: CourseItem) => void;
  onOpenAuth: () => void;
  onStartQuiz: (quiz: MockTestItem) => void;
  onOpenResource: (title: string, description: string, actionUrl?: string) => void;
}

export function CategoryViews({
  category,
  categories,
  courses,
  siteSettings,
  user: _user,
  enrolledIds,
  cartIds = [],
  quizScores,
  onBack,
  onSelectCourse,
  onToggleCart,
  onOpenPreview,
  onOpenAuth: _onOpenAuth,
  onStartQuiz,
  onOpenResource,
}: CategoryViewProps) {
  const [mockFilter, setMockFilter] = useState<'All' | 'Grammar' | 'Class 10' | 'Class 12'>('All');
  const [selectedSubSectionId, setSelectedSubSectionId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSubSectionId(null);
  }, [category]);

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

  // Helpline / Support view — clean square logo tiles only (no leaderboard or extra clutter)
  if (category === 'helpline') {
    const customCards = (siteSettings.helplineCards || []).filter(
      (c) => c.label?.trim() && c.url?.trim()
    );

    const fallbackCards: HelplineCard[] = [];
    if (customCards.length === 0) {
      const waRaw = (siteSettings.contactWhatsapp || siteSettings.helplinePrimary || '').replace(/[^0-9]/g, '');
      if (waRaw) {
        const waDigits = waRaw.length === 10 ? `91${waRaw}` : waRaw;
        fallbackCards.push({
          id: 'default-whatsapp',
          label: 'WhatsApp',
          subtitle: 'Chat with us',
          url: `https://wa.me/${waDigits}`,
          icon: 'whatsapp',
        });
      }
      if (siteSettings.contactTelegramUrl?.trim()) {
        fallbackCards.push({
          id: 'default-telegram',
          label: 'Telegram',
          subtitle: 'Message us',
          url: siteSettings.contactTelegramUrl.trim(),
          icon: 'telegram',
        });
      }
      if (siteSettings.contactEmail?.trim()) {
        fallbackCards.push({
          id: 'default-email',
          label: 'Email',
          subtitle: siteSettings.contactEmail.trim(),
          url: `mailto:${siteSettings.contactEmail.trim()}`,
          icon: 'email',
        });
      }
      if (siteSettings.whatsappGroupUrl?.trim()) {
        fallbackCards.push({
          id: 'default-group',
          label: 'WhatsApp Group',
          subtitle: 'Join community',
          url: siteSettings.whatsappGroupUrl.trim(),
          icon: 'whatsapp',
        });
      }
    }

    const cardsToRender = customCards.length > 0 ? customCards : fallbackCards;

    const getIconStyle = (icon?: HelplineCardIcon) => {
      switch (icon) {
        case 'whatsapp':
          return {
            Icon: MessageCircle,
            wrap: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          };
        case 'telegram':
          return {
            Icon: Send,
            wrap: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
          };
        case 'email':
          return {
            Icon: Mail,
            wrap: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
          };
        case 'phone':
          return {
            Icon: Phone,
            wrap: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
          };
        case 'globe':
          return {
            Icon: Globe,
            wrap: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
          };
        default:
          return {
            Icon: Headphones,
            wrap: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
          };
      }
    };

    return (
      <div className="mx-auto max-w-4xl px-4 pt-5 pb-8 sm:px-6">
        {renderBackBar('Helpline / Support')}

        {cardsToRender.length === 0 ? (
          <div className="rounded-2xl border border-gray-200/80 bg-white p-10 text-center dark:border-[#272A33] dark:bg-[#181A20]">
            <Headphones className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600" />
            <p className="mt-3 text-sm font-semibold text-gray-500 dark:text-gray-400">
              No contact links added yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
            {cardsToRender.map((card) => {
              const { Icon, wrap } = getIconStyle(card.icon);
              const isExternal = /^https?:\/\//i.test(card.url);
              return (
                <a
                  key={card.id}
                  href={card.url}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className="hover-lift group flex aspect-square flex-col items-center justify-center rounded-2xl border border-gray-200/80 bg-white p-4 text-center shadow-xs transition-all hover:border-amber-300 dark:border-[#272A33] dark:bg-[#181A20] dark:hover:border-amber-500/40"
                >
                  {card.logoUrl ? (
                    <img
                      src={card.logoUrl}
                      alt={card.label}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-2xl object-contain transition-transform duration-200 group-hover:scale-105 sm:h-20 sm:w-20"
                    />
                  ) : (
                    <div
                      className={`flex h-16 w-16 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 sm:h-20 sm:w-20 ${wrap}`}
                    >
                      <Icon className="h-8 w-8 sm:h-9 sm:w-9" />
                    </div>
                  )}
                  <p className="mt-3 line-clamp-1 text-sm font-extrabold text-[#111827] dark:text-white">
                    {card.label}
                  </p>
                  {card.subtitle && (
                    <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                      {card.subtitle}
                    </p>
                  )}
                </a>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // All course/item list categories
  const subSections: TabSubSection[] = (meta.subSections || []).filter(
    (s) => s.id?.trim() && s.label?.trim()
  );
  const hasSubSections = subSections.length > 0;
  const activeSubSection =
    hasSubSections && selectedSubSectionId
      ? subSections.find((s) => s.id === selectedSubSectionId) || null
      : null;

  const allCategoryItems = courses.filter((course) => course.category === category);
  const items = activeSubSection
    ? allCategoryItems.filter((course) => course.subSectionId === activeSubSection.id)
    : allCategoryItems;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
      {renderBackBar(meta.label)}

      {/* 4-column Squircle Sub-Section Grid — strictly hidden unless Admin adds sub-sections */}
      {hasSubSections && (
        <section aria-label={`${meta.label} classes and folders`} className="mb-6">
          <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
            {subSections.map((sub) => {
              const isSelected = activeSubSection?.id === sub.id;
              const SubIcon = SUBSECTION_ICONS[sub.icon || 'book'] || BookOpen;
              const topText = (sub.badgeTop || '').trim();
              const bottomText = (sub.badgeBottom || '').trim();
              const resolvedImg =
                sub.imageUrl && sub.imageUrl.startsWith('/src/assets/')
                  ? `${import.meta.env.BASE_URL}${sub.imageUrl.slice(1)}`
                  : sub.imageUrl;

              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    setSelectedSubSectionId((prev) => (prev === sub.id ? null : sub.id))
                  }
                  aria-pressed={isSelected}
                  className="group flex cursor-pointer flex-col items-center gap-1.5 text-center focus:outline-none sm:gap-2"
                >
                  <div
                    className={`relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-[20px] p-1.5 transition-all duration-200 active:scale-95 sm:rounded-[24px] sm:p-2.5 ${
                      isSelected
                        ? 'bg-gradient-to-br from-amber-400 via-amber-500 to-yellow-500 text-[#111827] ring-2 ring-amber-300 shadow-lg shadow-amber-500/25'
                        : 'bg-gradient-to-br from-[#1C212B] via-[#151821] to-[#0D1017] text-white ring-1 ring-amber-400/25 shadow-md group-hover:-translate-y-0.5 group-hover:ring-amber-400/65'
                    }`}
                  >
                    {resolvedImg ? (
                      <img
                        src={resolvedImg}
                        alt={sub.label}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <>
                        {topText ? (
                          <span
                            className={`text-[20px] font-black leading-none tracking-tight sm:text-[26px] ${
                              isSelected ? 'text-[#111827]' : 'text-amber-400'
                            }`}
                          >
                            {topText}
                          </span>
                        ) : (
                          <SubIcon
                            className={`h-7 w-7 sm:h-9 sm:w-9 ${
                              isSelected ? 'text-[#111827]' : 'text-amber-400'
                            }`}
                          />
                        )}
                        {bottomText && (
                          <span
                            className={`font-bn mt-1 line-clamp-1 max-w-full text-[10.5px] font-extrabold leading-tight tracking-tight sm:mt-1.5 sm:text-[13px] ${
                              isSelected ? 'text-[#111827]' : 'text-white'
                            }`}
                          >
                            {bottomText}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <span
                    className={`font-bn line-clamp-2 text-[11.5px] font-semibold leading-tight transition-colors sm:text-[13px] ${
                      isSelected
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-[#111827] dark:text-gray-200'
                    }`}
                  >
                    {sub.label}
                  </span>
                </button>
              );
            })}
          </div>

          {activeSubSection && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-xs dark:border-[#2C2A22] dark:bg-[#1B1914]">
              <p className="font-semibold text-[#111827] dark:text-amber-100">
                Showing: <span className="font-extrabold text-amber-700 dark:text-amber-300">{activeSubSection.label}</span>
                <span className="ml-1.5 font-medium text-gray-500 dark:text-gray-400">
                  ({items.length} item{items.length === 1 ? '' : 's'})
                </span>
              </p>
              <button
                type="button"
                onClick={() => setSelectedSubSectionId(null)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#111827] ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-[#23211A] dark:text-amber-200 dark:ring-amber-500/30"
              >
                <X className="h-3 w-3" />
                Show All
              </button>
            </div>
          )}
        </section>
      )}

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
            {activeSubSection ? activeSubSection.label : meta.label}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {activeSubSection
              ? 'No items assigned to this folder yet. Tap Show All to browse everything in this section.'
              : 'No courses or PDFs added to this section yet. Add items from the Admin Panel anytime.'}
          </p>
          {activeSubSection && (
            <button
              type="button"
              onClick={() => setSelectedSubSectionId(null)}
              className="btn-yellow mt-4 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
            >
              Show All Items
            </button>
          )}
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
                  <div className="flex min-w-0 flex-wrap items-baseline gap-1.5">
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
                    {!isFreeResource &&
                      !isEnrolled &&
                      course.originalPriceINR &&
                      course.originalPriceINR > course.priceINR && (
                        <span className="text-[11px] font-medium text-gray-400 line-through tabular-nums">
                          {formatPrice(course.originalPriceINR)}
                        </span>
                      )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onOpenPreview && !isFreeResource && course.previewPdfUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPreview(course);
                        }}
                        aria-label={`Preview ${course.title}`}
                        title="Free Sample Preview"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-white text-amber-700 transition-colors hover:bg-amber-50 dark:border-[#343026] dark:bg-[#23211A] dark:text-amber-300"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    )}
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
