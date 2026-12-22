import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BROWSE_CATEGORIES, COURSE_CATALOG, INITIAL_TESTIMONIALS } from './data/catalog';
import {
  addTestimonialCloud,
  auth,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  fetchCourses,
  fetchPaymentSettings,
  fetchSiteSettings,
  fetchTabs,
  fetchTestimonials,
  fetchUserEnrollments,
  saveUserEnrollment,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
  upsertUserProfile,
} from './lib/firebase';
import type {
  BrowseCategory,
  CategoryId,
  CourseItem,
  CurrencyCode,
  LegalDocKey,
  MockTestItem,
  PaymentSettings,
  SiteSettings,
  Testimonial,
  UserSession,
} from './types';
import { AdminView } from './components/AdminView';
import { CategoryViews } from './components/CategoryViews';
import { CourseDetailView } from './components/CourseDetailView';
import { Drawer } from './components/Drawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import {
  AuthModal,
  CheckoutModal,
  LegalModal,
  QuizModal,
  ResourceModal,
  ReviewModal,
} from './components/Modals';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getBasePath(): string {
  return (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
}

function isAdminPath(): boolean {
  const pathname = window.location.pathname.replace(/\/+$/, '');
  const base = getBasePath();
  return (
    pathname === '/admin' ||
    (base !== '' && pathname === `${base}/admin`) ||
    window.location.hash === '#/admin'
  );
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fl_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminPath());
  const [activeCategory, setActiveCategory] = useState<CategoryId>('home');
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);
  const [previousCategory, setPreviousCategory] = useState<CategoryId>('home');

  const [courses, setCourses] = useState<CourseItem[]>(COURSE_CATALOG);
  const [homeTabs, setHomeTabs] = useState<BrowseCategory[]>(BROWSE_CATEGORIES);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] =
    useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(() =>
    readJsonStorage<Testimonial[]>('fl_testimonials', INITIAL_TESTIMONIALS)
  );

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocKey | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<MockTestItem | null>(null);
  const [resourceModal, setResourceModal] = useState<{
    title: string;
    description: string;
    actionUrl?: string;
  } | null>(null);
  const [checkoutPayload, setCheckoutPayload] = useState<{
    course: CourseItem;
    currency: CurrencyCode;
    finalINR: number;
    couponCode: string | null;
  } | null>(null);

  const [localUser, setLocalUser] = useState<UserSession | null>(() =>
    readJsonStorage<UserSession | null>('fl_user', null)
  );
  const [enrolledIds, setEnrolledIds] = useState<string[]>(() =>
    readJsonStorage<string[]>('fl_enrolled', [])
  );
  const [quizScores, setQuizScores] = useState<Record<string, { score: number; total: number }>>(
    () => readJsonStorage('fl_quiz_scores', {})
  );
  const [toast, setToast] = useState<string | null>(null);

  const activeUser: UserSession | null = useMemo(() => {
    if (firebaseUser) {
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email || undefined,
        identifier: firebaseUser.email || firebaseUser.uid,
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Student',
        joinedAt: 'Google Account',
      };
    }
    return localUser;
  }, [firebaseUser, localUser]);

  const refreshCloudCatalog = useCallback(async () => {
    const results = await Promise.allSettled([
      fetchCourses(),
      fetchTabs(),
      fetchTestimonials(),
      fetchSiteSettings(),
      fetchPaymentSettings(),
    ]);
    if (results[0].status === 'fulfilled' && results[0].value && results[0].value.length > 0) {
      setCourses(results[0].value);
    }
    if (results[1].status === 'fulfilled' && results[1].value && results[1].value.length > 0) {
      setHomeTabs(results[1].value);
    }
    if (results[2].status === 'fulfilled' && results[2].value && results[2].value.length > 0) {
      setTestimonials(results[2].value);
    }
    if (results[3].status === 'fulfilled' && results[3].value) {
      setSiteSettings(results[3].value);
    }
    if (results[4].status === 'fulfilled' && results[4].value) {
      setPaymentSettings(results[4].value);
    }
  }, []);

  useEffect(() => {
    testConnection();
    refreshCloudCatalog();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (u) {
        let count = 0;
        try {
          const cloudEnrolled = await fetchUserEnrollments(u.uid);
          count = cloudEnrolled.length;
          if (cloudEnrolled.length > 0) {
            setEnrolledIds((prev) => Array.from(new Set([...prev, ...cloudEnrolled])));
          }
        } catch {
          // ignore read failure on fresh user
        }
        try {
          await upsertUserProfile(u, count);
        } catch {
          // ignore non-critical profile sync error
        }
      }
    });
    return unsub;
  }, [refreshCloudCatalog]);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isAdminPath());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('fl_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const brand = siteSettings.siteName?.trim() || 'Friendly Learning';
    document.title = `${brand} — Courses, Suggestions & Mock Tests`;
  }, [siteSettings.siteName]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const featuredCourses = useMemo(
    () => courses.filter((course) => course.featured),
    [courses]
  );

  const showToast = (msg: string) => setToast(msg);

  const openAdminRoute = () => {
    const base = getBasePath();
    try {
      window.history.pushState({}, '', `${base}/admin`);
    } catch {
      window.location.hash = '#/admin';
    }
    setIsAdminRoute(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const exitAdminRoute = () => {
    const base = getBasePath();
    try {
      window.history.pushState({}, '', `${base}/`);
    } catch {
      window.location.hash = '';
    }
    setIsAdminRoute(false);
    setSelectedCourse(null);
    setActiveCategory('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (category: CategoryId) => {
    setSelectedCourse(null);
    setActiveCategory(category);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCourse = (course: CourseItem) => {
    setPreviousCategory(activeCategory);
    setSelectedCourse(course);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromCourse = () => {
    setSelectedCourse(null);
    setActiveCategory(previousCategory);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLocalLogin = (session: UserSession) => {
    setLocalUser(session);
    try {
      localStorage.setItem('fl_user', JSON.stringify(session));
    } catch {
      // ignore
    }
    showToast(`Welcome, ${session.name}!`);
  };

  const handleGoogleLogin = async () => {
    const u = await signInWithGoogle();
    showToast(`Welcome, ${u.displayName || u.email || 'Admin'}!`);
  };

  const handleLogout = async () => {
    if (firebaseUser) {
      await signOutFirebase();
    }
    setLocalUser(null);
    try {
      localStorage.removeItem('fl_user');
    } catch {
      // ignore
    }
    showToast('Signed out successfully');
  };

  const handleEnroll = async (courseId: string) => {
    setEnrolledIds((prev) => {
      if (prev.includes(courseId)) return prev;
      const updated = [...prev, courseId];
      try {
        localStorage.setItem('fl_enrolled', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    if (firebaseUser) {
      try {
        await saveUserEnrollment(firebaseUser.uid, courseId);
      } catch {
        // ignore if starter course not seeded yet in Firestore
      }
    }
    showToast('Course unlocked! All modules are now open.');
  };

  const handleAddReview = async (review: Testimonial) => {
    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        const newId = await addTestimonialCloud(
          {
            name: review.name,
            role: review.role,
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
          },
          firebaseUser.uid
        );
        setTestimonials((prev) => [{ ...review, id: newId, authorId: firebaseUser.uid }, ...prev]);
        showToast('Review published live!');
        return;
      } catch {
        // fall back to local preview save
      }
    }
    setTestimonials((prev) => {
      const updated = [review, ...prev];
      try {
        localStorage.setItem('fl_testimonials', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    showToast('Thank you for your review!');
  };

  const handleQuizComplete = (quizId: string, score: number, total: number) => {
    setQuizScores((prev) => {
      const updated = { ...prev, [quizId]: { score, total } };
      try {
        localStorage.setItem('fl_quiz_scores', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  if (isAdminRoute) {
    return (
      <>
        <AdminView
          firebaseUser={firebaseUser}
          authReady={authReady}
          defaultSettings={siteSettings}
          onExitAdmin={exitAdminRoute}
          onDataUpdated={refreshCloudCatalog}
          onNotify={showToast}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="animate-sheet-up fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-[#111827]"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDF5] text-[#111827] transition-colors duration-200 dark:bg-[#0E0F12] dark:text-[#F3F4F6]">
      <Header
        siteName={siteSettings.siteName}
        logoUrl={siteSettings.logoUrl}
        activeCategory={selectedCourse ? selectedCourse.category : activeCategory}
        isDark={isDark}
        user={activeUser}
        onOpenDrawer={() => setDrawerOpen(true)}
        onNavigate={handleNavigate}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1">
        {selectedCourse ? (
          <CourseDetailView
            course={selectedCourse}
            isEnrolled={enrolledIds.includes(selectedCourse.id)}
            onBack={handleBackFromCourse}
            onBuyNow={(payload) => setCheckoutPayload(payload)}
            onOpenResource={(title, description, actionUrl) =>
              setResourceModal({ title, description, actionUrl })
            }
          />
        ) : activeCategory === 'home' ? (
          <HomeView
            categories={homeTabs}
            featuredCourses={featuredCourses}
            testimonials={testimonials}
            enrolledIds={enrolledIds}
            aboutText={siteSettings.aboutText}
            aboutImageUrl={siteSettings.aboutImageUrl}
            onNavigate={handleNavigate}
            onSelectCourse={handleSelectCourse}
            onOpenReviewModal={() => setReviewOpen(true)}
          />
        ) : (
          <CategoryViews
            category={activeCategory}
            categories={homeTabs}
            courses={courses}
            siteSettings={siteSettings}
            user={activeUser}
            enrolledIds={enrolledIds}
            quizScores={quizScores}
            onBack={() => handleNavigate('home')}
            onSelectCourse={handleSelectCourse}
            onOpenAuth={() => setAuthOpen(true)}
            onStartQuiz={(quiz) => setActiveQuiz(quiz)}
            onOpenResource={(title, description, actionUrl) =>
              setResourceModal({ title, description, actionUrl })
            }
          />
        )}
      </main>

      <Footer
        siteName={siteSettings.siteName}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onOpenAdmin={openAdminRoute}
      />

      <Drawer
        open={drawerOpen}
        siteName={siteSettings.siteName}
        logoUrl={siteSettings.logoUrl}
        categories={homeTabs}
        courses={courses}
        activeCategory={selectedCourse ? selectedCourse.category : activeCategory}
        isDark={isDark}
        user={activeUser}
        onClose={() => setDrawerOpen(false)}
        onNavigate={handleNavigate}
        onSelectCourse={handleSelectCourse}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <AuthModal
        open={authOpen}
        user={activeUser}
        onClose={() => setAuthOpen(false)}
        onLogin={handleLocalLogin}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
      />

      <ReviewModal
        open={reviewOpen}
        defaultName={activeUser?.name || ''}
        onClose={() => setReviewOpen(false)}
        onSubmit={handleAddReview}
      />

      <CheckoutModal
        payload={checkoutPayload}
        paymentSettings={paymentSettings}
        siteName={siteSettings.siteName}
        user={activeUser}
        onOpenAuth={() => setAuthOpen(true)}
        onClose={() => setCheckoutPayload(null)}
        onConfirmEnroll={handleEnroll}
      />

      <QuizModal
        quiz={activeQuiz}
        onClose={() => setActiveQuiz(null)}
        onComplete={handleQuizComplete}
      />

      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} />

      <ResourceModal
        resource={resourceModal}
        onClose={() => setResourceModal(null)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-sheet-up fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400/50 bg-[#111827] px-5 py-2.5 text-xs font-semibold text-amber-200 shadow-lg shadow-amber-500/20 dark:bg-amber-400 dark:text-[#111827] lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
