import { computed, defineComponent, h, inject, onMounted, onUpdated, provide, ref, type ComputedRef, type InjectionKey } from 'vue';
import { linkField } from '../../laravel/resources/js/shared/field-labels';
import { LABEL_CLASS, LABEL_FOR_CLASS, LABEL_REQUIRED_CLASS, fieldClass, fieldsetClass, legendClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::field>, <neura::label> and <neura::fieldset> in Vue. A Label inside a required
 * Field shows the asterisk, as Blade's label reads `required` from its field (@aware), and
 * names the control beside it for a screen reader (field-labels.ts).
 */

const FIELD: InjectionKey<ComputedRef<{ required: boolean }>> = Symbol('neura-kit-field');

export const Field = defineComponent({
    name: 'NeuraField',
    props: {
        /** Its Label shows an asterisk. */
        required: { type: Boolean, default: false },
        /** Dims the label. */
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        provide(FIELD, computed(() => ({ required: props.required })));
        const own = ref<HTMLElement | null>(null);
        const link = () => own.value && linkField(own.value);
        onMounted(link);
        onUpdated(link);

        // On focus too: for a control drawn since the field was.
        return () => h('div', { ref: own, class: fieldClass(props.disabled), 'data-slot': 'field', onFocusinCapture: link }, slots.default?.());
    },
});

export const Label = defineComponent({
    name: 'NeuraLabel',
    props: {
        /** The label when the slot is empty. */
        text: { type: String, default: undefined },
        /** The id of its field: it is then a real <label>, a click on it goes to the field. */
        for: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const field = inject(FIELD, computed(() => ({ required: false })));

        return () => {
            const content = slots.default?.();

            const real = props.for !== undefined;

            return h(real ? 'label' : 'div', { for: props.for, class: [LABEL_CLASS, real && LABEL_FOR_CLASS], 'data-slot': 'label' }, [
                isBlank(content) ? props.text : content,
                // The space Blade's view writes before the asterisk: it shows, as a gap.
                field.value.required ? ' ' : null,
                field.value.required ? h('span', { class: LABEL_REQUIRED_CLASS, 'aria-hidden': 'true' }, '*') : null,
            ]);
        };
    },
});

export const Fieldset = defineComponent({
    name: 'NeuraFieldset',
    props: {
        /** Drawn as the <legend>; the `label` slot takes markup. */
        label: { type: String, default: undefined },
        /** The legend is kept for screen readers only. */
        labelHidden: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const label = slots.label?.();
            const legend = label && !isBlank(label) ? label : props.label?.trim() ? props.label : null;

            return h('fieldset', { class: fieldsetClass(kit.value.config) }, [
                legend ? h('legend', { class: legendClass(props.labelHidden) }, legend) : null,
                slots.default?.(),
            ]);
        };
    },
});
