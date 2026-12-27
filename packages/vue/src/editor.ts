import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, ref, useId, watch, withDirectives, type ObjectDirective, type PropType, type VNode, type VNodeChild } from 'vue';
import { bindNode, firstStyle, type AlpineHost, type BoundNode } from '../../shared/src/alpine-host';
import {
    createEditor,
    editorHandle,
    editorKey,
    editorSettings,
    sameSettings,
    splitEditorProps,
    type EditorAuthor,
    type EditorCommentEvent,
    type EditorEvents,
    type EditorHeaderFooter,
    type EditorMachine,
    type EditorMargins,
    type EditorMentionEvent,
    type EditorMentionSearch,
    type EditorMode,
    type EditorOrientation,
    type EditorPageSetup,
    type EditorPageSize,
    type EditorPerson,
    type EditorServices,
    type EditorSettings,
    type EditorTemplates,
    type EditorValue,
    type EditorVersionEvent,
    type EditorVersionStore,
} from '../../shared/src/editor';
import { drawEditor, type EditorNode, type EditorPanelName } from '../../shared/src/editor-view';
import { useNeuraKit } from './provider';

/**
 * The editor (<neura::editor>, editor/variants/native): a word processor on pages, with its
 * menus, toolbar, ruler, comments, suggestions and versions. It runs the Blade page's own
 * script; see packages/shared/src/editor.ts.
 */
type LiveElement = HTMLElement & { _nkLive?: BoundNode };

/** What Alpine does on an element. Its style is drawn here, once: Vue would write it again at each drawing. */
const vLive: ObjectDirective<LiveElement, { alpine: AlpineHost; node: EditorNode }> = {
    getSSRProps({ value: { node } }) {
        const style = { ...node.css, ...firstStyle(node.live!) };
        return Object.keys(style).length ? { style } : undefined;
    },
    created(el, { value: { node } }) {
        for (const [name, value] of Object.entries({ ...node.css, ...firstStyle(node.live!) })) el.style.setProperty(name, value);
    },
    mounted(el, { value: { alpine, node } }) {
        el._nkLive = bindNode(el, alpine, node.live!);
        el._nkLive.update(node.live!);
    },
    updated(el, { value: { node } }) {
        el._nkLive?.update(node.live!);
    },
    beforeUnmount(el) {
        el._nkLive?.stop();
    },
};

function draw(node: EditorNode, machine: EditorMachine, id: string, rest?: Record<string, unknown>): VNode {
    const own: Record<string, unknown> = { ...node.attrs, key: node.key };
    if (node.html !== undefined) own.innerHTML = node.html;
    if (node.css && !node.live) own.style = node.css;
    const children = node.children.map((child): VNodeChild => {
        if (child === null || child === undefined || typeof child !== 'object') return child || child === 0 ? child : null;
        return 'panel' in child ? h(Panel, { key: child.panel, machine, name: child.panel, fields: id }) : draw(child, machine, id);
    });
    const made = h(node.tag, rest ? mergeProps(own, rest) : own, node.html === undefined ? children : undefined);

    return node.live ? withDirectives(made, [[vLive, { alpine: machine.alpine, node }]]) : made;
}

/** A part of the editor, drawn again when something it read has changed. */
// Marked pure, so an app that does not use the editor does not carry it.
const Panel = /*#__PURE__*/ defineComponent({
    name: 'NeuraEditorPanel',
    inheritAttrs: false,
    props: {
        machine: { type: Object as PropType<EditorMachine>, required: true },
        name: { type: String as PropType<EditorPanelName>, required: true },
        fields: { type: String, required: true },
    },
    setup(props, { attrs }) {
        const { machine } = props;
        const panel = machine.alpine.panel();
        const version = ref(panel.version());
        let leave = () => {};
        onMounted(() => {
            leave = panel.subscribe(() => (version.value = panel.version()));
            version.value = panel.version();
        });
        onBeforeUnmount(() => leave());

        return () => {
            void version.value;
            return panel.draw(() => draw(drawEditor(machine, props.name, props.fields), machine, props.fields, props.name === 'root' ? attrs : undefined));
        };
    },
});

/** One life of the editor: a new language, format or history starts another on the same document. */
const Running = /*#__PURE__*/ defineComponent({
    name: 'NeuraEditorRunning',
    inheritAttrs: false,
    props: {
        settings: { type: Object as PropType<EditorSettings>, required: true },
        value: { type: [String, Object] as PropType<EditorValue | null>, default: undefined },
        held: { type: Boolean, required: true },
        services: { type: Function as PropType<() => EditorServices & EditorEvents>, required: true },
        changed: { type: Function as PropType<(value: EditorValue) => void>, required: true },
        fields: { type: String, required: true },
        made: { type: Function as PropType<(machine: EditorMachine) => void>, required: true },
    },
    setup(props, { attrs }) {
        const machine = createEditor({ services: () => props.services(), changed: (value) => props.changed(value) }, props.settings, props.value);
        props.made(machine);
        onMounted(() => {
            machine.start();
            machine.configure(props.settings);
        });
        watch(
            () => [props.settings, props.services] as const,
            () => machine.configure(props.settings),
            { flush: 'post' },
        );
        watch(
            () => (props.held ? props.value : undefined),
            (value) => props.held && machine.receive(value),
            { flush: 'post' },
        );
        onBeforeUnmount(() => machine.stop());

        return () => h(Panel, { ...attrs, machine, name: 'root', fields: props.fields });
    },
});

const flag = { type: Boolean as PropType<boolean>, default: undefined };
const words = { type: String as PropType<string | null>, default: undefined };

export const Editor = /*#__PURE__*/ defineComponent({
    name: 'NeuraEditor',
    inheritAttrs: false,
    props: {
        /** HTML, or with `mode="json"` the document's tree (v-model). */
        modelValue: { type: [String, Object] as PropType<EditorValue | null>, default: undefined },
        /** The document to start with, without v-model. */
        defaultValue: { type: [String, Object] as PropType<EditorValue | null>, default: undefined },
        /** A hidden input holding the value, for a form; the versions are kept under it too. */
        name: words,
        mode: { type: String as PropType<'html' | 'json'>, default: undefined },
        placeholder: words,
        /** Read-only, without the toolbar. */
        disabled: flag,
        /** How long after the last change v-model hears of it, in ms. */
        debounce: { type: Number, default: undefined },
        pageSize: { type: String as PropType<EditorPageSize>, default: undefined },
        orientation: { type: String as PropType<EditorOrientation>, default: undefined },
        /** In CSS pixels, 96 to the inch: what `page-setup-change` gives. */
        margins: { type: Object as PropType<Partial<EditorMargins>>, default: undefined },
        /** Text columns on each page, 1 to 3. */
        columns: { type: Number, default: undefined },
        zoom: { type: Number, default: undefined },
        /** Sheets of paper, or one continuous page. */
        paginated: flag,
        menubar: flag,
        toolbar: flag,
        ruler: flag,
        statusbar: flag,
        autotext: flag,
        /** The ready-made documents offered: all, none, or a list of the kit's by their id and of your own (`value`: HTML). */
        templates: { type: [Boolean, Array] as PropType<EditorTemplates>, default: undefined },
        documentTitle: words,
        /** HTML shown on each page; <span data-nk-field="page|pages|title|date"> is filled in. */
        header: words,
        footer: words,
        differentFirstPage: flag,
        firstHeader: words,
        firstFooter: words,
        /** The people "@" offers: a list, or a search asked as the name is typed. */
        mentions: { type: [Array, Function] as PropType<EditorPerson[] | EditorMentionSearch>, default: undefined },
        /** Who signs comments, suggestions and versions. */
        author: { type: [String, Object] as PropType<string | EditorAuthor | null>, default: undefined },
        /** The version history: off, on, or how it records (in seconds; `limit`: unnamed versions kept). */
        history: { type: [Boolean, Object] as PropType<boolean | { interval?: number; idle?: number; limit?: number }>, default: undefined },
        historyKey: words,
        /** What File › Download offers, and what File › Open… takes. */
        exportFormats: { type: Array as PropType<string[]>, default: undefined },
        importFormats: { type: Array as PropType<string[]>, default: undefined },
        /** What PHP serves on a Blade page: see EditorServices. */
        upload: { type: Function as PropType<NonNullable<EditorServices['upload']>>, default: undefined },
        importDocument: { type: Function as PropType<NonNullable<EditorServices['importDocument']>>, default: undefined },
        exportDocument: { type: Function as PropType<NonNullable<EditorServices['exportDocument']>>, default: undefined },
        versionStore: { type: Object as PropType<EditorVersionStore>, default: undefined },
        searchMentions: { type: Function as PropType<EditorMentionSearch>, default: undefined },
    },
    emits: {
        'update:modelValue': (_value: EditorValue) => true,
        titleChange: (_title: string) => true,
        pageSetupChange: (_setup: EditorPageSetup) => true,
        headerFooterChange: (_regions: EditorHeaderFooter) => true,
        modeChange: (_mode: EditorMode) => true,
        mention: (_mention: EditorMentionEvent) => true,
        comment: (_event: EditorCommentEvent) => true,
        version: (_event: EditorVersionEvent) => true,
        historyFailed: (_reason: string) => true,
        uploadFailed: (_failure: { file: string; reason: string }) => true,
        uploadProgress: (_file: File, _percent: number) => true,
    },
    setup(props, { attrs, emit, expose }) {
        const kit = useNeuraKit();
        const generated = `nk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
        // Not reactive: it is made while this one is drawn.
        let machine: EditorMachine | null = null;
        const parts = computed(() => {
            const rest = Object.fromEntries(Object.keys(props).filter((name) => name !== 'modelValue' && name !== 'defaultValue').map((name) => [name, props[name as keyof typeof props]]));
            return splitEditorProps(rest as Parameters<typeof splitEditorProps>[0]);
        });
        let said: EditorSettings | null = null;
        const settings = computed(() => (said = sameSettings(said, editorSettings(parts.value.settings, kit.value.t, kit.value.locale, kit.value.config))));
        const events: EditorEvents = {
            onTitleChange: (title) => emit('titleChange', title),
            onPageSetupChange: (setup) => emit('pageSetupChange', setup),
            onHeaderFooterChange: (regions) => emit('headerFooterChange', regions),
            onModeChange: (mode) => emit('modeChange', mode),
            onMention: (mention) => emit('mention', mention),
            onComment: (event) => emit('comment', event),
            onVersion: (event) => emit('version', event),
            onHistoryFailed: (reason) => emit('historyFailed', reason),
            onUploadFailed: (failure) => emit('uploadFailed', failure),
            onUploadProgress: (file, percent) => emit('uploadProgress', file, percent),
        };
        // Another function when the app gives other services: the menus show Open… and Download by them.
        const services = computed(() => {
            const given = parts.value.services;
            return () => ({ ...given, ...events });
        });
        const changed = (value: EditorValue) => emit('update:modelValue', value);
        let life = '';
        expose(editorHandle(() => machine!));

        return () => {
            const held = props.modelValue !== undefined;
            const next = editorKey(settings.value);
            // A new life starts on the document as it is, not on the one first given.
            const value = held ? props.modelValue : life && life !== next && machine ? (machine.current() as EditorValue | null) : props.defaultValue;
            life = next;

            return h(Running, {
                ...attrs,
                key: next,
                settings: settings.value,
                value,
                held,
                services: services.value,
                changed,
                fields: props.name || generated,
                made: (made: EditorMachine) => (machine = made),
            });
        };
    },
});
