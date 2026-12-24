import { Teleport, computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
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
} from '../../shared/src/image-gallery';
import { transitionClasses } from '../../shared/src/presence';
import { alpineTick, xTrap } from '../../shared/src/trap';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';

/**
 * <neura::image-gallery> in Vue, drawn as its Blade view draws it and run as its inline Alpine
 * runs (shared/src/image-gallery.ts): the pictures in a grid; a press opens the viewer over the
 * page (in the body, the focus kept inside and the page's scroll locked, as x-trap does), which
 * its buttons, the arrow keys and the page's `image-gallery-next` and `image-gallery-prev`
 * events step through, and a press or Escape closes.
 */
export const ImageGallery = defineComponent({
    name: 'NeuraImageGallery',
    inheritAttrs: false,
    props: {
        /** Each picture's `photo`, `url` or `src`, and its `alt` or `caption`. */
        images: { type: Array as PropType<GalleryImage[]>, default: () => [] },
        /** 2, 3, 4, 5 (the default: 2, then 5 on a large screen) or 6. */
        columns: { type: [Number, String], default: 5 },
        /** The grid's gap class. */
        gap: { type: String, default: 'gap-5' },
        /** The pictures' aspect classes. */
        aspectRatio: { type: String, default: undefined },
        /** The arrow keys and the page's events step through the viewer. Its buttons work either way. */
        keyboardNavigation: { type: Boolean, default: true },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const list = ref<HTMLElement | null>(null);
        const overlay = ref<HTMLElement | null>(null);
        const view = ref<HTMLElement | null>(null);
        const body = ref(false);
        const settings = computed(() => imageGallerySettings({ images: props.images, columns: props.columns, gap: props.gap, aspectRatio: props.aspectRatio, keyboardNavigation: props.keyboardNavigation }, kit.value.config));
        const engine = createImageGallery({ gallery: () => list.value, notify: () => version.value++ });
        const opened = computed(() => {
            void version.value;
            return engine.state.opened;
        });

        // The root's window listeners (@if($keyboardNavigation)) and the viewer's Escape.
        let offs: Array<() => void> = [];
        const listen = () => {
            offs.forEach((off) => off());
            offs = [];
            const on = (name: string, fn: (event: Event) => void) => {
                window.addEventListener(name, fn);
                offs.push(() => window.removeEventListener(name, fn));
            };
            if (settings.value.keys) {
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
        };

        const shade = usePresence(() => opened.value, overlay, false, true, true);
        const zoom = usePresence(() => opened.value, view, false, true, true);
        const hidden = (shown: boolean) => (shown ? undefined : { display: 'none' });

        // x-trap.inert.noscroll on the viewer, once it is in the body; its $nextTick held while
        // the viewer's transition starts, as Alpine's are.
        let trap: ReturnType<typeof xTrap> | null = null;
        watch(overlay, (el) => {
            trap?.destroy();
            trap = el ? xTrap(el, { inert: true, noscroll: true }, (fn) => void (shade.held(fn) || alpineTick(fn))) : null;
            trap?.set(engine.state.opened);
        });
        watch(opened, (value) => trap?.set(value), { flush: 'post' });

        onMounted(() => {
            engine.attach();
            listen();
            body.value = true;
        });
        watch(() => settings.value.keys, listen);
        onBeforeUnmount(() => {
            offs.forEach((off) => off());
            trap?.destroy();
            trap = null;
            engine.destroy();
        });


        return () => {
            void version.value;
            const s = settings.value;
            engine.setImages(s.images);
            const state = engine.state;

            return h('div', { ...attrs, class: cx('w-full select-none', attrs.class as string) }, [
                s.images.length === 0
                    ? h('div', { class: s.emptyClass }, GALLERY_EMPTY_TEXT)
                    : h('div', { class: 'mx-auto max-w-6xl' }, [
                          h(
                              'ul',
                              { ref: list, class: s.listClass },
                              s.images.map((image, index) => {
                                  const picture = galleryPicture(image, index);
                                  return h('li', { key: index }, [
                                      h('img', {
                                          src: picture.src,
                                          alt: picture.alt,
                                          'data-index': picture.index,
                                          class: s.pictureClass,
                                          onClick: (event: MouseEvent) => engine.open(event.currentTarget as HTMLImageElement),
                                      }),
                                  ]);
                              }),
                          ),
                      ]),
                body.value
                    ? h(Teleport, { to: 'body' }, [
                          h(
                              'div',
                              {
                                  ref: overlay,
                                  class: cx(GALLERY_OVERLAY_CLASS, transitionClasses(shade.stage.value, GALLERY_FADE)),
                                  style: hidden(shade.mounted.value),
                                  onClick: () => engine.close(),
                              },
                              [
                                  h('div', { class: GALLERY_STAGE_CLASS }, [
                                      h(
                                          'button',
                                          {
                                              type: 'button',
                                              class: GALLERY_PREV_CLASS,
                                              'aria-label': kit.value.t('previousImage'),
                                              onClick: (event: MouseEvent) => {
                                                  event.stopPropagation();
                                                  engine.press('prev', event.currentTarget as HTMLElement, settings.value.keys);
                                              },
                                          },
                                          [h(OutlineIcon, { name: 'chevron-left', class: 'w-6 h-6', 'data-slot': 'icon', 'aria-hidden': undefined })],
                                      ),
                                      h('img', {
                                          ref: view,
                                          class: cx(GALLERY_VIEW_CLASS, transitionClasses(zoom.stage.value, GALLERY_ZOOM)),
                                          src: state.activeUrl ?? undefined,
                                          alt: '',
                                          style: hidden(zoom.mounted.value),
                                      }),
                                      h(
                                          'button',
                                          {
                                              type: 'button',
                                              class: GALLERY_NEXT_CLASS,
                                              'aria-label': kit.value.t('nextImage'),
                                              onClick: (event: MouseEvent) => {
                                                  event.stopPropagation();
                                                  engine.press('next', event.currentTarget as HTMLElement, settings.value.keys);
                                              },
                                          },
                                          [h(OutlineIcon, { name: 'chevron-right', class: 'w-6 h-6', 'data-slot': 'icon', 'aria-hidden': undefined })],
                                      ),
                                  ]),
                              ],
                          ),
                      ])
                    : null,
            ]);
        };
    },
});
