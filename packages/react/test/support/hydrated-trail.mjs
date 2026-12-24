import { SERVED_NETWORK } from '../../../shared/test/networks.mjs';
import { spotlightApp, spotlightTranscripts } from '../../../shared/test/spotlight.mjs';

/**
 * The page the hydration test serves: a tooltip, a folded and responsive trail, a trail with
 * a switch menu, a hover card and a popover. Run as a script, it prints that page's server HTML, rendered as a
 * server renders it: in plain Node, with no window (where the kit's layout effects are
 * plain effects, so React 18 has nothing to warn about).
 */
export function page(h, kit) {
    const { Tooltip, Breadcrumbs, BreadcrumbsItem, HoverCard, HoverCardHeader, Popover, PopoverTrigger, PopoverOverlay } = kit;
    const item = (label, i, props = {}) => h(BreadcrumbsItem, { key: label, href: `/${i}`, ...props }, label);

    return h('div', null,
        h(Tooltip, { content: 'Run', delay: 0 }, h('button', { type: 'button' }, 'Go')),
        h(Breadcrumbs, { maxItems: 3 }, ...['A', 'B', 'C', 'D', 'E'].map((label, i) => item(label, i))),
        h(Breadcrumbs, { responsive: false, truncate: true }, item('Acme', 0, { options: ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'] }), h(BreadcrumbsItem, { key: 'p' }, 'Page')),
        h(HoverCard, { trigger: h('a', { href: '/ada' }, 'Ada'), delay: 0 }, h(HoverCardHeader, { title: 'Ada Lovelace' })),
        h(Popover, null, h(PopoverTrigger, null, 'Open'), h(PopoverOverlay, null, 'Hello')),
    );
}

/** The menus' page: a dropdown with a submenu, one in a portal, and a context menu. */
export function menusPage(h, kit) {
    const { Dropdown, DropdownItem, DropdownSubmenu, ContextMenu, ContextMenuItem } = kit;

    return h('div', null,
        h(Dropdown, { button: 'Go' }, h(DropdownItem, null, 'Rename'), h(DropdownSubmenu, { label: 'Move' }, h(DropdownItem, null, 'Inbox'))),
        h(Dropdown, { button: 'Far', portal: true }, h(DropdownItem, null, 'Away')),
        h(ContextMenu, { content: h(ContextMenuItem, { label: 'Copy' }) }, h('div', null, 'Area')),
    );
}

/** The fields' page: an input with every button, and a textarea, both with a value. */
export function fieldsPage(h, kit) {
    const { Input, Textarea } = kit;

    return h('div', null,
        h(Input, { name: 'password', type: 'password', clearable: true, copyable: true, revealable: true, defaultValue: 'hunter2', prefix: 'key' }),
        h(Textarea, { name: 'bio', defaultValue: 'Hello' }),
    );
}

/** A checkbox, a group of cards, a radio group and a switch, as the page and the server both draw them. */
export function choicesPage(h, kit) {
    const { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } = kit;

    return h('form', null,
        h(Checkbox, { name: 'terms', label: 'Terms', description: 'Read them', defaultChecked: true }),
        h(Checkbox, { label: 'All', indeterminate: true }),
        h(CheckboxGroup, { variant: 'cards', defaultValue: ['b'] }, h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })),
        h(RadioGroup, { label: 'Plan', defaultValue: 'pro' }, h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })),
        h(Switch, { name: 'notify', label: 'Notify' }),
    );
}

/** An accordion whose first item starts open, tabs with and without a default tab, a timeline. */
export function disclosurePage(h, kit) {
    const { Accordion, AccordionItem, Tabs, TabsList, TabsTrigger, TabsContent, Timeline, TimelineItem } = kit;
    const tabs = (props) =>
        h(Tabs, props, h(TabsList, null, h(TabsTrigger, { value: 'a' }, 'A'), h(TabsTrigger, { value: 'b' }, 'B')), h(TabsContent, { value: 'a' }, 'First'), h(TabsContent, { value: 'b' }, 'Second'));

    return h('div', null,
        h(Accordion, null, h(AccordionItem, { trigger: 'A', expanded: true }, 'One'), h(AccordionItem, { trigger: 'B' }, 'Two')),
        tabs({ id: 'given', defaultTab: 'b', variant: 'pills' }),
        tabs({ id: 'none' }),
        h(Timeline, null, h(TimelineItem, { title: 'Ordered', date: 'Mon', completed: true })),
    );
}

/** A rating with its words, a read-only one, a code with a name and two characters, a code of your own boxes. */
export function ratingPage(h, kit) {
    const { Rating, Otp, OtpInput, OtpSeparator } = kit;

    return h('div', null,
        h(Rating, { id: 'rate', name: 'score', defaultValue: 4.3, labels: true }),
        h(Rating, { id: 'fixed', readOnly: true, value: 4.3, count: 87 }),
        h(Otp, { id: 'code', name: 'code', defaultValue: '12' }),
        h(Otp, { id: 'pin' }, h(OtpInput), h(OtpInput), h(OtpSeparator), h(OtpInput)),
    );
}

/** A list given the page's address, with a badge and a group that folds; a list given none. */
export function navlistPage(h, kit) {
    const { Navlist, NavlistGroup, NavlistItem } = kit;

    return h('div', null,
        h(Navlist, { id: 'side', currentUrl: 'https://app.test/inbox' },
            h(NavlistItem, { href: '/inbox', label: 'Inbox', badge: 3 }),
            h(NavlistGroup, { label: 'Mail', collapsable: true }, h(NavlistItem, { href: '/drafts', label: 'Drafts' }), h(NavlistItem, { href: '/sent', label: 'Sent' })),
        ),
        h(Navlist, { id: 'plain' }, h(NavlistItem, { href: '/', label: 'Home' })),
    );
}

/** The app shell, folding, with its header, its sidebar and the list in it. */
export async function shellPage(h, kit) {
    const { shellCases } = await import('./shell.mjs');

    return shellCases(kit, h, () => h('svg', null, h('path')))['layout: an app']();
}

/** The action buttons: an action button that holds, a split button with a menu, a confirm morph that can undo. */
export function actionsPage(h, kit) {
    const { ActionButton, SplitButton, SplitButtonItem, ConfirmMorph } = kit;
    const icon = () => h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M4 4h16' }));
    const hold = () => new Promise(() => {});

    return h('div', null,
        h(ActionButton, { id: 'save', onAction: hold }),
        h(SplitButton, { id: 'merge', icon: icon(), actions: [{ label: 'Squash', icon: icon(), swap: true }, 'Rebase'], menu: h(SplitButtonItem, { label: 'Close', icon: icon() }) }),
        h(ConfirmMorph, { id: 'drop', label: 'Drop all', icon: icon(), onConfirm: hold, onUndo: hold }),
    );
}

/** The button groups (shared/test/ssr.mjs checkHydratedGroups()). */
export function groupsPage(h, kit) {
    const { ExpandingButtonGroup, ButtonGroup, ButtonGroupItem, ButtonGroupAction } = kit;
    const icon = () => h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M4 4h16' }));

    return h('div', null,
        h(ExpandingButtonGroup, { id: 'ebg', items: [{ id: 'edit', label: 'Edit', icon: icon() }, { id: 'drop', label: 'Delete', icon: icon(), doneLabel: 'Gone' }] }),
        h(ButtonGroup, { id: 'bg', label: 'Quantity', dropdown: { items: [{ label: 'Rename' }] }, menu: h(ButtonGroupAction, { label: 'Help' }) },
            h(ButtonGroupItem, { id: 'less', label: 'Less', icon: icon(), iconOnly: true, step: -1, reel: 'qty' }),
            h(ButtonGroupItem, { id: 'qty', label: 'Quantity', content: '3', min: 0 }),
            h(ButtonGroupItem, { id: 'save', label: 'Save', confirm: 'Saved' }),
        ),
    );
}

/** The AI widgets (shared/test/ssr.mjs checkHydratedAi()). */
export function aiPage(h, kit) {
    const { ThinkingState, WebSearch, TodoList } = kit;
    const steps = ['Reading the question', 'Looking at the views', 'Writing the answer'];

    return h('div', null,
        h(ThinkingState, { id: 'think', reasoning: steps, revealed: 1 }),
        h(ThinkingState, { id: 'thought', reasoning: steps, done: true }),
        h(WebSearch, { id: 'search', query: 'neura', sources: [{ title: 'Neura', url: 'neura.dev', state: 'done' }] }),
        h(TodoList, { id: 'todo', items: ['Parse', 'Draft', 'Wire'], current: 1 }),
    );
}

/** The mention input (shared/test/ssr.mjs checkHydratedMentionInput()): no id, its own made from useId(). */
export function mentionPage(h, kit, onChange) {
    const people = [{ id: 'u1', name: 'Alice Martin' }, { id: 'u2', name: 'Bob Stone' }];
    return h('div', null, h(kit.MentionInput, { label: 'Comment', people, defaultValue: 'Hi @Alice Martin', mentions: [{ kind: 'person', id: 'u1', label: 'Alice Martin', start: 3, end: 16 }], name: 'note', onChange }));
}

/** The theme switchers (shared/test/ssr.mjs checkHydratedThemeSwitchers()): stacked, inline, the cord and a dropdown. */
export function themePage(h, kit) {
    return h('div', null, h(kit.ThemeSwitcher, { variant: 'stacked' }), h(kit.ThemeSwitcher, { variant: 'inline' }), h(kit.ThemeSwitcher, { variant: 'pullcord', noEntrance: true, embedded: true }), h(kit.ThemeSwitcher));
}

/** The orbs, a button loading with one and the preloader (shared/test/ssr.mjs checkHydratedOrbs()). */
export function orbPage(h, kit) {
    return h(
        'div',
        null,
        h(kit.Orb, { state: 'working' }),
        h(kit.Orb, { variant: 'G3', pill: true, label: 'Searching' }),
        h(kit.Button, { loading: true, loadingIndicator: 'orb' }, 'Save'),
        h(kit.Preloader, { autoHide: false }),
    );
}

/** The signature pad, its field named, its value from the app (shared/test/ssr.mjs checkHydratedSignature()). */
export function signaturePage(h, kit, onChange) {
    return h('div', null, h(kit.SignaturePad, { id: 'sig', name: 'signature', signer: 'Ada Lovelace', ink: 'blue', defaultValue: '<svg/>', onChange }));
}

/** Two charts (shared/test/ssr.mjs checkHydratedChart()), each with its ref. */
export function chartPage(h, kit, refs = []) {
    const data = { labels: ['A', 'B'], datasets: [{ label: 'Sales', data: [1, 2] }] };
    return h('div', null, h(kit.Chart, { data, ref: refs[0] }), h(kit.Chart, { type: 'bar', variant: 'minimal', data, ref: refs[1] }));
}

/** A map of data in hand, with a division to go back from (shared/test/ssr.mjs checkHydratedMap()). */
const MAP = {
    land: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { ISO_A2: 'FR', NAME: 'France' }, geometry: { type: 'Polygon', coordinates: [[[0, 40], [10, 40], [10, 50], [0, 40]]] } }] },
    lakes: false, height: '320px', country: 'fr', cities: false, divisions: null, highlight: 'orange', mapStyles: ['standard', 'dots'], values: { FR: 3 }, markers: [{ lat: 45, lng: 5, label: 'Office' }],
};
export function mapPage(h, kit) {
    return h('div', null, h(kit.Map, { ...MAP, divisions: 'states', drillDown: 'adm2', divisionsUrl: '/divisions.json' }));
}

/** The network map (shared/test/ssr.mjs checkHydratedNetwork()). */
export function networkPage(h, kit) {
    return h('div', null, h(kit.NetworkMap, SERVED_NETWORK));
}

/** The date reel (shared/test/ssr.mjs checkHydratedDateReel()). */
export function reelPage(h, kit, onChange) {
    return h('div', null, h(kit.DateReel, { id: 'reel', today: '2026-12-20', defaultValue: '2026-12-24T18:30', paused: true, name: 'when', onChange }));
}

export function dialPage(h, kit, onChange) {
    return h('div', null, h(kit.TimeDial, { id: 'dial', cities: [{ id: 'par', name: 'Paris', code: 'PAR', offset: 60 }, { id: 'nyc', name: 'New York', code: 'NYC', offset: -300 }], defaultValue: 720, name: 'at', onChange }));
}

/** The number field (shared/test/ssr.mjs checkHydratedNumberField()). */
export function numberPage(h, kit, onChange) {
    return h('div', null, h(kit.NumberField, { id: 'qty', label: 'Guests', defaultValue: 2, min: 1, max: 5, suffixOne: ' guest', suffixMany: ' guests', name: 'guests', onChange }));
}

/** The tree (shared/test/ssr.mjs checkHydratedTree()). */
export function treePage(h, kit) {
    return h('div', null, h(kit.Tree, { id: 'files', items: [{ id: 'src', type: 'folder', name: 'src', children: [{ id: 'app', type: 'file', name: 'app.ts', icon: 'code' }] }, { id: 'readme', type: 'file', name: 'README.md' }], expandAll: true, selectable: true }));
}

/** The activity rings (shared/test/ssr.mjs checkHydratedRings()). */
export function ringsPage(h, kit) {
    const metrics = [{ id: 'move', label: 'Move', unit: 'kcal', goal: 400 }, { id: 'stand', label: 'Stand', unit: 'h', goal: 12 }];
    const days = [{ id: 'mon', label: 'Monday', short: 'M', values: { move: 100, stand: 3 } }, { id: 'tue', label: 'Tuesday', short: 'T', values: { move: 400, stand: 6 } }];
    return h('div', null, h(kit.ActivityRings, { id: 'rings', metrics, days }));
}

/** The data widgets (shared/test/ssr.mjs checkHydratedData()). */
export function dataPage(h, kit) {
    return h('div', null, h(kit.JsonViewer, { id: 'json', rootName: 'payload', data: { name: 'Neura', tags: ['ui', 'kit'], nested: { deep: true } } }));
}

/**
 * The rule builder with no value (shared/test/ssr.mjs checkHydratedRuleBuilder()): the ids it
 * makes are the server's. With `defaultValue`, the value it gave, back in the same place; with
 * `value`, the app's.
 */
export function rulesPage(h, kit, onChange, defaultValue, value) {
    return h('div', null, h(kit.RuleBuilder, { id: 'rules', fields: RULE_FIELDS, actions: RULE_ACTIONS, name: 'rules', onChange, defaultValue, value }));
}
export const RULE_FIELDS = [
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
    { key: 'title', label: 'Title', type: 'text' },
];
export const RULE_ACTIONS = [{ key: 'notify', label: 'Notify' }];

/** The composer with the app's text (shared/test/ssr.mjs checkHydratedComposer()). */
export function composerPage(h, kit, onComposerSubmit) {
    return h('div', null, h(kit.Composer, { id: 'ask', name: 'prompt', rows: 2, defaultValue: 'Hello', onComposerSubmit, submit: h('button', { type: 'submit' }, 'Send') }));
}

/** The gallery's three pictures (shared/test/ssr.mjs checkHydratedGallery()). */
export const GALLERY_IMAGES = [{ url: '/img/a.jpg', alt: 'A lake' }, { photo: '/img/b.jpg', caption: 'A hill', url: '/img/b-small.jpg' }, { src: '/img/c.jpg' }];
export function galleryPage(h, kit) {
    return h('div', null, h(kit.ImageGallery, { images: GALLERY_IMAGES }));
}

/** A color picker and a phone input (shared/test/ssr.mjs checkHydratedColorPicker() and checkHydratedPhoneInput()). */
export function colorPage(h, kit) {
    return h('div', null, h(kit.ColorPicker, { name: 'tint', defaultValue: 'red-500' }));
}
export function phonePage(h, kit) {
    return h('div', null, h(kit.PhoneInput, { name: 'phone', defaultValue: '+33612345678' }));
}

/** An autocomplete with its value and a tags input with its tags (shared/test/ssr.mjs checkHydratedAutocomplete()). */
export function autocompletePage(h, kit) {
    const cities = [['par', 'Paris'], ['lyo', 'Lyon'], ['mar', 'Marseille']].map(([value, label]) => h(kit.AutocompleteOption, { key: value, value, label }));
    return h('div', null, h(kit.Autocomplete, { id: 'town', name: 'city', defaultValue: 'lyo' }, cities), h(kit.TagsInput, { id: 'labels', defaultValue: ['vue', 'react'], maxTags: 3 }));
}

/** A time picker with its time and the columns with theirs (shared/test/ssr.mjs checkHydratedTimePicker()). */
export function timePage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.TimePicker, { id: 'when', name: 'meet', defaultValue: '09:30', onChange: heard }),
        h(kit.TimePickerColumns, { id: 'hours', defaultValue: '14:00', onChange: heard }),
        h(kit.TimePicker, { id: 'shift', name: 'shift', range: true, defaultValue: { start: '09:00', end: '18:00' } }),
        h(kit.TimePicker, { id: 'alarms', name: 'alarms', multiple: true, defaultValue: ['08:00', '20:15'] }),
    );
}

/** A day, a range with a preset, and several days (shared/test/ssr.mjs checkHydratedCalendar()). */
export function calendarPage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.Calendar, { id: 'day', name: 'day', defaultValue: '2026-05-06', natural: true, onChange: heard }),
        h(kit.Calendar, { id: 'stay', name: 'stay', range: true, presets: { June: ['2026-06-01', '2026-06-30'] }, defaultValue: { start: '2026-05-08', end: '2026-05-20' } }),
        h(kit.Calendar, { id: 'days', name: 'days', multiple: true, captionLayout: 'dropdown', defaultValue: ['2026-05-04', '2026-05-29'] }),
    );
}

/** A day, a range, and a day with its time (shared/test/ssr.mjs checkHydratedDatePicker()). */
export function datePage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.DatePicker, { id: 'due', name: 'due', defaultValue: '2026-05-06', onChange: heard }),
        h(kit.DatePicker, { id: 'stay', name: 'stay', range: true, defaultValue: { start: '2026-05-08', end: '2026-05-20' } }),
        h(kit.DatePicker, { id: 'at', name: 'at', time: true, natural: true, defaultValue: '2026-05-06T14:30' }),
    );
}

/** A rule, and none (shared/test/ssr.mjs checkHydratedRecurrence()). */
export function recurrencePage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.Recurrence, { id: 'repeat', name: 'repeat', start: '2026-05-13', defaultValue: 'FREQ=MONTHLY;BYDAY=1MO;BYHOUR=9;BYMINUTE=0', onChange: heard }),
        h(kit.Recurrence, { id: 'maybe', start: '2026-05-13', optional: true }),
    );
}

/** A select with its value, and one of several with a search (shared/test/ssr.mjs checkHydratedSelect()). */
export function selectPage(h, kit) {
    const options = [['uk', 'United Kingdom'], ['fr', 'France'], ['de', 'Germany']].map(([value, label]) => h(kit.SelectOption, { key: value, value, label }));
    return h('div', null, h(kit.Select, { id: 'country', name: 'country', placeholder: 'Pick', defaultValue: 'fr' }, options), h(kit.Select, { id: 'countries', name: 'countries', multiple: true, searchable: true, defaultValue: ['uk', 'de'] }, options));
}

/** A command palette (shared/test/ssr.mjs checkHydratedCommand()). */
export function commandPage(h, kit, heard = () => {}) {
    const commands = [{ id: 'home', name: 'Home', description: 'The first page' }, { id: 'settings', name: 'Settings', shortcut: 'Ctrl+S' }];
    // The second is made of its parts, its items the app's own.
    const items = ['One', 'Two'].map((name) => h(kit.CommandItem, { key: name, name, onSelect: () => heard(name) }));
    return h(
        'div',
        null,
        h(kit.Command, { id: 'palette', commands, onSelect: (command) => heard(command.id) }),
        h(kit.Command, { id: 'composed', shortcuts: ['j'] }, h(kit.CommandInput), h(kit.CommandItems, null, items)),
    );
}

/** A flow of two nodes with an icon, and an empty one (shared/test/ssr.mjs checkHydratedFlow()). */
export function flowPage(h, kit, heard = () => {}) {
    const steps = { nodes: [{ id: 'a', data: { label: 'Mail', icon: 'mail' } }, { id: 'b', data: { label: 'Sort' } }], edges: [{ id: 'ab', source: 'a', target: 'b' }] };

    return h('div', null, h(kit.Flow, { id: 'steps', defaultValue: steps, icons: { mail: h('svg', { viewBox: '0 0 24 24' }, h('path', { d: 'M3 6h18' })) }, onNodeSelect: heard }), h(kit.Flow, { id: 'none' }));
}

/** A modal and a sideover opened by name (shared/test/ssr.mjs checkHydratedManagers()). */
export function managersPage(h, kit) {
    const Invoice = ({ id }) => h('div', null, h(kit.ModalHeader, null, `Order ${id}`));
    const Side = ({ id }) => h('div', null, h(kit.SideoverHeader, null, `Order ${id}`));
    function Buttons() {
        const modals = kit.useModalManager();
        const sideovers = kit.useSideoverManager();
        return h('div', null, h('button', { onClick: () => modals.open('invoice', { id: 12 }) }, 'Modal'), h('button', { onClick: () => sideovers.open(Side, { id: 12 }) }, 'Sideover'));
    }
    return h('div', { id: 'managers' }, h(kit.ModalManagerProvider, { components: { invoice: Invoice } }, h(kit.SideoverManagerProvider, null, h(Buttons))));
}

/** A spotlight, its commands, search and AI (shared/test/ssr.mjs checkHydratedSpotlight()). */
export function spotlightPage(h, kit) {
    function Find() {
        const spotlight = kit.useSpotlight();
        return h('button', { onClick: () => spotlight.open() }, 'Find');
    }
    return h('div', { id: 'spotlight' }, h(kit.SpotlightProvider, spotlightApp(spotlightTranscripts()), h(Find)));
}

/** A document in a form, and a read-only one in JSON (shared/test/ssr.mjs checkHydratedEditor()). */
export function editorPage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.Editor, { id: 'story', name: 'story', defaultValue: '<p>Hello world.</p><p onclick="x()">Then <img src="x" onerror="x()"></p>', header: 'A story', debounce: 10, onChange: heard }),
        h(kit.Editor, { id: 'plan', name: 'plan', mode: 'json', disabled: true, defaultValue: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Later' }] }] } }),
    );
}

/** A table with its rows, sorted and ticked, and one that loads its own (shared/test/ssr.mjs checkHydratedTable()). */
export async function tablePage(h, kit, { heard, load = async () => {} } = {}) {
    const { servedTable } = await import('../../../shared/test/ssr.mjs');
    const { default: messages } = await import('@neura-kit/core/lang/fr');
    return h('div', null, h(kit.NeuraKitProvider, { locale: 'fr', messages }, h(kit.Table, servedTable(h('svg', null, h('path')), heard)), h(kit.Table, { load })));
}

/** A month of events, and a week beside a small month (shared/test/ssr.mjs checkHydratedEventCalendar()). */
export function eventCalendarPage(h, kit, heard = () => {}) {
    const events = [{ id: 1, title: 'Standup', start: '2026-05-13 09:00', end: '2026-05-13 09:30' }];
    return h(
        'div',
        null,
        h(kit.EventCalendar, { id: 'team', defaultDate: '2026-05-13', events, onRangeChange: heard }),
        h(kit.EventCalendar, { id: 'mine', defaultDate: '2026-05-13', defaultView: 'week', showMiniCalendar: true }),
    );
}

/** A week of slots in a form, and two rooms by the quarter hour (shared/test/ssr.mjs checkHydratedTimeGrid()). */
export function timeGridPage(h, kit, heard = () => {}) {
    return h(
        'div',
        null,
        h(kit.TimeGrid, { id: 'open', name: 'open', start: 8, end: 18, defaultValue: [{ day: 'mon', start: '08:00', end: '10:00' }], onChange: heard }),
        h(kit.TimeGrid, { id: 'rooms', days: { a: 'A', b: 'B' }, step: 15, levels: { x: 'X', y: 'Y' } }),
    );
}

/** Two filters, their ids made by the bar (shared/test/ssr.mjs checkHydratedFilters()). */
export function filtersPage(h, kit, heard = () => {}) {
    const fields = [
        { key: 'status', label: 'Status', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
        { key: 'title', label: 'Title', type: 'text' },
    ];
    return h('div', null, h(kit.Filters, { id: 'bar', name: 'filters', fields, defaultValue: [{ field: 'status', values: ['open'] }, { field: 'title', values: ['a'] }], onChange: heard }));
}

/** An emoji picker with its text (shared/test/ssr.mjs checkHydratedEmojis()). */
export function emojiPage(h, kit, heard = () => {}) {
    return h('div', null, h(kit.EmojiPicker, { id: 'face', name: 'message', defaultValue: 'Hello', onChange: heard }));
}

const PAGES = { menus: menusPage, fields: fieldsPage, choices: choicesPage, disclosure: disclosurePage, rating: ratingPage, navlist: navlistPage, shell: shellPage, actions: actionsPage, groups: groupsPage, ai: aiPage, data: dataPage, rings: ringsPage, tree: treePage, number: numberPage, dial: dialPage, rules: rulesPage, reel: reelPage, mention: mentionPage, theme: themePage, orb: orbPage, signature: signaturePage, composer: composerPage, gallery: galleryPage, color: colorPage, phone: phonePage, autocomplete: autocompletePage, time: timePage, calendar: calendarPage, date: datePage, recurrence: recurrencePage, select: selectPage, command: commandPage, flow: flowPage, managers: managersPage, spotlight: spotlightPage, editor: editorPage, chart: chartPage, map: mapPage, network: networkPage, table: tablePage, 'event-calendar': eventCalendarPage, 'time-grid': timeGridPage, filters: filtersPage, emojis: emojiPage };

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
    const { createElement: h } = await import('react');
    const { renderToString } = await import('react-dom/server');
    const kit = await import('../../dist/index.js');
    if (process.argv[2] === 'number-fields') {
        // Each number field case's props (JSON on stdin), rendered as a server renders it.
        const { readFileSync } = await import('node:fs');
        const cases = JSON.parse(readFileSync(0, 'utf8'));
        process.stdout.write(JSON.stringify(cases.map(({ class: className, ...props }) => renderToString(h(kit.NumberField, { ...props, className })))));
    } else if (process.argv[2] === 'rules' && process.argv[3]) {
        // The rule builder given back a value it made (JSON as the next argument).
        process.stdout.write(renderToString(rulesPage(h, kit, undefined, JSON.parse(process.argv[3]))));
    } else {
        process.stdout.write(renderToString(await (PAGES[process.argv[2]] ?? page)(h, kit)));
    }
}
