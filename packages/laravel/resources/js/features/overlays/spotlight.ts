import { onAlpineInit } from '../../runtime/alpine';
import { defaultPlaceholders, formatAiResponseSafe, iconMap } from './spotlight-content';

export {};

/* =========================================================================
 | Enums
 |========================================================================= */

export enum SpotlightMode {
    Search = 'search',
    Command = 'command',
    Ai = 'ai',
}

export enum SpotlightActionType {
    Url = 'url',
    Command = 'command',
    Dispatch = 'dispatch',
    Wire = 'wire',
    Javascript = 'js',
    Copy = 'copy',
    Modal = 'modal',
}

export enum SpotlightGroup {
    General = 'general',
    Navigation = 'navigation',
    Commands = 'commands',
    Actions = 'actions',
    Settings = 'settings',
    Content = 'content',
    Users = 'users',
    Recent = 'recent',
    Favorites = 'favorites',
    Help = 'help',
}

/* =========================================================================
 | Interfaces
 |========================================================================= */

interface SpotlightOptions {
    mode?: SpotlightMode | string;
    placeholder?: string;
    query?: string;
}

interface SpotlightResult {
    id: string;
    title: string;
    description?: string;
    icon?: string;
    url?: string;
    action?: string;
    actionType?: string;
    params?: any[];
    group?: string;
    priority?: number;
    shortcut?: string;
    badge?: string;
    disabled?: boolean;
}

interface SpotlightConfig {
    defaultMode: string;
    debounceMs: number;
    maxResults: number;
    showModes: boolean;
    showFooter: boolean;
    enabledModes: string[];
    modes: Array<{ value: string; label: string; icon: string; shortcut: string }>;
    groups: Array<{ value: string; label: string; icon: string; priority: number }>;
}

interface AlpineSpotlightData {
    isOpen: boolean;
    mode: string;
    query: string;
    results: SpotlightResult[];
    selectedIndex: number;
    isLoading: boolean;
    aiResponse: string;
    placeholder: string | null;
    config: SpotlightConfig;
}

/* =========================================================================
 | Global API
 |========================================================================= */

if (typeof window !== 'undefined') {
    const getComponent = () => {
        const el = document.querySelector('[wire\\:key="neura-spotlight-manager"]');
        return el ? (window as any).Livewire?.find(el.getAttribute('wire:id')) : null;
    };

    (window as any).NeuraKitSpotlight = {
        open: (options: SpotlightOptions = {}) => getComponent()?.call('open', options),
        close: () => getComponent()?.call('close'),
        toggle: (options: SpotlightOptions = {}) => getComponent()?.call('toggle', options),
        setMode: (mode: string) => getComponent()?.call('setMode', mode),
        stream: (content: string, append = true) => getComponent()?.call('streamAiResponse', content, append),
        setResults: (results: SpotlightResult[]) => getComponent()?.set('results', results),
        setLoading: (loading: boolean) => getComponent()?.set('isLoading', loading),
        execute: (id: string, params: any[] = []) => getComponent()?.call('executeCommand', { commandId: id, params }),
        search: (query: string) => getComponent()?.call('search', { query }),
        isOpen: () => getComponent()?.get('isOpen') ?? false,
        getModes: () => Object.values(SpotlightMode),
    };

    /* =========================================================================
     | Alpine Component
     |========================================================================= */

    function neuraSpotlight(initialData: Partial<AlpineSpotlightData>) {
        return {
            // State (synced via @entangle)
            isOpen: initialData.isOpen || false,
            mode: initialData.mode || 'search',
            query: initialData.query || '',
            results: initialData.results || [],
            selectedIndex: initialData.selectedIndex || 0,
            isLoading: initialData.isLoading || false,
            aiResponse: initialData.aiResponse || '',
            placeholder: initialData.placeholder || null,
            config: initialData.config || {},
            _stopListening: undefined as (() => void) | undefined,

            init() {
                // Focus input when opened
                this.$watch('isOpen', (open: boolean) => {
                    if (open) {
                        this.$nextTick(() => (this.$refs.input as HTMLInputElement)?.focus());
                    } else {
                        this.aiResponse = '';
                        this.placeholder = null;
                    }
                });

                // Keep selection in bounds
                this.$watch('results', () => {
                    if (this.selectedIndex >= this.results.length) {
                        this.selectedIndex = Math.max(0, this.results.length - 1);
                    }
                });

                // Livewire event listeners
                this._stopListening = window.Livewire?.on('theme:toggle', () => {
                    const theme = (window as unknown as { Theme?: { toggle: (origin?: unknown) => void } }).Theme;
                    theme?.toggle();
                });
            },

            destroy() {
                this._stopListening?.();
            },

            // Helpers
            isModeAvailable(mode: string): boolean {
                const enabled = this.config?.enabledModes;
                if (!enabled || enabled.length === 0) return true;
                return enabled.includes(mode);
            },

            getAvailableModes(): Array<{ value: string; label: string; icon: string; shortcut: string }> {
                const enabled = this.config?.enabledModes;
                const allModes = this.config?.modes || [];
                if (!enabled || enabled.length === 0) return allModes;
                return allModes.filter((m: any) => enabled.includes(m.value));
            },

            getPlaceholder(): string {
                if (this.placeholder) return this.placeholder;
                // Try to get from config (translated), fallback to defaults
                const configPlaceholder = this.config?.modes?.find((m: any) => m.value === this.mode)?.placeholder;
                return configPlaceholder || defaultPlaceholders[this.mode] || 'Search...';
            },

            getIconSvg(name: string): string {
                return iconMap[name] || iconMap['arrow-right'];
            },

            formatAiResponse(text: string): string {
                return formatAiResponseSafe(text);
            },

            // Navigation
            moveUp() {
                if (this.results.length === 0) return;
                this.selectedIndex = this.selectedIndex > 0 ? this.selectedIndex - 1 : this.results.length - 1;
                this.scrollToSelected();
            },

            moveDown() {
                if (this.results.length === 0) return;
                this.selectedIndex = this.selectedIndex < this.results.length - 1 ? this.selectedIndex + 1 : 0;
                this.scrollToSelected();
            },

            scrollToSelected() {
                this.$nextTick(() => {
                    const selected = (this.$refs.resultsList as HTMLElement)?.querySelector('[aria-selected="true"]') as HTMLElement;
                    selected?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                });
            },

            selectResult(index: number) {
                this.selectedIndex = index;
            },

            executeSelected() {
                if (this.mode === 'ai') {
                    if (this.query.trim()) {
                        (this as any).$wire.submitAiQuery();
                    }
                    return;
                }

                const selected = this.results[this.selectedIndex];
                if (selected && !selected.disabled) {
                    (this as any).$wire.handleResult(selected);
                }
            },
        };
    }

    // Register
    onAlpineInit(() => {
        (window as any).Alpine.data('neuraSpotlight', neuraSpotlight);
    });

    if ((window as any).Alpine) {
        (window as any).Alpine.data('neuraSpotlight', neuraSpotlight);
    }
}
