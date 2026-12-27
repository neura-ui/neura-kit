import { computed, defineComponent, h, ref, type PropType } from 'vue';
import { ratingCount, ratingLabels, ratingLook, ratingMax, ratingNumbers, ratingOutOf, ratingRules, serverFill, serverNote } from '../../shared/src/rating';
import { phpOn } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::rating> in Vue: a note out of `max` (5), 3 or 3.5 with `half`, 0 for none. Same
 * markup and classes as packages/laravel/resources/views/neura/rating/index.blade.php; the pointer previews,
 * a click sets the note (the same note again clears it, unless `clearable` is false), the
 * arrows, Home, End and the digits move it, as the Alpine rating does.
 *
 * `v-model` holds the note; `change` fires with a new one (the view's rating-change).
 * Without v-model, `defaultValue` sets the start. `readonly` draws any note, 4.3 included,
 * with nothing to press.
 */

const flag = (on: boolean) => (on ? '' : undefined);

/** Each star: a muted base, and the coloured one cut to the part filled. */
const star = (path: string, props: Record<string, unknown>) =>
    h('span', { class: 'nk-rating-star', 'aria-hidden': 'true', ...props }, [
        h('svg', { class: 'nk-rating-base', viewBox: '0 0 24 24', fill: 'currentColor' }, [h('path', { d: path })]),
        h('span', { class: 'nk-rating-fill' }, [h('svg', { viewBox: '0 0 24 24', fill: 'currentColor' }, [h('path', { d: path })])]),
    ]);

export const Rating = defineComponent({
    name: 'NeuraRating',
    inheritAttrs: false,
    props: {
        /** A form field name: a hidden input holds the note. */
        name: { type: String, default: undefined },
        modelValue: { type: Number as PropType<number | null>, default: undefined },
        defaultValue: { type: [Number, String] as PropType<number | string | null>, default: null },
        /** 1 to 10. */
        max: { type: [Number, String], default: 5 },
        readonly: { type: Boolean, default: false },
        half: { type: Boolean, default: false },
        clearable: { type: Boolean, default: true },
        /** true: Terrible to Excellent; a list: a word per note. */
        labels: { type: [Boolean, Array] as PropType<boolean | string[]>, default: undefined },
        showValue: { type: Boolean, default: false },
        /** A count of reviews, written after the stars. */
        count: { type: [Number, String], default: null },
        /** The stars' accessible name (Rating). */
        label: { type: String, default: undefined },
        /** star, heart or circle. */
        icon: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        /** Shows the rating as invalid, as a validation error does in Blade. */
        invalid: { type: Boolean, default: false },
        /** The provider's locale by default. */
        locale: { type: String, default: undefined },
        /** sm, md or lg. */
        size: { type: String, default: undefined },
        /** A design-system colour (amber), a palette shade or any CSS colour. */
        color: { type: String, default: undefined },
    },
    emits: {
        'update:modelValue': (value: number) => typeof value === 'number',
        change: (value: number) => typeof value === 'number',
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const locale = computed(() => props.locale || kit.value.locale);
        const max = computed(() => ratingMax(props.max));
        const labels = computed(() => ratingLabels(props.labels, kit.value.t));
        const rules = computed(() =>
            ratingRules({ max: max.value, half: props.half, clearable: props.clearable, disabled: props.disabled, labels: labels.value, showValue: props.showValue, locale: locale.value, outOf: kit.value.t('ratingOutOf') }),
        );

        const own = ref(rules.value.clean(props.defaultValue ?? 0));
        const hover = ref<number | null>(null);
        const controlled = () => props.modelValue !== undefined && props.modelValue !== null;
        const note = () => (controlled() ? rules.value.clean(props.modelValue) : own.value);

        const set = (next: number) => {
            const cleaned = rules.value.clean(next);
            if (cleaned === note()) return;
            own.value = cleaned;
            emit('update:modelValue', cleaned);
            emit('change', cleaned);
        };
        const onKeydown = (event: KeyboardEvent) => {
            const next = rules.value.key(event.key, note());
            if (next === undefined) return;
            event.preventDefault();
            hover.value = null;
            set(next);
        };
        const preview = (index: number) => (event: PointerEvent) => {
            if (props.disabled || event.pointerType === 'touch') return;
            hover.value = rules.value.at(index, event.currentTarget as Element, event.clientX);
        };
        const pick = (index: number) => (event: MouseEvent) => {
            if (props.disabled) return;
            set(rules.value.picked(rules.value.at(index, event.currentTarget as Element, event.clientX), note()));
            hover.value = null;
        };

        return () => {
            const { t, config } = kit.value;
            const look = ratingLook({ size: props.size, color: props.color, icon: props.icon }, config);
            const countText = ratingCount(props.count, locale.value, t);
            const { class: className, style, ...rest } = attrs;
            const root = { ...rest, class: cx('nk-rating', look.sizes.text), style: [look.style, style as string], 'data-slot': 'rating' };
            const stars = Array.from({ length: max.value }, (_, index) => index + 1);

            if (props.readonly) {
                const number = serverNote(controlled() ? props.modelValue : props.defaultValue, max.value);
                return h('div', { ...root, class: [root.class, className], 'data-readonly': '' }, [
                    h('span', { class: cx('nk-rating-stars', look.sizes.gap), role: 'img', 'aria-label': ratingOutOf(number, max.value, locale.value, t) }, stars.map((index) => star(look.path, { key: index, style: { '--nk-rating-fill': serverFill(index, number) } }))),
                    props.showValue ? h('span', { class: 'nk-rating-value' }, ratingNumbers(locale.value).show(number)) : null,
                    countText !== null ? h('span', { class: 'nk-rating-caption' }, countText) : null,
                ]);
            }

            const value = note();
            const shown = rules.value.shown(value, hover.value);

            return h('div', { ...root, class: [root.class, className], 'data-disabled': flag(props.disabled), 'data-invalid': flag(props.invalid) }, [
                h('div', { class: 'nk-rating-body' }, [
                    h(
                        'div',
                        {
                            class: cx('nk-rating-stars', look.sizes.gap),
                            role: 'slider',
                            tabindex: props.disabled ? -1 : 0,
                            'aria-label': props.label || t('ratingTitle'),
                            'aria-valuemin': 0,
                            'aria-valuemax': max.value,
                            'aria-valuenow': value || 0,
                            'aria-valuetext': rules.value.valueText(value),
                            'aria-disabled': props.disabled ? 'true' : undefined,
                            onKeydown,
                            onPointerleave: () => (hover.value = null),
                        },
                        stars.map((index) => star(look.path, { key: index, style: { '--nk-rating-fill': rules.value.fill(index, shown) }, onPointermove: preview(index), onClick: pick(index) })),
                    ),
                    labels.value.length || props.showValue ? h('span', { class: 'nk-rating-caption', 'aria-hidden': 'true' }, rules.value.caption(shown)) : null,
                    countText !== null ? h('span', { class: 'nk-rating-caption' }, countText) : null,
                    props.name ? h('input', { type: 'hidden', name: props.name, value: value || 0 }) : null,
                ]),
            ]);
        };
    },
});
