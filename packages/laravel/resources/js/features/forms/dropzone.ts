import {
  detectKind,
  formatDuration,
  formatFileSize,
  getExtension,
  matchesAccept,
  plain,
  uid,
  type DropzoneItem,
  type UploadResult,
} from './dropzone/files';
import { fromRoot } from '../../shared/from-root';

export type { DropzoneItem, DropzoneKind, DropzoneStatus, UploadResult } from './dropzone/files';

export type DropzoneRejection = {
  id: string;
  name: string;
  message: string;
};

export type DropzoneOptions = {
  accept?: string;
  maxSizeBytes?: number;
  /** The limit in MB, as the page wrote it. */
  maxSizeText?: string | null;
  maxFiles?: number | null;
  multiple?: boolean;
  chunkSize?: number;
  uploadUrl?: string | null;
  uploadHeaders?: Record<string, string>;
  name?: string | null;
  invalid?: boolean;
  wireModel?: string | null;
  wireModelLive?: boolean;
  /** Without an address, the files go to `wireModel` through Livewire's own upload (WithFileUploads). */
  wireUploads?: boolean;
  previewEnabled?: boolean;
  removable?: boolean;
  disabled?: boolean;
  concurrency?: number;
  autoUpload?: boolean;
  notify?: boolean;
  maxRetries?: number;
  compactAt?: number | null;
};

const defaultOptions: Required<DropzoneOptions> = {
  accept: 'image/*',
  maxSizeBytes: 10 * 1024 * 1024,
  maxSizeText: null,
  maxFiles: null,
  multiple: false,
  chunkSize: 1024 * 1024,
  uploadUrl: null,
  uploadHeaders: {},
  name: null,
  invalid: false,
  wireModel: null,
  wireModelLive: false,
  wireUploads: false,
  previewEnabled: true,
  removable: true,
  disabled: false,
  concurrency: 2,
  autoUpload: true,
  notify: false,
  maxRetries: 2,
  compactAt: null,
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Translate a key, falling back to the provided default when the bundle has no
 * entry for it. Placeholders use the `{name}` syntax.
 */
function t(key: string, fallback: string, params?: Record<string, string>): string {
  const store = (window as any).NeuraKitTranslations;

  if (store?.translations?.[key]) {
    return store.t(key, params ?? {});
  }

  const global = (window as any).t;
  if (typeof global === 'function') {
    try {
      const value = global(key, params ?? {});
      if (value && value !== key) return value;
    } catch {
      // ignore
    }
  }

  let out = fallback;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      out = out.split(`{${name}}`).join(value);
    }
  }

  return out;
}

class UploadError extends Error {
  constructor(message: string, readonly status = 0, readonly retryable = true) {
    super(message);
    this.name = 'UploadError';
  }
}

function abortError(): UploadError {
  return new UploadError(t('uploadCancelled', 'Upload cancelled'), 0, false);
}

const STATUS_MESSAGES: Record<number, [string, string]> = {
  400: ['badRequest', 'Bad request'],
  401: ['unauthorized', 'Unauthorized'],
  403: ['forbidden', 'Forbidden'],
  404: ['notFound', 'Not found'],
  413: ['fileTooLarge', 'File too large'],
  419: ['sessionExpired', 'Session expired, please reload the page'],
  422: ['invalidData', 'Invalid data'],
  429: ['tooManyRequests', 'Too many requests'],
  500: ['serverError', 'Server error'],
  502: ['badGateway', 'Bad gateway'],
  503: ['serviceUnavailable', 'Service unavailable'],
  504: ['gatewayTimeout', 'Gateway timeout'],
};

function extractErrorMessage(responseText: string, status: number): string {
  try {
    const json = JSON.parse(responseText);
    if (json.message) return String(json.message);
    if (json.error) return String(json.error);
    if (json.errors && typeof json.errors === 'object') {
      const first = Object.values(json.errors)[0];
      return String(Array.isArray(first) ? first[0] : first);
    }
  } catch {
    // not json
  }

  const text = (responseText || '').trim();

  if (text && !text.startsWith('<') && text.length < 240) return text;

  if (text.startsWith('<')) {
    const title = text.match(/<title>(.*?)<\/title>/i)?.[1];
    if (title) return title.trim();
  }

  const known = STATUS_MESSAGES[status];
  if (known) return t(known[0], known[1]);

  return t('uploadError', 'Upload error ({code})', { code: String(status) });
}

function isRetryableStatus(status: number): boolean {
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

type ChunkOptions = {
  chunkSize: number;
  uploadUrl: string;
  headers: Record<string, string>;
  field?: string | null;
  signal: AbortSignal;
  maxRetries: number;
  onProgress: (loadedBytes: number) => void;
};

function sendChunk(body: FormData, options: ChunkOptions, onLoaded: (bytes: number) => void): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();

    xhr.open('POST', options.uploadUrl, true);
    xhr.responseType = 'text';

    for (const [key, value] of Object.entries(options.headers || {})) {
      try {
        xhr.setRequestHeader(key, value);
      } catch {
        // invalid header, skip
      }
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onLoaded(event.loaded);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({ success: true });
        }
        return;
      }

      reject(new UploadError(
        extractErrorMessage(xhr.responseText, xhr.status),
        xhr.status,
        isRetryableStatus(xhr.status),
      ));
    };

    xhr.onerror = () => reject(new UploadError(t('networkError', 'Network error - Unable to connect to server')));
    xhr.onabort = () => reject(abortError());
    xhr.onloadend = () => options.signal.removeEventListener('abort', onAbort);

    options.signal.addEventListener('abort', onAbort, { once: true });
    xhr.send(body);
  });
}

/**
 * Upload a file as a sequence of chunks, retrying transient failures only.
 * Progress is reported in bytes so the caller can derive speed and ETA.
 */
async function uploadInChunks(file: File, options: ChunkOptions): Promise<UploadResult> {
  const chunkSize = Math.max(1, options.chunkSize);
  const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize));
  const fileUuid = uid();

  let lastResponse: any = null;
  let uploaded = 0;

  for (let index = 0; index < totalChunks; index++) {
    if (options.signal.aborted) throw abortError();

    const start = index * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const base = uploaded;

    const body = new FormData();
    body.append('chunk', file.slice(start, end), file.name);
    body.append('fileName', file.name);
    body.append('fileSize', String(file.size));
    body.append('chunkIndex', String(index));
    body.append('totalChunks', String(totalChunks));
    body.append('uuid', fileUuid);
    if (options.field) body.append('field', options.field);

    let attempt = 0;

    for (;;) {
      try {
        lastResponse = await sendChunk(body, options, (loaded) => {
          options.onProgress(Math.min(file.size, base + loaded));
        });

        uploaded = end;
        options.onProgress(uploaded);
        break;
      } catch (error: any) {
        if (options.signal.aborted) throw abortError();

        const retryable = error instanceof UploadError ? error.retryable : true;
        if (!retryable || ++attempt > options.maxRetries) throw error;

        options.onProgress(base);
        await delay(Math.min(4000, 300 * 2 ** (attempt - 1)) + Math.random() * 200, options.signal);
      }
    }
  }

  if (lastResponse?.data && typeof lastResponse.data === 'object') return lastResponse.data;

  return lastResponse ?? { success: true };
}

/** Send a file through Livewire's upload, which adds it to the property. Resolves with its temporary name. */
function uploadToLivewire(wire: any, property: string, file: File, options: Pick<ChunkOptions, 'signal' | 'onProgress'>): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(abortError()), { once: true });

    wire.upload(
      property,
      file,
      (tmpFilename: string) => {
        // Cancelled on its way: Livewire has added it all the same.
        if (options.signal.aborted) wire.removeUpload(property, tmpFilename);
        resolve({ filename: file.name, tmpFilename });
      },
      () => reject(new UploadError(t('uploadFailed', 'Upload failed'), 0, false)),
      (event: any) => options.onProgress((file.size * (event?.detail?.progress ?? 0)) / 100),
    );
  });
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function neuraDropzone(options: DropzoneOptions = {}) {
  const config = { ...defaultOptions, ...options };
  config.maxSizeText ??= String(Number((config.maxSizeBytes / 1024 / 1024).toPrecision(4)));

  const component = {
    // Public state
    previews: [] as DropzoneItem[],
    rejections: [] as DropzoneRejection[],
    announcement: '',
    serverInvalid: config.invalid,

    // Configuration (exposed so custom markup can read it)
    accept: config.accept,
    maxSize: config.maxSizeBytes,
    maxFiles: config.maxFiles,
    multiple: config.multiple,
    maxSizeText: config.maxSizeText,
    chunkSize: config.chunkSize,
    uploadUrl: config.uploadUrl,
    uploadHeaders: config.uploadHeaders,
    fieldName: config.name,
    wireModel: config.wireModel,
    wireModelLive: config.wireModelLive,
    wireUploads: config.wireUploads && !config.uploadUrl && Boolean(config.wireModel),
    previewEnabled: config.previewEnabled,
    removable: config.removable,
    disabled: config.disabled,
    autoUpload: config.autoUpload,
    notify: config.notify,
    concurrency: Math.max(1, config.concurrency || 1),
    maxRetries: Math.max(0, config.maxRetries),
    compactAt: config.compactAt,

    // Internals
    _files: new Map<string, File>(),
    _controllers: new Map<string, AbortController>(),
    _queue: [] as string[],
    _running: 0,
    _dragDepth: 0,
    _observer: null as MutationObserver | null,
    _edgeObserver: null as ResizeObserver | null,
    _edgeFrame: 0,
    _enterStagger: 0,
    _closing: new Set<string>(),
    _syncScheduled: false,
    /** What Livewire was sent and still holds, by row: the temporary name of each file. */
    _wired: new Map<string, string>(),

    /* ---------------------------------------------------------------- */
    /* Derived state                                                     */
    /* ---------------------------------------------------------------- */

    get isDragging(): boolean {
      return this._dragDepth > 0;
    },

    get isCompact(): boolean {
      return this.compactAt != null && this.previews.length >= this.compactAt;
    },

    get invalid(): boolean {
      return this.serverInvalid;
    },

    get hasError(): boolean {
      return this.serverInvalid
        || this.rejections.length > 0
        || this.previews.some((item) => item.status === 'error');
    },

    /** Single attribute driving every visual state of the drop area. */
    get state(): 'disabled' | 'dragging' | 'invalid' | 'idle' {
      if (this.disabled) return 'disabled';
      if (this.isDragging) return 'dragging';
      if (this.hasError) return 'invalid';

      return 'idle';
    },

    get isUploading(): boolean {
      return this.previews.some((item) => item.status === 'uploading');
    },

    get isFull(): boolean {
      if (this.disabled) return true;
      if (!this.multiple) return false;

      return this.maxFiles !== null && this.previews.length >= this.maxFiles;
    },

    get completedCount(): number {
      return this.previews.filter((item) => item.status === 'success').length;
    },

    /** Weighted progress across every file currently in the queue. */
    get overallProgress(): number {
      const items = this.previews.filter((item) => item.status !== 'error');
      if (items.length === 0) return 0;

      const total = items.reduce((sum, item) => sum + Math.max(1, item.bytes), 0);
      const done = items.reduce((sum, item) => sum + Math.max(1, item.bytes) * (item.progress / 100), 0);

      return Math.round((done / total) * 100);
    },

    get totalBytes(): number {
      return this.previews.reduce((sum, item) => sum + item.bytes, 0);
    },

    get totalSize(): string {
      return formatFileSize(this.totalBytes);
    },

    /* ---------------------------------------------------------------- */
    /* Lifecycle                                                         */
    /* ---------------------------------------------------------------- */

    init() {
      this.followModel();

      const flag = (this as any).$refs?.validity as HTMLElement | undefined;
      if (!flag) return;

      // Server rendered validation state. Livewire (or any morph based
      // library) rewrites this attribute on re-render, so observing it keeps
      // the component in sync without polling or patching $wire.
      this.serverInvalid = flag.dataset.invalid === '1';

      this._observer = new MutationObserver(() => {
        const next = flag.dataset.invalid === '1';
        if (next !== this.serverInvalid) this.serverInvalid = next;
      });

      this._observer.observe(flag, { attributes: true, attributeFilter: ['data-invalid'] });
      (this as any).$nextTick(() => this.bindEdge());
    },

    destroy() {
      this._observer?.disconnect();
      this._observer = null;
      this._edgeObserver?.disconnect();
      this._edgeObserver = null;
      if (this._edgeFrame) cancelAnimationFrame(this._edgeFrame);
      this._edgeFrame = 0;
      this.cancelAll();
      this.revokeAll();
      this._files.clear();
      this._queue = [];
    },

    /* ---------------------------------------------------------------- */
    /* Input events                                                      */
    /* ---------------------------------------------------------------- */

    handleDragEnter(event: DragEvent) {
      if (this.disabled) return;

      if (!this._hasFiles(event)) return;
      this._dragDepth++;
      this.syncEdgeMotion();
    },

    handleDragOver(event: DragEvent) {
      if (this.disabled) return;

      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = this.isFull ? 'none' : 'copy';
      }

      // Some browsers drop `dragenter` when moving fast between children.
      if (this._dragDepth === 0 && this._hasFiles(event)) this._dragDepth = 1;
      this.syncEdgeMotion();
    },

    handleDragLeave() {
      if (this._dragDepth > 0) this._dragDepth--;
      this.syncEdgeMotion();
    },

    handleDrop(event: DragEvent) {
      this._dragDepth = 0;
      this.syncEdgeMotion();
      if (this.disabled) return;

      this.addFiles(Array.from(event.dataTransfer?.files || []));
    },

    handleFileSelect(event: Event) {
      const input = event.target as HTMLInputElement;
      const files = Array.from(input.files || []);

      if (files.length > 0) this.addFiles(files);

      // Reset so picking the same file again still fires `change`.
      input.value = '';
    },

    handlePaste(event: ClipboardEvent) {
      if (this.disabled) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest('input:not([type=file]), textarea, [contenteditable="true"]')) return;

      const files = Array.from(event.clipboardData?.files || []);
      if (files.length === 0) return;

      event.preventDefault();
      this.addFiles(files);
    },

    _hasFiles(event: DragEvent): boolean {
      const types = event.dataTransfer?.types;

      return !types || Array.prototype.includes.call(types, 'Files');
    },

    /* ---------------------------------------------------------------- */
    /* Files                                                             */
    /* ---------------------------------------------------------------- */

    addFiles(incoming: File[]) {
      if (this.disabled || incoming.length === 0) return;

      this._enterStagger = 0;
      this.rejections = [];

      const accepted: File[] = [];
      const existingKeys = new Set(this.previews.map((item) => item.key));

      let slots = this.multiple
        ? (this.maxFiles === null ? Infinity : this.maxFiles - this.previews.length)
        : 1;

      for (const file of incoming) {
        if (slots <= 0) {
          this.reject(file.name, t('maxFilesReached', 'Maximum of {max} files reached', {
            max: String(this.maxFiles ?? 1),
          }));
          continue;
        }

        if (file.size === 0) {
          this.reject(file.name, t('emptyFile', 'This file is empty'));
          continue;
        }

        if (file.size > this.maxSize) {
          this.reject(file.name, t('fileExceedsMaxSize', 'File {fileName} exceeds maximum size of {maxSize}MB', {
            fileName: file.name,
            maxSize: this.maxSizeText,
          }));
          continue;
        }

        if (!matchesAccept(file, this.accept)) {
          this.reject(file.name, t('invalidFileType', 'Invalid file type: {fileName}', { fileName: file.name }));
          continue;
        }

        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (existingKeys.has(key)) {
          this.reject(file.name, t('duplicateFile', 'This file has already been added'));
          continue;
        }

        existingKeys.add(key);
        accepted.push(file);
        slots--;
      }

      if (accepted.length === 0) return;

      // Single mode always replaces the current selection.
      if (!this.multiple) this.clearAll({ silent: true });

      for (const file of accepted) {
        const id = uid();
        const kind = detectKind(file);

        this._files.set(id, file);

        this.previews.push({
          uuid: id,
          key: `${file.name}:${file.size}:${file.lastModified}`,
          kind,
          type: kind === 'image' ? 'image' : 'file',
          url: this.previewEnabled && kind === 'image' ? URL.createObjectURL(file) : null,
          name: file.name,
          bytes: file.size,
          size: formatFileSize(file.size),
          extension: getExtension(file.name) || kind.toUpperCase(),
          progress: this.uploadUrl || this.wireUploads ? 0 : 100,
          status: this.uploadUrl || this.wireUploads ? 'idle' : 'success',
          error: null,
          server: null,
          remaining: '',
        });
      }

      this.announce(t('filesAdded', '{count} file(s) added', { count: String(accepted.length) }));
      (this as any).$dispatch?.('dropzone:change', { files: accepted, count: this.previews.length });

      if (!this.uploadUrl && !this.wireUploads) {
        this.syncModel();
        return;
      }

      if (this.autoUpload) this.startQueue();
    },

    reject(name: string, message: string) {
      this.rejections.push({ id: uid(), name, message });

      if (this.notify) {
        (this as any).$dispatch?.('notify', { type: 'error', content: message, duration: 5000 });
      }

      (this as any).$dispatch?.('dropzone:rejected', { name, message });
    },

    dismissRejection(id: string) {
      this.rejections = this.rejections.filter((rejection) => rejection.id !== id);
    },

    dismissRejections() {
      this.rejections = [];
    },

    find(uuid: string): DropzoneItem | undefined {
      return this.previews.find((item) => item.uuid === uuid);
    },

    removeByUuid(uuid: string) {
      const item = this.find(uuid);
      if (!item || this._closing.has(uuid)) return;

      const el = (this as any).$el?.querySelector(`[data-uuid="${uuid}"]`) as HTMLElement | null;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!el || reduced) {
        if (reduced && el) {
          el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' })
            .finished.then(() => this.dropItem(uuid)).catch(() => this.dropItem(uuid));
          return;
        }
        this.dropItem(uuid);
        return;
      }

      this._closing.add(uuid);
      const height = el.offsetHeight;
      el.style.overflow = 'hidden';
      el.animate([
        { height: `${height}px`, opacity: 1, transform: 'none' },
        { height: '0px', opacity: 0, transform: 'translateY(6px)' },
      ], { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' })
        .finished.then(() => this.dropItem(uuid)).catch(() => this.dropItem(uuid));
    },

    dropItem(uuid: string) {
      const item = this.find(uuid);
      if (!item) return;

      const root = (this as any).$el as HTMLElement | undefined;
      const rows = root ? Array.from(root.querySelectorAll<HTMLElement>('[data-uuid]')) : [];
      const index = rows.findIndex((row) => row.dataset.uuid === uuid);
      const neighbor = rows[index + 1] || rows[index - 1];
      neighbor?.querySelector('button')?.focus();

      this.cancel(uuid, { silent: true });

      if (item.url) {
        try { URL.revokeObjectURL(item.url); } catch { /* already revoked */ }
      }

      this._files.delete(uuid);
      this._queue = this._queue.filter((queued) => queued !== uuid);
      this.previews = this.previews.filter((preview) => preview.uuid !== uuid);

      this.announce(t('fileRemoved', '{name} removed', { name: item.name }));
      (this as any).$dispatch?.('dropzone:removed', { uuid, name: item.name });

      this._closing.delete(uuid);
      this.syncModel();
    },

    bindEdge() {
      const area = (this as any).$refs?.dropArea as HTMLElement | undefined;
      const rect = (this as any).$refs?.edgeRect as SVGRectElement | undefined;
      if (!area || !rect || typeof ResizeObserver === 'undefined') return;

      this.fitEdge();
      this._edgeObserver = new ResizeObserver(() => this.fitEdge());
      this._edgeObserver.observe(area);
    },

    fitEdge() {
      const area = (this as any).$refs?.dropArea as HTMLElement | undefined;
      const rect = (this as any).$refs?.edgeRect as SVGRectElement | undefined;
      const svg = rect?.ownerSVGElement;
      if (!area || !rect || !svg) return;

      const w = area.clientWidth;
      const h = area.clientHeight;
      const radius = parseFloat(getComputedStyle(area).borderTopLeftRadius) || 0;
      const pad = 1;

      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      rect.setAttribute('x', String(pad));
      rect.setAttribute('y', String(pad));
      rect.setAttribute('width', String(Math.max(0, w - pad * 2)));
      rect.setAttribute('height', String(Math.max(0, h - pad * 2)));
      rect.setAttribute('rx', String(Math.max(0, radius - pad)));
      rect.setAttribute('ry', String(Math.max(0, radius - pad)));
    },

    syncEdgeMotion() {
      if (this.isDragging) this.marchEdge();
      else this.stopEdge();
    },

    marchEdge() {
      if (this._edgeFrame) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const step = (time: number) => {
        if (!this.isDragging) {
          this._edgeFrame = 0;
          return;
        }
        const rect = (this as any).$refs?.edgeRect as SVGRectElement | undefined;
        if (rect) rect.setAttribute('stroke-dashoffset', String(-((time / 28) % 22)));
        this._edgeFrame = requestAnimationFrame(step);
      };

      this._edgeFrame = requestAnimationFrame(step);
    },

    stopEdge() {
      if (this._edgeFrame) cancelAnimationFrame(this._edgeFrame);
      this._edgeFrame = 0;
      const rect = (this as any).$refs?.edgeRect as SVGRectElement | undefined;
      rect?.setAttribute('stroke-dashoffset', '0');
    },

    enterRow(el: HTMLElement) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delay = Math.min(this._enterStagger++, 7) * 45;

      requestAnimationFrame(() => {
        if (!el.isConnected) return;
        if (reduced) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay, fill: 'both' });
          return;
        }

        // A hidden row has no height, and x-show may still have to show the list of the first files.
        el.closest<HTMLElement>('[data-slot="dropzone-previews"]')?.style.removeProperty('display');
        const height = el.offsetHeight;
        el.classList.add('is-entering');
        el.style.overflow = 'hidden';
        const entrance = el.animate([
          { height: '0px', opacity: 0, transform: 'translateY(8px)' },
          { height: `${height}px`, opacity: 1, transform: 'none' },
        ], { duration: 420, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
        entrance.finished.catch(() => {}).finally(() => {
          el.classList.remove('is-entering');
          el.style.overflow = '';
          el.style.height = '';
          // Its height is its own again: a filled animation would hold the one it had.
          entrance.cancel();
        });
      });
    },

    onListKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const row = target?.closest('[data-uuid]') as HTMLElement | null;
      if (!row) return;

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (target?.closest('input, textarea')) return;
        event.preventDefault();
        if (row.dataset.uuid) this.removeByUuid(row.dataset.uuid);
        return;
      }

      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

      const rows = Array.from(row.parentElement?.querySelectorAll<HTMLElement>('[data-uuid]') || []);
      const index = rows.indexOf(row);
      const next = rows[index + (event.key === 'ArrowDown' ? 1 : -1)];
      if (!next) return;

      event.preventDefault();
      const label = target?.closest('button')?.getAttribute('aria-label')?.split(' — ')[0];
      const buttons = Array.from(next.querySelectorAll('button'));
      const match = buttons.find((button) => label && button.getAttribute('aria-label')?.startsWith(label)) || buttons[0];
      match?.focus();
    },

    clearAll(options: { silent?: boolean } = {}) {
      this.cancelAll();
      this.revokeAll();

      this._files.clear();
      this._queue = [];
      this._closing.clear();
      this.previews = [];
      this.rejections = [];

      if (!options.silent) {
        this.announce(t('allFilesRemoved', 'All files removed'));
        this.syncModel();
        (this as any).$dispatch?.('dropzone:cleared');
      }
    },

    revokeAll() {
      for (const item of this.previews) {
        if (item.url) {
          try { URL.revokeObjectURL(item.url); } catch { /* already revoked */ }
        }
      }
    },

    /* ---------------------------------------------------------------- */
    /* Upload queue                                                      */
    /* ---------------------------------------------------------------- */

    startQueue() {
      for (const item of this.previews) {
        if (item.status === 'idle' && !this._queue.includes(item.uuid)) {
          this._queue.push(item.uuid);
        }
      }

      this.pumpQueue();
    },

    pumpQueue() {
      while (this._running < this.concurrency && this._queue.length > 0) {
        const uuid = this._queue.shift() as string;
        const file = this._files.get(uuid);

        if (!file || !this.find(uuid)) continue;

        this._running++;

        this.uploadOne(uuid, file).finally(() => {
          this._running--;
          queueMicrotask(() => this.pumpQueue());
        });
      }
    },

    async uploadOne(uuid: string, file: File) {
      if (!this.uploadUrl && !this.wireUploads) return;

      const controller = new AbortController();
      this._controllers.set(uuid, controller);

      const item = this.find(uuid);
      if (!item) return;

      item.status = 'uploading';
      item.progress = 0;
      item.error = null;

      const startedAt = Date.now();
      let lastTick = 0;

      const onProgress = (loaded: number) => {
        const current = this.find(uuid);
        if (!current) return;

        const percent = Math.min(100, Math.round((loaded / Math.max(1, file.size)) * 100));
        if (percent !== current.progress) current.progress = percent;

        const now = Date.now();
        if (now - lastTick < 500) return;
        lastTick = now;

        const elapsed = (now - startedAt) / 1000;
        const speed = elapsed > 0 ? loaded / elapsed : 0;
        current.remaining = speed > 0 && loaded < file.size
          ? formatDuration((file.size - loaded) / speed)
          : '';
      };

      try {
        let result: UploadResult;

        if (this.uploadUrl) {
          result = await uploadInChunks(file, {
            chunkSize: this.chunkSize,
            uploadUrl: this.uploadUrl,
            headers: this.uploadHeaders,
            field: this.fieldName,
            signal: controller.signal,
            maxRetries: this.maxRetries,
            onProgress,
          });
        } else {
          const wire = (this as any).$wire;
          this.syncWired(wire);
          // The list starts empty, whatever the property held: Livewire adds each file to it.
          if (this.multiple && this._running === 1 && this._wired.size === 0) wire.set(this.wireModel, [], false);
          result = await uploadToLivewire(wire, this.wireModel!, file, { signal: controller.signal, onProgress });
          this._wired.set(uuid, result.tmpFilename);
        }

        const done = this.find(uuid);
        if (!done) return;

        done.progress = 100;
        done.remaining = '';
        done.server = result;
        done.status = 'success';

        this.announce(t('fileUploaded', '{name} uploaded', { name: done.name }));
        (this as any).$dispatch?.('upload:success', { file, uuid, data: result });

        this.syncModel();
      } catch (error: any) {
        const failed = this.find(uuid);

        if (failed) {
          failed.status = 'error';
          failed.progress = 0;
          failed.remaining = '';
          failed.error = error?.message || t('uploadFailed', 'Upload failed');
        }

        (this as any).$dispatch?.('upload:error', { file, uuid, error });

        // A failed file must not stay in the bound model.
        this.syncModel();
      } finally {
        this._controllers.delete(uuid);
      }
    },

    /** Upload every pending file — useful when `autoUpload` is disabled. */
    uploadAll() {
      if (!this.uploadUrl && !this.wireUploads) return;
      this.startQueue();
    },

    retry(uuid: string) {
      const item = this.find(uuid);
      if (!item || item.status === 'uploading') return;

      item.status = 'idle';
      item.error = null;
      item.progress = 0;

      this.startQueue();
    },

    cancel(uuid: string, options: { silent?: boolean } = {}) {
      const controller = this._controllers.get(uuid);
      if (controller) {
        try { controller.abort(); } catch { /* already aborted */ }
        this._controllers.delete(uuid);
      }

      this._queue = this._queue.filter((queued) => queued !== uuid);

      if (options.silent) return;

      const item = this.find(uuid);
      if (item && item.status === 'uploading') {
        item.status = 'error';
        item.progress = 0;
        item.remaining = '';
        item.error = t('uploadCancelled', 'Upload cancelled');
      }
    },

    cancelAll() {
      for (const [, controller] of this._controllers) {
        try { controller.abort(); } catch { /* already aborted */ }
      }

      this._controllers.clear();
      this._queue = [];
    },

    /* ---------------------------------------------------------------- */
    /* Output                                                            */
    /* ---------------------------------------------------------------- */

    /**
     * Push the current selection to Livewire and to the hidden inputs used by
     * classic form submits. Always derived from the full list so removals and
     * concurrent uploads can never desynchronise the bound value.
     */
    syncModel() {
      if (this._syncScheduled) return;
      this._syncScheduled = true;

      queueMicrotask(() => {
        this._syncScheduled = false;
        // The component has left the page: Livewire is not to be found from it.
        if (!(this as any).$root?.isConnected) return;
        this.syncHiddenInputs();

        const wire = (this as any).$wire;
        if (!this.wireModel || typeof wire?.set !== 'function') return;

        if (this.wireUploads) {
          this.syncWired(wire);
          return;
        }

        const uploaded = this.previews
          .filter((item) => item.status === 'success' && item.server)
          .map((item) => plain(item.server));

        const value = this.multiple ? uploaded : (uploaded[0] ?? null);

        wire.set(this.wireModel, value, this.wireModelLive);
      });
    },

    /**
     * Emptied by the component (WithDropzone's clearDropzone(), once the files are stored), the
     * property empties the list: the files sent are the app's now. Those still on their way stay.
     */
    followModel() {
      const root = (this as any).$root as HTMLElement | undefined;
      if (!this.wireModel || !root?.closest('[wire\\:id]')) return;

      (this as any).$wire?.$watch?.(this.wireModel, (value: unknown) => {
        if (!root.isConnected || (Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && value !== '')) return;

        const stored = this.previews.filter((item) => item.status === 'success');
        if (stored.length === 0) return;

        for (const item of stored) {
          this._files.delete(item.uuid);
          this._wired.delete(item.uuid);
          if (item.url) URL.revokeObjectURL(item.url);
        }
        this.previews = this.previews.filter((item) => item.status !== 'success');
        this.syncHiddenInputs();
      });
    },

    /** Livewire's upload fills the property: only what left the list is taken out of it. */
    syncWired(wire: any) {
      for (const [uuid, tmpFilename] of this._wired) {
        if (this.find(uuid)) continue;
        this._wired.delete(uuid);
        wire.removeUpload(this.wireModel, tmpFilename);
      }
    },

    syncHiddenInputs() {
      const container = (this as any).$refs?.hiddenFields as HTMLElement | undefined;
      if (!container || !this.fieldName) return;

      // Livewire's temporary names are its own: nothing of them is posted.
      const uploaded = this.wireUploads ? [] : this.previews.filter((item) => item.status === 'success' && item.server);

      container.replaceChildren();

      if (uploaded.length === 0) return;

      const fragment = document.createDocumentFragment();

      for (const item of uploaded) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = this.multiple ? `${this.fieldName}[]` : this.fieldName;
        input.value = JSON.stringify(plain(item.server));
        fragment.appendChild(input);

        if (!this.multiple) break;
      }

      container.appendChild(fragment);
    },

    /* ---------------------------------------------------------------- */
    /* Presentation helpers                                              */
    /* ---------------------------------------------------------------- */

    statusLabel(item: DropzoneItem): string {
      if (item.status === 'uploading') {
        return item.remaining
          ? t('uploadingWithEta', 'Uploading… {time} left', { time: item.remaining })
          : t('uploading', 'Uploading…');
      }

      if (item.status === 'success') return t('complete', 'Complete');
      if (item.status === 'error') return t('failed', 'Failed');

      return t('pending', 'Pending');
    },

    announce(message: string) {
      this.announcement = message;
    },
  };

  return fromRoot(component);
}

if (typeof window !== 'undefined') {
  (window as any).neuraDropzone = neuraDropzone;
}
