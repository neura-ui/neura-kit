import { componentDefault, roundedClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, phpTruthy } from './utils';

/**
 * <neura::image-gallery> (packages/laravel/resources/views/neura/image-gallery/index.blade.php): what the view
 * works out in PHP, and its inline Alpine, step for step, for the component packages: the
 * pictures in a grid, each opening the viewer (teleported to the body, x-trap.inert.noscroll),
 * which steps through them with its buttons, the arrow keys and the page's
 * `image-gallery-next` and `image-gallery-prev` events.
 */

export interface GalleryImage {
    photo?: string | null;
    url?: string | null;
    src?: string | null;
    alt?: string | null;
    caption?: string | null;
    [key: string]: unknown;
}

export interface ImageGalleryProps {
    images?: GalleryImage[] | null;
    columns?: number | string;
    gap?: string;
    aspectRatio?: string;
    keyboardNavigation?: unknown;
}

// match($columns): strict, so "3" is the default.
const COLUMNS = new Map<unknown, string>([
    [2, 'grid-cols-2'],
    [3, 'grid-cols-3'],
    [4, 'grid-cols-4'],
    [5, 'grid-cols-2 lg:grid-cols-5'],
    [6, 'grid-cols-3 lg:grid-cols-6'],
]);

export const GALLERY_EMPTY_TEXT = 'No images available';
export const GALLERY_OVERLAY_CLASS = 'fixed inset-0 z-99 flex items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-sm select-none cursor-zoom-out';
export const GALLERY_STAGE_CLASS = 'flex relative justify-center items-center w-11/12 xl:w-4/5 h-11/12';
export const GALLERY_PREV_CLASS = 'flex absolute left-0 justify-center items-center w-14 h-14 text-white rounded-full translate-x-10 cursor-pointer xl:-translate-x-24 2xl:-translate-x-32 bg-white/10 hover:bg-white/20 transition-colors';
export const GALLERY_NEXT_CLASS = 'flex absolute right-0 justify-center items-center w-14 h-14 text-white rounded-full -translate-x-10 cursor-pointer xl:translate-x-24 2xl:translate-x-32 bg-white/10 hover:bg-white/20 transition-colors';
export const GALLERY_VIEW_CLASS = 'object-contain object-center w-full h-full select-none cursor-zoom-out';

/** The viewer's and its picture's x-transition (class strings; no "to" classes on the way in). */
export const GALLERY_FADE = { enter: 'transition ease-standard duration-standard', enterFrom: 'opacity-0', enterTo: '', leave: 'transition ease-standard duration-standard', leaveFrom: '', leaveTo: 'opacity-0' };
export const GALLERY_ZOOM = { enter: 'transition ease-standard duration-standard', enterFrom: 'opacity-0 transform scale-50', enterTo: '', leave: 'transition ease-standard duration-standard', leaveFrom: '', leaveTo: 'opacity-0 transform scale-50' };

export function imageGallerySettings(props: ImageGalleryProps, config: NeuraKitStyleConfig = {}) {
    const rounded = roundedClass(componentDefault('image-gallery', 'rounded', config) as string | null, config);
    const images = Array.isArray(props.images) ? props.images : [];

    return {
        images,
        emptyClass: cx('border border-dashed border-edge px-6 py-12 text-center text-sm text-fg-muted', rounded),
        listClass: `grid ${COLUMNS.get(props.columns ?? 5) ?? 'grid-cols-2 lg:grid-cols-5'} ${props.gap ?? 'gap-5'}`,
        pictureClass: cx(
            'object-cover select-none w-full h-auto bg-surface-inset cursor-zoom-in transition-transform hover:scale-105',
            rounded,
            props.aspectRatio ?? 'aspect-[5/6] lg:aspect-[2/3] xl:aspect-[3/4]',
        ),
        keys: phpTruthy(props.keyboardNavigation ?? true),
    };
}

/** What each picture binds: :src, :alt and :data-index (a value Alpine drops is undefined). */
export function galleryPicture(image: GalleryImage, index: number) {
    const src = image.photo || image.url || image.src;
    const alt = image.alt || image.caption || '';

    return { src: src === null || src === undefined || (src as unknown) === false ? undefined : String(src), alt: String(alt), index: String(index + 1) };
}

export interface ImageGalleryHost {
    /** The list of pictures (x-ref="gallery"). */
    gallery(): HTMLElement | null;
    notify(): void;
}

/** The view's x-data: its index is the picture's data-index, a string until it steps. */
export function createImageGallery(host: ImageGalleryHost) {
    const state = { opened: false, activeUrl: null as string | null, index: null as string | number | null };
    let images: unknown[] = [];
    let alive = false;
    let life = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    function show(index: string | number) {
        const picture = host.gallery()?.querySelector<HTMLImageElement>(`[data-index='${index}']`);
        if (picture) state.activeUrl = picture.src;
    }

    return {
        state,
        attach() {
            alive = true;
        },
        destroy() {
            alive = false;
            life += 1;
            for (const timer of timers) clearTimeout(timer);
            timers.clear();
        },
        setImages(next: unknown[]) {
            images = next;
        },
        open(picture: HTMLImageElement) {
            // A shut's pending 300 ms would null the picture just shown (Blade's does).
            for (const timer of timers) clearTimeout(timer);
            timers.clear();
            state.index = picture.dataset.index ?? null;
            state.activeUrl = picture.src;
            state.opened = true;
            host.notify();
        },
        close() {
            state.opened = false;
            host.notify();
            const at = life;
            const timer = setTimeout(() => {
                timers.delete(timer);
                if (!alive || at !== life) return;
                state.activeUrl = null;
                host.notify();
            }, 300);
            timers.add(timer);
        },
        next() {
            if (images.length === 0) return;
            // eslint-disable-next-line eqeqeq
            state.index = state.index == images.length ? 1 : parseInt(String(state.index)) + 1;
            show(state.index);
            host.notify();
        },
        prev() {
            if (images.length === 0) return;
            // eslint-disable-next-line eqeqeq
            state.index = state.index == 1 ? images.length : parseInt(String(state.index)) - 1;
            show(state.index);
            host.notify();
        },
        /**
         * A viewer button, from `button`: the page's image-gallery-next or -prev, as Blade's
         * $dispatch() sends it, which the gallery hears with its keys on (and every other gallery
         * on the page, as in Blade). With its keys off Blade's buttons are dead: moved here.
         */
        press(direction: 'next' | 'prev', button: HTMLElement, keys: boolean) {
            button.dispatchEvent(new CustomEvent(`image-gallery-${direction}`, { detail: {}, bubbles: true, composed: true, cancelable: true }));
            if (keys || !alive) return;
            if (direction === 'next') this.next();
            else this.prev();
        },
    };
}

export type ImageGalleryEngine = ReturnType<typeof createImageGallery>;
