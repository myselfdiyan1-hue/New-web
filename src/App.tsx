import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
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
  isAdminUser,
  saveUserEnrollment,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
  upsertUserProfile,
} from './lib/firebase';
import type {
  BrowseCategory,
  CategoryId,
  CheckoutPayload,
  CourseItem,
  LegalDocKey,
  MockTestItem,
  PaymentSettings,
  SiteSettings,
  Testimonial,
  UserSession,
} from './types';
import { isPdfProduct } from './utils/courseType';
import { AdminView } from './components/AdminView';
import { CartModal } from './components/CartModal';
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
import { PdfPreviewModal } from './components/PdfPreviewModal';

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

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [homeTabs, setHomeTabs] = useState<BrowseCategory[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] =
    useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [customDisplayName, setCustomDisplayName] = useState<string | null>(null);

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
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutPayload, setCheckoutPayload] = useState<CheckoutPayload | null>(null);
  const [previewCourse, setPreviewCourse] = useState<CourseItem | null>(null);

  const [localUser, setLocalUser] = useState<UserSession | null>(() =>
    readJsonStorage<UserSession | null>('fl_user', null)
  );
  const [enrolledIds, setEnrolledIds] = useState<string[]>(() =>
    readJsonStorage<string[]>('fl_enrolled', [])
  );
  const [cartIds, setCartIds] = useState<string[]>(() =>
    readJsonStorage<string[]>('fl_cart', [])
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
        name:
          customDisplayName?.trim() ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Student',
        photoUrl: firebaseUser.photoURL || undefined,
        role: isAdminUser(firebaseUser) ? 'admin' : 'student',
        joinedAt: 'Google Account',
      };
    }
    return localUser;
  }, [firebaseUser, localUser, customDisplayName]);

  const refreshCloudCatalog = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        fetchCourses(),
        fetchTabs(),
        fetchTestimonials(),
        fetchSiteSettings(),
        fetchPaymentSettings(),
      ]);
      if (results[0].status === 'fulfilled' && Array.isArray(results[0].value)) {
        setCourses(results[0].value);
      }
      if (results[1].status === 'fulfilled' && Array.isArray(results[1].value)) {
        setHomeTabs(results[1].value);
      }
      if (results[2].status === 'fulfilled' && Array.isArray(results[2].value)) {
        setTestimonials(results[2].value);
      }
      if (results[3].status === 'fulfilled' && results[3].value) {
        setSiteSettings(results[3].value);
      }
      if (results[4].status === 'fulfilled' && results[4].value) {
        setPaymentSettings(results[4].value);
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const syncUserEnrollmentsFromCloud = useCallback(async (uid: string): Promise<number | null> => {
    try {
      const cloudEnrolled = await fetchUserEnrollments(uid);
      setEnrolledIds(cloudEnrolled);
      try {
        localStorage.setItem('fl_enrolled', JSON.stringify(cloudEnrolled));
      } catch {
        // ignore storage errors
      }
      return cloudEnrolled.length;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('fl_testimonials');
    } catch {
      // ignore storage errors
    }
    testConnection();
    refreshCloudCatalog();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setCustomDisplayName(null);
      setAuthReady(true);
      if (u) {
        const syncedCount = await syncUserEnrollmentsFromCloud(u.uid);
        try {
          await upsertUserProfile(u, syncedCount ?? 0);
        } catch {
          // ignore non-critical profile sync error
        }
      }
    });
    return unsub;
  }, [refreshCloudCatalog, syncUserEnrollmentsFromCloud]);

  // Keep user's unlocked items synced with Firestore when returning to the tab/window
  useEffect(() => {
    if (!firebaseUser) return;
    const handleFocusSync = () => {
      if (document.visibilityState === 'visible') {
        void syncUserEnrollmentsFromCloud(firebaseUser.uid);
      }
    };
    window.addEventListener('focus', handleFocusSync);
    document.addEventListener('visibilitychange', handleFocusSync);
    return () => {
      window.removeEventListener('focus', handleFocusSync);
      document.removeEventListener('visibilitychange', handleFocusSync);
    };
  }, [firebaseUser, syncUserEnrollmentsFromCloud]);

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
    const brand = siteSettings.siteName?.trim();
    if (brand) {
      document.title = `${brand} — Courses, Sample Papers & PDFs`;
    }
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

  const cartCourses = useMemo(
    () =>
      cartIds
        .map((id) => courses.find((c) => c.id === id))
        .filter((c): c is CourseItem => Boolean(c)),
    [cartIds, courses]
  );

  const persistCart = (next: string[]) => {
    setCartIds(next);
    try {
      localStorage.setItem('fl_cart', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleCart = (course: CourseItem) => {
    if (enrolledIds.includes(course.id)) {
      showToast(isPdfProduct(course) ? 'Already purchased!' : 'Already enrolled!');
      return;
    }
    if (course.priceINR <= 0) {
      showToast('This item is free — no cart needed.');
      return;
    }
    if (cartIds.includes(course.id)) {
      persistCart(cartIds.filter((id) => id !== course.id));
      showToast('Removed from cart');
    } else {
      persistCart([...cartIds, course.id]);
      showToast('Added to cart!');
    }
  };

  const handleRemoveFromCart = (courseId: string) => {
    persistCart(cartIds.filter((id) => id !== courseId));
  };

  const handleClearCart = () => {
    persistCart([]);
    showToast('Cart cleared');
  };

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
    void refreshCloudCatalog();
    if (firebaseUser) {
      void syncUserEnrollmentsFromCloud(firebaseUser.uid);
    }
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
    showToast(`Welcome, ${u.displayName || u.email || 'Student'}!`);
  };

  const handleProfileUpdated = (newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    if (firebaseUser) {
      setCustomDisplayName(clean);
    } else if (localUser) {
      const updated = { ...localUser, name: clean };
      setLocalUser(updated);
      try {
        localStorage.setItem('fl_user', JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
    showToast('Profile name updated!');
  };

  const handleLogout = async () => {
    if (firebaseUser) {
      await signOutFirebase();
    }
    setCustomDisplayName(null);
    setLocalUser(null);
    setEnrolledIds([]);
    try {
      localStorage.removeItem('fl_user');
      localStorage.removeItem('fl_enrolled');
    } catch {
      // ignore
    }
    showToast('Signed out successfully');
  };

  const handleEnrollMany = async (courseIds: string[]) => {
    const expanded = new Set<string>();
    for (const rawId of courseIds) {
      if (!rawId) continue;
      expanded.add(rawId);
      const found = courses.find((c) => c.id === rawId);
      if (found?.isBundle && Array.isArray(found.bundleCourseIds)) {
        for (const subId of found.bundleCourseIds) {
          if (subId) expanded.add(subId);
        }
      }
    }
    const uniqueIds = Array.from(expanded);
    if (uniqueIds.length === 0) return;

    setEnrolledIds((prev) => {
      const updated = Array.from(new Set([...prev, ...uniqueIds]));
      try {
        localStorage.setItem('fl_enrolled', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    // Clear purchased items from cart
    setCartIds((prev) => {
      const purchasedSet = new Set(uniqueIds);
      const next = prev.filter((id) => !purchasedSet.has(id));
      try {
        localStorage.setItem('fl_cart', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (firebaseUser) {
      for (const cid of uniqueIds) {
        try {
          await saveUserEnrollment(firebaseUser.uid, cid);
        } catch {
          // ignore if starter course not seeded yet in Firestore
        }
      }
    }

    if (uniqueIds.length > 1) {
      showToast(`${uniqueIds.length} items unlocked & ready!`);
      return;
    }
    const matchedCourse = courses.find((c) => c.id === uniqueIds[0]);
    showToast(
      matchedCourse && isPdfProduct(matchedCourse)
        ? 'PDF purchased! Ready to download.'
        : 'Course unlocked! All modules are now open.'
    );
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
        // fall back to local session feedback
      }
    }
    setTestimonials((prev) => [review, ...prev]);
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

  if (loadingCatalog) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FFFDF5] text-[#111827] dark:bg-[#0E0F12] dark:text-[#F3F4F6]">
        <div className="sticky top-0 z-30 border-b border-amber-200/60 bg-white/90 backdrop-blur-md dark:border-[#2C2A22] dark:bg-[#141518]/90">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 animate-pulse rounded-lg bg-amber-200/70 dark:bg-[#25231C]" />
              <div className="h-4 w-28 animate-pulse rounded-md bg-amber-200/60 dark:bg-[#25231C]" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-10 w-10 animate-pulse rounded-xl bg-amber-100 dark:bg-[#25231C]" />
              <div className="h-10 w-10 animate-pulse rounded-xl bg-amber-200/70 dark:bg-[#25231C]" />
            </div>
          </div>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 pt-6 sm:px-6 sm:pt-8">
          <div className="space-y-4">
            <div className="h-7 w-28 animate-pulse rounded-lg bg-amber-200/60 dark:bg-[#20222A]" />
            <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[68px] animate-pulse rounded-2xl border border-amber-200/40 bg-white dark:border-[#2C2A22] dark:bg-[#17181D] sm:h-[74px]"
                />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-7 w-32 animate-pulse rounded-lg bg-amber-200/60 dark:bg-[#20222A]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl border border-amber-200/40 bg-white dark:border-[#2C2A22] dark:bg-[#17181D]"
                />
              ))}
            </div>
          </div>
        </main>
      </div>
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
        cartCount={cartCourses.length}
        onOpenDrawer={() => setDrawerOpen(true)}
        onNavigate={handleNavigate}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <main className="flex-1">
        {selectedCourse ? (
          <CourseDetailView
            course={selectedCourse}
            isEnrolled={enrolledIds.includes(selectedCourse.id)}
            isInCart={cartIds.includes(selectedCourse.id)}
            categories={homeTabs}
            allCourses={courses}
            siteSettings={siteSettings}
            enrolledIds={enrolledIds}
            user={activeUser}
            onBack={handleBackFromCourse}
            onBuyNow={(payload) => setCheckoutPayload(payload)}
            onToggleCart={handleToggleCart}
            onOpenCart={() => setCartOpen(true)}
            onOpenPreview={(c) => setPreviewCourse(c)}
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
            cartIds={cartIds}
            aboutText={siteSettings.aboutText}
            aboutImageUrl={siteSettings.aboutImageUrl}
            flashSale={siteSettings.flashSale}
            onNavigate={handleNavigate}
            onSelectCourse={handleSelectCourse}
            onToggleCart={handleToggleCart}
            onOpenPreview={(c) => setPreviewCourse(c)}
            onCopyCoupon={(code) => showToast(`Coupon ${code} copied!`)}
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
            cartIds={cartIds}
            quizScores={quizScores}
            onBack={() => handleNavigate('home')}
            onSelectCourse={handleSelectCourse}
            onToggleCart={handleToggleCart}
            onOpenPreview={(c) => setPreviewCourse(c)}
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
        siteName={siteSettings.siteName}
        courses={courses}
        enrolledIds={enrolledIds}
        onClose={() => setAuthOpen(false)}
        onLogin={handleLocalLogin}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
        onSelectCourse={(course) => {
          setAuthOpen(false);
          handleSelectCourse(course);
        }}
        onOpenAdmin={() => {
          setAuthOpen(false);
          openAdminRoute();
        }}
        onProfileUpdated={handleProfileUpdated}
      />

      <ReviewModal
        open={reviewOpen}
        siteName={siteSettings.siteName}
        defaultName={activeUser?.name || ''}
        onClose={() => setReviewOpen(false)}
        onSubmit={handleAddReview}
      />

      <CartModal
        open={cartOpen}
        items={cartCourses}
        enrolledIds={enrolledIds}
        categories={homeTabs}
        allCourses={courses}
        orderBump={siteSettings.orderBump}
        user={activeUser}
        onClose={() => setCartOpen(false)}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={handleClearCart}
        onProceedCheckout={(payload) => setCheckoutPayload(payload)}
      />

      <CheckoutModal
        payload={checkoutPayload}
        paymentSettings={paymentSettings}
        siteSettings={siteSettings}
        siteName={siteSettings.siteName}
        user={activeUser}
        demoMode={Boolean(isAdminUser(firebaseUser) && paymentSettings.adminDemoMode)}
        onDemoDone={() => showToast('Demo checkout completed — no real payment recorded.')}
        onOpenAuth={() => setAuthOpen(true)}
        onClose={() => setCheckoutPayload(null)}
        onConfirmEnroll={handleEnrollMany}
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

      <PdfPreviewModal
        course={previewCourse}
        isEnrolled={previewCourse ? enrolledIds.includes(previewCourse.id) : false}
        onClose={() => setPreviewCourse(null)}
        onBuyFull={(c) => {
          setCheckoutPayload({
            courses: [c],
            currency: 'INR',
            finalINR: c.priceINR,
            originalINR: c.priceINR,
            discountINR: 0,
            couponCode: null,
          });
        }}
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
