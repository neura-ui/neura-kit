import { componentDefault, dropzoneSize, dropzoneVariant, dropzone as pack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { detectKind, formatDuration, formatFileSize, getExtension, matchesAccept, plain, uid, type DropzoneItem as ScriptItem, type UploadResult } from '../../laravel/resources/js/features/forms/dropzone/files';
import { safeUrl } from '../../laravel/resources/js/features/forms/file-manager/model';
import { alpineHost, type AlpineHostPage } from './files-host';
import { cx, filledValue, phpFloat, phpInt, phpNumber, phpOn, phpUpper } from './utils';

/**
 * <neura::dropzone> (packages/laravel/resources/views/neura/dropzone): what the view works out in PHP, and its
 * script (packages/laravel/resources/js/features/forms/dropzone.ts) run outside Alpine (files-host.ts), its
 * members and their order kept, so the two read side by side (tests/js/parity/file-engines.test.ts
 * holds them to each other). What a file is (kind, size, `accept`) comes from the script's own
 * module.
 *
 * Where the kit's script sends a file in pieces to its Laravel route, the app's `upload` sends
 * it whole: one call per file, `concurrency` at once, tried again as the script tries a piece
 * again (twice, after 0.3 s then 0.6 s and a little more; not for an error of the 4xx kind, 408
 * and 429 aside, nor one that says `retryable: false`), its signal aborted when the file is
 * cancelled or removed, or the component goes. Without `upload` the files are held, and the
 * value is the files themselves.
 *
 * Departures from Blade, each a fault of its own:
 * - the size limit is said as given ("1.5MB"; Blade rounds it: "2MB", and "0MB" for 0.3);
 * - a row is as high as what it says once it is in: in Blade the entrance's end holds the height
 *   it was measured with, which is nothing for the first files (their list is shown a frame
 *   later): the rows lie on each other and the tiles are not seen;
 * - a row removed with a click folds away and gives the focus to its neighbour, as with the
 *   Delete key (in Blade the click looks for the row in the button);
 * - the form posts the files that are there (in Blade a file removed with a click is still posted,
 *   one tried again is not);
 * - an upload tried again is told when it succeeds (Blade sends the event from a button that is
 *   gone);
 * - nothing reaches the app once the component is gone.
 *
 * The app's value is read when it changes (Blade only writes it): what it no longer holds
 * leaves the list, what it adds is shown as sent.
 */

/** What `upload` resolves with, as the kit's Laravel route answers: any object, or an id. */
export type DropzoneResult = UploadResult | string;
/** One file of the value: what `upload` resolved with, or the file itself without `upload`. */
export type DropzoneFile = DropzoneResult | File;
export type DropzoneValue = DropzoneFile | DropzoneFile[] | null;

export interface DropzoneUploadOptions {
    /** How much is sent, 0 to 100. */
    onProgress(percent: number): void;
    /** Aborted when the file is cancelled or removed, or the component unmounts. */
    signal: AbortSignal;
}
export type DropzoneUpload = (file: File, options: DropzoneUploadOptions) => Promise<DropzoneResult | void>;

export type DropzoneItem = Omit<ScriptItem, 'server'> & { server: DropzoneFile | null };

export interface DropzoneRejection {
    id: string;
    name: string;
    message: string;
}

export interface DropzoneProps {
    name?: string | null;
    accept?: string | null;
    /** In MB. */
    maxSize?: number | string;
    maxFiles?: number | string | null;
    multiple?: boolean;
    preview?: boolean;
    previewMode?: string | null;
    removable?: boolean;
    label?: string | null;
    description?: string | null;
    text?: string | null;
    hint?: string | null;
    invalid?: boolean | null;
    disabled?: boolean;
    concurrency?: number | string;
    /** False: the files wait, until it turns true (or one is tried again). */
    autoUpload?: boolean;
    /** A file refused is said in a toast too, under a <ToastProvider>. */
    notify?: boolean;
    compactAt?: number | string | null;
    size?: string | null;
    variant?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

/** Str::afterLast($rule, '/'). */
const afterLast = (text: string) => text.slice(text.lastIndexOf('/') + 1);

/** The accepted types in words: "PDF, DOCX", "Images only". */
function acceptLabel(accept: string | null, t: (key: string) => string): string {
    if (!filledValue(accept) || accept === '*' || accept === '*/*') return t('allFiles');
    if (accept === 'image/*') return t('imagesOnly');
    const words = accept!
        .split(',')
        .map((rule) => rule.trim())
        .filter((rule) => rule !== '' && rule !== '0')
        .map((rule) => {
            if (rule.startsWith('.')) return phpUpper(rule.replace(/^\.+/, ''));
            if (rule === 'image/*') return t('images');
            if (rule === 'video/*') return t('videos');
            if (rule === 'audio/*') return t('audioFiles');
            return phpUpper(afterLast(rule));
        });
    return [...new Set(words)].slice(0, 6).join(', ');
}

/** The view's @props and @php: its classes, words and limits. */
export function dropzoneSettings(props: DropzoneProps, config: NeuraKitStyleConfig = {}, t: (key: string, params?: Record<string, string | number>) => string = (key) => key) {
    const read = (name: string) => componentDefault('dropzone', name, config) as string | null;
    const sizes = dropzoneSize(props.size, config);
    const colors = pack.color;
    const look = dropzoneVariant(props.variant || read('variant'), config) as { area: string; tile: string; wrapper: string; rounded: string | null; shadow: string | null; showTile?: boolean; showText?: boolean; avatar?: boolean };
    const variant = props.variant || read('variant') || '';
    const avatar = look.avatar === true;
    const dashed = ['default', 'card', 'cover', 'avatar'].includes(variant);
    const rounded = roundedClass(props.rounded || read('rounded'), config);
    const disabled = phpOn(props.disabled);
    const multiple = phpOn(props.multiple);
    const accept = props.accept === undefined ? 'image/*' : props.accept;
    const maxSize = props.maxSize ?? 10;
    const maxSizeText = typeof maxSize === 'number' ? phpNumber(maxSize) : String(maxSize);
    const maxFiles = multiple ? (props.maxFiles !== undefined && props.maxFiles !== null ? Math.max(1, phpInt(props.maxFiles)) : null) : 1;
    const compactAt = props.compactAt !== undefined && props.compactAt !== null && props.compactAt !== '' ? Math.max(1, phpInt(props.compactAt)) : null;
    const removable = props.removable ?? true;
    const preview = props.preview ?? true;
    const hint = props.hint ?? [acceptLabel(accept, t), `${t('max')} ${maxSizeText} MB`, maxFiles && multiple ? t('upToNFiles', { count: maxFiles }) : null].filter((part) => part && part !== '0').join(' · ');
    const action = 'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors';

    return {
        avatar,
        dashed,
        disabled,
        multiple,
        accept,
        preview,
        /** The remove, clear and retry buttons: none when disabled. */
        removable: removable && !disabled,
        grid: (props.previewMode || (multiple && String(accept ?? '').startsWith('image/') ? 'grid' : 'list')) === 'grid',
        showTile: look.showTile !== false,
        showText: look.showText ?? true,
        label: props.label || null,
        description: props.description || null,
        inputLabel: props.label ?? t('selectFiles'),
        text: props.text ?? `${t('dragAndDrop')} ${multiple ? t('files') : t('aFile')} ${t('hereOr')}`,
        browse: props.text ? null : t('browse'),
        hint,
        words: {
            drop: t('dropToUpload'),
            remove: t('removeFile'),
            close: t('close'),
            files: t('files'),
            file: t('aFile'),
            clear: t('clearAll'),
            retry: t('retry'),
            cancel: t('cancelUpload'),
        },
        root: cx(!avatar && 'w-full', look.wrapper),
        descriptionClass: `${sizes.meta} text-fg-secondary mb-3`,
        area: cx(
            'nk-dz-area group/dz relative flex flex-col items-center justify-center text-center',
            !avatar && 'w-full',
            'outline-none',
            'transition-colors duration-fast ease-standard motion-reduce:transition-none',
            sizes.area,
            look.area,
            look.rounded ?? rounded,
            look.shadow ?? shadowClass(props.shadow || read('shadow'), config),
            !disabled && colors.area.interactive,
            !disabled && colors.area.focus,
            !disabled && colors.area.dragging,
            !disabled && colors.area.invalid,
            disabled && colors.area.disabled,
        ),
        mark: cx(
            'nk-dz-tile flex shrink-0 items-center justify-center transition-all duration-fast ease-standard motion-reduce:transition-none',
            sizes.tile,
            look.tile,
            colors.tile.base,
            !disabled && colors.tile.hover,
            !disabled && colors.tile.dragging,
            !disabled && colors.tile.invalid,
        ),
        markIcon: `${sizes.glyph} nk-dz-glyph`,
        title: `${sizes.text} font-medium transition-colors ${colors.text.title}`,
        browseClass: `${colors.text.action} underline underline-offset-2`,
        dropClass: colors.text.action,
        hintClass: `nk-dz-hint ${sizes.hint} ${colors.text.hint}`,
        rejection: `flex items-start gap-2 rounded-lg border px-3 py-2 ${sizes.meta} ${colors.rejection}`,
        count: `${sizes.meta} text-fg-muted`,
        clearClass: `${sizes.meta} rounded px-1 font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500`,
        tiles: `grid ${sizes.grid}`,
        // item.blade.php
        item: {
            root: cx('group/item flex items-start border transition-colors duration-fast ease-standard motion-reduce:transition-none', rounded, sizes.item, colors.item.base, colors.item.error),
            image: `${sizes.thumb} shrink-0 object-cover ${colors.item.thumb}`,
            thumb: `${sizes.thumb} flex shrink-0 items-center justify-center ${colors.item.thumb}`,
            kind: `text-micro font-bold uppercase tracking-wide ${colors.kind}`,
            name: `${sizes.label} min-w-0 flex-1 truncate font-medium text-fg`,
            action: cx(action, 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500', sizes.action, colors.action.base),
            danger: cx(action, 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-500', sizes.action, colors.action.danger),
            glyph: sizes.actionGlyph,
            meta: `${sizes.meta} mt-0.5 flex flex-wrap items-center gap-x-1.5`,
            status: `inline-flex items-center gap-1 font-medium ${colors.status}`,
            track: `mt-2 w-full overflow-hidden rounded-full ${sizes.bar} ${colors.bar.track}`,
            bar: `nk-dz-bar h-full rounded-full ${colors.bar.fill}`,
            error: `${sizes.meta} mt-1 text-danger-600 dark:text-danger-400`,
        },
        // tile.blade.php
        tile: {
            root: cx('group/item group/tile relative aspect-square overflow-hidden border transition-colors duration-fast ease-standard motion-reduce:transition-none', rounded, colors.item.base, colors.item.error),
            kind: `text-micro font-bold uppercase tracking-wide ${colors.kind}`,
            action: cx(
                'inline-flex items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition',
                'hover:bg-black/75 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
                'opacity-0 group-hover/tile:opacity-100 group-focus-within/tile:opacity-100',
                sizes.action,
                'absolute end-1.5 top-1.5 z-10',
            ),
            glyph: sizes.actionGlyph,
            track: `mt-1 w-full overflow-hidden rounded-full bg-white/25 ${sizes.bar}`,
        },
        /** What the engine follows. */
        engine: {
            accept: accept ?? '',
            maxSize: Math.round(phpFloat(maxSize) * 1024 * 1024),
            maxSizeText,
            maxFiles,
            multiple,
            fieldName: props.name ?? null,
            serverInvalid: Boolean(props.invalid),
            previewEnabled: preview,
            removable,
            disabled,
            autoUpload: props.autoUpload ?? true,
            notify: props.notify ?? false,
            concurrency: Math.max(1, phpInt(props.concurrency ?? 2) || 1),
            compactAt,
        },
    };
}

export type DropzoneSettings = ReturnType<typeof dropzoneSettings>;
export type DropzoneEngineOptions = DropzoneSettings['engine'] & { uploads: boolean };

// The classes of the parts that no prop changes, as the views write them.
export const DROPZONE = {
    input: 'sr-only',
    photo: 'nk-dz-avatar-photo',
    avatarMark: 'nk-dz-avatar-mark',
    avatarMarkIcon: 'size-6 nk-dz-glyph',
    scrim: 'nk-dz-avatar-scrim',
    scrimIcon: 'size-5',
    badge: 'nk-dz-avatar-badge',
    badgeIcon: 'size-3.5',
    avatarRemove: 'absolute -top-1 -end-1 z-10 flex size-6 items-center justify-center rounded-full bg-neutral-900 text-white shadow-sm transition hover:bg-danger-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
    copy: 'nk-dz-copy flex flex-col gap-1',
    rejections: 'mt-3 space-y-1.5',
    rejectionIcon: 'size-4 shrink-0 mt-px',
    rejectionText: 'flex-1 text-start',
    rejectionClose: 'shrink-0 rounded transition-opacity opacity-60 hover:opacity-100',
    smallIcon: 'size-3.5',
    previews: 'mt-3',
    head: 'mb-2 flex items-center justify-between gap-3',
    list: 'space-y-2',
    itemBody: 'min-w-0 flex-1',
    itemHead: 'flex items-start gap-2',
    itemActions: 'flex shrink-0 items-center gap-1',
    itemSize: 'text-fg-muted',
    itemDot: 'text-fg-disabled',
    tileImage: 'size-full object-cover',
    tileBlank: 'flex size-full flex-col items-center justify-center gap-1.5',
    tileBlankIcon: 'size-6 text-fg-disabled',
    tileFoot: 'pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 via-black/40 to-transparent px-2 pb-1.5 pt-6',
    tileName: 'truncate text-mini font-medium text-white',
    tileBar: 'nk-dz-bar h-full rounded-full bg-white',
    tileDone: 'absolute start-1.5 top-1.5 inline-flex items-center justify-center rounded-full bg-success-500 p-0.5 text-white shadow-sm',
    tileDoneIcon: 'size-3',
    tileError: 'absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-danger-950/75 p-2 text-center backdrop-blur-[1px]',
    tileErrorIcon: 'size-5 text-danger-200',
    tileErrorText: 'line-clamp-2 text-micro text-danger-100',
    tileRetry: 'inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-micro font-medium text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
} as const;

/** The script's `maxRetries`, which the view does not offer. */
const MAX_RETRIES = 2;

const isFile = (value: unknown): value is File => typeof File !== 'undefined' && value instanceof File;
/** A result as the app is given it: a copy, or the file itself. */
const held = (value: any) => (isFile(value) ? value : plain(value));

/** isRetryableStatus(), on an error of the app's: one with no status is tried again. */
function retryable(error: any): boolean {
    if (typeof error?.retryable === 'boolean') return error.retryable;
    const status = error?.status;
    return typeof status !== 'number' || status === 0 || status === 408 || status === 429 || status >= 500;
}

interface SendOptions {
    send: DropzoneUpload;
    signal: AbortSignal;
    maxRetries: number;
    cancelled(): Error;
    /** The bytes sent so far. */
    onProgress(loaded: number): void;
}

/**
 * uploadInChunks(), the file sent whole by the app's `upload`: tried again as a piece is. The
 * signal ends it at once, whether the app's promise follows it or not.
 */
async function sendFile(file: File, options: SendOptions): Promise<DropzoneResult> {
    const { signal } = options;
    const aborted = new Promise<never>((_, reject) => {
        if (signal.aborted) reject(options.cancelled());
        else signal.addEventListener('abort', () => reject(options.cancelled()), { once: true });
    });
    aborted.catch(() => {});
    let attempt = 0;

    for (;;) {
        // A try left behind says nothing more of its progress.
        let current = true;
        try {
            const onProgress = (percent: number) => {
                if (current && !signal.aborted) options.onProgress((file.size * Math.min(100, Math.max(0, Number(percent) || 0))) / 100);
            };
            const result = await Promise.race([options.send(file, { signal, onProgress }), aborted]);
            options.onProgress(file.size);
            return result ?? { success: true };
        } catch (error) {
            if (signal.aborted) throw options.cancelled();
            if (!retryable(error) || ++attempt > options.maxRetries) throw error;
            options.onProgress(0);
            await Promise.race([new Promise((resolve) => setTimeout(resolve, Math.min(4000, 300 * 2 ** (attempt - 1)) + Math.random() * 200)), aborted]);
        } finally {
            current = false;
        }
    }
}

/** Where the dropzone meets the app. */
export interface DropzonePage {
    /** The words, from the provider in effect. */
    t(key: string, params?: Record<string, string>, otherwise?: string): string;
    /** The app's `upload`. */
    send: DropzoneUpload;
    /** The value, each time the script would hand it to wire:model. */
    changed(value: DropzoneValue): void;
}

/** Members the script keeps to itself, which no expression of the view reads. */
const QUIET = ['_files', '_controllers', '_queue', '_running', '_edgeObserver', '_edgeFrame', '_enterStagger', '_closing', '_syncScheduled'];

/** neuraDropzone(). */
function dropzoneComponent(config: DropzoneEngineOptions, page: DropzonePage, alive: () => boolean) {
    const t = (key: string, fallback: string, params?: Record<string, string>) => page.t(key, params, fallback);

    return {
        // Public state
        previews: [] as DropzoneItem[],
        rejections: [] as DropzoneRejection[],
        announcement: '',
        serverInvalid: config.serverInvalid,

        // Configuration (exposed so custom markup can read it)
        accept: config.accept,
        maxSize: config.maxSize,
        maxFiles: config.maxFiles,
        multiple: config.multiple,
        /** The size limit as the app wrote it, for the message. */
        maxSizeText: config.maxSizeText,
        /** Whether the app sends the files (its `upload`): without it they are held. */
        uploads: config.uploads,
        fieldName: config.fieldName,
        previewEnabled: config.previewEnabled,
        removable: config.removable,
        disabled: config.disabled,
        autoUpload: config.autoUpload,
        notify: config.notify,
        concurrency: config.concurrency,
        maxRetries: MAX_RETRIES,
        compactAt: config.compactAt,

        // Internals
        _files: new Map<string, File>(),
        _controllers: new Map<string, AbortController>(),
        _queue: [] as string[],
        _running: 0,
        _dragDepth: 0,
        _edgeObserver: null as ResizeObserver | null,
        _edgeFrame: 0,
        _enterStagger: 0,
        _closing: new Set<string>(),
        _syncScheduled: false,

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
            (this as any).$nextTick(() => this.bindEdge());
        },

        destroy() {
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
                    progress: this.uploads ? 0 : 100,
                    status: this.uploads ? 'idle' : 'success',
                    error: null,
                    server: this.uploads ? null : file,
                    remaining: '',
                });
            }

            this.announce(t('filesAdded', '{count} file(s) added', { count: String(accepted.length) }));
            (this as any).$dispatch?.('dropzone:change', { files: accepted, count: this.previews.length });

            if (!this.uploads) {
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
            if (!this.uploads) return;

            const controller = new AbortController();
            this._controllers.set(uuid, controller);

            const item = this.find(uuid);
            if (!item) return;

            item.status = 'uploading';
            item.progress = 0;
            item.error = null;

            const startedAt = Date.now();
            let lastTick = 0;

            try {
                const result = await sendFile(file, {
                    send: page.send,
                    signal: controller.signal,
                    maxRetries: this.maxRetries,
                    cancelled: () => new Error(t('uploadCancelled', 'Upload cancelled')),
                    onProgress: (loaded) => {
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
                    },
                });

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
            if (!this.uploads) return;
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
         * Push the current selection to the app and to the hidden inputs used by
         * classic form submits. Always derived from the full list so removals and
         * concurrent uploads can never desynchronise the bound value.
         */
        syncModel() {
            if (this._syncScheduled) return;
            this._syncScheduled = true;

            queueMicrotask(() => {
                this._syncScheduled = false;
                this.syncHiddenInputs();

                const uploaded = this.previews
                    .filter((item) => item.status === 'success' && item.server)
                    .map((item) => held(item.server));

                const value = this.multiple ? uploaded : (uploaded[0] ?? null);

                if (alive()) page.changed(value);
            });
        },

        syncHiddenInputs() {
            const container = (this as any).$refs?.hiddenFields as HTMLElement | undefined;
            if (!container || !this.fieldName) return;

            const uploaded = this.previews.filter((item) => item.status === 'success' && item.server && !isFile(item.server));

            container.replaceChildren();

            if (uploaded.length === 0) return;

            const fragment = document.createDocumentFragment();

            for (const item of uploaded) {
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = this.multiple ? `${this.fieldName}[]` : this.fieldName;
                input.value = typeof item.server === 'string' ? item.server : JSON.stringify(plain(item.server));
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
}

export type DropzoneComponent = ReturnType<typeof dropzoneComponent>;

/** The value as a list: one, several or none. */
const asList = (value: DropzoneValue | undefined): DropzoneFile[] => (Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value]).filter(Boolean);
const same = (a: unknown, b: unknown) => a === b || (!isFile(a) && !isFile(b) && JSON.stringify(a) === JSON.stringify(b));

/** What the list shows for a file the app already has: its result's name, size, type and picture. */
function itemOf(server: DropzoneFile, preview: boolean): DropzoneItem {
    const given: Record<string, any> = typeof server === 'string' ? { filename: server } : (server as any);
    const file = isFile(server) ? server : null;
    const name = String((file ? file.name : (given.filename ?? given.name ?? (given.path ? afterLast(String(given.path)) : null) ?? given.uuid)) ?? '');
    const bytes = Number((file ? file.size : given.size) ?? 0) || 0;
    const kind = detectKind(file ?? ({ name, type: String(given.mime ?? given.type ?? '') } as File));

    return {
        uuid: uid(),
        key: file ? `${file.name}:${file.size}:${file.lastModified}` : `${name}:${bytes}:`,
        kind,
        type: kind === 'image' ? 'image' : 'file',
        url: preview && kind === 'image' ? (file ? URL.createObjectURL(file) : (safeUrl(given.url) ?? null)) : null,
        name,
        bytes,
        size: formatFileSize(bytes),
        extension: getExtension(name) || kind.toUpperCase(),
        progress: 100,
        status: 'success',
        error: null,
        server,
        remaining: '',
    };
}

export function createDropzone(options: DropzoneEngineOptions, page: DropzonePage, drawing: AlpineHostPage) {
    // The values sent and not seen again yet: one that comes back while a newer one is on its
    // way is not the app's own.
    const sent: DropzoneFile[][] = [];
    const told: DropzonePage = {
        ...page,
        changed(value) {
            sent.push(asList(value));
            if (sent.length > 20) sent.shift();
            page.changed(value);
        },
    };
    let alive = false;
    const host = alpineHost(dropzoneComponent(options, told, () => alive), drawing, QUIET);
    const { state } = host;

    return {
        state,
        ref: host.ref,
        start(el: HTMLElement | null, value?: DropzoneValue) {
            state.previews = [];
            state.rejections = [];
            alive = true;
            host.start(el);
            this.receive(value);
        },
        stop() {
            alive = false;
            host.stop();
        },
        /** The props, when they change: Blade's page is drawn anew with them. */
        configure(next: DropzoneEngineOptions) {
            const waited = !state.autoUpload;
            for (const [name, value] of Object.entries(next)) if (!Object.is((state as any)[name], value)) (state as any)[name] = value;
            state.syncHiddenInputs();
            // Files that waited are sent once `autoUpload` is turned on: the script's uploadAll().
            if (waited && next.autoUpload) state.uploadAll();
        },
        /** The app's value: what it no longer holds goes, what it adds is shown as sent. */
        receive(value: DropzoneValue | undefined) {
            const all = asList(value);
            let back = sent.length - 1;
            while (back >= 0 && !(sent[back].length === all.length && sent[back].every((server, at) => same(server, all[at])))) back--;
            if (back !== -1) {
                sent.splice(0, back + 1);
                if (sent.length) return;
            }
            const list = all.slice(0, state.multiple ? undefined : 1);
            const left = [...list];
            const kept = state.previews.filter((item) => {
                if (item.status !== 'success') return true;
                const index = left.findIndex((server) => same(server, item.server));
                if (index === -1) {
                    if (item.url) URL.revokeObjectURL(item.url);
                    return false;
                }
                left.splice(index, 1);
                return true;
            });
            if (kept.length === state.previews.length && left.length === 0) return;
            const added = left.map((server) => itemOf(server, state.previewEnabled));
            state.previews = !state.multiple && added.length ? added : [...kept, ...added];
            state.syncHiddenInputs();
        },
    };
}

export type DropzoneEngine = ReturnType<typeof createDropzone>;
