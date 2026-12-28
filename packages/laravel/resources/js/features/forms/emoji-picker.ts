import { ALL_EMOJIS, EMOJI_CATEGORIES, type EmojiCategory, type EmojiItem } from './emoji-data';

export type NeuraEmojiPickerOptions = {
    initialValue?: string | null;
    disabled?: boolean;
    wireProperty?: string | null;
    closeOnSelect?: boolean;
    recentLimit?: number;
    for?: string | null;
};

const RECENT_KEY = 'neura.emoji-picker.recent';

function loadRecent(limit: number): string[] {
    try {
        const raw = localStorage.getItem(RECENT_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((e) => typeof e === 'string').slice(0, limit);
    } catch {
        return [];
    }
}

function saveRecent(emoji: string, limit: number): string[] {
    const next = [emoji, ...loadRecent(limit).filter((e) => e !== emoji)].slice(0, limit);
    try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
        // ignore quota / private mode
    }
    return next;
}

function insertAtCursor(el: HTMLInputElement | HTMLTextAreaElement, emoji: string): string {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + emoji + el.value.slice(end);
    el.value = next;
    const caret = start + emoji.length;
    try {
        el.setSelectionRange(caret, caret);
    } catch {
        // An email or a number field has no caret to move.
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return next;
}

export function neuraEmojiPicker({
    initialValue = null,
    disabled = false,
    wireProperty = null,
    closeOnSelect = true,
    recentLimit = 24,
    for: forId = null,
}: NeuraEmojiPickerOptions = {}) {
    return {
        isDisabled: disabled,
        wireProperty,
        closeOnSelect,
        forId,
        open: false,
        query: '',
        value: initialValue ?? '',
        category: 'smileys',
        recent: [] as string[],
        categories: EMOJI_CATEGORIES as EmojiCategory[],
        // The picker is writing in its own field: that `input` event is for the page.
        _writing: false,
        // Named here: Alpine would put it on the page around, where the pickers share it.
        __cleanup: undefined as (() => void) | undefined,

        init() {
            this.recent = loadRecent(recentLimit);

            if (this.wireProperty && (this as any).$wire) {
                const wireValue = (this as any).$wire.get(this.wireProperty);
                if (typeof wireValue === 'string') {
                    this.value = wireValue;
                }
            } else {
                const hidden = (this as any).$refs?.hidden as HTMLInputElement | undefined;
                if (hidden?.value) {
                    this.value = hidden.value;
                }
            }

            if (this.wireProperty && (this as any).$wire) {
                (this as any).$watch(
                    () => (this as any).$wire.get(this.wireProperty),
                    (newValue: string | null) => this.follow(newValue)
                );
            } else {
                // x-model is on the hidden input, bound once this has run: its text is read then, and followed.
                (this as any).$nextTick(() => {
                    const hidden = (this as any).$refs?.hidden as (HTMLInputElement & { _x_model?: { get: () => string | null } }) | undefined;
                    const model = hidden?._x_model;
                    if (!model) return;
                    (this as any).$watch(() => model.get(), (newValue: string | null) => this.follow(newValue));
                    this.follow(model.get() || this.value);
                });
            }

            const handleClickOutside = (event: MouseEvent) => {
                if (!this.open) return;
                const target = event.target as Node | null;
                const el = (this as any).$el as HTMLElement | undefined;
                if (!el || !target) return;
                if (!el.contains(target)) {
                    this.open = false;
                }
            };

            document.addEventListener('click', handleClickOutside, true);
            this.__cleanup = () => {
                document.removeEventListener('click', handleClickOutside, true);
            };
        },

        destroy() {
            this.__cleanup?.();
        },

        // The app's text; none empties the field.
        follow(value?: string | null) {
            this.value = String(value ?? '');
            const hidden = (this as any).$refs?.hidden as HTMLInputElement | undefined;
            if (hidden) hidden.value = this.value;
        },

        focusInPanel(): boolean {
            return Boolean(((this as any).$refs?.panel as HTMLElement | undefined)?.contains(document.activeElement));
        },

        // Escape shuts the panel from anywhere in the picker, and nothing around it: a modal stays open.
        escape(event: KeyboardEvent) {
            if (!this.open || event.isComposing || event.keyCode === 229) return;
            event.stopPropagation();
            const inside = this.focusInPanel();
            this.open = false;
            if (inside) (this as any).$nextTick(() => (this as any).$refs?.toggle?.focus());
        },

        toggle() {
            if (this.isDisabled) return;
            this.open = !this.open;
            if (this.open) {
                (this as any).$nextTick(() => {
                    ((this as any).$refs?.search as HTMLInputElement | undefined)?.focus();
                });
            }
        },

        setCategory(id: string) {
            this.category = id;
            this.query = '';
        },

        filteredEmojis(): EmojiItem[] {
            const q = this.query.trim().toLowerCase();
            if (q) {
                return ALL_EMOJIS.filter((item) => {
                    const hay = `${item.n} ${item.k ?? ''}`.toLowerCase();
                    return hay.includes(q) || item.e === q;
                }).slice(0, 96);
            }

            if (this.category === 'recent') {
                return this.recent.map((e) => ALL_EMOJIS.find((item) => item.e === e) ?? { e, n: e });
            }

            return this.categories.find((c) => c.id === this.category)?.emojis ?? [];
        },

        syncHidden() {
            const hidden = (this as any).$refs?.hidden as HTMLInputElement | undefined;
            if (hidden) {
                hidden.value = this.value;
                hidden.dispatchEvent(new Event('input', { bubbles: true }));
            }

            if (this.wireProperty && (this as any).$wire) {
                // Only .live sends a request at once.
                const attribute = hidden?.getAttributeNames().find((name) => name.startsWith('wire:model'));
                (this as any).$wire.set(this.wireProperty, this.value, attribute?.includes('.live') ?? false);
            }
        },

        // The field left, or an emoji picked: what wire:model.blur and .change wait for, on the hidden input that carries them.
        leave(events = ['change', 'blur']) {
            const hidden = (this as any).$refs?.hidden as HTMLInputElement | undefined;
            for (const name of events) hidden?.dispatchEvent(new Event(name));
        },

        resolveTarget(): HTMLInputElement | HTMLTextAreaElement | null {
            if (this.forId) {
                const el = document.getElementById(this.forId);
                if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
                    return el;
                }
            }

            const input = (this as any).$refs?.input as HTMLInputElement | HTMLTextAreaElement | undefined;
            return input ?? null;
        },

        choose(emoji: string) {
            if (this.isDisabled || !emoji) return;

            this.recent = saveRecent(emoji, recentLimit);

            const target = this.resolveTarget();
            const own = target === ((this as any).$refs?.input ?? null);
            let next = emoji;
            if (target) {
                this._writing = own;
                next = insertAtCursor(target, emoji);
                this._writing = false;
            }
            if (own) {
                this.value = next;
                this.syncHidden();
                this.leave();
            }

            (this as any).$dispatch('emoji-select', { emoji });

            const inside = this.focusInPanel();
            if (this.closeOnSelect) {
                this.open = false;
            }

            (this as any).$nextTick(() => {
                if (target) target.focus();
                // The button picked may be gone: the panel shut, the recent ones in a new order.
                else if (inside && this.closeOnSelect) (this as any).$refs?.toggle?.focus();
                else if (inside && !this.focusInPanel()) (this as any).$refs?.search?.focus();
            });
        },

        onInput(event: Event) {
            if (this._writing) return;
            const el = event.target as HTMLInputElement;
            this.value = el.value;
            this.syncHidden();
        },

        clear() {
            this.value = '';
            this.syncHidden();
            const input = (this as any).$refs?.input as HTMLInputElement | undefined;
            if (input) {
                input.value = '';
                this._writing = true;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                this._writing = false;
            }
            this.leave();
        },
    };
}

if (typeof window !== 'undefined') {
    (window as any).neuraEmojiPicker = neuraEmojiPicker;
}
