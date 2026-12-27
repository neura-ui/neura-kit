import { computed, defineComponent, getCurrentInstance, h, inject, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, ref, watch, type ComputedRef, type InjectionKey, type PropType, type Ref, type VNode } from 'vue';
import {
    COMMAND_BACKDROP_CLASS,
    COMMAND_DESCRIPTION_CLASS,
    COMMAND_EMPTY,
    COMMAND_EMPTY_CLASS,
    COMMAND_EMPTY_TEXT_CLASS,
    COMMAND_FIELD_CLASS,
    COMMAND_ICON_BOX_CLASS,
    COMMAND_ICON_CLASS,
    COMMAND_INPUT_CLASS,
    COMMAND_KEYS_CLASS,
    COMMAND_LIST_CLASS,
    COMMAND_NAME_CLASS,
    COMMAND_ROOT_CLASS,
    COMMAND_ROW_OFF,
    COMMAND_ROW_ON,
    COMMAND_TEXT_CLASS,
    commandFade,
    commandKeys,
    commandPanelClass,
    commandRowClass,
    createCommand,
    type CommandEngine,
    type CommandRow,
} from '../../shared/src/command';
import { menuClass } from '../../shared/src/presence';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { Input } from './input';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { textOf, useShown } from './select';
import { Description, Kbd, Text } from './typography';
import { cx, isBlank } from './utils';

/** A command of the `commands` prop. */
export interface CommandEntry {
    /** Tells the commands apart; its place in the list without one. */
    id?: string | number;
    name: string;
    description?: string | null;
    /** An icon before its name. */
    icon?: Icon;
    /** Words that find it, beside its name and its description. */
    synonyms?: string[];
    /** Keys that run it while the palette is open ("Ctrl+Shift+S"), shown at the end of its row. */
    shortcut?: string | null;
    /** A page it goes to. */
    href?: string | null;
    /** Chosen: called once the palette is shut. */
    onSelect?(): void;
}

interface CommandContext {
    engine: CommandEngine;
    /** The engine, what is drawn following it. */
    follow(): CommandEngine;
    commands: ComputedRef<CommandEntry[]>;
    placeholder: ComputedRef<string>;
    input: Ref<{ field: HTMLInputElement | null } | null>;
    list: Ref<HTMLElement | null>;
    picked(command: CommandEntry): void;
}

const COMMAND: InjectionKey<CommandContext> = Symbol('neura-command');

function useCommand(part: string): CommandContext {
    const context = inject(COMMAND, null);
    if (!context) throw new Error(`<${part}> belongs in a <Command>.`);
    return context;
}

const HIDDEN = { display: 'none' };

/** What the slot holds; its own part when it holds nothing. */
const orOwn = (nodes: VNode[] | undefined, own: () => VNode[]) => (nodes && !isBlank(nodes) ? nodes : own());

/** <neura::command>: the command palette, over the page. */
export const Command = defineComponent({
    name: 'NeuraCommand',
    inheritAttrs: false,
    props: {
        /** The commands, in order; or `CommandItem`s in a `CommandItems`. */
        commands: { type: Array as PropType<CommandEntry[]>, default: () => [] },
        /** Whether it is open, held by the app (v-model:open). */
        open: { type: Boolean as PropType<boolean | undefined>, default: undefined },
        defaultOpen: { type: Boolean, default: false },
        /** What the field shows while empty. */
        placeholder: { type: String as PropType<string | null>, default: undefined },
        /** The keys that toggle it with Ctrl or Cmd: ["k"]. */
        shortcuts: { type: Array as PropType<string[]>, default: () => ['k'] },
        /** false: no command until something is typed. */
        showResultsWithoutInput: { type: Boolean, default: true },
    },
    emits: {
        /** Opened by its keys, or shut: Escape, a click outside, a command chosen. */
        'update:open': (_open: boolean) => true,
        /** One of `commands` was chosen, after its own `onSelect`. */
        select: (_command: CommandEntry) => true,
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const backdrop = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const input = ref<{ field: HTMLInputElement | null } | null>(null);
        const list = ref<HTMLElement | null>(null);
        let alive = false;
        const run = (fn: () => void) => {
            if (!fade.held(() => run(fn)) && !menu.held(() => run(fn))) fn();
        };
        const engine = createCommand(
            {
                root: () => root.value,
                list: () => list.value,
                input: () => input.value?.field ?? null,
                render: () => alive && version.value++,
                // Alpine's $nextTick: once drawn, and once what appears has started to.
                afterDraw: (fn) => void nextTick(() => run(fn)),
                changed: (open) => emit('update:open', open),
            },
            {
                shortcuts: () => props.shortcuts,
                showResultsWithoutInput: () => props.showResultsWithoutInput,
                controlled: () => props.open !== undefined,
            },
            props.open ?? props.defaultOpen,
        );
        const follow = () => (void version.value, engine);

        let off = () => {};
        onMounted(() => {
            alive = true;
            off = engine.attach();
            engine.refresh();
            engine.arrange();
        });
        onUpdated(() => engine.arrange());
        onBeforeUnmount(() => {
            alive = false;
            off();
        });
        watch(
            () => props.open,
            (open) => open !== undefined && engine.setOpen(open),
        );
        watch(() => props.showResultsWithoutInput, engine.refresh);

        const fade = usePresence(() => follow().state.open, backdrop, false, true, true);
        const menu = useMenuPresence(() => follow().state.open, panel);
        provide(COMMAND, {
            engine,
            follow,
            commands: computed(() => props.commands),
            placeholder: computed(() => props.placeholder ?? kit.value.t('search')),
            input,
            list,
            picked: (command) => emit('select', command),
        });

        return () => {
            follow();
            const { class: className, style, ...rest } = attrs;

            return h('div', { ...rest, ref: root, class: [COMMAND_ROOT_CLASS, className], style: [style as string, fade.mounted.value || menu.mounted.value ? undefined : HIDDEN] }, [
                h('div', { ref: backdrop, class: COMMAND_BACKDROP_CLASS, style: { ...commandFade(fade.stage.value), ...(fade.mounted.value ? {} : HIDDEN) }, onClick: () => engine.shut() }),
                h('div', { ref: panel, 'data-side': 'bottom', 'data-align': 'center', class: menuClass(commandPanelClass(kit.value.config), menu.stage.value), style: { display: menu.mounted.value ? undefined : 'none' } }, orOwn(slots.default?.(), () => [h(CommandInput), h(CommandItems)])),
            ]);
        };
    },
});

/** The palette's field: what is typed filters the commands, the arrows walk them, Enter runs one. */
export const CommandInput = defineComponent({
    name: 'NeuraCommandInput',
    inheritAttrs: false,
    props: { placeholder: { type: String as PropType<string | null>, default: undefined } },
    setup(props, { attrs, slots }) {
        const { engine, follow, placeholder, input } = useCommand('CommandInput');

        return () => {
            const { class: className, onKeydown, ...rest } = attrs;

            return h('div', { class: COMMAND_FIELD_CLASS }, [
                h(
                    Input,
                    {
                        name: 'input',
                        autocomplete: 'off',
                        ...rest,
                        ref: input,
                        modelValue: follow().state.input,
                        placeholder: props.placeholder ?? placeholder.value,
                        class: [COMMAND_INPUT_CLASS, className],
                        'onUpdate:modelValue': (typed: string) => engine.search(typed),
                        onKeydown: [onKeydown, (event: KeyboardEvent) => !event.defaultPrevented && engine.key(event)].flat().filter(Boolean),
                    },
                    { leftIcon: () => h(OutlineIcon, { name: 'magnifying-glass' }), ...slots },
                ),
            ]);
        };
    },
});

/** The palette's list: its commands, or the words that say none was found. */
export const CommandItems = defineComponent({
    name: 'NeuraCommandItems',
    inheritAttrs: false,
    props: {
        /** What stands for the list when the search finds nothing (or the `empty` slot): "No results found". */
        empty: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const { engine, follow, commands, list, picked } = useCommand('CommandItems');
        const none = ref<HTMLElement | null>(null);
        useShown(list, () => follow().filtered().length > 0);
        useShown(none, () => !follow().filtered().length && engine.state.input.trim() !== '');
        onMounted(() => engine.arrange());
        onUpdated(() => engine.arrange());

        return () => {
            const { class: className, ...rest } = attrs;

            return [
                h(
                    'div',
                    { ...rest, ref: list, class: [COMMAND_LIST_CLASS, className] },
                    orOwn(slots.default?.(), () =>
                        commands.value.map((command, index) => {
                            const { id, onSelect, ...entry } = command;

                            return h(CommandItem, {
                                key: id ?? index,
                                ...entry,
                                onSelect: () => {
                                    onSelect?.();
                                    picked(command);
                                },
                            });
                        }),
                    ),
                ),
                h('div', { ref: none, class: COMMAND_EMPTY_CLASS }, [h(Text, { class: COMMAND_EMPTY_TEXT_CLASS }, () => slots.empty?.() ?? props.empty ?? kit.value.t(COMMAND_EMPTY))]),
            ];
        };
    },
});

/** A command: its icon, its name and description, its keys. */
export const CommandItem = defineComponent({
    name: 'NeuraCommandItem',
    inheritAttrs: false,
    props: {
        /** Its name (or the default slot). */
        name: { type: String, default: undefined },
        description: { type: String as PropType<string | null>, default: undefined },
        /** An icon before its name (or the `icon` slot). */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** Words that find it, beside its name and its description. */
        synonyms: { type: Array as PropType<string[]>, default: undefined },
        /** Keys that run it while the palette is open ("Ctrl+Shift+S"), shown at the end of its row. */
        shortcut: { type: String as PropType<string | null>, default: undefined },
        /** A page it goes to. */
        href: { type: String as PropType<string | null>, default: undefined },
    },
    emits: {
        /** Chosen: sent once the palette is shut. */
        select: () => true,
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const { engine, follow } = useCommand('CommandItem');
        const self = getCurrentInstance()!;
        const row: CommandRow = {
            name: '',
            description: '',
            synonyms: [],
            shortcut: null,
            run: () => {
                emit('select');
                if (props.href) window.location.href = props.href;
            },
            place: () => (self.isUnmounted ? null : (self.proxy?.$el ?? null)),
        };
        // What it says, read as it is drawn, told to the palette once it is.
        let said = '';
        let known = '';
        const say = () => {
            if (said === known) return;
            known = said;
            [row.name, row.description, row.synonyms, row.shortcut] = JSON.parse(said);
            engine.refresh();
        };
        let off = () => {};
        onMounted(() => {
            off = engine.add(row);
            say();
        });
        onUpdated(say);
        onBeforeUnmount(() => off());

        return () => {
            said = JSON.stringify([props.name ?? textOf(slots.default?.()).trim(), props.description ?? '', props.synonyms ?? [], props.shortcut || null]);
            const index = follow().index(row);
            // Not found by the search: nothing drawn but the mark Vue leaves in its place.
            if (index < 0) return null;
            const { class: className, onClick, onMousemove, ...rest } = attrs;
            const icon = iconNode(props.icon, slots.icon?.(), COMMAND_ICON_CLASS, 'icon');

            return h(
                'button',
                {
                    ...rest,
                    type: 'button',
                    class: [commandRowClass(kit.value.config), engine.state.activeIndex === index ? COMMAND_ROW_ON : COMMAND_ROW_OFF, className],
                    onClick: [onClick, (event: MouseEvent) => !event.defaultPrevented && engine.go(row)].flat().filter(Boolean),
                    onMousemove: [onMousemove, () => engine.over(row)].flat().filter(Boolean),
                },
                [
                    icon ? h('span', { class: COMMAND_ICON_BOX_CLASS }, [icon]) : null,
                    h('div', { class: COMMAND_TEXT_CLASS }, [
                        h(Text, { size: 'sm', class: COMMAND_NAME_CLASS }, () => props.name ?? slots.default?.()),
                        h(Description, { class: COMMAND_DESCRIPTION_CLASS }, () => props.description),
                    ]),
                    props.shortcut ? h('div', { class: COMMAND_KEYS_CLASS }, commandKeys(props.shortcut).map((key, place) => h(Kbd, { key: place, size: 'md' }, () => key))) : null,
                ],
            );
        };
    },
});
