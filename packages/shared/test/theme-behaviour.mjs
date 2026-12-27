import assert from 'node:assert/strict';
import { bladeRoot, byName } from './markup.mjs';
import { themeReset } from './live.mjs';

/**
 * What the theme switcher's states cannot show, checked the same way in React and Vue. Each
 * check takes a `drive`: mount(...props) (switchers side by side; current(i), update(...props),
 * unmount()), play(el, steps), act(fn), pause(ms), media, motion and vt (the page's stubs),
 * heard (its theme-changed events), store() (the package's themeStore()), icon(name) (an
 * app's icon) and className(text) (the prop a framework takes classes by).
 */

/** A page with nothing stored, the system light: its store forgotten, as a page load. */
function fresh(drive) {
    drive.media.reset();
    themeReset(window, null);
    delete window.__nkTheme;
    drive.heard.length = 0;
}

const pathsOf = (root) =>
    [...root.querySelectorAll('svg')].map((svg) => ({
        box: ['width', 'height', 'viewBox', 'fill', 'stroke'].map((name) => svg.getAttribute(name)),
        paths: [...svg.querySelectorAll('path')].map((path) => ['d', 'fill-rule', 'clip-rule', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].map((name) => path.getAttribute(name))),
    }));

export async function checkThemeIcons(drive) {
    for (const name of ['theme switcher: default', 'theme switcher: stacked', 'theme switcher: inline', 'theme switcher: stacked, outline, qr scan', 'theme switcher: stacked, micro', 'theme switcher: an unknown icon variant']) {
        fresh(drive);
        const page = await drive.mount(byName[name].props);
        assert.deepEqual(pathsOf(page.current()), pathsOf(bladeRoot(byName[name].html)), `${name}: the icons`);
        await page.unmount();
    }
}

export async function checkThemeTwoAgree(drive) {
    fresh(drive);
    const page = await drive.mount({ variant: 'stacked' }, { variant: 'inline' });
    const [stacked, inline] = [page.current(0), page.current(1)];
    const shown = () => [...inline.querySelectorAll('button')].map((button) => button.style.display !== 'none');
    assert.deepEqual(shown(), [true, false], 'the light page: the sun shown');
    await drive.play(stacked, [{ click: '.nk-btn-group > button:nth-child(2)' }]);
    assert.deepEqual(shown(), [false, true], 'dark chosen in one, the other turns');
    assert.deepEqual([...stacked.querySelectorAll('button')].map((button) => button.getAttribute('aria-pressed')), ['false', 'true', 'false']);
    await drive.play(inline, [{ click: '.size-10 > button:nth-child(2)' }]);
    assert.deepEqual([...stacked.querySelectorAll('button')].map((button) => button.getAttribute('aria-pressed')), ['true', 'false', 'false'], 'and back');
    assert.deepEqual(drive.heard, ['theme-changed: {"theme":"light"}', 'theme-changed: {"theme":"dark"}', 'theme-changed: {"theme":"light"}'], 'the page drawn once as it loads, then once a change');
    await page.unmount();
}

export async function checkThemeStore(drive) {
    fresh(drive);
    const page = await drive.mount({ variant: 'stacked' });
    const store = drive.store();
    const pressed = () => [...page.current().querySelectorAll('button')].map((button) => button.getAttribute('aria-pressed'));
    assert.deepEqual(store.state(), { stored: 'light', current: 'light' });
    await drive.act(() => store.set('dark'));
    await drive.pause(10);
    assert.deepEqual(pressed(), ['false', 'true', 'false'], 'set from the app');
    assert.ok(document.documentElement.classList.contains('dark'));
    assert.equal(localStorage.getItem('theme'), 'dark');
    assert.equal(store.isDark, true);
    await drive.act(() => store.system());
    await drive.pause(10);
    assert.deepEqual(pressed(), ['false', 'false', 'true']);
    assert.equal(store.isResolvedToLight, true, 'the system is light');
    // The transition's defaults, as $theme.configure sets them for the page.
    assert.equal(store.animation().animationType, 'circle');
    store.configure({ animationType: 'none', duration: 300 });
    assert.deepEqual([store.animation().animationType, store.animation().duration], ['none', 300]);
    drive.vt.enable(true);
    await drive.act(() => store.dark());
    await drive.pause(40);
    assert.deepEqual(drive.vt.log, [], 'none: no transition');
    assert.ok(document.documentElement.classList.contains('dark'));
    store.configure({ animationType: 'circle', duration: 480 });
    drive.vt.enable(false);
    await page.unmount();
}

export async function checkThemeRootProps(drive) {
    fresh(drive);
    const page = await drive.mount({ variant: 'stacked', ...drive.className('ml-2'), 'data-test': 'theme', id: 'theme' }, { variant: 'pullcord', noEntrance: true, ...drive.className('top-0'), 'data-test': 'cord' });
    const [box, cord] = [page.current(0), page.current(1)];
    assert.deepEqual([box.className, box.getAttribute('data-test'), box.id], ['flex items-center ml-2', 'theme', 'theme']);
    assert.deepEqual([cord.className, cord.getAttribute('data-test')], ['nk-pullcord top-0', 'cord']);
    await page.unmount();
}

export async function checkThemeNavigated(drive) {
    fresh(drive);
    const page = await drive.mount({ variant: 'stacked' });
    localStorage.setItem('theme', 'dark');
    await drive.act(() => document.dispatchEvent(new window.Event('livewire:navigated')));
    assert.ok(document.documentElement.classList.contains('dark'), 'the stored theme drawn on the new page');
    assert.equal(document.documentElement.style.colorScheme, 'dark');
    assert.deepEqual(drive.heard.at(-1), 'theme-changed: {"theme":"dark"}');
    await page.unmount();
}

export async function checkThemeCordUnmount(drive) {
    fresh(drive);
    drive.motion.manual(true);
    const page = await drive.mount({ variant: 'pullcord', noEntrance: true });
    await drive.play(page.current(), [{ click: '.nk-pullcord-knob', detail: 1 }]);
    assert.equal(await drive.motion.tick(1), true, 'it sways');
    await page.unmount();
    assert.equal(await drive.motion.tick(1), false, 'no frame asked for once it is gone');
    await drive.act(() => window.dispatchEvent(new window.CustomEvent('theme-changed', { detail: { theme: 'light' } })));
    drive.motion.manual(false);
}

export async function checkThemeCordSettings(drive) {
    fresh(drive);
    drive.motion.manual(true);
    const page = await drive.mount({ variant: 'pullcord', noEntrance: true, gravity: 900, ariaLabel: 'Lights' });
    const rope = () => page.current().querySelector('.nk-pullcord-svg > path').getAttribute('d');
    const knob = () => page.current().querySelector('.nk-pullcord-knob');
    const rest = rope();
    await drive.play(page.current(), [{ click: '.nk-pullcord-knob', detail: 1 }]);
    await drive.motion.tick(5);
    const swaying = rope();
    assert.notEqual(swaying, rest);
    await page.update({ variant: 'pullcord', noEntrance: true, gravity: 900, ariaLabel: 'Light switch' });
    assert.deepEqual([knob().getAttribute('aria-label'), knob().getAttribute('title')], ['Light switch', 'Light switch'], 'a new name');
    assert.equal(rope(), swaying, 'the same cord: it sways on');
    await page.update({ variant: 'pullcord', noEntrance: true, gravity: 2000, ariaLabel: 'Light switch' });
    assert.equal(rope(), rest, 'new physics: the cord starts again, at rest');
    assert.equal(await drive.motion.tick(1), false, 'and still');
    drive.motion.manual(false);
    await page.unmount();
}
