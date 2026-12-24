/**
 * The network map's states (tests/fixtures/network-states.json, from
 * tests/js/parity/network-states.test.ts): each is a Blade case of tests/fixtures/markup.json and
 * what a visitor or the app does to it. playNetwork() plays them on Blade's map, React's and Vue's.
 */
const OWN = 'network map: a team, its groups';
const person = (group, id) => `person:${group}:${id}`;

export const NETWORKS = [
    { name: 'nobody', case: 'network map: default', steps: [{ tick: 1 }, { press: 'Show everything' }, { key: 'Escape' }] },
    { name: 'a team, its groups', case: OWN, steps: [{ tick: 1 }] },
    { name: 'a member hovered, then a group, then a person', case: OWN, steps: [{ tick: 1 }, { over: 'member:ines' }, { over: 'group:blue' }, { over: person('blue', 'ada') }, { over: null }, { out: true }] },
    { name: 'a person pressed, pressed again, then left', case: OWN, steps: [{ tick: 1 }, { tap: person(7, 'ada') }, { tap: person(7, 'ada') }, { tap: 'member:2' }, { tap: null }] },
    { name: 'the light of a press goes with Escape, then the group alone', case: OWN, steps: [{ tick: 1 }, { tap: 'group:blue' }, { tick: 40 }, { tap: person('blue', 'noe') }, { key: 'Escape' }, { key: 'Escape' }, { tick: 40 }, { key: 'Escape' }] },
    { name: 'a group alone, half way, and back by its button', case: OWN, steps: [{ tick: 1 }, { tap: 'group:7' }, { tick: 12 }, { tick: 40 }, { press: 'North Bank Show everyone' }, { tick: 12 }, { tick: 40 }] },
    { name: 'a group alone, pressed again', case: OWN, steps: [{ tick: 1 }, { tap: 'group:blue' }, { tick: 40 }, { tap: 'group:blue' }, { tick: 40 }] },
    { name: 'a group with nobody, alone', case: OWN, steps: [{ tick: 1 }, { tap: 'group:quiet' }, { tick: 40 }] },
    { name: 'one group alone at first', case: 'network map: one group alone', steps: [{ tick: 1 }, { press: 'Blue Works Show everyone' }, { tick: 40 }] },
    { name: 'a group that is not there', case: 'network map: a group that is not there', steps: [{ tick: 1 }] },
    { name: 'the app shows one alone, another, then everyone', case: OWN, steps: [{ tick: 1 }, { call: 'focusOn', with: 'blue' }, { tick: 40 }, { call: 'focusOn', with: '7' }, { tick: 40 }, { call: 'focusOn', with: '7' }, { call: 'showAll' }, { tick: 40 }] },
    { name: 'no movement for who wants none', case: OWN, reduced: true, steps: [{ tap: 'group:blue' }, { press: 'Zoom in' }, { key: 'Escape' }] },
    { name: 'the zoom, by its buttons', case: OWN, steps: [{ tick: 1 }, { press: 'Zoom in' }, { tick: 20 }, { press: 'Zoom out' }, { press: 'Zoom out' }, { tick: 20 }, { press: 'Show everything' }, { tick: 20 }] },
    { name: 'the zoom, by its list', case: OWN, steps: [{ tick: 1 }, { choose: '1.5' }, { tick: 20 }, { choose: '0.25' }, { tick: 20 }, { press: 'Show everything' }, { tick: 20 }] },
    { name: 'the zoom, by the keys', case: OWN, steps: [{ tick: 1 }, { key: '+' }, { tick: 20 }, { key: '-' }, { tick: 20 }, { key: '=' }, { tick: 20 }, { key: '0' }, { tick: 20 }] },
    { name: 'moved by the keys', case: OWN, steps: [{ tick: 1 }, ...['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].flatMap((key) => [{ key }, { tick: 20 }]), { key: 'a' }] },
    { name: 'the zoom stops at its ends', case: 'network map: its zooms', steps: [{ tick: 1 }, ...Array.from({ length: 6 }, () => ({ press: 'Zoom in' })), { tick: 20 }, ...Array.from({ length: 10 }, () => ({ press: 'Zoom out' })), { tick: 20 }] },
    { name: 'the wheel scrolls the page, unless Ctrl is held', case: OWN, steps: [{ tick: 1 }, { wheel: -80, at: [100, 100] }, { wheel: -80, at: [100, 100], pinch: true }, { wheel: 500, at: [300, 200], pinch: true }] },
    { name: 'the wheel zooms where it is asked to', case: 'network map: its zooms', steps: [{ tick: 1 }, { wheel: -40, at: [320, 160] }] },
    { name: 'dragged: a node under the pointer is not pressed', case: OWN, steps: [{ tick: 1 }, { down: 'group:blue', at: [100, 100] }, { move: [102, 101] }, { move: [160, 130] }, { move: [180, 120] }, { up: [180, 120], click: 'group:blue' }, { tap: 'group:blue' }, { tick: 40 }] },
    { name: 'pinched by two fingers', case: OWN, steps: [{ tick: 1 }, { down: null, at: [200, 200], finger: 1 }, { down: null, at: [300, 200], finger: 2 }, { move: [400, 200], finger: 2 }, { move: [100, 220], finger: 1 }, { up: [100, 220], finger: 1 }, { move: [420, 210], finger: 2 }, { up: [420, 210], finger: 2 }] },
    { name: 'reached with Tab, then left', case: OWN, steps: [{ tick: 1 }, { focus: 'member:mina' }, { tick: 20 }, { focus: person('blue', 'lina') }, { tick: 20 }, { focus: null }] },
    { name: 'reached with Tab, out of the frame', case: OWN, steps: [{ tick: 1 }, ...Array.from({ length: 3 }, () => ({ press: 'Zoom in' })), { tick: 20 }, { focus: 'group:quiet' }, { tick: 20 }] },
    { name: 'a new size', case: OWN, steps: [{ tick: 1 }, { width: 320 }, { press: 'Zoom in' }, { tick: 20 }, { width: 500 }, { width: 500 }] },
    { name: 'on a phone, then turned', case: OWN, width: 340, steps: [{ tick: 1 }, { tap: 'group:blue' }, { tick: 40 }, { width: 700 }, { key: 'Escape' }, { tick: 40 }] },
    { name: 'out of sight at first', case: OWN, width: 0, steps: [{ tick: 1 }, { width: 640 }] },
    { name: 'the same people again: nothing moves', case: OWN, steps: [{ tick: 1 }, { press: 'Zoom in' }, { tick: 20 }, { data: {} }, { tick: 20 }] },
    {
        name: 'someone more, someone gone, the view kept',
        case: OWN,
        steps: [
            { tick: 1 },
            { press: 'Zoom in' },
            { tick: 20 },
            {
                data: {
                    groups: [
                        { id: 'blue', name: 'Blue Works & Co', people: [{ id: 'ada', name: 'Ada Berg', strength: 'good', links: ['ines'] }, { id: 'pia', name: 'Pia Novak', strength: 'cold', links: ['mina'] }] },
                        { id: 'new', name: 'New Press', people: [{ id: 'a', name: 'Sven Ito', links: ['mina', 'ines'] }] },
                    ],
                },
            },
            { tick: 12 },
            { tick: 40 },
        ],
    },
    { name: 'the group alone is taken away', case: OWN, steps: [{ tick: 1 }, { tap: 'group:7' }, { tick: 40 }, { data: { groups: [{ id: 'blue', name: 'Blue Works', people: [{ id: 'ada', name: 'Ada Berg', links: ['ines'] }] }] } }, { tick: 40 }] },
    { name: 'the app asks for a group with its data', case: OWN, steps: [{ tick: 1 }, { data: { focused: 'blue' } }, { tick: 40 }, { data: { focused: null } }, { tick: 40 }] },
    { name: 'its own strengths', case: 'network map: its own strengths', steps: [{ tick: 1 }, { over: person('blue', 'ada') }, { over: person(7, 'ada') }, { over: person('blue', 'lina') }] },
    { name: 'odd data', case: 'network map: odd data', steps: [{ tick: 1 }, { over: person('g', 'p') }] },
];

/** The map a server renders, for the hydration tests (ssr.mjs). */
export const SERVED_NETWORK = { height: 320, team: [{ id: 'a', name: 'Ada Berg' }], groups: [{ id: 'g', name: 'Works', people: [{ id: 'p', name: 'Noé Costa', strength: 'good', links: ['a'] }] }, { id: 'h', name: 'Labs' }] };

const EVENTS = ['select', 'focus', 'unfocus'];
const FRAME = { left: 10, top: 20 };

/** jsdom and happy-dom lay nothing out: the viewport has the page's width and its own height. */
export function stubNetworkFrame(window) {
    const page = { width: 640, height: 420 };
    const proto = window.HTMLElement.prototype;
    const box = window.Element.prototype.getBoundingClientRect;
    const is = (el, name) => el.classList?.contains(name);
    const own = (name, size) => {
        let owner = proto;
        while (owner && !Object.getOwnPropertyDescriptor(owner, name)) owner = Object.getPrototypeOf(owner);
        const real = owner && Object.getOwnPropertyDescriptor(owner, name);
        Object.defineProperty(proto, name, { configurable: true, get() { return size(this) ?? real?.get?.call(this) ?? 0; } });
    };
    own('clientWidth', (el) => (is(el, 'nk-network-viewport') ? page.width : null));
    own('clientHeight', (el) => (is(el, 'nk-network-viewport') ? (page.width ? page.height : 0) : null));
    own('offsetWidth', (el) => (is(el, 'nk-network-tooltip') ? Math.max(0, ...[...el.children].map((row) => row.textContent.length * 6)) + 20 : null));
    own('offsetHeight', (el) => (is(el, 'nk-network-tooltip') ? 14 + 17 * el.children.length : null));
    window.Element.prototype.getBoundingClientRect = function () {
        if (!is(this, 'nk-network-viewport')) return box.call(this);
        return { x: FRAME.left, y: FRAME.top, ...FRAME, width: page.width, height: page.height, right: FRAME.left + page.width, bottom: FRAME.top + page.height, toJSON() {} };
    };
    window.Element.prototype.setPointerCapture = () => {};
    window.Element.prototype.releasePointerCapture = () => {};

    return page;
}

export function setNetworkPage(state, { page, frames, media, resize }) {
    media.reset({ reduced: !!state.reduced });
    page.width = state.width ?? 640;
    resize.forget();
    frames.on();
}
export function endNetworkPage({ page, frames, media, resize }) {
    frames.off();
    media.reset({});
    page.width = 640;
    resize.forget();
}

/** The colours of an element, as they are written: `style.getPropertyValue()` reads both pages alike. */
const custom = (el, names) => names.map((name) => el.style.getPropertyValue(name).trim()).filter(Boolean).join(' ');

/** What the script has drawn, a line each: the frame, the world, the nodes, the lines, the tooltip. */
export function drawn(viewport) {
    const [world, tooltip] = [viewport.querySelector('.nk-network-world'), viewport.querySelector('.nk-network-tooltip')];
    const flags = (el, names) => names.filter((name) => el.hasAttribute(name)).join(' ');

    return [
        `frame ${viewport.className} ${flags(viewport, ['data-focused'])} ${custom(viewport, ['--nk-network-zoom'])}`,
        `world ${world.style.transform}`,
        ...[...world.querySelectorAll('.nk-network-node')].map((el) => {
            const face = el.querySelector('.nk-network-face');

            return [el.dataset.key, el.className, el.style.translate, `side=${el.dataset.side ?? ''}`, flags(el, ['inert', 'data-named', 'data-colored']), `pressed=${el.getAttribute('aria-pressed')}`, custom(el, ['--nk-network-color', '--nk-network-tone', '--nk-network-light', '--nk-network-deep', '--nk-network-base', '--nk-network-x', '--nk-network-y']), face.querySelector('img')?.getAttribute('src') ?? face.textContent, el.querySelector('.nk-network-label').textContent, custom(el.querySelector('.nk-network-label'), ['--past']), el.getAttribute('aria-label')].join(' | ');
        }),
        ...[...world.querySelectorAll('path')].map((el) => `line ${el.getAttribute('class')} ${el.getAttribute('d')}`),
        `tooltip ${tooltip.hidden ? 'none' : `${tooltip.style.translate} ${[...tooltip.children].map((row) => row.textContent).join(' / ')}`}`,
    ];
}

/** The bars around the map. */
function around(root) {
    const back = root.querySelector('.nk-network-back');

    return { back: back.style.display === 'none' ? null : back.textContent.replace(/\s+/g, ' ').trim(), zoom: root.querySelector('.nk-network-zoom select')?.selectedOptions[0]?.textContent ?? null };
}

/** Plays a state; a film for each step: what it changed in the drawing, the bars, what was heard. */
export async function playNetwork(root, state, drive) {
    const viewport = root.querySelector('.nk-network-viewport');
    const heard = [];
    const hear = (event) => heard.push([event.type, JSON.parse(JSON.stringify(event.detail))]);
    for (const name of EVENTS) document.addEventListener(`network-${name}`, hear);
    const find = (key) => {
        const el = key ? [...viewport.querySelectorAll('.nk-network-node')].find((node) => node.dataset.key === key) : viewport;
        if (!el) throw new Error(`nobody at ${key}`);
        return el;
    };
    const pointer = (type, el, [x, y] = [0, 0], finger) =>
        el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: finger ?? 1, pointerType: finger ? 'touch' : 'mouse', clientX: FRAME.left + x, clientY: FRAME.top + y }));
    // happy-dom's wheel event has neither the pointer's place nor its keys.
    const mouse = (type, el, [x, y] = [0, 0], more = {}) => {
        const at = { clientX: FRAME.left + x, clientY: FRAME.top + y, ...more };
        const event = new window[type === 'wheel' ? 'WheelEvent' : 'MouseEvent'](type, { bubbles: true, cancelable: true, ...at });
        for (const [name, value] of Object.entries(at)) if (event[name] !== value) Object.defineProperty(event, name, { value });
        el.dispatchEvent(event);

        return event;
    };
    const said = (el) => el.getAttribute('aria-label') ?? el.textContent.replace(/\s+/g, ' ').trim();

    const films = [];
    let before = [];
    for (const step of state.steps) {
        let prevented = null;
        if (step.tick) await drive.run(() => drive.frames.tick(step.tick));
        if (step.press) await drive.run(() => {
            const button = [...root.querySelectorAll('.nk-network-controls button, .nk-network-back')].find((el) => said(el) === step.press && el.style.display !== 'none');
            if (!button) throw new Error(`no button says ${step.press}`);
            button.click();
        });
        if (step.choose) await drive.run(() => {
            const list = root.querySelector('.nk-network-zoom select');
            list.value = step.choose;
            if (list.value !== step.choose) throw new Error(`the list has no ${step.choose}`);
            list.dispatchEvent(new window.Event('change', { bubbles: true }));
        });
        if (step.call) await drive.run(() => drive.component()[step.call](...('with' in step ? [step.with] : [])));
        if ('over' in step) await drive.run(() => pointer('pointerover', find(step.over)));
        if (step.out) await drive.run(() => viewport.dispatchEvent(new window.PointerEvent('pointerleave')));
        if ('down' in step) await drive.run(() => pointer('pointerdown', find(step.down), step.at, step.finger));
        if (step.move) await drive.run(() => pointer('pointermove', viewport, step.move, step.finger));
        if (step.up) await drive.run(() => {
            pointer('pointerup', viewport, step.up, step.finger);
            if (step.click) mouse('click', find(step.click), step.up);
        });
        if ('tap' in step) await drive.run(() => {
            const el = find(step.tap);
            pointer('pointerdown', el);
            pointer('pointerup', el);
            mouse('click', el, [0, 0], { detail: 1 });
        });
        if ('focus' in step) await drive.run(() => (step.focus ? find(step.focus).focus() : document.activeElement.blur()));
        if ('wheel' in step) await drive.run(() => void (prevented = mouse('wheel', viewport, step.at, { deltaY: step.wheel, deltaMode: 0, ctrlKey: !!step.pinch }).defaultPrevented));
        if (step.key) await drive.run(() => {
            const event = new window.KeyboardEvent('keydown', { key: step.key, bubbles: true, cancelable: true });
            viewport.dispatchEvent(event);
            prevented = event.defaultPrevented;
        });
        if (step.data) await drive.give(step.data);
        if ('width' in step) {
            drive.page.width = step.width;
            await drive.run(() => drive.resize.report());
        }
        await drive.settle();
        const now = drawn(viewport);
        // Line by line: what this step made different, by its place.
        const changed = now.flatMap((text, i) => (text === before[i] ? [] : [[i, text]]));
        films.push({ lines: now.length, changed, around: around(root), heard: heard.splice(0), ...(prevented === null ? {} : { prevented }) });
        before = now;
    }
    for (const name of EVENTS) document.removeEventListener(`network-${name}`, hear);

    return films;
}
