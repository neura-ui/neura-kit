import { readFileSync } from 'node:fs';
import { RADIO, checkboxOptions, otpOptions, ratingOptions } from './described.mjs';
import { selectOptions } from './selects.mjs';
import { COMMAND_OPTIONS } from './commands.mjs';

/**
 * tests/fixtures/config-markup.json: what the views render when config/neura-kit.php
 * changes their defaults (tests/Feature/ConfigMarkupFixturesTest.php). Each package renders
 * the same component under its provider given the same `style` and `components`.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/config-markup.json', import.meta.url), 'utf8'));

/**
 * The component, props and text each case renders, what its Blade tag says; then the
 * components inside it, as [component, props, text] (the text may be such components in
 * turn), and the walker's options.
 */
/** The list's two items; the second is the current page. */
const NAVLIST_ITEMS = [['NavlistItem', { href: '/a', label: 'A' }], ['NavlistItem', { href: '/b', label: 'B', active: true }]];

const SELECT_PROPS = { name: 'c', multiple: true, clearable: true };
const SELECT_OPTIONS = [['SelectOption', { value: 'a', label: 'A' }], ['SelectOption', { value: 'b', label: 'B' }]];

const ELEMENTS = {
    'badge: component defaults': ['Badge', {}, 'Hot'],
    'badge: global colour and radius': ['Badge', {}, 'Ok'],
    'link: component defaults': ['Link', { href: '/' }, 'Home'],
    'card: global style': ['Card', {}, 'Body'],
    'card: component defaults': ['Card', {}, 'Body'],
    'fieldset: global radius': ['Fieldset', { label: 'Account' }, 'Body'],
    'fieldset: component default': ['Fieldset', { label: 'Account' }, 'Body'],
    'alert: component defaults': ['Alert', {}, 'Saved'],
    'alert: global style': ['Alert', {}, 'Saved'],
    'avatar: component defaults': ['Avatar', { name: 'Ada Lovelace' }],
    'avatar: auto colour by default': ['Avatar', { name: 'Grace Hopper' }],
    'avatar: global style': ['Avatar', { name: 'Ada Lovelace' }],
    'callout: component defaults, link': ['Callout', {}, null, [['CalloutLink', { href: '/more' }, 'More']]],
    'callout: global style': ['Callout', {}, 'Body'],
    'empty state: component defaults': ['EmptyState', { variant: 'card', title: 'Nothing' }],
    'empty state: global style': ['EmptyState', { variant: 'card', title: 'Nothing' }],
    'skeleton: component default': ['Skeleton', { variant: 'button' }],
    'skeleton: global radius': ['Skeleton', { variant: 'card' }],
    'progress: component default': ['Progress', { value: 50 }],
    'icon stack: component defaults': ['IconStack', {}, 'A', [], { svg: 'exact' }],
    'navbar item: component default': ['NavbarItem', { href: '/home', label: 'Home', active: false }],
    'contribution graph: component defaults': ['ContributionGraph', { data: { '2024-01-02': 3, '2024-01-03': 9 }, from: '2024-01-01', to: '2024-01-06' }],
    'contribution graph: props over defaults': ['ContributionGraph', { color: 'emerald', showLegend: true, from: '2024-01-01', to: '2024-01-06' }],
    'contribution graph: global radius': ['ContributionGraph', { from: '2024-01-01', to: '2024-01-06' }],
    'tooltip: component defaults': ['Tooltip', { content: 'Run' }, 'Go'],
    'tooltip: props over defaults': ['Tooltip', { content: 'Run', variant: 'dark', position: 'left', arrow: true, rounded: 'xl' }, 'Go'],
    'tooltip: global radius': ['Tooltip', { content: 'Run' }, 'Go'],
    'hover card: component defaults': ['HoverCard', { trigger: 'Ada' }, 'Card'],
    'hover card: props over defaults': ['HoverCard', { trigger: 'Ada', position: 'left-end', size: 'sm', rounded: 'xl', shadow: 'md', delay: 500 }, 'Card'],
    'hover card: global radius': ['HoverCard', { trigger: 'Ada' }, 'Card'],
    'popup: component defaults': ['Popup', {}, 'Menu'],
    'popup: global radius': ['Popup', {}, 'Menu'],
    'dropdown: component defaults': ['Dropdown', { button: 'Go' }, null, [['DropdownSubmenu', { label: 'Move' }, 'Inbox']]],
    'dropdown: global radius': ['Dropdown', { button: 'Go' }, null, [['DropdownSubmenu', { label: 'Move' }, 'Inbox']]],
    'context menu: component defaults': ['ContextMenu', { content: 'Menu' }, 'Here'],
    'context menu: global radius': ['ContextMenu', { content: 'Menu' }, 'Here'],
    'input: component defaults': ['Input', { name: 'q', clearable: true, prefix: '@' }],
    'input: props over defaults': ['Input', { name: 'q', size: 'sm', rounded: 'none', shadow: 'none', prefix: '@' }],
    'input: global style': ['Input', { name: 'q', prefix: '@' }],
    'textarea: component defaults': ['Textarea', { name: 'bio' }],
    'textarea: global style': ['Textarea', { name: 'bio' }],
    'checkbox: component defaults': ['Checkbox', { label: 'Box' }, null, [], checkboxOptions('checkbox', {})],
    'checkbox: global radius': ['Checkbox', { label: 'Box' }, null, [], checkboxOptions('checkbox', {})],
    'switch: component defaults': ['Switch', { name: 's', label: 'Switch' }],
    'switch: global shadow': ['Switch', { name: 's', label: 'Switch' }],
    'radio: the input radius': ['RadioGroup', { name: 'v', variant: 'segmented' }, null, [['RadioItem', { value: 'a', label: 'A' }]], RADIO],
    'radio cards: the input radius': ['RadioGroup', { name: 'v', variant: 'cards' }, null, [['RadioItem', { value: 'a', label: 'A' }]], RADIO],
    'radio: global radius': ['RadioGroup', { name: 'v', variant: 'segmented' }, null, [['RadioItem', { value: 'a', label: 'A' }]], RADIO],
    'breadcrumbs: component defaults': ['Breadcrumbs', {}, null, [['BreadcrumbsItem', { href: '/' }, 'Home'], ['BreadcrumbsItem', { href: '/a' }, 'Docs'], ['BreadcrumbsItem', { href: '/b' }, 'Guides'], ['BreadcrumbsItem', { href: '/c' }, 'Setup'], ['BreadcrumbsItem', {}, 'Page']]],
    'breadcrumbs: props over defaults': ['Breadcrumbs', { variant: 'steps', separator: 'dot', size: 'sm', maxItems: 0, responsive: true }, null, [['BreadcrumbsItem', { href: '/' }, 'Home'], ['BreadcrumbsItem', { href: '/a' }, 'Docs'], ['BreadcrumbsItem', { href: '/b' }, 'Guides'], ['BreadcrumbsItem', { href: '/c' }, 'Setup'], ['BreadcrumbsItem', {}, 'Page']]],
    'tabs: component defaults': ['Tabs', { defaultTab: 'a' }, null, [['TabsList', {}, [['TabsTrigger', { value: 'a' }, 'A'], ['TabsTrigger', { value: 'b' }, 'B']]], ['TabsContent', { value: 'a' }, 'Body']]],
    'tabs: props over defaults': ['Tabs', { variant: 'line', defaultTab: 'a' }, null, [['TabsList', {}, [['TabsTrigger', { value: 'a' }, 'A'], ['TabsTrigger', { value: 'b' }, 'B']]], ['TabsContent', { value: 'a' }, 'Body']]],
    'rating: component defaults': ['Rating', { defaultValue: 2 }, null, [], ratingOptions({ name: '' })],
    'rating: props over defaults': ['Rating', { defaultValue: 2, size: 'sm', color: 'teal', icon: 'circle' }, null, [], ratingOptions({ name: '' })],
    'otp: component defaults': ['Otp', {}, null, [], otpOptions({ props: {} })],
    'otp: global radius': ['Otp', {}, null, [['OtpInput', {}], ['OtpInput', {}], ['OtpSeparator', {}], ['OtpInput', {}]], otpOptions({ props: {}, slot: [['otp.input'], ['otp.input'], ['otp.separator'], ['otp.input']] })],
    'navlist: component defaults': ['Navlist', {}, null, NAVLIST_ITEMS, navlistConfigOptions('navlist: component defaults')],
    'navlist: the defaults as props': ['Navlist', { size: 'lg', variant: 'rail' }, null, NAVLIST_ITEMS],
    'navlist: props over defaults': ['Navlist', { size: 'sm', variant: 'ghost' }, null, NAVLIST_ITEMS],
    'navlist: a colour in config': ['Navlist', {}, null, NAVLIST_ITEMS],
    'navlist: an empty colour in config': ['Navlist', {}, null, NAVLIST_ITEMS, navlistConfigOptions('navlist: an empty colour in config')],
    'navlist: global radius': ['Navlist', {}, null, NAVLIST_ITEMS],
    'tabs: global radius': ['Tabs', { variant: 'pills', defaultTab: 'a' }, null, [['TabsList', {}, [['TabsTrigger', { value: 'a' }, 'A'], ['TabsTrigger', { value: 'b' }, 'B']]], ['TabsContent', { value: 'a' }, 'Body']]],
    'breadcrumbs: global radius': ['Breadcrumbs', { variant: 'contained' }, null, [['BreadcrumbsItem', { href: '/' }, 'Home'], ['BreadcrumbsItem', { href: '/a' }, 'Docs'], ['BreadcrumbsItem', { href: '/b' }, 'Guides'], ['BreadcrumbsItem', { href: '/c' }, 'Setup'], ['BreadcrumbsItem', {}, 'Page']]],
    'select: component defaults': ['Select', SELECT_PROPS, null, SELECT_OPTIONS, selectOptions(SELECT_PROPS, [])],
    'select: global style': ['Select', SELECT_PROPS, null, SELECT_OPTIONS, selectOptions(SELECT_PROPS, [])],
    'command: component defaults': ['Command', { commands: [{ id: 'a', name: 'A' }] }, null, [], COMMAND_OPTIONS],
};


/**
 * Where the packages read the config the view does not reach: the items under navlist.size
 * are drawn as the view draws them given it as a prop; under an empty navlist.color, as the
 * view draws them under none.
 */
function navlistConfigOptions(name) {
    const like = name === 'navlist: component defaults' ? 'navlist: the defaults as props' : 'navlist: global radius';
    const html = (case_) => fixture.find((entry) => entry.name === case_).html;
    const pick = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1].replaceAll('&amp;', '&'));
    const theirs = html(like).replace(/rounded-none/g, 'rounded-lg');
    const links = pick(theirs, /<a[^>]*?class="([^"]*)"/g);
    const texts = pick(theirs, /<span aria-hidden="true" class="([^"]*)"/g);
    // The walker names an element after its first class in Blade's markup, this case's.
    const named = pick(html(name), /<span aria-hidden="true" class="([^"]*)"/g);
    const expect = {};
    links.forEach((value, index) => {
        const item = `root > ul.flex[0] > li[${index}] > a.cursor-pointer[0]`;
        expect[item] = { class: value };
        expect[`${item} > span.${named[index].split(' ')[0]}[0]`] = { class: texts[index] };
    });
    return { expect };
}

export const configCases = fixture.map((entry) => {
    const element = ELEMENTS[entry.name];
    if (!element) throw new Error(`config-cases.mjs: say what "${entry.name}" renders`);
    const [component, props, text = null, children = [], options = {}] = element;

    return { name: entry.name, html: entry.html, config: { style: entry.style, components: entry.components }, component, props, text, children, options };
});
