import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freeze } from './live.mjs';
import { bladeRoot, compare } from './markup.mjs';
import { TRASH_IDLE } from './selects.mjs';

/**
 * The Livewire table's HTML for each of its states (tests/fixtures/table-markup.json, from
 * tests/Feature/TableMarkupFixturesTest.php), and the props each of its tables is in React and
 * Vue: the JSON of TableData for the state, and what that JSON does not carry. A long attribute
 * is written once in the fixture's `words`: `drawn()` reads it back.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-markup.json', import.meta.url), 'utf8'));
export const readWords = (html) => html.replace(/~(\d+)~/g, (_, index) => fixture.words[index]);
export const tableCases = fixture.cases.map((entry) => ({ ...entry, html: readWords(entry.html), ...(entry.source ? { source: readWords(entry.source) } : {}) }));
export const tableCase = Object.fromEntries(tableCases.map((entry) => [entry.name, entry]));
export const tablePages = fixture.pages;

/** The server of the tests: the state's JSON for a request, among the fixture's own. */
export function answerOf(set, request, locale = 'en') {
    const plain = ({ search = '', filters = {}, sort = null, direction = 'asc', page = 1 }) => JSON.stringify([search, Object.entries(filters).filter(([, value]) => value !== null && value !== '').map(([key, value]) => [key, String(value)]).sort(), sort, sort ? direction : 'asc', page]);
    const found = tableCases.find((entry) => entry.set === set && entry.locale === locale && plain(entry.request) === plain(request));
    assert.ok(found, `no state of the table "${set}" for ${JSON.stringify(request)}`);

    return structuredClone(found.data);
}

const none = () => {};

/** Each table's props, after TableMarkupFixturesTest::sets(). `slots`: what Vue takes as slots, React as props. */
export function tableSets(h, icon) {
    const bulkActions = [
        { key: 'export', label: 'Export', icon: icon(), variant: 'soft' },
        { key: 'delete', label: 'Delete', icon: icon(), variant: 'danger' },
        { key: 'hidden', label: 'Hidden', visible: false },
    ];
    const small = (look) => ({ props: { onRequest: none, ...look } });

    return {
        people: {
            props: {
                onRequest: none,
                actions: [
                    { label: 'Open', icon: icon(), href: (row) => `/people/${row.key}`, tooltip: 'Open' },
                    { label: 'Edit', icon: icon(), onClick: none, visible: (row) => row.cells.is_active.value === true },
                ],
                bulkActions,
                toolbarActions: [{ label: 'New person', icon: icon(), href: '/people/new' }],
            },
        },
        read: { props: { onRequest: none } },
        pages: { props: { onRequest: none } },
        cells: { props: { onRequest: none, icons: { check: icon() } } },
        colours: { props: { onRequest: none } },
        edit: {
            props: {
                onRequest: none,
                onUpdate: none,
                columnOptions: {
                    label: { editable: true },
                    note: { editable: 'textarea' },
                    price: { editable: 'number' },
                    state: { editable: { type: 'select', options: { active: 'Active', pending: 'Pending' } } },
                    mood: { editable: { type: 'select', options: [{ value: 'active', label: 'Active' }] } },
                    seen_at: { editable: true },
                    done: { editable: true },
                },
            },
        },
        resize: { props: { onRequest: none, bulkActions, columnOptions: { name: { resizable: true }, city: { resizable: true }, joined_on: { resizable: true } } } },
        actions: {
            props: {
                onRequest: none,
                actionsColumn: { key: 'tools', label: 'Tools' },
                actions: [
                    { label: 'Open', icon: icon(), href: '/open' },
                    { label: 'Locked', icon: icon(), href: '/locked', enabled: false },
                    { label: 'Shown', icon: icon(), href: '/shown', tooltip: (row) => `Show ${row.cells.name.text}`, enabled: (row) => row.key === '1' },
                    { label: 'Edit', icon: icon(), onClick: none },
                    { label: 'Delete', icon: icon(), onClick: none, variant: 'danger', size: 'xs', tooltip: 'Delete', visible: (row) => row.key === '1' },
                    { label: 'Archive', icon: icon(), onClick: none, variant: 'outline' },
                    { label: 'Send', icon: icon(), onClick: none },
                    { label: 'Nothing to do', icon: icon() },
                ],
            },
        },
        toolbar: {
            props: {
                onRequest: none,
                toolbarActions: [
                    { label: 'New', icon: icon(), href: '/new' },
                    { label: 'Import', icon: icon(), onClick: none, variant: 'outline' },
                    { label: 'Soft', variant: 'soft', size: 'md' },
                ],
            },
        },
        'look: striped': small({ variant: 'striped', rounded: 'md', shadow: 'none', density: 'compact' }),
        'look: no border': small({ variant: 'minimal', rounded: 'none', bordered: false }),
        'look: full height': small({ variant: 'flat', shadow: 'lg', density: 'comfortable', fullHeight: true }),
        'look: bordered': small({ variant: 'bordered', rounded: '2xl', shadow: 'xl', bordered: false, fullHeight: true }),
        'look: elevated, no hover': small({ variant: 'elevated', rounded: 'sm', shadow: 'md', hoverable: false }),
        empty: { props: { onRequest: none } },
        'empty: to tick': { props: { onRequest: none, bulkActions } },
        'empty: said': { props: { onRequest: none, empty: { title: 'Nobody yet', message: 'Add the first one.', action: { label: 'Add', href: '/people/new' } } } },
        'empty: described': { props: { onRequest: none, empty: { description: 'Nobody is here.', action: { label: 'Add', onClick: none } } } },
        'empty: bare': { props: { onRequest: none, empty: { title: '' } } },
        'empty: a text': { props: { onRequest: none }, slots: { empty: ['Nobody ', h('em', { key: 'em' }, 'at all')] } },
    };
}

// ---- What the components do otherwise than the view, each written into the view's own HTML ----

const WORDS = { en: { select: 'Select', selectAll: 'Select all', bulk: 'Bulk actions', copy: 'Copy to clipboard', clear: 'Clear search' }, fr: { select: 'Sélectionner', selectAll: 'Tout sélectionner', bulk: 'Actions groupées', copy: 'Copier dans le presse-papiers', clear: 'Effacer la recherche' } };
const all = (root, selector) => [...root.querySelectorAll(selector)];
const label = (el, name) => el?.setAttribute('aria-label', name);
const head = (root) => all(root, 'thead th');

/** What Livewire's script does once it runs, the faults of the view and the names it lacks: the reason, then its HTML as it should be. */
const CORRECTIONS = {
    'Livewire fills the fields it is told of (wire:model)': (root, { data }) =>
        all(root, 'input[wire\\:model\\.live\\.debounce\\.300ms], input[type=date]').forEach((el) => {
            const name = el.getAttribute('name');
            const value = name ? data.state.filters[name.slice('filters.'.length)] : data.state.search;
            el.setAttribute('value', value ?? '');
        }),
    "an editor's field is its script's, empty until it opens (x-model)": (root) => all(root, 'input.nk-table-editor').forEach((el) => el.setAttribute('value', '')),
    "a filter's select shows what is chosen, or a dimmed trash (its script)": (root, { data }, { served }) =>
        data.columns.filter(({ filter }) => filter?.type === 'select' || filter?.type === 'boolean').forEach(({ key, filter }) => {
            const select = root.querySelector(`input[type=hidden][name="filters.${key}"]`).parentElement;
            const value = data.state.filters[key];
            const chosen = select.querySelector('.nk-select-value');
            // The options say their words once they are in the page: until then, nothing is chosen.
            if (value === undefined || served) return select.querySelector('[data-slot=select-clear]').setAttribute('class', TRASH_IDLE);
            chosen.setAttribute('class', chosen.getAttribute('class').replace('text-fg-muted', 'text-fg'));
            chosen.querySelector('.nk-select-chip').textContent = filter.options.find((option) => option.value === String(value)).label;
            return undefined;
        }),
    'Livewire hides what is shown while it loads (wire:loading)': (root) => all(root, 'div[wire\\:loading]').forEach((el) => el.setAttribute('style', 'display: none')),
    "a link has no button's type": (root) => all(root, 'a[type=button]').forEach((el) => el.removeAttribute('type')),
    'the button of the bulk actions sends no form': (root) => all(root, 'button:not([type])').forEach((el) => el.setAttribute('type', 'button')),
    'a header says it heads its column': (root) => head(root).forEach((th) => th.setAttribute('scope', 'col')),
    'a header that sorts and a cell that is edited are reached with the keyboard': (root) =>
        [...all(root, 'th[aria-sort]'), ...all(root, 'tbody .cursor-text'), ...all(root, 'tbody td > .cursor-pointer.select-none')].forEach((el) => el.setAttribute('tabindex', '0')),
    'the menu of bulk actions has a name': (root, { locale }) => all(root, 'button.nk-table-iconbtn:not([aria-label])').forEach((el) => label(el, WORDS[locale].bulk)),
    "the page's box and each row's have a name": (root, { locale, data }, { names }) => {
        all(root, 'thead [role=checkbox]').forEach((el) => label(el, WORDS[locale].selectAll));
        all(root, 'tbody [role=checkbox]').forEach((el, index) => label(el, `${WORDS[locale].select} ${names(data.rows[index])}`));
    },
    'a button that copies has a name': (root, { locale }) => all(root, 'tbody button.opacity-0').forEach((el) => label(el, WORDS[locale].copy)),
    'an editor has its column for name': (root) =>
        all(root, '.nk-table-editor').forEach((el) => {
            const cell = el.closest('td');
            label(el, head(root)[[...cell.parentElement.children].indexOf(cell)].textContent.trim());
        }),
    'a row action is named by its label, not by its icon': (root, entry, { actions }) =>
        all(root, 'tbody td > .flex.items-center.gap-0\\.5').forEach((box, index) => {
            const row = entry.data.rows[index];
            const shown = actions.filter((action) => (action.href || action.onClick) && (typeof action.visible === 'function' ? action.visible(row) : true));
            all(box, 'a, button').forEach((el, at) => label(el, shown[at].label));
        }),
    'a link that is off goes nowhere': (root) =>
        all(root, 'a.pointer-events-none').forEach((el) => {
            el.removeAttribute('href');
            el.setAttribute('aria-disabled', 'true');
        }),
    'a mail address is a link to it': (root) => all(root, 'a[href*="@example.test"]').forEach((el) => el.setAttribute('href', `mailto:${el.getAttribute('href')}`)),
    'the box of a missing image has its corners (the view writes two class attributes, a page reads one)': (root) => all(root, 'tbody td > div > div.bg-neutral-100[style*="width: 32px"]').forEach((el) => el.setAttribute('class', `${el.getAttribute('class')} rounded-md`)),
    "Laravel's words for the pages, which the app's own language files hold, are the kit's": (root, { locale }) => {
        if (locale === 'fr') all(root, 'nav button > span').forEach((el) => (el.textContent = el.textContent.replace('Previous', 'Précédent').replace('Next', 'Suivant')));
    },
    'the search can be emptied (the view tests a $search it is not given, and never draws its button)': (root, { locale, request }) => {
        if (!request.search) return;
        const button = root.ownerDocument.createElement('button');
        button.type = 'button';
        button.className = 'nk-table-iconbtn shrink-0';
        label(button, WORDS[locale].clear);
        button.innerHTML = '<svg data-slot="icon" class="size-3.5"><path/></svg>';
        root.querySelector('.nk-table-search').append(button);
    },
    'a table that is not hoverable has no hover (the view never reads it)': (root, { set }) => {
        if (set !== 'look: elevated, no hover') return;
        all(root, 'tbody tr').forEach((row) => row.setAttribute('class', row.getAttribute('class').split(/\s+/).filter((name) => !name.startsWith('hover:')).join(' ')));
    },
};

/** The view's HTML for a state, as the components draw it on purpose. */
export function bladeTable(entry, sets, served = false) {
    const root = bladeRoot(entry.html);
    const first = entry.data.columns[0].key;
    for (const correct of Object.values(CORRECTIONS)) correct(root, entry, { names: (row) => row.cells[first].text ?? row.key, actions: sets[entry.set].props.actions ?? [], served });

    return root;
}

const byText = (root, text, selector = 'button') => all(root, selector).find((el) => el.textContent.trim() === text);
const columnBox = (root, name) => all(root, '[role=checkbox]').find((el) => el.closest('[data-slot=dropdown-item], [role=menuitem]') && el.parentElement.textContent.trim() === name);

/**
 * What is done to a table to reach the states a response and ticked rows do not say. `drive`:
 * `root()`, `update(props)`, `click(el)`, `fire(el, event)`; else the state is drawn as it is.
 */
const page = tableCase.people;
const REACH = {
    'people: every row ticked': { from: page, do: ({ root, click }) => click(byText(root(), 'Select all 11 rows')) },
    'people: every row ticked, page 2': {
        from: page,
        do: async ({ root, click, update }) => {
            await click(byText(root(), 'Select all 11 rows'));
            await update({ data: tableCase['people: page 2'].data });
        },
    },
    'people: a column hidden': { from: page, do: ({ root, click }) => click(columnBox(root(), 'City')) },
    'people: a column hidden, searched': {
        from: page,
        do: async ({ root, click, update }) => {
            await click(columnBox(root(), 'City'));
            await update({ data: tableCase['people: a column hidden, searched'].data });
        },
    },
    'resize: resized': {
        from: tableCase.resize,
        do: async ({ root, fire, update }) => {
            const th = head(root())[2];
            Object.defineProperty(th, 'offsetWidth', { configurable: true, get: () => Number.parseInt(th.style.width, 10) });
            const point = (type, clientX) => new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX });
            await fire(th.querySelector('.nk-table-resize'), point('pointerdown', 300));
            await fire(document, point('pointermove', 410));
            await fire(document, point('pointerup', 410));
            await update({ data: tableCase['resize: resized'].data });
        },
    },
};

/** Whether a state is drawn from its props alone: those the server renders. */
export const drawnAlone = ({ name }) => !(name in REACH);

/** The props a state is drawn from: its rows, and those ticked. */
export function tableProps(entry, sets) {
    const { data, ticked } = REACH[entry.name]?.from ?? entry;
    const { props } = sets[entry.set];
    const first = REACH[entry.name]?.do.toString().includes('Select all') ? data.rows.map((row) => row.key) : ticked;

    return { data: structuredClone(data), ...props, ...(props.bulkActions ? { defaultSelected: [...first] } : {}) };
}

/** The table in `root` against the view's HTML for a state, its boxes against the state. */
export function sameTable(entry, sets, root, served = false) {
    // Vue writes a field's value as an attribute as well, on those HTML gives none too.
    all(root, 'textarea, select').forEach((el) => el.getAttribute('value') === '' && el.removeAttribute('value'));
    // `checked` is what Alpine sets on the hidden box, and the label's id what names the box; the
    // copy button's icon is in a template of the view (x-if), and an avatar's picture that
    // fails is taken away by the component.
    compare(bladeTable(entry, sets, served), root, { ownOnly: ['checked', 'id', 'aria-labelledby'], bladeOnly: { any: ['onerror'] }, xFor: 'svg' });

    // What the boxes show is Alpine's: read from the state itself.
    const on = (el) => el.getAttribute('aria-checked') === 'true';
    const rows = all(root, 'tbody > tr:has([role=checkbox])');
    const ticked = entry.name.includes('every row ticked') ? entry.data.rows.map((row) => row.key) : entry.ticked;
    if (sets[entry.set].props.bulkActions && entry.data.rows.length) {
        assert.deepEqual(rows.map((row) => on(row.querySelector('[role=checkbox]'))), entry.data.rows.map((row) => ticked.includes(row.key)), 'the boxes of the rows');
        assert.equal(on(root.querySelector('thead [role=checkbox]')), entry.data.rows.every((row) => ticked.includes(row.key)), "the page's box");
    }
    const hidden = entry.name.includes('a column hidden') ? ['City'] : [];
    for (const { label: name } of entry.data.columns) {
        const box = columnBox(root, name);
        if (box) assert.equal(on(box), !hidden.includes(name), `the box of the column ${name}`);
    }
}

/** Draws a state, reaches it, and compares it with the view's HTML. `mount(props, slots, locale)` gives the drive. */
export async function checkTable(entry, sets, mount) {
    const drive = await mount(tableProps(entry, sets), sets[entry.set].slots ?? {}, entry.locale);
    await REACH[entry.name]?.do(drive);
    sameTable(entry, sets, drive.root());
}

/**
 * The states the server draws whole. `server(props, slots, locale)` gives the HTML, then
 * `hydrate(host, …)` the same page in the browser, and what went wrong there.
 */
export async function checkServedTable(entry, sets, { server, hydrate }) {
    const given = () => [tableProps(entry, sets), sets[entry.set].slots ?? {}, entry.locale];
    const host = document.createElement('div');
    host.innerHTML = await server(...given());
    document.body.append(host);
    const drawn = host.firstElementChild;
    sameTable(entry, sets, drawn, true);
    host.innerHTML = await server(...given());
    const kept = host.firstElementChild;
    const { problems, unmount } = await hydrate(host, ...given());
    assert.deepEqual(problems, [], 'no hydration mismatch');
    assert.equal(host.firstElementChild === kept, true, "the server's table is kept");
    sameTable(entry, sets, kept);
    await unmount();
    host.remove();
}

// ---- What Alpine does in the page, with no answer from a server ------------------------------

const cell = (at, row = 1) => `tbody > tr:nth-child(${row}) > td:nth-child(${at})`;
const edge = (at) => `thead th:nth-child(${at}) > .nk-table-resize`;
const editor = (at, row = 1) => `${cell(at, row)} .nk-table-editor`;
const menu = 'button[aria-label="Filters"]';

/**
 * Each: the table it is played on (a state of table-markup.json that keeps Alpine's code), what
 * is done, and what $wire is asked, as `method(arguments)`. Recorded under Alpine by
 * tests/js/parity/table-states.test.ts in tests/fixtures/table-states.json. A tick, a sort or a
 * page is the server's answer: those are the states of table-markup.json.
 */
export const TABLE_STATES = [
    { name: 'edit: a text open', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }] },
    { name: 'edit: a text saved with Enter', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }, { type: 'Floor lamp', on: editor(1) }, { key: 'Enter', on: editor(1) }] },
    { name: 'edit: a text left with Escape', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }, { type: 'Floor lamp', on: editor(1) }, { key: 'Escape', on: editor(1) }] },
    { name: 'edit: a text saved on leaving it', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }, { type: 'Floor lamp', on: editor(1) }, { blur: editor(1) }] },
    { name: 'edit: a text left as it was', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }, { key: 'Enter', on: editor(1) }] },
    { name: 'edit: a text where there was none', on: 'edit', steps: [{ click: `${cell(1, 3)} .cursor-text` }, { type: 'Shelf', on: editor(1, 3) }, { key: 'Enter', on: editor(1, 3) }] },
    { name: 'edit: several lines, Enter goes on', on: 'edit', steps: [{ click: `${cell(2)} .cursor-text` }, { type: 'One\ntwo', on: editor(2) }, { key: 'Enter', on: editor(2) }] },
    { name: 'edit: several lines saved on leaving them', on: 'edit', steps: [{ click: `${cell(2)} .cursor-text` }, { type: 'One\ntwo', on: editor(2) }, { blur: editor(2) }] },
    { name: 'edit: a number', on: 'edit', steps: [{ click: `${cell(3)} .cursor-text` }, { type: '12.5', on: editor(3) }, { key: 'Enter', on: editor(3) }] },
    { name: 'edit: a choice open', on: 'edit', steps: [{ click: `${cell(4)} .cursor-text` }] },
    { name: 'edit: a choice made', on: 'edit', steps: [{ click: `${cell(4)} .cursor-text` }, { choose: 'pending', on: editor(4) }] },
    { name: 'edit: a choice left with Escape', on: 'edit', steps: [{ click: `${cell(4)} .cursor-text` }, { key: 'Escape', on: editor(4) }] },
    { name: 'edit: two cells, one after the other', on: 'edit', steps: [{ click: `${cell(1)} .cursor-text` }, { type: 'Floor lamp', on: editor(1) }, { blur: editor(1) }, { click: `${cell(3, 2)} .cursor-text` }] },
    { name: 'resize: an edge held', on: 'resize', sized: true, steps: [{ grab: edge(2), x: 300 }, { move: 360 }] },
    { name: 'resize: an edge let go', on: 'resize', sized: true, steps: [{ grab: edge(2), x: 300 }, { move: 360 }, { move: 381 }, { drop: 381 }] },
    { name: 'resize: no narrower than its least', on: 'resize', sized: true, steps: [{ grab: edge(2), x: 300 }, { move: 100 }, { drop: 100 }] },
    { name: 'cells: a text copied', on: 'cells', steps: [{ click: `${cell(2)} button` }] },
    { name: 'cells: copied, and back', on: 'cells', steps: [{ click: `${cell(4)} button` }, { wait: 1600 }] },
    { name: 'people: the filters open', on: 'people', steps: [{ click: menu }, { wait: 250 }] },
    { name: 'people: a filter open in the menu', on: 'people', steps: [{ click: menu }, { wait: 250 }, { click: '[data-slot=select-control]' }, { wait: 150 }] },
];

/** What a table's page is in the tests: its columns as wide as they are told, 100px else. */
export function columnsWide(window) {
    const saved = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetWidth');
    Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return Number.parseFloat(this.style.width) || 100; } });

    return () => Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', saved);
}

/** Plays a state's steps: the view listens to the mouse, the components to the pointer; a browser sends both. */
export async function playTable(root, steps, { wrap = async (fn) => fn(), wait }) {
    const document = root.ownerDocument;
    const window = document.defaultView;
    const find = (selector) => {
        const el = root.querySelector(selector);
        if (!el) throw new Error(`no ${selector}`);
        return el;
    };
    const at = (kind, x) => {
        const given = { bubbles: true, cancelable: true, button: 0, clientX: x };
        return [new window.PointerEvent(`pointer${kind}`, given), new window.MouseEvent(`mouse${kind}`, given)];
    };
    const write = (el, value) => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
    const does = {
        click: (step) => find(step.click).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })),
        type: (step) => {
            write(find(step.on), step.type);
            find(step.on).dispatchEvent(new window.Event('input', { bubbles: true }));
        },
        choose: (step) => {
            const el = find(step.on);
            for (const option of el.options) option.selected = option.value === step.choose;
            el.dispatchEvent(new window.Event('change', { bubbles: true }));
        },
        key: (step) => find(step.on).dispatchEvent(new window.KeyboardEvent('keydown', { key: step.key, bubbles: true, cancelable: true })),
        blur: (step) => find(step.blur).blur(),
        grab: (step) => at('down', step.x).forEach((event) => find(step.grab).dispatchEvent(event)),
        move: (step) => at('move', step.move).forEach((event) => document.dispatchEvent(event)),
        drop: (step) => at('up', step.drop).forEach((event) => document.dispatchEvent(event)),
    };
    for (const step of steps) {
        if (step.wait) await wait(step.wait);
        else {
            const [name] = Object.keys(does).filter((key) => key in step && !(key === 'type' && 'key' in step));
            await wrap(() => does[name](step));
            await wait(30);
        }
    }
    const moving = '.nk-menu-from, .nk-menu-to, .nk-menu-leaving, .nk-menu-out';
    for (let i = 0; i < 100 && root.querySelector(moving); i++) await wait(10);
    await wait(30);
}

/** What has the focus: the editor of a cell and its text, or nothing of the table's. */
export function tableFocus(root) {
    const el = root.ownerDocument.activeElement;
    // A browser takes the focus from a field that is hidden; happy-dom leaves it.
    if (!el || !root.contains(el) || !el.matches('.nk-table-editor') || el.closest('[style*="display: none"]')) return null;
    const td = el.closest('td');

    return { cell: [...td.parentElement.children].indexOf(td) + 1, row: [...td.closest('tbody').children].indexOf(td.parentElement) + 1, value: el.value };
}

const states = () => {
    const { words, list } = JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-states.json', import.meta.url), 'utf8'));

    return list.map((state) => ({ ...state, html: state.html.replace(/~(\d+)~/g, (_, index) => words[index]) }));
};
export const tableStates = states;

/** Corrections that are Alpine's own once it runs: not made to a recorded state. */
const RUN = ["a filter's select shows", "an editor's field is"];

/** A recorded state against the component's `root` (already played); `calls`: what the app heard. */
export function sameState(state, sets, root, calls) {
    const entry = tableCase[state.on];
    const blade = bladeRoot(state.html);
    const first = entry.data.columns[0].key;
    for (const [reason, correct] of Object.entries(CORRECTIONS)) if (!RUN.some((name) => reason.startsWith(name))) correct(blade, entry, { names: (row) => row.cells[first].text ?? row.key, actions: sets[entry.set].props.actions ?? [] });
    // A shut editor holds the cell's value in the view, nothing in the components: neither shows.
    all(blade, '.nk-table-editor').forEach((el) => el.closest('[style*="display: none"]') && el.hasAttribute('value') && el.setAttribute('value', ''));
    LIVE_FAULTS[state.name]?.(blade);
    const mine = freeze(root);
    all(mine, 'select').forEach((el) => el.removeAttribute('value'));
    // React keeps a textarea's text (its default value) in step with its value.
    all(mine, 'textarea').forEach((el) => el.textContent === el.getAttribute('value') && (el.textContent = ''));
    compare(blade, mine, {
        live: true,
        ownOnly: ['aria-labelledby', 'id', 'checked'],
        bladeOnly: { any: ['onerror'] },
        // An option's id is the same in every select of the view, its own in the components.
        bladeFix: (name, value, el) => (name === 'id' && el.matches('[data-slot=option]') ? el.id : value),
    });
    // The width a column is left at is the table's own: no call tells it, its style does.
    assert.deepEqual(calls, state.calls.filter((call) => !call.startsWith('resizeColumn(')), 'what the app is asked');
    assert.deepEqual(tableFocus(root), state.focus, 'the focus');
}

/** What the view's script does wrong there, put right in its HTML. */
const resized = (width) => (blade) =>
    all(blade, 'tbody > tr').forEach((row) => {
        // The view counts the box's column twice: the cells of the next column take the width.
        assert.match(row.children[2].getAttribute('style'), new RegExp(`width: ${width}px`));
        row.children[1].setAttribute('style', `width: ${width}px; min-width: ${width}px;`);
        row.children[2].setAttribute('style', 'width: 150px; min-width: 150px;');
    });
const LIVE_FAULTS = {
    'resize: an edge held': resized(280),
    'resize: an edge let go': resized(301),
    'resize: no narrower than its least': resized(100),
    // The button's name says it is done, as its check does.
    'cells: a text copied': (blade) => label(blade.querySelector(`${cell(2)} button`), 'Copied!'),
};

/** Plays a state and compares it. `mount(props)` gives the drive, `heard` lists what the app is asked. */
export async function checkTableState(state, sets, mount, { play, copied }) {
    const entry = tableCase[state.on];
    const calls = [];
    const back = state.sized ? columnsWide(window) : null;
    copied.length = 0;
    const said = (name, ...args) => `${name}(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;
    // A row's key is a text here, the server's own id there.
    const drive = await mount({ ...tableProps(entry, sets), ...(sets[state.on].props.onUpdate ? { onUpdate: (row, column, value) => void calls.push(said('updateField', Number(row), column, value)) } : {}) });
    await play(drive.root(), state.steps);
    try {
        sameState(state, sets, drive.root(), [...calls, ...copied.map((text) => said('copy', text))]);
    } finally {
        // The edge let go, if it is still held.
        await play(drive.root(), [{ drop: 0 }]);
        back?.();
    }
}
