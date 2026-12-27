/**
 * What the dropzone works out about a file: its kind, its extension, whether `accept` takes it,
 * its size and the time left in words. No Alpine, no page. Moved out of dropzone.ts so the React
 * and Vue packages read a file with this same code.
 */

export type DropzoneStatus = 'idle' | 'uploading' | 'success' | 'error';

export type DropzoneKind = 'image' | 'video' | 'audio' | 'pdf' | 'archive' | 'text' | 'file';

export type UploadResult = {
  uuid?: string;
  filename?: string;
  path?: string;
  size?: number;
  mime?: string;
  [key: string]: any;
};

export type DropzoneItem = {
  uuid: string;
  key: string;
  kind: DropzoneKind;
  type: 'image' | 'file';
  url: string | null;
  name: string;
  bytes: number;
  size: string;
  extension: string;
  progress: number;
  status: DropzoneStatus;
  error: string | null;
  server: UploadResult | null;
  remaining: string;
};

export function uid(): string {
  const c = globalThis.crypto as any;
  if (c?.randomUUID) return c.randomUUID();

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const r = (Math.random() * 16) | 0;
    const v = char === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);

  return `${value >= 100 || i === 0 ? Math.round(value) : Math.round(value * 10) / 10} ${units[i]}`;
}

export function formatDuration(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${Math.round(seconds % 60)}s`;

  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function getExtension(name: string): string {
  const parts = name.split('.');
  if (parts.length < 2) return '';

  return (parts.pop() || '').trim().slice(0, 5).toUpperCase();
}

const EXTENSION_MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', heic: 'image/heic',
  heif: 'image/heif', bmp: 'image/bmp', ico: 'image/x-icon', tif: 'image/tiff', tiff: 'image/tiff',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', avi: 'video/x-msvideo', mkv: 'video/x-matroska',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac',
  pdf: 'application/pdf', csv: 'text/csv', txt: 'text/plain', md: 'text/markdown',
  json: 'application/json', xml: 'application/xml',
  zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
  gz: 'application/gzip', tar: 'application/x-tar',
};

const ARCHIVE_EXTENSIONS = ['zip', 'rar', '7z', 'gz', 'tar', 'bz2', 'xz'];

export function mimeOf(file: File): string {
  const type = (file.type || '').toLowerCase();
  if (type) return type;

  const ext = (file.name.split('.').pop() || '').toLowerCase();

  return EXTENSION_MIME[ext] || '';
}

export function detectKind(file: File): DropzoneKind {
  const mime = mimeOf(file);
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  if (ARCHIVE_EXTENSIONS.includes(ext)) return 'archive';
  if (mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml') return 'text';

  return 'file';
}

/**
 * Accept check supporting `image/*`, `application/pdf`, `.png` and any
 * comma separated combination of those. Files reported without a MIME type
 * (common for `.heic`, `.md`, …) fall back to an extension lookup.
 */
export function matchesAccept(file: File, accept: string): boolean {
  if (!accept || accept === '*' || accept === '*/*') return true;

  const rules = accept.split(',').map((rule) => rule.trim().toLowerCase()).filter(Boolean);
  if (rules.length === 0) return true;

  const mime = mimeOf(file);
  const name = file.name.toLowerCase();

  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));

    return mime === rule;
  });
}

export function plain<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return value;
  }
}
