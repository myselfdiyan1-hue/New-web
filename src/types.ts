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

export interface BrowseCategory {
  id: string;
  label: string;
  drawerLabel: string;
  icon: CategoryIconName;
  description: string;
  imageUrl?: string;
  order?: number;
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
  priceINR: number;
  isNew?: boolean;
  featured?: boolean;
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
}

export interface CouponRule {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  label: string;
  active?: boolean;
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
}

export type LegalDocKey = 'terms' | 'privacy' | 'refund';
