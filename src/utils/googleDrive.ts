export interface DriveLinks {
  downloadUrl: string;
  viewUrl: string;
  isDrive: boolean;
  fileId: string | null;
}

/**
 * Safely parses a Google Drive or direct HTTPS PDF URL into direct download and preview URLs.
 * Blocks non-http(s) schemes such as javascript: or data:.
 */
export function parseGoogleDriveLinks(rawUrl?: string | null): DriveLinks | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;

  const filePathMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  const queryIdMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  const driveHost = /^https?:\/\/(drive|docs)\.google\.com\//i.test(trimmed);

  const fileId = driveHost ? filePathMatch?.[1] || queryIdMatch?.[1] || null : null;

  if (fileId) {
    return {
      downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
      viewUrl: `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
      isDrive: true,
      fileId,
    };
  }

  return {
    downloadUrl: trimmed,
    viewUrl: trimmed,
    isDrive: driveHost,
    fileId: null,
  };
}

export function isSafeHttpUrl(rawUrl?: string | null): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
