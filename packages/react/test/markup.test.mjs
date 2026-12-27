import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { h, kit, React, render, cleanup, teardown, errors } from './support/dom.mjs';
import { ignore } from '../../shared/test/dom.mjs';
import { OVERLAY, bladeRoot, byName, checkSlider, compare, portals } from '../../shared/test/markup.mjs';
import { KANBAN_OPTIONS } from '../../shared/test/kanban.mjs';
import { COMPOSER_OPTIONS, TAGS_OPTIONS, calendarOptions, TIME_PICKER_OPTIONS, adapt, autocompleteOptions, colorPickerOptions, EMOJI_OPTIONS, phoneInputOptions, described, grow, navlistOptions, datePickerOptions, recurrenceOptions, EVENT_CALENDAR_OPTIONS } from '../../shared/test/described.mjs';
import { TAG_CASES } from '../../shared/test/tags.mjs';
import { selectSlotCases, selectSlotOptions } from '../../shared/test/selects.mjs';
import { make } from './support/slots.mjs';
import { stubGeo } from '../../shared/test/graph-page.mjs';
import { unreadTheme } from '../../shared/test/themes.mjs';
import { record } from '../../shared/test/visual.mjs';
import { menuCases } from './support/menus.mjs';
import { COMPOSER_CASES, composerElement } from './support/composers.mjs';
import { shellCases } from './support/shell.mjs';
import { cornerCases } from './support/float-buttons.mjs';
import { cornerOptions } from '../../shared/test/corners.mjs';
import { renderToStaticMarkup } from 'react-dom/server';
import { actionCases } from './support/actions.mjs';
import { actionOptions } from '../../shared/test/actions.mjs';
import { groupCases } from './support/groups.mjs';
import { groupOptions } from '../../shared/test/groups.mjs';
import { fieldCases, reactField } from './support/fields.mjs';

// React 18 says it of a page drawn as a server does while there is a window, as here. A server
// has none, and the components then take useEffect: ssr.test.mjs holds them to say nothing there.
ignore(/useLayoutEffect does nothing on the server/);

// The theme switcher's page, its theme not read yet: the static walk is the markup before Alpine runs.
unreadTheme(window);
// The map's open data: an empty world, asked for on no network.
stubGeo(window);

/** The React components against the Blade markup, with the walker the Vue package uses too. */

const { Button, Slider, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, ToastProvider } = kit;

/** An icon from any set, for the cases that pass one. */
const stand = () => h('svg', null, h('path'));

/** The React side of each case, and what the React component adds on purpose. */
const cases = {
    'slider: default': { element: h(Slider, { value: 40 }) },
    'slider: range, label, description': { element: h(Slider, { range: true, label: 'Age', description: 'Pick a span', min: 18, max: 65, value: [25, 44] }) },
    'slider: steps and marks': { element: h(Slider, { steps: [0.1, 0.25, 0.5, 1, 2, 5], marks: true, suffix: ' €', value: 1 }) },
    'slider: named marks and histogram': { element: h(Slider, { marks: { 0: 'Off', 50: 'Half', 100: 'Full' }, histogram: [1, 4, 2, 0] }) },
    'slider: listed marks': { element: h(Slider, { step: 5, marks: [0, 25, 100], value: 25 }) },
    'slider: linear marks': { element: h(Slider, { min: 0, max: 10, marks: true, value: 3 }) },
    'slider: fields': { element: h(Slider, { input: true, range: true, label: 'Budget', prefix: '$', suffix: ' €', name: 'budget', value: [20, 60] }) },
    'slider: size, radius, colour': { element: h(Slider, { size: 'lg', rounded: 'none', color: 'warning-600', bubble: 'always', disabled: true, value: 10 }) },
    'slider: no value shown': { element: h(Slider, { label: 'Volume', showValue: false, bubble: 'none', name: 'volume' }) },
    'slider: decimals': { element: h(Slider, { label: 'Rate', decimals: 2, step: 0.5, value: 2.5, min: 0, max: 5 }) },
    modal: {
        element: h(Modal, { open: true, size: 'lg', inline: true },
            h(ModalHeader, null, 'Title'), h(ModalBody, null, 'Body'), h(ModalFooter, { align: 'between' }, 'Footer')),
        ...OVERLAY,
    },
    'modal: custom width': {
        element: h(Modal, { open: true, maxWidth: '42rem', inline: true }, h(ModalBody, { padding: false }, 'Body')),
        ...OVERLAY,
    },
    dialog: {
        element: h(Dialog, { open: true, title: 'Delete?', description: 'It cannot be undone.', inline: true }, 'Body'),
        ...OVERLAY,
    },
    'toast region': { element: h(ToastProvider, { position: 'top-left' }) },
    // Nothing but a <template> until a dialog opens: live.test.mjs compares it drawn.
    'dialog manager': { live: true },
    'spinner: default': { element: h(Spinner) },
    'spinner: svg, large, success': { element: h(Spinner, { variant: 'default', size: 'lg', color: 'success' }) },
    'spinner: dual ring, slow': { element: h(Spinner, { variant: 'dual-ring', speed: 'slow', color: 'black' }) },
    'spinner: dots': { element: h(Spinner, { variant: 'dots', size: 'sm', color: 'danger' }) },
    'spinner: pulse': { element: h(Spinner, { variant: 'pulse', size: '2xl' }) },
    'spinner: bars': { element: h(Spinner, { variant: 'bars', size: 'xs', color: 'white' }) },
    'spinner: square, fast': { element: h(Spinner, { variant: 'square', speed: 'fast' }) },
    'spinner: label on top': { element: h(Spinner, { label: 'Loading', labelPosition: 'top', size: 'xl', color: 'info' }) },
    'spinner: label on the left': { element: h(Spinner, { variant: 'dots', label: 'Wait', labelPosition: 'left' }) },
    'field: required, with a label': {
        element: h(kit.Field, { required: true }, h(kit.Label, null, 'Email'), h(kit.Description, { size: 'sm' }, 'We never share it.')),
    },
    'fieldset: fields inside': {
        element: h(kit.Fieldset, { label: 'Account' }, h(kit.Field, null, h(kit.Label, { text: 'Name' })), h(kit.Field, null, h(kit.Label, { text: 'Email' }))),
    },
    // Blade writes the slot's HTML into aria-label; the component names the separator only with text.
    'separator: markup label': { element: h(kit.Separator, { label: h('strong', null, 'or') }), bladeOnly: { root: ['aria-label'] } },
    'separator: coloured lines': { element: h(kit.Separator, { className: 'bg-red-500', label: 'or' }) },
    'alert: content and actions': {
        element: h(kit.Alert, { type: 'warning', heading: 'Heads up', content: 'Check the form.', actions: h('a', { href: '/fix' }, 'Fix') }),
    },
    'callout: heading, text, link, actions, controls': {
        element: h(
            kit.Callout,
            { variant: 'success', icon: stand(), actions: h('a', { href: '/next' }, 'Next'), controls: h('button', { type: 'button' }, 'x') },
            h(kit.CalloutHeading, { icon: stand() }, 'Saved'),
            h(kit.CalloutText, null, 'All good. ', h(kit.CalloutLink, { href: '/undo' }, 'Undo')),
        ),
    },
    'callout: inline, actions': { element: h(kit.Callout, { inline: true, variant: 'info', actions: h('a', { href: '/go' }, 'Go') }, h(kit.CalloutText, null, 'Inline')) },
    'callout: a button of its own, beside its icon': { element: h(kit.Callout, { variant: 'info', icon: h('svg', null, h('path')), actions: h(kit.Button, { size: 'sm' }, 'Undo') }) },
    'callout: actions, no icon': { element: h(kit.Callout, { actions: h('a', { href: '/go' }, 'Go') }, h(kit.CalloutHeading, null, 'Title')) },
    ...Object.fromEntries(
        ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'odd'].map((variant) => [
            `callout: ${variant} heading and link`,
            { element: h(kit.Callout, { variant }, h(kit.CalloutHeading, { icon: stand() }, 'Title'), h(kit.CalloutLink, { href: '/more' }, 'More')) },
        ]),
    ),
    'empty state: illustration, actions, footer': {
        element: h(
            kit.EmptyState,
            { title: 'Nothing yet', description: 'Add a first item', variant: 'card', illustration: h('span', null, 'Art'), actions: h('a', { href: '/new' }, 'New'), footer: 'Need help?' },
            'More text',
        ),
    },
    'avatar: badge slot, class on the avatar': {
        element: h(kit.Avatar, { name: 'Ada Lovelace', className: 'ring-4', id: 'ada', badge: '3', badgeColor: 'danger', badgeVariant: 'soft', badgePosition: 'top left' }),
    },
    'avatar group': { element: h(kit.AvatarGroup, { className: 'gap-1' }, h(kit.Avatar, { name: 'Ada Lovelace' }), h(kit.Avatar, { name: 'Grace Hopper', size: 'sm' })) },
    'icon stack: badge': { element: h(kit.IconStack, { color: 'primary', badge: h('span', null, 'New') }, '7'), svg: 'exact' },
    'navbar: items': {
        element: h(kit.Navbar, { className: 'border-b' }, h(kit.NavbarItem, { href: '/a', label: 'A', active: true }), h(kit.NavbarItem, { href: '/b', label: 'B', active: false })),
    },
    'box: class': { element: h(kit.Box, { variant: 'card', className: 'mt-2' }, 'Body') },
    'stack: classes win over props': {
        element: h(kit.Stack, { className: 'gap-1 p-3 m-2 rounded-xl items-end justify-start', padding: 'lg', margin: 'lg', rounded: 'sm', gap: 'xl', align: 'start', justify: 'between' }, 'Body'),
    },
    'stack: a class with no matching prop': { element: h(kit.Stack, { className: 'bg-surface', padding: 'sm' }, 'Body') },
    'grid: class': { element: h(kit.Grid, { cols: '3', className: 'bg-surface p-4' }, 'Body') },
    'grid: tracks, beside a style of its own': { element: h(kit.Grid, { cols: '[200px_1fr]', style: { color: 'red' } }, 'Body') },
    'col: class': { element: h(kit.Col, { span: '2', className: 'bg-surface' }, 'Body') },
    'form: fields and class': { element: h(kit.Form, { method: 'patch', action: '/profile', className: 'max-w-md' }, h('input', { name: 'email' })) },
    'brand: logo, name, class': { element: h(kit.Brand, { href: '/', logo: '/logo.svg', name: 'Acme', alt: 'Acme', className: 'h-6' }) },
    'brand: light and dark logos': { element: h(kit.Brand, { logoLight: '/light.svg', logoDark: '/dark.svg', name: 'Acme' }) },
    'brand: light logo only': { element: h(kit.Brand, { logoLight: '/light.svg' }) },
    'brand: logo slot': { element: h(kit.Brand, { name: 'Acme', logo: h('span', { className: 'size-8 rounded bg-primary-500' }) }) },
    'tooltip: content slot': { element: h(kit.Tooltip, { content: [h('b', { key: 'b' }, 'Bold'), ' tip'] }, h('button', { type: 'button' }, 'Go')) },
    'breadcrumbs: actions': {
        element: h(kit.Breadcrumbs, { responsive: false, actions: h('button', { type: 'button' }, 'Share') }, h(kit.BreadcrumbsItem, { href: '/' }, 'Home'), h(kit.BreadcrumbsItem, null, 'Page')),
    },
    ...(() => {
        const ada = h('a', { href: '/ada' }, 'Ada');
        const card = () => [
            h(kit.HoverCardHeader, { key: 'h', title: 'Ada Lovelace', subtitle: 'Engineer', initials: 'AL' }),
            h(kit.HoverCardStats, { key: 's' }, h(kit.HoverCardStat, { label: 'Leads', value: '3 140' }), h(kit.HoverCardStat, { label: 'Won' }, '12')),
            h(kit.HoverCardFooter, { key: 'f' }, h('button', { type: 'button' }, 'Open')),
        ];
        return {
            'hover card: default': { element: h(kit.HoverCard, { trigger: ada }, ...card()) },
            'hover card: position, offset, size, corners, shadow': { element: h(kit.HoverCard, { trigger: ada, position: 'top-end', offset: 12, size: 'lg', rounded: 'none', shadow: 'lg', className: 'font-bold' }, ...card()) },
            'hover card: odd position, disabled, delays': { element: h(kit.HoverCard, { trigger: 'Ada', position: 'middle', disabled: true, delay: 0, closeDelay: 0, size: 'odd' }, 'Card') },
            'hover card: side only, offset as text': { element: h(kit.HoverCard, { trigger: h('b', null, 'Ada'), position: 'left', offset: '4' }, h('p', null, 'Card')) },
            'hover card: no trigger': { element: h(kit.HoverCard, null, 'Card') },
        };
    })(),
    'breadcrumbs: menu footer, markup in a label': {
        element: h(
            kit.Breadcrumbs,
            { responsive: false },
            h(kit.BreadcrumbsItem, { href: '/', options: ['Acme', 'Beta'], footer: h('a', { href: '/new' }, 'New team') }, h('b', null, 'Ac'), 'me'),
            h(kit.BreadcrumbsItem, null, 'Page'),
        ),
    },
};

// The color picker's x-model is its value; the phone input's names its hidden input.
cases['color picker: x-model'] = { element: h(kit.ColorPicker, { value: 'blue-500' }), ...colorPickerOptions() };
cases['phone input: x-model'] = { element: h(kit.PhoneInput, { name: 'phone', defaultCountry: 'GB' }), ...phoneInputOptions({ name: 'phone', defaultCountry: 'GB' }) };
cases['color picker: wire:model'] = { element: h(kit.ColorPicker, { value: null }), ...colorPickerOptions() };
// The view reads no x-model: its field shows its own value; the package's, the app's.
cases['emoji picker: x-model'] = { element: h(kit.EmojiPicker, { value: 'Hello' }), ...EMOJI_OPTIONS };
cases['emoji picker: wire:model'] = { element: h(kit.EmojiPicker, { value: null }), ...EMOJI_OPTIONS };
cases['phone input: wire:model'] = { element: h(kit.PhoneInput, { name: 'phone', value: null }), ...phoneInputOptions({ name: 'phone' }) };
// The autocomplete's x-model and wire:model name its hidden input; the tags input's are its value.
const cities = () => [h(kit.AutocompleteOption, { key: 1, value: 'par', label: 'Paris' }), h(kit.AutocompleteOption, { key: 2, value: 'lyo', label: 'Lyon' }), h(kit.AutocompleteOption, { key: 3, value: 'mar', label: 'Marseille' })];
cases['autocomplete: x-model'] = { element: h(kit.Autocomplete, { name: 'city', value: null }, cities()), ...autocompleteOptions() };
cases['autocomplete: wire:model'] = { element: h(kit.Autocomplete, { name: 'city', value: null }, cities()), ...autocompleteOptions() };
cases['tags input: x-model'] = { element: h(kit.TagsInput, { value: [] }), ...TAGS_OPTIONS };
cases['tags input: wire:model'] = { element: h(kit.TagsInput, { value: [] }), ...TAGS_OPTIONS };
cases['tags input: wire:model.live, suggestions'] = { element: h(kit.TagsInput, { value: [], suggestions: ['vue', 'react', 'svelte'] }), ...TAGS_OPTIONS };
cases['tags input: wire:model, sorted'] = { element: h(kit.TagsInput, { value: [], sortTags: true }), ...TAGS_OPTIONS };
// A tag, as the tags input draws it (its partial alone in Blade): one tag of each look.
for (const [name, props] of Object.entries(TAG_CASES)) cases[name] = { element: h(kit.TagsInput, { defaultValue: ['tag'], ...props }), pick: '.flex-wrap > div' };
// The time picker's x-model and wire:model are its value, the columns' their time.
cases['time picker: x-model'] = { element: h(kit.TimePicker, { value: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: wire:model'] = { element: h(kit.TimePicker, { value: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: range, x-model'] = { element: h(kit.TimePicker, { range: true, value: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: several slots, wire:model'] = { element: h(kit.TimePicker, { range: true, multiple: true, value: null }), ...TIME_PICKER_OPTIONS };
cases['time columns: x-model'] = { element: h(kit.TimePickerColumns, { value: null }), ...TIME_PICKER_OPTIONS };
// The calendar's x-model and wire:model are its value and name its hidden inputs.
cases['calendar: x-model'] = { element: h(kit.Calendar, { name: 'day', value: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: wire:model'] = { element: h(kit.Calendar, { name: 'day', value: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: a range, x-model'] = { element: h(kit.Calendar, { name: 'stay', range: true, value: null }), ...calendarOptions({ name: 'stay', range: true }) };
cases['calendar: several, wire:model'] = { element: h(kit.Calendar, { name: 'days', multiple: true, value: [] }), ...calendarOptions({ name: 'days', multiple: true }) };
cases['calendar: two months, wire:model'] = { element: h(kit.Calendar, { name: 'day', months: 2, value: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: a footer, an aside'] = {
    element: h(kit.Calendar, { showToday: true, natural: true, defaultValue: '2026-05-06', footer: h('p', null, 'Closed on Sundays'), aside: h('p', null, 'Beside'), asideClassName: 'w-40' }),
    ...calendarOptions({ natural: true }),
};
// The date picker's x-model and wire:model are its value.
cases['date picker: x-model'] = { element: h(kit.DatePicker, { value: '' }), ...datePickerOptions() };
cases['date picker: wire:model'] = { element: h(kit.DatePicker, { value: '' }), ...datePickerOptions() };
cases['date picker: a range, x-model'] = { element: h(kit.DatePicker, { range: true, value: null }), ...datePickerOptions({ range: true }) };
cases['date picker: several, wire:model'] = { element: h(kit.DatePicker, { multiple: true, value: [] }), ...datePickerOptions({ multiple: true }) };
cases['date picker: a time, x-model'] = { element: h(kit.DatePicker, { time: true, natural: true, value: '' }), ...datePickerOptions({ time: true, natural: true }) };
cases['date picker: a time, wire:model'] = { element: h(kit.DatePicker, { time: true, value: '' }), ...datePickerOptions({ time: true }) };
// The recurrence editor's x-model and wire:model are its value.
cases['recurrence: x-model'] = { element: h(kit.Recurrence, { start: '2026-05-13', value: '' }), ...recurrenceOptions() };
cases['recurrence: wire:model'] = { element: h(kit.Recurrence, { start: '2026-05-13', value: '' }), ...recurrenceOptions() };
cases['recurrence: optional, x-model'] = { element: h(kit.Recurrence, { start: '2026-05-13', optional: true, value: '' }), ...recurrenceOptions() };

// The event calendar's named slots.
cases['event calendar: a toolbar, a sidebar'] = {
    element: h(kit.EventCalendar, { defaultDate: '2026-05-13', showMiniCalendar: true, sidebar: h('p', null, 'My calendars') }, h('a', { href: '/new' }, 'New event')),
    ...EVENT_CALENDAR_OPTIONS,
};
// The kanban's x-model and wire:model are its value; the columns are drawn once mounted.
for (const name of ['kanban: x-model', 'kanban: wire:model']) cases[name] = { element: h(kit.Kanban, { value: [{ title: 'Now', cards: [] }] }), ...KANBAN_OPTIONS };
for (const name of ['kanban: wire:model, no columns', 'kanban: wire:model, its own cards, its moves called']) cases[name] = { element: h(kit.Kanban, { value: [] }), ...KANBAN_OPTIONS };

// The composer's named slots.
for (const name of Object.keys(COMPOSER_CASES)) if (name in cases === false && !byName[name]?.component) cases[name] = { element: composerElement(name), ...COMPOSER_OPTIONS };

// The select's named slots and bindings.
for (const [name, build] of Object.entries(selectSlotCases(kit, make, h, stand))) cases[name] = { element: build(), ...selectSlotOptions(name) };

test('every fixture case has a React counterpart', () => {
    assert.deepEqual(Object.keys(cases).sort(), Object.keys(byName).filter((name) => !byName[name].component).sort());
});

/** Blade's `class` is React's className. */
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });

/** The cases PHP describes by props: built from the fixture entry. */
const COMPONENTS = { 'simple-table': kit.SimpleTable, 'simple-table.head': kit.SimpleTableHead, 'simple-table.body': kit.SimpleTableBody, 'simple-table.row': kit.SimpleTableRow, 'simple-table.heading': kit.SimpleTableHeading, 'simple-table.cell': kit.SimpleTableCell, alerts: kit.Alert, callout: kit.Callout, 'callout.heading': kit.CalloutHeading, 'callout.link': kit.CalloutLink, 'callout.text': kit.CalloutText, error: kit.ErrorMessage, 'empty-state': kit.EmptyState, skeleton: kit.Skeleton, progress: kit.Progress, avatar: kit.Avatar, 'avatar.group': kit.AvatarGroup, 'icon-stack': kit.IconStack, navbar: kit.Navbar, 'navbar.item': kit.NavbarItem, badge: kit.Badge, heading: kit.Heading, text: kit.Text, description: kit.Description, kbd: kit.Kbd, link: kit.Link, label: kit.Label, field: kit.Field, fieldset: kit.Fieldset, divider: kit.Divider, separator: kit.Separator, spacer: kit.Spacer, container: kit.Container, section: kit.Section, card: kit.Card, box: kit.Box, stack: kit.Stack, grid: kit.Grid, col: kit.Col, form: kit.Form, brand: kit.Brand, bars: kit.Bars, sparkline: kit.Sparkline, 'file-diff': kit.FileDiff, 'image-generation': kit.ImageGeneration, 'thinking-state': kit.ThinkingState, 'web-search': kit.WebSearch, 'todo-list': kit.TodoList, 'json-viewer': kit.JsonViewer, 'activity-rings': kit.ActivityRings, tree: kit.Tree, 'number-field': kit.NumberField, 'time-dial': kit.TimeDial, 'rule-builder': kit.RuleBuilder, 'date-reel': kit.DateReel, 'mention-input': kit.MentionInput, 'theme-switcher': kit.ThemeSwitcher, orb: kit.Orb, preloader: kit.Preloader, 'signature-pad': kit.SignaturePad, composer: kit.Composer, 'image-gallery': kit.ImageGallery, 'color-picker': kit.ColorPicker, 'phone-input': kit.PhoneInput, autocomplete: kit.Autocomplete, 'autocomplete.option': kit.AutocompleteOption, 'tags-input': kit.TagsInput, calendar: kit.Calendar, 'time-picker': kit.TimePicker, 'time-picker.columns': kit.TimePickerColumns, 'contribution-graph': kit.ContributionGraph, tooltip: kit.Tooltip, breadcrumbs: kit.Breadcrumbs, 'breadcrumbs.item': kit.BreadcrumbsItem, 'hover-card': kit.HoverCard, 'hover-card.header': kit.HoverCardHeader, 'hover-card.stats': kit.HoverCardStats, 'hover-card.stat': kit.HoverCardStat, 'hover-card.footer': kit.HoverCardFooter, popup: kit.Popup, popover: kit.Popover, 'popover.trigger': kit.PopoverTrigger, 'popover.overlay': kit.PopoverOverlay, 'dropdown.item': kit.DropdownItem, 'dropdown.group': kit.DropdownGroup, 'dropdown.separator': kit.DropdownSeparator, 'dropdown.submenu': kit.DropdownSubmenu, 'context-menu.item': kit.ContextMenuItem, 'context-menu.group': kit.ContextMenuGroup, 'context-menu.separator': kit.ContextMenuSeparator, input: kit.Input, textarea: kit.Textarea, checkbox: kit.Checkbox, 'checkbox.group': kit.CheckboxGroup, 'radio.group': kit.RadioGroup, 'radio.item': kit.RadioItem, switch: kit.Switch, accordion: kit.Accordion, 'accordion.item': kit.AccordionItem, 'accordion.trigger': kit.AccordionTrigger, 'accordion.content': kit.AccordionContent, 'accordion.item.trigger': kit.AccordionTrigger, 'accordion.item.content': kit.AccordionContent, tabs: kit.Tabs, 'tabs.list': kit.TabsList, 'tabs.trigger': kit.TabsTrigger, 'tabs.content': kit.TabsContent, timeline: kit.Timeline, 'timeline.item': kit.TimelineItem, rating: kit.Rating, otp: kit.Otp, 'otp.input': kit.OtpInput, 'otp.separator': kit.OtpSeparator, navlist: kit.Navlist, 'navlist.item': kit.NavlistItem, 'navlist.group': kit.NavlistGroup, 'navlist.label': kit.NavlistLabel, 'navlist.separator': kit.NavlistSeparator, button: Button, toast: ToastProvider, modal: Modal, 'modal.footer': ModalFooter, spinner: Spinner, 'date-picker': kit.DatePicker, recurrence: kit.Recurrence, select: kit.Select, 'select.option': kit.SelectOption, command: kit.Command, flow: kit.Flow, 'sideover.header': kit.SideoverHeader, 'sideover.body': kit.SideoverBody, 'sideover.footer': kit.SideoverFooter, 'floating-window': kit.FloatingWindow, 'floating-window.header': kit.FloatingWindowHeader, 'floating-window.body': kit.FloatingWindowBody, 'floating-window.footer': kit.FloatingWindowFooter, 'floating-window-manager': kit.FloatingWindowManagerProvider, 'modal-manager': kit.ModalManagerProvider, 'sideover-manager': kit.SideoverManagerProvider, editor: kit.Editor, chart: kit.Chart, map: kit.Map, 'network-map': kit.NetworkMap, dropzone: kit.Dropzone, 'file-manager': kit.FileManager, 'event-calendar': kit.EventCalendar, 'time-grid': kit.TimeGrid, kanban: kit.Kanban, wizard: kit.Wizard, 'wizard.steps': kit.WizardSteps, 'wizard.step': kit.WizardStep, 'wizard.navigation': kit.WizardNavigation, filters: kit.Filters, 'emoji-picker': kit.EmojiPicker };
const icon = () => h('svg', null, h('path'));

for (const entry of described) {
    test(`markup: ${entry.name}`, async () => {
        const component = COMPONENTS[entry.component];
        assert.ok(component, `no React component for ${entry.component}`);
        const { props, options } = adapt(entry, icon);
        const children = grow(entry.slot ?? undefined, (name, given, inner, key) => h(COMPONENTS[name], { ...react(given), key }, inner), icon);
        const { host } = await render(h(component, reactField(entry.component, react(props)), children));
        assert.ok(host.firstElementChild, 'React rendered nothing');
        record(entry.name, host, compare(bladeRoot(entry.html), host.firstElementChild, { ...options, teleported: portals(host) }));
        await cleanup();
    });
}

// The menus' hand-written cases, built where the live states build them too.
for (const [name, build] of Object.entries(menuCases(kit, h, stand))) cases[name] = { element: build(), ...(name.startsWith('navlist') ? navlistOptions({ name, component: 'navlist', props: {} }) : {}) };
for (const [name, { build, options }] of Object.entries(fieldCases(kit, h, stand))) cases[name] = { element: build(), ...options };
// The app shell's, with the navigation list it holds.
// The toggles draw svg the views inline: compared path for path (the app cases hold
// navlist icons, drawn from the packages' icon set).
for (const [name, build] of Object.entries(shellCases(kit, h, stand))) cases[name] = { element: build(), ...navlistOptions({ name, component: 'navlist', props: {} }), ...(name.startsWith('layout: an app') ? {} : { svg: 'exact' }) };
// The float buttons, the resizable sidebar and the two documents' boxes, before their script fills them.
for (const [name, build] of Object.entries(cornerCases({ ...kit, Fragment: React.Fragment }, h, stand))) cases[name] = { element: build(), ...cornerOptions(name) };
// The action buttons, on a page with no $wire.
for (const [name, build] of Object.entries(actionCases(kit, h, stand))) cases[name] = { element: build(() => undefined), ...actionOptions(name) };
// The button groups, on a page with no $wire.
for (const [name, build] of Object.entries(groupCases(kit, h, stand))) cases[name] = { element: build(() => undefined), ...groupOptions(name) };

/** What a server draws of it. */
function served(element) {
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(element);

    return host;
}

for (const [name, options] of Object.entries(cases)) {
    if (options.live) continue;
    test(`markup: ${name}`, async () => {
        const blade = bladeRoot(byName[name].html);
        const { host } = options.served ? { host: served(options.element) } : await render(options.element);
        // `pick`: the part of what React draws that the case's Blade draws alone.
        const react = options.pick ? host.querySelector(options.pick) : host.firstElementChild;
        assert.ok(react, 'React rendered nothing');
        const pairs = compare(blade, react, { ...options, teleported: portals(host) });

        // A case of several elements side by side: each with its own.
        for (let [there, here] = [blade, react].map((el) => options.roots && el.nextElementSibling); there || here; [there, here] = [there, here].map((el) => el?.nextElementSibling)) {
            if (there?.localName === 'script') break;
            assert.ok(there && here, 'as many elements as Blade');
            compare(there, here, options);
        }
        if (name.startsWith('slider')) checkSlider(blade, react, pairs);
        record(name, host, pairs);

        await cleanup();
    });
}

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);
