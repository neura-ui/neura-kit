import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import { COMPOSER_ACTIONS, COMPOSER_END, COMPOSER_FOOTER, COMPOSER_HEADER, COMPOSER_HINT, COMPOSER_TOOLBAR, composerHintStyle, composerSettings, createComposer } from '../../shared/src/composer';
import { cx } from '../../shared/src/utils';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';

/**
 * <neura::composer> in Vue, drawn as its Blade view draws it and run as its inline Alpine runs
 * (shared/src/composer.ts): a textarea as tall as its text up to `maxRows` lines, Enter to send
 * (Shift+Enter for a new line), with the `header`, `tools`, `submit` or `actions` slots around
 * it; v-model holds the text. The attributes it does not name go on its root, as the view's do.
 */
export const Composer = defineComponent({
    name: 'NeuraComposer',
    inheritAttrs: false,
    props: {
        placeholder: { type: String as PropType<string | null>, default: undefined },
        /** The textarea's name, for a form. */
        name: { type: String, default: undefined },
        /** The textarea's id, which its label names. */
        id: { type: String, default: undefined },
        /** Its height at rest, in lines. */
        rows: { type: [Number, String], default: 1 },
        /** The most lines it grows to before it scrolls. */
        maxRows: { type: [Number, String], default: 8 },
        /** The tools and the submit button beside the text, not under it. */
        inline: { type: [Boolean, String] as PropType<boolean | string>, default: false },
        /** The textarea takes the focus: the attribute, and focused once drawn. "false" is on, as in Blade. */
        autofocus: { type: [Boolean, String] as PropType<boolean | string>, default: false },
        disabled: { type: [Boolean, String] as PropType<boolean | string>, default: false },
        /** Enter sends: "false", "no" and any word but "true", "on", "yes" or "1" turn it off, as in Blade. */
        submitOnEnter: { type: [Boolean, String] as PropType<boolean | string>, default: true },
        /** The text (v-model). */
        modelValue: { type: String, default: undefined },
        /** The text to start with, without v-model. */
        /** The text to start with, the app not holding it: the textarea's own text, drawn on the server too. */
        defaultValue: { type: String, default: undefined },
        /** Enter pressed on a text that is not blank: its text. The view's `composer-submit` event goes out too. */
        onComposerSubmit: { type: Function as PropType<(text: string) => void>, default: undefined },
    },
    emits: {
        'update:modelValue': (text: string) => typeof text === 'string',
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const field = ref<HTMLTextAreaElement | null>(null);
        const hint = ref<HTMLElement | null>(null);
        const settings = computed(() =>
            composerSettings(
                {
                    placeholder: props.placeholder,
                    name: props.name,
                    id: props.id,
                    rows: props.rows,
                    maxRows: props.maxRows,
                    inline: props.inline,
                    autofocus: props.autofocus,
                    disabled: props.disabled,
                    submitOnEnter: props.submitOnEnter,
                },
                { header: !!slots.header, tools: !!slots.tools, submit: !!slots.submit, actions: !!slots.actions },
                kit.value.config,
            ),
        );
        const engine = createComposer(settings.value.engine, {
            textarea: () => field.value,
            submit: () => props.onComposerSubmit?.(field.value?.value ?? ''),
            notify: () => version.value++,
            afterDraw: (fn) => void nextTick(() => void setTimeout(fn)),
        });
        watch(
            () => JSON.stringify(settings.value.engine),
            () => engine.configure(settings.value.engine),
        );
        // A value set from code: fitted and read as typing does (Blade's x-model leaves the
        // height and the hint as they were until the next key).
        watch(
            () => props.modelValue,
            () => void nextTick(() => engine.resize()),
        );
        onMounted(() => {
            engine.attach();
            // `autofocus`: the attribute, as the view writes it; focused once drawn, for a page drawn here.
            if (settings.value.autofocus) field.value?.focus();
        });
        onBeforeUnmount(() => engine.destroy());

        const empty = computed(() => {
            void version.value;
            return engine.state.empty;
        });
        const presence = usePresence(() => !empty.value, hint, false, true, true);

        return () => {
            void version.value;
            const s = settings.value;
            const toolsSlot = () => h('div', { 'data-slot': 'composer-tools', class: s.toolClass }, slots.tools?.());
            const submitSlot = () => h('div', { 'data-slot': 'composer-submit', class: s.submitClass }, slots.submit?.());
            const hintStyle = presence.mounted.value ? composerHintStyle(presence.stage.value) : { ...composerHintStyle(presence.stage.value), display: 'none' };

            return h(
                'div',
                { ...attrs, ref: root, class: cx(s.rootClass, attrs.class as string), 'data-slot': 'composer', 'data-nk-composer': '' },
                [
                    slots.header ? h('div', { 'data-slot': 'composer-header', class: COMPOSER_HEADER }, slots.header()) : null,
                    h('div', { 'data-slot': 'composer-body', class: s.bodyClass }, [
                        h('div', { class: s.fieldClass }, [
                            h('label', { class: 'sr-only', for: s.id ?? undefined }, s.placeholder),
                            h('textarea', {
                                ref: field,
                                id: s.id ?? undefined,
                                'data-slot': 'composer-input',
                                name: s.name ?? undefined,
                                rows: s.rows,
                                placeholder: s.placeholder,
                                autofocus: s.autofocus || undefined,
                                disabled: s.disabled || undefined,
                                class: s.textareaClass,
                                style: { minHeight: s.minHeight },
                                ...(props.modelValue !== undefined ? { value: props.modelValue } : {}),
                                onInput: (event: Event) => {
                                    const el = event.target as HTMLTextAreaElement;
                                    const seen = el.value;
                                    emit('update:modelValue', seen);
                                    engine.resize();
                                    // An app that keeps its v-model refuses the key: Vue puts its
                                    // value back as it draws again, so the text is read again then.
                                    void nextTick(() => el.value !== seen && engine.resize());
                                },
                                onKeydown: (event: KeyboardEvent) => engine.onKeydown(event),
                            }, props.modelValue === undefined && props.defaultValue !== undefined ? props.defaultValue : undefined),
                        ]),
                        s.inline && s.toolbar
                            ? h('div', { 'data-slot': 'composer-toolbar', class: COMPOSER_TOOLBAR }, s.structured ? [slots.tools ? toolsSlot() : null, slots.submit ? submitSlot() : null] : slots.actions?.())
                            : null,
                    ]),
                    !s.inline && s.toolbar
                        ? h(
                              'div',
                              { 'data-slot': 'composer-footer', class: COMPOSER_FOOTER },
                              s.structured
                                  ? [
                                        toolsSlot(),
                                        h('div', { class: COMPOSER_END }, [
                                            s.engine.submitOnEnter
                                                ? h('p', { ref: hint, class: COMPOSER_HINT, style: hintStyle }, [h('span', { class: 'text-fg-muted' }, '↵'), ' send · ', h('span', { class: 'text-fg-muted' }, '⇧↵'), ' line'])
                                                : null,
                                            slots.submit ? submitSlot() : null,
                                        ]),
                                    ]
                                  : [h('div', { 'data-slot': 'composer-actions', class: COMPOSER_ACTIONS }, slots.actions?.())],
                          )
                        : null,
                ],
            );
        };
    },
});
