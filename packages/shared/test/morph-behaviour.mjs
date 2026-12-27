import assert from 'node:assert/strict';

/**
 * The kit's popup motion (menu-morph, packages/laravel/resources/js/features/overlays/menu-morph.ts) as the
 * React and Vue packages start it, checked the same way in both: a menu panel grows out of what
 * opened it and shrinks back into it, a tooltip is left as it is, nothing moves when motion is
 * reduced, and the motion is started once on a page whatever the number of menus. Its frames
 * against Blade's: the split button's and button group's states (actions.mjs, groups.mjs) and a
 * browser. `drive` is each package's: mount(kind) ('dropdown', 'two dropdowns' or 'tooltip';
 * the element drawn), play(el, steps), pause(ms), motion (stubMotion's) and media (stubMedia's).
 */

const TRIGGER = '.rounded-field';
// Counted, not compared: on a failure, an animation's target would print the whole DOM graph (for minutes).
const morphs = (motion) => motion.calls.filter((call) => (call.keyframes ?? []).some((frame) => 'transformOrigin' in frame && 'borderRadius' in frame && 'scale' in frame));

export async function checkMorphGrowsAndShrinks(drive) {
    drive.motion.reset();
    const root = await drive.mount('dropdown');
    const panel = root.querySelector('.nk-menu-motion');
    await drive.play(root, [{ click: TRIGGER }, { wait: 60 }]);
    const [open, ...more] = morphs(drive.motion);
    assert.equal(more.length, 0, 'one motion as it opens');
    assert.ok(open.target === panel, 'on its panel');
    assert.equal(open.options.duration, 240, 'in the time the scale gives panels and menus');
    assert.deepEqual(open.keyframes.map((frame) => frame.scale), [open.keyframes[0].scale, '1 1'], 'it grows to its size');
    assert.notEqual(open.keyframes[0].scale, '1 1', 'from its trigger’s');
    await drive.play(root, [{ click: TRIGGER }, { wait: 60 }]);
    const shut = morphs(drive.motion).slice(1);
    assert.equal(shut.length, 1, 'one as it shuts');
    assert.equal(shut[0].options.duration, 180);
    assert.deepEqual(shut[0].keyframes.map((frame) => frame.scale), ['1 1', open.keyframes[0].scale], 'back into its trigger');
    await drive.pause(300);
    assert.equal(panel.style.display, 'none', 'gone');
    assert.equal(panel.style.scale, '', 'nothing left on the panel');
}

export async function checkMorphLeavesTooltips(drive) {
    drive.motion.reset();
    const root = await drive.mount('tooltip');
    await drive.play(root, [{ hover: '[data-slot=tooltip]' }, { wait: 400 }]);
    const tip = root.ownerDocument.querySelector('.nk-tooltip');
    assert.notEqual(tip.style.display, 'none', 'the tooltip shows');
    assert.equal(morphs(drive.motion).length, 0, 'and does not grow');
}

export async function checkMorphStillWhenReduced(drive) {
    drive.motion.reset();
    drive.media.reset({ reduced: true });
    const root = await drive.mount('dropdown');
    await drive.play(root, [{ click: TRIGGER }, { wait: 60 }]);
    assert.notEqual(root.querySelector('.nk-menu-motion').style.display, 'none', 'the menu opens');
    assert.equal(morphs(drive.motion).length, 0, 'and does not grow');
    drive.media.reset();
}

export async function checkMorphOncePerPage(drive) {
    drive.motion.reset();
    const root = await drive.mount('two dropdowns');
    await drive.play(root, [{ click: TRIGGER }, { wait: 60 }]);
    assert.equal(root.ownerDocument.defaultView.__nkMenuMorph, true, 'started on the page');
    assert.equal(morphs(drive.motion).length, 1, 'once, whatever the number of menus');
}
