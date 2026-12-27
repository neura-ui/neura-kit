import { computed, defineComponent, h, normalizeStyle, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import {
    officeLook,
    officeWords,
    OfficeLife,
    sheetsCurrency,
    type OfficeDocument,
    type OfficeHandle,
    type OfficeKind,
    type OfficeOptions,
    type OfficeTemplates,
    type OfficeValue,
    type SheetsSelection,
    type SlidesSelection,
} from '../../shared/src/office';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::sheets> and <neura::slides> in Vue: a spreadsheet, and a deck of slides. They run the
 * Blade page's own scripts, loaded when the box is in the page; see packages/shared/src/office.ts.
 */

const shown = { type: Boolean, default: true };
const text = { type: String, default: undefined };

const PROPS = {
    /** What it holds, as v-model gives it. */
    modelValue: { type: [Object, Array] as PropType<OfficeValue | null>, default: undefined },
    /** What it starts with, without v-model. */
    defaultValue: { type: [Object, Array] as PropType<OfficeValue | null>, default: undefined },
    /** A hidden field holding the document as JSON, for a form. */
    name: text,
    /** Written over the menus, and the name of the files taken from it. */
    title: text,
    /** For screen readers, when there is no title. */
    label: text,
    /** A length, a number of pixels, or `fill`: all the room the parent has. */
    height: { type: [Number, String], default: undefined },
    menubar: shown,
    toolbar: shown,
    /** The ready-made documents offered: all, none, or a list of ids and of your own. */
    templates: { type: [Boolean, Array] as PropType<OfficeTemplates>, default: true },
    readonly: { type: Boolean, default: false },
    /** The language of the numbers, the dates and the ready-made documents: the provider's by default. */
    locale: text,
    /** How long after the last change v-model hears of it, in milliseconds. */
    debounce: { type: Number, default: 300 },
    rounded: text,
    shadow: text,
};

type Shared = { [K in keyof typeof PROPS]?: unknown } & { title?: string; label?: string; name?: string; height?: number | string; locale?: string; rounded?: string; shadow?: string };
interface Tells {
    changed(value: OfficeDocument): void;
    selected(detail: unknown): void;
    renamed(title: string): void;
}

function useOffice(kind: OfficeKind, props: Shared, own: () => Record<string, unknown>, tells: Tells, attrs: Record<string, unknown>, extra: () => Record<string, unknown> = () => ({})) {
    const kit = useNeuraKit();
    const box = ref<HTMLElement | null>(null);
    // Not reactive: the script's own object is never drawn by Vue.
    let life: OfficeLife | null = null;
    const start = () => (props.modelValue !== undefined ? props.modelValue : props.defaultValue);
    const options = computed((): OfficeOptions => ({
        words: officeWords(kind, kit.value.t),
        editable: !props.readonly,
        menubar: props.menubar,
        toolbar: props.toolbar,
        templates: props.templates,
        locale: (props.locale ?? kit.value.locale).replace('_', '-'),
        title: props.title,
        label: props.label,
        debounce: props.debounce,
        ...own(),
    }));
    onMounted(() => (life = new OfficeLife(kind, box.value!, start(), options.value, tells)));
    onBeforeUnmount(() => {
        life?.stop();
        life = null;
    });
    // A document changed in place is another one too.
    watch(() => props.modelValue, (value) => value !== undefined && life?.receive(value), { deep: true, flush: 'post' });
    watch(options, (now) => life?.configure(now), { flush: 'post' });
    watch(() => props.name, () => life?.write(), { flush: 'post' });

    const handle: OfficeHandle = {
        value: () => (life ? life.current() : ((start() ?? null) as OfficeValue | null)),
        flush: () => life?.handle.flush(),
        engine: () => life?.handle.engine() ?? null,
    };
    const draw = () => {
        const look = officeLook(kind, props, kit.value.config);

        return h(
            'div',
            {
                ...extra(),
                ...attrs,
                ref: box,
                class: cx(look.className, attrs.class as string | undefined),
                style: normalizeStyle([look.height === undefined ? {} : { height: look.height }, attrs.style as never]),
                'data-slot': kind,
            },
            [props.name ? h('input', { type: 'hidden', name: props.name, 'data-value': '' }) : null],
        );
    };

    return { handle, draw };
}

export const Sheets = defineComponent({
    name: 'NeuraSheets',
    inheritAttrs: false,
    props: {
        ...PROPS,
        /** The line where the cell is written, over the grid. */
        formulaBar: shown,
        /** The sheets' tabs, under the grid. */
        tabs: shown,
        /** The sign prices are written with: the config's by default. */
        currency: text,
    },
    emits: {
        'update:modelValue': (_value: OfficeDocument) => true,
        change: (_value: OfficeDocument) => true,
        selectionChange: (_selection: SheetsSelection) => true,
        titleChange: (_title: string) => true,
    },
    setup(props, { attrs, emit, expose }) {
        const kit = useNeuraKit();
        const { handle, draw } = useOffice(
            'sheets',
            props,
            () => ({ formulaBar: props.formulaBar, tabs: props.tabs, currency: sheetsCurrency(props.currency, kit.value.config) }),
            { changed: (value) => (emit('update:modelValue', value), emit('change', value)), selected: (detail) => emit('selectionChange', detail as SheetsSelection), renamed: (title) => emit('titleChange', title) },
            attrs,
        );
        expose(handle);

        return draw;
    },
});

export const Slides = defineComponent({
    name: 'NeuraSlides',
    inheritAttrs: false,
    props: {
        ...PROPS,
        /** The small slides at the side. */
        strip: shown,
        /** What the speaker says, under the slide. */
        notes: shown,
    },
    emits: {
        'update:modelValue': (_value: OfficeDocument) => true,
        change: (_value: OfficeDocument) => true,
        selectionChange: (_selection: SlidesSelection) => true,
        titleChange: (_title: string) => true,
    },
    setup(props, { attrs, emit, expose }) {
        const kit = useNeuraKit();
        const { handle, draw } = useOffice(
            'slides',
            props,
            () => ({ strip: props.strip, notes: props.notes }),
            { changed: (value) => (emit('update:modelValue', value), emit('change', value)), selected: (detail) => emit('selectionChange', detail as SlidesSelection), renamed: (title) => emit('titleChange', title) },
            attrs,
            () => ({ role: 'region', 'aria-label': props.label ?? props.title ?? kit.value.t('slidesTitle') }),
        );
        expose(handle);

        return draw;
    },
});
