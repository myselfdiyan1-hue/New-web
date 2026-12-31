import { useState } from 'react';
import {
  BookOpen,
  FileText,
  GraduationCap,
  Headphones,
  Layers,
  MessageCircle,
  Mic,
  PlayCircle,
} from 'lucide-react';
import type { CourseItem } from '../types';

interface CourseThumbnailProps {
  item: CourseItem;
  className?: string;
}

const VARIANT_STYLES: Record<
  Exclude<CourseItem['thumbnailType'], 'photo'>,
  { bg: string; icon: typeof BookOpen; accentText: string; tagBg: string }
> = {
  class8: {
    bg: 'from-[#0F172A] via-[#1E3A5F] to-[#1D4ED8]',
    icon: BookOpen,
    accentText: 'text-sky-200',
    tagBg: 'bg-white/15 text-white',
  },
  class9: {
    bg: 'from-[#1E1B4B] via-[#312E81] to-[#4338CA]',
    icon: GraduationCap,
    accentText: 'text-indigo-200',
    tagBg: 'bg-white/15 text-white',
  },
  'class10-full': {
    bg: 'from-[#0B1F2E] via-[#11425B] to-[#0284C7]',
    icon: GraduationCap,
    accentText: 'text-cyan-100',
    tagBg: 'bg-white/15 text-white',
  },
  whatsapp: {
    bg: 'from-[#064E3B] via-[#047857] to-[#10B981]',
    icon: MessageCircle,
    accentText: 'text-emerald-100',
    tagBg: 'bg-white/20 text-white',
  },
  spoken: {
    bg: 'from-[#1E293B] via-[#1D4ED8] to-[#2563EB]',
    icon: Mic,
    accentText: 'text-blue-100',
    tagBg: 'bg-white/20 text-white',
  },
  'free-classes': {
    bg: 'from-[#172554] via-[#1E40AF] to-[#3B82F6]',
    icon: PlayCircle,
    accentText: 'text-blue-100',
    tagBg: 'bg-white/20 text-white',
  },
  'study-materials': {
    bg: 'from-[#7C2D12] via-[#C2410C] to-[#EA580C]',
    icon: FileText,
    accentText: 'text-orange-100',
    tagBg: 'bg-white/20 text-white',
  },
  'question-paper': {
    bg: 'from-[#3B0764] via-[#6D28D9] to-[#7C3AED]',
    icon: FileText,
    accentText: 'text-violet-100',
    tagBg: 'bg-white/20 text-white',
  },
  helpline: {
    bg: 'from-[#0F172A] via-[#1E293B] to-[#334155]',
    icon: Headphones,
    accentText: 'text-slate-200',
    tagBg: 'bg-white/15 text-white',
  },
};

export function CourseThumbnail({ item, className = '' }: CourseThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [isPortraitImg, setIsPortraitImg] = useState(false);

  if (item.thumbnailType === 'photo' && item.thumbnailUrl && !imgFailed) {
    const resolvedUrl = item.thumbnailUrl.startsWith('/src/assets/')
      ? `${import.meta.env.BASE_URL}${item.thumbnailUrl.slice(1)}`
      : item.thumbnailUrl;
    return (
      <div className={`relative overflow-hidden bg-slate-200 dark:bg-slate-800 ${className}`}>
        {isPortraitImg && (
          <img
            src={resolvedUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-md"
          />
        )}
        <img
          src={resolvedUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalHeight > img.naturalWidth) {
              setIsPortraitImg(true);
            } else {
              setIsPortraitImg(false);
            }
          }}
          className={`relative h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
            isPortraitImg ? 'object-contain py-1 drop-shadow-md' : 'object-cover'
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
        {item.isBundle && (
          <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg bg-[#111827]/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300 shadow-sm ring-1 ring-amber-400/50 backdrop-blur-xs">
            <Layers className="h-3 w-3" />
            Bundle
          </span>
        )}
      </div>
    );
  }

  const variantKey = item.thumbnailType === 'photo' ? 'class10-full' : item.thumbnailType;
  const style = VARIANT_STYLES[variantKey];
  const Icon = style.icon;

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br p-5 text-white ${style.bg} ${className}`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-black/15 blur-xl" />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {item.isBundle && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#111827]">
              <Layers className="h-2.5 w-2.5" />
              Bundle
            </span>
          )}
          <span className={`truncate text-[11px] font-semibold tracking-wide ${style.accentText}`}>
            {item.thumbnailEyebrow || item.categoryLabel}
          </span>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>

      <div className="relative z-10">
        <p className="text-lg font-extrabold leading-tight tracking-tight text-white sm:text-xl">
          {item.thumbnailBadge || item.title}
        </p>
        <p className={`mt-1 text-xs font-medium ${style.accentText}`}>
          Friendly Learning
        </p>
      </div>
    </div>
  );
}
