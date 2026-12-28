export {};

/* -------------------------------------------------------------------------- */
/*  Shared primitives                                                          */
/* -------------------------------------------------------------------------- */

type ToastType = 'success' | 'error' | 'warning' | 'info';
type KeyValue = Record<string, unknown>;
type StringMap = Record<string, string>;

/* -------------------------------------------------------------------------- */
/*  Translations                                                               */

/* -------------------------------------------------------------------------- */

interface TranslationsAPI {
    translations: StringMap;
    currentLocale: string;
    fallbackLocale: string;

    load(locale?: string | null): Promise<StringMap>;

    setLocale(locale: string): Promise<StringMap>;

    getLocale(): string;

    getFallbackLocale(): string;

    t(key: string, params?: StringMap): string;
}

/* -------------------------------------------------------------------------- */
/*  Toast                                                                      */

/* -------------------------------------------------------------------------- */

interface ToastBuilder {
    duration(ms: number): ToastBuilder;

    success(content?: string): void;

    error(content?: string): void;

    warning(content?: string): void;

    info(content?: string): void;
}

interface ToastAPI {
    show(content: string, type?: ToastType | string, duration?: number): void;

    success(content: string, duration?: number): void;

    error(content: string, duration?: number): void;

    warning(content: string, duration?: number): void;

    info(content: string, duration?: number): void;
}

/* -------------------------------------------------------------------------- */
/*  Modal                                                                      */

/* -------------------------------------------------------------------------- */

interface ModalBuilder {
    with(key: string, value: unknown): ModalBuilder;

    withMany(args: KeyValue): ModalBuilder;

    attrs(attrs: KeyValue): ModalBuilder;

    attr(key: string, value: unknown): ModalBuilder;

    maxWidth(width: string): ModalBuilder;

    open(args?: KeyValue): void;

    close(force?: boolean): void;
}

interface ModalAPI {
    open(component: string, args?: KeyValue, modalAttributes?: KeyValue): void;

    close(force?: boolean, skipPreviousModals?: number, destroySkipped?: boolean): void;
}

/* -------------------------------------------------------------------------- */
/*  Dialog                                                                     */

/* -------------------------------------------------------------------------- */

interface DialogBuilder {
    title(t: string): DialogBuilder;

    message(m: string): DialogBuilder;

    info(): DialogBuilder;

    success(): DialogBuilder;

    warning(): DialogBuilder;

    danger(): DialogBuilder;

    confirmText(t: string): DialogBuilder;

    cancelText(t: string): DialogBuilder;

    hideCancel(): DialogBuilder;

    size(s: string): DialogBuilder;

    /** Runs on confirm, with the typed text or true; the dialog waits for a promise. */
    onConfirm(fn: (value: string | true) => unknown): DialogBuilder;

    onCancel(fn: () => unknown): DialogBuilder;

    show(): void;
}

/* -------------------------------------------------------------------------- */
/*  NeuraKit (public API only)                                                 */

/* -------------------------------------------------------------------------- */

interface NeuraKitAPI {
    /** The fonts of every component: `use('geist')`, `set({ scale: 0.95 })`, `reset()`. */
    fonts: import('../features/system/fonts').FontsAPI;

    toast(content?: string): ToastBuilder;

    modal(name?: string): ModalBuilder;

    dialog(title?: string): DialogBuilder;
}

/* -------------------------------------------------------------------------- */
/*  Clipboard                                                                 */

/* -------------------------------------------------------------------------- */

interface ClipboardAPI {
    copy(text: string): Promise<boolean>;
    read(): Promise<string | null>;
}

declare global {
    interface Window {
        ClipboardService?: ClipboardAPI;
    }
}
/* -------------------------------------------------------------------------- */
/*  Command Spotlight                                                          */

/* -------------------------------------------------------------------------- */

interface CommandItem {
    id: string;
    name: string;
    description?: string;
    icon?: string;
    shortcut?: string;
    action?: () => void;
}

interface CommandSpotlightConfig {
    placeholder?: string;
    commands?: CommandItem[];
    showResultsWithoutInput?: boolean;
}

interface CommandSpotlightInstance {
    open(): void;

    close(): void;

    toggleOpen(): void;
}

interface CommandSpotlightManager {
    register(instance: CommandSpotlightInstance): void;

    unregister(instance: CommandSpotlightInstance): void;

    open(instance: CommandSpotlightInstance): boolean;

    close(instance: CommandSpotlightInstance): void;
}

/* -------------------------------------------------------------------------- */
/*  Alpine                                                                     */

/* -------------------------------------------------------------------------- */

interface AlpineComponent {
    $el: HTMLElement;
    $root: HTMLElement;
    $refs: Record<string, HTMLElement | null>;

    $watch<T = unknown>(prop: string, callback: (value: T) => void): void;

    $dispatch(event: string, detail?: unknown): void;

    $nextTick(callback?: () => void): Promise<void>;
}

/**
 * `ThisType` gives component methods a `this` that includes Alpine's magics.
 * The factory does not return those magics: Alpine injects them.
 */
type AlpineComponentFactory<T = Record<string, unknown>> = (
    ...args: any[]
) => T & ThisType<T & AlpineComponent>;

interface AlpineGlobal {
    data<T = Record<string, unknown>>(
        name: string,
        factory: AlpineComponentFactory<T>
    ): void;

    reactive<T>(obj: T): T;

    magic(name: string, factory: () => unknown): void;

    /* Used by the feature loader to hold, then start, components whose factory is on its way. */
    interceptInit?(callback: (el: Element, skip: () => void) => void): void;

    initTree?(el: Element): void;

    destroyTree?(el: Element): void;
}

declare global {
    type AlpineThis<T = Record<string, unknown>> = T & AlpineComponent;
}

/* -------------------------------------------------------------------------- */
/*  Livewire                                                                  */

/* -------------------------------------------------------------------------- */

interface LivewireComponent {
    call(method: string, ...args: unknown[]): void;
}

interface LivewireAPI {
    find(id: string): LivewireComponent | null;

    /** Gives what stops it. */
    on(event: string, callback: (...args: any[]) => void): () => void;

    hook?(event: string, callback: (...args: any[]) => void): void;

    navigate?(url: string): void;

    start(): void;
}

/* -------------------------------------------------------------------------- */
/*  Global Window Augmentation                                                 */
/* -------------------------------------------------------------------------- */

declare global {
    interface Window {
        Alpine: AlpineGlobal;
        Clipboard?: ClipboardAPI;
        Livewire?: LivewireAPI;
        /** Set before Livewire loads to disable its DOMContentLoaded auto-start. */
        livewireScriptConfig?: Record<string, unknown>;

        NeuraKit?: NeuraKitAPI;
        NeuraKitToast?: ToastAPI;
        NeuraKitTooltipWarm?: {
            warm: boolean;
            opened(): void;
            closed(): void;
        };
        NeuraKitModal?: ModalAPI;
        NeuraKitTranslations?: TranslationsAPI;
        /** Strings a page hands the kit instead of the Laravel route (the plain HTML bundle). */
        NeuraKitPreloadedTranslations?: { locale: string; messages: Record<string, string> };
        NeuraKitIcons?: { play: (el: Element) => void };
        NeuraKitPreloader?: Record<string, unknown>;
        neuraColorPicker?: (...args: any[]) => any;
        neuraEmojiPicker?: (...args: any[]) => any;
        neuraDropzone?: (...args: any[]) => any;
        neuraFileManager?: (...args: any[]) => any;
        neuraEventCalendar?: (...args: any[]) => any;
        neuraPhoneInput?: (...args: any[]) => any;
        neuraPreloader?: (...args: any[]) => any;

        t?: (key: string, params?: StringMap) => string;

        CommandSpotlightManager?: CommandSpotlightManager;
        CommandSpotlight?: (config: CommandSpotlightConfig) => CommandSpotlightInstance;
    }
}
