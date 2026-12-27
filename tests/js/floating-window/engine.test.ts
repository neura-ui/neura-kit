import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import '../support/transform-ts.mjs';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/**
 * The floating window's engine: where it stands, what a pointer and the keys do to it, and how
 * several share the page. The Blade, React, Vue and HTML windows run this one file.
 */
GlobalRegistrator.register({ url: 'http://localhost/' });
const { NativeWindow } = await import('../../../packages/laravel/resources/js/features/overlays/floating-window/NativeWindow.ts');
type Window_ = InstanceType<typeof NativeWindow>;

const screen = (width: number, height: number) => {
    Object.assign(window, { innerWidth: width, innerHeight: height });
    window.dispatchEvent(new Event('resize'));
};
const open: Window_[] = [];
const heard: string[] = [];

function make(options: Record<string, unknown> = {}, title = 'Notes', { shut = true }: { shut?: boolean } = {}) {
    const el = document.createElement('div');
    el.tabIndex = -1;
    el.innerHTML = `<div data-window-bar tabindex="0"><span data-window-title>${title}</span><button class="own">Star</button><button data-window-expand="on"></button><button data-window-expand="off"></button><button data-window-close></button></div><input>${['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'].map((edge) => `<span data-window-edge="${edge}"></span>`).join('')}`;
    document.body.append(el);
    const engine = new NativeWindow(el, options as never, (event) => {
        heard.push(`${title}: ${event}`);
        if (event === 'close' && shut) engine.close();
    });
    open.push(engine);

    return { el, engine, bar: el.querySelector<HTMLElement>('[data-window-bar]')!, edge: (name: string) => el.querySelector<HTMLElement>(`[data-window-edge="${name}"]`)!, get at() {
        return ['left', 'top', 'width', 'height'].map((name) => Number.parseInt(el.style.getPropertyValue(name), 10));
    } };
}
const pointer = (target: EventTarget, type: string, x: number, y: number, more: Record<string, unknown> = {}) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
    for (const [name, value] of Object.entries({ pointerId: 1, isPrimary: true, ...more })) Object.defineProperty(event, name, { value });
    target.dispatchEvent(event);
};
const drag = (target: HTMLElement, dx: number, dy: number, { drop = 'pointerup' }: { drop?: string } = {}) => {
    pointer(target, 'pointerdown', 500, 500);
    pointer(window, 'pointermove', 500 + dx / 2, 500 + dy / 2);
    pointer(window, 'pointermove', 500 + dx, 500 + dy);
    pointer(window, drop, 500 + dx, 500 + dy);
};
const key = (target: EventTarget, name: string, more: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
    target.dispatchEvent(event);

    return event;
};

screen(1200, 800);
afterEach(() => {
    for (const one of open.splice(0)) {
        one.destroy();
        one.el.remove();
    }
    heard.length = 0;
    document.body.innerHTML = '';
    screen(1200, 800);
});

test('it opens in its corner, sixteen pixels in, at its size', () => {
    const places = { 'bottom-right': [784, 484], 'bottom-left': [16, 484], 'top-right': [784, 16], 'top-left': [16, 16], center: [400, 250], elsewhere: [784, 484] };
    for (const [placement, place] of Object.entries(places)) {
        const one = make({ width: 400, height: 300, placement });
        one.engine.open();
        assert.deepEqual(one.at, [...place, 400, 300], placement);
        one.engine.close();
    }
    const plain = make();
    plain.engine.open();
    assert.deepEqual(plain.at, [704, 184, 480, 600], 'its defaults');
});

test('a size is a number of pixels or a CSS length, and no more than the screen', () => {
    for (const [width, expected] of [['20rem', 320], ['50%', 600], ['25vw', 300], ['50vh', 400], ['400', 400], ['wide', 480], [-4, 480], [9000, 1168], [10, 280]] as const) {
        const one = make({ width });
        one.engine.open();
        assert.equal(one.at[2], expected, String(width));
        one.engine.close();
    }
});

test('its bar moves it, and no part of it leaves the screen', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    drag(one.bar, -100, -50);
    assert.deepEqual(one.at, [684, 434, 400, 300]);
    for (const [dx, dy, place] of [[-5000, 0, [0, 434]], [0, -5000, [0, 0]], [5000, 0, [800, 0]], [0, 5000, [800, 500]]] as const) {
        drag(one.bar, dx, dy);
        assert.deepEqual(one.at, [...place, 400, 300]);
    }
});

test('a press is not a move, and what the bar holds is pressed, not dragged', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    const before = one.at;
    drag(one.bar, 2, 1);
    drag(one.el.querySelector<HTMLElement>('.own')!, 80, 80);
    pointer(one.bar, 'pointerdown', 0, 0, { button: 2 });
    pointer(window, 'pointermove', 90, 90);
    assert.deepEqual(one.at, before);
});

test('each edge and corner resizes it down to its minimum, the opposite one still', () => {
    for (const edge of ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw']) {
        const one = make({ width: 400, height: 300, minWidth: 200, minHeight: 150, placement: 'center' });
        one.engine.open();
        const [x, y, w, h] = one.at;
        const [east, west, south, north] = ['e', 'w', 's', 'n'].map((side) => edge.includes(side));
        drag(one.edge(edge), 40 * (Number(east) - Number(west)), 30 * (Number(south) - Number(north)));
        assert.deepEqual(one.at, [x - (west ? 40 : 0), y - (north ? 30 : 0), w + (east || west ? 40 : 0), h + (south || north ? 30 : 0)], edge);
        drag(one.edge(edge), 2000 * (Number(west) - Number(east)), 2000 * (Number(north) - Number(south)));
        const [x2, y2, w2, h2] = one.at;
        assert.deepEqual([w2, h2], [east || west ? 200 : w, south || north ? 150 : h], `${edge}: its minimum`);
        assert.deepEqual([west ? x2 + w2 : x2, north ? y2 + h2 : y2], [west ? x + w : x, north ? y + h : y], `${edge}: the opposite side`);
        drag(one.edge(edge), 5000 * (Number(east) - Number(west)), 5000 * (Number(south) - Number(north)));
        const [x3, y3, w3, h3] = one.at;
        assert.ok(x3 >= 0 && y3 >= 0 && x3 + w3 <= 1200 && y3 + h3 <= 800, `${edge}: on the screen`);
        one.engine.close();
    }
});

test('Escape and a lost pointer give a move up; the window stays open', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    const before = one.at;
    drag(one.bar, -200, -200, { drop: 'pointercancel' });
    assert.deepEqual(one.at, before);
    pointer(one.bar, 'pointerdown', 500, 500);
    pointer(window, 'pointermove', 300, 300);
    assert.notDeepEqual(one.at, before);
    key(one.bar, 'Escape');
    assert.deepEqual(one.at, before);
    assert.equal(one.engine.isOpen, true);
    assert.equal(one.el.hasAttribute('data-moving'), false);
});

test('a smaller browser keeps it whole, a wider one gives its place back', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    drag(one.bar, -20, -20);
    const before = one.at;
    screen(700, 250);
    assert.deepEqual(one.at, [300, 0, 400, 250]);
    screen(1200, 800);
    assert.deepEqual(one.at, before);
    one.engine.reset();
    screen(1400, 900);
    assert.deepEqual(one.at, [984, 584, 400, 300], 'never moved, it keeps to its corner');
});

test('it fills the screen by its button or a double press, and comes back', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    const before = one.at;
    one.el.querySelector<HTMLElement>('[data-window-expand="on"]')!.click();
    assert.deepEqual(one.at, [16, 16, 1168, 768]);
    assert.equal(one.el.hasAttribute('data-expanded'), true);
    one.el.querySelector<HTMLElement>('[data-window-expand="off"]')!.click();
    assert.deepEqual(one.at, before);
    one.bar.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    assert.equal(one.engine.isExpanded, true);
    drag(one.bar, 0, 100);
    assert.equal(one.engine.isExpanded, false, 'pulled off');
    assert.deepEqual(one.at.slice(2), [400, 300]);
    const fixed = make({ expandable: false });
    fixed.engine.open();
    fixed.bar.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    assert.equal(fixed.engine.isExpanded, false);
    // The button its component drew in the bar would do nothing: the styles hide it.
    assert.equal(fixed.el.hasAttribute('data-no-expand'), true);
    fixed.engine.setOptions({});
    assert.equal(fixed.el.hasAttribute('data-no-expand'), false);
});

test('the arrows move it from its bar, with Shift they resize it', () => {
    const one = make({ width: 400, height: 300, placement: 'top-left' });
    one.engine.open();
    key(one.bar, 'ArrowRight');
    key(one.bar, 'ArrowDown');
    assert.deepEqual(one.at, [32, 32, 400, 300]);
    assert.equal(key(one.bar, 'ArrowRight', { shiftKey: true }).defaultPrevented, true);
    key(one.bar, 'ArrowUp', { shiftKey: true });
    assert.deepEqual(one.at, [32, 32, 416, 284]);
    assert.equal(key(one.el.querySelector('input')!, 'ArrowRight').defaultPrevented, false, 'a field keeps its arrows');
    assert.deepEqual(one.at, [32, 32, 416, 284]);
});

test('neither moved nor resized when it is not to be', () => {
    const one = make({ width: 400, height: 300, draggable: false, resizable: false });
    one.engine.open();
    const before = one.at;
    drag(one.bar, -50, -50);
    drag(one.edge('nw'), -50, -50);
    key(one.bar, 'ArrowLeft');
    key(one.bar, 'ArrowLeft', { shiftKey: true });
    assert.deepEqual(one.at, before);
});

test('several: each beside the others, the one pressed or focused in front', () => {
    const [a, b, c] = ['A', 'B', 'C'].map((title) => make({ width: 400, height: 300 }, title));
    for (const one of [a, b, c]) one.engine.open();
    assert.deepEqual([a, b, c].map((one) => one.at.slice(0, 2)), [[784, 484], [756, 456], [728, 428]]);
    const ranks = () => [a, b, c].map((one) => Number(one.el.style.zIndex));
    const front = () => [a, b, c].map((one) => one.el.hasAttribute('data-front'));
    assert.deepEqual([ranks(), front()], [[52, 53, 54], [false, false, true]]);
    pointer(a.el, 'pointerdown', 0, 0);
    assert.deepEqual([ranks(), front()], [[54, 52, 53], [true, false, false]]);
    b.el.querySelector('input')!.focus();
    assert.deepEqual([ranks(), front()], [[53, 54, 52], [false, true, false]]);
    b.engine.close();
    assert.deepEqual(front(), [true, false, false], 'the next one');
    a.engine.close();
    c.engine.close();
    assert.equal(document.documentElement.hasAttribute('data-nk-windows'), false);
});

test('Escape closes the window the focus is in, and no other', () => {
    const [a, b] = ['A', 'B'].map((title) => make({}, title));
    a.engine.open();
    b.engine.open();
    a.el.querySelector('input')!.focus();
    heard.length = 0;
    key(document.body, 'Escape');
    assert.deepEqual(heard, []);
    key(a.el.querySelector('input')!, 'Escape');
    assert.deepEqual(heard, ['A: close']);
    assert.deepEqual([a.engine.isOpen, b.engine.isOpen], [false, true]);
    const firm = make({ closeOnEscape: false }, 'Firm');
    firm.engine.open();
    key(firm.el, 'Escape');
    assert.equal(firm.engine.isOpen, true);
});

test('Escape is for the menu that is open in it, or for who answered it first', () => {
    const one = make();
    one.engine.open();
    const button = one.el.querySelector<HTMLElement>('.own')!;
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'true');
    // As a menu does: it closes on the way, before the window hears of the key.
    button.addEventListener('keydown', () => button.setAttribute('aria-expanded', 'false'), { once: true });
    key(button, 'Escape');
    assert.equal(one.engine.isOpen, true);
    one.el.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
    key(one.bar, 'Escape');
    assert.equal(one.engine.isOpen, true);
    key(one.bar, 'Escape');
    assert.equal(one.engine.isOpen, false);
});

test('the focus goes in as it opens and back to what opened it', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const one = make();
    one.engine.open();
    assert.ok(document.activeElement === one.el);
    one.engine.close();
    assert.ok(document.activeElement === opener);
    one.el.querySelector('input')!.setAttribute('data-autofocus', '');
    one.engine.open();
    assert.ok(document.activeElement === one.el.querySelector('input'));
    const elsewhere = document.createElement('input');
    document.body.append(elsewhere);
    elsewhere.focus();
    one.engine.close();
    assert.ok(document.activeElement === elsewhere, 'moved on by now: left there');
    one.engine.open({ focus: false });
    assert.ok(document.activeElement === elsewhere, 'not taken');
});

test('its title names it, and goes on doing so; a name of its own stays', async () => {
    const one = make({}, 'Draft');
    one.engine.open();
    assert.equal(one.el.getAttribute('aria-label'), 'Draft');
    one.el.querySelector('[data-window-title]')!.textContent = '  Final\n version ';
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(one.el.getAttribute('aria-label'), 'Final version');
    const el = document.createElement('div');
    el.setAttribute('aria-label', 'Own');
    el.innerHTML = '<span data-window-title>Title</span>';
    document.body.append(el);
    const own = new NativeWindow(el);
    open.push(own);
    own.open();
    assert.equal(el.getAttribute('aria-label'), 'Own');
    own.destroy();
    assert.equal(el.getAttribute('aria-label'), 'Own');
});

test('another engine on its element goes on naming it by its title', async () => {
    const one = make({}, 'Draft');
    one.engine.open();
    one.engine.destroy();
    assert.equal(one.el.hasAttribute('aria-label'), false, 'its name goes with it');
    const next = new NativeWindow(one.el);
    open.push(next);
    next.open();
    one.el.querySelector('[data-window-title]')!.textContent = 'Final';
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(one.el.getAttribute('aria-label'), 'Final');
});

test('on a phone it is a sheet: its style is the CSS’s, and it is not moved', () => {
    const one = make({ width: 400, height: 300 });
    one.engine.open();
    screen(390, 800);
    assert.equal(one.el.hasAttribute('data-sheet'), true);
    assert.deepEqual(one.at, [NaN, NaN, NaN, NaN]);
    drag(one.bar, -50, -50);
    key(one.bar, 'ArrowLeft');
    assert.deepEqual(one.at, [NaN, NaN, NaN, NaN]);
    screen(1200, 800);
    assert.deepEqual(one.at, [784, 484, 400, 300]);
});

test('destroyed, it hears nothing more and leaves the page as it was', () => {
    const one = make();
    one.engine.open();
    one.engine.destroy();
    heard.length = 0;
    key(one.el, 'Escape');
    one.el.querySelector<HTMLElement>('[data-window-close]')!.click();
    screen(900, 700);
    assert.deepEqual(heard, []);
    assert.equal(document.documentElement.hasAttribute('data-nk-windows'), false);
});
