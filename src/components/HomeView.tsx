import { useRef } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileText,
  GraduationCap,
  Headphones,
  MessageCircle,
  Mic,
  Plus,
  Quote,
  ShoppingCart,
  Star,
  User,
  Video,
} from 'lucide-react';
import type {
  BrowseCategory,
  CategoryId,
  CourseItem,
  FlashSaleSettings,
  Testimonial,
} from '../types';
import { isPdfProduct } from '../utils/courseType';
import { CourseThumbnail } from './CourseThumbnail';
import { ExamCountdownBanner } from './ExamCountdownBanner';
import { formatPrice } from '../utils/format';

interface HomeViewProps {
  categories: BrowseCategory[];
  featuredCourses: CourseItem[];
  testimonials: Testimonial[];
  enrolledIds: string[];
  cartIds?: string[];
  aboutText: string;
  aboutImageUrl?: string;
  flashSale?: FlashSaleSettings;
  onNavigate: (category: CategoryId) => void;
  onSelectCourse: (course: CourseItem) => void;
  onToggleCart?: (course: CourseItem) => void;
  onOpenPreview?: (course: CourseItem) => void;
  onCopyCoupon?: (code: string) => void;
  onOpenReviewModal: () => void;
}

const CATEGORY_ICONS: Record<BrowseCategory['icon'], typeof BookOpen> = {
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

export function HomeView({
  categories,
  featuredCourses,
  testimonials,
  enrolledIds,
  cartIds = [],
  aboutText,
  aboutImageUrl,
  flashSale,
  onNavigate,
  onSelectCourse,
  onToggleCart,
  onOpenPreview,
  onCopyCoupon,
  onOpenReviewModal,
}: HomeViewProps) {
  const activeCategories = categories;
  const carouselRef = useRef<HTMLDivElement>(null);
  const testimonialsRef = useRef<HTMLDivElement>(null);

  const scrollCarousel = (direction: 'left' | 'right') => {
    if (!carouselRef.current) return;
    const distance = Math.max(300, carouselRef.current.clientWidth * 0.7);
    carouselRef.current.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const scrollTestimonials = (direction: 'left' | 'right') => {
    if (!testimonialsRef.current) return;
    const distance = Math.max(280, testimonialsRef.current.clientWidth * 0.75);
    testimonialsRef.current.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const hasAboutContent =
    aboutText.trim().length > 0 || Boolean(aboutImageUrl && aboutImageUrl.trim().length > 0);

  return (
    <div className="relative mx-auto max-w-6xl space-y-10 px-4 pt-6 sm:px-6 sm:pt-8">
      {/* Subtle Ambient Warm Glow */}
      <div
        aria-hidden="true"
        className="animate-ambient pointer-events-none absolute -top-10 left-1/2 -z-10 h-64 w-[88%] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-200/45 via-yellow-200/50 to-orange-200/35 blur-3xl dark:from-amber-500/12 dark:via-yellow-500/10 dark:to-orange-500/8"
      />

      {/* Exam Countdown & Flash Sale Banner (only shown when enabled by Admin) */}
      <ExamCountdownBanner
        flashSale={flashSale}
        onNavigateTab={onNavigate}
        onCopyCoupon={onCopyCoupon}
      />

      {/* Browse Section */}
      <section aria-labelledby="browse-heading">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h1
              id="browse-heading"
              className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-3xl"
            >
              Browse
            </h1>
            <div className="mt-1 h-1 w-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500" />
          </div>
          <span className="text-xs font-medium text-amber-700/80 dark:text-amber-300/80">
            {activeCategories.length} sections
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3">
          {activeCategories.map((category, idx) => {
            const Icon = CATEGORY_ICONS[category.icon] || BookOpen;
            const tabImg =
              category.imageUrl && category.imageUrl.startsWith('/src/assets/')
                ? `${import.meta.env.BASE_URL}${category.imageUrl.slice(1)}`
                : category.imageUrl;
            return (
              <button
                key={category.id}
                type="button"
                style={{ animationDelay: `${idx * 35}ms` }}
                onClick={() => onNavigate(category.id)}
                className="animate-card-rise hover-lift group flex min-h-[68px] cursor-pointer items-center gap-3 rounded-2xl border border-amber-200/70 bg-white px-3.5 py-3 text-left active:scale-[0.985] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#17181D] dark:hover:border-amber-400/60 sm:min-h-[74px] sm:px-4"
              >
                {tabImg ? (
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-amber-200/70 bg-amber-50 transition-transform duration-200 group-hover:scale-105 dark:border-[#2C2A22] dark:bg-[#1B1D24]">
                    <img
                      src={tabImg}
                      alt={category.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700 transition-all duration-200 group-hover:scale-105 group-hover:-rotate-3 group-hover:bg-gradient-to-br group-hover:from-amber-400 group-hover:to-yellow-500 group-hover:text-[#111827] dark:bg-amber-500/15 dark:text-amber-400 dark:group-hover:text-[#111827]">
                    <Icon className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-[#111827] transition-colors group-hover:text-amber-900 dark:text-gray-100 dark:group-hover:text-amber-200 sm:text-[15px]">
                    {category.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Section */}
      <section aria-labelledby="featured-heading">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2
              id="featured-heading"
              className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-3xl"
            >
              Featured
            </h2>
            <div className="mt-1 h-1 w-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500" />
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollCarousel('left')}
              aria-label="Scroll featured courses left"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-white text-gray-800 transition-all hover:scale-105 hover:border-amber-400 hover:bg-amber-50 active:scale-95 dark:border-[#2C2A22] dark:bg-[#17181D] dark:text-amber-200 dark:hover:bg-[#23211A]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel('right')}
              aria-label="Scroll featured courses right"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-white text-gray-800 transition-all hover:scale-105 hover:border-amber-400 hover:bg-amber-50 active:scale-95 dark:border-[#2C2A22] dark:bg-[#17181D] dark:text-amber-200 dark:hover:bg-[#23211A]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-1 sm:mx-0 sm:px-0"
        >
          {featuredCourses.map((course, idx) => {
            const isEnrolled = enrolledIds.includes(course.id);
            const isPdf = isPdfProduct(course);
            return (
              <article
                key={course.id}
                style={{ animationDelay: `${idx * 60}ms` }}
                onClick={() => onSelectCourse(course)}
                className="animate-card-rise hover-lift group flex w-[86%] max-w-[360px] shrink-0 cursor-pointer snap-start flex-col overflow-hidden rounded-2xl border border-amber-200/70 bg-white hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#17181D] dark:hover:border-amber-400/60 sm:w-[340px]"
              >
                <div className="p-2.5 pb-0">
                  {course.category === 'suggestion-pdf' ? (
                    <div className="flex items-center justify-center rounded-xl bg-amber-50/60 py-3 dark:bg-[#121318]">
                      <CourseThumbnail
                        item={course}
                        className="aspect-[3/4] w-[148px] rounded-lg shadow-md ring-1 ring-amber-200/70 dark:ring-amber-500/20"
                      />
                    </div>
                  ) : (
                    <CourseThumbnail
                      item={course}
                      className="aspect-[16/9] w-full rounded-xl"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1 flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                    <span>{course.categoryLabel}</span>
                    {course.isNew && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          New
                        </span>
                      </>
                    )}
                    {isEnrolled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {isPdf ? 'Purchased' : 'Enrolled'}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-[18px] font-bold leading-snug text-[#111827] dark:text-white">
                    {course.title}
                  </h3>

                  <p className="font-bn mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-gray-600 dark:text-gray-400">
                    {course.shortDesc}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                        {isEnrolled ? (isPdf ? 'PDF Ready' : 'Unlocked') : formatPrice(course.priceINR)}
                      </span>
                      {!isEnrolled &&
                        course.originalPriceINR &&
                        course.originalPriceINR > course.priceINR && (
                          <>
                            <span className="text-xs font-medium text-gray-400 line-through tabular-nums">
                              {formatPrice(course.originalPriceINR)}
                            </span>
                            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              Save ₹{Math.round(course.originalPriceINR - course.priceINR)}
                            </span>
                          </>
                        )}
                    </div>
                    <span className="shrink-0 text-xs font-medium text-gray-500 dark:text-gray-400">
                      {course.validity}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-amber-100/80 pt-3 dark:border-[#2C2A22]">
                    <div className="flex items-center gap-1.5">
                      {onToggleCart && !isEnrolled && course.priceINR > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleCart(course);
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                            cartIds.includes(course.id)
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                              : 'bg-amber-100/90 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                          }`}
                        >
                          {cartIds.includes(course.id) ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              In Cart
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="h-3.5 w-3.5" />
                              Add to Cart
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-sm font-semibold text-gray-700 transition-colors group-hover:text-amber-700 dark:text-gray-300 dark:group-hover:text-amber-300">
                          View Details
                        </span>
                      )}
                      {onOpenPreview && course.previewPdfUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPreview(course);
                          }}
                          title="Free Sample Preview"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-200/80 bg-white px-2.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 dark:border-[#343026] dark:bg-[#23211A] dark:text-amber-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Preview</span>
                        </button>
                      )}
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111827] text-white transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-gradient-to-br group-hover:from-amber-400 group-hover:to-yellow-500 group-hover:text-[#111827] dark:bg-white dark:text-[#111827]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Testimonials Section */}
      <section aria-labelledby="testimonials-heading">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2
              id="testimonials-heading"
              className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-3xl"
            >
              Testimonials
            </h2>
            <div className="mt-1 h-1 w-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500" />
          </div>
          <div className="flex items-center gap-2">
            {testimonials.length > 1 && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => scrollTestimonials('left')}
                  aria-label="Scroll testimonials left"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-white text-gray-800 transition-all hover:scale-105 hover:border-amber-400 hover:bg-amber-50 active:scale-95 dark:border-[#2C2A22] dark:bg-[#17181D] dark:text-amber-200 dark:hover:bg-[#23211A]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTestimonials('right')}
                  aria-label="Scroll testimonials right"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-amber-200 bg-white text-gray-800 transition-all hover:scale-105 hover:border-amber-400 hover:bg-amber-50 active:scale-95 dark:border-[#2C2A22] dark:bg-[#17181D] dark:text-amber-200 dark:hover:bg-[#23211A]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onOpenReviewModal}
              aria-label="Add a testimonial"
              className="btn-yellow glow-accent flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        {testimonials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-amber-200/80 bg-white/70 px-5 py-8 text-center dark:border-[#2C2A22] dark:bg-[#17181D]/60">
            <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
              No reviews yet — tap <span className="font-bold text-amber-600 dark:text-amber-400">+</span> to share the first review!
            </p>
          </div>
        ) : (
          <div
            ref={testimonialsRef}
            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 pt-1 sm:mx-0 sm:px-0"
          >
            {testimonials.map((item, idx) => (
              <article
                key={item.id}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="animate-card-rise hover-lift flex w-[82%] max-w-[320px] shrink-0 snap-start flex-col rounded-2xl border border-amber-200/70 bg-white p-5 hover:border-amber-400 dark:border-[#2C2A22] dark:bg-[#17181D] dark:hover:border-amber-400/50"
              >
                <Quote className="h-7 w-7 fill-amber-400 text-amber-500 dark:fill-amber-400 dark:text-amber-400" />

                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#111827] dark:text-white">
                      {item.name}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          className={`h-3.5 w-3.5 ${
                            starIdx < item.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-gray-300 dark:text-gray-600'
                          }`}
                        />
                      ))}
                      <span className="ml-1.5 truncate text-[11px] text-gray-500 dark:text-gray-400">
                        {item.role}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-3.5 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                  {item.comment}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* About Us Section (shown only when Admin adds content) */}
      {hasAboutContent && (
        <section
          aria-labelledby="about-heading"
          className="hover-lift relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/50 to-yellow-50/70 p-6 dark:border-[#2C2A22] dark:from-[#17181D] dark:via-[#1B1914] dark:to-[#1F1B12] sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-300/25 blur-2xl dark:bg-amber-400/10"
          />
          <h2
            id="about-heading"
            className="relative text-xl font-extrabold tracking-tight text-[#111827] dark:text-white sm:text-2xl"
          >
            About Us
          </h2>
          <div className="relative mt-1.5 h-1 w-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500" />
          <div className="relative mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
            {aboutImageUrl && aboutImageUrl.trim().length > 0 && (
              <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-2xl border border-amber-200/70 bg-white dark:border-[#2C2A22] sm:w-64">
                <img
                  src={
                    aboutImageUrl.startsWith('/src/assets/')
                      ? `${import.meta.env.BASE_URL}${aboutImageUrl.slice(1)}`
                      : aboutImageUrl
                  }
                  alt="About"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            {aboutText.trim().length > 0 && (
              <p className="max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-gray-700 dark:text-gray-300 sm:text-base">
                {aboutText}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
