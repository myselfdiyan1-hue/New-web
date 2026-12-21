import { useEffect, useState } from 'react';

interface BrandLogoProps {
  siteName?: string;
  logoUrl?: string;
  compact?: boolean;
  onClick?: () => void;
}

export function BrandLogo({
  siteName = 'Friendly Learning',
  logoUrl = '',
  compact = false,
  onClick,
}: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const trimmedName = siteName.trim() || 'Friendly Learning';
  const words = trimmedName.split(/\s+/);
  const firstPart = words.length > 1 ? words.slice(0, -1).join(' ') : trimmedName;
  const lastPart = words.length > 1 ? words[words.length - 1] : '';

  const showImage = Boolean(logoUrl.trim()) && !imgError;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      aria-label={`${trimmedName} Home`}
    >
      {showImage ? (
        <img
          src={logoUrl.trim()}
          alt={`${trimmedName} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-8 w-8 rounded-lg object-cover shadow-sm transition-transform duration-200 group-hover:scale-105"
        />
      ) : (
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-yellow-500 text-[#111827] shadow-sm shadow-amber-500/30 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 6.5C4 5.67 4.67 5 5.5 5H10C11.1 5 12 5.9 12 7V19C11.3 18.35 10.4 18 9.4 18H5.5C4.67 18 4 17.33 4 16.5V6.5Z"
              fill="currentColor"
              fillOpacity="0.95"
            />
            <path
              d="M20 6.5C20 5.67 19.33 5 18.5 5H14C12.9 5 12 5.9 12 7V19C12.7 18.35 13.6 18 14.6 18H18.5C19.33 18 20 17.33 20 16.5V6.5Z"
              fill="currentColor"
              fillOpacity="0.6"
            />
          </svg>
        </span>
      )}
      <span
        className={`font-extrabold tracking-tight text-[#111827] dark:text-white ${
          compact ? 'text-[15px]' : 'text-[16px] sm:text-[17px]'
        }`}
      >
        {firstPart}
        {lastPart && (
          <>
            {' '}
            <span className="text-amber-600 dark:text-amber-400">{lastPart}</span>
          </>
        )}
      </span>
    </button>
  );
}
