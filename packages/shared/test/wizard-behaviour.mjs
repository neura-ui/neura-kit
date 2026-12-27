import assert from 'node:assert/strict';
import { hidden, playWizard, shownPanels, wizardButton, wizardPanels, wizardTabs } from './wizard.mjs';

/**
 * What the wizard does that a Blade state can't hold, the same for React and Vue: each
 * departure from the views, the app's answers (awaited, refused, with errors), the steps
 * changed under it, the focus, and the end of it all. `drive.mount(build)` draws a page an app
 * holds, each part by its name; `redraw` draws it again.
 */

const STEPS = ['Account', 'Team', 'Review'];
/** A wizard of `count` steps, each panel with a field. */
const whole = (part, { wizard = {}, header = {}, navigation = {}, panel, steps = STEPS } = {}) =>
    part('Wizard', { steps, ...wizard }, [
        part('WizardSteps', { key: 'steps', ...header }),
        ...steps.map((_, index) => part('WizardStep', { key: index, step: index + 1 }, panel ? (scope) => panel(part, scope) : `Panel ${index + 1}`)),
        part('WizardNavigation', { key: 'navigation', ...navigation }),
    ]);
const active = () => document.activeElement;
const data = (root) => wizardTabs(root).map((tab) => tab.dataset.state);
const press = (drive, root, move, wait = 30) => playWizard(root, [{ press: move, settle: wait }], { wrap: drive.wrap, wait: drive.pause, server: {} });
const click = (drive, el) => drive.wrap(() => el.click());
/** An answer to give by hand. */
function later() {
    const answers = [];
    const ask = (step) => new Promise((resolve, reject) => answers.push({ step, resolve, reject }));
    return { ask, answers };
}

/** Without a value nor an answer to wait for, the wizard goes through its steps by itself. */
async function onItsOwn(drive) {
    const heard = [];
    const page = await drive.mount((part) => whole(part, { wizard: { defaultValue: 2, onChange: (step) => heard.push(step) } }));
    const root = page.host.firstElementChild;
    assert.deepEqual([data(root), shownPanels(root)], [['complete', 'active', 'inactive'], [2]]);
    await press(drive, root, 'next');
    await press(drive, root, 'complete');
    assert.deepEqual([data(root), shownPanels(root)], [['complete', 'complete', 'complete'], []]);
    assert.equal(root.querySelector('[aria-live]').textContent, '');
    await press(drive, root, 'restart');
    assert.deepEqual([data(root), shownPanels(root)], [['active', 'inactive', 'inactive'], [1]]);
    await click(drive, wizardTabs(root)[2]);
    assert.deepEqual(heard, [3, 4, 1], 'started over: the third step is to reach again');
    await page.unmount();
}

/** The app's value: heard when it changes, its own words not sent back. */
async function held(drive) {
    const heard = [];
    let value = 1;
    const page = await drive.mount((part) => whole(part, { wizard: { value, onChange: (step) => heard.push(step) } }));
    const root = page.host.firstElementChild;
    value = 3;
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), heard], [[3], []]);
    value = 1;
    await page.redraw();
    await drive.pause(20);
    await click(drive, wizardTabs(root)[2]);
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), heard], [[3], [3]], 'the third step was reached: the header goes to it');
    await page.unmount();
}

/** onNext: given the step, awaited with the button's look, and asked once however many clicks. */
async function awaited(drive) {
    const { ask, answers } = later();
    const heard = [];
    const page = await drive.mount((part) => whole(part, { wizard: { onChange: (step) => heard.push(step) }, navigation: { onNext: ask }, panel: (_, scope) => `${scope.step} ${scope.busy}` }));
    const root = page.host.firstElementChild;
    const next = wizardButton(root, 'next');
    await click(drive, next);
    await click(drive, next);
    await click(drive, wizardButton(root, 'previous'));
    assert.deepEqual(answers.map(({ step }) => step), [1], 'asked once');
    assert.deepEqual([next.getAttribute('aria-busy'), next.querySelector('[data-loading]') !== null, shownPanels(root), heard], ['true', true, [1], []]);
    assert.equal(wizardPanels(root)[0].textContent, '1 true');
    await drive.wrap(() => answers[0].resolve());
    await drive.pause(20);
    assert.deepEqual([next.getAttribute('aria-busy'), next.querySelector('[data-loading]'), shownPanels(root), heard], ['false', null, [2], [2]]);
    assert.equal(wizardPanels(root)[1].textContent, '2 false');
    await page.unmount();
}

/** Errors hold the step and are given to its panel, until an answer or a step without. */
async function refused(drive) {
    let answer = { email: ['The email is required.'] };
    const page = await drive.mount((part) =>
        whole(part, { navigation: { onNext: async () => answer }, panel: (_, { step, errors }) => `${step} ${JSON.stringify(errors)}` }),
    );
    const root = page.host.firstElementChild;
    const words = () => wizardPanels(root).map((panel) => panel.textContent);
    await press(drive, root, 'next');
    assert.deepEqual([shownPanels(root), words()], [[1], ['1 {"email":["The email is required."]}', '2 {}', '3 {}']]);
    answer = false;
    await press(drive, root, 'next');
    assert.deepEqual([shownPanels(root), words()[0]], [[1], '1 {}'], 'held without a word');
    answer = { name: 'Too short' };
    await press(drive, root, 'next');
    assert.equal(words()[0], '1 {"name":"Too short"}');
    answer = {};
    await press(drive, root, 'next');
    assert.deepEqual([shownPanels(root), words()], [[2], ['1 {}', '2 {}', '3 {}']], 'no error at all: it passes');
    answer = 1;
    await press(drive, root, 'next');
    assert.deepEqual(shownPanels(root), [1], 'a number: the step to go to');
    await page.unmount();
}

/** Each button asks its own, with the step it is on; one that answers at once waits for nothing. */
async function everyButton(drive) {
    const asked = [];
    const ask = (name) => (step) => void asked.push([name, step]);
    const page = await drive.mount((part) => whole(part, { navigation: { onNext: ask('next'), onPrevious: ask('previous'), onComplete: ask('complete'), onRestart: ask('restart') } }));
    const root = page.host.firstElementChild;
    for (const move of ['next', 'previous', 'next', 'next', 'complete', 'restart']) await press(drive, root, move);
    assert.deepEqual(asked, [['next', 1], ['previous', 2], ['next', 1], ['next', 2], ['complete', 3], ['restart', 4]]);
    assert.deepEqual(shownPanels(root), [1]);
    await page.unmount();
}

/** Finish awaited: its words, disabled; refused, it has the focus back. */
async function finishing(drive) {
    const { ask, answers } = later();
    const page = await drive.mount((part) => whole(part, { wizard: { defaultValue: 3 }, navigation: { onComplete: ask } }));
    const root = page.host.firstElementChild;
    const finish = wizardButton(root, 'complete');
    const words = () => [...finish.querySelectorAll(':scope > span > span')].filter((el) => !hidden(el)).map((el) => el.textContent);
    assert.deepEqual(words(), ['Finish']);
    finish.focus();
    await click(drive, finish);
    assert.deepEqual([words(), finish.disabled], [['Processing...'], true]);
    // A browser takes the focus off a button that is disabled.
    finish.blur();
    await drive.wrap(() => answers[0].resolve(false));
    await drive.pause(20);
    assert.deepEqual([words(), finish.disabled, active() === finish], [['Finish'], false, true]);
    await page.unmount();
}

/** The app moved the step itself while it answered: it is not moved again. */
async function movedByTheApp(drive) {
    const heard = [];
    let value = 1;
    let page;
    const onNext = async () => {
        value = 3;
        await page.redraw();
    };
    page = await drive.mount((part) => whole(part, { wizard: { value, onChange: (step) => heard.push(step) }, navigation: { onNext } }));
    const root = page.host.firstElementChild;
    await press(drive, root, 'next', 60);
    assert.deepEqual([shownPanels(root), heard, wizardButton(root, 'next').getAttribute('aria-busy')], [[3], [], 'false']);
    await page.unmount();
}

/** A step reached from the header while an answer is awaited: the answer comes too late. */
async function headerMeanwhile(drive) {
    const { ask, answers } = later();
    const heard = [];
    const page = await drive.mount((part) => whole(part, { wizard: { defaultValue: 2, onChange: (step) => heard.push(step) }, navigation: { onNext: ask } }));
    const root = page.host.firstElementChild;
    await press(drive, root, 'next');
    await click(drive, wizardTabs(root)[0]);
    assert.deepEqual([shownPanels(root), wizardButton(root, 'next').getAttribute('aria-busy')], [[1], 'false']);
    await drive.wrap(() => answers[0].resolve());
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), heard], [[1], [1]]);
    await page.unmount();
}

/** A step that goes, or comes: the header, the buttons and the step reached count again. */
async function stepsThatGo(drive) {
    const heard = [];
    let steps = STEPS;
    const page = await drive.mount((part) => whole(part, { steps, wizard: { defaultValue: 3, onChange: (step) => heard.push(step) }, navigation: { showCounter: true } }));
    const root = page.host.firstElementChild;
    steps = ['Account', 'Team'];
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual([data(root), shownPanels(root), heard], [['complete', 'active'], [2], [2]], 'back to the last');
    assert.equal(root.querySelector('[data-slot=text]').textContent, 'Step 2 of 2');
    assert.ok(!hidden(wizardButton(root, 'complete')) && hidden(wizardButton(root, 'next')));
    steps = ['Account', 'Team', 'Billing', 'Review'];
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), wizardTabs(root).map((tab) => tab.getAttribute('aria-disabled'))], [[2], ['false', 'false', 'true', 'true']], 'the new ones are to reach');
    await press(drive, root, 'complete');
    assert.deepEqual(heard, [2, 5], 'finished: past the last');
    steps = ['Account', 'Team', 'Review'];
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual(shownPanels(root), [], 'a wizard that is finished stays finished');
    await page.unmount();
}

/** After a button that goes away, the focus is on the panel of the step; else it stays. */
async function focusFollows(drive) {
    const page = await drive.mount((part) => whole(part));
    const root = page.host.firstElementChild;
    await press(drive, root, 'next');
    assert.equal(active(), wizardButton(root, 'next'), 'Next is still there');
    await press(drive, root, 'next');
    assert.equal(active(), wizardPanels(root)[2], 'no Next on the last step');
    await press(drive, root, 'previous');
    await press(drive, root, 'previous');
    assert.equal(active(), wizardPanels(root)[0], 'no Back on the first');
    await press(drive, root, 'next');
    await press(drive, root, 'next');
    await press(drive, root, 'complete');
    assert.equal(active(), wizardButton(root, 'restart'), 'finished, with no panel for it: Start Over');
    await press(drive, root, 'restart');
    assert.equal(active(), wizardPanels(root)[0]);
    await page.unmount();
}

/** A focus the app moved (to the first error), or a click that took none, is left alone. */
async function focusOfTheApp(drive) {
    const page = await drive.mount((part) => part('div', {}, [
        whole(part, { wizard: { key: 'wizard', defaultValue: 2 }, navigation: { onNext: async () => document.getElementById('mine').focus() } }),
        part('input', { key: 'mine', id: 'mine' }),
    ]));
    const root = page.host.querySelector('[data-slot=wizard]');
    await press(drive, root, 'next');
    assert.equal(active().id, 'mine');
    active().blur();
    await click(drive, wizardButton(root, 'previous'));
    await click(drive, wizardButton(root, 'previous'));
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), active()], [[1], document.body]);
    await page.unmount();
}

/** The header: a step not reached does nothing, and with a last word End stops at the last step. */
async function headerKeys(drive) {
    const heard = [];
    const page = await drive.mount((part) => whole(part, { steps: ['A', 'B', 'C', 'Done'], wizard: { totalSteps: 3, onChange: (step) => heard.push(step) }, header: { variant: 'default' } }));
    const root = page.host.firstElementChild;
    const tabs = wizardTabs(root);
    const key = async (at, name) => {
        const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        await drive.wrap(() => {
            tabs[at].focus();
            tabs[at].dispatchEvent(event);
        });
        return [tabs.indexOf(active()), event.defaultPrevented];
    };
    assert.deepEqual([await key(0, 'End'), await key(1, 'Home'), await key(1, 'ArrowDown'), await key(0, 'a')], [[2, true], [0, true], [1, false], [0, false]]);
    await click(drive, tabs[1]);
    await click(drive, tabs[3]);
    assert.deepEqual([heard, shownPanels(root)], [[], [1]]);
    await page.unmount();
}

/** Past the last step the last tab is still in the reach of Tab. */
async function finishedHeader(drive) {
    const page = await drive.mount((part) => whole(part, { wizard: { defaultValue: 4 } }));
    const root = page.host.firstElementChild;
    assert.deepEqual(wizardTabs(root).map((tab) => tab.tabIndex), [-1, -1, 0]);
    await click(drive, wizardTabs(root)[1]);
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), wizardTabs(root).map((tab) => tab.tabIndex)], [[2], [-1, 0, -1]]);
    await page.unmount();
}

/** Two wizards in one page: their own ids, each tab tied to its panel, each its own step. */
async function twoWizards(drive) {
    const page = await drive.mount((part) => part('div', {}, [whole(part, { wizard: { key: 'a' } }), whole(part, { wizard: { key: 'b' } }), whole(part, { wizard: { key: 'c', id: 'named' } })]));
    const [a, b, c] = page.host.querySelectorAll('[data-slot=wizard]');
    const ids = [...page.host.querySelectorAll('[id]')].map((el) => el.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const root of [a, b, c]) {
        wizardTabs(root).forEach((tab, index) => {
            const panel = wizardPanels(root)[index];
            assert.deepEqual([tab.getAttribute('aria-controls'), panel.getAttribute('aria-labelledby')], [panel.id, tab.id]);
        });
    }
    assert.deepEqual([c.id, c.querySelector('[role=tablist]').id, wizardTabs(c)[0].id, a.querySelector('[role=tablist]').hasAttribute('id')], ['named', 'named-steps', 'named-tab-1', false]);
    await press(drive, a, 'next');
    assert.deepEqual([shownPanels(a), shownPanels(b), shownPanels(c)], [[2], [1], [1]]);
    await page.unmount();
}

/** Enter in a field moves nothing (no button of the wizard submits), and what was typed stays. */
async function fields(drive) {
    const page = await drive.mount((part) => whole(part, { panel: (part, { step }) => part('input', { name: `field-${step}` }) }));
    const root = page.host.firstElementChild;
    const input = root.querySelector('input');
    input.focus();
    input.value = 'typed';
    await drive.wrap(() => input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    assert.deepEqual(shownPanels(root), [1]);
    assert.ok([...root.querySelectorAll('button')].every((button) => button.type === 'button'));
    await press(drive, root, 'next');
    await press(drive, root, 'previous');
    assert.deepEqual([root.querySelector('input') === input, input.value], [true, 'typed']);
    await page.unmount();
}

/** Gone while an answer is awaited: nothing is heard after. */
async function goneMeanwhile(drive) {
    const { ask, answers } = later();
    const heard = [];
    const page = await drive.mount((part) => whole(part, { wizard: { onChange: (step) => heard.push(step) }, navigation: { onNext: ask } }));
    await press(drive, page.host.firstElementChild, 'next');
    await page.unmount();
    await drive.wrap(() => answers[0].resolve());
    await drive.pause(20);
    assert.deepEqual(heard, []);
}

/** An answer that throws: the step stays, the button waits no more, and the app hears of it. */
async function thrown(drive) {
    const page = await drive.mount((part) => whole(part, { navigation: { onNext: () => Promise.reject(new Error('No network')) } }));
    const root = page.host.firstElementChild;
    const heard = await drive.thrown(() => press(drive, root, 'next', 40));
    assert.deepEqual([shownPanels(root), wizardButton(root, 'next').getAttribute('aria-busy')], [[1], 'false']);
    assert.match(heard, /No network/);
    await page.unmount();
}

/** useWizard(): the wizard as a component of the app's inside it sees it; null outside. */
async function insideIt(drive) {
    let seen = 'unset';
    const reader = () => drive.reader((wizard) => ((seen = wizard), null));
    const outside = await drive.mount(() => reader());
    assert.equal(seen, null);
    await outside.unmount();

    const page = await drive.mount((part) => part('Wizard', { steps: STEPS }, [
        part('WizardNavigation', { key: 'navigation', onNext: () => ({ name: 'No' }) }),
        part('div', { key: 'reader' }, reader()),
    ]));
    const root = page.host.firstElementChild;
    assert.deepEqual([seen.step, seen.total, seen.isComplete, seen.errors, seen.busy], [1, 3, false, {}, false]);
    await press(drive, root, 'next');
    assert.deepEqual([seen.step, seen.errors], [1, { name: 'No' }]);
    await drive.wrap(() => seen.setStep(4));
    await drive.pause(20);
    assert.deepEqual([seen.step, seen.isComplete, seen.errors], [4, true, {}]);
    await page.unmount();
}

/** A part on its own, held by the app, as each of Blade's can be. */
async function alone(drive) {
    const heard = [];
    let value = 2;
    const page = await drive.mount((part) => part('div', {}, [
        part('WizardSteps', { key: 's', id: 'x', steps: STEPS, value, onChange: (step) => (heard.push(step), (value = step)) }),
        ...[1, 2, 3].map((step) => part('WizardStep', { key: step, id: 'x', step, value }, 'Panel')),
        part('WizardNavigation', { key: 'n', id: 'x', steps: STEPS, value, onChange: (step) => (heard.push(step), (value = step)) }),
    ]));
    const root = page.host.firstElementChild;
    await click(drive, wizardTabs(root)[0]);
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), hidden(wizardButton(root, 'previous')), heard], [[1], true, [1]]);
    await press(drive, root, 'next');
    await page.redraw();
    await drive.pause(20);
    assert.deepEqual([shownPanels(root), data(root), heard], [[2], ['complete', 'active', 'inactive'], [1, 2]]);
    await page.unmount();
}

/** The words of the app's language. */
async function french(drive) {
    const messages = { Step: 'Étape', of: 'sur', 'Processing...': 'En cours...', 'Start Over': 'Recommencer', 'Step :n of :total': 'Étape :n sur :total' };
    const { ask, answers } = later();
    const page = await drive.mount((part) => whole(part, { wizard: { defaultValue: 3 }, navigation: { onComplete: ask, showCounter: true } }), { locale: 'fr', messages });
    const root = page.host.firstElementChild;
    assert.equal(wizardTabs(root)[1].querySelector('.sr-only').textContent, 'Étape 2 sur 3');
    assert.deepEqual([root.querySelector('[data-slot=text]').textContent, root.querySelector('[aria-live]').textContent], ['Étape 3 sur 3', 'Étape 3 sur 3']);
    const finish = wizardButton(root, 'complete');
    await click(drive, finish);
    assert.equal([...finish.querySelectorAll(':scope > span > span')].find((el) => !hidden(el)).textContent, 'En cours...');
    await drive.wrap(() => answers[0].resolve());
    await drive.pause(20);
    assert.equal(wizardButton(root, 'restart').textContent, 'Recommencer');
    await page.unmount();
}

export const CHECKS = {
    'it goes through its steps by itself': onItsOwn,
    'the app holds the step': held,
    'Next waits for the app, asked once': awaited,
    'errors hold the step, and are its panel’s': refused,
    'each button asks its own': everyButton,
    'Finish waits, disabled, and has the focus back': finishing,
    'the app moves the step itself': movedByTheApp,
    'a step from the header drops an answer awaited': headerMeanwhile,
    'steps that go and come': stepsThatGo,
    'the focus follows': focusFollows,
    'the focus of the app is left alone': focusOfTheApp,
    'the header’s keys, and a last word': headerKeys,
    'the header once finished': finishedHeader,
    'two wizards in a page': twoWizards,
    'a field: Enter, and what it holds': fields,
    'gone while it waits': goneMeanwhile,
    'an answer that throws': thrown,
    'useWizard': insideIt,
    'a part on its own': alone,
    'its words in French': french,
};
