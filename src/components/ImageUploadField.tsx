import { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2, Upload } from 'lucide-react';
import { compressImageFile } from '../utils/imageUpload';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  aspect?: 'video' | 'square' | 'portrait';
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
  helperText?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  aspect = 'video',
  maxWidth = 760,
  maxHeight = 460,
  maxBytes = 110_000,
  helperText,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [sizeKB, setSizeKB] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showUrlBox, setShowUrlBox] = useState(false);

  const previewUrl =
    value && value.startsWith('/src/assets/')
      ? `${import.meta.env.BASE_URL}${value.slice(1)}`
      : value;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setError(null);
    try {
      const result = await compressImageFile(file, {
        maxWidth,
        maxHeight,
        maxBytes,
      });
      setSizeKB(result.sizeKB);
      onChange(result.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-gray-700 dark:text-gray-200">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlBox((s) => !s)}
          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline dark:text-amber-400"
        >
          <Link2 className="h-3 w-3" />
          {showUrlBox ? 'Hide URL input' : 'Or paste URL'}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {previewUrl ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/35 p-3 dark:border-[#2C2A22] dark:bg-[#141518] sm:flex-row sm:items-center">
          <div
            className={`relative shrink-0 overflow-hidden rounded-xl border border-amber-200/60 bg-white dark:border-[#2C2A22] dark:bg-[#1B1D24] ${
              aspect === 'square'
                ? 'h-20 w-20'
                : aspect === 'portrait'
                ? 'aspect-[3/4] w-28 sm:w-32'
                : 'aspect-[16/9] w-full sm:w-40'
            }`}
          >
            <img
              src={previewUrl}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="text-xs text-gray-600 dark:text-gray-400">
              {sizeKB !== null
                ? `Uploaded & optimized (${sizeKB} KB)`
                : value.startsWith('data:image/')
                ? 'Saved uploaded image'
                : 'External image link'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-500/40 dark:bg-[#1D1C16] dark:text-amber-200"
              >
                <Upload className="h-3.5 w-3.5" />
                {busy ? 'Optimizing…' : 'Change Photo'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSizeKB(null);
                  setError(null);
                  onChange('');
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:bg-[#1D1517] dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-amber-300/90 bg-amber-50/40 px-4 py-5 text-center transition-colors hover:border-amber-500 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-500/35 dark:bg-amber-500/5 dark:hover:border-amber-400"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <ImagePlus className="h-5 w-5" />
          </span>
          <span className="text-xs font-bold text-[#111827] dark:text-white">
            {busy ? 'Compressing & preparing photo…' : 'Tap to Upload Image from Phone / PC'}
          </span>
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            {helperText || 'JPG, PNG, or WebP · Auto-compressed for fast loading'}
          </span>
        </button>
      )}

      {showUrlBox && (
        <input
          type="text"
          value={value.startsWith('data:image/') ? '' : value}
          onChange={(e) => {
            setSizeKB(null);
            setError(null);
            onChange(e.target.value);
          }}
          placeholder="https://example.com/cover.jpg"
          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-[#111827] focus:border-amber-500 focus:outline-none dark:border-[#343846] dark:bg-[#12141A] dark:text-white"
        />
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
