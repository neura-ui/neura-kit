import { onFormReset } from '../../shared/form-reset';

export type ColorToken = {
    token?: string;
    hex: string;
};

export type NeuraColorPickerOptions = {
    palette?: ColorToken[];
    initialValue?: string | null;
    disabled?: boolean;
    wireProperty?: string | null;
};

// Types Alpine pour éviter les erreurs TypeScript
interface AlpineRefs {
    hidden?: (HTMLInputElement & { _x_model?: { get: () => unknown } }) | null;
    displayInput?: HTMLInputElement | null;
}

interface AlpineContext {
    $refs: AlpineRefs;
    $el: HTMLElement;
    $nextTick: (callback?: () => void) => Promise<void>;
}

export function neuraColorPicker({
    palette = [],
    initialValue = null,
    disabled = false,
    wireProperty = null,
}: NeuraColorPickerOptions = {}) {
    const safePalette = Array.isArray(palette) ? palette : [];

    return {
        // Types Alpine (seront injectés par Alpine.js)
        $refs: {} as AlpineRefs,
        $nextTick: (() => Promise.resolve()) as AlpineContext['$nextTick'],
        palette: safePalette,
        isDisabled: disabled,
        wireProperty: wireProperty,
        open: false,
        query: '',
        token: null as string | null,
        hex: null as string | null,
        rgb: null as { r: number; g: number; b: number } | null,
        display: '',
        // Named here: Alpine would put it on the page around, where the pickers share it.
        __cleanup: undefined as (() => void) | undefined,

        init() {
            // Get initial value from wire:model if available
            let valueToApply = initialValue;
            
            if (this.wireProperty && (this as any).$wire) {
                const wireValue = (this as any).$wire.get(this.wireProperty);
                if (wireValue) {
                    valueToApply = wireValue;
                }
            } else {
                // Fallback: check hidden input value
                const hidden = (this as any).$refs?.hidden as HTMLInputElement | null | undefined;
                if (hidden?.value) {
                    valueToApply = hidden.value;
                }
            }
            
            if (valueToApply) {
                this.applyInput(String(valueToApply), true); // Skip sync on init
            }
            // S'assurer que la valeur initiale est toujours en hex
            this.ensureHexValue();
            
            // Watch for wire:model value changes from Livewire
            if (this.wireProperty && (this as any).$wire) {
                (this as any).$watch(() => (this as any).$wire.get(this.wireProperty), (newValue: string | null) => this.follow(newValue));
            }

            // x-model is on the hidden input, bound once this has run: its color is read then, and followed.
            this.$nextTick(() => {
                const model = (this as any).$refs?.hidden?._x_model;
                if (!model || (this.wireProperty && (this as any).$wire)) return;
                (this as any).$watch(() => model.get(), (newValue: string | null) => this.follow(newValue));
                this.follow(model.get() || this.hex);
            });
            
            // Its form set back: the color it began with, or the app's, in the field and in what is posted.
            const stopReset = onFormReset(() => (this as any).$root, () => {
                const held = this.wireProperty || (this as any).$refs?.hidden?._x_model;
                this.applyInput(held ? this.token || this.hex : valueToApply, true);
            });

            // Global click handler to close when clicking outside
            const handleClickOutside = (event: MouseEvent) => {
                if (!this.open) return;
                
                const target = event.target as HTMLElement;
                if (!target) return;
                
                const el = (this as any).$el as HTMLElement | undefined;
                if (!el) return;
                
                // Check if click is inside this component
                if (!el.contains(target)) {
                    this.open = false;
                }
            };
            
            document.addEventListener('click', handleClickOutside, true);
            
            // Cleanup on destroy
            this.__cleanup = () => {
                document.removeEventListener('click', handleClickOutside, true);
                stopReset();
            };
        },

        destroy() {
            this.__cleanup?.();
        },

        // The app's color. Its own hex coming back changes nothing: the token, or a hex half typed ('' to the app), stays.
        follow(value?: string | null) {
            if ((value ?? '') !== (this.hex ?? '')) this.applyInput(value, true);
            // The binding wrote the app's own words in the hidden input: a form sends the hex.
            const hidden = (this as any).$refs?.hidden as HTMLInputElement | null | undefined;
            if (hidden) hidden.value = this.getHex();
        },

        // Force la conversion en hex si on a un token ou rgb mais pas de hex
        ensureHexValue() {
            if (!this.hex && this.token) {
                const hit = this.findByToken(this.token);
                if (hit) {
                    this.hex = hit.hex;
                    this.rgb = this.hexToRgb(hit.hex);
                }
            }
            if (!this.hex && this.rgb) {
                this.hex = this.rgbToHex(this.rgb.r, this.rgb.g, this.rgb.b);
            }
        },

        // Méthode publique pour récupérer la valeur hex (pour Livewire/Alpine)
        getHex() {
            this.ensureHexValue();
            return this.hex || '';
        },

        clamp(n: number, min: number, max: number) {
            return Math.min(max, Math.max(min, n));
        },
        hex2(n: number) {
            return n.toString(16).padStart(2, '0');
        },
        rgbToHex(r: number, g: number, b: number) {
            return `#${this.hex2(r)}${this.hex2(g)}${this.hex2(b)}`;
        },
        hexToRgb(hex?: string | null) {
            if (!hex) return null;
            const h = hex.replace('#', '').trim();
            if (![3, 6].includes(h.length)) return null;
            const full = h.length === 3 ? h.split('').map((ch) => ch + ch).join('') : h;
            const n = parseInt(full, 16);
            if (Number.isNaN(n)) return null;
            return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
        },
        rgbToString(rgb?: { r: number; g: number; b: number } | null) {
            return rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : '';
        },

        normalizeToken(str?: string | null) {
            if (!str) return null;
            let s = String(str).trim().toLowerCase();
            s = s.replace(/^bg-/, '').replace(/^text-/, '').replace(/^border-/, '');
            const m = s.match(/^([a-z]+)-(\d{2,3})$/);
            if (!m) return null;
            return `${m[1]}-${m[2]}`;
        },
        findByToken(token?: string | null) {
            if (!token) return null;
            return this.palette.find((c: ColorToken) => (c.token || '').toLowerCase() === token.toLowerCase()) || null;
        },
        parseHex(str?: string | null) {
            const s = String(str ?? '').trim();
            const m = s.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
            if (!m) return null;
            let h = m[1].toLowerCase();
            if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
            return `#${h}`;
        },
        parseRgb(str?: string | null) {
            const s = String(str ?? '').trim().toLowerCase();
            const m = s.match(/^rgba?\(\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/);
            if (!m) return null;
            const r = this.clamp(parseInt(m[1], 10), 0, 255);
            const g = this.clamp(parseInt(m[2], 10), 0, 255);
            const b = this.clamp(parseInt(m[3], 10), 0, 255);
            return { r, g, b };
        },

        applyToken(token?: string | null, skipSync = false) {
            const hit = this.findByToken(token);
            if (!hit) return false;
            this.token = hit.token ?? null;
            this.hex = hit.hex;
            this.rgb = this.hexToRgb(hit.hex);
            this.display = hit.token || '';
            if (!skipSync) this.syncHidden();
            return true;
        },
        applyHex(hex?: string | null, skipSync = false, display = hex ?? '') {
            const rgb = this.hexToRgb(hex);
            if (!rgb || !hex) return false;
            this.token = null;
            this.hex = hex;
            this.rgb = rgb;
            this.display = display.toUpperCase();
            if (!skipSync) this.syncHidden();
            return true;
        },
        applyRgb(rgb?: { r: number; g: number; b: number } | null, skipSync = false) {
            if (!rgb) return false;
            const hex = this.rgbToHex(rgb.r, rgb.g, rgb.b);
            this.token = null;
            this.hex = hex;
            this.rgb = rgb;
            this.display = this.rgbToString(rgb);
            if (!skipSync) this.syncHidden();
            return true;
        },

        applyInput(raw?: string | null, skipSync = false) {
            if (this.isDisabled && !skipSync) return;
            const str = String(raw ?? '').trim();
            if (!str) {
                this.token = null;
                this.hex = null;
                this.rgb = null;
                this.display = '';
                if (!skipSync) this.syncHidden();
                return;
            }
            // Essayer token d'abord
            const token = this.normalizeToken(str);
            if (token && this.applyToken(token, skipSync)) return;
            // Essayer hex. A short one stays short while it is typed, so that a long one can be.
            const hex = this.parseHex(str);
            const digits = str.replace('#', '');
            if (hex && this.applyHex(hex, skipSync, !skipSync && digits.length === 3 ? `#${digits}` : hex)) return;
            // Essayer rgb
            const rgb = this.parseRgb(str);
            if (rgb && this.applyRgb(rgb, skipSync)) return;
            // Valeur invalide : on garde l'affichage mais on vide hex
            this.display = str;
            this.token = null;
            this.hex = null;
            this.rgb = null;
            if (!skipSync) this.syncHidden();
        },

        syncHidden() {
            // S'assurer qu'on a toujours une valeur hex avant de synchroniser
            this.ensureHexValue();
            const value = this.hex || '';
            
            const hidden = (this as any).$refs?.hidden as HTMLInputElement | null | undefined;

            // Use $wire.set() for Livewire binding: only .live sends a request at once
            if (this.wireProperty && (this as any).$wire) {
                const attribute = hidden?.getAttributeNames().find((name) => name.startsWith('wire:model'));
                (this as any).$wire.set(this.wireProperty, value, attribute?.includes('.live') ?? false);
            }
            
            // Also update hidden input for form submissions and x-model
            if (hidden) {
                hidden.value = value;
                hidden.dispatchEvent(new Event('input', { bubbles: true }));
                hidden.dispatchEvent(new Event('change', { bubbles: true }));
            }
        },

        // The field left, or a color picked: what wire:model.blur waits for, on the hidden input that carries it.
        leave() {
            (this as any).$refs?.hidden?.dispatchEvent(new Event('blur'));
        },

        filteredPalette() {
            if (!Array.isArray(this.palette)) return [];
            const q = (this.query || '').toLowerCase().trim();
            if (!q) return this.palette;
            return this.palette.filter((c: ColorToken) => {
                const t = String(c.token || '').toLowerCase();
                const h = String(c.hex || '').toLowerCase();
                return t.includes(q) || h.includes(q);
            });
        },

        choose(color?: ColorToken | null) {
            if (!color || this.isDisabled) return;
            if (!this.applyToken(color.token)) this.applyHex(this.parseHex(color.hex));
            this.leave();
            this.query = '';
            // Close menu
            this.open = false;
        },
    };
}

if (typeof window !== 'undefined') {
    (window as any).neuraColorPicker = neuraColorPicker;
}
