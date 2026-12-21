import { ArrowUp } from 'lucide-react';
import type { LegalDocKey } from '../types';

interface FooterProps {
  siteName: string;
  onOpenLegal: (doc: LegalDocKey) => void;
  onOpenAdmin: () => void;
}

export function Footer({ siteName, onOpenLegal, onOpenAdmin }: FooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-10 border-t border-amber-200/60 bg-white dark:border-[#2C2A22] dark:bg-[#141518]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#111827] dark:text-white">
              {siteName}
            </h2>

            <div className="mt-4">
              <p className="text-sm font-bold text-[#111827] dark:text-gray-100">Legal</p>
              <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="cursor-pointer transition-colors hover:text-amber-600 dark:hover:text-amber-400"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="cursor-pointer transition-colors hover:text-amber-600 dark:hover:text-amber-400"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('refund')}
                    className="cursor-pointer transition-colors hover:text-amber-600 dark:hover:text-amber-400"
                  >
                    Refunds &amp; Cancellation Policy
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-amber-100 pt-6 dark:border-[#2C2A22]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
            <span>
              © {new Date().getFullYear()} {siteName}. All rights reserved.
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="cursor-pointer font-semibold text-gray-500 transition-colors hover:text-amber-600 dark:text-gray-400 dark:hover:text-amber-400"
            >
              Admin
            </button>
          </div>
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll to top"
            className="btn-yellow flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
