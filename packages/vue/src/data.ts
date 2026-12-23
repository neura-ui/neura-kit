import { defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType } from 'vue';
import {
    JSON_CHECK_PATH,
    JSON_CHEVRON_PATH,
    JSON_COPY_PATH,
    JSON_PATH_PATHS,
    jsonPhrases,
    jsonRounded,
    jsonViewerMachine,
    jsonViewerSettings,
    viewCopy,
    type JsonRow,
} from '../../shared/src/data';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * The data widgets: <neura::json-viewer> in Vue, drawn as its Blade view draws it and run as
 * its Alpine script runs it (shared/src/data.ts).
 */

const hidden = (shown: unknown) => (shown ? undefined : { display: 'none' });

export const JsonViewer = defineComponent({
    name: 'NeuraJsonViewer',
    inheritAttrs: false,
    props: {
        /** Any JSON value, or JSON text. */
        data: { type: null as unknown as PropType<any>, default: null },
        /** The root row's key. */
        rootName: { type: String, default: 'root' },
        /** How many levels start open. */
        defaultExpandDepth: { type: [Number, String] as PropType<number | string>, default: 1 },
        searchable: { type: [Boolean, String] as PropType<boolean | string>, default: true },
        /** Rows a branch shows before "Show more". */
        pageSize: { type: [Number, String] as PropType<number | string>, default: 50 },
        /** Each row's copy buttons. */
        copyable: { type: [Boolean, String] as PropType<boolean | string>, default: true },
        /** The path bar, under the tree. */
        showPath: { type: [Boolean, String] as PropType<boolean | string>, default: true },
        /** The tree's height before it scrolls (px, 120 at least). */
        maxHeight: { type: [Number, String] as PropType<number | string>, default: 420 },
        /** The tree's name; "JSON" by default. */
        label: { type: String, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const tree = ref<HTMLElement | null>(null);
        const search = ref<HTMLInputElement | null>(null);
        const { t } = kit.value;
        const machine = jsonViewerMachine(
            jsonViewerSettings({ ...props }, t('jsonLabel')),
            jsonPhrases(t),
            { tree: () => tree.value, search: () => search.value, copy: (text) => viewCopy(text, root.value) },
            () => version.value++,
        );
        // New data, or data the app changed in place: the tree built again, what the user opened kept.
        watch(
            () => props.data,
            (data) => machine.setData(jsonViewerSettings({ data }, '').data),
            { deep: true },
        );
        onMounted(() => machine.drawn());
        onUpdated(() => machine.drawn());
        onBeforeUnmount(() => machine.stop());

        const stop = (fn: () => void) => (event: Event) => {
            event.stopPropagation();
            fn();
        };
        const check = (shown: boolean) => h('svg', { style: hidden(shown), viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6' }, [h('path', { d: JSON_CHECK_PATH, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]);
        const row = (item: JsonRow) =>
            h(
                'div',
                {
                    key: item.id,
                    class: cx('nk-json-row', machine.selected === item.id && 'is-current'),
                    role: 'treeitem',
                    'aria-level': item.level,
                    'aria-posinset': item.pos || 1,
                    'aria-setsize': item.size || 1,
                    'aria-expanded': item.branch ? (item.open ? 'true' : 'false') : '',
                    'aria-selected': machine.selected === item.id ? 'true' : 'false',
                    style: { paddingInlineStart: `calc(0.4rem + ${item.level - 1} * var(--nk-json-indent))` },
                    onClick: () => machine.select(item),
                },
                [
                    h('button', { type: 'button', class: cx('nk-json-chevron', item.open && 'is-open'), style: hidden(item.branch && !item.more), onClick: stop(() => machine.toggle(item)), tabindex: '-1', 'aria-hidden': 'true' }, [
                        h('svg', { viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6' }, [h('path', { d: JSON_CHEVRON_PATH, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]),
                    ]),
                    h('span', { class: 'nk-json-spacer', style: hidden(!item.branch && !item.more), 'aria-hidden': 'true' }),
                    h('button', { type: 'button', class: 'nk-json-more', style: hidden(item.more), onClick: stop(() => machine.showMore(item)) }, machine.phrases.more),
                    h('span', { class: 'nk-json-key', style: hidden(!item.more) }, item.key),
                    h('span', { class: 'nk-json-preview', style: hidden(!item.more), 'data-type': item.type, title: item.title }, item.preview),
                    h('span', { class: 'nk-json-meta', style: hidden(item.branch && !item.more) }, item.meta),
                    h('span', { class: 'nk-json-actions', style: hidden(machine.copyable && !item.more), 'aria-hidden': machine.selected !== item.id ? 'true' : undefined }, [
                        h('button', { type: 'button', tabindex: '-1', 'aria-label': machine.phrases.copyValue, onClick: stop(() => void machine.copy(item, 'value')) }, [
                            h('svg', { style: hidden(machine.copied !== `${item.id}:value`), viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4' }, [
                                h('rect', { x: '5', y: '5', width: '8', height: '8', rx: '1.5' }),
                                h('path', { d: JSON_COPY_PATH }),
                            ]),
                            check(machine.copied === `${item.id}:value`),
                        ]),
                        h('button', { type: 'button', tabindex: '-1', 'aria-label': machine.phrases.copyPath, onClick: stop(() => void machine.copy(item, 'path')) }, [
                            h('svg', { style: hidden(machine.copied !== `${item.id}:path`), viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4' }, [
                                h('path', { d: JSON_PATH_PATHS[0] }),
                                h('path', { d: JSON_PATH_PATHS[1] }),
                            ]),
                            check(machine.copied === `${item.id}:path`),
                        ]),
                    ]),
                ],
            );

        return () => {
            void version.value;
            const phrases = machine.phrases;
            const rows = machine.visible;
            return h(
                'div',
                {
                    ...attrs,
                    ref: root,
                    class: cx('nk-json', jsonRounded(kit.value.config), 'border border-edge bg-surface', attrs.class as string),
                    onKeydown: (event: KeyboardEvent) => {
                        (attrs.onKeydown as ((event: KeyboardEvent) => void) | undefined)?.(event);
                        machine.onKey(event);
                    },
                },
                [
                    h('div', { class: 'nk-json-bar', style: hidden(machine.searchable) }, [
                        h('input', {
                            ref: search,
                            class: 'nk-json-search',
                            type: 'search',
                            autocomplete: 'off',
                            spellcheck: 'false',
                            value: machine.query,
                            onInput: (event: Event) => machine.setQuery((event.target as HTMLInputElement).value),
                            placeholder: phrases.search,
                            'aria-label': phrases.search,
                        }),
                        h('span', { class: 'nk-json-count', 'aria-live': 'polite' }, machine.matchLabel),
                    ]),
                    h('div', { class: 'nk-json-tree', role: 'tree', tabindex: '0', ref: tree, 'aria-label': machine.label, style: { maxHeight: `${machine.maxHeight}px` } }, [
                        h('div', { class: 'nk-json-highlight', 'aria-hidden': 'true', style: machine.highlight }),
                        ...rows.map(row),
                        h('p', { class: 'nk-json-empty', style: hidden(machine.query && !rows.length) }, phrases.empty),
                    ]),
                    h('div', { class: 'nk-json-path', style: hidden(machine.showPath && machine.selectedNode) }, [
                        h('span', { class: 'nk-json-path-text' }, machine.selectedPath),
                        h('span', { class: 'nk-json-path-type' }, machine.selectedType),
                        h('button', { type: 'button', onClick: () => machine.copySelected('path') }, machine.copied.endsWith(':path') ? phrases.copied : phrases.copyPath),
                    ]),
                    h('p', { class: 'nk-json-status', 'aria-live': 'polite' }, machine.status),
                ],
            );
        };
    },
});
