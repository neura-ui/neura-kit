import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { h, kit, render, cleanup, teardown, errors } from './support/dom.mjs';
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
import { COMPOSER_CASES, composerNode } from './support/composers.mjs';
import { fieldCases } from './support/fields.mjs';
import { shellCases } from './support/shell.mjs';
import { cornerCases } from './support/float-buttons.mjs';
import { cornerOptions } from '../../shared/test/corners.mjs';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { actionCases } from './support/actions.mjs';
import { actionOptions } from '../../shared/test/actions.mjs';
import { groupCases } from './support/groups.mjs';
import { groupOptions } from '../../shared/test/groups.mjs';

// The theme switcher's page, its theme not read yet: the static walk is the markup before Alpine runs.
unreadTheme(window);
// The map's open data: an empty world, asked for on no network.
stubGeo(window);

/** The Vue components against the Blade markup, with the walker the React package uses too. */

const { Spinner } = kit;
const C = kit;

/** The Vue side of each case: a render function, and what the component adds on purpose. */
const cases = {
    'slider: default': { render: () => h(C.Slider, { modelValue: 40 }) },
    'slider: range, label, description': { render: () => h(C.Slider, { range: true, label: 'Age', description: 'Pick a span', min: 18, max: 65, modelValue: [25, 44] }) },
    'slider: steps and marks': { render: () => h(C.Slider, { steps: [0.1, 0.25, 0.5, 1, 2, 5], marks: true, suffix: ' €', modelValue: 1 }) },
    'slider: named marks and histogram': { render: () => h(C.Slider, { marks: { 0: 'Off', 50: 'Half', 100: 'Full' }, histogram: [1, 4, 2, 0] }) },
    'slider: listed marks': { render: () => h(C.Slider, { step: 5, marks: [0, 25, 100], modelValue: 25 }) },
    'slider: linear marks': { render: () => h(C.Slider, { min: 0, max: 10, marks: true, modelValue: 3 }) },
    'slider: fields': { render: () => h(C.Slider, { input: true, range: true, label: 'Budget', prefix: '$', suffix: ' €', name: 'budget', modelValue: [20, 60] }) },
    'slider: size, radius, colour': { render: () => h(C.Slider, { size: 'lg', rounded: 'none', color: 'warning-600', bubble: 'always', disabled: true, modelValue: 10 }) },
    'slider: no value shown': { render: () => h(C.Slider, { label: 'Volume', showValue: false, bubble: 'none', name: 'volume' }) },
    'slider: decimals': { render: () => h(C.Slider, { label: 'Rate', decimals: 2, step: 0.5, modelValue: 2.5, min: 0, max: 5 }) },
    modal: {
        render: () => h(C.Modal, { open: true, size: 'lg', inline: true }, () => [
            h(C.ModalHeader, null, () => 'Title'), h(C.ModalBody, null, () => 'Body'), h(C.ModalFooter, { align: 'between' }, () => 'Footer'),
        ]),
        ...OVERLAY,
    },
    'modal: custom width': {
        render: () => h(C.Modal, { open: true, maxWidth: '42rem', inline: true }, () => h(C.ModalBody, { padding: false }, () => 'Body')),
        ...OVERLAY,
    },
    dialog: {
        render: () => h(C.Dialog, { open: true, title: 'Delete?', description: 'It cannot be undone.', inline: true }, () => 'Body'),
        ...OVERLAY,
    },
    'toast region': { render: () => h(C.ToastProvider, { position: 'top-left' }) },
    // Nothing but a <template> until a dialog opens: live.test.mjs compares it drawn.
    'dialog manager': { live: true },
    'spinner: default': { render: () => h(Spinner) },
    'spinner: svg, large, success': { render: () => h(Spinner, { variant: 'default', size: 'lg', color: 'success' }) },
    'spinner: dual ring, slow': { render: () => h(Spinner, { variant: 'dual-ring', speed: 'slow', color: 'black' }) },
    'spinner: dots': { render: () => h(Spinner, { variant: 'dots', size: 'sm', color: 'danger' }) },
    'spinner: pulse': { render: () => h(Spinner, { variant: 'pulse', size: '2xl' }) },
    'spinner: bars': { render: () => h(Spinner, { variant: 'bars', size: 'xs', color: 'white' }) },
    'spinner: square, fast': { render: () => h(Spinner, { variant: 'square', speed: 'fast' }) },
    'spinner: label on top': { render: () => h(Spinner, { label: 'Loading', labelPosition: 'top', size: 'xl', color: 'info' }) },
    'spinner: label on the left': { render: () => h(Spinner, { variant: 'dots', label: 'Wait', labelPosition: 'left' }) },
    'field: required, with a label': {
        render: () => h(C.Field, { required: true }, () => [h(C.Label, null, () => 'Email'), h(C.Description, { size: 'sm' }, () => 'We never share it.')]),
    },
    'fieldset: fields inside': {
        render: () => h(C.Fieldset, { label: 'Account' }, () => [h(C.Field, null, () => h(C.Label, { text: 'Name' })), h(C.Field, null, () => h(C.Label, { text: 'Email' }))]),
    },
    // Blade writes the slot's HTML into aria-label; the component names the separator only with text.
    'separator: markup label': { render: () => h(C.Separator, null, { label: () => h('strong', null, 'or') }), bladeOnly: { root: ['aria-label'] } },
    'separator: coloured lines': { render: () => h(C.Separator, { class: 'bg-red-500', label: 'or' }) },
    'alert: content and actions': {
        render: () => h(C.Alert, { type: 'warning' }, { heading: () => 'Heads up', content: () => 'Check the form.', actions: () => h('a', { href: '/fix' }, 'Fix') }),
    },
    'callout: heading, text, link, actions, controls': {
        render: () =>
            h(
                C.Callout,
                { variant: 'success', icon: stand() },
                {
                    default: () => [h(C.CalloutHeading, { icon: stand() }, () => 'Saved'), h(C.CalloutText, null, () => ['All good. ', h(C.CalloutLink, { href: '/undo' }, () => 'Undo')])],
                    actions: () => h('a', { href: '/next' }, 'Next'),
                    controls: () => h('button', { type: 'button' }, 'x'),
                },
            ),
    },
    'callout: inline, actions': {
        render: () => h(C.Callout, { inline: true, variant: 'info' }, { default: () => h(C.CalloutText, null, () => 'Inline'), actions: () => h('a', { href: '/go' }, 'Go') }),
    },
    'callout: a button of its own, beside its icon': {
        render: () => h(C.Callout, { variant: 'info', icon: h('svg', null, [h('path')]) }, { actions: () => h(C.Button, { size: 'sm' }, () => 'Undo') }),
    },
    'callout: actions, no icon': {
        render: () => h(C.Callout, null, { default: () => h(C.CalloutHeading, null, () => 'Title'), actions: () => h('a', { href: '/go' }, 'Go') }),
    },
    ...Object.fromEntries(
        ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'odd'].map((variant) => [
            `callout: ${variant} heading and link`,
            { render: () => h(C.Callout, { variant }, () => [h(C.CalloutHeading, { icon: stand() }, () => 'Title'), h(C.CalloutLink, { href: '/more' }, () => 'More')]) },
        ]),
    ),
    'empty state: illustration, actions, footer': {
        render: () =>
            h(
                C.EmptyState,
                { title: 'Nothing yet', description: 'Add a first item', variant: 'card' },
                { illustration: () => h('span', null, 'Art'), default: () => 'More text', actions: () => h('a', { href: '/new' }, 'New'), footer: () => 'Need help?' },
            ),
    },
    'avatar: badge slot, class on the avatar': {
        render: () => h(C.Avatar, { name: 'Ada Lovelace', class: 'ring-4', id: 'ada', badgeColor: 'danger', badgeVariant: 'soft', badgePosition: 'top left' }, { badge: () => '3' }),
    },
    'avatar group': { render: () => h(C.AvatarGroup, { class: 'gap-1' }, () => [h(C.Avatar, { name: 'Ada Lovelace' }), h(C.Avatar, { name: 'Grace Hopper', size: 'sm' })]) },
    'icon stack: badge': { render: () => h(C.IconStack, { color: 'primary' }, { default: () => '7', badge: () => h('span', null, 'New') }), svg: 'exact' },
    'navbar: items': {
        render: () => h(C.Navbar, { class: 'border-b' }, () => [h(C.NavbarItem, { href: '/a', label: 'A', active: true }), h(C.NavbarItem, { href: '/b', label: 'B', active: false })]),
    },
    'box: class': { render: () => h(C.Box, { variant: 'card', class: 'mt-2' }, () => 'Body') },
    'stack: classes win over props': {
        render: () => h(C.Stack, { class: 'gap-1 p-3 m-2 rounded-xl items-end justify-start', padding: 'lg', margin: 'lg', rounded: 'sm', gap: 'xl', align: 'start', justify: 'between' }, () => 'Body'),
    },
    'stack: a class with no matching prop': { render: () => h(C.Stack, { class: 'bg-surface', padding: 'sm' }, () => 'Body') },
    'grid: class': { render: () => h(C.Grid, { cols: '3', class: 'bg-surface p-4' }, () => 'Body') },
    'grid: tracks, beside a style of its own': { render: () => h(C.Grid, { cols: '[200px_1fr]', style: 'color: red' }, () => 'Body') },
    'col: class': { render: () => h(C.Col, { span: '2', class: 'bg-surface' }, () => 'Body') },
    'form: fields and class': { render: () => h(C.Form, { method: 'patch', action: '/profile', class: 'max-w-md' }, () => h('input', { name: 'email' })) },
    'brand: logo, name, class': { render: () => h(C.Brand, { href: '/', logo: '/logo.svg', name: 'Acme', alt: 'Acme', class: 'h-6' }) },
    'brand: light and dark logos': { render: () => h(C.Brand, { logoLight: '/light.svg', logoDark: '/dark.svg', name: 'Acme' }) },
    'brand: light logo only': { render: () => h(C.Brand, { logoLight: '/light.svg' }) },
    'brand: logo slot': { render: () => h(C.Brand, { name: 'Acme' }, { logo: () => h('span', { class: 'size-8 rounded bg-primary-500' }) }) },
    'tooltip: content slot': { render: () => h(C.Tooltip, null, { default: () => h('button', { type: 'button' }, 'Go'), content: () => [h('b', 'Bold'), ' tip'] }) },
    'breadcrumbs: actions': {
        render: () => h(C.Breadcrumbs, { responsive: false }, { default: () => [h(C.BreadcrumbsItem, { href: '/' }, () => 'Home'), h(C.BreadcrumbsItem, null, () => 'Page')], actions: () => h('button', { type: 'button' }, 'Share') }),
    },
    ...(() => {
        const card = () => [
            h(C.HoverCardHeader, { title: 'Ada Lovelace', subtitle: 'Engineer', initials: 'AL' }),
            h(C.HoverCardStats, null, () => [h(C.HoverCardStat, { label: 'Leads', value: '3 140' }), h(C.HoverCardStat, { label: 'Won' }, () => '12')]),
            h(C.HoverCardFooter, null, () => h('button', { type: 'button' }, 'Open')),
        ];
        const ada = () => h('a', { href: '/ada' }, 'Ada');
        return {
            'hover card: default': { render: () => h(C.HoverCard, null, { trigger: ada, default: card }) },
            'hover card: position, offset, size, corners, shadow': {
                render: () => h(C.HoverCard, { position: 'top-end', offset: 12, size: 'lg', rounded: 'none', shadow: 'lg', class: 'font-bold' }, { trigger: ada, default: card }),
            },
            'hover card: odd position, disabled, delays': { render: () => h(C.HoverCard, { trigger: 'Ada', position: 'middle', disabled: true, delay: 0, closeDelay: 0, size: 'odd' }, () => 'Card') },
            'hover card: side only, offset as text': { render: () => h(C.HoverCard, { position: 'left', offset: '4' }, { trigger: () => h('b', 'Ada'), default: () => h('p', 'Card') }) },
            'hover card: no trigger': { render: () => h(C.HoverCard, null, () => 'Card') },
        };
    })(),
    'breadcrumbs: menu footer, markup in a label': {
        render: () =>
            h(C.Breadcrumbs, { responsive: false }, () => [
                h(C.BreadcrumbsItem, { href: '/', options: ['Acme', 'Beta'] }, { default: () => [h('b', 'Ac'), 'me'], footer: () => h('a', { href: '/new' }, 'New team') }),
                h(C.BreadcrumbsItem, null, () => 'Page'),
            ]),
    },
};

// The event calendar's named slots.
cases['event calendar: a toolbar, a sidebar'] = {
    render: () => h(C.EventCalendar, { defaultDate: '2026-05-13', showMiniCalendar: true }, { default: () => h('a', { href: '/new' }, 'New event'), sidebar: () => h('p', 'My calendars') }),
    ...EVENT_CALENDAR_OPTIONS,
};

// The composer's named slots.
for (const name of Object.keys(COMPOSER_CASES)) if (name in cases === false && !byName[name]?.component) cases[name] = { render: () => composerNode(name), ...COMPOSER_OPTIONS };
// The color picker's x-model is its v-model; the phone input's names its hidden input.
cases['color picker: x-model'] = { render: () => h(C.ColorPicker, { modelValue: 'blue-500' }), ...colorPickerOptions() };
cases['phone input: x-model'] = { render: () => h(C.PhoneInput, { name: 'phone', defaultCountry: 'GB' }), ...phoneInputOptions({ name: 'phone', defaultCountry: 'GB' }) };
cases['color picker: wire:model'] = { render: () => h(C.ColorPicker, { modelValue: null }), ...colorPickerOptions() };
// The view reads no x-model: its field shows its own value; the package's, the app's.
cases['emoji picker: x-model'] = { render: () => h(C.EmojiPicker, { modelValue: 'Hello' }), ...EMOJI_OPTIONS };
cases['emoji picker: wire:model'] = { render: () => h(C.EmojiPicker, { modelValue: null }), ...EMOJI_OPTIONS };
cases['phone input: wire:model'] = { render: () => h(C.PhoneInput, { name: 'phone', modelValue: null }), ...phoneInputOptions({ name: 'phone' }) };
// The autocomplete's x-model and wire:model name its hidden input; the tags input's are its v-model.
const cities = () => [h(C.AutocompleteOption, { value: 'par', label: 'Paris' }), h(C.AutocompleteOption, { value: 'lyo', label: 'Lyon' }), h(C.AutocompleteOption, { value: 'mar', label: 'Marseille' })];
cases['autocomplete: x-model'] = { render: () => h(C.Autocomplete, { name: 'city', modelValue: null }, cities), ...autocompleteOptions() };
cases['autocomplete: wire:model'] = { render: () => h(C.Autocomplete, { name: 'city', modelValue: null }, cities), ...autocompleteOptions() };
cases['tags input: x-model'] = { render: () => h(C.TagsInput, { modelValue: [] }), ...TAGS_OPTIONS };
cases['tags input: wire:model'] = { render: () => h(C.TagsInput, { modelValue: [] }), ...TAGS_OPTIONS };
cases['tags input: wire:model.live, suggestions'] = { render: () => h(C.TagsInput, { modelValue: [], suggestions: ['vue', 'react', 'svelte'] }), ...TAGS_OPTIONS };
cases['tags input: wire:model, sorted'] = { render: () => h(C.TagsInput, { modelValue: [], sortTags: true }), ...TAGS_OPTIONS };
// A tag, as the tags input draws it (its partial alone in Blade): one tag of each look.
for (const [name, props] of Object.entries(TAG_CASES)) cases[name] = { render: () => h(C.TagsInput, { defaultValue: ['tag'], ...props }), pick: '.flex-wrap > div' };
// The time picker's v-model is its value, the columns' their time.
cases['time picker: x-model'] = { render: () => h(C.TimePicker, { modelValue: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: wire:model'] = { render: () => h(C.TimePicker, { modelValue: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: range, x-model'] = { render: () => h(C.TimePicker, { range: true, modelValue: null }), ...TIME_PICKER_OPTIONS };
cases['time picker: several slots, wire:model'] = { render: () => h(C.TimePicker, { range: true, multiple: true, modelValue: null }), ...TIME_PICKER_OPTIONS };
cases['time columns: x-model'] = { render: () => h(C.TimePickerColumns, { modelValue: null }), ...TIME_PICKER_OPTIONS };
// The calendar's v-model is its value; Blade's names its hidden inputs.
cases['calendar: x-model'] = { render: () => h(C.Calendar, { name: 'day', modelValue: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: wire:model'] = { render: () => h(C.Calendar, { name: 'day', modelValue: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: a range, x-model'] = { render: () => h(C.Calendar, { name: 'stay', range: true, modelValue: null }), ...calendarOptions({ name: 'stay', range: true }) };
cases['calendar: several, wire:model'] = { render: () => h(C.Calendar, { name: 'days', multiple: true, modelValue: [] }), ...calendarOptions({ name: 'days', multiple: true }) };
cases['calendar: two months, wire:model'] = { render: () => h(C.Calendar, { name: 'day', months: 2, modelValue: '' }), ...calendarOptions({ name: 'day' }) };
cases['calendar: a footer, an aside'] = {
    render: () => h(C.Calendar, { showToday: true, natural: true, defaultValue: '2026-05-06', asideClass: 'w-40' }, { footer: () => h('p', 'Closed on Sundays'), aside: () => h('p', 'Beside') }),
    ...calendarOptions({ natural: true }),
};
// The date picker's v-model is its value.
cases['date picker: x-model'] = { render: () => h(C.DatePicker, { modelValue: '' }), ...datePickerOptions() };
cases['date picker: wire:model'] = { render: () => h(C.DatePicker, { modelValue: '' }), ...datePickerOptions() };
cases['date picker: a range, x-model'] = { render: () => h(C.DatePicker, { range: true, modelValue: null }), ...datePickerOptions({ range: true }) };
cases['date picker: several, wire:model'] = { render: () => h(C.DatePicker, { multiple: true, modelValue: [] }), ...datePickerOptions({ multiple: true }) };
cases['date picker: a time, x-model'] = { render: () => h(C.DatePicker, { time: true, natural: true, modelValue: '' }), ...datePickerOptions({ time: true, natural: true }) };
cases['date picker: a time, wire:model'] = { render: () => h(C.DatePicker, { time: true, modelValue: '' }), ...datePickerOptions({ time: true }) };
// The recurrence editor's v-model is its value.
cases['recurrence: x-model'] = { render: () => h(C.Recurrence, { start: '2026-05-13', modelValue: '' }), ...recurrenceOptions() };
cases['recurrence: wire:model'] = { render: () => h(C.Recurrence, { start: '2026-05-13', modelValue: '' }), ...recurrenceOptions() };
cases['recurrence: optional, x-model'] = { render: () => h(C.Recurrence, { start: '2026-05-13', optional: true, modelValue: '' }), ...recurrenceOptions() };
// The kanban's x-model and wire:model are its v-model; the columns are drawn once mounted.
for (const name of ['kanban: x-model', 'kanban: wire:model']) cases[name] = { render: () => h(C.Kanban, { modelValue: [{ title: 'Now', cards: [] }] }), ...KANBAN_OPTIONS };
for (const name of ['kanban: wire:model, no columns', 'kanban: wire:model, its own cards, its moves called']) cases[name] = { render: () => h(C.Kanban, { modelValue: [] }), ...KANBAN_OPTIONS };

test('every fixture case has a Vue counterpart', () => {
    assert.deepEqual(Object.keys(cases).sort(), Object.keys(byName).filter((name) => !byName[name].component).sort());
});


const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

/** The cases PHP describes by props: built from the fixture entry. */
const COMPONENTS = { 'simple-table': C.SimpleTable, 'simple-table.head': C.SimpleTableHead, 'simple-table.body': C.SimpleTableBody, 'simple-table.row': C.SimpleTableRow, 'simple-table.heading': C.SimpleTableHeading, 'simple-table.cell': C.SimpleTableCell, alerts: C.Alert, callout: C.Callout, 'callout.heading': C.CalloutHeading, 'callout.link': C.CalloutLink, 'callout.text': C.CalloutText, error: C.ErrorMessage, 'empty-state': C.EmptyState, skeleton: C.Skeleton, progress: C.Progress, avatar: C.Avatar, 'avatar.group': C.AvatarGroup, 'icon-stack': C.IconStack, navbar: C.Navbar, 'navbar.item': C.NavbarItem, badge: C.Badge, heading: C.Heading, text: C.Text, description: C.Description, kbd: C.Kbd, link: C.Link, label: C.Label, field: C.Field, fieldset: C.Fieldset, divider: C.Divider, separator: C.Separator, spacer: C.Spacer, container: C.Container, section: C.Section, card: C.Card, box: C.Box, stack: C.Stack, grid: C.Grid, col: C.Col, form: C.Form, brand: C.Brand, bars: C.Bars, sparkline: C.Sparkline, 'file-diff': C.FileDiff, 'image-generation': C.ImageGeneration, 'thinking-state': C.ThinkingState, 'web-search': C.WebSearch, 'todo-list': C.TodoList, 'json-viewer': C.JsonViewer, 'activity-rings': C.ActivityRings, tree: C.Tree, 'number-field': C.NumberField, 'time-dial': C.TimeDial, 'rule-builder': C.RuleBuilder, 'date-reel': C.DateReel, 'mention-input': C.MentionInput, 'theme-switcher': C.ThemeSwitcher, orb: C.Orb, preloader: C.Preloader, 'signature-pad': C.SignaturePad, composer: C.Composer, 'image-gallery': C.ImageGallery, 'color-picker': C.ColorPicker, 'phone-input': C.PhoneInput, autocomplete: C.Autocomplete, 'autocomplete.option': C.AutocompleteOption, 'tags-input': C.TagsInput, calendar: C.Calendar, 'time-picker': C.TimePicker, 'time-picker.columns': C.TimePickerColumns, 'contribution-graph': C.ContributionGraph, tooltip: C.Tooltip, breadcrumbs: C.Breadcrumbs, 'breadcrumbs.item': C.BreadcrumbsItem, 'hover-card': C.HoverCard, 'hover-card.header': C.HoverCardHeader, 'hover-card.stats': C.HoverCardStats, 'hover-card.stat': C.HoverCardStat, 'hover-card.footer': C.HoverCardFooter, popup: C.Popup, popover: C.Popover, 'popover.trigger': C.PopoverTrigger, 'popover.overlay': C.PopoverOverlay, 'dropdown.item': C.DropdownItem, 'dropdown.group': C.DropdownGroup, 'dropdown.separator': C.DropdownSeparator, 'dropdown.submenu': C.DropdownSubmenu, 'context-menu.item': C.ContextMenuItem, 'context-menu.group': C.ContextMenuGroup, 'context-menu.separator': C.ContextMenuSeparator, input: C.Input, textarea: C.Textarea, checkbox: C.Checkbox, 'checkbox.group': C.CheckboxGroup, 'radio.group': C.RadioGroup, 'radio.item': C.RadioItem, switch: C.Switch, accordion: C.Accordion, 'accordion.item': C.AccordionItem, 'accordion.trigger': C.AccordionTrigger, 'accordion.content': C.AccordionContent, 'accordion.item.trigger': C.AccordionTrigger, 'accordion.item.content': C.AccordionContent, tabs: C.Tabs, 'tabs.list': C.TabsList, 'tabs.trigger': C.TabsTrigger, 'tabs.content': C.TabsContent, timeline: C.Timeline, 'timeline.item': C.TimelineItem, rating: C.Rating, otp: C.Otp, 'otp.input': C.OtpInput, 'otp.separator': C.OtpSeparator, navlist: C.Navlist, 'navlist.item': C.NavlistItem, 'navlist.group': C.NavlistGroup, 'navlist.label': C.NavlistLabel, 'navlist.separator': C.NavlistSeparator, button: C.Button, toast: C.ToastProvider, modal: C.Modal, 'modal.footer': C.ModalFooter, spinner: C.Spinner, 'date-picker': C.DatePicker, recurrence: C.Recurrence, select: C.Select, 'select.option': C.SelectOption, command: C.Command, flow: C.Flow, 'sideover.header': C.SideoverHeader, 'sideover.body': C.SideoverBody, 'sideover.footer': C.SideoverFooter, 'floating-window': C.FloatingWindow, 'floating-window.header': C.FloatingWindowHeader, 'floating-window.body': C.FloatingWindowBody, 'floating-window.footer': C.FloatingWindowFooter, 'floating-window-manager': C.FloatingWindowManagerProvider, 'modal-manager': C.ModalManagerProvider, 'sideover-manager': C.SideoverManagerProvider, editor: C.Editor, chart: C.Chart, map: C.Map, 'network-map': C.NetworkMap, dropzone: C.Dropzone, 'file-manager': C.FileManager, 'event-calendar': C.EventCalendar, 'time-grid': C.TimeGrid, kanban: C.Kanban, wizard: C.Wizard, 'wizard.steps': C.WizardSteps, 'wizard.step': C.WizardStep, 'wizard.navigation': C.WizardNavigation, filters: C.Filters, 'emoji-picker': C.EmojiPicker };
const icon = () => h('svg', null, [h('path')]);
const stand = icon;

for (const entry of described) {
    if (only && !only.test(entry.name)) continue;
    test(`markup: ${entry.name}`, async () => {
        const component = COMPONENTS[entry.component];
        assert.ok(component, `no Vue component for ${entry.component}`);
        const { props, options } = adapt(entry, icon);
        const children = Array.isArray(entry.slot) ? grow(entry.slot, (name, given, inner, key) => h(COMPONENTS[name], { ...given, key }, inner == null ? undefined : () => inner), icon) : entry.slot;
        const { host } = await render(() => h(component, props, children == null ? undefined : () => children));
        assert.ok(host.firstElementChild, 'Vue rendered nothing');
        record(entry.name, host, compare(bladeRoot(entry.html), host.firstElementChild, { ...options, teleported: portals(host) }));
        await cleanup();
    });
}

// The select's named slots and bindings.
for (const [name, build] of Object.entries(selectSlotCases(C, make, h, stand))) cases[name] = { render: () => build(), ...selectSlotOptions(name) };
// The menus' hand-written cases, built where the live states build them too.
for (const [name, build] of Object.entries(menuCases(C, h, stand))) cases[name] = { render: build, ...(name.startsWith('navlist') ? navlistOptions({ name, component: 'navlist', props: {} }) : {}) };
for (const [name, { build, options }] of Object.entries(fieldCases(C, h, stand))) cases[name] = { render: build, ...options };
// The app shell's, with the navigation list it holds.
// The toggles draw svg the views inline: compared path for path (the app cases hold
// navlist icons, drawn from the packages' icon set).
for (const [name, build] of Object.entries(shellCases(C, h, stand))) cases[name] = { render: build, ...navlistOptions({ name, component: 'navlist', props: {} }), ...(name.startsWith('layout: an app') ? {} : { svg: 'exact' }) };
// The float buttons, the resizable sidebar and the two documents' boxes, before their script fills them.
for (const [name, build] of Object.entries(cornerCases(C, h, stand))) cases[name] = { render: build, ...cornerOptions(name) };
// The action buttons, on a page with no $wire.
for (const [name, build] of Object.entries(actionCases(C, h, stand))) cases[name] = { render: build(() => undefined), ...actionOptions(name) };
// The button groups, on a page with no $wire.
for (const [name, build] of Object.entries(groupCases(C, h, stand))) cases[name] = { render: build(() => undefined), ...groupOptions(name) };

/** What a server draws of it. */
async function served(draw) {
    const host = document.createElement('div');
    host.innerHTML = await renderToString(createSSRApp({ render: draw }));

    return host;
}

for (const [name, options] of Object.entries(cases)) {
    if (options.live) continue;
    if (only && !only.test(name)) continue;
    test(`markup: ${name}`, async () => {
        const blade = bladeRoot(byName[name].html);
        const { host } = options.served ? { host: await served(options.render) } : await render(options.render);
        // `pick`: the part of what Vue draws that the case's Blade draws alone.
        const mine = options.pick ? host.querySelector(options.pick) : host.firstElementChild;
        assert.ok(mine, 'Vue rendered nothing');
        const pairs = compare(blade, mine, { ...options, teleported: portals(host) });
        // A case of several elements side by side: each with its own.
        for (let [there, here] = [blade, mine].map((el) => options.roots && el.nextElementSibling); there || here; [there, here] = [there, here].map((el) => el?.nextElementSibling)) {
            if (there?.localName === 'script') break;
            assert.ok(there && here, 'as many elements as Blade');
            compare(there, here, options);
        }
        if (name.startsWith('slider')) checkSlider(blade, mine, pairs);
        record(name, host, pairs);

        await cleanup();
    });
}

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors.map(String), []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);
