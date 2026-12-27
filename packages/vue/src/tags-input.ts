import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, useId, watch, type PropType } from 'vue';
import { anchor } from '../../shared/src/anchor';
import { alpineTransitionStyle, type Stage } from '../../shared/src/presence';
import {
    TAGS_BOX_CLASS,
    TAGS_CLEAR_CLASS,
    TAGS_CLEAR_ICON_CLASS,
    TAGS_COUNTER_CLASS,
    TAGS_DRAGGED,
    TAGS_ERROR_CLASS,
    TAGS_HEAD_CLASS,
    TAGS_LIST_BOX_CLASS,
    TAGS_LIST_CLASS,
    TAGS_REMOVE_CLASS,
    TAGS_SUGGESTION_CHOSEN,
    TAGS_SUGGESTION_CLASS,
    TAGS_TEXT_CLASS,
    createTagsInput,
    tagsFieldName,
    tagsInputSettings,
} from '../../shared/src/tags-input';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';

/**
 * A bare x-transition's styles, display none while it is out of the page. An object always:
 * Vue drops the whole style attribute for none, and with it the place x-anchor wrote.
 */
const shownStyle = (mounted: boolean, stage: Stage) => (mounted ? (alpineTransitionStyle(stage) ?? {}) : { ...alpineTransitionStyle(stage), display: 'none' });

/**
 * <neura::tags-input> in Vue, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/tags-input.ts): a field that makes a tag of what is typed (Enter, a
 * split key, the blur, a paste), its rules and their messages, its suggestions, and the tags
 * to remove, clear and drag about. `v-model` gives the tags and hears each change. Its
 * attributes reach its inner box, where the view puts its attributes.
 */
export const TagsInput = defineComponent({
    name: 'NeuraTagsInput',
    inheritAttrs: false,
    props: {
        /** The tags (v-model; one value is one tag); the app's changes reach the field. */
        modelValue: { type: [Array, String] as PropType<string[] | string | null>, default: undefined },
        /** The tags to start with, without v-model. */
        defaultValue: { type: [Array, String] as PropType<string[] | string | null>, default: undefined },
        /** What a form sends: `name[]`, once for each tag (none while disabled). */
        name: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        invalid: { type: Boolean, default: false },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        suffix: { type: String as PropType<string | null>, default: undefined },
        maxTags: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        minTagLength: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        maxTagLength: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        allowDuplicates: { type: Boolean, default: undefined },
        allowedChars: { type: String as PropType<string | null>, default: undefined },
        blockedWords: { type: Array as PropType<string[] | null>, default: undefined },
        splitKeys: { type: Array as PropType<string[] | null>, default: undefined },
        createOnBlur: { type: Boolean, default: undefined },
        createOnPaste: { type: Boolean, default: undefined },
        trimWhitespace: { type: Boolean, default: undefined },
        tagColor: { type: String as PropType<string | null>, default: undefined },
        tagVariant: { type: String as PropType<string | null>, default: undefined },
        showCounter: { type: Boolean, default: undefined },
        showClearAll: { type: Boolean, default: undefined },
        /** Taken, as the view takes it: not shown. */
        emptyMessage: { type: String as PropType<string | null>, default: undefined },
        maxTagsMessage: { type: String as PropType<string | null>, default: undefined },
        duplicateMessage: { type: String as PropType<string | null>, default: undefined },
        invalidMessage: { type: String as PropType<string | null>, default: undefined },
        ariaLabel: { type: String as PropType<string | null>, default: undefined },
        suggestions: { type: Array as PropType<string[] | null>, default: undefined },
        allowCustom: { type: Boolean, default: undefined },
        sortTags: { type: Boolean, default: undefined },
        sortDirection: { type: String as PropType<string | null>, default: undefined },
        size: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        shadow: { type: String as PropType<string | null>, default: undefined },
    },
    emits: {
        /** A change made in the field: the tags, sorted if they are. */
        'update:modelValue': (tags: string[]) => Array.isArray(tags),
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const field = ref<HTMLInputElement | null>(null);
        const suggestions = ref<HTMLElement | null>(null);
        const message = ref<HTMLElement | null>(null);
        const settings = computed(() => {
            const { modelValue: _model, defaultValue: _default, name: _name, ...rest } = props;
            return tagsInputSettings(rest, kit.value.config, (key) => kit.value.t(key));
        });
        const controlled = () => props.modelValue !== undefined;
        const fieldId = `tags-input-${(useId() ?? '').replace(/[^\w-]/g, '')}`;
        let alive = false;
        const engine = createTagsInput(
            { render: () => alive && version.value++, changed: (tags) => emit('update:modelValue', tags) },
            () => settings.value.rules,
            controlled() ? props.modelValue : props.defaultValue,
        );

        let unanchor: (() => void) | undefined;
        onMounted(() => {
            alive = true;
            engine.attach();
            // x-anchor.bottom-start: the suggestions under the field.
            if (field.value && suggestions.value) unanchor = anchor(field.value, suggestions.value, { placement: 'bottom-start' });
        });
        onBeforeUnmount(() => {
            alive = false;
            unanchor?.();
            engine.destroy();
        });

        watch(
            () => props.modelValue,
            (value) => {
                if (controlled()) engine.setValue(value);
            },
            { deep: true },
        );

        const state = engine.state;
        const listed = usePresence(() => (void version.value, state.showSuggestions), suggestions, false, true, true);
        const told = usePresence(() => (void version.value, state.error !== ''), message, false, true, true);

        return () => {
            void version.value;
            const look = settings.value;
            const total = state.tags.length;

            return h('div', { class: 'contents' }, [
                h('div', { ...attrs, class: cx(TAGS_BOX_CLASS, attrs.class as string) }, [
                    look.showHead
                        ? h('div', { class: TAGS_HEAD_CLASS }, [
                              look.showCounter
                                  ? h('span', { class: TAGS_COUNTER_CLASS }, [h('span', null, String(total)), ` ${look.counterMax !== null ? `/ ${look.counterMax} ` : ''}${look.counterWord}`])
                                  : null,
                              look.showClearAll
                                  ? h('button', { type: 'button', class: TAGS_CLEAR_CLASS, disabled: total === 0, 'aria-label': kit.value.t('clearAll', {}, 'Clear all'), onClick: () => engine.clearAll() }, [
                                        h(OutlineIcon, { name: 'trash', class: TAGS_CLEAR_ICON_CLASS, 'data-slot': 'icon' }),
                                    ])
                                  : null,
                          ])
                        : null,
                    h('input', {
                        ref: field,
                        type: 'text',
                        class: look.field,
                        placeholder: look.placeholder ?? undefined,
                        disabled: engine.hasMaxTags() || look.disabled,
                        value: state.newTag,
                        id: fieldId,
                        role: 'textbox',
                        'aria-label': look.ariaLabel ?? undefined,
                        'aria-describedby': state.error ? `${fieldId}-error` : '',
                        onFocus: () => engine.focus(),
                        onBlur: () => engine.blur(),
                        onPaste: () => engine.paste(),
                        onInput: (event: Event) => {
                            event.stopPropagation();
                            engine.input((event.target as HTMLInputElement).value);
                        },
                        onKeydown: (event: KeyboardEvent) => engine.keydown(event),
                    }),
                    h(
                        'div',
                        { ref: suggestions, class: look.suggestionsBox, style: shownStyle(listed.mounted.value, listed.stage.value) },
                        state.filtered.map((suggestion, index) =>
                            h(
                                'div',
                                {
                                    key: index,
                                    tabindex: 0,
                                    class: cx(TAGS_SUGGESTION_CLASS, state.selected === index && TAGS_SUGGESTION_CHOSEN),
                                    // The field keeps the focus: a press here does not blur it (Blade's
                                    // blur would make a tag of what was typed first).
                                    onMousedown: (event: MouseEvent) => event.preventDefault(),
                                    onClick: (event: MouseEvent) => {
                                        event.stopPropagation();
                                        engine.take(suggestion);
                                    },
                                    onKeydown: (event: KeyboardEvent) => event.key === 'Enter' && engine.take(suggestion),
                                },
                                suggestion,
                            ),
                        ),
                    ),
                    h('div', { class: TAGS_LIST_BOX_CLASS }, [
                        total
                            ? h(
                                  'div',
                                  { class: TAGS_LIST_CLASS },
                                  state.tags.map((tag, index) =>
                                      h(
                                          'div',
                                          {
                                              key: `${tag}-${index}`,
                                              class: cx(look.tag, state.dragIndex === index && TAGS_DRAGGED),
                                              draggable: 'true',
                                              onDragstart: () => engine.dragStart(index),
                                              onDragover: (event: DragEvent) => event.preventDefault(),
                                              onDrop: () => engine.drop(index),
                                              onDragend: () => engine.dragEnd(),
                                          },
                                          // The space the partial leaves between the text and its button: drawn.
                                          [
                                              h('span', { class: TAGS_TEXT_CLASS }, tag),
                                              ' ',
                                              h('button', { type: 'button', class: TAGS_REMOVE_CLASS, onClick: () => engine.remove(index) }, '×'),
                                              props.name ? h('input', { type: 'hidden', name: tagsFieldName(props.name), value: tag, disabled: look.disabled }) : null,
                                          ],
                                      ),
                                  ),
                              )
                            : null,
                    ]),
                    h('div', { ref: message, class: TAGS_ERROR_CLASS, id: `${fieldId}-error`, style: shownStyle(told.mounted.value, told.stage.value) }, [h('span', null, state.error)]),
                ]),
            ]);
        };
    },
});
