import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useId, watch, type PropType, type StyleValue } from 'vue';
import {
    INKS,
    NIBS,
    SIGNATURE_TOOLS,
    createSignaturePad,
    signaturePadId,
    signaturePadLabel,
    signaturePadSettings,
    signatureSay,
    signaturePadSigned,
    signatureToolOff,
    type Ink,
    type Nib,
    type SignatureSay,
    type Stroke,
} from '../../shared/src/signature-pad';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';

/**
 * <neura::signature-pad> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/signature-pad.ts): strokes drawn with the pointer in a 600 by 260 space,
 * three inks and three nibs, undo and redo (the last 60 states), a wipe to clear, a replay, and
 * the signature saved as an SVG or a PNG. Sends `signature-change` from its root, as the view
 * does; v-model holds the SVG (the view's x-modelable).
 */
export const SignaturePad = defineComponent({
    name: 'NeuraSignaturePad',
    inheritAttrs: false,
    props: {
        /** Printed under the line. */
        signer: { type: String as PropType<string | null>, default: undefined },
        /** Shown in the empty pad. */
        hint: { type: String as PropType<string | null>, default: undefined },
        /** The ink to start with; a new one is picked as a click picks it. */
        ink: { type: String as PropType<Ink>, default: undefined },
        /** The nib to start with; a new one is picked as a click picks it. */
        nib: { type: String as PropType<Nib>, default: undefined },
        /** The saved file's name, without its extension. */
        fileName: { type: String, default: undefined },
        /** The pad's accessible name, before its stroke count. */
        label: { type: String as PropType<string | null>, default: undefined },
        /** A hidden field of this name holds the SVG. */
        name: { type: String as PropType<string | null>, default: undefined },
        /** Names the note (`{id}-note`), as the view does; not the root. */
        id: { type: String as PropType<string | null>, default: undefined },
        size: { type: String as PropType<string | null>, default: undefined },
        variant: { type: String as PropType<string | null>, default: undefined },
        color: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        shadow: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: [Boolean, String] as PropType<boolean | string>, default: false },
        /** The SVG (v-model): the app's value is the hidden field's until the next stroke. Nothing is drawn from it. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The SVG to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        /** The `signature-change` event's detail: the SVG and the strokes. Also sent as a DOM event from the root. */
        onSignatureChange: { type: Function as PropType<(detail: { svg: string; strokes: Stroke[] }) => void>, default: undefined },
    },
    emits: {
        'update:modelValue': (svg: string) => typeof svg === 'string',
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const word: SignatureSay = (...asked) => signatureSay(kit.value.t)(...asked);
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const pad = ref<HTMLElement | null>(null);
        const stage = ref<HTMLElement | null>(null);
        const wipe = ref<HTMLElement | null>(null);
        const inkGroup = ref<SVGGElement | null>(null);
        const nibDot = ref<SVGCircleElement | null>(null);
        const colors = ref<HTMLElement | null>(null);
        const colorGlide = ref<HTMLElement | null>(null);
        const widths = ref<HTMLElement | null>(null);
        const widthGlide = ref<HTMLElement | null>(null);
        const input = ref<HTMLInputElement | null>(null);
        const generated = signaturePadId(useId() ?? '');
        const settings = computed(() =>
            signaturePadSettings(
                {
                    signer: props.signer,
                    hint: props.hint,
                    ink: props.ink,
                    nib: props.nib,
                    fileName: props.fileName,
                    label: props.label,
                    name: props.name,
                    id: props.id,
                    size: props.size,
                    variant: props.variant,
                    color: props.color,
                    rounded: props.rounded,
                    shadow: props.shadow,
                    disabled: props.disabled,
                },
                generated,
                kit.value.config,
                word,
            ),
        );
        let mounted = false;
        const engine = createSignaturePad(settings.value.engine, {
            word,
            pad: () => pad.value,
            stage: () => stage.value,
            wipe: () => wipe.value,
            ink: () => inkGroup.value,
            nib: () => nibDot.value,
            colors: () => colors.value,
            colorGlide: () => colorGlide.value,
            widths: () => widths.value,
            widthGlide: () => widthGlide.value,
            emit(event, detail) {
                root.value?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                props.onSignatureChange?.(detail);
            },
            changed: (svg) => emit('update:modelValue', svg),
            notify: () => version.value++,
            // Alpine's $nextTick: once drawn, a task later.
            afterDraw: (fn) => void nextTick(() => void setTimeout(fn)),
        });
        engine.receive(props.modelValue ?? props.defaultValue ?? '');

        // The view binds the field's value (x-bind:value): a property, set as it changes.
        const fill = () => {
            if (input.value && input.value.value !== engine.state.svgText) input.value.value = engine.state.svgText;
        };
        onMounted(() => {
            mounted = true;
            engine.attach();
            fill();
            version.value++;
        });
        onUpdated(fill);
        onBeforeUnmount(() => {
            mounted = false;
            engine.destroy();
        });

        // New props: the engine keeps its strokes and its history (see configure()).
        watch(
            () => JSON.stringify(settings.value.engine),
            (_now, before) => {
                const was = JSON.parse(before);
                const next = settings.value.engine;
                if (mounted) engine.configure(next, { ink: was.ink !== next.ink, nib: was.nib !== next.nib });
            },
        );
        watch(
            () => props.modelValue,
            (svg, before) => {
                if (svg !== before && svg !== undefined) engine.receive(svg);
            },
        );

        const state = engine.state;
        const act = { undo: () => engine.undo(), redo: () => engine.redo(), clear: () => engine.clear(), replay: () => engine.replay() };

        return () => {
            void version.value;
            const look = settings.value;
            const { class: className, style, onKeydown, ...others } = attrs;
            const off = (tool: Parameters<typeof signatureToolOff>[1]) => signatureToolOff(state, tool);
            const radio = (kind: 'swatch' | 'width', one: Ink | Nib, on: boolean, pick: () => void) =>
                h(
                    'button',
                    {
                        type: 'button',
                        class: kind === 'swatch' ? 'nk-sign-swatch' : 'nk-sign-width',
                        role: 'radio',
                        'aria-label': word(one),
                        'aria-checked': String(on),
                        tabindex: on ? 0 : -1,
                        onClick: pick,
                    },
                    [kind === 'swatch' ? h('span', { class: 'nk-sign-dot', 'data-ink': one }) : h('span', { class: 'nk-sign-mark', 'data-nib': one })],
                );

            return h(
                'div',
                {
                    ...others,
                    ref: root,
                    class: cx('nk-sign', className as string, signaturePadSigned(state) && 'is-signed'),
                    style: [look.style, style] as StyleValue,
                    'data-size': look.size,
                    'data-variant': look.variant,
                    'data-color': look.color,
                    'data-rounded': look.roundedToken,
                    'data-disabled': state.disabled ? '' : undefined,
                    onKeydown: (event: KeyboardEvent) => {
                        for (const theirs of [onKeydown].flat()) if (typeof theirs === 'function') theirs(event);
                        engine.onKey(event);
                    },
                },
                [
                    h(
                        'div',
                        {
                            ref: pad,
                            class: cx('nk-sign-pad', look.roundedClass, look.shadowClass),
                            role: 'img',
                            tabindex: state.disabled ? -1 : 0,
                            'aria-roledescription': 'signature pad',
                            'aria-describedby': look.noteId,
                            'aria-label': signaturePadLabel(state, word),
                            onPointerdown: (event: PointerEvent) => engine.start(event),
                        },
                        [
                            h('div', { class: 'nk-sign-stage', ref: stage }, [
                                h('svg', { class: 'nk-sign-svg', viewBox: '0 0 600 260', 'aria-hidden': 'true' }, [
                                    h('g', { ref: inkGroup }),
                                    h('circle', { class: 'nk-sign-nib-dot', ref: nibDot, cx: '0', cy: '0', r: '3.4' }),
                                ]),
                            ]),
                            h('div', { class: 'nk-sign-base', 'aria-hidden': 'true' }),
                            h('div', { class: 'nk-sign-wipe', ref: wipe, 'aria-hidden': 'true' }),
                            h('span', { class: 'nk-sign-hint', 'aria-hidden': 'true' }, [h('span', null, look.hint)]),
                            look.signer !== '' ? h('span', { class: 'nk-sign-signer' }, look.signer) : null,
                        ],
                    ),
                    h('div', { class: 'nk-sign-tools' }, [
                        h('div', { class: 'nk-sign-radios', role: 'radiogroup', 'aria-label': word('ink'), ref: colors }, [
                            h('span', { class: 'nk-sign-glide', ref: colorGlide, 'aria-hidden': 'true' }),
                            ...INKS.map((one) => radio('swatch', one, state.ink === one, () => engine.setInk(one))),
                        ]),
                        h('div', { class: 'nk-sign-radios', role: 'radiogroup', 'aria-label': word('nib'), ref: widths }, [
                            h('span', { class: 'nk-sign-glide', ref: widthGlide, 'aria-hidden': 'true' }),
                            ...NIBS.map((one) => radio('width', one, state.nib === one, () => engine.setNib(one))),
                        ]),
                        ...SIGNATURE_TOOLS.map(([tool, d]) =>
                            h('button', { type: 'button', class: 'nk-sign-tool', 'aria-label': word(tool), title: word(tool), onClick: act[tool], disabled: off(tool) }, [
                                h('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [
                                    h('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                                ]),
                            ]),
                        ),
                        h('div', { class: 'nk-sign-save' }, [
                            h('span', { class: 'nk-sign-save-label' }, word('saveAs')),
                            h('button', { type: 'button', class: 'nk-sign-export', onClick: () => engine.save('png'), disabled: off('export') }, 'PNG'),
                            h('button', { type: 'button', class: 'nk-sign-export', onClick: () => engine.save('svg'), disabled: off('export') }, 'SVG'),
                        ]),
                    ]),
                    h('p', { class: 'nk-sign-note', id: look.noteId }, word('note')),
                    h('span', { class: 'sr-only', 'aria-live': 'polite' }, state.live),
                    look.fieldName ? h('input', { ref: input, type: 'hidden', name: look.fieldName }) : null,
                ],
            );
        };
    },
});
