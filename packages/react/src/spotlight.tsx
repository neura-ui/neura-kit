import { createContext, useContext, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { alpineTransitionStyle } from '../../shared/src/presence';
import {
    SPOTLIGHT_AREA_CLASS,
    SPOTLIGHT_ARROW_KEY_CLASS,
    SPOTLIGHT_BACKDROP_CLASS,
    SPOTLIGHT_BADGE_CLASS,
    SPOTLIGHT_CARET_CLASS,
    SPOTLIGHT_CLASS,
    SPOTLIGHT_CLOSE_CLASS,
    SPOTLIGHT_CROSS,
    SPOTLIGHT_ENTER_CLASS,
    SPOTLIGHT_ESC_CLASS,
    SPOTLIGHT_HEADER_CLASS,
    SPOTLIGHT_ICONS_CLASS,
    SPOTLIGHT_ICON_CLASS,
    SPOTLIGHT_INPUT_CLASS,
    SPOTLIGHT_KEY_CLASS,
    SPOTLIGHT_MODES,
    SPOTLIGHT_PANEL_CLASS,
    SPOTLIGHT_PHONE_ICON_CLASS,
    SPOTLIGHT_POP,
    SPOTLIGHT_PROSE_CLASS,
    SPOTLIGHT_RISE,
    SPOTLIGHT_SHORTCUT_CLASS,
    SPOTLIGHT_SPARK_CLASS,
    SPOTLIGHT_TABS_CLASS,
    SPOTLIGHT_TOOLS_CLASS,
    createSpotlight,
    spotlightAnswer,
    spotlightBoxClass,
    spotlightIcon,
    spotlightModes,
    spotlightRow,
    spotlightTabClass,
    type SpotlightActionEvent as ActionEvent,
    type SpotlightApi as Api,
    type SpotlightCommand as Command,
    type SpotlightEngine,
    type SpotlightMode,
    type SpotlightOptions,
    type SpotlightResult as Result,
    type SpotlightSize,
} from '../../shared/src/spotlight';
import type { OutlineIconName } from '../../shared/src/icons';
import { IconStack } from './avatar';
import { OutlineIcon, SparklesSolidIcon } from './icons';
import { FADE, transitionClasses, usePresence, type Presence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx, useIsomorphicLayoutEffect } from './utils';

export type { SpotlightAction, SpotlightActionType, SpotlightAnswer, SpotlightAskContext, SpotlightMessage, SpotlightMode, SpotlightOpenOptions, SpotlightParams, SpotlightSize } from '../../shared/src/spotlight';
export type SpotlightResult = Result<ReactElement>;
export type SpotlightCommand = Command<ReactElement>;
export type SpotlightActionEvent = ActionEvent<ReactElement>;

/**
 * <neura::spotlight-manager> in React: the page's command palette, in three modes (search,
 * commands, the AI), opened by its shortcuts (Ctrl or Cmd with K, P, I) or from code.
 *
 *     <SpotlightProvider commands={commands} search={findPages} ask={askTheAssistant}><App /></SpotlightProvider>
 *     const spotlight = useSpotlight();
 *     spotlight.open({ mode: 'command' });
 *
 * Same markup, classes and motion as packages/laravel/resources/views/neura/spotlight-manager; what Livewire and
 * SpotlightRegistry hold on the server is held here (shared/src/spotlight.ts). It draws its
 * markup in place, after its children.
 */
export interface SpotlightProviderProps extends SpotlightOptions<ReactElement> {
    /** What a result asks of the app: an event, a method, a modal; a text copied. */
    onAction?(event: SpotlightActionEvent): void;
    onOpenChange?(open: boolean): void;
    /** The field's placeholder, mode by mode. */
    placeholders?: Partial<Record<SpotlightMode, string>>;
    /** The modes' tabs, with more than one mode (true). */
    showModes?: boolean;
    showFooter?: boolean;
    panelSize?: SpotlightSize;
    /** Your own AI mode, in place of the question and answer. */
    renderAi?(ai: { query: string; aiResponse: string; isLoading: boolean }): ReactNode;
    children?: ReactNode;
}

export interface SpotlightHandle extends Api {
    isOpen: boolean;
    /** The mode it is in, or was in last. */
    mode: SpotlightMode;
}

type Engine = SpotlightEngine<ReactElement>;

const SpotlightContext = createContext<Engine | null>(null);

/** Opens and closes the spotlight of the <SpotlightProvider> above, and says if it is open. */
export function useSpotlight(): SpotlightHandle {
    const engine = useContext(SpotlightContext);
    if (!engine) throw new Error('useSpotlight() needs a <SpotlightProvider> above it.');
    const opened = useSyncExternalStore(engine.subscribe, engine.opened, engine.opened);

    return useMemo(() => ({ ...engine.api, ...opened }), [engine, opened]);
}

const hidden = (shown: boolean): CSSProperties | undefined => (shown ? undefined : { display: 'none' });

/** A bare x-transition's styles, display none while it is out of the page. */
const scaled = ({ mounted, stage }: Presence) => (mounted ? alpineTransitionStyle(stage) : { ...alpineTransitionStyle(stage), display: 'none' }) as CSSProperties | undefined;

const drawing = (name: string) => ({ __html: spotlightIcon(name) });

/** The icon of a mode, in the field: it comes in, and goes at once. */
function ModeIcon({ name, shown }: { name: string; shown: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    const { mounted, stage } = usePresence(shown, ref, false, false, true);

    return (
        <div ref={ref} className={cx(SPOTLIGHT_ICON_CLASS, transitionClasses(stage, SPOTLIGHT_POP))} style={hidden(mounted)}>
            <OutlineIcon name={name as OutlineIconName} data-slot="icon" className="size-5" />
        </div>
    );
}

function ResultRow({ engine, result, index, on }: { engine: Engine; result: SpotlightResult; index: number; on: boolean }) {
    const { config } = useNeuraKit();
    const mark = useRef<HTMLElement>(null);
    const chosen = usePresence(on, mark, false, true, true);
    const look = spotlightRow(config, on);

    return (
        <li
            onClick={(event) => {
                event.stopPropagation();
                engine.choose(result);
            }}
            onMouseEnter={() => engine.select(index)}
            className={look.row}
            role="option"
            aria-selected={on}
        >
            <div className={look.icon}>
                {typeof result.icon === 'string' && result.icon ? (
                    <span className="size-4" dangerouslySetInnerHTML={drawing(result.icon)} />
                ) : result.icon ? (
                    <span className="size-4">{result.icon}</span>
                ) : (
                    <OutlineIcon name="arrow-right" data-slot="icon" className="size-4" />
                )}
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className={look.title}>{result.title}</span>
                    {result.badge ? <span className={SPOTLIGHT_BADGE_CLASS}>{result.badge}</span> : null}
                </div>
                {result.description ? <p className="text-xs text-fg-muted truncate mt-0.5">{result.description}</p> : null}
            </div>
            <div className="shrink-0 flex items-center gap-2">
                <kbd className={SPOTLIGHT_SHORTCUT_CLASS} style={hidden(Boolean(result.shortcut))}>
                    {result.shortcut}
                </kbd>
                <kbd ref={mark} className={SPOTLIGHT_ENTER_CLASS} style={scaled(chosen)}>
                    ↵
                </kbd>
            </div>
        </li>
    );
}

function AiResponse({ query, aiResponse, isLoading }: { query: string; aiResponse: string; isLoading: boolean }) {
    const { t } = useNeuraKit();

    return (
        <>
            <div className="py-12 text-center" style={hidden(!aiResponse && !isLoading && query.length === 0)}>
                <div className="mx-auto mb-4 flex justify-center">
                    <IconStack icon={<OutlineIcon name="sparkles" />} size="lg" color="primary" />
                </div>
                <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('askAiAnything', {}, 'Ask AI anything')}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{t('pressEnterToSend', {}, 'Press Enter to send your question')}</p>
            </div>
            <div className="p-6" style={hidden(isLoading && !aiResponse)}>
                <div className="flex items-start gap-3">
                    <div className={SPOTLIGHT_SPARK_CLASS}>
                        <SparklesSolidIcon data-slot="icon" className="size-4 text-white" />
                    </div>
                    <div className="flex-1 pt-1">
                        <Spinner variant="ring" size="xs" />
                        <p className="text-xs text-neutral-500 mt-2">{t('aiThinking', {}, 'AI is thinking...')}</p>
                    </div>
                </div>
            </div>
            <div className="p-6" style={hidden(Boolean(aiResponse))}>
                <div className="flex items-start gap-3">
                    <div className={SPOTLIGHT_SPARK_CLASS}>
                        <SparklesSolidIcon data-slot="icon" className="size-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                        {isLoading ? (
                            <>
                                <div className={`${SPOTLIGHT_PROSE_CLASS} whitespace-pre-wrap`}>{aiResponse}</div>
                                <span className={SPOTLIGHT_CARET_CLASS} />
                            </>
                        ) : (
                            <div className={SPOTLIGHT_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: spotlightAnswer(aiResponse) }} />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

type View = Pick<SpotlightProviderProps, 'placeholders' | 'showModes' | 'showFooter' | 'panelSize' | 'renderAi'>;

function SpotlightHost({ engine, modes, placeholders, showModes = true, showFooter = true, panelSize, renderAi }: View & { engine: Engine; modes: SpotlightMode[] }) {
    const { config, t } = useNeuraKit();
    const { open, mode, query, results, selected, loading, response, placeholder } = useSyncExternalStore(engine.subscribe, engine.state, engine.state);
    const root = useRef<HTMLDivElement>(null);
    const backdrop = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const spinner = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const found = useRef<HTMLDivElement>(null);
    const answer = useRef<HTMLDivElement>(null);
    const fade = usePresence(open, backdrop, false, true, true);
    const rise = usePresence(open, panel, false, true, true);
    const spin = usePresence(loading, spinner, false, true, true);
    const finding = usePresence(mode !== 'ai', found, false, true, true);
    const asking = usePresence(mode === 'ai', answer, false, true, true);
    const held = useRef(rise.held);
    held.current = rise.held;

    useIsomorphicLayoutEffect(() => {
        engine.attach({ root: root.current!, panel: panel.current!, input: input.current!, list: list.current!, held: (fn) => held.current(fn) });
        return () => engine.destroy();
    }, [engine]);
    useIsomorphicLayoutEffect(() => engine.drawn());

    const label = (name: SpotlightMode) => t(SPOTLIGHT_MODES[name].label, {}, { search: 'Search', command: 'Commands', ai: 'AI' }[name]);
    const hint = placeholder ?? placeholders?.[mode] ?? t(SPOTLIGHT_MODES[mode].placeholder, {}, { search: 'Search anything...', command: 'Type a command...', ai: 'Ask AI anything...' }[mode]);
    const several = showModes && modes.length > 1;
    const close = t('close', {}, 'Close');
    const shut = (event: { stopPropagation(): void }) => {
        event.stopPropagation();
        engine.api.close();
    };
    const go = (to: SpotlightMode) => (event: { stopPropagation(): void }) => {
        event.stopPropagation();
        engine.api.setMode(to);
    };

    return (
        <div ref={root} className={SPOTLIGHT_CLASS}>
            <div ref={backdrop} onClick={engine.clickOutside} className={cx(SPOTLIGHT_BACKDROP_CLASS, transitionClasses(fade.stage, FADE))} style={hidden(fade.mounted)} aria-hidden="true" />
            <div
                ref={panel}
                className={cx(SPOTLIGHT_PANEL_CLASS, transitionClasses(rise.stage, SPOTLIGHT_RISE))}
                style={hidden(rise.mounted)}
                role="dialog"
                aria-modal="true"
                aria-label={mode === 'ai' ? t('askAi', {}, 'Ask AI') : t('search', {}, 'Search')}
            >
                <div onClick={(event) => event.stopPropagation()} className={spotlightBoxClass(config, panelSize)}>
                    <div className={SPOTLIGHT_HEADER_CLASS}>
                        <div className={SPOTLIGHT_ICONS_CLASS}>
                            {(['search', 'command', 'ai'] as const).map((name) => (
                                <ModeIcon key={name} name={SPOTLIGHT_MODES[name].icon} shown={mode === name} />
                            ))}
                        </div>
                        <input
                            ref={input}
                            value={query}
                            onChange={(event) => engine.type(event.target.value)}
                            onKeyDown={(event) => {
                                if (engine.key(event.key, event.nativeEvent.isComposing)) event.preventDefault();
                            }}
                            type="text"
                            className={SPOTLIGHT_INPUT_CLASS}
                            placeholder={hint}
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="off"
                            spellCheck={false}
                        />
                        <div ref={spinner} className="shrink-0" style={scaled(spin)}>
                            <Spinner variant="ring" size="sm" />
                        </div>
                        <div className={SPOTLIGHT_TOOLS_CLASS} style={hidden(several)}>
                            <div className={SPOTLIGHT_TABS_CLASS} role="tablist" aria-label={t('switchMode', {}, 'Switch mode')}>
                                {modes.map((name) => (
                                    <button
                                        key={name}
                                        type="button"
                                        role="tab"
                                        onClick={go(name)}
                                        aria-selected={mode === name}
                                        className={spotlightTabClass(mode === name)}
                                        title={`${label(name)} (${SPOTLIGHT_MODES[name].shortcut})`}
                                    >
                                        <span className="size-3 shrink-0" dangerouslySetInnerHTML={drawing(SPOTLIGHT_MODES[name].icon)} />
                                        <span>{label(name)}</span>
                                    </button>
                                ))}
                            </div>
                            <button type="button" onClick={shut} className={SPOTLIGHT_ESC_CLASS} aria-label={close} title={close}>
                                ESC
                            </button>
                        </div>
                        <button type="button" onClick={shut} className={SPOTLIGHT_CLOSE_CLASS} aria-label={close}>
                            <OutlineIcon name="x-mark" data-slot="icon" className="size-5" />
                        </button>
                    </div>
                    <div className="relative grid">
                        <div ref={found} className={cx(SPOTLIGHT_AREA_CLASS, transitionClasses(finding.stage, SPOTLIGHT_CROSS))} style={hidden(finding.mounted)}>
                            <div className="py-12 text-center" style={hidden(query.length > 0 && !results.length && !loading)}>
                                <div className="mx-auto size-12 rounded-full bg-surface-inset flex items-center justify-center mb-3">
                                    <OutlineIcon name="magnifying-glass" data-slot="icon" className="size-5 text-neutral-400" />
                                </div>
                                <p className="text-sm text-fg-secondary">
                                    {t('noResultsFor', {}, 'No results found for')} &quot;<span className="font-medium text-fg">{query}</span>&quot;
                                </p>
                                <p className="text-xs text-fg-disabled mt-1">{t('tryDifferentSearch', {}, 'Try a different search term')}</p>
                            </div>
                            <div className="py-8 text-center" style={hidden(mode === 'command' && !query.length && !results.length && !loading)}>
                                <p className="text-sm text-fg-muted">{t('typeToSearchCommands', {}, 'Start typing to search commands...')}</p>
                            </div>
                            <ul ref={list} className="py-2" role="listbox" style={hidden(results.length > 0)}>
                                {results.map((result, index) => (
                                    <ResultRow key={result.id} engine={engine} result={result} index={index} on={index === selected} />
                                ))}
                            </ul>
                        </div>
                        <div ref={answer} className={cx(SPOTLIGHT_AREA_CLASS, transitionClasses(asking.stage, SPOTLIGHT_CROSS))} style={hidden(asking.mounted)}>
                            {(renderAi ?? ((ai) => <AiResponse {...ai} />))({ query, aiResponse: response, isLoading: loading })}
                        </div>
                    </div>
                    {showFooter ? (
                        <div className="flex items-center justify-between px-4 py-2 border-t border-separator bg-surface-inset">
                            <div className="flex items-center gap-4 text-mini text-fg-muted">
                                <span className="hidden sm:flex items-center gap-1.5">
                                    <kbd className={SPOTLIGHT_ARROW_KEY_CLASS}>↑</kbd>
                                    <kbd className={SPOTLIGHT_ARROW_KEY_CLASS}>↓</kbd>
                                    <span className="ml-0.5">{t('navigate', {}, 'Navigate')}</span>
                                </span>
                                <span className="hidden sm:flex items-center gap-1.5">
                                    <kbd className={SPOTLIGHT_KEY_CLASS}>↵</kbd>
                                    <span className="ml-0.5">{t('select', {}, 'Select')}</span>
                                </span>
                                {several ? (
                                    <span className="hidden sm:flex items-center gap-1.5">
                                        <kbd className={SPOTLIGHT_KEY_CLASS}>Tab</kbd>
                                        <span className="ml-0.5">{t('switchMode', {}, 'Switch mode')}</span>
                                    </span>
                                ) : null}
                            </div>
                            {several ? (
                                <div className="flex sm:hidden items-center gap-1">
                                    {modes.map((name) => (
                                        <button key={name} type="button" onClick={go(name)} className={cx('p-2 rounded-lg transition-colors', mode === name && 'bg-active')} aria-label={label(name)}>
                                            <span className={SPOTLIGHT_PHONE_ICON_CLASS} dangerouslySetInnerHTML={drawing(SPOTLIGHT_MODES[name].icon)} />
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                            <div className="hidden sm:block text-mini text-fg-disabled font-medium">NeuraKit Spotlight</div>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

/** The page's spotlight: useSpotlight() below it opens it, and so do its shortcuts. */
export function SpotlightProvider({ children, onAction, onOpenChange, placeholders, showModes, showFooter, panelSize, renderAi, ...options }: SpotlightProviderProps) {
    const latest = useRef({ options, onAction, onOpenChange });
    latest.current = { options, onAction, onOpenChange };
    const [engine] = useState<Engine>(() =>
        createSpotlight<ReactElement>({
            options: () => latest.current.options,
            events: { action: (event) => latest.current.onAction?.(event), openChange: (open) => latest.current.onOpenChange?.(open) },
        }),
    );

    return (
        <SpotlightContext.Provider value={engine}>
            {children}
            <SpotlightHost {...{ engine, placeholders, showModes, showFooter, panelSize, renderAi }} modes={spotlightModes(options)} />
        </SpotlightContext.Provider>
    );
}
