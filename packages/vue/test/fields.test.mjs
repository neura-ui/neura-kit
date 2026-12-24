import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Vue, click, cleanup, errors, fire, h, key, kit, render, settle, teardown, type, wait } from './support/dom.mjs';
import { stubClipboard } from '../../shared/test/live.mjs';

/**
 * The input's and the textarea's behaviour that the frozen live states (live.test.mjs) do not
 * show: where attributes go, v-model, what the buttons send, the clipboard's fallbacks, the
 * textarea's fitting, and where they part from the Blade views on purpose.
 */

const { Input, Textarea } = kit;
const copied = stubClipboard(window);
afterEach(cleanup);

// Elements compared by identity: on a failure, assert.equal would print the whole DOM graph (for minutes).
const is = (actual, expected, message) => assert.ok(actual === expected, message);
const buttons = (host) => [...host.querySelectorAll('[data-slot=input-actions] > button')];
const field = (host) => host.querySelector('input[data-control-id=input]');
const area = (host) => host.querySelector('textarea');
const tall = (el, height) => Object.defineProperty(el, 'scrollHeight', { value: height, configurable: true });

test('the class goes on the wrapper; every other attribute and listener on the native field', async () => {
    let heard = 0;
    const { host } = await render(() => h(Input, { class: 'mt-2', id: 'email', name: 'email', placeholder: 'you@example.com', style: { color: 'red' }, 'data-test': 'x', autocomplete: 'email', onFocus: () => heard++ }));
    const wrapper = host.firstElementChild;
    const input = field(host);
    assert.ok(wrapper.classList.contains('mt-2') && !input.classList.contains('mt-2'));
    assert.deepEqual(
        ['id', 'name', 'placeholder', 'data-test', 'autocomplete'].map((name) => input.getAttribute(name)),
        ['email', 'email', 'you@example.com', 'x', 'email'],
    );
    assert.equal(input.style.color, 'red');
    assert.equal(wrapper.attributes.length, 1, 'only the class on the wrapper');
    await fire(input, new window.FocusEvent('focus'));
    assert.equal(heard, 1, 'the listener on the field');
});

test('v-model: typing and the clear button update it; its own input listener still runs', async () => {
    const value = Vue.ref('ada');
    let heard = 0;
    const { host } = await render(() => h(Input, { clearable: true, modelValue: value.value, 'onUpdate:modelValue': (next) => (value.value = next), onInput: () => heard++ }));
    assert.equal(field(host).value, 'ada');
    await type(field(host), 'ada lovelace');
    assert.equal(value.value, 'ada lovelace');
    await click(buttons(host)[0]);
    assert.deepEqual([value.value, field(host).value, heard], ['', '', 2]);
    value.value = 'from code';
    await settle();
    assert.equal(field(host).value, 'from code');
});

test('a field without v-model is cleared too; a disabled or read-only one is left as it is (Blade empties it)', async () => {
    const { host } = await render(() => h('div', [h(Input, { clearable: true, value: 'a' }), h(Input, { clearable: true, value: 'b', disabled: true }), h(Input, { clearable: true, value: 'c', readonly: true })]));
    const inputs = [...host.querySelectorAll('input')];
    for (const button of host.querySelectorAll('[data-slot=input-actions] > button')) await click(button);
    assert.deepEqual(inputs.map((input) => input.value), ['', 'b', 'c']);
});

test('the reveal button shows and hides a password, and names what it will do', async () => {
    const { host } = await render(() => h(Input, { type: 'password', revealable: true, value: 'hunter2' }));
    const [reveal] = buttons(host);
    assert.deepEqual([field(host).type, reveal.getAttribute('aria-label'), reveal.title, reveal.hasAttribute('data-slot-revealed')], ['password', 'Show password', 'Show password', false]);
    await click(reveal);
    assert.deepEqual([field(host).type, reveal.getAttribute('aria-label'), reveal.getAttribute('data-slot-revealed')], ['text', 'Hide password', 'true']);
    assert.equal(field(host).value, 'hunter2', 'the value kept');
    await click(reveal);
    assert.equal(field(host).type, 'password');
});

test('the copy button copies the value, says so for two seconds, and sends clipboard:copied from itself', async () => {
    const heard = [];
    const listen = (event) => heard.push([event.type, event.detail, event.target]);
    document.addEventListener('clipboard:copied', listen);
    try {
        const { host } = await render(() => h(Input, { copyable: true, value: 'secret' }));
        const [copy] = buttons(host);
        await click(copy);
        await wait(10);
        assert.equal(copied.at(-1), 'secret');
        assert.equal(heard.length, 1);
        assert.deepEqual(heard[0][1], { value: 'secret' });
        is(heard[0][2], copy, 'sent from the button, bubbling');
        assert.deepEqual([copy.getAttribute('data-slot-copied'), copy.getAttribute('aria-label'), copy.title], ['true', 'Copied!', 'Copied!']);
        await wait(1500);
        assert.equal(copy.getAttribute('data-slot-copied'), 'true', 'still copied after 1.5s');
        await wait(600);
        assert.deepEqual([copy.hasAttribute('data-slot-copied'), copy.getAttribute('aria-label')], [false, 'Copy to clipboard']);
    } finally {
        document.removeEventListener('clipboard:copied', listen);
    }
});

test('nothing to copy: no copy, no event', async () => {
    const before = copied.length;
    let heard = 0;
    const listen = () => heard++;
    document.addEventListener('clipboard:copied', listen);
    document.addEventListener('clipboard:error', listen);
    try {
        const { host } = await render(() => h(Input, { copyable: true }));
        await click(buttons(host)[0]);
        await wait(10);
        assert.deepEqual([copied.length, heard, buttons(host)[0].hasAttribute('data-slot-copied')], [before, 0, false]);
    } finally {
        document.removeEventListener('clipboard:copied', listen);
        document.removeEventListener('clipboard:error', listen);
    }
});

test('a copy that fails sends clipboard:error and does not say "Copied!" (Blade says it anyway)', async () => {
    const clipboard = Object.getOwnPropertyDescriptor(window.navigator, 'clipboard');
    Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async () => Promise.reject(new Error('denied')) } });
    const execCommand = document.execCommand;
    document.execCommand = () => false;
    const errorsHeard = [];
    const listen = (event) => errorsHeard.push(event.detail);
    document.addEventListener('clipboard:error', listen);
    try {
        const { host } = await render(() => h(Input, { copyable: true, value: 'secret' }));
        await click(buttons(host)[0]);
        await wait(10);
        assert.equal(errorsHeard.length, 1);
        assert.equal(typeof errorsHeard[0].error, 'string');
        assert.equal(buttons(host)[0].hasAttribute('data-slot-copied'), false);
        assert.equal(document.querySelectorAll('body > textarea').length, 0, 'the fallback textarea removed');
    } finally {
        document.removeEventListener('clipboard:error', listen);
        Object.defineProperty(window.navigator, 'clipboard', clipboard);
        document.execCommand = execCommand;
    }
});

test("the page's window.Clipboard.copy is used when the kit's script is there", async () => {
    const given = [];
    window.Clipboard = { copy: async (text) => (given.push(text), true) };
    try {
        const { host } = await render(() => h(Input, { copyable: true, value: 'kit' }));
        await click(buttons(host)[0]);
        await wait(10);
        assert.deepEqual(given, ['kit']);
        assert.equal(buttons(host)[0].getAttribute('data-slot-copied'), 'true');
    } finally {
        delete window.Clipboard;
    }
});

test('the copy timer goes with the field', async () => {
    const { host } = await render(() => h(Input, { copyable: true, value: 'secret' }));
    await click(buttons(host)[0]);
    await wait(10);
    await cleanup();
    await wait(2100);
    assert.deepEqual(errors, []);
});

test('the buttons sit in the order Blade draws them, the right icon last; the left icon adds a column', async () => {
    const icon = () => h('svg', { 'data-test': 'icon' }, [h('path')]);
    const { host } = await render(() => h(Input, { clearable: true, copyable: true, revealable: true, rightIcon: icon(), leftIcon: icon() }));
    const actions = host.querySelector('[data-slot=input-actions]');
    assert.equal(actions.children.length, 4);
    assert.equal(actions.lastElementChild.getAttribute('data-slot'), 'input-option');
    assert.equal(actions.lastElementChild.tagName.toLowerCase(), 'svg');
    const grid = actions.parentElement;
    assert.equal(grid.style.getPropertyValue('--icon-count'), '4');
    assert.match(grid.style.gridTemplateColumns, /^2\.3rem 1fr/);
    assert.equal(grid.firstElementChild.getAttribute('data-slot'), 'left-icon');
});

test('a prefix or suffix as text is drawn (Blade leaves its box empty), a slot over it; an icon fills it when there is neither', async () => {
    const { host } = await render(() => h('div', [h(Input, { prefix: 'https://', suffix: '.com' }), h(Input, { prefix: 'text' }, { prefix: () => h('b', 'slot') }), h(Input, { prefixIcon: h('svg', [h('path')]) })]));
    const [first, second, third] = host.firstElementChild.children;
    const [before, , after] = first.children;
    assert.deepEqual([before.getAttribute('data-slot'), before.textContent, after.getAttribute('data-slot'), after.textContent], ['input-prefix', 'https://', 'input-suffix', '.com']);
    assert.equal(second.firstElementChild.innerHTML, '<b>slot</b>');
    assert.equal(third.firstElementChild.firstElementChild.getAttribute('data-slot'), 'icon');
});

test('an invalid field: the error colours, `invalid` as the view writes it, and aria-invalid', async () => {
    const { host } = await render(() => h(Input, { invalid: true }));
    const input = field(host);
    assert.deepEqual([input.getAttribute('invalid'), input.getAttribute('aria-invalid')], ['', 'true']);
    assert.ok(input.classList.contains('border-danger-500'));
});

test("a plain form submits the fields as Blade's do: a named field under its name, an unnamed one not at all", async () => {
    const { host } = await render(() =>
        h('form', [h(Input, { name: 'email', value: 'ada@example.com' }), h(Input, { value: 'nameless' }), h(Textarea, { name: 'bio', value: 'Hello' }), h(Input, { name: 'off', value: 'x', disabled: true })]),
    );
    const data = [...new window.FormData(host.querySelector('form')).entries()];
    assert.deepEqual(data, [['email', 'ada@example.com'], ['bio', 'Hello']]);
});

test("the textarea: three rows, its class after the view's, its attributes, invalid", async () => {
    const { host } = await render(() => h('div', [h(Textarea, { class: 'mt-1', name: 'bio', placeholder: 'Bio' }), h(Textarea, { invalid: true, rows: 5, resize: 'none' })]));
    const [plain, invalid] = host.querySelectorAll('textarea');
    assert.deepEqual([plain.getAttribute('rows'), plain.getAttribute('data-slot'), plain.classList.item(plain.classList.length - 1), plain.name], ['3', 'textarea', 'mt-1', 'bio']);
    assert.deepEqual([invalid.getAttribute('rows'), invalid.getAttribute('data-slot'), invalid.getAttribute('aria-invalid'), invalid.classList.contains('resize-none')], ['5', 'invalid', 'true', true]);
    assert.equal(plain.style.height, '', 'not fitted before it shows');
});

test('an unknown resize is vertical (Blade fails to render)', async () => {
    const { host } = await render(() => h(Textarea, { resize: 'sideways' }));
    assert.ok(area(host).classList.contains('resize-y'));
});

test('v-model on the textarea follows the typing; its own listeners still run', async () => {
    const value = Vue.ref('');
    const heard = [];
    const { host } = await render(() => h(Textarea, { modelValue: value.value, 'onUpdate:modelValue': (next) => (value.value = next), onInput: () => heard.push('input'), onKeydown: () => heard.push('key') }));
    await wait(5);
    await type(area(host), 'Hello');
    await key(area(host), 'a');
    assert.equal(value.value, 'Hello');
    assert.deepEqual(heard, ['input', 'key']);
});

test('the textarea fits its text as it is typed in, on a key, on a window resize; its input event still bubbles', async () => {
    let bubbled = 0;
    const { host } = await render(() => h('div', { onInput: () => bubbled++ }, [h(Textarea)]));
    // Vue drops an event fired in the millisecond its listener was set: let one pass.
    await wait(5);
    const el = area(host);
    tall(el, 120);
    await type(el, 'Hello');
    assert.equal(el.style.height, '120px');
    assert.equal(bubbled, 1, 'the parent hears the input (Blade stops it)');
    tall(el, 90);
    await key(el, 'a');
    assert.equal(el.style.height, '90px');
    tall(el, 200);
    await fire(window, new window.Event('resize'));
    assert.equal(el.style.height, '200px');
    // Shorter than its three rows (84px): its text's height all the same, as in Blade, which
    // compares px to rem (5.25)...
    tall(el, 60);
    await type(el, 'Hi');
    assert.equal(el.style.height, '60px');
    // ...so only a textarea not laid out gets the starting height.
    tall(el, 4);
    await type(el, '');
    assert.equal(el.style.height, '5.25rem');
});

test('the textarea fits once it first shows, then stops watching; it lets go of the window when removed', async () => {
    const observers = [];
    const Native = window.IntersectionObserver;
    window.IntersectionObserver = class {
        constructor(callback) {
            this.callback = callback;
            this.watched = [];
            this.disconnected = false;
            observers.push(this);
        }
        observe(el) {
            this.watched.push(el);
        }
        disconnect() {
            this.disconnected = true;
        }
    };
    try {
        const listening = new Set();
        const add = window.addEventListener;
        const remove = window.removeEventListener;
        window.addEventListener = function (type, listener, options) {
            if (type === 'resize') listening.add(listener);
            return add.call(this, type, listener, options);
        };
        window.removeEventListener = function (type, listener, options) {
            if (type === 'resize') listening.delete(listener);
            return remove.call(this, type, listener, options);
        };
        const { host } = await render(() => h(Textarea));
        const el = area(host);
        tall(el, 150);
        const [observer] = observers;
        is(observer.watched[0], el, 'the textarea is watched');
        observer.callback([{ isIntersecting: false, target: el }]);
        assert.equal(el.style.height, '', 'not shown yet');
        observer.callback([{ isIntersecting: true, target: el }]);
        assert.equal(el.style.height, '150px');
        assert.equal(observer.disconnected, true, 'once');
        await cleanup();
        tall(el, 300);
        window.dispatchEvent(new window.Event('resize'));
        assert.equal(el.style.height, '150px', 'no listener left');
        assert.equal(listening.size, 0, 'every resize listener removed');
        window.addEventListener = add;
        window.removeEventListener = remove;
    } finally {
        window.IntersectionObserver = Native;
    }
});

test('a v-model set from code fits the textarea (Blade fits it only when typed in)', async () => {
    const value = Vue.ref('short');
    const { host } = await render(() => h(Textarea, { modelValue: value.value, 'onUpdate:modelValue': (next) => (value.value = next) }));
    const el = area(host);
    assert.equal(el.style.height, '', 'not fitted on the first render');
    tall(el, 240);
    value.value = 'a long text\n'.repeat(10);
    await settle();
    assert.equal(el.style.height, '240px');
    assert.equal(el.value, value.value);
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
