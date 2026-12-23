import type { CourseItem } from '../types';

/**
 * Detects whether a catalog item represents a downloadable PDF / Sample Paper / eBook
 * rather than a live/recorded batch course, so UI wording reads "Purchased" / "PDF Ready"
 * instead of "Enrolled".
 */
export function isPdfProduct(course: Pick<CourseItem, 'category' | 'categoryLabel' | 'pdfUrl' | 'title'>): boolean {
  if (course.category === 'suggestion-pdf') return true;
  if (course.pdfUrl && course.pdfUrl.trim().length > 0) return true;
  return /pdf|sample[-_ ]?paper|notes|ebook|e-book|suggestion|book/i.test(
    `${course.category} ${course.categoryLabel} ${course.title}`
  );
}
