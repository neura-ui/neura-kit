import { forwardRef, useContext, useId, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import {
    DROPZONE,
    createDropzone,
    dropzoneSettings,
    type DropzoneComponent,
    type DropzoneEngine,
    type DropzoneItem,
    type DropzoneProps as DropzoneSettingsProps,
    type DropzoneSettings,
    type DropzoneUpload,
    type DropzoneValue,
} from '../../shared/src/dropzone';
import { cx } from '../../shared/src/utils';
import { useDrawing } from './alpine';
import { Label } from './form';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { ToastContext } from './toast';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::dropzone> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/dropzone.ts): files picked, dropped or pasted, checked against `accept`,
 * `maxSize` and `maxFiles`, listed in rows or tiles with their progress, their errors and a
 * button to remove, cancel or try again. `upload` sends each file and gives what the value
 * holds of it; without it the value is the files themselves. A form is posted what `upload`
 * resolved with, as JSON, under `name`.
 */
export interface DropzoneProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>, DropzoneSettingsProps {
    /** The files, as the app holds them: what `upload` resolved with, or the files; a list with `multiple`, else one or null. */
    value?: DropzoneValue;
    /** The files to start with, without `value`. */
    defaultValue?: DropzoneValue;
    /** The files, each time one is sent, held or removed. */
    onChange?: (value: any) => void;
    /** Sends one file and resolves with what the value holds of it; `signal` is aborted when it is cancelled, removed or the component goes. */
    upload?: DropzoneUpload;
    /** Files taken: `count`, how many are listed now. */
    onAdded?: (detail: { files: File[]; count: number }) => void;
    /** A file refused, and why. */
    onRejected?: (detail: { name: string; message: string }) => void;
    /** A file removed. */
    onRemoved?: (detail: { uuid: string; name: string }) => void;
    /** Every file removed at once. */
    onCleared?: () => void;
    onUploadSuccess?: (detail: { file: File; uuid: string; data: any }) => void;
    onUploadError?: (detail: { file: File; uuid: string; error: any }) => void;
    /** The mark of the area, an arrow into a tray by default. */
    icon?: ReactNode;
}

const HIDDEN = { display: 'none' } as const;
const hidden = (shown: boolean) => (shown ? undefined : HIDDEN);

type RowProps = { item: DropzoneItem; state: DropzoneComponent; settings: DropzoneSettings };

/** x-init="enterRow($el)": once, as the row comes into the page. */
function useEntrance(state: DropzoneComponent) {
    const row = useRef<HTMLLIElement>(null);
    const entered = useRef(false);
    useIsomorphicLayoutEffect(() => {
        if (entered.current || !row.current) return;
        entered.current = true;
        state.enterRow(row.current);
    }, []);

    return row;
}

function Progress({ item, track, bar }: { item: DropzoneItem; track: string; bar: string }) {
    if (item.status !== 'uploading' && item.status !== 'idle') return null;

    return (
        <div className={track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progress} aria-label={item.name}>
            <div className={bar} style={{ width: `${item.progress}%` }} />
        </div>
    );
}

/** item.blade.php */
function DropzoneRow({ item, state, settings }: RowProps) {
    const row = useEntrance(state);
    const { item: look, words } = settings;

    return (
        <li ref={row} data-slot="dropzone-item" data-uuid={item.uuid} data-status={item.status} data-kind={item.kind} className={look.root}>
            {item.url ? (
                <img src={item.url} alt={item.name} loading="lazy" decoding="async" className={look.image} />
            ) : (
                <span className={look.thumb}>
                    <span className={look.kind}>{item.extension}</span>
                </span>
            )}

            <div className={DROPZONE.itemBody}>
                <div className={DROPZONE.itemHead}>
                    <p className={look.name} title={item.name}>
                        {item.name}
                    </p>

                    {settings.removable ? (
                        <div className={DROPZONE.itemActions}>
                            {item.status === 'error' ? (
                                <button type="button" className={look.action} onClick={(event) => (event.stopPropagation(), state.retry(item.uuid))} aria-label={`${words.retry} — ${item.name}`}>
                                    <OutlineIcon name="arrow-path" className={look.glyph} data-slot="icon" />
                                </button>
                            ) : null}
                            {item.status === 'uploading' ? (
                                <button key="cancel" type="button" className={look.danger} onClick={(event) => (event.stopPropagation(), state.cancel(item.uuid))} aria-label={`${words.cancel} — ${item.name}`}>
                                    <OutlineIcon name="stop" className={look.glyph} data-slot="icon" />
                                </button>
                            ) : (
                                <button key="remove" type="button" className={look.action} onClick={(event) => (event.stopPropagation(), state.removeByUuid(item.uuid))} aria-label={`${words.remove} — ${item.name}`}>
                                    <OutlineIcon name="x-mark" className={look.glyph} data-slot="icon" />
                                </button>
                            )}
                        </div>
                    ) : null}
                </div>

                <p className={look.meta}>
                    <span className={DROPZONE.itemSize}>{item.size}</span>
                    <span className={DROPZONE.itemDot} aria-hidden="true">
                        ·
                    </span>
                    <span className={look.status}>
                        {item.status === 'success' ? <OutlineIcon name="check-circle" className={DROPZONE.smallIcon} data-slot="icon" /> : null}
                        <span>{state.statusLabel(item)}</span>
                    </span>
                </p>

                <Progress item={item} track={look.track} bar={look.bar} />

                {item.status === 'error' && item.error ? <p className={look.error}>{item.error}</p> : null}
            </div>
        </li>
    );
}

/** tile.blade.php */
function DropzoneTile({ item, state, settings }: RowProps) {
    const row = useEntrance(state);
    const { tile: look, words } = settings;

    return (
        <li ref={row} data-slot="dropzone-tile" data-uuid={item.uuid} data-status={item.status} data-kind={item.kind} className={look.root}>
            {item.url ? (
                <img src={item.url} alt={item.name} loading="lazy" decoding="async" className={DROPZONE.tileImage} />
            ) : (
                <div className={DROPZONE.tileBlank}>
                    <OutlineIcon name="document" className={DROPZONE.tileBlankIcon} data-slot="icon" />
                    <span className={look.kind}>{item.extension}</span>
                </div>
            )}

            {settings.removable ? (
                <button
                    type="button"
                    className={look.action}
                    onClick={(event) => {
                        event.stopPropagation();
                        if (item.status === 'uploading') state.cancel(item.uuid);
                        else state.removeByUuid(item.uuid);
                    }}
                    aria-label={`${words.remove} — ${item.name}`}
                >
                    <OutlineIcon name="x-mark" className={look.glyph} data-slot="icon" />
                </button>
            ) : null}

            <div className={DROPZONE.tileFoot}>
                <p className={DROPZONE.tileName} title={item.name}>
                    {item.name}
                </p>
                <Progress item={item} track={look.track} bar={DROPZONE.tileBar} />
            </div>

            {item.status === 'success' ? (
                <span className={DROPZONE.tileDone}>
                    <OutlineIcon name="check" className={DROPZONE.tileDoneIcon} data-slot="icon" />
                </span>
            ) : null}

            {item.status === 'error' ? (
                <div className={DROPZONE.tileError}>
                    <OutlineIcon name="exclamation-circle" className={DROPZONE.tileErrorIcon} data-slot="icon" />
                    <p className={DROPZONE.tileErrorText}>{item.error}</p>
                    <button type="button" className={DROPZONE.tileRetry} onClick={(event) => (event.stopPropagation(), state.retry(item.uuid))}>
                        <OutlineIcon name="arrow-path" className={DROPZONE.tileDoneIcon} data-slot="icon" />
                        {` ${words.retry}`}
                    </button>
                </div>
            ) : null}
        </li>
    );
}

export const Dropzone = forwardRef<HTMLDivElement, DropzoneProps>(function Dropzone(props, ref) {
    const {
        value, defaultValue, onChange, upload, onAdded, onRejected, onRemoved, onCleared, onUploadSuccess, onUploadError, icon,
        name, accept, maxSize, maxFiles, multiple, preview, previewMode, removable, label, description, text, hint, invalid, disabled, concurrency, autoUpload, notify, compactAt, size, variant, rounded, shadow,
        className, onDragEnter, onDragOver, onDragLeave, onDrop, onPaste, ...rest
    } = props;
    const { config, t } = useNeuraKit();
    const toast = useContext(ToastContext);
    const drawing = useDrawing();
    const root = useRef<HTMLDivElement>(null);
    const settings = dropzoneSettings(
        { name, accept, maxSize, maxFiles, multiple, preview, previewMode, removable, label, description, text, hint, invalid, disabled, concurrency, autoUpload, notify, compactAt, size, variant, rounded, shadow },
        config,
        t,
    );
    const options = { ...settings.engine, uploads: upload !== undefined };
    const now = useRef({ t, toast, onChange, upload, onAdded, onRejected, onRemoved, onCleared, onUploadSuccess, onUploadError });
    now.current = { t, toast, onChange, upload, onAdded, onRejected, onRemoved, onCleared, onUploadSuccess, onUploadError };
    const [engine] = useState<DropzoneEngine>(() =>
        createDropzone(
            options,
            {
                t: (key, params, otherwise) => now.current.t(key, params, otherwise),
                send: (file, given) => now.current.upload!(file, given),
                changed: (next) => now.current.onChange?.(next),
            },
            {
                ...drawing,
                dispatch(event, detail) {
                    const app = now.current;
                    if (event === 'dropzone:change') app.onAdded?.(detail);
                    else if (event === 'dropzone:rejected') app.onRejected?.(detail);
                    else if (event === 'dropzone:removed') app.onRemoved?.(detail);
                    else if (event === 'dropzone:cleared') app.onCleared?.();
                    else if (event === 'upload:success') app.onUploadSuccess?.(detail);
                    else if (event === 'upload:error') app.onUploadError?.(detail);
                    else if (event === 'notify') app.toast?.show(detail.content, detail.type, detail.duration);
                },
            },
        ),
    );

    const controlled = value !== undefined;
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        engine.start(root.current, controlled ? value : defaultValue);
        return () => engine.stop();
    }, []);

    // The props, and the app's value, when they change.
    const shape = JSON.stringify(options);
    const shaped = useRef(shape);
    useIsomorphicLayoutEffect(() => {
        if (shaped.current === shape) return;
        shaped.current = shape;
        engine.configure(options);
    }, [shape]);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.receive(value);
    }, [value]);

    const { state } = engine;
    const { words } = settings;
    const hintId = `nk-dz-${useId().replace(/[^\w-]/g, '')}-hint`;
    const files = state.previews;
    const any = files.length > 0;
    const Row = settings.grid ? DropzoneTile : DropzoneRow;

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            data-nk-dropzone=""
            aria-busy={state.isUploading || undefined}
            className={cx(settings.root, className) || undefined}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                event.preventDefault();
                state.handleDragEnter(event.nativeEvent);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                event.preventDefault();
                state.handleDragOver(event.nativeEvent);
            }}
            onDragLeave={(event) => {
                onDragLeave?.(event);
                event.preventDefault();
                state.handleDragLeave();
            }}
            onDrop={(event) => {
                onDrop?.(event);
                event.preventDefault();
                state.handleDrop(event.nativeEvent);
            }}
            onPaste={(event) => {
                onPaste?.(event);
                state.handlePaste(event.nativeEvent);
            }}
        >
            {/* The state the page gives, as the view marks it. */}
            <span data-invalid={settings.engine.serverInvalid ? '1' : '0'} hidden />

            {settings.label ? <Label text={settings.label} className="mb-2" /> : null}

            {settings.description ? <p className={settings.descriptionClass}>{settings.description}</p> : null}

            <label
                ref={(el) => engine.ref('dropArea', el)}
                data-slot="dropzone-area"
                data-state={state.state}
                data-compact={state.isCompact ? '' : undefined}
                data-dashed={settings.dashed ? '' : undefined}
                className={settings.area}
            >
                {settings.dashed ? (
                    <svg className="nk-dz-edge" aria-hidden="true">
                        <rect ref={(el) => engine.ref('edgeRect', el)} />
                    </svg>
                ) : null}

                <input
                    type="file"
                    className={DROPZONE.input}
                    accept={settings.accept ?? ''}
                    multiple={settings.multiple}
                    disabled={settings.disabled}
                    aria-label={settings.inputLabel}
                    aria-describedby={hintId}
                    onChange={(event) => {
                        event.stopPropagation();
                        state.handleFileSelect(event.nativeEvent);
                    }}
                    onClick={(event) => event.stopPropagation()}
                />

                {settings.avatar ? (
                    <>
                        {files.map((item) => (
                            <img key={item.uuid} src={item.url ?? undefined} alt={item.name} loading="lazy" decoding="async" className={DROPZONE.photo} style={hidden(Boolean(item.url))} />
                        ))}
                        <span className={DROPZONE.avatarMark} aria-hidden="true" style={hidden(!any)}>
                            <OutlineIcon name="camera" className={DROPZONE.avatarMarkIcon} data-slot="icon" />
                        </span>
                        <span className={DROPZONE.scrim} aria-hidden="true" style={hidden(any)}>
                            <OutlineIcon name="camera" className={DROPZONE.scrimIcon} data-slot="icon" />
                        </span>
                        <span className={DROPZONE.badge} aria-hidden="true" style={hidden(any)}>
                            <OutlineIcon name="camera" className={DROPZONE.badgeIcon} data-slot="icon" />
                        </span>
                        {settings.removable ? (
                            <button
                                type="button"
                                className={DROPZONE.avatarRemove}
                                style={hidden(any)}
                                aria-label={words.remove}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    if (files[0]) state.removeByUuid(files[0].uuid);
                                }}
                            >
                                <OutlineIcon name="x-mark" className={DROPZONE.smallIcon} data-slot="icon" />
                            </button>
                        ) : null}
                        <span id={hintId} className="sr-only">
                            {settings.hint}
                        </span>
                    </>
                ) : (
                    <>
                        {settings.showTile ? (
                            <span className={settings.mark} aria-hidden="true">
                                {icon === undefined ? <OutlineIcon name="arrow-up-tray" className={settings.markIcon} data-slot="icon" /> : withIcon(icon, settings.markIcon, 'icon')}
                            </span>
                        ) : null}
                        {settings.showText ? (
                            <span className={DROPZONE.copy}>
                                <span className={settings.title}>
                                    <span style={hidden(!state.isDragging)}>
                                        {settings.browse ? `${settings.text} ` : settings.text}
                                        {settings.browse ? <span className={settings.browseClass}>{settings.browse}</span> : null}
                                    </span>
                                    <span className={settings.dropClass} style={hidden(state.isDragging)}>
                                        {words.drop}
                                    </span>
                                </span>
                                <span id={hintId} className={settings.hintClass}>
                                    {settings.hint}
                                </span>
                            </span>
                        ) : null}
                    </>
                )}
            </label>

            {/* The hidden inputs a form posts: the engine's. */}
            <div ref={(el) => engine.ref('hiddenFields', el)} hidden />

            <ul className={DROPZONE.rejections} role="alert" data-slot="dropzone-rejections" style={hidden(state.rejections.length > 0)}>
                {state.rejections.map((rejection) => (
                    <li key={rejection.id} className={settings.rejection}>
                        <OutlineIcon name="exclamation-circle" className={DROPZONE.rejectionIcon} data-slot="icon" />
                        <span className={DROPZONE.rejectionText}>{rejection.message}</span>
                        <button type="button" className={DROPZONE.rejectionClose} onClick={() => state.dismissRejection(rejection.id)} aria-label={words.close}>
                            <OutlineIcon name="x-mark" className={DROPZONE.smallIcon} data-slot="icon" />
                        </button>
                    </li>
                ))}
            </ul>

            {settings.preview && !settings.avatar ? (
                <div className={DROPZONE.previews} data-slot="dropzone-previews" style={hidden(any)} onKeyDown={(event) => state.onListKey(event.nativeEvent)}>
                    {settings.multiple ? (
                        <div className={DROPZONE.head}>
                            <p className={settings.count}>
                                <span>{files.length}</span> <span style={hidden(files.length > 1)}>{words.files}</span> <span style={hidden(files.length === 1)}>{words.file}</span>{' '}
                                <span aria-hidden="true"> · </span> <span>{state.totalSize}</span>{' '}
                                {state.isUploading ? (
                                    <span>
                                        <span aria-hidden="true"> · </span>
                                        <span>{`${state.overallProgress}%`}</span>
                                    </span>
                                ) : null}
                            </p>
                            {settings.removable ? (
                                <button type="button" className={settings.clearClass} onClick={() => state.clearAll()}>
                                    {words.clear}
                                </button>
                            ) : null}
                        </div>
                    ) : null}
                    <ul className={settings.grid ? settings.tiles : DROPZONE.list} role="list">
                        {files.map((item) => (
                            <Row key={item.uuid} item={item} state={state} settings={settings} />
                        ))}
                    </ul>
                </div>
            ) : null}

            <span className="sr-only" aria-live="polite">
                {state.announcement}
            </span>
        </div>
    );
});
