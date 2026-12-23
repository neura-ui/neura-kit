import {
    createElement,
    forwardRef,
    memo,
    useCallback,
    useId,
    useImperativeHandle,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import { bindNode, firstStyle, type AlpineHost, type BoundNode } from '../../shared/src/alpine-host';
import {
    createEditor,
    editorHandle,
    editorKey,
    editorSettings,
    sameSettings,
    splitEditorProps,
    type EditorEvents,
    type EditorHandle,
    type EditorMachine,
    type EditorServices,
    type EditorSettings,
    type EditorSettingsProps,
    type EditorValue,
} from '../../shared/src/editor';
import { drawEditor, type EditorNode, type EditorPanelName } from '../../shared/src/editor-view';
import { useNeuraKit } from './provider';
import { cx, useIsomorphicLayoutEffect } from './utils';

/**
 * The editor (<neura::editor>, editor/variants/native): a word processor on pages, with its
 * menus, toolbar, ruler, comments, suggestions and versions. It runs the Blade page's own
 * script; see packages/shared/src/editor.ts.
 */
export interface EditorProps extends EditorSettingsProps, EditorServices, EditorEvents, Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'children' | 'dangerouslySetInnerHTML'> {
    /** HTML, or with `mode="json"` the document's tree. */
    value?: EditorValue | null;
    defaultValue?: EditorValue | null;
    onChange?: (value: EditorValue) => void;
}

const NAMES: Record<string, string> = {
    class: 'className',
    for: 'htmlFor',
    maxlength: 'maxLength',
    spellcheck: 'spellCheck',
    autocomplete: 'autoComplete',
    contenteditable: 'contentEditable',
    'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
};
const styled = (css: Record<string, string> | undefined) =>
    css && (Object.fromEntries(Object.entries(css).map(([name, value]) => [name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value])) as CSSProperties);

type Rest = Record<string, unknown>;

/** An element with what Alpine does on it. Its style is drawn once, then written by its directives. */
function Live({ node, alpine, props, inside }: { node: EditorNode; alpine: AlpineHost; props: Rest; inside: ReactNode[] }) {
    const element = useRef<HTMLElement>(null);
    const bound = useRef<BoundNode | null>(null);
    const [style] = useState(() => ({ ...styled({ ...node.css, ...firstStyle(node.live!) }), ...(props.style as object) }));
    const live = useRef(node.live!);
    live.current = node.live!;
    useIsomorphicLayoutEffect(() => {
        const made = (bound.current = bindNode(element.current!, alpine, live.current));
        return () => made.stop();
    }, [alpine]);
    useIsomorphicLayoutEffect(() => bound.current!.update(node.live!));

    return createElement(node.tag, { ...props, style: Object.keys(style).length ? style : undefined, ref: element }, ...inside);
}

function draw(node: EditorNode, machine: EditorMachine, id: string, rest?: Rest): ReactNode {
    const props: Rest = { ...rest };
    for (const [name, value] of Object.entries(node.attrs)) if (value !== undefined) props[NAMES[name] ?? name] = value;
    if (rest?.className) props.className = cx(node.attrs.class as string, rest.className as string);
    if (node.html !== undefined) props.dangerouslySetInnerHTML = { __html: node.html };
    const children = node.children.map((child) => {
        if (child === null || child === undefined || child === false) return null;
        if (typeof child !== 'object') return child;
        return 'panel' in child ? <Panel key={child.panel} machine={machine} name={child.panel} id={id} /> : draw(child, machine, id);
    });
    if (node.live) return <Live key={node.key} node={node} alpine={machine.alpine} props={props} inside={children} />;
    if (node.css) props.style = styled(node.css);

    return createElement(node.tag, { ...props, key: node.key }, ...children);
}

/** A part of the editor, drawn again when something it read has changed. */
// Marked pure, so an app that does not use the editor does not carry it.
const Panel = /*#__PURE__*/ memo(function Panel({ machine, name, id, rest }: { machine: EditorMachine; name: EditorPanelName; id: string; rest?: Rest }) {
    const [panel] = useState(() => machine.alpine.panel());
    useSyncExternalStore(panel.subscribe, panel.version, panel.version);

    return <>{panel.draw(() => draw(drawEditor(machine, name, id), machine, id, rest))}</>;
});

/** One life of the editor: a new language, format or history starts another on the same document. */
function Running({ settings, value, held, services, changed, id, rest, made }: { settings: EditorSettings; value: unknown; held: boolean; services: () => EditorServices & EditorEvents; changed: (value: EditorValue) => void; id: string; rest: Rest; made: { current: EditorMachine | null } }) {
    const [machine] = useState(() => createEditor({ services, changed }, settings, value));
    useIsomorphicLayoutEffect(() => {
        made.current = machine;
        machine.start();
        return () => machine.stop();
    }, [machine, made]);
    useIsomorphicLayoutEffect(() => machine.configure(settings));
    useIsomorphicLayoutEffect(() => {
        if (held) machine.receive(value);
    }, [machine, held, value]);

    return <Panel machine={machine} name="root" id={id} rest={rest} />;
}

export const Editor = /*#__PURE__*/ forwardRef<EditorHandle, EditorProps>(function Editor({ value, defaultValue, onChange, ...props }, ref) {
    const { config, locale, t } = useNeuraKit();
    const { settings: given, services, rest } = splitEditorProps(props);
    const said = useRef<EditorSettings | null>(null);
    const settings = (said.current = sameSettings(said.current, editorSettings(given, t, locale, config)));
    const life = editorKey(settings);
    const id = given.name || `nk-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const made = useRef<EditorMachine | null>(null);
    const host = useRef({ services, onChange });
    useIsomorphicLayoutEffect(() => {
        host.current = { services, onChange };
    });
    const born = useRef(life);
    const held = value !== undefined;
    // A new life starts on the document as it is, not on the one first given.
    const document = born.current !== life && made.current ? made.current.current() : held ? value : defaultValue;
    useIsomorphicLayoutEffect(() => {
        born.current = life;
    }, [life]);
    useImperativeHandle(ref, () => editorHandle(() => made.current!), []);

    return (
        <Running
            key={life}
            settings={settings}
            value={held ? value : document}
            held={held}
            services={useCallback(() => host.current.services, [])}
            changed={useCallback((next: EditorValue) => host.current.onChange?.(next), [])}
            id={id}
            rest={rest}
            made={made}
        />
    );
});
