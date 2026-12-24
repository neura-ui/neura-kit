import { forwardRef, useEffect, useReducer, useRef, useState, type HTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import {
    GALLERY_EMPTY_TEXT,
    GALLERY_FADE,
    GALLERY_NEXT_CLASS,
    GALLERY_OVERLAY_CLASS,
    GALLERY_PREV_CLASS,
    GALLERY_STAGE_CLASS,
    GALLERY_VIEW_CLASS,
    GALLERY_ZOOM,
    createImageGallery,
    galleryPicture,
    imageGallerySettings,
    type GalleryImage,
    type ImageGalleryEngine,
} from '../../shared/src/image-gallery';
import { transitionClasses } from '../../shared/src/presence';
import { alpineTick, xTrap } from '../../shared/src/trap';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::image-gallery> in React, drawn as its Blade view draws it and run as its inline
 * Alpine runs (shared/src/image-gallery.ts): the pictures in a grid; a press opens the viewer
 * over the page (in the body, the focus kept inside and the page's scroll locked, as x-trap
 * does), which its buttons, the arrow keys and the page's `image-gallery-next` and
 * `image-gallery-prev` events step through, and a press or Escape closes.
 */
export interface ImageGalleryProps extends HTMLAttributes<HTMLDivElement> {
    /** Each picture's `photo`, `url` or `src`, and its `alt` or `caption`. */
    images?: GalleryImage[];
    /** 2, 3, 4, 5 (the default: 2, then 5 on a large screen) or 6. */
    columns?: number | string;
    /** The grid's gap class (gap-5). */
    gap?: string;
    /** The pictures' aspect classes. */
    aspectRatio?: string;
    /** The arrow keys and the page's events step through the viewer (true). Its buttons work either way. */
    keyboardNavigation?: boolean;
}

export const ImageGallery = forwardRef<HTMLDivElement, ImageGalleryProps>(function ImageGallery({ images, columns, gap, aspectRatio, keyboardNavigation, className, ...rest }, ref) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const list = useRef<HTMLUListElement>(null);
    const overlay = useRef<HTMLDivElement>(null);
    const view = useRef<HTMLImageElement>(null);
    const [body, setBody] = useState<HTMLElement | null>(null);
    const settings = imageGallerySettings({ images, columns, gap, aspectRatio, keyboardNavigation }, config);
    const [engine] = useState<ImageGalleryEngine>(() => createImageGallery({ gallery: () => list.current, notify: () => live.current && redraw() }));
    engine.setImages(settings.images);
    const state = engine.state;

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);
    useEffect(() => setBody(document.body), []);

    // The root's window listeners (@if($keyboardNavigation)) and the viewer's Escape.
    useIsomorphicLayoutEffect(() => {
        const offs: Array<() => void> = [];
        const on = <K extends keyof WindowEventMap>(name: K | string, fn: (event: Event) => void) => {
            window.addEventListener(name, fn);
            offs.push(() => window.removeEventListener(name, fn));
        };
        if (settings.keys) {
            on('image-gallery-next', () => engine.next());
            on('image-gallery-prev', () => engine.prev());
            on('keyup', (event) => {
                const key = (event as KeyboardEvent).key;
                if (key === 'ArrowRight') engine.next();
                else if (key === 'ArrowLeft') engine.prev();
            });
        }
        on('keydown', (event) => {
            if ((event as KeyboardEvent).key === 'Escape') engine.close();
        });
        return () => offs.forEach((off) => off());
    }, [settings.keys]);

    const shade = usePresence(state.opened, overlay, false, true, true);
    const zoom = usePresence(state.opened, view, false, true, true);
    const hidden = (shown: boolean) => (shown ? undefined : { display: 'none' as const });
    const shading = useRef(shade);
    shading.current = shade;

    // x-trap.inert.noscroll on the viewer, once it is in the body; its $nextTick held while
    // the viewer's transition starts, as Alpine's are.
    const trap = useRef<ReturnType<typeof xTrap> | null>(null);
    useIsomorphicLayoutEffect(() => {
        if (!overlay.current) return;
        const made = xTrap(overlay.current, { inert: true, noscroll: true }, (fn) => void (shading.current.held(fn) || alpineTick(fn)));
        trap.current = made;
        return () => {
            trap.current = null;
            made.destroy();
        };
    }, [body]);
    useIsomorphicLayoutEffect(() => {
        trap.current?.set(state.opened);
    }, [state.opened, body]);

    return (
        <div {...rest} ref={ref} className={cx('w-full select-none', className)}>
            {settings.images.length === 0 ? (
                <div className={settings.emptyClass}>{GALLERY_EMPTY_TEXT}</div>
            ) : (
                <div className="mx-auto max-w-6xl">
                    <ul ref={list} className={settings.listClass}>
                        {settings.images.map((image, index) => {
                            const picture = galleryPicture(image, index);
                            return (
                                <li key={index}>
                                    <img src={picture.src} alt={picture.alt} data-index={picture.index} className={settings.pictureClass} onClick={(event) => engine.open(event.currentTarget)} />
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
            {body
                ? createPortal(
                      <div ref={overlay} className={cx(GALLERY_OVERLAY_CLASS, transitionClasses(shade.stage, GALLERY_FADE))} style={hidden(shade.mounted)} onClick={() => engine.close()}>
                          <div className={GALLERY_STAGE_CLASS}>
                              <button
                                  type="button"
                                  className={GALLERY_PREV_CLASS}
                                  aria-label={t('previousImage')}
                                  onClick={(event) => {
                                      event.stopPropagation();
                                      engine.press('prev', event.currentTarget, settings.keys);
                                  }}
                              >
                                  <OutlineIcon name="chevron-left" className="w-6 h-6" data-slot="icon" aria-hidden={undefined} />
                              </button>
                              <img ref={view} className={cx(GALLERY_VIEW_CLASS, transitionClasses(zoom.stage, GALLERY_ZOOM))} src={state.activeUrl ?? undefined} alt="" style={hidden(zoom.mounted)} />
                              <button
                                  type="button"
                                  className={GALLERY_NEXT_CLASS}
                                  aria-label={t('nextImage')}
                                  onClick={(event) => {
                                      event.stopPropagation();
                                      engine.press('next', event.currentTarget, settings.keys);
                                  }}
                              >
                                  <OutlineIcon name="chevron-right" className="w-6 h-6" data-slot="icon" aria-hidden={undefined} />
                              </button>
                          </div>
                      </div>,
                      body,
                  )
                : null}
        </div>
    );
});
