import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * What a panel drawn in the body grows out of (menu-morph.ts). Alpine's x-teleport puts it after
 * everything the page holds, so the element before it is nobody's: the context menu, the split
 * button's menu and the hover card came flying from the top-left corner of the page.
 *
 * happy-dom lays nothing out: each element with data-box has the box it names, and the first frame
 * of a panel's motion is worked out from the scale and origin it is given.
 */

type Box = { left: number; top: number; width: number; height: number };
type Motion = { panel: HTMLElement; scale: string; origin: string };

const boxOf = (el: Element): Box => {
    const [left, top, width, height] = (el.getAttribute('data-box') ?? '0,0,0,0').split(',').map(Number);
    const style = (el as HTMLElement).style;
    return { left: style?.left ? parseFloat(style.left) : left, top: style?.top ? parseFloat(style.top) : top, width, height };
};
HTMLElement.prototype.getBoundingClientRect = function () {
    const { left, top, width, height } = boxOf(this);
    return { left, top, width, height, x: left, y: top, right: left + width, bottom: top + height, toJSON() {} } as DOMRect;
};
Object.defineProperties(HTMLElement.prototype, {
    offsetWidth: { configurable: true, get() { return boxOf(this).width; } },
    offsetHeight: { configurable: true, get() { return boxOf(this).height; } },
    offsetLeft: { configurable: true, get() { return boxOf(this).left; } },
    offsetTop: { configurable: true, get() { return boxOf(this).top; } },
});

const motions: Motion[] = [];
(HTMLElement.prototype as any).animate = function (frames: any[]) {
    if (frames[0]?.scale) motions.push({ panel: this, scale: frames[0].scale, origin: frames[0].transformOrigin ?? '' });
    return { cancel() {}, onfinish: null };
};

await import('../../../packages/laravel/resources/js/features/overlays/context-menu.ts');
const { growFrom, installMenuMorph } = await import('../../../packages/laravel/resources/js/features/overlays/menu-morph.ts');
installMenuMorph();
start();
after(teardown);
afterEach(() => {
    cleanup();
    motions.length = 0;
    assert.deepEqual(errors.splice(0), []);
});

/** Where the panel's first frame is drawn: its corner, for its scale and its origin. */
const firstFrame = ({ panel, scale, origin }: Motion) => {
    const box = boxOf(panel);
    const [x, y] = scale.split(' ').map(Number);
    const [ox, oy] = origin.split(' ').map(parseFloat);
    return { left: Math.round(box.left + ox * (1 - x)), top: Math.round(box.top + oy * (1 - y)), width: Math.round(box.width * x), height: Math.round(box.height * y) };
};
const opened = async () => {
    for (let i = 0; i < 40 && motions.length === 0; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(motions.length, 1, 'one motion as it opens');
    return motions[0];
};

const MENU = `
    <button data-box="0,0,40,20">Someone else's</button>
    <div data-area x-data="contextMenu" x-ref="trigger" @contextmenu.prevent="open" data-box="100,100,600,400">
        <template x-teleport="body">
            <div data-menu x-show="isOpen" x-ref="menu" data-box="0,0,180,160" class="nk-menu-motion fixed"
                x-transition:enter="nk-menu-motion" x-transition:enter-start="nk-menu-from" x-transition:enter-end="nk-menu-to"
                x-transition:leave="nk-menu-leaving" x-transition:leave-start="nk-menu-to" x-transition:leave-end="nk-menu-out"
                :style="\`top: \${y}px; left: \${x}px\`" style="display: none;">Rename</div>
        </template>
    </div>`;
const right = async (x: number, y: number) => {
    document.querySelector('[data-area]')!.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }) as unknown as Event);
    await settle();
};

test('a context menu grows out of the pointer', async () => {
    await mount(MENU);
    await right(300, 200);
    const first = firstFrame(await opened());
    assert.deepEqual([first.left, first.top], [300, 200], 'its first frame is at the pointer');
});

test('near an edge the context menu is in the window from its first frame, and still grows out of the pointer', async () => {
    await mount(MENU);
    const [x, y] = [window.innerWidth - 20, window.innerHeight - 10];
    await right(x, y);
    const motion = await opened();
    assert.deepEqual([motion.panel.style.left, motion.panel.style.top], [`${window.innerWidth - 180}px`, `${window.innerHeight - 160}px`], 'moved in');
    const first = firstFrame(motion);
    assert.ok(first.left <= x && x <= first.left + first.width, 'the pointer is in its width');
    assert.ok(first.top <= y && y <= first.top + first.height, 'and in its height');
    assert.ok(first.left + first.width <= window.innerWidth && first.top + first.height <= window.innerHeight, 'and nothing of it is outside');
});

test('a menu Alpine moved to the body grows out of the button it was written after', async () => {
    await mount(`
        <button data-box="0,0,40,20">Someone else's</button>
        <div x-data="{ open: false }">
            <button data-open x-on:click="open = true" data-box="400,300,32,32">Open</button>
            <template x-teleport="body">
                <div x-show="open" data-box="240,340,192,108" class="nk-menu-motion" style="display: none;"
                    x-transition:enter="nk-menu-motion" x-transition:enter-start="nk-menu-from" x-transition:enter-end="nk-menu-to">Menu</div>
            </template>
        </div>`);
    (document.querySelector('[data-open]') as HTMLElement).click();
    const first = firstFrame(await opened());
    assert.deepEqual([first.left, first.top], [400, 300], 'at its button');
});

test('a panel someone else moved to the body grows out of what growFrom() names', async () => {
    const host = await mount(`<button data-box="0,0,40,20">Someone else's</button><span data-named data-box="500,350,60,20">Ada</span>`);
    const panel = document.createElement('div');
    panel.setAttribute('data-box', '480,380,300,180');
    panel.className = 'nk-menu-motion';
    document.body.append(panel);
    growFrom(panel, document.querySelector('[data-named]')!);
    await settle();
    panel.classList.add('nk-menu-from');
    const first = firstFrame(await opened());
    assert.deepEqual([first.left, first.top], [500, 350], 'at the element named');
    panel.remove();
    void host;
});
