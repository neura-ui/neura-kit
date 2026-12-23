import assert from 'node:assert/strict';

/**
 * The data widgets where the components part from the views on purpose, or where the views have
 * nothing to hold them to (new data after the first drawing): shared/src/data.ts says why.
 * `drive` mounts a component by name and updates its props, in React or in Vue.
 */

const keys = (root) => [...root.querySelectorAll('.nk-json-row')].map((row) => (row.querySelector('.nk-json-more').style.display === 'none' ? row.querySelector('.nk-json-key').textContent : 'MORE'));
const key = (el, name) => {
    const event = new el.ownerDocument.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
};

/** A key with a dot beside the key it names a path for: both rows drawn, each its own. */
export async function checkJsonDottedKeys(drive) {
    const viewer = await drive.mount('JsonViewer', { data: { 'a.b': 'dotted', a: { b: 'nested' } }, defaultExpandDepth: 2 });
    assert.deepEqual(keys(viewer.current()), ['root', 'a.b', 'a', 'b']);
    await drive.click(viewer.current().querySelectorAll('.nk-json-row')[1]);
    assert.equal(viewer.current().querySelectorAll('.nk-json-row.is-current').length, 1, 'one row selected');
    assert.equal(viewer.current().querySelector('.nk-json-row.is-current .nk-json-preview').textContent, '"dotted"');
    assert.equal(viewer.current().querySelector('.nk-json-path-text').textContent, 'root.a.b', 'the path it shows');
    await drive.key(viewer.current().querySelector('.nk-json-tree'), 'ArrowLeft');
    assert.equal(viewer.current().querySelector('.nk-json-row.is-current .nk-json-key').textContent, 'root', 'left goes to its parent, the root');
}

/** Enter and Space on a button of the viewer are the button's: the selected row stays as it was. */
export async function checkJsonButtonKeys(drive) {
    const viewer = await drive.mount('JsonViewer', { data: { list: [1, 2, 3] }, pageSize: 2, defaultExpandDepth: 2 });
    const before = keys(viewer.current());
    assert.deepEqual(before, ['root', 'list', '0', '1', 'MORE']);
    const more = [...viewer.current().querySelectorAll('.nk-json-more')].find((button) => button.style.display !== 'none');
    assert.equal((await drive.key(more, 'Enter')).defaultPrevented, false, 'Enter left to the button');
    assert.equal((await drive.key(viewer.current().querySelector('.nk-json-path button'), ' ')).defaultPrevented, false, 'Space left to the button');
    assert.deepEqual(keys(viewer.current()), before, 'the root still open');
    assert.equal((await drive.key(more, 'ArrowDown')).defaultPrevented, true, 'the other keys still move the selection');
}

/** JSON text is decoded; its `{}` stays an object. */
export async function checkJsonText(drive) {
    const viewer = await drive.mount('JsonViewer', { data: '{"empty": {}, "list": [], "n": 1}' });
    const previews = [...viewer.current().querySelectorAll('.nk-json-row')].map((row) => `${row.querySelector('.nk-json-key').textContent} ${row.querySelector('.nk-json-preview').textContent} ${row.querySelector('.nk-json-meta').textContent}`.trim());
    assert.deepEqual(previews, ['root {…} 3 keys', 'empty {…} 0 keys', 'list […] 0 items', 'n 1']);
}

/** New data: the tree built again; what the user opened, the pages shown and the selection kept by their path. */
export async function checkJsonNewData(drive) {
    const viewer = await drive.mount('JsonViewer', { data: { user: { name: 'Ada' }, list: [1, 2, 3] }, pageSize: 2 });
    assert.deepEqual(keys(viewer.current()), ['root', 'user', 'list']);
    const rows = () => viewer.current().querySelectorAll('.nk-json-row');
    await drive.click(rows()[1].querySelector('.nk-json-chevron'));
    await drive.click(rows()[3].querySelector('.nk-json-chevron'));
    await drive.click([...viewer.current().querySelectorAll('.nk-json-more')].find((button) => button.style.display !== 'none'));
    await drive.click(rows()[2]);
    assert.deepEqual(keys(viewer.current()), ['root', 'user', 'name', 'list', '0', '1', '2']);
    await viewer.update({ data: { user: { name: 'Ada', age: 36 }, list: [1, 2, 3, 4, 5], extra: { x: 1 } }, pageSize: 2 });
    // Pages of two: the root's third key waits behind its own "Show more".
    assert.deepEqual(keys(viewer.current()), ['root', 'user', 'name', 'age', 'list', '0', '1', '2', '3', 'MORE', 'MORE'], 'user and list still open, two pages');
    assert.equal(viewer.current().querySelector('.nk-json-row.is-current .nk-json-key').textContent, 'name', 'the selection kept');
    await drive.click([...viewer.current().querySelectorAll('.nk-json-more')].filter((button) => button.style.display !== 'none')[1]);
    assert.deepEqual(keys(viewer.current()).slice(-1), ['extra'], 'a new branch, shut');
    await viewer.update({ data: { other: true }, pageSize: 2 });
    assert.deepEqual(keys(viewer.current()), ['root', 'other']);
    assert.equal(viewer.current().querySelector('.nk-json-row.is-current .nk-json-key').textContent, 'root', 'a selection gone: the root');
}

const RINGS = {
    metrics: [{ id: 'move', label: 'Move', unit: 'kcal', goal: 400 }, { id: 'stand', label: 'Stand', unit: 'h', goal: 12, color: 'sky' }],
    days: [{ id: 'mon', label: 'Monday', short: 'M', values: { move: 100, stand: 3 } }, { id: 'tue', label: 'Tuesday', short: 'T', values: { move: 500, stand: 6 } }],
};
const opacities = (root) => [...root.querySelectorAll('g[data-ring]')].map((group) => group.style.opacity);

/** A goal pointed at in the legend dims the other goals and their rings (the view's rings dim only while they move). */
export async function checkRingsHoverDims(drive) {
    const rings = await drive.mount('ActivityRings', RINGS);
    const rows = () => rings.current().querySelectorAll('.nk-rings-row');
    assert.deepEqual(opacities(rings.current()), ['1', '1']);
    await drive.enter(rows()[1]);
    assert.deepEqual([...rows()].map((row) => row.classList.contains('is-dim')), [true, false], 'the other goal dimmed');
    assert.deepEqual(opacities(rings.current()), ['0.2', '1'], 'and its ring');
    await drive.leave(rows()[1]);
    assert.deepEqual(opacities(rings.current()), ['1', '1'], 'all back');
    await drive.enter(rings.current().querySelector('g[data-ring="move"] > circle'));
    assert.deepEqual(opacities(rings.current()), ['1', '0.2'], 'a ring pointed at dims the others');
    assert.deepEqual([...rows()].map((row) => row.classList.contains('is-dim')), [false, true]);
}

/** A day chosen and a goal focused reach the callbacks, with the events' details. */
export async function checkRingsCallbacks(drive) {
    const heard = [];
    const rings = await drive.mount('ActivityRings', { ...RINGS, onDayChange: (detail) => heard.push(['day', detail]), onFocusChange: (detail) => heard.push(['focus', detail]) });
    await drive.click(rings.current().querySelector('.nk-rings-day'));
    await drive.click(rings.current().querySelector('.nk-rings-row'));
    await drive.click(rings.current().querySelector('.nk-rings-row'));
    assert.deepEqual(heard, [['day', { day: 'mon' }], ['focus', { metric: 'move' }], ['focus', { metric: null }]]);
    assert.equal(rings.current().ownerDocument.activeElement, rings.current().querySelector('.nk-rings-day'), 'the day chosen focused');
}

const TREE = () => [
    { id: 'src', type: 'folder', name: 'src', children: [
        { id: 'lib', type: 'folder', name: 'lib', children: [{ id: 'util', type: 'file', name: 'util.ts' }] },
        { id: 'app', type: 'file', name: 'app.ts', icon: 'code' },
    ] },
    { id: 'dest', type: 'folder', name: 'dest', children: [] },
    { id: 'readme', type: 'file', name: 'README.md' },
];
const treeRows = (root) => [...root.querySelectorAll('[role=treeitem]')];
const treeNames = (root) => treeRows(root).map((row) => row.querySelector('span').textContent);
const treeRow = (root, name) => treeRows(root).find((row) => row.querySelector('span').textContent === name);
const heardOn = (root, names) => {
    const heard = [];
    for (const name of names) root.ownerDocument.addEventListener(name, (event) => heard.push([name, event.target.getAttribute('role'), event.detail]));
    return heard;
};

/** A code file and a plain file have their icons (Blade's nested x-if draws the image icon only). */
export async function checkTreeIcons(drive) {
    const items = [
        { id: 'a', type: 'file', name: 'a.ts', icon: 'code' },
        { id: 'b', type: 'file', name: 'b.txt' },
        { id: 'c', type: 'document', name: 'c.png', icon: 'image' },
        { id: 'd', type: 'document', name: 'd.md', icon: 'other' },
        { id: 'e', type: 'link', name: 'e' },
    ];
    const tree = await drive.mount('Tree', { items });
    const icons = treeRows(tree.current()).map((row) => row.children[3].querySelector('path')?.getAttribute('d') ?? null);
    const code = 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4';
    const file = 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z';
    const image = 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z';
    assert.deepEqual(icons, [code, file, image, file, null]);
}

/** A folder is not dropped into its own branch (Blade loses it): no place shown, nothing moved, nothing sent. */
export async function checkTreeOwnBranch(drive) {
    const moved = [];
    const tree = await drive.mount('Tree', { items: TREE(), expandAll: true, onMove: (detail) => moved.push(detail) });
    const heard = heardOn(tree.current(), ['tree:move']);
    const before = treeNames(tree.current());
    await drive.drag(treeRow(tree.current(), 'src'), 'dragstart');
    for (const name of ['lib', 'util.ts']) {
        const over = await drive.drag(treeRow(tree.current(), name), 'dragover', 16);
        assert.equal(over.defaultPrevented, false, `no drop on ${name}`);
        assert.ok([...treeRow(tree.current(), name).querySelectorAll('.absolute')].every((mark) => mark.style.display === 'none'), `no place shown on ${name}`);
        await drive.drag(treeRow(tree.current(), name), 'drop', 16);
    }
    assert.deepEqual(treeNames(tree.current()), before, 'nothing moved');
    assert.deepEqual([moved.length, heard.length], [0, 0], 'nothing sent');
    const over = await drive.drag(treeRow(tree.current(), 'dest'), 'dragover', 16);
    assert.equal(over.defaultPrevented, true, 'another folder takes it');
}

/** With `onlyFolders`, a folder moved keeps its files (Blade moves the copy it shows); the app hears it once. */
export async function checkTreeOnlyFolders(drive) {
    const moved = [];
    const tree = await drive.mount('Tree', { items: TREE(), expandAll: true, onlyFolders: true, onMove: (detail) => moved.push(detail) });
    const heard = heardOn(tree.current(), ['tree:move']);
    assert.deepEqual(treeNames(tree.current()), ['src', 'lib', 'dest']);
    await drive.drag(treeRow(tree.current(), 'lib'), 'dragstart');
    await drive.drag(treeRow(tree.current(), 'dest'), 'dragover', 16);
    await drive.drag(treeRow(tree.current(), 'dest'), 'drop', 16);
    assert.equal(moved.length, 1, 'onMove once');
    assert.equal(heard.length, 1, 'tree:move once');
    assert.equal(heard[0][1], 'treeitem', 'sent from the row');
    const { items, position, target } = moved[0];
    assert.deepEqual([position, target.id], ['inside', 'dest']);
    assert.deepEqual(items.find((item) => item.id === 'dest').children.map((item) => [item.id, item.children.map((child) => child.id)]), [['lib', ['util']]], 'the folder kept its file');
    assert.deepEqual(items.find((item) => item.id === 'src').children.map((item) => item.id), ['app'], 'and its old folder its own');
    assert.deepEqual(treeNames(tree.current()), ['src', 'dest', 'lib']);
}

/** The app's items are not changed in place; new items keep the folders open and the rows selected. */
export async function checkTreeNewItems(drive) {
    const given = TREE();
    const kept = JSON.stringify(given);
    const selected = [];
    const tree = await drive.mount('Tree', { items: given, selectable: true, onSelect: (detail) => selected.push(detail) });
    await drive.click(treeRow(tree.current(), 'src').querySelector('button'));
    await drive.click(treeRow(tree.current(), 'app.ts'));
    assert.deepEqual(selected.map((detail) => [detail.selected, detail.item.id, detail.item.level]), [[['app'], 'app', 1]]);
    await drive.drag(treeRow(tree.current(), 'README.md'), 'dragstart');
    await drive.drag(treeRow(tree.current(), 'dest'), 'dragover', 16);
    await drive.drag(treeRow(tree.current(), 'dest'), 'drop', 16);
    assert.equal(JSON.stringify(given), kept, "the app's items as they were");
    const next = TREE();
    next[0].children[1].label = 'main.ts';
    next[0].children.push({ id: 'new', type: 'file', name: 'new.ts' });
    await tree.update({ items: next, selectable: true });
    assert.deepEqual(treeNames(tree.current()), ['src', 'lib', 'main.ts', 'new.ts', 'dest', 'README.md'], 'the new items, src still open');
    assert.equal(treeRow(tree.current(), 'main.ts').getAttribute('aria-selected'), 'true', 'the row still selected');
}

/** New goals and days reach the rings (the view takes them once); the same ones given again redraw nothing. */
export async function checkRingsNewData(drive) {
    const score = (root) => root.querySelector('.nk-rings-score').textContent;
    const rings = await drive.mount('ActivityRings', { metrics: [], days: [] });
    assert.equal(rings.current().querySelectorAll('g[data-ring]').length, 0);
    await rings.update({ ...RINGS });
    await drive.pause(900);
    assert.equal(rings.current().querySelectorAll('g[data-ring]').length, 2, 'the rings drawn');
    assert.equal(score(rings.current()), '75%', 'the last day, filled');
    assert.deepEqual([...rings.current().querySelectorAll('.nk-rings-day')].map((day) => day.getAttribute('aria-checked')), ['false', 'true']);
    const drawn = rings.current().querySelector('g[data-ring="move"]');
    await rings.update({ metrics: JSON.parse(JSON.stringify(RINGS.metrics)), days: JSON.parse(JSON.stringify(RINGS.days)) });
    assert.equal(rings.current().querySelector('g[data-ring="move"]'), drawn, 'the same data: the same rings');
    const days = JSON.parse(JSON.stringify(RINGS.days));
    days[1].values = { move: 200, stand: 3 };
    await rings.update({ metrics: RINGS.metrics, days });
    await drive.pause(900);
    assert.equal(rings.current().querySelector('g[data-ring="move"]'), drawn, 'new values: the rings kept');
    assert.equal(score(rings.current()), '38%', 'and moved to the new values');
    await rings.update({ metrics: [...RINGS.metrics, { id: 'sleep', label: 'Sleep', unit: 'h', goal: 8 }], days });
    await drive.pause(900);
    assert.deepEqual([...rings.current().querySelectorAll('g[data-ring]')].map((group) => group.getAttribute('data-ring')), ['move', 'stand', 'sleep'], 'a new goal, a new ring');
    assert.equal(rings.current().querySelectorAll('.nk-rings-row').length, 3);
}

/** A goal's colour: any CSS colour as given (oklch too), a colour name as the kit's, none as the ring's own. */
export async function checkRingsColours(drive) {
    const metrics = [
        { id: 'a', label: 'A', goal: 1, color: 'oklch(0.7 0.1 200)' },
        { id: 'b', label: 'B', goal: 1, color: 'sky' },
        { id: 'c', label: 'C', goal: 1, color: '#f59e0b' },
        { id: 'd', label: 'D', goal: 1, color: '' },
    ];
    const rings = await drive.mount('ActivityRings', { metrics, days: [{ id: 'x', label: 'X', short: 'X', values: {} }] });
    const strokes = [...rings.current().querySelectorAll('g[data-ring]')].map((group) => group.querySelector('line').getAttribute('stroke'));
    assert.deepEqual(strokes, ['oklch(0.7 0.1 200)', 'var(--color-sky-500, var(--ring-1))', '#f59e0b', 'var(--ring-3)']);
}
