import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/** The float button's menu and the way back to the top, with the markup PHP draws. */
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const drawn = (name: string): string => markup.find((entry: any) => entry.name === name).html;

const { stepTo } = await import('../../../packages/laravel/resources/js/features/actions/float-button.ts');
// Its tooltips have an `open` of their own.
await import('../../../packages/laravel/resources/js/features/overlays/hover.ts');
(window as any).Alpine.directive('anchor', () => {});
start();
after(teardown);
afterEach(async () => {
    await cleanup();
    assert.deepEqual(errors.splice(0), []);
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = (root: HTMLElement) => root.hasAttribute('data-open');
const button = (root: HTMLElement) => root.querySelector<HTMLElement>('[aria-haspopup="menu"]')!;
const names = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const focused = () => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** A press: `detail` is 0 when it comes from the keyboard, as in a browser. */
async function press(el: Element, pointerType: string | null = 'mouse') {
    if (pointerType) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType } as any));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: pointerType ? 1 : 0 } as any));
    await settle();
}
async function key(name: string, el: Element = document.activeElement!) {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    await settle();
    return event;
}

test('it opens and closes when pressed, and says so', async () => {
    const root = await mount(drawn('float menu: its actions'));
    assert.equal(isOpen(root), false);
    assert.equal(button(root).getAttribute('aria-expanded'), 'false');
    await press(button(root));
    assert.equal(isOpen(root), true);
    assert.equal(button(root).getAttribute('aria-expanded'), 'true');
    assert.equal(button(root).getAttribute('aria-controls'), root.querySelector('[role="menu"]')!.id);
    // A mouse is on its way to an action: the focus stays.
    assert.notEqual(focused(), 'Document');
    await press(button(root));
    assert.equal(isOpen(root), false);
});

test('a press anywhere else closes it, one in it does not', async () => {
    const root = await mount(drawn('float menu: its actions'));
    await press(button(root));
    names(root)[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await settle();
    assert.equal(isOpen(root), true);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await settle();
    assert.equal(isOpen(root), false);
});

test('an action chosen closes it once it has done its work; a disabled one does nothing', async () => {
    const root = await mount(drawn('float menu: its actions'));
    let imported = 0;
    root.addEventListener('imported', () => imported++);
    await press(button(root));
    await press(names(root)[2]);
    assert.equal(isOpen(root), true, 'disabled');
    await press(names(root)[3]);
    assert.equal(imported, 1);
    assert.equal(isOpen(root), false);
});

test('from the keyboard: it opens on an action, the arrows go round the ones that work, Escape goes back', async () => {
    const root = await mount(drawn('float menu: its actions'));
    button(root).focus();
    await press(button(root), null);
    assert.equal(focused(), 'Document');
    await key('ArrowDown');
    assert.equal(focused(), 'Folder 4');
    await key('ArrowDown');
    assert.equal(focused(), 'Import', 'the disabled one is passed over');
    await key('ArrowDown');
    assert.equal(focused(), 'Document');
    await key('ArrowUp');
    assert.equal(focused(), 'Import');
    await key('Home');
    assert.equal(focused(), 'Document');
    await key('End');
    assert.equal(focused(), 'Import');

    const escape = await key('Escape');
    assert.equal(isOpen(root), false);
    assert.equal(document.activeElement, button(root));
    assert.equal(escape.defaultPrevented, true);

    // Closed, Escape is for what the button is in.
    assert.equal((await key('Escape')).defaultPrevented, false);
    assert.equal((await key('End')).defaultPrevented, false);

    await key('ArrowUp');
    assert.equal(isOpen(root), true);
    assert.equal(focused(), 'Import', 'opened upwards, on the last');
    await key('Tab');
    assert.equal(isOpen(root), false);
});

test('chosen from the keyboard, the button has the focus back, unless what opened took it', async () => {
    const root = await mount(drawn('float menu: its actions'));
    button(root).focus();
    await press(button(root), null);
    await press(names(root)[0], null);
    assert.equal(document.activeElement, button(root));

    const field = document.createElement('input');
    document.body.append(field);
    await press(button(root), null);
    names(root)[3].addEventListener('click', () => field.focus(), { once: true });
    await press(names(root)[3], null);
    assert.equal(document.activeElement, field);
    field.remove();
});

test('the focus leaving it closes it', async () => {
    const root = await mount(drawn('float menu: its actions') + '<a href="#next">Next</a>');
    await press(button(root), null);
    document.querySelector<HTMLElement>('a[href="#next"]')!.focus();
    await settle();
    assert.equal(isOpen(root), false);
});

test('on hover: a mouse opens it by coming and closes it by leaving; a finger presses it', async () => {
    const root = await mount(drawn('float menu: side by side, on hover'));
    const over = (type: string, pointerType: string) => root.dispatchEvent(new PointerEvent(type, { pointerType } as any));

    over('pointerenter', 'mouse');
    await settle();
    assert.equal(isOpen(root), true);
    await press(button(root));
    assert.equal(isOpen(root), true, 'the mouse that opened it does not close it');
    over('pointerleave', 'mouse');
    await pause(60);
    over('pointerenter', 'mouse');
    await pause(240);
    assert.equal(isOpen(root), true, 'back in time');
    over('pointerleave', 'mouse');
    await pause(260);
    assert.equal(isOpen(root), false);

    over('pointerenter', 'touch');
    await settle();
    assert.equal(isOpen(root), false);
    await press(button(root), 'touch');
    assert.equal(isOpen(root), true);
    await press(button(root), 'touch');
    assert.equal(isOpen(root), false);
});

test('the arrows follow the way the actions are laid out', () => {
    assert.equal(stepTo('ArrowRight', 0, 3, false), 1);
    assert.equal(stepTo('ArrowLeft', 0, 3, false), 2);
    assert.equal(stepTo('ArrowLeft', -1, 3, false), 2, 'from the button');
    assert.equal(stepTo('ArrowDown', 0, 3, false), null);
    assert.equal(stepTo('ArrowRight', 0, 3, true), null);
    assert.equal(stepTo('ArrowDown', 2, 3, true), 0);
    assert.equal(stepTo('a', 0, 3, true), null);
    assert.equal(stepTo('ArrowDown', -1, 0, true), null, 'nothing to go to');
});

/** A box that scrolls, as a browser would measure it. */
function scrolling(id: string, height: number, content: number) {
    const box = document.createElement('div');
    box.id = id;
    box.style.overflowY = 'auto';
    const went: any[] = [];
    Object.defineProperties(box, { clientHeight: { value: height }, scrollHeight: { value: content } });
    (box as any).scrollTo = (to: any) => went.push(to);
    return { box, went, to: async (top: number) => { box.scrollTop = top; box.dispatchEvent(new Event('scroll')); await settle(); } };
}

test('back to top comes with the scroll of what is around it, and takes it back', async () => {
    const { box, went, to } = scrolling('around', 100, 1100);
    document.body.append(box);
    box.innerHTML = drawn('float group: back to top and a button');
    await settle();
    const top = box.querySelector<HTMLElement>('.nk-fab')!;
    assert.equal(top.style.display, 'none');
    await to(200);
    assert.equal(top.style.display, 'none', 'not yet');
    await to(500);
    await pause(40);
    assert.notEqual(top.style.display, 'none');
    assert.equal(data(top).progress, 0.5);
    assert.equal(top.querySelector<HTMLElement>('.nk-fab-ring')!.style.getPropertyValue('--nk-fab-progress'), '0.5');

    await press(top.querySelector('button')!, null);
    assert.equal(went.length, 1);
    assert.equal(went[0].top, 0);
    assert.equal(document.activeElement, box, 'Tab starts again from the top');
    (document.activeElement as HTMLElement).blur();
    assert.equal(box.hasAttribute('tabindex'), false);
    await to(0);
    await pause(400);
    assert.equal(top.style.display, 'none');
    box.remove();
    await settle();
});

test('back to top follows the box it is told', async () => {
    const other = scrolling('list', 100, 600);
    document.body.append(other.box);
    const root = await mount(drawn('float group: back to top and a button').replace('\\u0022target\\u0022:null', '\\u0022target\\u0022:\\u0022#list\\u0022'));
    const top = root.querySelector<HTMLElement>('.nk-fab')!;
    assert.equal(data(top).shown, false);
    await other.to(250);
    assert.equal(data(top).shown, true);
    assert.equal(data(top).progress, 0.5);
    await press(top.querySelector('button')!);
    assert.equal(other.went.length, 1);
    other.box.remove();
});
