import { forwardRef, useEffect, useId, useRef, useState, useSyncExternalStore, type HTMLAttributes, type ReactNode } from 'react';
import { themeIconVariant, type ThemeIconName } from '../../shared/src/icons';
import { createPullCord } from '../../shared/src/pullcord';
import { UNREAD, themeMarks, themeStore, type ThemeAnimationType, type ThemeState, type ThemeStore } from '../../shared/src/theme';
import {
    PULLCORD,
    PULLCORD_DROP,
    PULLCORD_EMBEDDED,
    PULLCORD_INK,
    PULLCORD_INNER,
    PULLCORD_REST_PATH,
    THEME_INLINE,
    THEME_INLINE_BUTTON,
    THEME_ITEM_CHOSEN,
    THEME_STACKED,
    THEME_STACKED_ACTIVE,
    THEME_STACKED_BUTTON,
    THEME_SWITCHER,
    THEME_TRIGGER,
    THEME_TRIGGER_DARK,
    THEME_TRIGGER_LIGHT,
    pullCordSettings,
    themeAnimationAttribute,
    themeSwitcherVariant,
} from '../../shared/src/theme-switcher';
import { cx, naturalIconSize, phpTruthy } from '../../shared/src/utils';
import { Button } from './button';
import { ButtonGroup } from './groups';
import { sizedIcon, withIcon } from './icon';
import { ThemeIcon } from './icons';
import { Dropdown, DropdownItem, useDropdownClose } from './menus';
import { useNeuraKit } from './provider';
import { mergeRefs } from './utils';

/**
 * The page's theme in React: light, dark or system, as the kit's `$theme` keeps it
 * (shared/src/theme.ts), with `store` to change it and its transition's defaults. The page is
 * read on the client, drawn on <html> once a component asks for it; on the server, and while
 * hydrating, the state is `UNREAD` (stored and current null), as Blade's markup is before
 * Alpine runs.
 */
export function useTheme(): ThemeState & ReturnType<typeof themeMarks> & { store: ThemeStore } {
    const store = themeStore();
    const state = useSyncExternalStore(store.subscribe, store.state, () => UNREAD);
    useEffect(() => store.install(), [store]);

    return { ...state, ...themeMarks(state), store };
}

export interface ThemeSwitcherProps extends HTMLAttributes<HTMLDivElement> {
    /** dropdown (the default), stacked, inline or pullcord. */
    variant?: 'dropdown' | 'stacked' | 'inline' | 'pullcord' | (string & {}) | null;
    /** The icons, from any set; Heroicons' moon, sun and computer-desktop by default. */
    darkIcon?: ReactNode;
    lightIcon?: ReactNode;
    systemIcon?: ReactNode;
    /** The default icons' Heroicons variant: mini (the default), outline, solid or micro. The inline toggle's are outline. */
    iconVariant?: 'mini' | 'outline' | 'solid' | 'micro' | (string & {});
    /** The page's transition: circle (the default), blur-circle, qr-scan, polygon, polygon-gradient, gif or none. Not the cord's. */
    animation?: ThemeAnimationType | (string & {}) | null;
    /** The cord: its knob's name (Pull the cord); its drop-in left out; its physics; inside its parent (absolute) rather than the page (fixed). */
    ariaLabel?: string | null;
    noEntrance?: boolean;
    gravity?: number | string | null;
    damping?: number | string | null;
    iterations?: number | string | null;
    stretchMax?: number | string | null;
    embedded?: boolean;
}

const HIDDEN = { display: 'none' } as const;

/**
 * <neura::theme-switcher> in React, drawn as its Blade views draw it: a dropdown of light, dark
 * and system, three buttons side by side (stacked), one button that turns the page over
 * (inline), or a cord hung from the top of the page (pullcord). Each sets the page's theme
 * (useTheme), through the kit's transition from what was pressed. Its props reach its root,
 * where Blade drops its attributes.
 */
export const ThemeSwitcher = forwardRef<HTMLDivElement, ThemeSwitcherProps>(function ThemeSwitcher(
    { variant, darkIcon, lightIcon, systemIcon, iconVariant = 'mini', animation, ariaLabel, 'aria-label': ariaAttribute, noEntrance, gravity, damping, iterations, stretchMax, embedded = false, className, ...rest },
    ref,
) {
    const drawn = themeSwitcherVariant(variant);
    const { t } = useNeuraKit();
    // The page's theme drawn on <html> once a switcher is on it, whatever it draws: Blade's
    // `$theme` draws it on every page.
    useEffect(() => themeStore().install(), []);
    if (drawn === 'pullcord') {
        return <PullCordSwitcher {...rest} ref={ref} className={className} embedded={embedded} settings={pullCordSettings({ ariaLabel: ariaLabel ?? ariaAttribute, noEntrance, gravity, damping, iterations, stretchMax }, t)} />;
    }

    return (
        <div {...rest} ref={ref} className={cx(THEME_SWITCHER, className)} data-nk-theme-animation={themeAnimationAttribute(animation)}>
            <span className="sr-only">{t('theme', {}, 'Theme')}</span>
            <div>{drawn === null ? null : <Variant variant={drawn} icons={{ darkIcon, lightIcon, systemIcon }} iconVariant={iconVariant} />}</div>
        </div>
    );
});

type Icons = { darkIcon?: ReactNode; lightIcon?: ReactNode; systemIcon?: ReactNode };

/** An icon the app gave, or the Heroicon the view names by default, in its variant. */
function iconOf(given: ReactNode, name: ThemeIconName, variant: unknown): ReactNode {
    const drawn = themeIconVariant(variant);

    return sizedIcon(given !== undefined && given !== null && given !== false ? given : <ThemeIcon name={name} variant={drawn} />, naturalIconSize(drawn));
}

function Variant({ variant, icons, iconVariant }: { variant: 'dropdown' | 'stacked' | 'inline'; icons: Icons; iconVariant: unknown }) {
    const { t } = useNeuraKit();
    const theme = useTheme();
    const { store } = theme;
    const dark = iconOf(icons.darkIcon, 'moon', iconVariant);
    const light = iconOf(icons.lightIcon, 'sun', iconVariant);
    const system = iconOf(icons.systemIcon, 'computer-desktop', iconVariant);
    const read = theme.stored !== null;

    if (variant === 'inline') {
        // Its buttons are outline, whatever the variant: the view gives them iconVariant twice.
        const pair = [
            { icon: iconOf(icons.lightIcon, 'sun', 'outline'), shown: theme.isResolvedToLight, label: t('activateLightTheme') },
            { icon: iconOf(icons.darkIcon, 'moon', 'outline'), shown: theme.isResolvedToDark, label: t('activateDarkTheme') },
        ];

        return (
            <div className={THEME_INLINE}>
                {pair.map(({ icon, shown, label }, index) => (
                    <Button
                        key={index}
                        icon={icon}
                        variant="none"
                        className={THEME_INLINE_BUTTON}
                        style={shown ? undefined : HIDDEN}
                        role="button"
                        aria-pressed={read ? String(shown) as 'true' | 'false' : 'true'}
                        aria-label={label}
                        onClick={(event) => store.toggle(event.currentTarget)}
                    />
                ))}
            </div>
        );
    }

    const choices = [
        { icon: light, chosen: theme.isLight, label: t('activateLightTheme'), choose: store.setLight, text: 'light' },
        { icon: dark, chosen: theme.isDark, label: t('activateDarkTheme'), choose: store.setDark, text: 'dark' },
        { icon: system, chosen: theme.isSystem, label: t('activateSystemTheme'), choose: store.setSystem, text: 'system' },
    ];

    if (variant === 'stacked') {
        return (
            <ButtonGroup className={THEME_STACKED}>
                {choices.map(({ icon, chosen, label, choose }, index) => (
                    <Button
                        key={index}
                        icon={icon}
                        variant="soft"
                        className={cx(THEME_STACKED_BUTTON, chosen && THEME_STACKED_ACTIVE)}
                        role="button"
                        aria-pressed={read ? String(chosen) as 'true' | 'false' : undefined}
                        aria-label={label}
                        onClick={(event) => choose(event.currentTarget)}
                    />
                ))}
            </ButtonGroup>
        );
    }

    return (
        <Dropdown
            buttonProps={{ className: THEME_TRIGGER, role: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': t('theme', {}, 'Theme') }}
            button={
                <>
                    {withIcon(dark, THEME_TRIGGER_DARK, 'icon')}
                    {withIcon(light, THEME_TRIGGER_LIGHT, 'icon')}
                </>
            }
        >
            <ThemeItems choices={choices} />
        </Dropdown>
    );
}

/** The dropdown's three items: each chooses, then closes the menu (the view's `close()`). */
function ThemeItems({ choices }: { choices: Array<{ icon: ReactNode; chosen: boolean; choose: (origin: HTMLElement) => void; text: string }> }) {
    const close = useDropdownClose();

    return (
        <>
            {choices.map(({ icon, chosen, choose, text }) => (
                <DropdownItem
                    key={text}
                    icon={icon}
                    className={chosen ? THEME_ITEM_CHOSEN : undefined}
                    onClick={(event) => {
                        choose(event.currentTarget);
                        close();
                    }}
                >
                    {text}
                </DropdownItem>
            ))}
        </>
    );
}

/** The cord (variants/pullcord.blade.php): its rope and knob drawn by the engine (shared/src/pullcord.ts). */
const PullCordSwitcher = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { settings: ReturnType<typeof pullCordSettings>; embedded: unknown }>(function PullCordSwitcher(
    { settings, embedded, className, ...rest },
    ref,
) {
    const id = 'pc' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const [dropping, setDropping] = useState(false);
    const [pulled, setPulled] = useState<boolean | null>(null);
    const root = useRef<HTMLDivElement | null>(null);
    const inner = useRef<HTMLDivElement | null>(null);
    const path = useRef<SVGPathElement | null>(null);
    const group = useRef<SVGGElement | null>(null);
    const knob = useRef<HTMLButtonElement | null>(null);
    const { ariaLabel, ...physics } = settings;
    const shape = JSON.stringify(physics);

    // The view reads its settings once, at init; here a new setting starts the cord again.
    useEffect(() => {
        const store = themeStore();
        store.install();
        const engine = createPullCord(JSON.parse(shape), {
            root: () => root.current,
            inner: () => inner.current,
            path: () => path.current,
            knobGroup: () => group.current,
            knob: () => knob.current,
            dropping: setDropping,
            pulled: setPulled,
        }, store);
        engine.start();

        return () => engine.stop();
    }, [shape]);

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(PULLCORD, phpTruthy(embedded) && PULLCORD_EMBEDDED, className)} data-nk-pullcord="" data-slot="pullcord">
            <div className={cx(PULLCORD_INNER, dropping && PULLCORD_DROP)} ref={inner}>
                <svg viewBox="0 0 64 340" width="64" height="340" aria-hidden="true" className="nk-pullcord-svg">
                    <defs>
                        <linearGradient id={`nk-pc-knob-${id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ffffff" />
                            <stop offset="100%" stopColor="#e7e7ec" />
                        </linearGradient>
                        <filter id={`nk-pc-knob-sh-${id}`} x="-70%" y="-70%" width="240%" height="240%">
                            <feDropShadow dx="0" dy="1.4" stdDeviation="1.5" floodColor="rgba(0,0,0,0.32)" />
                        </filter>
                    </defs>
                    <path ref={path} d={PULLCORD_REST_PATH} stroke={PULLCORD_INK} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke" />
                    <g ref={group}>
                        <g filter={`url(#nk-pc-knob-sh-${id})`}>
                            <circle cx="32" cy="176" r="6.5" fill={`url(#nk-pc-knob-${id})`} stroke="rgba(0,0,0,0.10)" strokeWidth="0.5" />
                        </g>
                    </g>
                </svg>
                <button type="button" className="nk-pullcord-knob" ref={knob} aria-label={ariaLabel} aria-pressed={pulled === null ? undefined : (String(pulled) as 'true' | 'false')} title={ariaLabel} />
            </div>
        </div>
    );
});
