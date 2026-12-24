import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byName } from './markup.mjs';
import { NETWORKS, drawn, endNetworkPage, playNetwork, setNetworkPage } from './networks.mjs';

/**
 * The network map in React and in Vue: its states (tests/fixtures/network-states.json) replayed and
 * compared with what Blade's script draws, then what a state cannot show. A package gives a `drive`:
 * mount(props, provider) → { root, update(props), unmount(), handle() }, run(fn), settle(),
 * on(name) → the prop that hears an event, and the page's controls (graph-page.mjs).
 */
const recorded = JSON.parse(readFileSync(new URL('../../../tests/fixtures/network-states.json', import.meta.url), 'utf8'));
const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));
export const networkStates = () => NETWORKS.map((state, i) => ({ ...state, blade: recorded[i] }));
const caseOf = (name) => structuredClone(byName[name].props);
const OWN = () => caseOf('network map: a team, its groups');

async function on(drive, check, state = {}) {
    setNetworkPage(state, drive);
    try {
        await check();
    } finally {
        endNetworkPage(drive);
    }
}

export const checkNetworkState = (state, drive) => on(drive, async () => {
    let props = caseOf(state.case);
    const map = await drive.mount(props);
    const films = await playNetwork(map.root, state, {
        ...drive,
        component: () => map.handle(),
        give: async (data) => {
            props = { ...props, ...data };
            await map.update(props);
        },
    });
    assert.equal(state.blade.name, state.name);
    films.forEach((film, i) => assert.deepEqual(film, state.blade.films[i], `${state.name}: step ${i + 1}, ${JSON.stringify(state.steps[i])}`));
    await map.unmount();
    assert.equal(drive.resize.left(), 0, 'nothing watched once it is gone');
}, state);

const viewportOf = (map) => map.root.querySelector('.nk-network-viewport');
const nodeOf = (map, key) => [...map.root.querySelectorAll('.nk-network-node')].find((el) => el.dataset.key === key);
const tick = (drive, frames = 40) => drive.run(() => drive.frames.tick(frames));

/** The app's own handlers hear what the DOM events carry. */
const listeners = (drive) => on(drive, async () => {
    const [heard, dom] = [[], []];
    const names = ['select', 'focus', 'unfocus'];
    const hear = (event) => dom.push([event.type.slice(8), event.detail]);
    for (const name of names) document.addEventListener(`network-${name}`, hear);
    const map = await drive.mount({ ...OWN(), ...Object.fromEntries(names.map((name) => [drive.on(name), (detail) => heard.push([name, detail])])) });
    await drive.run(() => nodeOf(map, 'person:7:ada').click());
    await drive.run(() => nodeOf(map, 'group:blue').click());
    await tick(drive);
    await drive.run(() => map.root.querySelector('.nk-network-back').click());
    assert.deepEqual(heard, [
        ['select', { kind: 'person', id: 'ada', name: 'Omar Diallo', group: '7' }],
        ['select', { kind: 'group', id: 'blue', name: 'Blue Works' }],
        ['focus', { id: 'blue', name: 'Blue Works' }],
        ['unfocus', {}],
    ]);
    assert.deepEqual(heard, dom, 'each once, with the same payload');
    for (const name of names) document.removeEventListener(`network-${name}`, hear);
});

/** What an app can ask, and read. */
const handle = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN());
    const own = map.handle();
    assert.ok(own.element === map.root);
    assert.deepEqual([Math.round(own.zoom * 100), own.focused], [59, null]);
    await drive.run(() => own.focusOn(7));
    await tick(drive);
    assert.deepEqual(own.focused, { id: '7', name: 'North Bank' });
    const near = own.zoom;
    await drive.run(() => own.zoomOut());
    await tick(drive);
    assert.ok(own.zoom < near);
    await drive.run(() => own.fit());
    await tick(drive);
    assert.equal(own.zoom, near);
    await drive.run(() => own.showAll());
    await tick(drive);
    assert.equal(own.focused, null);
    await drive.run(() => own.zoomTo(1.5));
    await tick(drive);
    assert.equal(own.zoom, 1.5);
});

/** The button that leads back goes as it is pressed: the keyboard is left on the map, not nowhere. */
const back = (drive) => on(drive, async () => {
    const map = await drive.mount({ ...OWN(), focused: 'blue' });
    const button = map.root.querySelector('.nk-network-back');
    assert.notEqual(button.style.display, 'none');
    await drive.run(() => {
        button.focus();
        button.click();
    });
    await tick(drive);
    assert.equal(button.style.display, 'none');
    assert.ok(document.activeElement === viewportOf(map));
});

/** An app that writes its data in its markup hands new objects on every render: the map does not move. */
const inline = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN());
    await drive.run(() => map.handle().zoomIn());
    await tick(drive);
    const [before, ada] = [drawn(viewportOf(map)), nodeOf(map, 'person:blue:ada')];
    await map.update({ ...OWN(), ...drive.attributes({ class: 'mt-2' }) });
    assert.equal(drive.frames.asked(), 0, 'nothing on its way');
    assert.deepEqual(drawn(viewportOf(map)), before);
    assert.ok(nodeOf(map, 'person:blue:ada') === ada, 'the same button');
});

/** Someone more: who was there keeps their button, and the focus on it. */
const kept = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN());
    const ada = nodeOf(map, 'person:blue:ada');
    await drive.run(() => ada.focus());
    const props = OWN();
    props.groups.unshift({ id: 'new', name: 'New Press', people: [{ id: 'sven', name: 'Sven Ito', links: ['mina'] }] });
    await map.update(props);
    await tick(drive);
    assert.ok(nodeOf(map, 'person:blue:ada') === ada);
    assert.ok(document.activeElement === ada);
    assert.ok(nodeOf(map, 'person:new:sven'));
});

/** Other words and strengths, without another map. */
const settings = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN());
    const ada = nodeOf(map, 'person:blue:ada');
    await map.update({ ...OWN(), strengths: [{ id: 'strong', label: 'Client', color: 'red-500' }], teamLabel: 'Sales' });
    await tick(drive);
    assert.ok(nodeOf(map, 'person:blue:ada') === ada);
    assert.equal(ada.getAttribute('aria-label'), 'Ada Berg, CEO, Blue Works, Client, Met last week');
    assert.equal(ada.style.getPropertyValue('--nk-network-tone'), 'var(--color-red-500)');
    assert.deepEqual([...map.root.querySelectorAll('.nk-network-legend li')].map((el) => el.textContent), ['Client', 'Sales']);
});

/** A picture that does not come leaves the colours of the name under it. */
const picture = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN());
    const face = nodeOf(map, 'group:blue').querySelector('.nk-network-face');
    assert.equal(face.querySelector('img').getAttribute('alt'), '');
    face.querySelector('img').dispatchEvent(new window.Event('error'));
    assert.equal(face.childNodes.length, 0);
    const colours = (key) => ['light', 'deep', 'base'].map((name) => nodeOf(map, key).style.getPropertyValue(`--nk-network-${name}`));
    assert.ok(colours('group:blue').every((hue) => /^\d+$/.test(hue)), colours('group:blue').join(' '));
    // Two of the team never look the same.
    assert.notDeepEqual(colours('member:ines'), colours('member:mina'));
});

/** Names are written as text: none of them is ever markup. */
const text = (drive) => on(drive, async () => {
    const bad = '<img src=x onerror=alert(1)>';
    const map = await drive.mount({ team: [{ id: 'a', name: bad }], groups: [{ id: 'g', name: bad, people: [{ id: 'p', name: bad, role: bad, note: bad, links: ['a'] }] }] });
    await drive.run(() => nodeOf(map, 'person:g:p').dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })));
    assert.equal(map.root.querySelectorAll('img').length, 0);
    assert.equal(map.root.querySelector('.nk-network-tooltip-name').textContent, bad);
});

/** In French, and with the frame the app's config gives. */
const configured = (drive) => on(drive, async () => {
    const map = await drive.mount(OWN(), { config: { components: { 'network-map': { rounded: 'xl', shadow: 'none' } } }, locale: 'fr', messages: fr });
    assert.equal(viewportOf(map).getAttribute('aria-label'), 'Carte du réseau');
    assert.match(map.root.className, /rounded-xl/);
    assert.equal(nodeOf(map, 'member:ines').getAttribute('aria-label'), 'Inès Roche, contacts : 2');
    assert.deepEqual([...map.root.querySelectorAll('.nk-network-legend li')].map((el) => el.textContent), ['Forte', 'Bonne', 'Faible', 'Froide', 'Votre équipe']);
});

export const NETWORK_CHECKS = {
    'the events, to the app and to the page': listeners,
    'what an app can ask, and read': handle,
    'the way back leaves the keyboard on the map': back,
    'the same data, written anew, moves nothing': inline,
    'who is still there keeps their button': kept,
    'other strengths, the same map': settings,
    'a picture that does not come': picture,
    'names are text': text,
    'the language and the config': configured,
};
