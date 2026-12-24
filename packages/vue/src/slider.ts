import { computed, defineComponent, h, ref, shallowRef, useId, watch, type PropType, type VNodeChild } from 'vue';
import { slider as core } from '@neura-kit/core';
import { sliderLabels, sliderLook, sliderScale } from '../../shared/src/slider-model';
import { useNeuraKit } from './provider';
import { orProp } from './utils';

/**
 * <neura::slider> in Vue: a value, or a range, on a linear scale or a list of `steps`.
 * Same markup and classes as packages/laravel/resources/views/neura/slider/index.blade.php; the behaviour
 * is the core's slider controller, the one the Alpine slider runs on.
 *
 * `v-model` gets the value when a thumb is released or stepped with the keyboard, or on
 * every move with `live`: a number, or [low, high] with `range`. `change` fires with it.
 * Without v-model, `defaultValue` sets the start.
 */

export type SliderValue = number | number[];

const flag = (on: boolean) => (on ? '' : undefined);

export const Slider = defineComponent({
    name: 'NeuraSlider',
    inheritAttrs: false,
    props: {
        /** A form field name: one hidden input, or name[0] and name[1] for a range. */
        name: { type: String, default: undefined },
        modelValue: { type: [Number, Array] as PropType<SliderValue | null>, default: undefined },
        defaultValue: { type: [Number, Array] as PropType<SliderValue | null>, default: null },
        min: { type: Number, default: 0 },
        max: { type: Number, default: 100 },
        step: { type: Number, default: 1 },
        /** Allowed values, spaced evenly (0.1, 0.25, 0.5, 1, 2, 5); wins over min, max and step. */
        steps: { type: Array as PropType<number[] | null>, default: null },
        range: { type: Boolean, default: false },
        minGap: { type: Number, default: 0 },
        /** true: a mark on every step; a list: labelled marks; { value: label }: own labels. */
        marks: { type: [Boolean, Array, Object] as PropType<boolean | number[] | Record<string, string> | null>, default: null },
        bubble: { type: String as PropType<'always' | 'active' | 'none'>, default: 'active' },
        /** Number fields beside the label (not with `steps`). */
        input: { type: Boolean, default: false },
        prefix: { type: String, default: '' },
        suffix: { type: String, default: '' },
        decimals: { type: Number, default: null },
        /** Bars behind the track: an audience, a price distribution. */
        histogram: { type: Array as PropType<number[] | null>, default: null },
        label: { type: String, default: undefined },
        description: { type: String, default: undefined },
        showValue: { type: Boolean, default: true },
        live: { type: Boolean, default: false },
        disabled: { type: Boolean, default: false },
        /** Shows the slider as invalid, as a validation error does in Blade. */
        invalid: { type: Boolean, default: false },
        /** The provider's locale by default. */
        locale: { type: String, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        color: { type: String, default: undefined },
    },
    emits: {
        'update:modelValue': (value: SliderValue) => value !== undefined,
        change: (value: SliderValue) => value !== undefined,
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const locale = computed(() => props.locale || kit.value.locale);

        // What the Blade view works out in PHP before Alpine starts.
        const scale = computed(() =>
            sliderScale({
                min: props.min,
                max: props.max,
                step: props.step,
                steps: props.steps,
                range: props.range,
                minGap: props.minGap,
                marks: props.marks,
                input: props.input,
                prefix: props.prefix,
                suffix: props.suffix,
                decimals: props.decimals,
                histogram: props.histogram,
                live: props.live,
                disabled: props.disabled,
                locale: locale.value,
            }),
        );
        const slider = shallowRef(core.createSlider(scale.value.options));

        // The state the Alpine slider keeps: the thumbs' values, the one on top, the one held.
        const controlled = () => props.modelValue !== undefined;
        const ends = ref<number[]>(slider.value.read(controlled() ? props.modelValue : props.defaultValue));
        const last = ref(1);
        const active = ref(-1);
        const writer = core.createWriter();
        writer.seen(controlled() ? props.modelValue : props.defaultValue);

        // A new scale reads the thumbs again; a new bound value moves them.
        watch(
            () => scale.value.key,
            () => {
                slider.value = core.createSlider(scale.value.options);
                ends.value = slider.value.read(slider.value.output(ends.value));
            },
        );
        watch(
            () => JSON.stringify(props.modelValue),
            () => {
                if (!controlled() || !writer.take(props.modelValue)) return;
                ends.value = slider.value.read(props.modelValue);
            },
        );

        const set = (index: number, v: number) => {
            const next = slider.value.move(ends.value, index, v);
            ends.value = next;
            last.value = index;
            return next;
        };
        const commit = (next = ends.value) => {
            const out = slider.value.output(next);
            if (!writer.take(out)) return;
            emit('update:modelValue', out);
            emit('change', out);
        };
        const typed = (index: number, el: HTMLInputElement) => {
            const value = slider.value.typed(el.value);
            if (value !== null) commit(set(index, value));
            el.value = String(ends.value[index]);
        };

        let drag: { pointer: number; thumb: number } | null = null;
        const valueAt = (track: HTMLElement, clientX: number) => {
            const rect = track.getBoundingClientRect();
            return slider.value.valueAt(clientX, rect.left, rect.width, track.clientHeight);
        };
        const onTrackDown = (event: PointerEvent) => {
            if (slider.value.disabled || event.button !== 0) return;
            if ((event.target as HTMLElement).closest('input')) return;
            const track = event.currentTarget as HTMLElement;
            const at = valueAt(track, event.clientX);
            const thumb = slider.value.thumbFor(ends.value, at);
            event.preventDefault();
            drag = { pointer: event.pointerId, thumb };
            track.setPointerCapture?.(event.pointerId);
            active.value = thumb;
            const next = set(thumb, at);
            track.querySelectorAll<HTMLInputElement>('input[type="range"]')[thumb]?.focus({ preventScroll: true });
            if (slider.value.live) commit(next);
        };
        const onTrackMove = (event: PointerEvent) => {
            if (!drag || event.pointerId !== drag.pointer) return;
            const next = set(drag.thumb, valueAt(event.currentTarget as HTMLElement, event.clientX));
            if (slider.value.live) commit(next);
        };
        const onTrackUp = (event: PointerEvent) => {
            if (!drag || event.pointerId !== drag.pointer) return;
            drag = null;
            commit();
        };

        const id = useId();
        const thumbId = (index: number) => `${id}-${index}`;

        return () => {
            const s = slider.value;
            const sc = scale.value;
            const now = ends.value;
            const look = sliderLook({ size: props.size, rounded: props.rounded, color: props.color }, kit.value.config);
            const names = sliderLabels(props.range, props.label, kit.value.t);
            const bubble = props.bubble === 'always' || props.bubble === 'none' ? props.bubble : 'active';
            const description: VNodeChild = orProp(slots.description?.(), props.description);
            const describedBy = description ? `${id}-description` : undefined;

            const header = props.label || sc.input
                ? h('div', { class: 'nk-slider-header' }, [
                      props.label ? h('label', { class: 'nk-slider-label', for: thumbId(0) }, props.label) : null,
                      sc.input
                          ? h(
                                'div',
                                { class: 'nk-slider-fields' },
                                sc.thumbs.flatMap((thumb) => [
                                    thumb === 0 ? null : h('span', { class: 'nk-slider-dash', 'aria-hidden': 'true' }, '–'),
                                    h('span', { class: ['nk-slider-field', look.field, look.fieldRounded] }, [
                                        props.prefix !== '' ? h('span', { class: 'nk-slider-affix', 'aria-hidden': 'true' }, props.prefix.trim()) : null,
                                        h('input', {
                                            type: 'text',
                                            inputmode: 'decimal',
                                            autocomplete: 'off',
                                            class: 'nk-slider-number',
                                            'aria-label': names.field(thumb),
                                            value: String(now[thumb]),
                                            onChange: (event: Event) => typed(thumb, event.target as HTMLInputElement),
                                            onKeydown: (event: KeyboardEvent) => {
                                                if (event.key !== 'Enter') return;
                                                event.preventDefault();
                                                typed(thumb, event.target as HTMLInputElement);
                                            },
                                            disabled: props.disabled,
                                        }),
                                        props.suffix !== '' ? h('span', { class: 'nk-slider-affix', 'aria-hidden': 'true' }, props.suffix.trim()) : null,
                                    ]),
                                ]),
                            )
                          : props.showValue
                            ? h('output', { class: 'nk-slider-output', for: thumbId(0) }, s.valueText(now))
                            : null,
                  ])
                : null;

            return h(
                'div',
                {
                    ...attrs,
                    class: ['nk-slider', look.text, attrs.class],
                    style: [look.vars, attrs.style],
                    'data-slot': 'slider',
                    'data-bubble': bubble,
                    'data-range': flag(props.range),
                    'data-disabled': flag(props.disabled),
                    'data-invalid': flag(props.invalid),
                },
                [
                    h('div', { class: 'nk-slider-body', style: s.vars(now) }, [
                        header,
                        sc.bars.length
                            ? h(
                                  'div',
                                  { class: 'nk-slider-histogram', 'aria-hidden': 'true' },
                                  sc.bars.map((bar, index) => h('span', { key: index, style: { height: `${bar.height}%` }, 'data-on': flag(s.within(now, bar.at)) })),
                              )
                            : null,
                        h(
                            'div',
                            {
                                class: 'nk-slider-track',
                                onPointerdown: onTrackDown,
                                onPointermove: onTrackMove,
                                onPointerup: onTrackUp,
                                onPointercancel: onTrackUp,
                                onLostpointercapture: onTrackUp,
                            },
                            [
                                h('span', { class: 'nk-slider-rail', 'aria-hidden': 'true' }),
                                h('span', { class: 'nk-slider-fill', 'aria-hidden': 'true' }),
                                ...sc.marks.map((mark, index) =>
                                    h('span', {
                                        key: `tick-${index}`,
                                        class: 'nk-slider-tick',
                                        'aria-hidden': 'true',
                                        style: { '--nk-slider-at': String(mark.at) },
                                        'data-on': flag(s.within(now, mark.at)),
                                    }),
                                ),
                                ...sc.thumbs.flatMap((thumb) => [
                                    bubble !== 'none'
                                        ? h('span', { class: 'nk-slider-bubble', 'aria-hidden': 'true', style: s.at(now, thumb), 'data-active': flag(active.value === thumb) }, s.text(now, thumb))
                                        : null,
                                    h('input', {
                                        type: 'range',
                                        class: 'nk-slider-input',
                                        id: thumbId(thumb),
                                        min: sc.slotMin,
                                        max: sc.slotMax,
                                        step: sc.slotStep,
                                        value: s.slot(now, thumb),
                                        'aria-valuetext': s.text(now, thumb),
                                        'data-top': flag(s.top(now, last.value, thumb)),
                                        'aria-label': names.thumb(thumb),
                                        'aria-describedby': describedBy,
                                        onInput: (event: Event) => {
                                            const next = set(thumb, s.fromSlot(Number((event.target as HTMLInputElement).value)));
                                            if (s.live) commit(next);
                                        },
                                        onChange: () => commit(),
                                        onFocus: () => {
                                            active.value = thumb;
                                        },
                                        onBlur: () => {
                                            active.value = -1;
                                        },
                                        disabled: props.disabled,
                                    }),
                                ]),
                            ],
                        ),
                        sc.labelled.length
                            ? h(
                                  'div',
                                  { class: 'nk-slider-marks', 'aria-hidden': 'true' },
                                  sc.labelled.map((mark, index) =>
                                      h(
                                          'span',
                                          {
                                              key: index,
                                              style: { '--nk-slider-at': String(mark.at) },
                                              'data-edge': mark.at <= 0 ? 'start' : mark.at >= 1 ? 'end' : undefined,
                                              'data-on': flag(s.within(now, mark.at)),
                                          },
                                          mark.label ?? '',
                                      ),
                                  ),
                              )
                            : null,
                        description ? h('p', { class: 'nk-slider-description', id: `${id}-description` }, description) : null,
                        ...(props.name
                            ? sc.thumbs.map((thumb) =>
                                  h('input', { key: `field-${thumb}`, type: 'hidden', name: props.range ? `${props.name}[${thumb}]` : props.name, value: now[thumb] }),
                              )
                            : []),
                    ]),
                ],
            );
        };
    },
});
