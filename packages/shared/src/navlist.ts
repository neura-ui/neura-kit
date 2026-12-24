import { componentDefault, navlistColor, navlistSize, navlistVariant, roundedClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { tooltipWarmth } from './tooltip';
import { cx, phpTruthy } from './utils';

/**
 * The navigation list, for the component packages: the classes packages/laravel/resources/views/neura/navlist
 * writes (the list, an item, a group and its four looks, a label, a separator), and the
 * item's current-page test, url($href) against url()->current() as Laravel's UrlGenerator
 * works them out.
 */

export const NAVLIST_CLASS = 'flex flex-col w-full [:has([data-collapsed]_[data-slot=sidebar]_&)_&]:items-center gap-y-1 py-1 px-2';
export const NAVLIST_LIST_CLASS = 'flex flex-col w-full gap-y-1';
export const NAVLIST_SEPARATOR_CLASS = 'px-2 py-1.5';
/** The text after an item's icon; hidden in a collapsed sidebar. */
export const NAVLIST_TEXT_CLASS = 'flex-1 in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:hidden';
export const NAVLIST_BADGE_CLASS = 'ml-auto in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:hidden';
/** has-tooltip's box around an item's icon, where a collapsed sidebar shows the label. */
export const NAVLIST_TIP_BOX_CLASS = 'inline-flex';

export interface NavlistItemLook {
    /** The item's own size, else the nearest navlist's or group's. */
    size?: string | null;
    /** The item's own variant, else its navlist's. */
    variant?: string | null;
    color?: string | null;
}

/**
 * An item's classes. Where Blade's @aware lets a group's look (card, compact, separated)
 * reach its items, which then lose the navlist's variant, and keeps the config's size from
 * them (its default, md, comes first), the item here takes its own, else its navlist's (its
 * group's, for the size), else the config's. A colour the pack does not know styles the item
 * as neutral (the view leaves it with no colour and no variant).
 */
export function navlistItemClass({ size, variant, color }: NavlistItemLook, config: NeuraKitStyleConfig = {}) {
    const sizes = navlistSize(size, config);
    const name = variant ?? (componentDefault('navlist', 'variant', config) as string | null | undefined);
    const colors = navlistColor(color ?? (componentDefault('navlist', 'color', config) as string | null | undefined), config);
    const colored = colors.length > 0;

    return {
        text: sizes.text,
        icon: sizes.icon,
        className: cx(
            'cursor-pointer',
            'flex items-center gap-x-2',
            'w-full px-3 py-1.5',
            roundedClass(componentDefault('navlist', 'rounded', config), config),
            'transition-colors duration-fast ease-standard',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1',
            !colored && '[&_[data-slot=icon]]:text-fg-muted data-active-link:[&_[data-slot=icon]]:text-fg',
            '[:has([data-collapsed]_[data-slot=sidebar]_&)_&]:justify-center',
            !colored && name === 'rail' && 'relative z-0',
            ...(colored ? colors : navlistVariant(name, config)),
        ),
    };
}

/** The item's accessible name: its label, and the badge in brackets ("Inbox (3)"). */
export const navlistItemLabel = (label: unknown, badge: unknown) => `${label ?? ''}${phpTruthy(badge) ? ` (${badge})` : ''}`;

/** <neura::navlist.group>'s root, by its look. */
export const navlistGroupClass = (variant: string) => (variant === 'separated' ? 'flex flex-col gap-y-1 mt-4 first:mt-0' : 'flex flex-col gap-y-1 mt-3 first:mt-0');

export const NAVLIST_GROUP_CARD_CLASS = 'flex flex-col gap-y-1 rounded-lg border border-edge/70 bg-surface-inset/80 p-1.5';
export const NAVLIST_GROUP_LABEL_BOX_CLASS = 'in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:hidden';

/** The group's list of items, by its look and size: the compact look indents it. */
export function navlistGroupListClass(variant: string, size: string) {
    const gap = size === 'lg' ? 'gap-y-2' : 'gap-y-1';

    return cx('flex flex-col', gap, variant === 'compact' && 'ml-2 rtl:mr-2 in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:ml-0', 'in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:items-center');
}

/** A list no longer foldable shows its items again: what a fold left on it, taken off. */
export function unfoldNavlistList(el: HTMLElement) {
    el.hidden = false;
    for (const name of ['display', 'height', 'overflow']) el.style.removeProperty(name);
}

/** The separated look's box around the label: a line under it when there is one. */
export const navlistSeparatedLabelClass = (labelled: boolean) => cx('pb-2 mb-0.5', labelled && 'border-b border-edge');

/** <neura::navlist.group.label>: the label, the button that folds the group, their icons. */
export function navlistGroupLabel(variant: string, size: string) {
    const compact = variant === 'compact';
    const text = compact
        ? size === 'sm' ? 'text-micro px-3 py-0.5' : size === 'lg' ? 'text-sm px-3 py-1.5' : 'text-xs px-3 py-1'
        : size === 'sm' ? 'text-micro px-3 py-1' : size === 'lg' ? 'text-sm px-3 py-2' : 'text-xs px-3 py-1.5';
    const font = compact ? 'font-semibold' : 'font-medium';

    return {
        button: cx(
            'flex items-center justify-between w-full',
            text,
            font,
            'uppercase tracking-wider',
            'text-fg-muted',
            'hover:text-neutral-700 dark:hover:text-neutral-300',
            'transition-colors duration-fast ease-standard',
            'cursor-pointer rounded-md',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50',
        ),
        span: cx('flex items-center gap-2 min-w-0', text, font, 'uppercase tracking-wider', 'text-fg-muted'),
        inner: 'flex items-center gap-2 min-w-0',
        icon: compact ? 'size-3.5 shrink-0 text-fg-disabled' : 'size-4 shrink-0 text-fg-disabled',
        chevron: compact
            ? 'size-3 shrink-0 text-fg-disabled transition-transform duration-fast ease-standard'
            : 'size-3.5 shrink-0 text-fg-disabled transition-transform duration-fast ease-standard',
    };
}

/** <neura::navlist.label>: a heading among the items. */
export function navlistLabelClass(size: string) {
    const sizes = size === 'sm' ? 'text-micro px-3 py-0.5' : size === 'lg' ? 'text-sm px-3 py-2' : 'text-xs px-3 py-1.5';

    return `${sizes} font-medium uppercase tracking-wider text-fg-muted select-none`;
}

// filter_var($url, FILTER_VALIDATE_URL) as PHP works it out (ext/filter, and parse_url's
// php_url_parse_ex): the characters it keeps, a scheme, a host but for mailto, news and
// file (as written: the test is case-sensitive), a user and password of userinfo
// characters, and for http and https a host name or a bracketed IPv6 address.
const URL_CHARS = /^[A-Za-z0-9$\-_.+!*'(),{}|\\^~[\]`<>#%";/?:@&=]*$/;
const USERINFO = /^(?:[A-Za-z0-9\-._~!$&'()*+,;=:]|%[0-9A-Fa-f]{2})*$/;
const alnum = (char: string | undefined) => char !== undefined && /^[A-Za-z0-9]$/.test(char);

/** _php_filter_validate_domain() with FILTER_FLAG_HOSTNAME. */
function phpHostname(host: string): boolean {
    const name = host.endsWith('.') ? host.slice(0, -1) : host;
    if (name.length > 253 || name[0] === '.' || !alnum(name[0])) return false;
    let label = 1;
    for (let at = 0; at < name.length; at++) {
        const char = name[at];
        if (char === '.') {
            if (name[at + 1] === '.' || !alnum(name[at - 1]) || !alnum(name[at + 1])) return false;
            label = 1;
        } else {
            // A dash may not end the host as written ("a-" is refused, "a-." is not).
            if (label > 63 || ((char !== '-' || at + 1 === host.length) && !alnum(char))) return false;
            label++;
        }
    }
    return true;
}

/** _php_filter_validate_ipv6(), loosely: hex groups, one "::", or an IPv4 tail. */
function phpIpv6(text: string): boolean {
    const v4 = /(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(text);
    if (v4 && v4[1].split('.').some((part) => Number(part) > 255)) return false;
    const groups = v4 ? text.slice(0, text.length - v4[1].length) + '0:0' : text;
    const halves = groups.split('::');
    if (halves.length > 2) return false;
    const count = (half: string) => (half === '' ? [] : half.split(':'));
    const parts = halves.flatMap(count);
    if (!parts.every((part) => /^[0-9A-Fa-f]{1,4}$/.test(part))) return false;

    return halves.length === 2 ? parts.length <= 7 : parts.length === 8;
}

/** php_url_parse_ex(), for what filter_var reads: the scheme, user, password and host, or null. */
function phpParseUrl(url: string): { scheme: string | null; user: string | null; pass: string | null; host: string | null } | null {
    const parsed = { scheme: null as string | null, user: null as string | null, pass: null as string | null, host: null as string | null };
    const colon = url.indexOf(':');
    let rest: string;
    if (colon > 0 && /^[A-Za-z0-9+.-]+$/.test(url.slice(0, colon))) {
        const after = url.slice(colon + 1);
        if (after === '') return { ...parsed, scheme: url.slice(0, colon) };
        if (after[0] !== '/') {
            // "a.com:80": a host and its port, no scheme.
            const digits = /^\d*/.exec(after)![0];
            if ((digits.length === after.length || after[digits.length] === '/') && digits.length + 1 < 7) return parsed;
            return { ...parsed, scheme: url.slice(0, colon) };
        }
        parsed.scheme = url.slice(0, colon);
        if (after[1] !== '/') return parsed;
        if (parsed.scheme.toLowerCase() === 'file' && after[2] === '/') return parsed;
        rest = after.slice(2);
    } else if (url.startsWith('//')) {
        rest = url.slice(2);
    } else {
        // No scheme here, whatever follows: filter_var refuses it anyway.
        return parsed;
    }

    const end = rest.search(/[/?#]/);
    let authority = end === -1 ? rest : rest.slice(0, end);
    const at = authority.lastIndexOf('@');
    if (at !== -1) {
        const login = authority.slice(0, at);
        const split = login.indexOf(':');
        parsed.user = split === -1 ? login : login.slice(0, split);
        parsed.pass = split === -1 ? null : login.slice(split + 1);
        authority = authority.slice(at + 1);
    }
    const bracketed = authority.startsWith('[') && authority.endsWith(']');
    const portAt = bracketed ? -1 : authority.lastIndexOf(':');
    if (portAt !== -1) {
        const port = authority.slice(portAt + 1);
        if (port.length > 5) return null;
        if (port.length > 0) {
            // strtol(): a sign, then digits, the rest ignored; at least one digit read.
            const read = /^[+-]?\d+/.exec(port);
            if (!read || Number(read[0]) < 0 || Number(read[0]) > 65535) return null;
        }
        authority = authority.slice(0, portAt);
    }
    if (authority.length < 1) return null;
    parsed.host = authority;

    return parsed;
}

function phpFilterUrl(url: string): boolean {
    if (!URL_CHARS.test(url)) return false;
    const parsed = phpParseUrl(url);
    if (!parsed || parsed.scheme === null) return false;
    if (/^https?$/i.test(parsed.scheme)) {
        if (parsed.host === null) return false;
        if (parsed.host.startsWith('[') && parsed.host.endsWith(']') && phpIpv6(parsed.host.slice(1, -1))) return true;
        if (!phpHostname(parsed.host)) return false;
    }
    if (parsed.host === null && !['mailto', 'news', 'file'].includes(parsed.scheme)) return false;
    if (parsed.user !== null && !USERINFO.test(parsed.user)) return false;
    if (parsed.pass !== null && !USERINFO.test(parsed.pass)) return false;

    return true;
}

/** UrlGenerator::isValidUrl(): kept as written, where url() leaves it alone. */
function validUrl(path: string): boolean {
    return /^(#|\/\/|https?:\/\/|(mailto|tel|sms):)/.test(path) || phpFilterUrl(path);
}

const trimSlashes = (text: string) => text.replace(/^\/+|\/+$/g, '');

/** url($path) against `root` (the scheme and host the page is served from, or ''). */
export function laravelUrl(path: string, root: string): string {
    if (validUrl(path)) return path;
    const at = path.indexOf('?');
    const [route, query] = at === -1 ? [path, ''] : [path.slice(0, at), path.slice(at)];

    return `${trimSlashes(`${root}/${trimSlashes(route)}`)}${query}`;
}

/** url()->current() for a page address: its root and path, no query, no trailing slash. */
function currentOf(page: string): { root: string; current: string } {
    const match = /^([a-z][a-z\d+.-]*:\/\/[^/?#]*)([^?#]*)/i.exec(page);
    const root = match ? match[1] : '';
    const path = match ? match[2] : page.replace(/[?#].*$/, '');

    return { root, current: laravelUrl(path, root) };
}

/**
 * Whether an item is the current page, as the view works it out when `active` is not given:
 * url($href) is url()->current(), or `activePattern` ("/orders/*") covers the page. `page`
 * is the page's address, whole ("https://app.test/orders/7") or a path ("/orders/7").
 */
export function navlistActive(href: string | null | undefined, pattern: string | null | undefined, page: string): boolean {
    const { root, current } = currentOf(page);
    let active = current === laravelUrl(String(href ?? ''), root);
    if (phpTruthy(pattern)) {
        const base = laravelUrl(String(pattern), root).split('/*').join('').replace(/\/+$/, '');
        active = active || current.startsWith(`${base}/`) || current === base;
    }

    return active;
}

/**
 * has-tooltip: in a collapsed sidebar, where the items show their icon only, the label in a
 * tooltip beside the icon, after the kit's tooltip delay (none within the skip window). The
 * view asks the sidebar's Alpine state; the sidebar marks itself `data-collapsed` from the
 * same state, which is what is read here, on each hover. The tooltip goes once the box is
 * gone (the view's `x-on:destroy` is no event, so its tooltip stays in the page).
 */
export function createNavlistTip(box: HTMLElement, label: () => string) {
    let tip: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const collapsed = () => box.closest('[data-collapsed] [data-slot=sidebar]') !== null;

    const mount = () => {
        if (tip || !collapsed()) return;
        const rect = box.getBoundingClientRect();
        const warmth = tooltipWarmth();
        const instant = !!warmth?.warm;
        const el = document.createElement('div');
        el.className = 'nk-tooltip nk-menu-motion nk-menu-from fixed';
        el.dataset.side = 'right';
        el.dataset.align = 'center';
        if (instant) el.dataset.instant = '';
        el.setAttribute('role', 'tooltip');
        el.textContent = label();
        document.body.appendChild(el);

        const width = el.getBoundingClientRect().width;
        let left = rect.right + 8;
        if (left + width > window.innerWidth) {
            el.dataset.side = 'left';
            left = rect.left - width - 8;
        }
        el.style.left = `${left}px`;
        el.style.top = `${rect.top + rect.height / 2}px`;
        el.style.transform = 'translateY(-50%)';
        tip = el;
        warmth?.opened();

        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                if (tip !== el) return;
                el.classList.remove('nk-menu-from');
                el.classList.add('nk-menu-to');
            }),
        );
    };

    const hide = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        if (!tip) return;
        const el = tip;
        tip = null;
        el.classList.remove('nk-menu-to', 'nk-menu-from');
        el.classList.add('nk-menu-leaving', 'nk-menu-out');
        tooltipWarmth()?.closed();
        setTimeout(() => el.remove(), 100);
    };

    return {
        show() {
            if (tip || timer !== null || !collapsed()) return;
            const warm = !!tooltipWarmth()?.warm;
            timer = setTimeout(() => {
                timer = null;
                mount();
            }, warm ? 0 : 250);
        },
        hide,
        destroy() {
            const el = tip;
            hide();
            el?.remove();
        },
    };
}
