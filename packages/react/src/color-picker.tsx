import { forwardRef, useReducer, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import {
    COLOR_ACTIONS_CLASS,
    COLOR_CLEAR_CLASS,
    COLOR_DOT_CLASS,
    COLOR_FOOTER_CLASS,
    COLOR_FOOTER_ROW_CLASS,
    COLOR_FOOTER_TEXT_CLASS,
    COLOR_GRID_CLASS,
    COLOR_HINT_CLASS,
    COLOR_LABEL_CLASS,
    COLOR_LEFT_ICON_CLASS,
    COLOR_OPTION_CHIP_CLASS,
    COLOR_OPTION_CLASS,
    COLOR_OPTION_TOKEN_CLASS,
    COLOR_SEARCH_ROW_CLASS,
    COLOR_SWATCHES_CLASS,
    COLOR_SWATCH_CLASS,
    COLOR_TOGGLE_CLASS,
    COLOR_TOGGLE_ICON_CLASS,
    COLOR_WORDS,
    colorPickerSettings,
    colorSwatchKey,
    colorSwatches,
    colorSwatchTitle,
    createColorPicker,
    rgbToString,
    type ColorPickerEngine,
    type ColorSwatch,
} from '../../shared/src/color-picker';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { mergeRefs, useFormReset, useIsomorphicLayoutEffect } from './utils';

const HIDDEN = { display: 'none' } as const;

/**
 * <neura::color-picker> in React, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/color-picker.ts): a field that reads a Tailwind token (red-500),
 * a hex or an rgb(), the swatch it makes beside it, and a palette to pick from, searched by
 * token or hex. What it holds is a hex: `onChange` hears each change made in it, and with a
 * `name` (or a `value`) a hidden input holds it and sends `input` and `change`, as the view's
 * does. Its props reach its root, where Blade drops its attributes.
 */
export interface ColorPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'color'> {
    /** The color, as x-model or wire:model gives it: a token, a hex or an rgb(); its changes reach the field. */
    value?: string | null;
    /** The color to start with, without `value`. */
    defaultValue?: string | null;
    /** A change made in the picker: its hex, or '' once emptied or unreadable. */
    onChange?: (hex: string) => void;
    name?: string | null;
    disabled?: boolean | string;
    label?: ReactNode;
    hint?: ReactNode;
    /** An icon at the field's start. */
    leftIcon?: ReactNode;
    placeholder?: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    rounded?: string;
    shadow?: string;
    popupVariant?: 'default' | 'menu' | 'compact' | (string & {});
    popupSize?: 'xs' | 'sm' | 'md' | 'lg' | (string & {});
    popupAlign?: 'left' | 'right' | (string & {});
    /** The palette, `{ token, hex }` each; the view's Tailwind colors without it. */
    colors?: ColorSwatch[];
}

export const ColorPicker = forwardRef<HTMLDivElement, ColorPickerProps>(function ColorPicker(
    { value, defaultValue, onChange, name, disabled, label, hint, leftIcon, placeholder, size, rounded, shadow, popupVariant, popupSize, popupAlign, colors, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const word = (key: keyof typeof COLOR_WORDS) => t(key, {}, COLOR_WORDS[key]);
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = colorPickerSettings({ name, disabled, label: label as string | null, hint: hint as string | null, leftIcon, placeholder, size, rounded, shadow, popupVariant, popupSize, popupAlign, colors }, config);
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const hidden = useRef<HTMLInputElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const controlled = value !== undefined;
    const [engine] = useState<ColorPickerEngine>(() =>
        createColorPicker(
            {
                root: () => root.current,
                field: () => field.current,
                hidden: () => hidden.current,
                render: () => live.current && redraw(),
                changed: (hex) => handlers.current.onChange?.(hex),
            },
            { palette: () => now.current.palette, disabled: () => now.current.disabled, value: controlled ? value : defaultValue },
        ),
    );
    const [first] = useState(() => engine.state.display);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    useFormReset(field, () => engine.back(controlled ? undefined : (defaultValue ?? null)));

    // The app's value, when it changes: as the view's $watch, not on every render.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.setValue(value);
    }, [value]);

    const state = engine.state;
    const { mounted, stage } = useMenuPresence(state.open && !settings.disabled, panel);
    const stop = (event: { stopPropagation(): void }) => event.stopPropagation();

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx('w-full', className)} data-nk-color-picker="">
            <div className="relative">
                {settings.name !== null || controlled ? <input ref={hidden} type="hidden" name={settings.name ?? undefined} value={state.hex || ''} /> : null}

                {settings.label !== null ? <label className={COLOR_LABEL_CLASS}>{label}</label> : null}

                {/* The palette grows out of the field, not out of the swatch button or the hint */}
                <div className={settings.frame} data-menu-trigger="">
                    <div className={COLOR_GRID_CLASS} style={{ gridTemplateColumns: settings.columns }}>
                        {settings.leftIcon !== null ? withIcon(leftIcon, COLOR_LEFT_ICON_CLASS, 'left-icon') : null}

                        <input
                            ref={field}
                            type="text"
                            placeholder={settings.placeholder ?? word('colorExample')}
                            autoComplete="off"
                            data-slot="control"
                            disabled={settings.disabled}
                            className={settings.control}
                            defaultValue={first}
                            onInput={(event) => engine.input(event.currentTarget.value)}
                            onFocus={() => engine.reach()}
                            onClick={() => engine.reach()}
                            onKeyDown={(event) => event.key === 'Escape' && engine.close()}
                        />

                        <div className={COLOR_ACTIONS_CLASS} data-slot="input-actions">
                            <div className={cx(COLOR_SWATCH_CLASS, !state.hex && 'opacity-50')} style={{ backgroundColor: state.hex || 'transparent' }} title={state.hex || ''} />
                            <button
                                type="button"
                                className={COLOR_TOGGLE_CLASS}
                                aria-label={word('chooseColor')}
                                aria-expanded={state.open}
                                disabled={settings.disabled}
                                onClick={(event) => {
                                    stop(event);
                                    engine.toggle();
                                }}
                            >
                                <OutlineIcon name="swatch" className={COLOR_TOGGLE_ICON_CLASS} data-slot="input-option" />
                            </button>
                        </div>
                    </div>
                </div>

                {settings.hint !== null ? <p className={COLOR_HINT_CLASS}>{hint}</p> : null}

                <div ref={panel} className={menuClass(settings.panel, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN} onClick={stop}>
                    <div className={COLOR_SEARCH_ROW_CLASS}>
                        <div className={settings.searchFrame}>
                            <input
                                type="text"
                                value={state.query}
                                placeholder={word('colorSearch')}
                                autoComplete="off"
                                className={settings.search}
                                onChange={(event) => engine.search(event.currentTarget.value)}
                                onKeyDown={(event) => event.key === 'Escape' && engine.close()}
                                onClick={stop}
                            />
                        </div>
                    </div>

                    <div className={COLOR_SWATCHES_CLASS}>
                        {colorSwatches(settings.palette, state.query).map((color, index) => (
                            <button
                                key={colorSwatchKey(color, index)}
                                type="button"
                                className={COLOR_OPTION_CLASS}
                                title={colorSwatchTitle(color)}
                                onClick={(event) => {
                                    stop(event);
                                    engine.choose(color);
                                }}
                            >
                                <div className={COLOR_OPTION_CHIP_CLASS} style={{ backgroundColor: color.hex ?? undefined }} />
                                <span className={COLOR_OPTION_TOKEN_CLASS}>{color.token ?? ''}</span>
                            </button>
                        ))}
                    </div>

                    <div className={COLOR_FOOTER_CLASS}>
                        <div className={COLOR_FOOTER_ROW_CLASS}>
                            <div className={COLOR_FOOTER_TEXT_CLASS}>
                                {/* The spaces the view leaves between its spans: drawn, beside the dot's margins. */}
                                <span className="font-mono">{state.hex ? state.hex.toUpperCase() : ''}</span>{' '}
                                <span className={COLOR_DOT_CLASS}>·</span>{' '}
                                <span className="font-mono">{rgbToString(state.rgb)}</span>
                            </div>
                            <button type="button" className={COLOR_CLEAR_CLASS} onClick={() => engine.clear()}>
                                {word('clear')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
});
