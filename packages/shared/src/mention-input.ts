import type { NeuraKitStyleConfig } from '@neura-kit/tokens';
import { toneLook } from './look';
import { filledValue, phpInt, phpTruthy, prefersReducedMotion } from './utils';

/**
 * <neura::mention-input>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/mention-input) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/forms/mention-input.ts), step for step, outside Alpine. An autosizing
 * textarea where @people and #channels are single tokens; suggestions open at the caret; a
 * mirror behind the transparent field tints the tokens, and assistive tech reads the plain text.
 *
 * The engine owns what the script owns: the textarea's value and height (the field is not
 * controlled by the framework), the mirror's tokens, the probe that finds the caret, the
 * panel's place and the glide under the active suggestion. The frameworks draw the view's
 * markup from the engine's state and leave those alone.
 *
 * As the view does, the app's text (`value`, `v-model`) keeps the mentions it still reads, at
 * their new places, and the app does not hear it back; mentions whose place does not read as
 * their token (`@Name`, `#name`) are left out; the suggestions shut when the user presses
 * outside the field or the focus goes elsewhere; two people or channels with the same id are
 * each listed; the panel keeps showing what it listed while it fades out; and an option turns
 * active under a moving pointer, not when it comes under a still one.
 *
 * Where the components part from the view, on purpose:
 * - new lists and settings reach it, an open list, the text, the caret and the choice kept
 *   (the view reads them once);
 * - the view's Livewire `method` is `onSubmit`; `wire:model` is the app's binding.
 *
 * The panel grows out of the field with the kit's popup motion (menu-morph.ts), which the
 * components start; they place it in the engine's afterDraw, run as the view's $nextTick: held
 * for the panel's "to" classes while its transition starts (useMenuPresence), else a task later.
 */

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const BOUNDARY = /[\s([{"']/;

export type MentionKind = 'person' | 'channel';

export interface Mention {
    kind: MentionKind;
    id: string;
    label: string;
    start: number;
    end: number;
}

export interface MentionPerson {
    id: string;
    name: string;
    role?: string;
    avatar?: string;
}

export interface MentionChannel {
    id: string;
    name: string;
    description?: string;
    members?: number;
}

export type MentionItem = MentionPerson | MentionChannel;

export interface MentionTrigger {
    kind: MentionKind;
    start: number;
    query: string;
}

/** What `mention-submit` and `onSubmit` carry. */
export interface MentionSubmit {
    text: string;
    serialized: string;
    mentions: Mention[];
}

export function mentionText(kind: MentionKind, label: string): string {
    return `${kind === 'channel' ? '#' : '@'}${label}`;
}

function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}

/** The mentions of `previous`, where they still read as their token in `next`. */
export function reconcileMentions(previous: string, next: string, mentions: Mention[]): Mention[] {
    let prefix = 0;
    const maxPrefix = Math.min(previous.length, next.length);
    while (prefix < maxPrefix && previous[prefix] === next[prefix]) prefix += 1;

    let suffix = 0;
    while (suffix < previous.length - prefix && suffix < next.length - prefix && previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]) {
        suffix += 1;
    }

    const delta = next.length - previous.length;
    const changeEnd = previous.length - suffix;

    return mentions
        .flatMap((mention) => {
            if (mention.end <= prefix) return [mention];
            if (mention.start >= changeEnd) {
                return [{ ...mention, start: mention.start + delta, end: mention.end + delta }];
            }
            return [];
        })
        .filter((mention) => next.slice(mention.start, mention.end) === mentionText(mention.kind, mention.label));
}

/** The @ or # the caret is typing after, if any. */
export function findMentionTrigger(text: string, caret: number, mentions: Mention[]): MentionTrigger | null {
    if (mentions.some((mention) => mention.start < caret && caret < mention.end)) return null;

    for (let index = caret - 1; index >= 0; index -= 1) {
        const char = text[index];
        if (char === '\n') return null;
        if (char !== '@' && char !== '#') continue;

        const before = index === 0 ? '' : text[index - 1];
        if (index > 0 && !BOUNDARY.test(before)) return null;
        if (mentions.some((mention) => mention.start <= index && index < mention.end)) return null;

        const query = text.slice(index + 1, caret);
        if (query.length > 48) return null;

        return { kind: char === '#' ? 'channel' : 'person', start: index, query };
    }

    return null;
}

/** People or channels for a query: names that start with it, then words, then anywhere, then role or description. */
export function rankMentions<T extends { name: string; role?: string; description?: string }>(items: T[], query: string): T[] {
    const needle = query.trim().toLowerCase();
    const scored = items.map((item, index) => {
        if (!needle) return { item, score: 1, index };
        const name = item.name.toLowerCase();
        const extra = `${item.role ?? ''} ${item.description ?? ''}`.toLowerCase();
        let score = 9;
        if (name.startsWith(needle)) score = 0;
        else if (name.split(/\s+/).some((word) => word.startsWith(needle))) score = 1;
        else if (name.includes(needle)) score = 2;
        else if (extra.includes(needle)) score = 3;
        return { item, score, index };
    });

    return scored
        .filter((entry) => entry.score < 9)
        .sort((a, b) => a.score - b.score || a.index - b.index)
        .map((entry) => entry.item);
}

/** The text with each mention as <@id> or <#id>: the view's serialized(). */
export function serializeMentions(text: string, mentions: Mention[]): string {
    let out = text;
    [...mentions]
        .sort((a, b) => b.start - a.start)
        .forEach((mention) => {
            const token = mention.kind === 'channel' ? `<#${mention.id}>` : `<@${mention.id}>`;
            out = out.slice(0, mention.start) + token + out.slice(mention.end);
        });
    return out;
}

export function mentionInitials(name: string): string {
    return name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
}

/** A suggestion's second line: a person's role, a channel's description and members. */
export function mentionMeta(item: MentionItem): string {
    if ('members' in item && item.members) return `${item.description ?? ''} · ${item.members} members`.replace(/^ \u00b7 /, '');
    return ('role' in item ? item.role : (item as MentionChannel).description) || '';
}

/**
 * Mentions that read as their token at their place in `text`, in order, none over another; each
 * kept as given (its id as the app wrote it, as a chosen one keeps its person's): the view's.
 */
export function mentionsIn(text: string, mentions: unknown): Mention[] {
    const list = Array.isArray(mentions) ? mentions : [];
    const kept: Mention[] = [];
    let end = 0;
    list
        .filter((mention): mention is Mention => !!mention && typeof mention === 'object' && Number.isInteger(mention.start) && Number.isInteger(mention.end))
        .sort((a, b) => a.start - b.start)
        .forEach((mention) => {
            const token = mentionText(mention.kind === 'channel' ? 'channel' : 'person', String(mention.label));
            if (mention.start < end || text.slice(mention.start, mention.end) !== token) return;
            kept.push(mention);
            end = mention.end;
        });
    return kept;
}

function insertText(input: HTMLTextAreaElement, text: string): void {
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    input.focus();
    const wrote = text === '' ? document.execCommand('delete', false) : document.execCommand('insertText', false, text);
    if (wrote) return;

    const next = input.value.slice(0, start) + text + input.value.slice(end);
    input.value = next;
    const caret = start + text.length;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

export interface MentionInputProps {
    label?: unknown;
    placeholder?: unknown;
    people?: unknown;
    channels?: unknown;
    value?: unknown;
    mentions?: unknown;
    name?: unknown;
    id?: unknown;
    minRows?: unknown;
    maxRows?: unknown;
    maxSuggestions?: unknown;
    placement?: unknown;
    submitOnEnter?: unknown;
    size?: unknown;
    variant?: unknown;
    color?: unknown;
    rounded?: unknown;
    shadow?: unknown;
    disabled?: unknown;
    ariaLabel?: unknown;
}

export interface MentionInputConfig {
    text: string;
    mentions: Mention[];
    people: MentionPerson[];
    channels: MentionChannel[];
    minRows: number;
    maxRows: number;
    maxSuggestions: number;
    placement: 'auto' | 'top' | 'bottom';
    submitOnEnter: boolean;
    disabled: boolean;
    listId: string;
}

const text = (value: unknown): string => (value === null || value === undefined || value === false ? '' : value === true ? '1' : String(value));

/** The view's lists: a JSON string, or a list (its values). */
function listOf<T>(value: unknown): T[] {
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return parsed && typeof parsed === 'object' ? (Object.values(parsed) as T[]) : [];
        } catch {
            return [];
        }
    }
    if (!value) return [];
    return Array.isArray(value) ? value : typeof value === 'object' ? (Object.values(value) as T[]) : [];
}

/** The view's random id (nk-mention- and eight hex digits), made from a framework's stable id instead. */
export function mentionInputId(stable: string): string {
    let hash = 0x811c9dc5;
    for (const char of stable) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return `nk-mention-${hash.toString(16).padStart(8, '0')}`;
}

/** What the view works out in PHP: its look, its field and the script's config. `id`: the field's id. */
export function mentionInputSettings(props: MentionInputProps, id: string, config: NeuraKitStyleConfig = {}) {
    const look = toneLook('mention-input', props, config);
    const minRows = Math.max(1, phpInt(props.minRows ?? 1));
    const maxRows = Math.max(minRows, phpInt(props.maxRows ?? 8));
    const placement = ['auto', 'top', 'bottom'].includes(props.placement as string) ? (props.placement as MentionInputConfig['placement']) : 'auto';
    const value = text(props.value ?? '');

    return {
        ...look,
        label: filledValue(props.label) ? text(props.label) : null,
        placeholder: props.placeholder === undefined ? 'Write a comment, @ to mention' : text(props.placeholder),
        ariaLabel: phpTruthy(props.ariaLabel) ? text(props.ariaLabel) : null,
        fieldId: id,
        name: phpTruthy(props.name) ? text(props.name) : null,
        minRows,
        engine: {
            text: value,
            mentions: mentionsIn(value, listOf<Mention>(props.mentions)),
            people: listOf<MentionPerson>(props.people),
            channels: listOf<MentionChannel>(props.channels),
            minRows,
            maxRows,
            maxSuggestions: Math.max(1, phpInt(props.maxSuggestions ?? 6)),
            placement,
            submitOnEnter: phpTruthy(props.submitOnEnter),
            disabled: phpTruthy(props.disabled),
            listId: `${id}-list`,
        } satisfies MentionInputConfig,
    };
}

export interface MentionInputState {
    text: string;
    mentions: Mention[];
    people: MentionPerson[];
    channels: MentionChannel[];
    minRows: number;
    maxRows: number;
    maxSuggestions: number;
    placement: MentionInputConfig['placement'];
    submitOnEnter: boolean;
    disabled: boolean;
    listId: string;
    open: boolean;
    active: number;
    suggestions: MentionItem[];
    trigger: MentionTrigger | null;
    /** What the panel lists, people or channels: the last trigger's, kept while the panel leaves (the view's `kind`). */
    kind: MentionKind;
    live: string;
}

/** The state before the engine runs (the server's drawing): the script's data at init. */
export function mentionInputRest(config: MentionInputConfig): MentionInputState {
    return { ...config, open: false, active: 0, suggestions: [], trigger: null, kind: 'person', live: '' };
}

export const mentionOptionId = (listId: string, index: number) => `${listId}-opt-${index}`;

export function mentionActiveDescendant(state: MentionInputState): string | null {
    if (!state.open || !state.suggestions.length) return null;
    return mentionOptionId(state.listId, state.active);
}

export interface MentionInputHost {
    root(): HTMLElement | null;
    shell(): HTMLElement | null;
    input(): HTMLTextAreaElement | null;
    mirror(): HTMLElement | null;
    probe(): HTMLElement | null;
    panel(): HTMLElement | null;
    list(): HTMLElement | null;
    glide(): HTMLElement | null;
    /** `mention-add` or `mention-submit`, from the root, as the view's $dispatch sends them. */
    emit(name: 'mention-add' | 'mention-submit', detail: Mention | MentionSubmit): void;
    /** The user changed the text (x-modelable's `text`): typed, a mention chosen, sent. */
    changed(text: string, mentions: Mention[]): void;
    /** The state changed: draw it. */
    notify(): void;
    /** $nextTick: once the framework has drawn the state as it is now. */
    afterDraw(fn: () => void): void;
}

export type MentionInputEngine = ReturnType<typeof createMentionInput>;

/** The view's script (neuraMentionInput), on the host's elements. */
export function createMentionInput(config: MentionInputConfig, host: MentionInputHost) {
    const state: MentionInputState = mentionInputRest(config);
    const api = new Proxy(state, {
        set(target, key, value) {
            (target as unknown as Record<string | symbol, unknown>)[key] = value;
            host.notify();
            return true;
        },
    });
    let pending: Mention | null = null;
    let dismissed: { key: string; query: string } | null = null;
    let attached: HTMLTextAreaElement | null = null;

    function paint() {
        const mirror = host.mirror();
        const input = host.input();
        if (!mirror || !input) return;

        const value = input.value;
        const mentions = [...api.mentions].sort((a, b) => a.start - b.start);
        let html = '';
        let cursor = 0;
        mentions.forEach((mention) => {
            if (mention.start < cursor || mention.end > value.length) return;
            html += escapeHtml(value.slice(cursor, mention.start));
            html += `<span class="nk-mention-token" data-kind="${mention.kind}">${escapeHtml(value.slice(mention.start, mention.end))}</span>`;
            cursor = mention.end;
        });
        html += escapeHtml(value.slice(cursor));
        if (value.endsWith('\n')) html += '<br>';
        mirror.innerHTML = html;
        mirror.scrollTop = input.scrollTop;
    }

    function syncScroll() {
        const mirror = host.mirror();
        const input = host.input();
        if (mirror && input) mirror.scrollTop = input.scrollTop;
    }

    function resize(animate = true) {
        const input = host.input();
        if (!input) return;
        const style = getComputedStyle(input);
        const line = parseFloat(style.lineHeight) || 21;
        const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
        const min = Math.ceil(line * api.minRows + pad);
        const max = Math.ceil(line * api.maxRows + pad);
        const previous = input.offsetHeight;
        input.style.height = 'auto';
        const next = Math.min(max, Math.max(min, input.scrollHeight));
        input.style.overflowY = input.scrollHeight > max + 1 ? 'auto' : 'hidden';
        input.style.height = `${next}px`;
        if (!animate || prefersReducedMotion() || previous === next) return;
        input.animate([{ height: `${previous}px` }, { height: `${next}px` }], { duration: 280, easing: EASE });
    }

    function onInput(event?: Event) {
        const input = host.input();
        // One sent from the field tells the page of a change already read (the HTML version's).
        if (!input || event instanceof CustomEvent) return;
        const next = input.value;
        let mentions = reconcileMentions(api.text, next, api.mentions);
        if (pending && next.slice(pending.start, pending.end) === mentionText(pending.kind, pending.label)) {
            const added = pending;
            mentions = mentions.filter((mention) => mention.start !== added.start);
            mentions.push(added);
            host.emit('mention-add', { ...added });
        }
        pending = null;
        api.text = next;
        api.mentions = mentions.sort((a, b) => a.start - b.start);
        paint();
        resize(true);
        refreshTrigger();
        host.changed(api.text, api.mentions);
    }

    function refreshTrigger() {
        const input = host.input();
        if (!input || api.disabled) {
            api.open = false;
            return;
        }

        const trigger = findMentionTrigger(input.value, input.selectionStart ?? 0, api.mentions);
        if (!trigger) {
            api.open = false;
            api.trigger = null;
            dismissed = null;
            return;
        }

        const source: MentionItem[] = trigger.kind === 'channel' ? api.channels : api.people;
        if (!source.length) {
            api.open = false;
            api.trigger = null;
            return;
        }

        const key = `${trigger.start}:${trigger.kind}`;
        if (dismissed && dismissed.key === key && dismissed.query === trigger.query) {
            api.open = false;
            api.trigger = trigger;
            api.kind = trigger.kind;
            return;
        }

        const queryChanged = !api.trigger || api.trigger.query !== trigger.query || api.trigger.kind !== trigger.kind;
        api.trigger = trigger;
        api.kind = trigger.kind;
        api.suggestions = rankMentions(source, trigger.query).slice(0, api.maxSuggestions);
        if (queryChanged) api.active = 0;
        if (api.active >= api.suggestions.length) api.active = 0;
        api.live = api.suggestions.length ? `${api.suggestions.length} ${trigger.kind === 'channel' ? 'channels' : 'people'}` : 'No matches';
        api.open = true;
        host.afterDraw(() => {
            place();
            moveGlide(!queryChanged);
        });
    }

    function place() {
        const input = host.input();
        const panel = host.panel();
        const probe = host.probe();
        const shell = host.shell();
        if (!input || !panel || !probe || !shell || !api.open) return;

        const style = getComputedStyle(input);
        probe.style.width = `${input.clientWidth}px`;
        probe.style.padding = style.padding;
        probe.style.lineHeight = style.lineHeight;
        probe.textContent = input.value.slice(0, input.selectionStart ?? 0);
        const mark = document.createElement('span');
        mark.textContent = '\u200b';
        probe.append(mark);
        const markRect = mark.getBoundingClientRect();
        const shellRect = shell.getBoundingClientRect();
        const caretTop = markRect.top - input.scrollTop;
        const caretBottom = markRect.bottom - input.scrollTop;
        const width = Math.min(272, shellRect.width);
        let left = markRect.left - shellRect.left;
        left = Math.max(8, Math.min(left, shellRect.width - width - 8));
        const spaceBelow = window.innerHeight - caretBottom;
        const spaceAbove = caretTop;
        const above = api.placement === 'top' || (api.placement !== 'bottom' && spaceBelow < 300 && spaceAbove > spaceBelow);

        panel.style.width = `${width}px`;
        panel.style.left = `${left}px`;
        panel.dataset.side = above ? 'top' : 'bottom';
        if (above) {
            panel.style.top = 'auto';
            panel.style.bottom = `${shellRect.bottom - caretTop + 6}px`;
        } else {
            panel.style.bottom = 'auto';
            panel.style.top = `${caretBottom - shellRect.top + 6}px`;
        }
    }

    function moveGlide(animate = true) {
        const list = host.list();
        const glide = host.glide();
        if (!list || !glide || !api.suggestions.length) return;
        const option = list.querySelector<HTMLElement>(`[data-index="${api.active}"]`);
        if (!option) return;
        const top = option.offsetTop;
        const height = option.offsetHeight;
        if (!animate || prefersReducedMotion()) {
            glide.style.transform = `translateY(${top}px)`;
            glide.style.height = `${height}px`;
        } else {
            glide.animate(
                [
                    { transform: glide.style.transform || `translateY(${top}px)`, height: glide.style.height || `${height}px` },
                    { transform: `translateY(${top}px)`, height: `${height}px` },
                ],
                { duration: 180, easing: EASE },
            );
            glide.style.transform = `translateY(${top}px)`;
            glide.style.height = `${height}px`;
        }
        option.scrollIntoView({ block: 'nearest' });
    }

    function choose(item: MentionItem) {
        const trigger = api.trigger;
        const input = host.input();
        if (!trigger || !input || !item) return;
        const token = mentionText(trigger.kind, item.name);
        const start = trigger.start;
        pending = { kind: trigger.kind, id: item.id, label: item.name, start, end: start + token.length };
        input.focus();
        input.setSelectionRange(start, input.selectionStart ?? start);
        api.open = false;
        api.trigger = null;
        insertText(input, `${token} `);
    }

    function onKey(event: KeyboardEvent) {
        if (api.disabled || event.isComposing || event.keyCode === 229) return;
        const input = host.input();
        if (!input) return;

        if (api.open) {
            if (event.key === 'ArrowDown' && api.suggestions.length) {
                event.preventDefault();
                api.active = (api.active + 1) % api.suggestions.length;
                moveGlide(true);
                return;
            }
            if (event.key === 'ArrowUp' && api.suggestions.length) {
                event.preventDefault();
                api.active = (api.active - 1 + api.suggestions.length) % api.suggestions.length;
                moveGlide(true);
                return;
            }
            if ((event.key === 'Enter' || event.key === 'Tab') && api.suggestions[api.active]) {
                event.preventDefault();
                choose(api.suggestions[api.active]);
                return;
            }
            if (event.key === 'Escape') {
                event.preventDefault();
                if (api.trigger) dismissed = { key: `${api.trigger.start}:${api.trigger.kind}`, query: api.trigger.query };
                api.open = false;
                return;
            }
        }

        const start = input.selectionStart ?? 0;
        const end = input.selectionEnd ?? start;
        if (event.key === 'Backspace' || event.key === 'Delete') {
            let from = start;
            let to = end;
            if (start === end) {
                const hit = api.mentions.find((mention) => (event.key === 'Backspace' ? start > mention.start && start <= mention.end : start >= mention.start && start < mention.end));
                if (hit) {
                    event.preventDefault();
                    input.setSelectionRange(hit.start, hit.end);
                    insertText(input, '');
                    return;
                }
            }
            api.mentions.forEach((mention) => {
                if (mention.end > from && mention.start < to) {
                    from = Math.min(from, mention.start);
                    to = Math.max(to, mention.end);
                }
            });
            if (from !== start || to !== end) {
                event.preventDefault();
                input.setSelectionRange(from, to);
                insertText(input, '');
            }
            return;
        }

        if (start === end && event.key === 'ArrowLeft') {
            const hit = api.mentions.find((mention) => start > mention.start && start <= mention.end);
            if (hit) {
                event.preventDefault();
                input.setSelectionRange(hit.start, hit.start);
            }
            return;
        }
        if (start === end && event.key === 'ArrowRight') {
            const hit = api.mentions.find((mention) => start >= mention.start && start < mention.end);
            if (hit) {
                event.preventDefault();
                input.setSelectionRange(hit.end, hit.end);
            }
            return;
        }

        if (api.submitOnEnter && event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submit();
        }
    }

    function submit() {
        if (!api.text.trim()) return;
        const serialized = serializeMentions(api.text, api.mentions);
        host.emit('mention-submit', { text: api.text, serialized, mentions: api.mentions.map((mention) => ({ ...mention })) });
        api.text = '';
        api.mentions = [];
        api.open = false;
        const input = host.input();
        if (input) input.value = '';
        paint();
        resize(true);
        host.changed('', []);
    }

    // A press outside shuts the suggestions, as the focus gone elsewhere does (the view's
    // onOutside and onBlur). One on the panel keeps the focus in the field: its options
    // prevent it, and its scrollbar takes no focus.
    const onOutside = (event: Event) => {
        const root = host.root();
        if (!api.open || !root || root.contains(event.target as Node)) return;
        api.open = false;
    };
    const onBlur = (event: FocusEvent) => {
        const root = host.root();
        const to = event.relatedTarget;
        if (api.open && root && to instanceof Node && !root.contains(to)) api.open = false;
    };
    const onSelect = () => {
        if (document.activeElement !== host.input()) return;
        refreshTrigger();
    };
    const onKeydown = (event: Event) => onKey(event as KeyboardEvent);

    return {
        state,
        paint,
        resize,
        place,
        moveGlide,
        choose,
        submit,
        serialized: () => serializeMentions(api.text, api.mentions),

        /** init() and its $nextTick: the field's value, tokens and height, and its listeners. */
        attach() {
            const input = host.input();
            if (!input) return;
            attached = input;
            input.addEventListener('input', onInput);
            input.addEventListener('keydown', onKeydown);
            input.addEventListener('scroll', syncScroll);
            input.addEventListener('click', refreshTrigger);
            input.addEventListener('blur', onBlur);
            document.addEventListener('selectionchange', onSelect);
            document.addEventListener('pointerdown', onOutside, true);
            input.value = api.text;
            paint();
            resize(false);
        },

        destroy() {
            const input = attached;
            attached = null;
            input?.removeEventListener('input', onInput);
            input?.removeEventListener('keydown', onKeydown);
            input?.removeEventListener('scroll', syncScroll);
            input?.removeEventListener('click', refreshTrigger);
            input?.removeEventListener('blur', onBlur);
            document.removeEventListener('selectionchange', onSelect);
            document.removeEventListener('pointerdown', onOutside, true);
        },

        /** The pointer moved over an option (x-on:pointermove): one that comes under a still pointer is left as it is. */
        hover(index: number) {
            if (api.active === index) return;
            api.active = index;
            moveGlide(true);
        },

        /**
         * The app's text (the view's watch on `text`): written in the field, the mentions it still
         * reads kept at their new places; the app does not hear it back.
         */
        receive(value: unknown) {
            const next = text(value);
            if (next === api.text) return;
            api.mentions = reconcileMentions(api.text, next, api.mentions);
            api.text = next;
            const input = host.input();
            if (!input || input.value === next) return;
            input.value = next;
            paint();
            resize(false);
        },

        /** Its form set back: `first`, the text it began with and its mentions, or the app's, written in the field again. */
        back(first?: { text: unknown; mentions: unknown }) {
            if (first) {
                api.text = text(first.text);
                api.mentions = mentionsIn(api.text, listOf<Mention>(first.mentions));
            }
            const input = host.input();
            if (!input) return;
            input.value = api.text;
            paint();
            resize(false);
        },

        /** The app's mentions (a list, or JSON) for the text as it is now: those that read as their token. */
        setMentions(mentions: unknown) {
            api.mentions = mentionsIn(api.text, listOf<Mention>(mentions));
            paint();
        },

        /** New lists and settings: taken as they are, the text, the caret and an open panel kept. */
        configure(next: Omit<MentionInputConfig, 'text' | 'mentions'>) {
            const rows = next.minRows !== api.minRows || next.maxRows !== api.maxRows;
            for (const [key, value] of Object.entries(next)) {
                if (JSON.stringify((state as unknown as Record<string, unknown>)[key]) !== JSON.stringify(value)) (api as unknown as Record<string, unknown>)[key] = value;
            }
            if (rows) resize(false);
            if (api.open || api.disabled) refreshTrigger();
        },
    };
}
