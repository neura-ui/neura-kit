import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Alpine, cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * The Blade fields and choices between the page and the app, which the frozen states do not
 * show: what a clear or a copy does, what the app hears, and what it sets from code.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

(window as any).t = (key: string) => key;
await import('../../../packages/laravel/resources/js/features/forms/time-dial.ts');
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
Alpine.directive('intersect', () => {});

// A Livewire component: its properties, and what is sent to the server. `wire:model` binds
// through Alpine's x-model, as Livewire's directive does; `.live` sends each change.
const wire = Alpine.reactive({} as Record<string, any>);
const requests: Array<[string, unknown]> = [];
const put = (name: string, value: unknown, live: boolean) => {
    wire[name] = value;
    if (live) requests.push([name, value]);
};
Alpine.magic('wire', () => ({ set: (name: string, value: unknown, live = true) => put(name, value, live) }));
Alpine.interceptInit((el: HTMLElement) => {
    const attribute = [...(el.attributes ?? [])].find(({ name }) => name.startsWith('wire:model'));
    if (!attribute) return;
    Alpine.bind(el, { 'x-model': () => ({ get: () => wire[attribute.value], set: (value: unknown) => put(attribute.value, value, attribute.name.includes('.live')) }) });
});
start();
after(teardown);
afterEach(async () => {
    await cleanup();
    requests.length = 0;
    for (const key of Object.keys(wire)) delete wire[key];
    assert.deepEqual(errors, []);
});

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Longer than settle(): Alpine holds its ticks for a frame while an x-show enters. */
const drawn = () => wait(50);
const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => [...root.querySelectorAll<T>(selector)];
const draw = (html: string) => mount(html).then(async (root) => (await drawn(), root));
/** In an app that holds `state`. */
const inApp = (state: Record<string, unknown>, html: string) => draw(`<div x-data='${JSON.stringify(state)}'>${html}</div>`);
/** A case's markup with attributes on its root. */
const given = (name: string, tag: string, attributes: string) => blade(name).replace(`<${tag}`, `<${tag} ${attributes}`);
const type = async (el: HTMLInputElement | HTMLTextAreaElement, text: string) => {
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
};

test('input: a copy that fails sends clipboard:error and never says "copied"', async () => {
    const heard: Array<[string, unknown]> = [];
    const answers = [false, true];
    (window as any).Clipboard = { copy: async () => answers.shift() };
    const root = await mount(blade('input: buttons, both icons'));
    for (const name of ['clipboard:copied', 'clipboard:error']) root.addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail]));
    root.querySelector('input')!.value = 'secret';
    const button = root.querySelector('button')!;
    button.click();
    await wait(10);
    assert.deepEqual(heard, [['clipboard:error', { error: 'The text could not be copied' }]]);
    assert.equal(button.hasAttribute('data-slot-copied'), false);
    button.click();
    await wait(10);
    assert.deepEqual(heard[1], ['clipboard:copied', { value: 'secret' }]);
    assert.ok(button.hasAttribute('data-slot-copied'));
});

/** A textarea whose text is 20px a line, which happy-dom does not lay out. */
const lines = (area: HTMLTextAreaElement) => Object.defineProperty(area, 'scrollHeight', { get: () => area.value.split('\n').length * 20 });

test('textarea: a value set from code fits it, with x-model and with wire:model', async () => {
    const root = await inApp({ text: 'one' }, given('textarea: default', 'textarea', 'x-model="text"'));
    const area = root.querySelector('textarea')!;
    lines(area);
    data(root).text = 'one\ntwo\nthree';
    await settle();
    assert.equal(area.value, 'one\ntwo\nthree');
    assert.equal(area.style.height, '60px');

    wire.bio = 'one';
    const bound = (await mount(given('textarea: default', 'textarea', 'wire:model.live="bio"'))) as HTMLTextAreaElement;
    lines(bound);
    assert.deepEqual(requests, [], 'nothing sent back as it starts');
    wire.bio = 'one\ntwo';
    await settle();
    assert.equal(bound.style.height, '40px');
    assert.deepEqual(requests, []);
});

test('textarea: a property named "name" or "state" is the app\'s, and its parents hear it typed in', async () => {
    const root = await inApp({ name: 'Ada', state: 'x' }, given('textarea: default', 'textarea', 'x-model="name"'));
    const area = root.querySelector('textarea')!;
    let heard = 0;
    root.addEventListener('input', () => heard++);
    assert.equal(area.value, 'Ada');
    await type(area, 'Grace');
    assert.equal(data(root).name, 'Grace');
    assert.equal(heard, 1);
});

test('checkbox: it follows the app, and sends back only what the user changes', async () => {
    wire.terms = true;
    const box = await draw(given('checkbox: default', 'div', 'wire:model.live="terms"'));
    const ticked = () => box.querySelector('[role=checkbox]')!.getAttribute('aria-checked');
    assert.equal(ticked(), 'true');
    wire.terms = false;
    await drawn();
    assert.equal(ticked(), 'false');
    assert.deepEqual(requests, [], 'nothing the app gave is sent back');
    box.click();
    await drawn();
    assert.equal(ticked(), 'true');
    assert.equal(wire.terms, true);
    assert.ok(requests.length > 0 && requests.every(([, value]) => value === true));
});

test('checkbox: without .live, a change waits for the next request', async () => {
    wire.terms = false;
    const box = await draw(given('checkbox: default', 'div', 'wire:model="terms"'));
    box.click();
    await drawn();
    assert.equal(wire.terms, true);
    assert.deepEqual(requests, []);
});

test('radio group: it follows the app, and sends back only what the user changes', async () => {
    wire.plan = 'free';
    const group = await draw(given('radio: default', 'div', 'wire:model.live="plan"'));
    const chosen = () => all<HTMLInputElement>(group, 'input').find((input) => input.checked)?.value;
    assert.equal(chosen(), 'free');
    wire.plan = 'pro';
    await drawn();
    assert.equal(chosen(), 'pro');
    assert.deepEqual(requests, []);
    group.querySelector<HTMLElement>('label[for="free-plan"]')!.click();
    await drawn();
    assert.equal(wire.plan, 'free');
    assert.ok(requests.length > 0 && requests.every(([, value]) => value === 'free'));
});

test('radio group: the item checked in the view reaches an app that holds none', async () => {
    const root = await inApp({ plan: null }, given('radio: default', 'div', 'x-model="plan"'));
    assert.equal(data(root).plan, 'free');
});

test('two radio groups with the same name and values: each label chooses its own', async () => {
    const root = await draw(`<div>${blade('radio: no name')}${blade('radio: no name')}</div>`);
    const labels = all(root, 'label[for="b-"]');
    labels[1].click();
    await drawn();
    assert.deepEqual(all<HTMLInputElement>(root, 'input[value=b]').map((input) => input.checked), [false, true]);
});

test('radio groups: the arrow keys choose within one, past a disabled item and around its ends', async () => {
    wire.plan = 'free';
    const root = await draw(`<div>${given('radio: default', 'div', 'wire:model="plan"').replaceAll('name="plan"', 'name=""')}${blade('radio: default')}</div>`);
    const [mine, other] = all(root, '[role=radiogroup]');
    const [free, pro, team] = all<HTMLInputElement>(mine, 'input');
    const press = async (radio: HTMLInputElement, key: string, init = {}) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
        radio.dispatchEvent(event);
        await drawn();
        return event.defaultPrevented;
    };
    assert.ok(!free.hidden && team.disabled);

    free.focus();
    assert.equal(await press(free, 'ArrowDown'), true);
    assert.ok(document.activeElement === pro && pro.checked && !free.checked);
    assert.equal(wire.plan, 'pro');
    await press(pro, 'ArrowRight');
    assert.ok(document.activeElement === free, 'past the disabled one, around the end');
    await press(free, 'ArrowUp');
    assert.ok(document.activeElement === pro);
    assert.equal(await press(pro, 'ArrowUp', { altKey: true }), false, "a shortcut is not the group's");
    assert.equal(await press(pro, 'a'), false);
    assert.deepEqual([wire.plan, all<HTMLInputElement>(other, 'input').map((radio) => radio.checked)], ['pro', [true, false, false]]);
});

const boxes = (root: ParentNode) => all<HTMLInputElement>(root, '[data-slot=otp-input]');
const values = (root: ParentNode) => boxes(root).map((box) => box.value).join('|');

test('one-time code: a form sends the whole code under its name', async () => {
    const form = (await draw(`<form>${blade('otp: six, named, password')}</form>`)) as HTMLFormElement;
    for (let i = 0; i < 6; i++) {
        await type(boxes(form)[i], String(i + 1));
        await drawn();
    }
    assert.deepEqual([...new FormData(form).entries()], [['code', '123456']]);
});

test('one-time code: the app hears the code, a refused character too, and one it sets fills the boxes', async () => {
    wire.code = '12';
    const otp = await draw(given('otp: default', 'div', 'wire:model.live="code"'));
    assert.equal(values(otp), '1|2||');
    assert.deepEqual(boxes(otp).map((box) => box.disabled), [false, false, false, true]);
    assert.deepEqual(requests, [], 'nothing sent back as it starts');

    await type(boxes(otp)[2], '3');
    assert.equal(wire.code, '123');
    await type(boxes(otp)[1], 'x');
    assert.equal(values(otp), '1||3|');
    assert.equal(wire.code, '13');
    assert.ok(requests.every(([, value]) => value === '123' || value === '13'), 'never one box on its own');

    // A wrong code cleared by the app.
    wire.code = '';
    await drawn();
    assert.equal(values(otp), '|||');
    assert.deepEqual(boxes(otp).map((box) => box.disabled), [false, true, true, true]);
});

test('one-time code: a paste is the script\'s alone', async () => {
    const otp = await draw(blade('otp: default'));
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(paste, { clipboardData: { getData: () => '12' } });
    boxes(otp)[0].dispatchEvent(paste);
    await wait(40);
    assert.ok(paste.defaultPrevented);
    assert.equal(values(otp), '1|2||');
});

test('one-time code: the focus moves before the next frame, so a key that comes sooner is not lost', async () => {
    const otp = await draw(blade('otp: default'));
    const [first, second, third] = boxes(otp);
    const own = globalThis.requestAnimationFrame;
    // The page draws no frame: what waits for one never comes.
    globalThis.requestAnimationFrame = () => 0;
    try {
        first.focus();
        await type(first, '1');
        assert.ok(document.activeElement === second, 'the next box, typed');
        await type(second, '2');
        assert.ok(document.activeElement === third);
        third.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
        await settle();
        assert.ok(document.activeElement === second, 'the one before, erased');
        assert.deepEqual([second.selectionStart, second.selectionEnd], [0, 1], 'its digit selected, for the next one to replace it');
        assert.equal(values(otp), '1|2||');
    } finally {
        globalThis.requestAnimationFrame = own;
    }
});

test('one-time code: the whole code a script sets in one box fills the boxes', async () => {
    const otp = await draw(given('otp: default', 'div', 'wire:model.live="code"'));
    await type(boxes(otp)[0], '12-34');
    assert.equal(values(otp), '1|2|3|4');
    assert.equal(wire.code, '1234');
    await type(boxes(otp)[0], 'ab');
    assert.equal(values(otp), '|2|3|4', 'no digit in it: the box is empty');
});

test('one-time code: a click selects the digit, and Backspace opens the box before when it was erased first', async () => {
    wire.code = '1234';
    const otp = await draw(given('otp: default', 'div', 'wire:model.live="code"'));
    const [first, second, third, last] = boxes(otp);
    const erase = async (box: HTMLInputElement) => {
        box.focus();
        box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
        await settle();
    };
    last.focus();
    await drawn();
    last.setSelectionRange(1, 1);
    last.click();
    await drawn();
    assert.deepEqual([last.selectionStart, last.selectionEnd], [0, 1], 'the next digit replaces it');

    await erase(second);
    assert.ok(document.activeElement === first);
    await erase(third);
    assert.ok(document.activeElement === second, 'not lost');
    assert.equal(values(otp), '1|||4');
    assert.deepEqual(boxes(otp).map((box) => box.disabled), [false, false, true, false]);
    assert.equal(wire.code, '14');
});

test('time dial: the value the app sets is the one its form sends', async () => {
    const root = await inApp({ at: 60 }, given('time dial: three cities', 'div', 'x-model="at"'));
    const field = root.querySelector('input[type=hidden]')!;
    // Read from the list: happy-dom's getAttribute() mistakes x-bind:value for value.
    const sent = () => [...field.attributes].find(({ name }) => name === 'value')!.value;
    assert.equal(sent(), '60');
    data(root).at = 600;
    await drawn();
    assert.equal(sent(), '600');
});

test('a PHP list with a gap in its keys (unset, filter), which comes as an object, is a list like any other', async () => {
    // The tags, a pick of several, the filters and the board, each bound to what the app holds.
    const tags = await inApp({ held: { 1: 'two', 2: 'three' } }, given('tags input: default', 'div', 'x-model="held"'));
    assert.deepEqual(plain(data(tags.querySelector('[x-model]')!).state), ['two', 'three']);

    const select = await inApp({ held: { 1: 'b' } }, given('select: several, none', 'div', 'x-model="held"'));
    assert.deepEqual(plain(data(select.querySelector('[x-model]')!).state), ['b']);

    const filters = await inApp({ held: { 2: { field: 'status', operator: 'is', values: { 1: 'todo' } } } }, given('filters: default', 'div', 'x-model="held"'));
    assert.deepEqual(plain(data(filters.querySelector('[x-model]')!).filters).map(({ field, values }: any) => [field, values]), [['status', ['todo']]]);

    const board = await inApp({ held: { 1: { id: 'z', title: 'Zed', cards: { 3: { id: 1, title: 'One' } } } } }, given('kanban: three columns', 'div', 'x-model="held"'));
    assert.deepEqual(plain(data(board.querySelector('[x-model]')!).columns).map(({ title, cards }: any) => [title, cards.map((card: any) => card.title)]), [['Zed', ['One']]]);

    // A group holds its boxes' values: one ticked adds to them.
    const group = await draw(blade('checkbox group: default'));
    const held = data(group.querySelector('[data-slot=checkbox-group]') ?? group);
    held.state = { 1: 'b' };
    await drawn();
    const boxes = all(group, '[data-slot=checkbox-wrapper]');
    assert.deepEqual(boxes.map((box) => data(box)._checked).slice(0, 2), [false, true]);
    boxes[0].click();
    await drawn();
    assert.deepEqual(plain(held.state), ['b', 'a']);
});
