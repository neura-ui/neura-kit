import { computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, ref, toRaw, useId, watch, type PropType, type VNode } from 'vue';
import {
    DROPZONE,
    createDropzone,
    dropzoneSettings,
    type DropzoneComponent,
    type DropzoneItem,
    type DropzoneSettings,
    type DropzoneUpload,
    type DropzoneValue,
} from '../../shared/src/dropzone';
import { useDrawing } from './alpine';
import { Label } from './form';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { ToastKey } from './toast';

const hidden = (shown: boolean) => (shown ? undefined : { display: 'none' });
const icon = (name: InstanceType<typeof OutlineIcon>['$props']['name'], className: string) => h(OutlineIcon, { name, class: className, 'data-slot': 'icon' });
/** x-on:click.stop */
const stopped = (run: () => void) => (event: Event) => {
    event.stopPropagation();
    run();
};

const progress = (item: DropzoneItem, track: string, bar: string) =>
    item.status === 'uploading' || item.status === 'idle'
        ? h('div', { class: track, role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': item.progress, 'aria-label': item.name }, [h('div', { class: bar, style: { width: `${item.progress}%` } })])
        : null;

/** x-init="enterRow($el)": once, as the row comes into the page. */
const entrance = (state: DropzoneComponent) => ({ onVnodeMounted: (node: VNode) => state.enterRow(node.el as HTMLElement) });

/** item.blade.php */
function row(item: DropzoneItem, state: DropzoneComponent, settings: DropzoneSettings) {
    const { item: look, words } = settings;

    return h('li', { key: item.uuid, 'data-slot': 'dropzone-item', 'data-uuid': item.uuid, 'data-status': item.status, 'data-kind': item.kind, class: look.root, ...entrance(state) }, [
        item.url
            ? h('img', { key: 'image', src: item.url, alt: item.name, loading: 'lazy', decoding: 'async', class: look.image })
            : h('span', { key: 'kind', class: look.thumb }, [h('span', { class: look.kind }, item.extension)]),
        h('div', { class: DROPZONE.itemBody }, [
            h('div', { class: DROPZONE.itemHead }, [
                h('p', { class: look.name, title: item.name }, item.name),
                settings.removable
                    ? h('div', { class: DROPZONE.itemActions }, [
                          item.status === 'error'
                              ? h('button', { key: 'retry', type: 'button', class: look.action, onClick: stopped(() => state.retry(item.uuid)), 'aria-label': `${words.retry} — ${item.name}` }, [icon('arrow-path', look.glyph)])
                              : null,
                          item.status === 'uploading'
                              ? h('button', { key: 'cancel', type: 'button', class: look.danger, onClick: stopped(() => state.cancel(item.uuid)), 'aria-label': `${words.cancel} — ${item.name}` }, [icon('stop', look.glyph)])
                              : h('button', { key: 'remove', type: 'button', class: look.action, onClick: stopped(() => state.removeByUuid(item.uuid)), 'aria-label': `${words.remove} — ${item.name}` }, [icon('x-mark', look.glyph)]),
                      ])
                    : null,
            ]),
            h('p', { class: look.meta }, [
                h('span', { class: DROPZONE.itemSize }, item.size),
                h('span', { class: DROPZONE.itemDot, 'aria-hidden': 'true' }, '·'),
                h('span', { class: look.status }, [item.status === 'success' ? icon('check-circle', DROPZONE.smallIcon) : null, h('span', null, state.statusLabel(item))]),
            ]),
            progress(item, look.track, look.bar),
            item.status === 'error' && item.error ? h('p', { class: look.error }, item.error) : null,
        ]),
    ]);
}

/** tile.blade.php */
function tile(item: DropzoneItem, state: DropzoneComponent, settings: DropzoneSettings) {
    const { tile: look, words } = settings;

    return h('li', { key: item.uuid, 'data-slot': 'dropzone-tile', 'data-uuid': item.uuid, 'data-status': item.status, 'data-kind': item.kind, class: look.root, ...entrance(state) }, [
        item.url
            ? h('img', { key: 'image', src: item.url, alt: item.name, loading: 'lazy', decoding: 'async', class: DROPZONE.tileImage })
            : h('div', { key: 'kind', class: DROPZONE.tileBlank }, [icon('document', DROPZONE.tileBlankIcon), h('span', { class: look.kind }, item.extension)]),
        settings.removable
            ? h(
                  'button',
                  { key: 'remove', type: 'button', class: look.action, onClick: stopped(() => (item.status === 'uploading' ? state.cancel(item.uuid) : state.removeByUuid(item.uuid))), 'aria-label': `${words.remove} — ${item.name}` },
                  [icon('x-mark', look.glyph)],
              )
            : null,
        h('div', { key: 'foot', class: DROPZONE.tileFoot }, [h('p', { class: DROPZONE.tileName, title: item.name }, item.name), progress(item, look.track, DROPZONE.tileBar)]),
        item.status === 'success' ? h('span', { key: 'done', class: DROPZONE.tileDone }, [icon('check', DROPZONE.tileDoneIcon)]) : null,
        item.status === 'error'
            ? h('div', { key: 'error', class: DROPZONE.tileError }, [
                  icon('exclamation-circle', DROPZONE.tileErrorIcon),
                  h('p', { class: DROPZONE.tileErrorText }, item.error ?? ''),
                  h('button', { type: 'button', class: DROPZONE.tileRetry, onClick: stopped(() => state.retry(item.uuid)) }, [icon('arrow-path', DROPZONE.tileDoneIcon), ` ${words.retry}`]),
              ])
            : null,
    ]);
}

/**
 * <neura::dropzone> in Vue, drawn as its Blade view draws it and run as its Alpine script runs
 * it (shared/src/dropzone.ts): files picked, dropped or pasted, checked against `accept`,
 * `maxSize` and `maxFiles`, listed in rows or tiles with their progress, their errors and a
 * button to remove, cancel or try again. `upload` sends each file and gives what `v-model`
 * holds of it; without it `v-model` holds the files themselves. A form is posted what `upload`
 * resolved with, as JSON, under `name`.
 */
export const Dropzone = defineComponent({
    name: 'NeuraDropzone',
    inheritAttrs: false,
    props: {
        /** The files, as the app holds them (v-model): what `upload` resolved with, or the files; a list with `multiple`, else one or null. */
        modelValue: { type: null as unknown as PropType<any>, default: undefined },
        /** The files to start with, without v-model. */
        defaultValue: { type: null as unknown as PropType<any>, default: undefined },
        /** Sends one file and resolves with what the value holds of it; `signal` is aborted when it is cancelled, removed or the component goes. */
        upload: { type: Function as PropType<DropzoneUpload>, default: undefined },
        /** The mark of the area, an arrow into a tray by default (or the `icon` slot). */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        name: { type: String as PropType<string | null>, default: undefined },
        accept: { type: String as PropType<string | null>, default: undefined },
        /** In MB. */
        maxSize: { type: [Number, String], default: undefined },
        maxFiles: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        multiple: { type: Boolean, default: false },
        preview: { type: Boolean, default: undefined },
        previewMode: { type: String as PropType<string | null>, default: undefined },
        removable: { type: Boolean, default: undefined },
        label: { type: String as PropType<string | null>, default: undefined },
        description: { type: String as PropType<string | null>, default: undefined },
        text: { type: String as PropType<string | null>, default: undefined },
        hint: { type: String as PropType<string | null>, default: undefined },
        invalid: { type: Boolean as PropType<boolean | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        concurrency: { type: [Number, String], default: undefined },
        /** False: the files wait, until it turns true (or one is tried again). */
        autoUpload: { type: Boolean, default: undefined },
        /** A file refused is said in a toast too, under a <ToastProvider>. */
        notify: { type: Boolean, default: undefined },
        compactAt: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        size: { type: String as PropType<string | null>, default: undefined },
        variant: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        shadow: { type: String as PropType<string | null>, default: undefined },
    },
    emits: {
        /** The files, each time one is sent, held or removed. */
        'update:modelValue': (_value: any) => true,
        /** Files taken: `count`, how many are listed now. */
        added: (detail: { files: File[]; count: number }) => Array.isArray(detail.files),
        /** A file refused, and why. */
        rejected: (detail: { name: string; message: string }) => typeof detail.message === 'string',
        /** A file removed. */
        removed: (detail: { uuid: string; name: string }) => typeof detail.uuid === 'string',
        /** Every file removed at once. */
        cleared: () => true,
        uploadSuccess: (detail: { file: File; uuid: string; data: any }) => typeof detail.uuid === 'string',
        uploadError: (detail: { file: File; uuid: string; error: any }) => typeof detail.uuid === 'string',
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const toast = inject(ToastKey, null);
        const { version, page } = useDrawing();
        const root = ref<HTMLElement | null>(null);
        const settings = computed(() => {
            const { modelValue: _model, defaultValue: _default, upload: _upload, icon: _icon, ...rest } = props;
            return dropzoneSettings(rest, kit.value.config, (key, params) => kit.value.t(key, params));
        });
        const options = computed(() => ({ ...settings.value.engine, uploads: props.upload !== undefined }));
        const controlled = () => props.modelValue !== undefined;
        const value = () => toRaw(props.modelValue) as DropzoneValue;
        const hintId = `nk-dz-${(useId() ?? '').replace(/[^\w-]/g, '')}-hint`;

        const engine = createDropzone(
            options.value,
            {
                t: (key, params, otherwise) => kit.value.t(key, params, otherwise),
                send: (file, given) => props.upload!(file, given),
                changed: (next) => emit('update:modelValue', next),
            },
            {
                ...page,
                dispatch(event, detail) {
                    if (event === 'dropzone:change') emit('added', detail);
                    else if (event === 'dropzone:rejected') emit('rejected', detail);
                    else if (event === 'dropzone:removed') emit('removed', detail);
                    else if (event === 'dropzone:cleared') emit('cleared');
                    else if (event === 'upload:success') emit('uploadSuccess', detail);
                    else if (event === 'upload:error') emit('uploadError', detail);
                    else if (event === 'notify') toast?.show(detail.content, detail.type, detail.duration);
                },
            },
        );
        const { state } = engine;
        onMounted(() => engine.start(root.value, controlled() ? value() : (toRaw(props.defaultValue) as DropzoneValue)));
        onBeforeUnmount(() => engine.stop());

        // The props, and the app's value, when they change.
        watch(
            () => JSON.stringify(options.value),
            () => engine.configure(options.value),
            { flush: 'post' },
        );
        watch(
            () => props.modelValue,
            () => {
                if (controlled()) engine.receive(value());
            },
            { deep: true, flush: 'post' },
        );

        const setRef = (name: string) => (el: unknown) => engine.ref(name, el as Element | null);
        const dropArea = setRef('dropArea');
        const edgeRect = setRef('edgeRect');
        const hiddenFields = setRef('hiddenFields');

        return () => {
            void version.value;
            const look = settings.value;
            const { words } = look;
            const files = state.previews;
            const any = files.length > 0;

            const avatar = () => [
                ...files.map((item) => h('img', { key: item.uuid, src: item.url ?? undefined, alt: item.name, loading: 'lazy', decoding: 'async', class: DROPZONE.photo, style: hidden(Boolean(item.url)) })),
                h('span', { key: 'mark', class: DROPZONE.avatarMark, 'aria-hidden': 'true', style: hidden(!any) }, [icon('camera', DROPZONE.avatarMarkIcon)]),
                h('span', { key: 'scrim', class: DROPZONE.scrim, 'aria-hidden': 'true', style: hidden(any) }, [icon('camera', DROPZONE.scrimIcon)]),
                h('span', { key: 'badge', class: DROPZONE.badge, 'aria-hidden': 'true', style: hidden(any) }, [icon('camera', DROPZONE.badgeIcon)]),
                look.removable
                    ? h('button', { key: 'remove', type: 'button', class: DROPZONE.avatarRemove, style: hidden(any), 'aria-label': words.remove, onClick: stopped(() => files[0] && state.removeByUuid(files[0].uuid)) }, [
                          icon('x-mark', DROPZONE.smallIcon),
                      ])
                    : null,
                h('span', { key: 'hint', id: hintId, class: 'sr-only' }, look.hint),
            ];

            const copy = () => [
                look.showTile
                    ? h('span', { class: look.mark, 'aria-hidden': 'true' }, [props.icon === undefined && !slots.icon ? icon('arrow-up-tray', look.markIcon) : iconNode(props.icon, slots.icon?.(), look.markIcon, 'icon')])
                    : null,
                look.showText
                    ? h('span', { class: DROPZONE.copy }, [
                          h('span', { class: look.title }, [
                              h('span', { style: hidden(!state.isDragging) }, look.browse ? [`${look.text} `, h('span', { class: look.browseClass }, look.browse)] : look.text),
                              h('span', { class: look.dropClass, style: hidden(state.isDragging) }, words.drop),
                          ]),
                          h('span', { id: hintId, class: look.hintClass }, look.hint),
                      ])
                    : null,
            ];

            return h(
                'div',
                mergeProps({ class: look.root }, attrs, {
                    ref: root,
                    'data-nk-dropzone': '',
                    'aria-busy': state.isUploading ? 'true' : undefined,
                    onDragenter: (event: DragEvent) => {
                        event.preventDefault();
                        state.handleDragEnter(event);
                    },
                    onDragover: (event: DragEvent) => {
                        event.preventDefault();
                        state.handleDragOver(event);
                    },
                    onDragleave: (event: DragEvent) => {
                        event.preventDefault();
                        state.handleDragLeave();
                    },
                    onDrop: (event: DragEvent) => {
                        event.preventDefault();
                        state.handleDrop(event);
                    },
                    onPaste: (event: ClipboardEvent) => state.handlePaste(event),
                }),
                [
                    // The state the page gives, as the view marks it.
                    h('span', { 'data-invalid': look.engine.serverInvalid ? '1' : '0', hidden: true }),
                    look.label ? h(Label, { text: look.label, class: 'mb-2' }) : null,
                    look.description ? h('p', { class: look.descriptionClass }, look.description) : null,
                    h(
                        'label',
                        {
                            ref: dropArea,
                            'data-slot': 'dropzone-area',
                            'data-state': state.state,
                            'data-compact': state.isCompact ? '' : undefined,
                            'data-dashed': look.dashed ? '' : undefined,
                            class: look.area,
                        },
                        [
                            look.dashed ? h('svg', { class: 'nk-dz-edge', 'aria-hidden': 'true' }, [h('rect', { ref: edgeRect })]) : null,
                            h('input', {
                                type: 'file',
                                class: DROPZONE.input,
                                accept: look.accept ?? '',
                                multiple: look.multiple,
                                disabled: look.disabled,
                                'aria-label': look.inputLabel,
                                'aria-describedby': hintId,
                                onChange: (event: Event) => state.handleFileSelect(event),
                                onClick: (event: Event) => event.stopPropagation(),
                            }),
                            ...(look.avatar ? avatar() : copy()),
                        ],
                    ),
                    // The hidden inputs a form posts: the engine's.
                    h('div', { ref: hiddenFields, hidden: true }),
                    h(
                        'ul',
                        { class: DROPZONE.rejections, role: 'alert', 'data-slot': 'dropzone-rejections', style: hidden(state.rejections.length > 0) },
                        state.rejections.map((rejection) =>
                            h('li', { key: rejection.id, class: look.rejection }, [
                                icon('exclamation-circle', DROPZONE.rejectionIcon),
                                h('span', { class: DROPZONE.rejectionText }, rejection.message),
                                h('button', { type: 'button', class: DROPZONE.rejectionClose, onClick: () => state.dismissRejection(rejection.id), 'aria-label': words.close }, [icon('x-mark', DROPZONE.smallIcon)]),
                            ]),
                        ),
                    ),
                    look.preview && !look.avatar
                        ? h('div', { class: DROPZONE.previews, 'data-slot': 'dropzone-previews', style: hidden(any), onKeydown: (event: KeyboardEvent) => state.onListKey(event) }, [
                              look.multiple
                                  ? h('div', { class: DROPZONE.head }, [
                                        h('p', { class: look.count }, [
                                            h('span', null, String(files.length)),
                                            ' ',
                                            h('span', { style: hidden(files.length > 1) }, words.files),
                                            ' ',
                                            h('span', { style: hidden(files.length === 1) }, words.file),
                                            ' ',
                                            h('span', { 'aria-hidden': 'true' }, ' · '),
                                            ' ',
                                            h('span', null, state.totalSize),
                                            ' ',
                                            state.isUploading ? h('span', null, [h('span', { 'aria-hidden': 'true' }, ' · '), h('span', null, `${state.overallProgress}%`)]) : null,
                                        ]),
                                        look.removable ? h('button', { type: 'button', class: look.clearClass, onClick: () => state.clearAll() }, words.clear) : null,
                                    ])
                                  : null,
                              h(
                                  'ul',
                                  { class: look.grid ? look.tiles : DROPZONE.list, role: 'list' },
                                  files.map((item) => (look.grid ? tile(item, state, look) : row(item, state, look))),
                              ),
                          ])
                        : null,
                    h('span', { class: 'sr-only', 'aria-live': 'polite' }, state.announcement),
                ],
            );
        };
    },
});
