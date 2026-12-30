export type BuiltInCategoryId =
  | 'home'
  | 'paid-courses'
  | 'whatsapp-group'
  | 'suggestion-pdf'
  | 'grammar-course'
  | 'spoken-english'
  | 'study-habit'
  | 'free-classes'
  | 'mock-test'
  | 'helpline';

export type CategoryId = BuiltInCategoryId | (string & {});

export type CurrencyCode = 'INR' | 'BDT' | 'USD';

export type CategoryIconName =
  | 'book'
  | 'message'
  | 'file'
  | 'graduation'
  | 'mic'
  | 'brain'
  | 'video'
  | 'clipboard'
  | 'headphones';

export interface TabSubSection {
  id: string;
  label: string;
  badgeTop?: string;
  badgeBottom?: string;
  icon?: CategoryIconName;
  imageUrl?: string;
}

export interface BrowseCategory {
  id: string;
  label: string;
  drawerLabel: string;
  icon: CategoryIconName;
  description: string;
  imageUrl?: string;
  order?: number;
  subSections?: TabSubSection[];
}

export interface CourseModule {
  id: string;
  title: string;
  subtitle: string;
  publishedAt: string;
  locked: boolean;
  type: 'whatsapp' | 'contact' | 'folder' | 'announcement' | 'pdf' | 'video';
  stats?: string;
  accent?: 'emerald' | 'blue' | 'pink' | 'amber';
  detailContent?: string;
}

export type ThumbnailVariant =
  | 'photo'
  | 'class8'
  | 'class9'
  | 'class10-full'
  | 'whatsapp'
  | 'spoken'
  | 'free-classes'
  | 'study-materials'
  | 'question-paper'
  | 'helpline';

export interface CourseItem {
  id: string;
  title: string;
  shortDesc: string;
  fullDescription: string[];
  category: string;
  categoryLabel: string;
  subSectionId?: string;
  priceINR: number;
  originalPriceINR?: number;
  isNew?: boolean;
  featured?: boolean;
  isBundle?: boolean;
  bundleCourseIds?: string[];
  teacher?: string;
  validity?: string;
  mode?: string;
  thumbnailType: ThumbnailVariant;
  thumbnailUrl?: string;
  thumbnailEyebrow?: string;
  thumbnailBadge?: string;
  actionLabel?: string;
  modules: CourseModule[];
  whatsappUrl?: string;
  pdfUrl?: string;
  previewPdfUrl?: string;
  orderBumpText?: string;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorId?: string;
}

export interface MockQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MockTestItem {
  id: string;
  title: string;
  category: 'Class 10' | 'Class 12' | 'Grammar';
  durationMinutes: number;
  totalMarks: number;
  questions: MockQuestion[];
}

export interface UserSession {
  identifier: string;
  name: string;
  joinedAt: string;
  uid?: string;
  email?: string;
  photoUrl?: string;
  role?: 'student' | 'admin';
}

export interface CouponRule {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  label: string;
  active?: boolean;
  /** '' or 'all' = all sections, '__all_pdfs__' = all PDFs & sample papers, or a specific tab/category ID */
  targetCategory?: string;
  /** Minimum number of qualifying paid items required in the order/cart (default 1) */
  minItems?: number;
  /** Max times a single user can redeem this coupon (0 or undefined = unlimited) */
  maxUsesPerUser?: number;
  /** Max total redemptions across all users (0 or undefined = unlimited) */
  maxTotalUses?: number;
  /** Total times this coupon has been redeemed */
  usedCount?: number;
}

export interface CheckoutPayload {
  courses: CourseItem[];
  currency: CurrencyCode;
  finalINR: number;
  originalINR?: number;
  discountINR?: number;
  couponCode: string | null;
}

export type HelplineCardIcon =
  | 'whatsapp'
  | 'telegram'
  | 'email'
  | 'phone'
  | 'support'
  | 'globe';

export interface HelplineCard {
  id: string;
  label: string;
  subtitle?: string;
  url: string;
  logoUrl?: string;
  icon?: HelplineCardIcon;
}

export interface FlashSaleSettings {
  enabled: boolean;
  title: string;
  subtitle?: string;
  badgeText?: string;
  couponCode?: string;
  targetTabId?: string;
  examName?: string;
  examDateIso?: string;
  saleEndsAtIso?: string;
  ctaLabel?: string;
}

export interface OrderBumpSettings {
  enabled: boolean;
  courseId: string;
  headline: string;
  bumpPriceINR?: number;
}

export interface SiteSettings {
  siteName: string;
  logoUrl: string;
  aboutImageUrl?: string;
  aboutText: string;
  whatsappGroupUrl: string;
  helplinePrimary: string;
  helplineSecondary: string;
  helplineTertiary: string;
  contactWhatsapp?: string;
  contactEmail?: string;
  contactTelegramUrl?: string;
  helplineCards?: HelplineCard[];
  flashSale?: FlashSaleSettings;
  orderBump?: OrderBumpSettings;
}

export type QrTheme = 'amber' | 'obsidian' | 'emerald' | 'indigo' | 'crimson' | 'sunset';
export type QrStyle = 'squares' | 'rounded' | 'dots';

export interface PaymentSettings {
  upiId: string;
  payeeName: string;
  supportMobile: string;
  qrTheme: QrTheme;
  qrStyle: QrStyle;
  qrLogoUrl: string;
  autoVerifyEnabled: boolean;
  verifyEndpointUrl: string;
  successTickColor?: string;
  adminDemoMode?: boolean;
}

export interface AdminPaymentSecrets {
  gmailUser: string;
  gmailAppPassword: string;
}

export type OrderStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentOrder {
  id: string;
  orderRef?: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseTitle: string;
  courseIds?: string[];
  courseTitles?: string[];
  amountINR: number;
  currency: CurrencyCode;
  couponCode?: string;
  utr: string;
  payerNote?: string;
  screenshotUrl?: string;
  status: OrderStatus;
  verifyMessage?: string;
  createdAtLabel: string;
  updatedAtLabel?: string;
  createdAtMs?: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoUrl?: string;
  role: 'student' | 'admin';
  enrolledCount: number;
  joinedAtLabel: string;
  lastLoginLabel: string;
}

export type LegalDocKey = 'terms' | 'privacy' | 'refund';
