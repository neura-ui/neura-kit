import { OVERLAY, byName, fixture, styleMap } from './markup.mjs';
import { selectCase } from './selects.mjs';
import { commandCase } from './commands.mjs';
import { KANBAN_OPTIONS } from './kanban.mjs';
import { WIZARD_OPTIONS, wizardProps } from './wizard.mjs';

/**
 * The fixture cases given as a component, its props and its slot
 * (MarkupFixturesTest::described()): React and Vue build theirs from the same entry, so a
 * case is written once, in PHP.
 */
export const described = fixture.filter((entry) => entry.component);

/** The dropzone's: its hint's id, at random in the view. */
export const DROPZONE_OPTIONS = { ids: /nk-dz-[\w-]+(?=-hint)/g };
/** The file manager's: its symbols' id, at random in the view, and what its templates draw (left to the live states). */
export const FILE_MANAGER_OPTIONS = {
    svg: 'exact',
    // x-model's: Blade's fields have no value before Alpine runs.
    restOnly: ['value'],
    ids: /nk-fm-\w+(?=-(?:folder|photo|film|musical-note|document|table-cells|archive-box|code-bracket)\b)/g,
    xFor: 'nav > ol > li, [data-fm-filters] > button + button, [data-entry], [role=tree] > li, [data-fm-move-picker] li + li, [data-slot=file-manager-menu] > div, aside [data-kind], aside .py-8, [data-fm-preview] > div, [data-fm-uploads] li',
};
/** The composer's: its height, which resize() writes once its script runs. */
export const COMPOSER_OPTIONS = { ownStyle: ['height'] };
/** The gallery's: what its x-for draws. */
export const GALLERY_OPTIONS = { xFor: 'li' };

/**
 * The color picker's: its swatches, what its x-for draws; the value its field and its hidden
 * input hold from the start (Blade's script writes the field once it runs, the hidden input
 * not until a change). `attributes`: the app's, which reach its root where Blade drops them.
 */
export function colorPickerOptions(attributes = []) {
    const options = { xFor: '.grid-cols-6 > button', restOnly: ['value'] };
    return attributes.length ? { ...options, ownAt: { root: attributes } } : options;
}

/** The autocomplete's: its list, its templates'; its hidden input's value, its script's. */
export function autocompleteOptions(props = {}) {
    return { xFor: '[role=listbox], .px-4.py-8', restOnly: ['value'], ...(props.invalid ? { ownOnly: ['aria-invalid'] } : {}) };
}

/** A tags input's `value` is where it starts. */
export function startingTags({ value, ...props }) {
    return value === undefined ? props : { ...props, defaultValue: value };
}

/** The tags input's: its field's text (x-model), and its id, Alpine's $id there and React's or Vue's here. */
export const TAGS_OPTIONS = { restOnly: ['value'], ids: /tags-input-[\w-]+/g };
/** With starting tags: their list, the template's. */
const STARTING_TAGS_OPTIONS = { ...TAGS_OPTIONS, xFor: '.flex-wrap' };

/**
 * The time picker's rows (and with `multiple` its hidden inputs) and the columns' options and
 * AM / PM list are Alpine's (x-for, x-if): the live states (tests/fixtures/time-picker-states.json).
 * The view drops the app's class; the packages keep it.
 */
/**
 * The button view writes aria-disabled="true" for any `:disabled`, false included: the
 * packages' Add and Remove buttons say "false" when they are not disabled.
 */
export const enabledButtons = (name, value) => (name === 'aria-disabled' ? 'false' : value);
export const TIME_PICKER_OPTIONS = { xFor: '[data-slot=time-picker-row], div[hidden], [role=option], [role=listbox]:nth-child(3)', bladeFix: enabledButtons };
export function timePickerOptions(props = {}) {
    const { bladeFix, ...options } = TIME_PICKER_OPTIONS;
    return { ...options, ...(props.disabled ? {} : { bladeFix }), ...(props.class ? { expect: { root: { class: `w-full ${props.class}` } } } : {}) };
}

/**
 * The calendar's months, its presets and what its plain words field answers are Alpine's
 * (x-for, x-if), as its hidden inputs with `multiple`, which the packages write from the start:
 * the live states (tests/fixtures/calendar-states.json). Its months are shown once mounted,
 * where Blade hides them until Alpine runs. A button Alpine disables (x-bind:disabled) says so
 * in the packages (Blade's aria-disabled stays "false").
 */
export const saysDisabled = (name, value, el) => (name === 'aria-disabled' ? String(el.disabled) : value);
export function calendarOptions(props = {}) {
    const inputs = props.name && !props.multiple ? (props.range ? 2 : 1) : 0;
    const frame = `root > div.bg-surface-raised[${inputs}]`;
    return {
        xFor: 'input[type=hidden], button.whitespace-nowrap, .w-fit.gap-3',
        restOnly: ['value'],
        bladeFix: saysDisabled,
        restExpect: { [`${frame} > div[${props.natural ? 2 : 1}]`]: { style: null } },
    };
}

/**
 * The date picker's: its calendar's and its columns', shut under its field. Without `time` the
 * view names its calendar's hidden inputs after its own x-model, `value`, whatever its `name`
 * and without one too: the packages name them after `name`, and draw none without it. The view
 * drops the app's class; the packages keep it.
 */
export function datePickerFixes(props = {}) {
    const time = props.time && !props.range && !props.multiple;
    return {
        bladeFix: (name, value, el) => (name === 'name' && !time && props.name ? value.replace(/^value(?=\[|$)/, props.name) : saysDisabled(name, value, el)),
        ...(time || props.name ? {} : { bladeDrops: 'input[type=hidden][name^=value]' }),
        ...(props.class ? { expect: { root: { class: `w-full relative ${props.class}` } } } : {}),
    };
}
export function datePickerOptions(props = {}) {
    const time = props.time && !props.range && !props.multiple;
    const inputs = props.name && !time && !props.multiple ? (props.range ? 2 : 1) : 0;
    const frame = `root > div.nk-menu-motion[${time && props.name ? 2 : 1}] > div.select-none[0] > div.bg-surface-raised[${inputs}]`;
    return {
        xFor: 'input[type=hidden], .w-fit.gap-3, [role=option], [role=listbox]:nth-child(3)',
        restOnly: ['value'],
        restExpect: { [`${frame} > div[${props.natural ? 2 : 1}]`]: { style: null } },
        ...datePickerFixes(props),
    };
}

/**
 * The recurrence editor's: its pickers', shut, and the ids its labels are tied by. Its end date's
 * picker posts a field named `value` in the view only (the date picker's fault).
 */
export const RECURRENCE_FIXES = { ids: /nk-recurrence-\w+(?=-(?:hint|repeat|days|ends)$)/g, bladeDrops: '.nk-recurrence-until input[type=hidden]', bladeFix: (name, value, el) => saysDisabled(name, value, el) };
export function recurrenceOptions(props = {}) {
    const offered = props.frequencies ?? ['weekly', 'monthly', 'yearly'];
    const rows = props.natural === false ? 1 : 2;
    const ends = 1 + ['weekly', 'monthly', 'yearly'].filter((frequency) => offered.includes(frequency)).length + (props.time === false ? 0 : 1);
    const until = `root > div.nk-recurrence-body[0] > div.nk-recurrence-editor[0] > div.nk-recurrence-rows[${rows}] > div.nk-recurrence-row[${ends}] > div.nk-recurrence-options[1] > div.nk-recurrence-inline[1] > div.nk-recurrence-picker[1] > div.w-full[0]`;

    return {
        xFor: '[data-slot=time-picker-row], .w-fit.gap-3, .nk-recurrence-dates > li',
        restOnly: ['value'],
        restExpect: { [`${until} > div.nk-menu-motion[1] > div.select-none[0] > div.bg-surface-raised[0] > div[1]`]: { style: null } },
        ...RECURRENCE_FIXES,
        // Blade writes false and binds the rest: which ones are pressed is the live states' to say.
        bladeFix: (name, value, el) => (name === 'aria-pressed' ? el.getAttribute(name) : saysDisabled(name, value, el)),
    };
}

/** The flow's props: its diagram is where it starts, its icons (by name in Blade) a map of the app's. */
export function flowProps(entry, props, icon) {
    const { nodes, edges, icons: _names, style, ...rest } = props;
    const named = [...entry.html.matchAll(/data-flow-icon="([^"]+)"/g)].map(([, name]) => [name, icon(name)]);
    const styles = Object.entries(styleMap(style)).map(([name, value]) => [name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()), value]);

    return { ...rest, ...(style ? { style: Object.fromEntries(styles) } : {}), ...(nodes ? { defaultValue: { nodes, edges } } : {}), icons: Object.fromEntries(named) };
}

/**
 * The flow's canvas pattern and its toolbar's corner, classes the view binds by name
 * (:class="background"), are drawn from the start. An icon of the kit's own set brings its
 * classes (`nk-icon size-5`), the app's none: the CSS sizes both. The app's `style` adds to the
 * flow's height, where Blade writes a second style attribute, which the browser drops.
 */
function flowCase(entry, props, icon) {
    const corner = props.toolbarClasses ?? 'bottom left';
    const kitIcons = [...entry.html.matchAll(/data-flow-icon="[^"]+">\s*<svg([^>]*)>/g)].map(([, attributes]) => attributes.includes('class="nk-icon'));

    return {
        props: flowProps(entry, props, icon),
        options: {
            svg: 'exact',
            ids: /flow-arrow-[0-9a-f]{8}/g,
            xFor: '.flow-node, .flow-map-node',
            drawnInto: 'svg.flow-edges > g',
            ...(props.style ? { expect: { root: { style: `height: ${props.height}; min-height: 200px; ${props.style}` } } } : {}),
            restExpect: {
                'root > div.flow-canvas[0]': { class: `flow-canvas ${props.backgroundClasses ?? 'dots'}` },
                'root > div.flow-tools[3]': { class: `flow-tools ${corner.includes('top') ? 'is-top' : 'is-bottom'} ${corner.includes('right') ? 'is-right' : 'is-left'}` },
                ...Object.fromEntries(kitIcons.flatMap((own, index) => (own ? [[`root > div[1] > span[${index}] > svg.nk-icon[0]`, { class: null }]] : []))),
            },
        },
    };
}

/**
 * The editor's x-for and x-if parts (the ruler's marks, the characters, the lists of the menus
 * and panels) are the live states' (tests/fixtures/editor-states.json); its ids start with its
 * name or its own id, so two on a page are told apart. The app's class is kept (Blade drops it).
 */
export function editorOptions(props = {}, html = '') {
    return {
        svg: 'exact',
        restOnly: ['value'],
        // The document, written in its pages by the script once in the page, as it numbers them.
        drawnInto: '.nk-page-header, .nk-page-body, .nk-page-footer',
        ownStyle: ['--nk-page-number'],
        ownOnly: ['data-nk-empty'],
        expect: editorSizes(html),
        xFor: [
            '.nk-ruler-tick, .nk-image-crop-bar, .nk-image-tools, .nk-comment-person, article[data-review], .nk-chars-key, .nk-history-list > div, .nk-slash > div, .nk-table-menu-note > span',
            // The outline and its "nothing yet", the styles, fonts and sizes.
            '.nk-native-menubar > .nk-editor-menu > :is(p, button), .nk-native-toolbar .nk-editor-menu-item, .nk-native-toolbar .max-h-64 > button',
        ].join(', '),
        ids: /^nk-?[\w-]*-(?=(link|alt|chip-date)$)/,
        ...(props.class ? { bladeFix: (name, value, el) => (name === 'class' && el.hasAttribute('data-nk-editor') ? `${value} ${props.class}` : value) } : {}),
    };
}

/**
 * The dialogs' widths, min(100% - 2rem, …), and a color-mix() background, which happy-dom drops
 * from a style: where they are, for compare() to expect the rest of it. The server's HTML holds them
 * (checkServerEditor, ssr.mjs), and Chromium.
 */
export function editorSizes(html) {
    const host = document.createElement('div');
    host.innerHTML = html;
    const paths = {};
    const walk = (el, path) => {
        const style = el.getAttribute('style') ?? '';
        if (/min\(|color-mix\(/.test(style)) paths[path] = { style: style.split(';').filter((one) => one.trim() && !/min\(|color-mix\(/.test(one)).join(';') || null };
        [...el.children].filter((child) => child.tagName !== 'TEMPLATE').forEach((child, index) => {
            const name = typeof child.className === 'string' && child.className ? `.${child.className.split(/\s+/)[0]}` : '';
            walk(child, `${path} > ${child.tagName.toLowerCase()}${name}[${index}]`);
        });
    };
    if (host.firstElementChild) walk(host.firstElementChild, 'root');

    return paths;
}

/**
 * The event calendar's: what its x-for and x-if draw, and its small month's (calendarOptions());
 * the small month's frame, whose skeleton gives way once the days are drawn.
 */
export const EVENT_CALENDAR_OPTIONS = {
    xFor: `${calendarOptions().xFor}, .text-center.font-medium, .py-16, .grid-rows-6 > div, button.flex-col, .flex-col.p-1, .shrink-0 > .relative, .absolute > .border-b, .relative.flex-1, .space-y-1 > div`,
    restExpect: { 'root > div.flex[1] > div.hidden[0] > div.flex[0] > div.select-none[0] > div.bg-surface-raised[0] > div[1]': { style: null } },
};

/**
 * The time grid's: its hidden inputs are its template's (x-for), and its script paints the first
 * cell of the cases with a value and hatches the cells of the hours blocked. The rest of what it
 * draws is left to the live states (tests/fixtures/time-grid-states.json).
 */
function timeGrid(props) {
    const { value, ...rest } = props;
    const bar = props.readonly || props.disabled === true ? 0 : 1;
    const cell = (day, hour) => `root > div.flex[0] > div.nk-time-grid-frame[${bar}] > div.nk-time-grid-cells[0] > div.contents[${props.days.indexOf(day) + 1}] > div[${hour - props.start + 1}]`;
    const options = { xFor: 'input[type=hidden]' };
    if (value) {
        const [{ day, start }] = value;
        const painted = cell(day, parseInt(start, 10));

        return { props: { ...rest, defaultValue: value }, options: { ...options, restExpect: { [painted]: { 'data-state': 'full', 'aria-selected': 'true' } }, ownAt: { [painted]: ['style'] } } };
    }
    if (!Array.isArray(props.disabled)) return { props, options };
    const blocked = props.disabled.flatMap(({ day, start, end }) => {
        const first = parseInt(start, 10);

        return Array.from({ length: parseInt(end, 10) - first }, (_, index) => cell(day, first + index));
    });

    return { props, options: { ...options, ownAt: Object.fromEntries(blocked.map((path) => [path, ['data-blocked']])) } };
}

/** The default country's example number: the phone field's placeholder once its script runs. */
const PHONE_EXAMPLES = { US: '(201) 555-0123', FR: '6 12 34 56 78', BE: '470 12 34 56', GB: '7911 123456' };

/**
 * The phone input's: its countries, what its x-if and x-for draw; the number its field holds
 * from the start; its placeholder, the default country's example (or `placeholder`, which
 * Blade's script replaces).
 */
export function phoneInputOptions(props = {}) {
    const country = props.excludeCountries?.includes(props.defaultCountry ?? 'US') ? null : (props.defaultCountry ?? 'US');
    const field = `root > div.isolate[${props.name ? 1 : 0}] > input.z-10[1]`;
    const placeholder = props.placeholder ?? (country ? PHONE_EXAMPLES[country] : '');
    return { xFor: '.overflow-y-auto > button, .overflow-y-auto > div:not([class])', restOnly: ['value'], restExpect: { [field]: { placeholder } } };
}

/**
 * The props a package component takes for an entry, and what the comparison allows. An icon
 * is a Heroicon name in Blade; the packages take any icon, sized by the button, and the
 * walker compares an icon on its class: `icon(name)` draws a stand-in. A modal renders in
 * place (`inline`) and adds what the overlays add.
 */
export function adapt(entry, icon) {
    const made = adapted(entry, icon);
    // A canvas orb (alone, in a preloader, in a button) is sized by its script once it runs:
    // its width and height, an 80px stage at the screen's pixel ratio.
    if (['orb', 'preloader', 'button'].includes(entry.component)) {
        const options = made.options ?? {};
        made.options = { ...options, ownOnSlot: { ...options.ownOnSlot, orb: [...(options.ownOnSlot?.orb ?? []), 'width', 'height'] } };
    }
    return made;
}

function adapted(entry, icon) {
    const props = { ...entry.props };
    // The rating's icon is one of its own (star, heart, circle), by name.
    if (entry.component !== 'rating') for (const key of ['icon', 'iconAfter']) if (typeof props[key] === 'string') props[key] = icon(props[key]);
    if (entry.component === 'modal') return { props: { ...props, inline: true }, options: OVERLAY };
    if (entry.component === 'button') return button(entry, props);
    if (entry.component === 'badge' || entry.component === 'dropdown.item') return { props, options: abstractLink(props, []) };
    if (entry.component === 'input') return input(entry, props, icon);
    if (entry.component === 'checkbox' || entry.component === 'checkbox.group') return { props: startsChecked(props), options: checkboxOptions(entry.component, props) };
    if (entry.component === 'radio.group') return { props, options: RADIO };
    if (entry.component === 'switch') return switchCase(props, icon);
    if (entry.component === 'accordion' || entry.component === 'accordion.item') return { props, options: accordionOptions(entry) };
    if (entry.component === 'tabs') return { props, options: tabsOptions(entry) };
    if (entry.component === 'timeline') return { props, options: timelineOptions(props) };
    if (entry.component.startsWith('navlist')) return { props: navlistProps(entry.component, props), options: navlistOptions(entry) };
    // The signature pad's strokes, glides and live text are its script's: left to the live states
    // (tests/fixtures/signature-states.json). The glides are placed once drawn, as the script does.
    if (entry.component === 'signature-pad') return { props, options: { svg: 'exact', ids: /nk-sign-[0-9a-f]{8}/g, ownStyle: ['transform', 'width', 'height'] } };
    // The composer's height is its script's, once it runs; the hint shows once there is text.
    if (entry.component === 'composer') return { props, options: COMPOSER_OPTIONS };
    // The gallery's pictures are its template's (x-for), its viewer teleported: the live states
    // (tests/fixtures/gallery-states.json) draw them.
    if (entry.component === 'image-gallery') return { props, options: GALLERY_OPTIONS };
    // The color picker's swatches are its template's (x-for), what it shows its script's: the
    // live states (tests/fixtures/color-states.json). Its value is where it starts.
    if (entry.component === 'color-picker') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        if (typeof props.leftIcon === 'string') props.leftIcon = icon(props.leftIcon);
        const { class: _class, ...rest } = entry.props;
        return { props, options: colorPickerOptions(Object.keys(rest).filter((key) => ['id'].includes(key) || key.startsWith('data-'))) };
    }
    // The phone input's countries are its templates' (x-if, x-for), its flag and dial code its
    // script's: the live states (tests/fixtures/phone-states.json).
    if (entry.component === 'phone-input') return { props, options: phoneInputOptions(entry.props) };
    // The autocomplete's list is its templates' (x-if, x-for), its hidden input's value and its
    // field's text its script's: the live states (tests/fixtures/autocomplete-states.json). Its
    // field is <neura::input>'s.
    if (entry.component === 'autocomplete') {
        for (const key of ['leftIcon', 'rightIcon']) if (typeof props[key] === 'string') props[key] = icon(props[key]);
        return { props, options: autocompleteOptions(props) };
    }
    // The tags input's tags and suggestions are its templates' (x-if, x-for), its field's id and
    // words its bindings': the live states (tests/fixtures/tags-states.json).
    if (entry.component === 'tags-input') return { props: startingTags(props), options: props.value === undefined ? TAGS_OPTIONS : STARTING_TAGS_OPTIONS };
    // The time picker's value is where it starts; its rows are drawn from it once mounted.
    if (entry.component === 'time-picker') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: timePickerOptions(props) };
    }
    // The calendar's value is where it starts; its months are drawn from it once mounted.
    if (entry.component === 'calendar') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: calendarOptions(props) };
    }
    // The date picker's value is where it starts; its field and its months say it once mounted.
    if (entry.component === 'date-picker') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: datePickerOptions(props) };
    }
    // The recurrence editor's value is where it starts; what the rule says is drawn once mounted.
    if (entry.component === 'recurrence') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        // React takes no style written as a string; both take an object.
        if (typeof props.style === 'string') props.style = styleMap(props.style);
        return { props, options: recurrenceOptions(props) };
    }
    // The flow's nodes and its map are its templates' (x-for), its connections its script's: the live
    // states (tests/fixtures/flow-states.json).
    if (entry.component === 'flow') return flowCase(entry, props, icon);
    // The editor's document is where it starts; its lists and its pages are drawn from it once mounted.
    if (entry.component === 'editor') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: editorOptions(props, entry.html) };
    }
    // The dropzone's files, refusals and bar are its script's: the live states
    // (tests/fixtures/dropzone-states.json). An address to send to is the packages' `upload`.
    if (entry.component === 'dropzone') {
        if (typeof props.icon === 'string') props.icon = icon(props.icon);
        delete props.uploadUrl;
        return { props, options: DROPZONE_OPTIONS };
    }
    if (entry.component === 'file-manager') return { props, options: FILE_MANAGER_OPTIONS };
    // The event calendar's days, hours and events are its templates' (x-for, x-if): left to the
    // live states (tests/fixtures/event-calendar-states.json).
    if (entry.component === 'event-calendar') return { props, options: EVENT_CALENDAR_OPTIONS };
    if (entry.component === 'time-grid') return timeGrid(props);
    if (entry.component === 'time-picker.columns') return { props, options: TIME_PICKER_OPTIONS };
    // The select's label, chips and options' state are its script's: the live states
    // (tests/fixtures/select-states.json). Its value is where it starts.
    if (entry.component === 'select') return selectCase(entry, icon);
    // The palette's rows are its template's: the live states (tests/fixtures/command-states.json).
    if (entry.component === 'command') return commandCase(entry, icon);
    if (entry.component.startsWith('wizard')) return { props: wizardProps(props, icon), options: WIZARD_OPTIONS };
    // The kanban's columns are where it starts; they are drawn from them once mounted.
    if (entry.component === 'kanban') {
        if ('columns' in props) {
            props.defaultValue = props.columns;
            delete props.columns;
        }
        // Blade names the server's method; the packages take a function.
        if ('onCardClick' in props) props.onCardClick = () => {};
        return { props, options: KANBAN_OPTIONS };
    }
    // The filters' chips are their template's (x-for): the live states (tests/fixtures/filters-states.json).
    // Its value is where they start.
    if (entry.component === 'filters') return filtersCase(props, icon);
    if (entry.component === 'emoji-picker') return emojiCase(props);
    // The time dial's cities are its templates' (x-for): left to the live states (tests/fixtures/form-states.json).
    if (entry.component === 'time-dial') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: { svg: 'exact', xFor: '.nk-dial-pin, .nk-dial-list > li' } };
    }
    // The date reel's reels are its script's, built in the stage, and its quick picks its
    // template's (x-for): left to the live states (tests/fixtures/reel-states.json).
    if (entry.component === 'date-reel') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        // What the script writes once it runs: the stage's role and name, the hidden input's value.
        const ownAt = { 'root > div.nk-reel-stage[2]': ['role', 'aria-label'], 'root > input[4]': ['value'] };
        return { props, options: { xFor: '.nk-reel-chip', drawnInto: '.nk-reel-stage', ownAt } };
    }
    // The mention input's suggestions are its template's (x-for): left to the live states
    // (tests/fixtures/mention-states.json). The script fills the mirror with the text and its tokens.
    if (entry.component === 'mention-input') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        // The script sizes the field once it runs: its height, and whether it scrolls.
        return { props, options: { drawnInto: '.nk-mention-mirror', ids: /nk-mention-[0-9a-f]{8}/g, ownStyle: ['height', 'overflow-y'] } };
    }
    // The theme switcher: what it marks is the page's theme, left to the live states
    // (tests/fixtures/theme-states.json); here the page is not read yet (unreadTheme()).
    if (entry.component === 'theme-switcher') return themeSwitcherCase(entry, props, icon);
    // The rule builder's rows are its templates' (x-for): left to the live states (tests/fixtures/rule-states.json.gz).
    if (entry.component === 'rule-builder') {
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: { svg: 'exact', xFor: 'div.relative.flex.gap-2' } };
    }
    if (entry.component === 'number-field') {
        // The value a case starts with: the packages take it as their defaultValue. The digits
        // are the script's (left to the live states, tests/fixtures/form-states.json), and so is is-ready.
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        const ready = ['nk-num', props.class, 'is-ready'].filter(Boolean).join(' ');
        return { props, options: { svg: 'exact', drawnInto: '.nk-num-reels', ids: /nk-num-[0-9a-f]{8}/g, restExpect: { root: { class: ready } } } };
    }
    if (entry.component === 'rating' || entry.component === 'otp') {
        // The note or the code a case starts with: the packages take it as their defaultValue.
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        return { props, options: entry.component === 'rating' ? ratingOptions(entry) : otpOptions(entry) };
    }
    if (entry.component === 'alerts' && props.iconName) {
        // Blade names the icon that replaces the type's; the packages take the icon itself.
        props.icon = icon(props.iconName);
        delete props.iconName;
    }
    // The packages hide a broken image with state, not with onerror="this.remove()".
    if ((entry.component === 'avatar' || entry.component === 'hover-card.header') && props.src) return { props, options: { bladeOnly: { any: ['onerror'] } } };
    // The panels the view inlines are the design: compared exactly, around slot content.
    if (entry.component === 'icon-stack' && !props.icon) return { props, options: { svg: 'exact' } };
    // The views inline these svgs: compared exactly. The sparkline's gradient id is random in
    // Blade, from useId() here: compared as an id, wherever it is written.
    if (entry.component === 'sparkline') return { props, options: { svg: 'exact', ids: /nk-spark-[\w-]+/g } };
    if (entry.component === 'file-diff') return { props, options: { svg: 'exact' } };
    if (entry.component === 'map') return { props, options: mapCaseOptions(props) };
    // The people, and the way back from the group shown alone, are its script's: the live states (tests/fixtures/network-states.json).
    // React takes no style written as a string; both take an object.
    if (entry.component === 'network-map' && typeof props.style === 'string') props.style = styleMap(props.style);
    if (entry.component === 'network-map') return { props, options: { svg: 'exact', bladeOnly: { root: ['data-network'] }, drawnInto: '.nk-network-viewport', ownAt: { 'root > div.nk-network-viewport[0]': ['style', 'data-far', 'data-focused'] } } };
    if (entry.component === 'chart') return { props, options: chartCaseOptions(props) };
    // The AI widgets' svgs are the views' own: compared exactly. What their templates draw
    // once Alpine runs is left to the live states (tests/fixtures/ai-states.json).
    if (AI.includes(entry.component)) return { props, options: { svg: 'exact', xFor: AI_DRAWN } };
    // The JSON viewer's rows are its template's: left to the live states (tests/fixtures/data-states.json).
    // x-model gives the search its value once Alpine runs.
    // The tree's rows are its template's (x-for): left to the live states; its id is Str::random(8) frozen.
    if (entry.component === 'tree') return { props, options: { xFor: '[role=treeitem]', ids: /^tree-[\w-]+$/ } };
    // The rings' legend and days are their templates': left to the live states.
    if (entry.component === 'activity-rings') return { props, options: { svg: 'exact', xFor: '.nk-rings-row, .nk-rings-day', drawnInto: 'g[data-rings]' } };
    if (entry.component === 'json-viewer') return { props, options: { svg: 'exact', xFor: '.nk-json-row', ownAt: { 'root > div.nk-json-bar[0] > input.nk-json-search[0]': ['value'] } } };
    // A separator Blade names after its Heroicon is an icon here.
    if (entry.component === 'breadcrumbs' && typeof props.separator === 'string' && !SEPARATORS.includes(props.separator)) props.separator = icon(props.separator);
    // Blade leaves `icon:class` on the link too, an attribute that does nothing there.
    if (entry.component === 'navbar.item' && props.iconClass) return { props, options: { bladeOnly: { root: ['icon:class'] } } };

    return { props, options: {} };
}

/**
 * The chart's canvas is its script's: the live states (tests/fixtures/chart-states.json). Its id
 * is uniqid() in Blade, useId()'s here. The view writes its own class and style, then the app's
 * attributes: two of each, and the browser drops the app's. The packages join them.
 */
function chartCaseOptions(props) {
    const expect = {};
    if (props.class) expect.class = `relative rounded-lg border border-edge bg-surface p-4 shadow-sm ${props.class}`;
    if (props.style) expect.style = `height: 400px; ${props.style}`;
    return { ids: /chart-[\w-]+/g, expect: { root: expect } };
}

/**
 * The map's script draws in the viewport: the live states (tests/fixtures/map-states.json), where
 * the config of its x-data is compared too. Its data travels in an attribute in Blade, which
 * Livewire rewrites. The view writes the app's style, then its own: the browser drops the height.
 */
function mapCaseOptions(props) {
    return {
        bladeOnly: { root: ['data-map'] },
        drawnInto: '.nk-map-viewport',
        ownAt: { 'root > div.nk-map-viewport[0]': ['style', 'data-theme', 'data-land'] },
        ...(props.style ? { expect: { root: { style: `height: ${props.height}; ${props.style}` } } } : {}),
    };
}

const SEPARATORS = ['chevron', 'slash', 'dot', 'arrow', 'pipe'];
const AI = ['thinking-state', 'web-search', 'todo-list'];
const AI_DRAWN = '.nk-tr-label, .nk-tr-chevron, .nk-tr-sentence, .nk-ws-site, .nk-todo-head-check, .nk-todo-head-pie, .nk-todo-list-icon, .nk-todo-item';

/**
 * The navigation list. Blade tells the current page from the request (http://localhost in
 * the tests): the packages from `currentUrl`, given here as that address. A group's id is
 * random in Blade, from useId() here. A foldable group is open from the start: its button
 * says so, and its chevron is turned, before Alpine runs too.
 */
function navlistProps(component, props) {
    return component === 'navlist' || component === 'navlist.item' ? { ...props, currentUrl: 'http://localhost' } : props;
}
/** The badge out of the tab order (Blade's is a tab stop, in an aria-hidden span). */
const NAVLIST_OWN = { badge: ['tabindex'] };

/** An item's class as Blade draws it in another case. */
const bladeItemClass = (name) => byName[name].html.match(/<a[^>]*?class="([^"]*)"/)[1].replaceAll('&amp;', '&');
export function navlistOptions(entry) {
    const options = { ids: /navlist-group-[\w-]+/g, ownOnSlot: NAVLIST_OWN };
    // A colour the pack does not know: the item is drawn neutral, where Blade drops its look.
    if (entry.name === 'navlist item: unknown colour' || entry.name === 'navlist item: empty colour') return { ...options, expect: { 'root > a.cursor-pointer[0]': { class: bladeItemClass('navlist item: alone') } } };
    // The list's rail reaches the items of a card group, which Blade gives the default look.
    if (entry.name === 'navlist: rail in a card group') {
        const item = (index) => `root > ul.flex[0] > div.flex[0] > div.flex[0] > ul.flex[1] > li[${index}] > a.cursor-pointer[0]`;
        return { ...options, expect: { [item(0)]: { class: bladeItemClass('navlist item: rail') }, [item(1)]: { class: bladeItemClass('navlist item: rail') } } };
    }
    if (entry.component === 'navlist.group' && entry.props.collapsable && entry.props.label) return { ...options, restExpect: navlistFold(entry.props.variant) };
    return options;
}
function navlistFold(variant) {
    const box = 'div.in-[:has([data-collapsed]_[data-slot=sidebar]_&)]:hidden[0] > button.[0]';
    const button = variant === 'separated' ? `root > div.pb-2[0] > ${box}` : variant === 'card' ? `root > div.flex[0] > ${box}` : `root > ${box}`;
    const chevron = variant === 'compact' ? 'size-3' : 'size-3.5';

    return {
        [button]: { 'aria-expanded': 'true' },
        [`${button} > svg.${chevron}[1]`]: { class: `${chevron} shrink-0 text-fg-disabled transition-transform duration-fast ease-standard rotate-90` },
    };
}

/**
 * What a checkbox case allows. The packages tick the hidden checkbox a form sends from the
 * server on (the view once Alpine runs); they name the box after its label
 * (aria-labelledby, the label's id). Blade writes `invalid` on the wrapper, and a group's
 * size, disabled and invalid on its <div>, as attributes that do nothing there. The pills'
 * tick is inline in the view: compared exactly.
 */
export function checkboxOptions(component, props) {
    const options = { ownOnly: ['checked', 'disabled', 'aria-labelledby', 'id'], bladeOnly: { root: component === 'checkbox.group' ? ['size', 'disabled', 'invalid'] : ['invalid'] } };
    if (props.variant === 'pills') options.svg = 'exact';

    return options;
}

/**
 * The radio group's label id is uniqid() in Blade, useId() here. React ticks a chosen radio by
 * its attribute; Blade leaves it to x-model.
 */
export const RADIO = { ids: /radio-group-[a-zA-Z0-9_]+/g, restOnly: ['checked'] };

/**
 * The accordion's buttons are type="button" (the view's submit a form they are in). The item
 * expanded from the start (the last one) is open once mounted; Blade hides every panel and
 * every up chevron until Alpine runs.
 */
function accordionOptions(entry) {
    const items = entry.component === 'accordion' ? (entry.slot ?? []).map((child, index) => [child, `root > div.text-fg[${index}]`]) : [[[entry.component, entry.props, entry.slot], 'root']];
    // The last expanded item is the open one, unless it is disabled.
    const open = items.filter(([[, props]]) => props.expanded).at(-1);
    const expect = {};
    if (open && !open[0][1].disabled) {
        expect[`${open[1]} > button.flex[0] > span[1]`] = { style: null };
        expect[`${open[1]} > div[1]`] = { style: null };
    }

    // accordion/item/trigger.blade.php writes x-on:disabled($disabled), an attribute that does
    // nothing; the DOM here reads it as x-on:disabled and $disabled.
    return { ownOnly: ['type'], bladeOnly: { any: ['$disabled'] }, restExpect: expect };
}

/** Without a default tab, the first trigger is active once mounted, as once Alpine runs. */
function tabsOptions(entry) {
    if (entry.props.defaultTab !== undefined || !JSON.stringify(entry.slot ?? '').includes('tabs.trigger')) return {};

    return { restExpect: { 'root > div.relative[0] > button.relative[1]': { 'data-state': 'active', 'aria-selected': 'true' } } };
}

/** The view drops the timeline's attributes; the packages put them on its root. */
function timelineOptions(props) {
    const { variant, class: className, ...rest } = props;
    const options = { ownAt: { root: Object.keys(rest) } };
    if (className) options.expect = { root: { class: `relative ${className}` } };

    return options;
}

/**
 * The rating draws its note as the Alpine one keeps it from the start: kept to the step
 * (4.3 is 4), its word in aria-valuetext. Blade writes the note as given until Alpine runs.
 */
const STARS = 'root > div.nk-rating-body[0] > div.nk-rating-stars[0]';
const RATING_AT_REST = {
    'rating: a value between notes': { [STARS]: { 'aria-valuenow': '4', 'aria-valuetext': '4 out of 5' }, [`${STARS} > span.nk-rating-star[4]`]: { style: '--nk-rating-fill: 0%' } },
    'rating: built-in labels': { [STARS]: { 'aria-valuetext': '4 out of 5, Good' } },
    'rating: own labels': { [STARS]: { 'aria-valuetext': '2 out of 3, Mid' } },
};
export function ratingOptions(entry) {
    // The view inlines its icon: compared exactly.
    return RATING_AT_REST[entry.name] ? { svg: 'exact', restExpect: RATING_AT_REST[entry.name] } : { svg: 'exact' };
}

/**
 * The one-time code. The packages draw it as Alpine leaves it from the start (the boxes past
 * the code disabled, each named and numbered); each box says "of" its count, where the view's
 * says "of undefined". The attributes go on the group only (the view writes them on its
 * root too, a box with display: contents, an id twice). With a name, a hidden input holds the
 * code, and the boxes are not named (each would send one character). Alpine's $focus gives a
 * box it moves to tabindex="0".
 */
export function otpOptions(entry) {
    const count = Array.isArray(entry.slot) ? entry.slot.filter(([component]) => component === 'otp.input').length : (entry.props.length ?? 4);
    const { class: className, ...attributes } = entry.props;
    const own = Object.keys(attributes).filter((key) => !['name', 'length', 'type', 'allowedPattern', 'autofocus', 'invalid', 'error'].includes(key));
    const options = {
        restOnly: ['disabled', 'aria-label', 'data-order', 'value'],
        bladeOnly: { any: ['tabindex', ...(entry.props.name ? ['name'] : [])] },
        bladeFix: (name, value) => (name === 'aria-label' ? value.replace(/ of undefined$/, ` of ${count}`) : value),
    };
    if (className || own.length) options.expect = { root: { class: 'contents', ...Object.fromEntries(own.map((key) => [key, null])) } };
    if (entry.props.name) options.ownLast = { 'root > div.text-start[0]': 1 };

    return options;
}

/** A checkbox's or a switch's `checked` is where it starts. */
function startsChecked(props) {
    if ('checked' in props) {
        props.defaultChecked = props.checked;
        delete props.checked;
    }

    return props;
}

/** A switch's id is a uuid in Blade, useId() here. */
function switchCase(props, icon) {
    startsChecked(props);
    for (const key of ['iconOn', 'iconOff']) if (typeof props[key] === 'string') props[key] = icon(props[key]);

    return { props, options: { ids: /nk-switch-[a-zA-Z0-9_]+/g } };
}

/**
 * The input's icons are Heroicon names in Blade, any icon here. Without a name the view
 * writes name="", which names nothing: the packages write none. An invalid input gets
 * aria-invalid too. A string prefix or suffix: the view draws an empty box (it draws only a
 * slot), the packages its text.
 */
function input(entry, props, icon) {
    for (const key of ['leftIcon', 'rightIcon', 'prefixIcon', 'suffixIcon']) if (typeof props[key] === 'string') props[key] = icon(props[key]);
    const options = fieldOptions(props);
    const text = {};
    if (typeof props.prefix === 'string') text['root > div.flex[0]'] = { '#text': props.prefix };
    if (typeof props.suffix === 'string') text[`root > div.flex[${typeof props.prefix === 'string' ? 2 : 1}]`] = { '#text': props.suffix };

    return { props, options: Object.keys(text).length ? { ...options, expect: text } : options };
}

/** What an input case allows: no name="" (none given), aria-invalid (invalid). */
export function fieldOptions(props) {
    const options = {};
    if (!props.name) options.bladeOnly = { any: ['name'] };
    if (props.invalid) options.ownOnly = ['aria-invalid'];

    return options;
}

/**
 * A slot PHP gives as child components, [component, props, slot] each: built with
 * `make(component, props, children, index)`, their icons drawn as stand-ins as adapt() draws
 * them. Text stays text.
 */
export function grow(slot, make, icon) {
    if (!Array.isArray(slot)) return slot;
    return slot.map(([component, given, inner], index) => make(component, childProps(component, given, icon), grow(inner ?? null, make, icon), index));
}

function childProps(component, given, icon) {
    const props = { ...given };
    if (component === 'radio.item' && typeof props.icon === 'string') props.icon = icon(props.icon);
    if (component === 'select.option' && typeof props.icon === 'string') props.icon = icon(props.icon);
    if (component === 'checkbox' && typeof props.icon === 'string') props.icon = icon(props.icon);
    if (component === 'timeline.item' && typeof props.icon === 'string') props.icon = icon(props.icon);
    if ((component === 'navlist.item' || component === 'navlist.group') && typeof props.icon === 'string') props.icon = icon(props.icon);
    if (component === 'breadcrumbs.item') {
        if (typeof props.icon === 'string') props.icon = icon(props.icon);
        if (typeof props.separator === 'string' && !SEPARATORS.includes(props.separator)) props.separator = icon(props.separator);
        // Which Heroicons style: the packages take the icon itself.
        delete props.iconVariant;
        if (Array.isArray(props.options)) props.options = props.options.map((option) => (option && typeof option === 'object' && typeof option.icon === 'string' ? { ...option, icon: icon(option.icon) } : option));
    }
    return props;
}

/**
 * <neura::button.abstract>, which the button and the badge render through, writes href="" on
 * a link given none, which reloads the page when clicked: a Blade bug, reported and not copied.
 */
function abstractLink(props, bladeOnly) {
    const skipped = props.as === 'a' && !props.href ? [...bladeOnly, 'href'] : bladeOnly;

    return skipped.length ? { bladeOnly: { root: skipped } } : {};
}

/** Str::title(), for an icon name. */
/**
 * The theme switcher's icons are Heroicon names in Blade, any icon here (moon, sun and
 * computer-desktop drawn by the component). Blade names its buttons after their icon until its
 * script runs (aria-label="Sun"), then with window.t; the component writes the second from the
 * start. The cord's svg is the view's own, compared path for path; its script draws the rope
 * and moves the knob as it starts.
 */
function themeSwitcherCase(entry, props, icon) {
    for (const key of ['darkIcon', 'lightIcon', 'systemIcon']) if (typeof props[key] === 'string') props[key] = icon(props[key]);
    const named = {
        [title(entry.props.lightIcon ?? 'sun')]: 'Activate light theme',
        [title(entry.props.darkIcon ?? 'moon')]: 'Activate dark theme',
        [title(entry.props.systemIcon ?? 'computer-desktop')]: 'Activate system theme',
    };
    const options = { bladeFix: (name, value) => (name === 'aria-label' && named[value] ? named[value] : value) };
    if (props.variant !== 'pullcord') return { props, options };

    return { props, options: { ...options, svg: 'exact', ids: /(?<=nk-pc-knob-(?:sh-)?)pc[A-Za-z0-9_-]+/g, bladeOnly: { any: ['d'] }, ownOnly: ['transform'] } };
}

const title = (name) => name.replace(/(^|[^a-zA-Z])([a-z])/g, (_, before, letter) => before + letter.toUpperCase());

/**
 * Two Blade bugs, reported and not copied: the button writes type="button" on an <a> and a
 * <div> (index.blade.php hands `type` to button.abstract, where only <button> takes it), and
 * href="" on a link given none (abstractLink).
 *
 * Blade names an icon-only button after its Heroicon (aria-label="Trash"); the packages take
 * any icon and cannot name it: the app passes aria-label, as the case does here.
 */
function button(entry, props) {
    const bladeOnly = [];
    if (props.as === 'a' || props.as === 'div' || props.href) bladeOnly.push('type');
    if (typeof entry.props.icon === 'string' && !entry.props.iconAfter && entry.slot == null) props['aria-label'] = title(entry.props.icon);

    return { props, options: abstractLink(props, bladeOnly) };
}

/**
 * The filters': the chips, their x-for's, and the text of its searches (x-model). Blade's
 * faults: `aria-disabled` says "true" of a button that is not disabled (its `:disabled` is
 * given false). An app's style keeps the corners, as it does with a Laravel that puts a `;`
 * after the view's own (12.41 does not: both are lost).
 */
export function filtersOptions(props = {}) {
    return { xFor: '.divide-x', restOnly: ['value'], bladeFix: saysDisabled };
}
/** A filters case as the packages take it: the value where it starts, elements for its icons. */
export function filtersProps(given, icon) {
    const { value, style, ...props } = given;
    if (value !== undefined) props.defaultValue = value;
    if (style) props.style = Object.fromEntries(style.split(';').map((part) => part.split(':').map((text) => text.trim())).map(([name, text]) => [name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()), text]));
    const drawn = (one) => (one.icon ? { ...one, icon: icon(one.icon) } : one);
    if (props.fields) props.fields = props.fields.map((field) => drawn({ ...field, ...(field.options ? { options: field.options.map(drawn) } : {}) }));
    return props;
}
const filtersCase = (props, icon) => ({ props: filtersProps(props, icon), options: filtersOptions(props) });

/**
 * The emoji picker's: its categories and its emojis, what its x-for draw; the value of its
 * field and of its hidden input, its script's (the hidden one, not until a change).
 */
function emojiCase({ value, style, closeOnSelect, ...props }) {
    if (value !== undefined) props.defaultValue = value;
    if (style) props.style = filtersProps({ style }).style;
    // `close-on-select="false"`, a string in Blade: a boolean here.
    if (closeOnSelect !== undefined) props.closeOnSelect = closeOnSelect === true;
    return { props, options: EMOJI_OPTIONS };
}
export const EMOJI_OPTIONS = { xFor: '.border-b > button:not([title=Recent]), .grid-cols-8 > button', restOnly: ['value'] };
