import { ExternalLink, Eye, ShoppingBag, X } from 'lucide-react';
import type { CourseItem } from '../types';
import { formatPrice } from '../utils/format';
import { parseGoogleDriveLinks } from '../utils/googleDrive';

interface PdfPreviewModalProps {
  course: CourseItem | null;
  isEnrolled: boolean;
  onClose: () => void;
  onBuyFull: (course: CourseItem) => void;
}

export function PdfPreviewModal({
  course,
  isEnrolled,
  onClose,
  onBuyFull,
}: PdfPreviewModalProps) {
  if (!course || !course.previewPdfUrl) return null;

  const links = parseGoogleDriveLinks(course.previewPdfUrl);
  const embedUrl =
    links?.isDrive && links.fileId
      ? `https://drive.google.com/file/d/${links.fileId}/preview`
      : links?.viewUrl || course.previewPdfUrl;
  const openUrl = links?.viewUrl || course.previewPdfUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Free Preview: ${course.title}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="animate-fade-in fixed inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <div className="animate-sheet-up relative z-10 flex h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-2xl dark:border-[#2C2A22] dark:bg-[#141518] sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/70 px-4 py-3 dark:border-[#2C2A22] dark:bg-[#1B1914] sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
              <Eye className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Free Sample Preview
              </p>
              <h2 className="truncate text-sm font-extrabold text-[#111827] dark:text-white">
                {course.title}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-50 dark:border-amber-500/30 dark:bg-[#12141A] dark:text-amber-200 sm:inline-flex"
            >
              <ExternalLink className="h-3 w-3" />
              Open Full Tab
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-gray-600 transition-colors hover:bg-gray-100 dark:bg-[#23252E] dark:text-gray-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Embedded Sample Viewer */}
        <div className="relative flex-1 bg-gray-100 dark:bg-[#0E0F12]">
          <iframe
            title={`Sample preview for ${course.title}`}
            src={embedUrl}
            className="h-full w-full border-0"
            allow="autoplay"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
        </div>

        {/* Bottom CTA Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-100 bg-white px-4 py-3 dark:border-[#2C2A22] dark:bg-[#141518] sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {isEnrolled ? 'You already own the complete PDF.' : 'Like the sample pages?'}
            </p>
            {!isEnrolled && course.priceINR > 0 && (
              <p className="text-sm font-extrabold tabular-nums text-[#111827] dark:text-white">
                Full PDF: {formatPrice(course.priceINR)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-[#343846] dark:text-gray-200 sm:hidden"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
            {!isEnrolled && course.priceINR > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBuyFull(course);
                }}
                className="btn-yellow inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Buy Full PDF · {formatPrice(course.priceINR)}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="h-10 cursor-pointer rounded-xl bg-[#111827] px-5 text-xs font-bold text-white hover:bg-gray-800 dark:bg-amber-400 dark:text-[#111827]"
              >
                Close Preview
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
