import assert from 'node:assert/strict';
import { columnsWide, tableCase, tablePages } from './tables.mjs';

/**
 * What the table does in a page, the same in React and Vue: what it asks its app or its `load`,
 * what it does with the answers, the ticked rows, the actions and the cells edited. The Livewire
 * table's own: tests/js/parity/table-states.test.ts, tests/Feature/TableViewTest.php.
 * `drive.mount(props)` mounts a table as React takes its props; drive.vue says whether Vue does.
 */

const people = ['people', 'people: page 2', 'people: page 3'].flatMap((name) => tableCase[name].data.rows);
const { columns } = tableCase.people.data;

/** The people's rows for a request, as TableData answers: the search, the filters, the sort, the page. */
export function peopleFor({ search = '', filters = {}, sort = null, direction = 'asc', page = 1, perPage = 4 } = {}) {
    const text = (row, key) => String(row.cells[key].text ?? row.cells[key].value).toLowerCase();
    let rows = people.filter((row) => text(row, 'name').includes(search.toLowerCase()));
    for (const [key, value] of Object.entries(filters)) rows = rows.filter((row) => (key === 'is_active' ? row.cells[key].value === (String(value) === '1') : text(row, key).includes(String(value).toLowerCase())));
    if (sort) rows = [...rows].sort((a, b) => (text(a, sort) < text(b, sort) ? -1 : 1) * (direction === 'desc' ? -1 : 1));
    const total = rows.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const shown = rows.slice((page - 1) * perPage, page * perPage);

    return structuredClone({
        columns,
        rows: shown,
        pagination: { page, perPage, total, lastPage, from: shown.length ? (page - 1) * perPage + 1 : null, to: shown.length ? (page - 1) * perPage + shown.length : null },
        state: { search, filters, sort, direction },
    });
}

const all = (root, selector) => [...root.querySelectorAll(selector)];
const one = (root, selector) => root.querySelector(selector);
const byText = (root, text, selector = 'button') => all(root, selector).find((el) => el.textContent.trim() === text);
const names = (root) => all(root, 'tbody > tr').map((row) => one(row, '.nk-table-value')?.textContent);
const field = (root) => one(root, '.nk-table-search input');
const header = (root, name) => all(root, 'thead th').find((th) => th.textContent.trim() === name);
const boxes = (root) => all(root, 'tbody [role=checkbox]');
const pageBox = (root) => one(root, 'thead [role=checkbox]');
const ticked = (root) => boxes(root).map((box) => box.getAttribute('aria-checked') === 'true');
/** The bar of the ticked rows: how many, and what offers all of them. */
const banner = (root) => (one(root, '.nk-table-bar') ? all(root, '.nk-table-bar-count, .nk-table-bar > .nk-table-clear').map((el) => el.textContent.trim()).join(' | ') : null);
const progress = (root) => one(root, '.nk-table-progress').style.display;
const untick = (root) => one(root, '.nk-table-bar > [aria-label="Deselect all"]');
/** What is filtered, under the toolbar. */
const chips = (root) => all(root, '.nk-table-filterchip').map((el) => all(el, 'span').map((part) => part.textContent).join(': '));
const page = (root, number) => all(root, '.nk-table-page').find((el) => el.textContent.trim() === String(number));
const bulkItem = (root, name) => all(root, '.nk-table-bar-action, .nk-table-bar [data-slot=dropdown-item]').find((el) => el.textContent.trim() === name);
const filterText = (root, key) => one(root, `input[name="filters.${key}"]`);
const option = (root, key, name) => all(one(root, `input[type=hidden][name="filters.${key}"]`).parentElement, '[data-slot=option]').find((el) => el.textContent.trim() === name);
const columnBox = (root, name) => all(root, '[data-slot=dropdown-item] [role=checkbox]').find((el) => el.parentElement.textContent.trim() === name);
const deferred = () => {
    const held = {};
    held.promise = new Promise((resolve, reject) => Object.assign(held, { resolve, reject }));
    return held;
};
const ask = (more) => ({ search: '', sort: null, direction: 'asc', page: 1, perPage: 4, filters: {}, ...more });
const cellOf = (root, row, column) => one(root, `tbody > tr:nth-child(${row}) > td:nth-child(${column})`);
const BULK = [{ label: 'Export' }, { key: 'delete', label: 'Delete them', variant: 'danger' }];

/** The app fetches: what it is asked, and when. */
async function requests(drive) {
    const heard = [];
    let at = 0;
    const onRequest = (request) => {
        heard.push(request);
        at = performance.now();
    };
    const table = await drive.mount({ data: peopleFor(), onRequest });
    const root = table.root();
    assert.deepEqual(heard, [], 'nothing at load: the rows are given');

    await drive.type(field(root), 'a');
    const last = performance.now();
    await drive.type(field(root), 'an ');
    await drive.until(() => heard.length > 0);
    assert.ok(at - last >= 299, `not at each key: after ${at - last}ms`);
    assert.deepEqual(heard, [ask({ search: 'an' })], 'once, a while after the last');
    await drive.type(field(root), 'an');
    await drive.pause(400);
    assert.equal(heard.length, 1, 'the same words are not asked again');
    await table.update({ data: peopleFor({ search: 'an' }) });
    assert.equal(field(root).value, 'an', 'the field keeps what was typed');
    assert.deepEqual(names(root), ['Jan']);

    heard.length = 0;
    await drive.click(one(root, '[aria-label="Clear search"]'));
    assert.deepEqual(heard, [ask()], 'emptied: asked at once');
    assert.equal(field(root).value, '');
    assert.equal(document.activeElement, field(root), 'and the field keeps the focus');
    await table.update({ data: peopleFor() });

    heard.length = 0;
    await drive.click(header(root, 'Name'));
    await table.update({ data: peopleFor({ sort: 'name' }) });
    await drive.click(header(root, 'Name'));
    await table.update({ data: peopleFor({ sort: 'name', direction: 'desc' }) });
    await drive.key(header(root, 'City'), 'Enter');
    assert.deepEqual(heard, [ask({ sort: 'name' }), ask({ sort: 'name', direction: 'desc' }), ask({ sort: 'city' })]);
    await table.update({ data: peopleFor({ sort: 'city' }) });
    assert.deepEqual(all(root, 'th').map((th) => th.getAttribute('aria-sort')).filter(Boolean), ['none', 'ascending', 'none']);

    heard.length = 0;
    await drive.click(page(root, 3));
    await table.update({ data: peopleFor({ sort: 'city', page: 3 }) });
    assert.equal(one(root, '[aria-label="Next page"]').disabled, true, 'no page after the last');
    await drive.click(one(root, '[aria-label="Previous page"]'));
    await table.update({ data: peopleFor({ sort: 'city', page: 2 }) });
    await drive.click(header(root, 'City'));
    assert.deepEqual(heard, [ask({ sort: 'city', page: 3 }), ask({ sort: 'city', page: 2 }), ask({ sort: 'city', direction: 'desc' })], 'a sort goes back to the first page');
}

/** A filter's three fields, their count, and what empties them. */
async function filters(drive) {
    const heard = [];
    const table = await drive.mount({ data: peopleFor(), onRequest: (request) => void heard.push(request) });
    const root = table.root();
    const count = () => one(root, '.nk-table-filtercount')?.textContent ?? null;
    assert.deepEqual([count(), chips(root), byText(root, 'Clear filters')], [null, [], undefined]);

    await drive.click(option(root, 'city', 'Lyon'));
    assert.deepEqual(heard, [ask({ filters: { city: 'Lyon' } })], 'a choice is asked at once');
    assert.deepEqual([count(), chips(root)], [null, []], 'the count and the chips are of the rows shown');
    await table.update({ data: peopleFor({ filters: { city: 'Lyon' } }) });
    assert.deepEqual([count(), chips(root)], ['1', ['City: Lyon']]);

    await drive.click(option(root, 'is_active', 'No'));
    assert.deepEqual(heard.at(-1), ask({ filters: { city: 'Lyon', is_active: '0' } }), 'no is a filter too');
    await table.update({ data: peopleFor({ filters: { city: 'Lyon', is_active: '0' } }) });
    assert.deepEqual([count(), chips(root)], ['2', ['City: Lyon', 'Active: No']], 'a chip says what its field says');

    // A chip's cross takes its own filter off, in its field too.
    await drive.click(one(root, '[aria-label="Remove the filter Active"]'));
    assert.deepEqual(heard.at(-1), ask({ filters: { city: 'Lyon' } }));
    assert.equal(one(root, 'input[type=hidden][name="filters.is_active"]').value, '');
    await table.update({ data: peopleFor({ filters: { city: 'Lyon' } }) });
    assert.deepEqual(chips(root), ['City: Lyon']);
    await drive.click(option(root, 'is_active', 'No'));
    await table.update({ data: peopleFor({ filters: { city: 'Lyon', is_active: '0' } }) });

    // "All" gives '', the trash null: both take the filter off.
    await drive.click(option(root, 'city', 'All'));
    assert.deepEqual(heard.at(-1), ask({ filters: { is_active: '0' } }));
    await table.update({ data: peopleFor({ filters: { is_active: '0' } }) });
    await drive.click(one(one(root, 'input[type=hidden][name="filters.is_active"]').parentElement, '[data-slot=select-clear]'));
    assert.deepEqual(heard.at(-1), ask());
    await table.update({ data: peopleFor() });
    assert.equal(count(), null);

    heard.length = 0;
    await drive.type(filterText(root, 'role'), 'ad');
    await drive.type(filterText(root, 'role'), 'adm');
    assert.equal(filterText(root, 'role').value, 'adm');
    await drive.until(() => heard.length > 0);
    assert.deepEqual(heard, [ask({ filters: { role: 'adm' } })], 'a text waits for the last key');
    await table.update({ data: peopleFor({ filters: { role: 'adm' } }) });
    await drive.type(filterText(root, 'joined_on'), '2026-01-01');
    await drive.until(() => heard.length > 1);
    assert.deepEqual(heard.at(-1), ask({ filters: { role: 'adm', joined_on: '2026-01-01' } }));
    await table.update({ data: peopleFor({ search: 'a', filters: { role: 'adm' } }) });

    heard.length = 0;
    await drive.click(byText(root, 'Clear filters'));
    assert.deepEqual(heard, [ask()], 'the search goes with the filters');
    assert.deepEqual([field(root).value, filterText(root, 'role').value], ['', '']);
    await table.update({ data: peopleFor() });
    assert.equal(byText(root, 'Clear filters'), undefined);

    // The chips' own way out, then that of a table left with nothing to show.
    heard.length = 0;
    await table.update({ data: peopleFor({ filters: { role: 'adm' } }) });
    assert.deepEqual(chips(root), ['Role: adm']);
    await drive.click(one(root, '.nk-table-chips > .nk-table-clear'));
    assert.deepEqual(heard, [ask()]);
    await table.update({ data: peopleFor({ search: 'zzz' }) });
    await drive.click(byText(one(root, '.nk-table-empty'), 'Clear filters'));
    assert.deepEqual(heard, [ask(), ask()], 'a search that finds nothing is emptied from there');
}

/** The table fetches: the first page, the looks of it, answers out of turn, errors. */
async function loads(drive) {
    const asked = [];
    const load = (request, { signal }) => {
        const held = deferred();
        asked.push({ request, signal, ...held });
        return held.promise;
    };
    const errors = [];
    const table = await drive.mount({ load, perPage: 4, defaultRequest: { sort: 'name' }, onError: (error) => errors.push(error.message) }, { strict: false });
    const root = table.root();
    assert.deepEqual(asked.map(({ request }) => request), [ask({ sort: 'name' })], 'the first page');
    assert.equal(one(root, 'table').getAttribute('aria-busy'), 'true');
    assert.equal(one(root, '.nk-table-empty') === null, true, 'nothing found is not said before the answer');
    await drive.wrap(() => asked[0].resolve(peopleFor({ sort: 'name' })));
    assert.deepEqual(names(root), ['Ada', 'Bob', 'Cyd', 'Dee']);
    assert.equal(one(root, 'table').hasAttribute('aria-busy'), false);
    assert.equal(progress(root), 'none');

    // From the click itself: drawing the table again takes its part of the wait.
    const since = performance.now();
    await drive.click(header(root, 'Name'));
    assert.equal(progress(root), 'none', 'an answer that comes at once shows no line');
    await drive.until(() => progress(root) === 'inline-block');
    assert.ok(performance.now() - since >= 180, 'a while after, it says it loads');
    assert.ok([page(root, 2), one(root, '[aria-label="Next page"]')].every((el) => !el.disabled), 'the pages can still be turned: a button waits for its own move');
    assert.deepEqual(names(root), ['Ada', 'Bob', 'Cyd', 'Dee'], 'over the rows of before');
    await drive.click(header(root, 'City'));
    assert.deepEqual(asked.slice(1).map(({ request, signal }) => [request.sort, request.direction, signal.aborted]), [['name', 'desc', true], ['city', 'asc', false]], 'the first is given up');
    await drive.wrap(() => asked[2].resolve(peopleFor({ sort: 'city' })));
    await drive.wrap(() => asked[1].resolve(peopleFor({ sort: 'name', direction: 'desc' })));
    assert.equal(header(root, 'City').getAttribute('aria-sort'), 'ascending', 'an answer that comes late is dropped');
    const shown = names(root);

    await drive.click(page(root, 2));
    assert.deepEqual([page(root, 2), page(root, 3), one(root, '[aria-label="Next page"]')].map((el) => el.disabled), [true, true, false], 'the numbers wait together, not the arrows');
    await drive.wrap(() => asked[3].reject(new Error('Down')));
    assert.equal(page(root, 2).disabled, false);
    assert.deepEqual(errors, ['Down']);
    assert.deepEqual(names(root), shown, 'the rows stay');
    assert.equal(progress(root), 'none');
    assert.equal(one(root, '[aria-current=page]').textContent.trim(), '1');
    await drive.click(header(root, 'City'));
    assert.deepEqual(asked[4].request, ask({ sort: 'city', direction: 'desc' }), 'and the next request starts from them');
    await drive.wrap(() => asked[4].reject(new DOMException('Aborted', 'AbortError')));

    await drive.click(page(root, 3));
    await table.unmount();
    assert.equal(asked[5].signal.aborted, true, 'nobody is left to answer');
    asked[5].resolve(peopleFor({ page: 3 }));
    await drive.pause(20);
    assert.deepEqual(errors, ['Down', 'Aborted']);
}

/** Under StrictMode, and with rows already there. */
async function starts(drive) {
    let calls = 0;
    const load = async (request) => {
        calls++;
        return peopleFor(request);
    };
    const table = await drive.mount({ load }, { strict: true });
    await drive.until(() => names(table.root()).length === 4);
    assert.deepEqual(names(table.root()), ['Ada', 'Bob', 'Cyd', 'Dee']);
    calls = 0;
    const given = await drive.mount({ load, data: peopleFor({ page: 2 }) }, { strict: true });
    await drive.pause(20);
    assert.equal(calls, 0, 'given rows: nothing to ask for');
    await drive.click(page(given.root(), 3));
    await drive.pause(20);
    assert.deepEqual([calls, names(given.root())], [1, ['Ivy', 'Jan', 'Kim']]);
    await drive.wrap(() => window.dispatchEvent(new window.CustomEvent('table-refresh')));
    await drive.pause(20);
    assert.deepEqual(names(given.root()), ['Ada', 'Bob', 'Cyd', 'Dee'], 'table-refresh asks for the first page again');
    await given.update({ perPage: 6 });
    await drive.pause(20);
    assert.equal(names(given.root()).length, 6, 'another size of page');
}

/** Rows given and nobody to ask: they are shown as they are. */
async function shows(drive) {
    const table = await drive.mount({ data: peopleFor({ page: 2 }) });
    const root = table.root();
    assert.deepEqual(names(root), ['Eve', 'Fay', 'Gus', 'Hal']);
    assert.deepEqual([field(root), one(root, '[aria-label=Filters]'), one(root, 'nav button'), one(root, 'th[aria-sort]'), one(root, 'th.cursor-pointer'), one(root, '[role=checkbox][aria-label]')], [null, null, null, null, null, null]);
    assert.ok(columnBox(root, 'City'), 'its columns can still be hidden');
    assert.equal(one(root, 'nav').textContent.trim(), '5–8 of 11', 'where they stand is said, without the pages');
    await table.update({ data: peopleFor({ filters: { city: 'Lyon' }, search: 'zzz' }) });
    assert.deepEqual([chips(root), byText(root, 'Clear filters'), one(root, 'nav')], [[], undefined, null], 'nor filters nobody can take off');
}

/** The foot: how many, on one page too; the page the rows went from. */
async function counts(drive) {
    const table = await drive.mount({ data: peopleFor({ perPage: 20 }), onRequest: () => {} });
    const said = () => one(table.root(), 'nav')?.textContent.trim() ?? null;
    assert.deepEqual([said(), one(table.root(), 'nav button')], ['11 results', null]);
    await table.update({ data: peopleFor({ search: 'ada' }) });
    assert.equal(said(), '1 result');
    await table.update({ data: peopleFor({ search: 'zzz' }) });
    assert.equal(said(), null);
    await table.update({ data: peopleFor({ page: 9 }) });
    assert.ok(said().startsWith('0 of 11'), said());
    assert.equal(one(table.root(), '[aria-label="Previous page"]').disabled, false, 'and the way back');
}

/** Rows ticked one by one, by page, all of them; what the app hears. */
async function ticks(drive) {
    const heard = [];
    const acted = [];
    const table = await drive.mount({
        data: peopleFor(),
        onRequest: () => {},
        bulkActions: BULK,
        onSelectedChange: (keys, info) => heard.push([keys, info.all]),
        onBulkAction: (key, rows) => void acted.push([key, rows]),
    });
    const root = table.root();
    assert.equal(banner(root), null, 'nothing to do with no row');
    assert.deepEqual(boxes(root).map((box) => box.getAttribute('aria-label')), ['Select Ada', 'Select Bob', 'Select Cyd', 'Select Dee']);

    await drive.click(boxes(root)[1]);
    assert.deepEqual([heard, ticked(root), banner(root)], [[[['2'], false]], [false, true, false, false], '1 row selected']);
    assert.deepEqual(all(root, '.nk-table-bar-action').map((el) => [el.textContent.trim(), el.dataset.tone]), [['Export', 'default'], ['Delete them', 'danger']]);
    assert.ok(cellOf(root, 2, 1).parentElement.classList.contains('is-selected'));
    await drive.click(boxes(root)[3]);
    assert.equal(banner(root), '2 rows selected');

    // The page's box: its rows in place of the ones ticked, or all but them.
    await drive.click(pageBox(root));
    assert.deepEqual(heard.at(-1), [['1', '2', '3', '4'], false]);
    assert.equal(banner(root), '4 rows selected | Select all 11 rows');
    await table.update({ data: peopleFor({ page: 2 }) });
    assert.deepEqual([ticked(root), pageBox(root).getAttribute('aria-checked'), banner(root)], [[false, false, false, false], 'false', '4 rows selected'], 'another page: its box is its own, and no "all" from there');
    await drive.click(boxes(root)[0]);
    await table.update({ data: peopleFor() });
    await drive.click(pageBox(root));
    assert.deepEqual(heard.at(-1), [['5'], false], 'unticked: the other pages\' rows stay');

    // Every row of the query, also those never seen.
    await drive.click(pageBox(root));
    await drive.click(byText(root, 'Select all 11 rows'));
    assert.deepEqual(heard.at(-1), [['1', '2', '3', '4'], true]);
    assert.equal(banner(root), 'All 11 rows are selected');
    await table.update({ data: peopleFor({ page: 3 }) });
    assert.deepEqual([ticked(root), pageBox(root).getAttribute('aria-checked')], [[true, true, true], 'true']);
    await drive.click(bulkItem(root, 'Export'));
    await drive.pause(20);
    assert.deepEqual(acted, [['export', { keys: ['1', '2', '3', '4', '9', '10', '11'], all: true, state: { search: '', filters: {}, sort: null, direction: 'asc' } }]]);
    assert.deepEqual([heard.at(-1), banner(root)], [[[], false], null], 'nothing is ticked once it is done');

    // One of them unticked: the ones seen are left, no more "every row".
    await table.update({ data: peopleFor() });
    await drive.click(pageBox(root));
    await drive.click(byText(root, 'Select all 11 rows'));
    await table.update({ data: peopleFor({ page: 2 }) });
    await drive.click(boxes(root)[0]);
    assert.deepEqual(heard.at(-1), [['1', '2', '3', '4', '6', '7', '8'], false]);
    await drive.click(untick(root));
    assert.deepEqual([heard.at(-1), banner(root)], [[[], false], null]);
}

/** "Every row" was of the rows searched then: another search does not take the new ones with it. */
async function ends(drive) {
    const heard = [];
    const acted = [];
    const load = async (request) => peopleFor(request);
    const table = await drive.mount({ data: peopleFor(), load, bulkActions: BULK, onSelectedChange: (keys, info) => heard.push([keys, info.all]), onBulkAction: (key, rows) => void acted.push(rows) });
    const root = table.root();
    await drive.click(pageBox(root));
    await drive.click(byText(root, 'Select all 11 rows'));
    await drive.click(header(root, 'Name'));
    await drive.pause(20);
    assert.equal(banner(root), 'All 11 rows are selected', 'another order is the same rows');
    await drive.type(field(root), 'e');
    await drive.until(() => names(root).length === 2);
    assert.deepEqual(names(root), ['Dee', 'Eve']);
    assert.deepEqual([heard.at(-1), banner(root), ticked(root)], [[['1', '2', '3', '4'], false], '4 rows selected', [true, false]]);
    await drive.click(bulkItem(root, 'Delete them'));
    await drive.pause(20);
    assert.deepEqual(acted, [{ keys: ['1', '2', '3', '4'], all: false, state: { search: 'e', filters: {}, sort: 'name', direction: 'asc' } }]);
}

/** The app holds the keys. */
async function held(drive) {
    const heard = [];
    const table = await drive.mount({ data: peopleFor(), selected: ['3'], onSelectedChange: (keys) => heard.push(keys) });
    const root = table.root();
    assert.deepEqual([ticked(root), banner(root), all(root, '.nk-table-bar-action, .nk-table-bar-rule').length], [[false, false, true, false], '1 row selected', 0], 'boxes and how many, without an action too');
    await drive.click(boxes(root)[0]);
    assert.deepEqual([heard, ticked(root)], [[['3', '1']], [false, false, true, false]], 'told, not taken');
    await table.update({ selected: ['3', '1'] });
    assert.deepEqual(ticked(root), [true, false, true, false]);
    await drive.click(pageBox(root));
    await table.update({ selected: heard.at(-1) });
    await drive.click(byText(root, 'Select all 11 rows') ?? pageBox(root));
    await table.update({ selected: ['2'] });
    assert.equal(banner(root), '1 row selected', 'other keys given: not every row any more');
}

/** An action asks first, waits, and says when it fails. */
async function acts(drive) {
    const errors = [];
    const acted = [];
    let answer = deferred();
    const asked = [];
    const was = window.confirm;
    let says = false;
    window.confirm = (text) => {
        asked.push(text);
        return says;
    };
    try {
        const table = await drive.mount({
            data: peopleFor(),
            onRequest: () => {},
            onError: (error) => errors.push(error.message),
            defaultSelected: ['1'],
            bulkActions: [{ label: 'Send mail', confirm: 'Send it?' }, { label: 'Never', visible: () => false }],
            onBulkAction: (key, { keys }) => {
                acted.push([key, keys]);
                return answer.promise;
            },
            actions: [
                { label: 'Archive', icon: drive.icon(), onClick: (key, row) => void acted.push([key, row.cells.name.text]) },
                { label: 'Delete', icon: drive.icon(), confirm: { title: 'Delete?', message: 'For good.' }, onClick: (key) => (acted.push(['delete', key]), answer.promise), enabled: (row) => row.key !== '2' },
                { label: 'See', icon: drive.icon(), href: (row) => (row.key === '1' ? ' java\nscript:alert(1)' : `/see/${row.key}`), enabled: (row) => row.key !== '3' },
            ],
            toolbarActions: [{ label: 'Import', onClick: () => void acted.push(['import']) }, { label: 'Hidden', visible: false }, { label: 'Off', href: 'javascript:alert(1)' }],
        });
        const root = table.root();
        const button = (row, name) => one(cellOf(root, row, 7), `[aria-label="${name}"]`);

        await drive.click(bulkItem(root, 'Send mail'));
        await drive.pause(20);
        assert.deepEqual([asked, acted], [['Send it?'], []], 'no: nothing is done');
        says = true;
        await drive.click(bulkItem(root, 'Send mail'));
        await drive.pause(20);
        assert.deepEqual([acted, one(root, 'table').getAttribute('aria-busy'), banner(root)], [[['send_mail', ['1']]], 'true', '1 row selected']);
        assert.equal(bulkItem(root, 'Send mail').disabled, true, 'not twice');
        await drive.wrap(() => answer.reject(new Error('Refused')));
        await drive.pause(20);
        assert.deepEqual([errors, banner(root), one(root, 'table').hasAttribute('aria-busy')], [['Refused'], '1 row selected', false], 'refused: what was ticked stays');
        assert.deepEqual([bulkItem(root, 'Send mail').disabled, bulkItem(root, 'Never')], [false, undefined]);

        acted.length = 0;
        asked.length = 0;
        await drive.click(button(2, 'Archive'));
        await drive.pause(20);
        assert.deepEqual(acted, [['2', 'Bob']]);
        assert.equal(button(2, 'Delete').disabled, true);
        answer = deferred();
        await drive.click(button(1, 'Delete'));
        await drive.pause(20);
        assert.deepEqual([asked, acted.at(-1), button(1, 'Delete').getAttribute('aria-busy'), button(3, 'Delete').getAttribute('aria-busy')], [['Delete?\n\nFor good.'], ['delete', '1'], 'true', 'false'], 'its own button waits');
        await drive.click(button(1, 'Delete'));
        await drive.pause(20);
        assert.equal(acted.length, 2, 'pressed twice, done once');
        await drive.wrap(() => answer.resolve());
        await drive.pause(20);
        assert.equal(button(1, 'Delete').getAttribute('aria-busy'), 'false');

        assert.deepEqual([1, 2, 3].map((row) => [button(row, 'See').getAttribute('href'), button(row, 'See').getAttribute('aria-disabled')]), [[null, null], ['/see/2', null], [null, 'true']], 'no address that runs a script, none when it is off');
        await drive.click(byText(root, 'Import'));
        await drive.pause(20);
        assert.deepEqual([acted.at(-1), byText(root, 'Hidden'), byText(root, 'Off', 'a, button')?.getAttribute('href')], [['import'], undefined, null]);
    } finally {
        window.confirm = was;
    }
}

/** The bar holds three actions; past three, two and the rest in a menu. None to show: no bar. */
async function more(drive) {
    const acted = [];
    const actions = ['One', 'Two', 'Three', 'Four'].map((label) => ({ label, variant: label === 'Four' ? 'danger-soft' : undefined }));
    const props = { data: peopleFor(), onRequest: () => {}, defaultSelected: ['1'], onBulkAction: (key, { keys }) => void acted.push([key, keys]) };
    const table = await drive.mount({ ...props, bulkActions: actions.slice(0, 3) });
    const root = table.root();
    const shown = () => all(root, '.nk-table-bar-action').map((el) => el.textContent.trim());
    const listed = () => all(root, '.nk-table-bar [data-slot=dropdown-item]').map((el) => el.textContent.trim());
    assert.deepEqual([shown(), listed()], [['One', 'Two', 'Three'], []]);
    await table.update({ bulkActions: actions });
    assert.deepEqual([shown(), listed()], [['One', 'Two'], ['Three', 'Four']]);
    await drive.click(one(root, '.nk-table-bar button[aria-label="Bulk actions"]'));
    await drive.click(bulkItem(root, 'Four'));
    await drive.pause(20);
    assert.deepEqual([acted, banner(root)], [[['four', ['1']]], null]);
    await drive.click(boxes(root)[1]);
    assert.equal(banner(root), '1 row selected');
    await table.update({ bulkActions: actions.map((action) => ({ ...action, visible: false })) });
    assert.equal(banner(root), null, 'nothing can be done: no bar');
}

/** Under a DialogProvider, the kit's own dialog asks. */
async function dialogs(drive) {
    const acted = [];
    const table = await drive.mount({ data: peopleFor(), actions: [{ label: 'Delete', icon: drive.icon(), variant: 'danger', confirm: { title: 'Delete Ada?', confirmText: 'Yes, delete' }, onClick: (key) => void acted.push(key) }] }, { dialog: true });
    const root = table.root();
    await drive.click(one(root, '[aria-label=Delete]'));
    await drive.until(() => document.body.textContent.includes('Delete Ada?'));
    assert.deepEqual(acted, []);
    await drive.click(byText(document.body, 'Yes, delete'));
    await drive.until(() => acted.length === 1);
    assert.deepEqual(acted, ['1']);
}

/** A cell edited: what the app is given, and what waits on it. */
async function edits(drive) {
    const asked = [];
    const saved = [];
    const errors = [];
    let answer = deferred();
    const load = async (request) => {
        asked.push(request);
        const data = peopleFor(request);
        for (const [row, column, value] of saved) data.rows.filter((one) => one.key === row).forEach((one) => (one.cells[column] = { value, text: typeof value === 'string' ? value : null }));
        return data;
    };
    const table = await drive.mount({
        data: peopleFor(),
        load,
        onError: (error) => errors.push(error.message),
        columnOptions: { name: { editable: true }, is_active: { editable: true }, joined_on: { editable: true } },
        onUpdate: (row, column, value) => {
            saved.push([row, column, value]);
            return answer.promise;
        },
    });
    const root = table.root();
    const edited = (row, column) => one(cellOf(root, row, column), '.nk-table-editor');
    await drive.key(one(cellOf(root, 1, 1), '.cursor-text'), 'Enter');
    assert.equal(document.activeElement, edited(1, 1), 'opened with the keyboard');
    assert.equal(edited(1, 1).getAttribute('aria-label'), 'Name');
    await drive.type(edited(1, 1), 'Ada L.');
    await drive.key(edited(1, 1), 'Enter');
    assert.deepEqual([saved, asked, one(root, 'table').getAttribute('aria-busy')], [[['1', 'name', 'Ada L.']], [], 'true'], 'one update, waited for');
    assert.equal(document.activeElement, one(cellOf(root, 1, 1), '.cursor-text'), 'the focus back on the cell');
    await drive.wrap(() => answer.resolve());
    await drive.until(() => names(root)[0] === 'Ada L.');
    assert.deepEqual(asked, [ask()], 'then the page as the server has it');

    answer = deferred();
    await drive.click(one(cellOf(root, 2, 4), '.cursor-pointer'));
    assert.deepEqual(saved.at(-1), ['2', 'is_active', true], 'a yes or no turns over at a click');
    await drive.wrap(() => answer.reject(new Error('Locked')));
    await drive.pause(20);
    assert.deepEqual([errors, asked.length], [['Locked'], 1], 'refused: nothing asked again');

    await drive.click(one(cellOf(root, 1, 5), '.cursor-text'));
    assert.equal(edited(1, 5).value, '2026-01-01');
    const heard = [];
    const listen = (event) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await drive.key(edited(1, 5), 'Escape');
    window.removeEventListener('keydown', listen);
    assert.deepEqual([saved.length, heard], [2, []], 'left as it was, and a modal around the table stays');

    // The rows are keyed: an open field stays with its row when they are sorted.
    await drive.click(one(cellOf(root, 2, 1), '.cursor-text'));
    await drive.type(edited(2, 1), 'Bobby');
    const open = edited(2, 1);
    await table.update({ data: peopleFor({ sort: 'name', direction: 'desc', page: 3 }) });
    assert.deepEqual([names(root)[1], all(root, '.nk-table-editor').find((el) => el.value === 'Bobby') === open], ['Bob', true], 'the same field, on the same row');

    // Without onUpdate, nothing to save to: nothing is edited.
    await table.update({ onUpdate: undefined });
    assert.equal(one(root, '.nk-table-editor'), null);
}

/** Columns hidden and shown again, as the menu says. */
async function hides(drive) {
    const data = peopleFor();
    data.columns[2].visible = false;
    const table = await drive.mount({ data, onRequest: () => {} });
    const root = table.root();
    const shown = () => all(root, 'thead th').map((th) => th.textContent.trim());
    assert.deepEqual([shown(), columnBox(root, 'Role').getAttribute('aria-checked')], [['Name', 'City', 'Active', 'Joined'], 'false'], 'a column the server hides starts hidden');
    await drive.click(columnBox(root, 'Role'));
    for (const name of ['City', 'Active', 'Joined', 'Role']) await drive.click(columnBox(root, name));
    assert.deepEqual(shown(), ['Name']);
    assert.ok(columnBox(root, 'City'), 'the menu stays for the last one, to bring them back');
    await drive.click(columnBox(root, 'City'));
    assert.deepEqual(shown(), ['Name', 'City']);
    const found = peopleFor({ search: 'a' });
    await table.update({ data: found });
    assert.equal(shown().length, 5, 'all of them while a search holds, as in Blade');
    await table.update({ data: peopleFor() });
    assert.deepEqual(shown(), ['Name', 'City']);
}

/** A column's edge dragged: this table's cells only, no sort, nothing left behind. */
async function resizes(drive) {
    const back = columnsWide(window);
    const live = new Map();
    const { addEventListener, removeEventListener } = document;
    document.addEventListener = function (name, ...rest) {
        live.set(name, (live.get(name) ?? 0) + 1);
        return addEventListener.call(this, name, ...rest);
    };
    document.removeEventListener = function (name, ...rest) {
        live.set(name, (live.get(name) ?? 0) - 1);
        return removeEventListener.call(this, name, ...rest);
    };
    try {
        const heard = [];
        const props = { data: peopleFor(), bulkActions: BULK, onRequest: (request) => void heard.push(request), columnOptions: { name: { resizable: true }, joined_on: { resizable: true } } };
        const other = await drive.mount({ data: peopleFor() });
        const table = await drive.mount(props);
        const root = table.root();
        const point = (type, clientX, more = {}) => new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, ...more });
        const edge = () => one(header(root, 'Name'), '.nk-table-resize');
        assert.equal(one(header(root, 'Joined'), '.nk-table-resize'), null, 'none on the last column');
        const before = other.root().outerHTML;

        await drive.fire(edge(), point('pointerdown', 100, { button: 2 }));
        await drive.fire(document, point('pointermove', 160));
        assert.equal(header(root, 'Name').style.width, '150px', 'the main button only');

        await drive.fire(edge(), point('pointerdown', 100));
        assert.equal(document.body.style.cursor, 'col-resize');
        await drive.fire(document, point('pointermove', 160));
        assert.deepEqual([header(root, 'Name').style.width, cellOf(root, 1, 2).style.width, cellOf(root, 1, 3).style.width], ['210px', '210px', '']);
        assert.equal(other.root().outerHTML, before, 'the other table of the page is left alone');
        // A browser sends the click right behind the button let go, to the header under both.
        await drive.wrap(() => {
            document.dispatchEvent(point('pointerup', 160));
            header(root, 'Name').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
        });
        assert.deepEqual([heard, document.body.style.cursor], [[], ''], 'the click that ends the drag sorts nothing');
        await drive.pause(20);
        await table.update({ data: peopleFor({ page: 2 }) });
        assert.deepEqual([header(root, 'Name').style.width, cellOf(root, 4, 2).style.width], ['210px', '210px'], 'kept from page to page');
        await drive.click(header(root, 'Name'));
        assert.equal(heard.length, 1);

        await drive.fire(edge(), point('pointerdown', 100));
        const held = live.get('pointermove');
        await table.unmount();
        assert.deepEqual([held, live.get('pointermove'), live.get('pointerup'), document.body.style.cursor, document.body.style.userSelect], [1, 0, 0, '', ''], 'taken away in the middle: no listener left');
    } finally {
        Object.assign(document, { addEventListener, removeEventListener });
        delete document.addEventListener;
        delete document.removeEventListener;
        back();
    }
}

const cellsOf = (types) => ({
    columns: Object.entries(types).map(([key, [type]]) => ({ ...columns[0], key, label: key, type, sortable: false, searchable: false, filter: null })),
    rows: [{ key: '1', cells: Object.fromEntries(Object.entries(types).map(([key, [, cell]]) => [key, cell])) }],
    pagination: { page: 1, perPage: 10, total: 1, lastPage: 1, from: 1, to: 1 },
    state: { search: '', filters: {}, sort: null, direction: 'asc' },
});

/** What a cell may hold, and what it may not do. */
async function cells(drive) {
    const link = (url, linkType = null) => ['link', { value: null, text: 'Go', url, target: '_self', linkType }];
    const image = (value) => ['image', { value, text: null, alt: 'A', avatar: false }];
    const table = await drive.mount({
        data: cellsOf({
            text: ['text', { value: null, text: '<img src=x onerror=alert(1)>' }],
            good: link('https://example.test/a?b=1'), near: link('people/1?x=a:b'), mail: link('ada@example.test', 'email'), phone: link('+33 (0)6 12', 'phone'),
            bad: link('javascript:alert(1)'), upper: link('JaVaScRiPt:alert(1)'), spaced: link('\u0001 \tjava\nscript:alert(1)'), data: link('data:text/html,x'), vb: link('vbscript:x'),
            picture: image('/a.png'), drawn: image('data:image/png;base64,AA=='), run: image('javascript:alert(1)'), page: image('data:text/html,x'),
            colour: ['color', { value: 'red;background:url(x)', text: null }],
            tags: ['array', { value: ['<b>a</b>', { a: 1 }], text: null }],
            own: ['text', { value: 7, text: '7' }],
            badge: ['badge', { value: 'x', text: 'X', color: 'constructor', icon: 'toString' }],
        }),
        renderCell: { own: (cell, row, column) => drive.h('em', { key: 'own' }, `${column.key} ${cell.value} of ${row.key}`) },
    });
    const root = table.root();
    const at = (key) => cellOf(root, 1, all(root, 'th').findIndex((th) => th.textContent === key) + 1);
    assert.equal(at('text').textContent, '<img src=x onerror=alert(1)>');
    assert.equal(one(at('text'), 'img'), null);
    const href = (key) => one(at(key), 'a').getAttribute('href');
    assert.deepEqual(['good', 'near', 'mail', 'phone'].map(href), ['https://example.test/a?b=1', 'people/1?x=a:b', 'mailto:ada@example.test', 'tel:+330612']);
    assert.deepEqual(['bad', 'upper', 'spaced', 'data', 'vb'].map(href), [null, null, null, null, null]);
    assert.deepEqual(['picture', 'drawn', 'run', 'page'].map((key) => one(at(key), 'img')?.getAttribute('src') ?? null), ['/a.png', 'data:image/png;base64,AA==', null, null]);
    assert.equal(at('colour').textContent, '#000000');
    assert.deepEqual(all(at('tags'), 'span').map((el) => el.textContent), ['<b>a</b>', '{"a":1}']);
    assert.equal(at('own').innerHTML.replace(/<!--.*?-->/g, ''), '<em>own 7 of 1</em>');
    assert.equal(at('badge').textContent, 'X');
}

/** A tick, a key in the search: the rows whose look is the same are not drawn again. */
async function keeps(drive) {
    const data = peopleFor({ perPage: 100 });
    data.rows = Array.from({ length: 100 }, (_, i) => ({ ...structuredClone(people[i % 11]), key: String(i + 1) }));
    let drawn = 0;
    const renderCell = { city: (cell) => (drawn++, cell.text) };
    const table = await drive.mount({ data, bulkActions: BULK, onRequest: () => {}, renderCell, actions: [{ label: 'See', icon: drive.icon(), href: '/' }] }, { strict: false });
    const root = table.root();
    assert.equal(drawn, 100);
    await drive.click(boxes(root)[41]);
    assert.equal(ticked(root)[41], true);
    assert.equal(drawn, 101, 'a tick draws one row');
    await drive.type(field(root), 'a');
    assert.equal(drawn, 101, 'a key in the search none');
    await drive.click(columnBox(root, 'Role'));
    assert.equal(drawn, 201, 'a column hidden, all of them');
}

/** Gone with a search on its way: nothing is asked, nothing listens. */
async function leaves(drive) {
    const heard = [];
    const table = await drive.mount({ data: peopleFor(), onRequest: (request) => void heard.push(request) });
    await drive.type(field(table.root()), 'a');
    await drive.type(filterText(table.root(), 'role'), 'a');
    await table.unmount();
    await drive.pause(400);
    window.dispatchEvent(new window.CustomEvent('table-refresh'));
    assert.deepEqual(heard, []);
}

/** The app's words, its class and attributes, and its own nodes. */
async function takes(drive) {
    const table = await drive.mount({ data: peopleFor(), onRequest: () => {}, bulkActions: BULK, id: 'people', 'data-test': 'x', className: 'mt-4', toolbar: drive.h('b', { key: 'b' }, 'Mine') }, { locale: 'fr' });
    const root = table.root();
    assert.deepEqual([root.id, root.getAttribute('data-test'), root.className.split(' ').at(-1), root.className.split(' ')[0]], ['people', 'x', 'mt-4', 'nk-table']);
    assert.equal(all(root, 'b').at(-1).textContent, 'Mine');
    assert.deepEqual([field(root).placeholder, pageBox(root).getAttribute('aria-label'), all(root, '.nk-table-tool').map((el) => el.textContent.trim())], ['Rechercher...', 'Tout sélectionner', ['Filtres', 'Colonnes']]);
    await drive.click(boxes(root)[0]);
    assert.equal(banner(root), '1 ligne sélectionnée');
    assert.deepEqual([one(root, '.nk-table-bar').getAttribute('aria-label'), one(root, '.nk-table-bar > .nk-table-iconbtn').getAttribute('aria-label')], ['Actions groupées', 'Tout désélectionner']);
    assert.ok(one(root, '[aria-label="Page suivante"]') && one(root, '[aria-label="Page précédente"]'));
    await table.update({ data: peopleFor({ filters: { city: 'Lyon' } }) });
    assert.ok(one(root, '[aria-label="Retirer le filtre City"]'));
    await table.update({ data: peopleFor() });

    const config = { components: { table: { rounded: 'none', density: 'compact' } } };
    const [plain, own] = [await drive.mount({ data: peopleFor() }, { config }), await drive.mount({ data: peopleFor(), rounded: '2xl' }, { config })];
    assert.ok(plain.root().classList.contains('rounded-none') && all(plain.root(), 'td')[0].classList.contains('py-1'), "the kit's config gives the look");
    assert.ok(own.root().classList.contains('rounded-2xl'), 'and a prop wins over it');
}

/** Laravel's page numbers, for each page of 2 to 30. */
export async function checkPageWindow() {
    // From the source the packages bundle, as coverage.mjs reads the class tables.
    await import('../../../tests/js/support/resolve-ts.mjs');
    const { pageWindow } = await import('../src/table-view.ts');
    assert.ok(tablePages.length > 400);
    for (const { lastPage, page: at, items } of tablePages) assert.deepEqual(pageWindow(lastPage, at), items, `page ${at} of ${lastPage}`);
}

export const TABLE_CHECKS = Object.entries({ requests, filters, loads, starts, shows, counts, ticks, ends, held, acts, more, dialogs, edits, hides, resizes, cells, keeps, leaves, takes });
