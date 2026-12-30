import { ExternalLink, Eye, ShoppingBag, X } from 'lucide-react';
import type { CourseItem } from '../types';
import { formatPrice } from '../utils/format';
import { parseGoogleDriveLinks } from '../utils/googleDrive';

interface PdfPreviewModalProps {
  course: CourseItem | null;
  isEnrolled: boolean;
  onClose: () => void;
  onBuyFull?: (course: CourseItem) => void;
}

export function PdfPreviewModal({
  course,
  isEnrolled,
  onClose,
  onBuyFull,
}: PdfPreviewModalProps) {
  if (!course || !course.previewPdfUrl) return null;

  const links = parseGoogleDriveLinks(course.previewPdfUrl);
  if (!links) return null;

  const embedUrl =
    links.isDrive && links.fileId
      ? `https://drive.google.com/file/d/${encodeURIComponent(links.fileId)}/preview`
      : links.viewUrl;

  const showBuyButton = !isEnrolled && course.priceINR > 0 && Boolean(onBuyFull);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Free Preview: ${course.title}`}
    >
      <button
        type="button"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        aria-label="Close preview"
      />

      <div className="animate-sheet-up relative z-10 flex h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#16181F] sm:h-[85vh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-amber-200/70 bg-gradient-to-r from-[#1C212B] via-[#151821] to-[#0D1017] px-4 py-3.5 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#111827]">
              <Eye className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Free Sample Preview
              </p>
              <h2 className="truncate text-sm font-extrabold text-white sm:text-base">
                {course.title}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href={links.viewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-xl border border-amber-400/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-white/20 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Embedded Viewer */}
        <div className="relative flex-1 bg-slate-100 dark:bg-[#0D1017]">
          <iframe
            src={embedUrl}
            title={`Free sample preview of ${course.title}`}
            className="h-full w-full border-0"
            allow="autoplay"
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          />
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-amber-200/70 bg-white px-4 py-3 dark:border-[#2C2A22] dark:bg-[#16181F] sm:px-5">
          <a
            href={links.viewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-[#343026] dark:bg-[#23211A] dark:text-amber-200"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open in New Tab
          </a>

          {showBuyButton && onBuyFull ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onBuyFull(course);
              }}
              className="btn-yellow inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-xs font-extrabold sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              Buy Full PDF · {formatPrice(course.priceINR)}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl bg-[#111827] px-4 py-2 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#111827]"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
