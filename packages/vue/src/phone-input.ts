import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import {
    PHONE_CHEVRON_CLASS,
    PHONE_DIAL_CLASS,
    PHONE_EMPTY_CLASS,
    PHONE_FLAG_CLASS,
    PHONE_FOCUSED_CLASS,
    PHONE_LIST_CLASS,
    PHONE_MESSAGE_CLASS,
    PHONE_MESSAGE_MOTION,
    PHONE_OPTION_CLASS,
    PHONE_OPTION_DIAL_CLASS,
    PHONE_OPTION_FLAG_CLASS,
    PHONE_OPTION_NAME_CLASS,
    PHONE_RULE_CLASS,
    PHONE_SEARCH_ROW_CLASS,
    PHONE_SELECTED_CLASS,
    PHONE_VALID_CLASS,
    PHONE_WRONG_CLASS,
    createPhoneInput,
    listenOutside,
    phoneInputSettings,
    type PhoneCountry,
} from '../../shared/src/phone-input';
import { menuClass, transitionClasses, xShow } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { useFormReset } from './utils';

const HIDDEN = { display: 'none' };

/**
 * <neura::phone-input> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/phone-input.ts): a country picker (flag and dial code, a searchable list
 * with the preferred countries first) beside a number field that formats the number as it is
 * typed and checks it on blur. What it holds is the full number (+33612345678): `v-model`
 * gives it and hears it change, and with a `name` a hidden input holds it. Its attributes go
 * to the number field, as the view's do; `class` to its root.
 */
export const PhoneInput = defineComponent({
    name: 'NeuraPhoneInput',
    inheritAttrs: false,
    props: {
        /** The full number (v-model); the app's changes reach the field. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The number to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        name: { type: String, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        defaultCountry: { type: String as PropType<string | null>, default: undefined },
        preferredCountries: { type: Array as PropType<string[]>, default: undefined },
        onlyCountries: { type: Array as PropType<string[] | null>, default: undefined },
        excludeCountries: { type: Array as PropType<string[] | null>, default: undefined },
        showFlags: { type: Boolean, default: true },
        showDialCode: { type: Boolean, default: true },
        searchable: { type: Boolean, default: true },
        searchPlaceholder: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        invalid: { type: Boolean, default: false },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        autoFormat: { type: Boolean, default: true },
        validateOnBlur: { type: Boolean, default: true },
    },
    emits: {
        /** The full number changed ('' without a number). */
        'update:modelValue': (full: string) => typeof full === 'string',
    },
    setup(props, { attrs, emit, expose }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const tel = ref<HTMLInputElement | null>(null);
        const search = ref<HTMLInputElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const message = ref<HTMLElement | null>(null);
        const empty = ref<HTMLElement | null>(null);
        const settings = computed(() => phoneInputSettings({ ...props }, kit.value.config));
        const controlled = () => props.modelValue !== undefined;
        // Alpine's $nextTick, held while the list's transition starts (see useMenuPresence).
        let held: (fn: () => void) => boolean = () => false;
        let alive = false;
        const engine = createPhoneInput(
            {
                tel: () => tel.value,
                searchField: () => search.value,
                render: () => alive && version.value++,
                afterDraw: (fn) => void nextTick(() => held(fn) || fn()),
                changed: (full) => emit('update:modelValue', full),
            },
            () => settings.value.engine,
            controlled() ? props.modelValue : props.defaultValue,
        );
        expose({ field: tel });

        let off = () => {};
        onMounted(() => {
            alive = true;
            engine.attach();
            off = listenOutside(() => root.value, () => engine.close());
        });
        onBeforeUnmount(() => {
            alive = false;
            off();
            engine.destroy();
        });

        useFormReset(tel, () => engine.back(controlled() ? undefined : (props.defaultValue ?? null)));

        // The countries offered, again when the lists change; the app's number, when it changes.
        watch(
            () => JSON.stringify([settings.value.engine.onlyCountries, settings.value.engine.excludeCountries]),
            () => engine.refresh(),
        );
        watch(
            () => props.modelValue,
            (value) => {
                if (controlled()) engine.setValue(value);
            },
        );

        const state = engine.state;
        const menu = useMenuPresence(() => (void version.value, state.open), panel);
        held = menu.held;
        const note = usePresence(() => (void version.value, !!state.validationMessage && state.touched), message, false, false, true);

        // "No countries found": an x-show with no transition, Alpine's way once drawn.
        const none = () => (void version.value, engine.filtered.length === 0);
        const noneAtFirst = none();
        watch(none, (shown) => xShow(empty.value, shown), { flush: 'post' });

        return () => {
            void version.value;
            const look = settings.value;
            const country = state.country;
            const preferred = engine.preferred;
            const filtered = engine.filtered;
            const searching = engine.searching;
            const { class: className, ...others } = attrs;
            const option = (item: PhoneCountry, key: string, index: number) =>
                h(
                    'button',
                    {
                        key,
                        type: 'button',
                        class: cx(PHONE_OPTION_CLASS, state.focusedIndex === index && PHONE_FOCUSED_CLASS, country?.code === item.code && PHONE_SELECTED_CLASS),
                        onClick: () => engine.select(item),
                        onMouseenter: () => engine.hover(index),
                    },
                    [h('span', { class: PHONE_OPTION_FLAG_CLASS }, item.flag), h('span', { class: PHONE_OPTION_NAME_CLASS }, item.name), h('span', { class: PHONE_OPTION_DIAL_CLASS }, `+${item.dialCode}`)],
                );

            return h('div', { ref: root, class: cx('relative', className as string), 'data-nk-phone-input': '' }, [
                look.name !== null ? h('input', { type: 'hidden', name: look.name, value: engine.fullNumber }) : null,
                h('div', { class: look.frame }, [
                    h('button', { type: 'button', class: look.trigger, disabled: look.engine.disabled, 'data-menu-trigger': '', onClick: () => engine.toggle() }, [
                        look.showFlags ? h('span', { class: PHONE_FLAG_CLASS }, country?.flag ?? '🏳️') : null,
                        look.showDialCode ? h('span', { class: PHONE_DIAL_CLASS }, country ? `+${country.dialCode}` : '') : null,
                        h('svg', { class: cx(PHONE_CHEVRON_CLASS, state.open && 'rotate-180'), fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' }, [
                            h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: 'M19 9l-7 7-7-7' }),
                        ]),
                    ]),
                    h('input', {
                        ...others,
                        ref: tel,
                        type: 'tel',
                        disabled: look.engine.disabled,
                        placeholder: look.placeholder ?? (country?.example || ''),
                        inputmode: 'tel',
                        autocomplete: 'tel',
                        class: look.control,
                        value: state.nationalNumber,
                        onInput: [(event: Event) => engine.input((event.target as HTMLInputElement).value, (event as InputEvent).inputType === 'deleteContentForward'), others.onInput].filter(Boolean),
                        onBlur: [() => engine.blur(), others.onBlur].filter(Boolean),
                        onKeydown: [(event: KeyboardEvent) => event.key === 'Enter' && event.preventDefault(), others.onKeydown].filter(Boolean),
                    }),
                ]),
                h(
                    'div',
                    { ref: message, class: cx(PHONE_MESSAGE_CLASS, state.isValid ? PHONE_VALID_CLASS : PHONE_WRONG_CLASS, transitionClasses(note.stage.value, PHONE_MESSAGE_MOTION)), style: note.mounted.value ? undefined : HIDDEN },
                    [h('span', null, state.validationMessage)],
                ),
                h('div', { ref: panel, class: menuClass(look.panel, menu.stage.value), 'data-side': 'bottom', 'data-align': 'start', style: menu.mounted.value ? undefined : HIDDEN }, [
                    look.searchable
                        ? h('div', { class: PHONE_SEARCH_ROW_CLASS }, [
                              h('input', {
                                  ref: search,
                                  type: 'text',
                                  value: state.search,
                                  class: look.search,
                                  placeholder: look.searchPlaceholder ?? kit.value.t('Search countries...'),
                                  onInput: (event: Event) => engine.search((event.target as HTMLInputElement).value),
                                  onKeydown: (event: KeyboardEvent) => {
                                      if (event.key === 'Escape') engine.close();
                                      else if (event.key === 'ArrowDown') {
                                          event.preventDefault();
                                          engine.next();
                                      } else if (event.key === 'ArrowUp') {
                                          event.preventDefault();
                                          engine.previous();
                                      } else if (event.key === 'Enter') {
                                          event.preventDefault();
                                          engine.selectFocused();
                                      }
                                  },
                              }),
                          ])
                        : null,
                    h('div', { class: PHONE_LIST_CLASS }, [
                        preferred.length > 0 && !searching ? h('div', null, [...preferred.map((item) => option(item, `pref-${item.code}`, engine.indexOf(item.code))), h('div', { class: PHONE_RULE_CLASS })]) : null,
                        ...filtered.map((item, index) => option(item, item.code, index + (searching ? 0 : preferred.length))),
                        h('div', { ref: empty, class: PHONE_EMPTY_CLASS, style: noneAtFirst ? undefined : HIDDEN }, kit.value.t('No countries found')),
                    ]),
                ]),
            ]);
        };
    },
});
