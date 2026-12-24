import { spotlightApp, spotlightTranscripts } from '../../../shared/test/spotlight.mjs';

import { servedTable } from '../../../shared/test/ssr.mjs';

/** The AI widgets (shared/test/ssr.mjs checkHydratedAi()): a render function. */
export function aiPage(C, h) {
    const { ThinkingState, WebSearch, TodoList } = C;
    const steps = ['Reading the question', 'Looking at the views', 'Writing the answer'];

    return () =>
        h('div', null, [
            h(ThinkingState, { id: 'think', reasoning: steps, revealed: 1 }),
            h(ThinkingState, { id: 'thought', reasoning: steps, done: true }),
            h(WebSearch, { id: 'search', query: 'neura', sources: [{ title: 'Neura', url: 'neura.dev', state: 'done' }] }),
            h(TodoList, { id: 'todo', items: ['Parse', 'Draft', 'Wire'], current: 1 }),
        ]);
}

/** The data widgets (shared/test/ssr.mjs checkHydratedData()): a render function. */
export function dataPage(C, h) {
    return () => h('div', null, [h(C.JsonViewer, { id: 'json', rootName: 'payload', data: { name: 'Neura', tags: ['ui', 'kit'], nested: { deep: true } } })]);
}

/** The activity rings (shared/test/ssr.mjs checkHydratedRings()): a render function. */
export function ringsPage(C, h) {
    const metrics = [{ id: 'move', label: 'Move', unit: 'kcal', goal: 400 }, { id: 'stand', label: 'Stand', unit: 'h', goal: 12 }];
    const days = [{ id: 'mon', label: 'Monday', short: 'M', values: { move: 100, stand: 3 } }, { id: 'tue', label: 'Tuesday', short: 'T', values: { move: 400, stand: 6 } }];
    return () => h('div', null, [h(C.ActivityRings, { id: 'rings', metrics, days })]);
}

/** The tree (shared/test/ssr.mjs checkHydratedTree()): a render function. */
export function treePage(C, h) {
    return () => h('div', null, [h(C.Tree, { id: 'files', items: [{ id: 'src', type: 'folder', name: 'src', children: [{ id: 'app', type: 'file', name: 'app.ts', icon: 'code' }] }, { id: 'readme', type: 'file', name: 'README.md' }], expandAll: true, selectable: true })]);
}

/** The number field (shared/test/ssr.mjs checkHydratedNumberField()): a render function. */
export function numberPage(C, h, onChange) {
    return () => h('div', null, [h(C.NumberField, { id: 'qty', label: 'Guests', defaultValue: 2, min: 1, max: 5, suffixOne: ' guest', suffixMany: ' guests', name: 'guests', onChange })]);
}

/** The mention input (shared/test/ssr.mjs checkHydratedMentionInput()): no id, its own made from useId(); a render function. */
export function mentionPage(C, h, onChange) {
    const people = [{ id: 'u1', name: 'Alice Martin' }, { id: 'u2', name: 'Bob Stone' }];
    return () => h('div', null, [h(C.MentionInput, { label: 'Comment', people, defaultValue: 'Hi @Alice Martin', mentions: [{ kind: 'person', id: 'u1', label: 'Alice Martin', start: 3, end: 16 }], name: 'note', 'onUpdate:modelValue': onChange })]);
}

/** The theme switchers (shared/test/ssr.mjs checkHydratedThemeSwitchers()): a render function. */
export function themePage(C, h) {
    return () => h('div', null, [h(C.ThemeSwitcher, { variant: 'stacked' }), h(C.ThemeSwitcher, { variant: 'inline' }), h(C.ThemeSwitcher, { variant: 'pullcord', noEntrance: true, embedded: true }), h(C.ThemeSwitcher)]);
}

/** The orbs, a button loading with one and the preloader (shared/test/ssr.mjs checkHydratedOrbs()): a render function. */
export function orbPage(C, h) {
    return () =>
        h('div', null, [
            h(C.Orb, { state: 'working' }),
            h(C.Orb, { variant: 'G3', pill: true, label: 'Searching' }),
            h(C.Button, { loading: true, loadingIndicator: 'orb' }, () => 'Save'),
            h(C.Preloader, { autoHide: false }),
        ]);
}

/** The signature pad, its field named, its value from the app (shared/test/ssr.mjs checkHydratedSignature()): a render function. */
export function signaturePage(C, h, onChange) {
    return () => h('div', null, [h(C.SignaturePad, { id: 'sig', name: 'signature', signer: 'Ada Lovelace', ink: 'blue', defaultValue: '<svg/>', 'onUpdate:modelValue': onChange })]);
}

/** The composer with the app's text (shared/test/ssr.mjs checkHydratedComposer()): a render function. */
export function composerPage(C, h, onComposerSubmit) {
    return () => h('div', null, [h(C.Composer, { id: 'ask', name: 'prompt', rows: 2, modelValue: 'Hello', onComposerSubmit }, { submit: () => h('button', { type: 'submit' }, 'Send') })]);
}

/** The composer with its own text (`defaultValue`), the app not holding it: a render function. */
export function composerDefaultPage(C, h, onComposerSubmit) {
    return () => h('div', null, [h(C.Composer, { id: 'ask', name: 'prompt', rows: 2, defaultValue: 'Hello', onComposerSubmit }, { submit: () => h('button', { type: 'submit' }, 'Send') })]);
}

/** The gallery's three pictures (shared/test/ssr.mjs checkHydratedGallery()): a render function. */
export function galleryPage(C, h) {
    return () => h('div', null, [h(C.ImageGallery, { images: [{ url: '/img/a.jpg', alt: 'A lake' }, { photo: '/img/b.jpg', caption: 'A hill', url: '/img/b-small.jpg' }, { src: '/img/c.jpg' }] })]);
}

/** The date reel (shared/test/ssr.mjs checkHydratedDateReel()): a render function. */
export function reelPage(C, h, onChange) {
    return () => h('div', null, [h(C.DateReel, { id: 'reel', today: '2026-12-20', defaultValue: '2026-12-24T18:30', paused: true, name: 'when', 'onUpdate:modelValue': onChange })]);
}

export function dialPage(C, h, onChange) {
    return () => h('div', null, [h(C.TimeDial, { id: 'dial', cities: [{ id: 'par', name: 'Paris', code: 'PAR', offset: 60 }, { id: 'nyc', name: 'New York', code: 'NYC', offset: -300 }], defaultValue: 720, name: 'at', 'onUpdate:modelValue': onChange })]);
}

/** The rule builder with no value (shared/test/ssr.mjs checkHydratedRuleBuilder()): a render function. */
export function rulesPage(C, h, onChange, defaultValue, model) {
    const fields = [
        { key: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
        { key: 'title', label: 'Title', type: 'text' },
    ];
    return () => h('div', null, [h(C.RuleBuilder, { id: 'rules', fields, actions: [{ key: 'notify', label: 'Notify' }], name: 'rules', defaultValue, modelValue: model?.value, 'onUpdate:modelValue': onChange })]);
}

/** A color picker with a v-model and a phone input with its number to start with (shared/test/ssr.mjs): render functions. */
export function colorPage(C, h) {
    return () => h('div', null, [h(C.ColorPicker, { name: 'tint', modelValue: 'red-500' })]);
}
export function phonePage(C, h) {
    return () => h('div', null, [h(C.PhoneInput, { name: 'phone', defaultValue: '+33612345678' })]);
}
/** An autocomplete with its value and a tags input with its tags (shared/test/ssr.mjs checkHydratedAutocomplete()). */
export function autocompletePage(C, h) {
    const cities = () => [['par', 'Paris'], ['lyo', 'Lyon'], ['mar', 'Marseille']].map(([value, label]) => h(C.AutocompleteOption, { value, label }));
    return () => h('div', null, [h(C.Autocomplete, { id: 'town', name: 'city', defaultValue: 'lyo' }, cities), h(C.TagsInput, { id: 'labels', defaultValue: ['vue', 'react'], maxTags: 3 })]);
}

/** A day, a range with a preset, and several days (shared/test/ssr.mjs checkHydratedCalendar()). */
export function calendarPage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.Calendar, { id: 'day', name: 'day', defaultValue: '2026-05-06', natural: true, 'onUpdate:modelValue': heard }),
            h(C.Calendar, { id: 'stay', name: 'stay', range: true, presets: { June: ['2026-06-01', '2026-06-30'] }, defaultValue: { start: '2026-05-08', end: '2026-05-20' } }),
            h(C.Calendar, { id: 'days', name: 'days', multiple: true, captionLayout: 'dropdown', defaultValue: ['2026-05-04', '2026-05-29'] }),
        ]);
}

/** A time picker with its time and the columns with theirs (shared/test/ssr.mjs checkHydratedTimePicker()). */
export function timePage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.TimePicker, { id: 'when', name: 'meet', defaultValue: '09:30', 'onUpdate:modelValue': heard }),
            h(C.TimePickerColumns, { id: 'hours', defaultValue: '14:00', 'onUpdate:modelValue': heard }),
            h(C.TimePicker, { id: 'shift', name: 'shift', range: true, defaultValue: { start: '09:00', end: '18:00' } }),
            h(C.TimePicker, { id: 'alarms', name: 'alarms', multiple: true, defaultValue: ['08:00', '20:15'] }),
        ]);
}

/** A day, a range, and a day with its time (shared/test/ssr.mjs checkHydratedDatePicker()). */
export function datePage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.DatePicker, { id: 'due', name: 'due', defaultValue: '2026-05-06', 'onUpdate:modelValue': heard }),
            h(C.DatePicker, { id: 'stay', name: 'stay', range: true, defaultValue: { start: '2026-05-08', end: '2026-05-20' } }),
            h(C.DatePicker, { id: 'at', name: 'at', time: true, natural: true, defaultValue: '2026-05-06T14:30' }),
        ]);
}

/** A rule, and none (shared/test/ssr.mjs checkHydratedRecurrence()). */
export function recurrencePage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.Recurrence, { id: 'repeat', name: 'repeat', start: '2026-05-13', defaultValue: 'FREQ=MONTHLY;BYDAY=1MO;BYHOUR=9;BYMINUTE=0', 'onUpdate:modelValue': heard }),
            h(C.Recurrence, { id: 'maybe', start: '2026-05-13', optional: true }),
        ]);
}

/** A select with its value, and one of several with a search (shared/test/ssr.mjs checkHydratedSelect()). */
export function selectPage(C, h) {
    const options = () => [['uk', 'United Kingdom'], ['fr', 'France'], ['de', 'Germany']].map(([value, label]) => h(C.SelectOption, { value, label }));
    return () => h('div', null, [h(C.Select, { id: 'country', name: 'country', placeholder: 'Pick', defaultValue: 'fr' }, options), h(C.Select, { id: 'countries', name: 'countries', multiple: true, searchable: true, defaultValue: ['uk', 'de'] }, options)]);
}

/** A command palette (shared/test/ssr.mjs checkHydratedCommand()). */
export function commandPage(C, h, heard = () => {}) {
    const commands = [{ id: 'home', name: 'Home', description: 'The first page' }, { id: 'settings', name: 'Settings', shortcut: 'Ctrl+S' }];
    // The second is made of its parts, its items the app's own.
    const items = () => ['One', 'Two'].map((name) => h(C.CommandItem, { key: name, name, onSelect: () => heard(name) }));
    return () =>
        h('div', null, [
            h(C.Command, { id: 'palette', commands, onSelect: (command) => heard(command.id) }),
            h(C.Command, { id: 'composed', shortcuts: ['j'] }, () => [h(C.CommandInput), h(C.CommandItems, null, items)]),
        ]);
}

/** A flow of two nodes with an icon, and an empty one (shared/test/ssr.mjs checkHydratedFlow()). */
export function flowPage(C, h, heard = () => {}) {
    const steps = { nodes: [{ id: 'a', data: { label: 'Mail', icon: 'mail' } }, { id: 'b', data: { label: 'Sort' } }], edges: [{ id: 'ab', source: 'a', target: 'b' }] };

    return () => h('div', null, [h(C.Flow, { id: 'steps', defaultValue: steps, icons: { mail: h('svg', { viewBox: '0 0 24 24' }, [h('path', { d: 'M3 6h18' })]) }, onNodeSelect: heard }), h(C.Flow, { id: 'none' })]);
}

/** A modal and a sideover opened by name (shared/test/ssr.mjs checkHydratedManagers()). */
export function managersPage(C, h) {
    const Invoice = { props: ['id'], render() { return h('div', null, [h(C.ModalHeader, null, () => `Order ${this.id}`)]); } };
    const Side = { props: ['id'], render() { return h('div', null, [h(C.SideoverHeader, null, () => `Order ${this.id}`)]); } };
    const Buttons = {
        setup() {
            const modals = C.useModalManager();
            const sideovers = C.useSideoverManager();
            return () => h('div', null, [h('button', { onClick: () => modals.open('invoice', { id: 12 }) }, 'Modal'), h('button', { onClick: () => sideovers.open(Side, { id: 12 }) }, 'Sideover')]);
        },
    };
    return () => h('div', { id: 'managers' }, [h(C.ModalManagerProvider, { components: { invoice: Invoice } }, () => h(C.SideoverManagerProvider, null, () => h(Buttons)))]);
}

/** A spotlight, its commands, search and AI (shared/test/ssr.mjs checkHydratedSpotlight()). */
export function spotlightPage(C, h) {
    const Find = {
        setup() {
            const spotlight = C.useSpotlight();
            return () => h('button', { onClick: () => spotlight.open() }, 'Find');
        },
    };
    return () => h('div', { id: 'spotlight' }, [h(C.SpotlightProvider, spotlightApp(spotlightTranscripts()), () => h(Find))]);
}

/** A document in a form, and a read-only one in JSON (shared/test/ssr.mjs checkHydratedEditor()). */
export function editorPage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.Editor, { id: 'story', name: 'story', defaultValue: '<p>Hello world.</p><p onclick="x()">Then <img src="x" onerror="x()"></p>', header: 'A story', debounce: 10, 'onUpdate:modelValue': heard }),
            h(C.Editor, { id: 'plan', name: 'plan', mode: 'json', disabled: true, defaultValue: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Later' }] }] } }),
        ]);
}

/** Two charts (shared/test/ssr.mjs checkHydratedChart()), each with its ref: a render function. */
export function chartPage(C, h, refs = []) {
    const data = { labels: ['A', 'B'], datasets: [{ label: 'Sales', data: [1, 2] }] };
    return () => h('div', null, [h(C.Chart, { data, ref: refs[0] }), h(C.Chart, { type: 'bar', variant: 'minimal', data, ref: refs[1] })]);
}

/** A map of data in hand, with a division to go back from (shared/test/ssr.mjs checkHydratedMap()): a render function. */
const MAP = {
    land: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { ISO_A2: 'FR', NAME: 'France' }, geometry: { type: 'Polygon', coordinates: [[[0, 40], [10, 40], [10, 50], [0, 40]]] } }] },
    lakes: false, height: '320px', country: 'fr', cities: false, divisions: null, highlight: 'orange', mapStyles: ['standard', 'dots'], values: { FR: 3 }, markers: [{ lat: 45, lng: 5, label: 'Office' }],
};
export function mapPage(C, h) {
    return () => h('div', null, [h(C.Map, { ...MAP, divisions: 'states', drillDown: 'adm2', divisionsUrl: '/divisions.json' })]);
}

/** A table with its rows, sorted and ticked, and one that loads its own (shared/test/ssr.mjs checkHydratedTable()). */
export const tablePage = (C, h, messages, { heard, load = async () => {} } = {}) => {
    const given = servedTable(h('svg', null, [h('path')]), heard);
    return () => h('div', null, [h(C.NeuraKitProvider, { locale: 'fr', messages }, () => [h(C.Table, given), h(C.Table, { load })])]);
};

/** A month of events, and a week beside a small month (shared/test/ssr.mjs checkHydratedEventCalendar()). */
export function eventCalendarPage(C, h, heard = () => {}) {
    const events = [{ id: 1, title: 'Standup', start: '2026-05-13 09:00', end: '2026-05-13 09:30' }];
    return () =>
        h('div', null, [
            h(C.EventCalendar, { id: 'team', defaultDate: '2026-05-13', events, onRangeChange: heard }),
            h(C.EventCalendar, { id: 'mine', defaultDate: '2026-05-13', defaultView: 'week', showMiniCalendar: true }),
        ]);
}

/** A week of slots in a form, and two rooms by the quarter hour (shared/test/ssr.mjs checkHydratedTimeGrid()). */
export function timeGridPage(C, h, heard = () => {}) {
    return () =>
        h('div', null, [
            h(C.TimeGrid, { id: 'open', name: 'open', start: 8, end: 18, defaultValue: [{ day: 'mon', start: '08:00', end: '10:00' }], onChange: heard }),
            h(C.TimeGrid, { id: 'rooms', days: { a: 'A', b: 'B' }, step: 15, levels: { x: 'X', y: 'Y' } }),
        ]);
}

/** Two filters, their ids made by the bar (shared/test/ssr.mjs checkHydratedFilters()). */
export function filtersPage(C, h, heard = () => {}) {
    const fields = [
        { key: 'status', label: 'Status', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
        { key: 'title', label: 'Title', type: 'text' },
    ];
    return () => h('div', null, [h(C.Filters, { id: 'bar', name: 'filters', fields, defaultValue: [{ field: 'status', values: ['open'] }, { field: 'title', values: ['a'] }], 'onUpdate:modelValue': heard })]);
}

/** An emoji picker with its text (shared/test/ssr.mjs checkHydratedEmojis()). */
export function emojiPage(C, h, heard = () => {}) {
    return () => h('div', null, [h(C.EmojiPicker, { id: 'face', name: 'message', defaultValue: 'Hello', 'onUpdate:modelValue': heard })]);
}
