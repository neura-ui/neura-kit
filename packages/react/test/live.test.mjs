import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown, until } from './support/dom.mjs';
import en from '@neura-kit/core/lang/en';
import { bladeRoot, compare } from '../../shared/test/markup.mjs';
import { BUSY, MANAGED, freeze, liveStates, play, stubClipboard, stubLayout, stubRoom, teleported, toastsAtRest } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow, navlistOptions } from '../../shared/test/described.mjs';
import { menuCases } from './support/menus.mjs';
import { fieldCases, reactField } from './support/fields.mjs';

/**
 * The toast cards and the dialogs opened from code against the Blade views as Alpine draws
 * them (tests/fixtures/live-markup.json, written by tests/js/parity/live-markup.test.ts):
 * each state replayed from the input it was drawn from, element by element.
 */
const { DialogProvider, NeuraKitProvider, ToastProvider, useDialog, useToast } = kit;

stubLayout(window);
stubRoom(window);
stubClipboard(window);
afterEach(cleanup);
after(teardown);

const states = await liveStates();

let toast = null;
let dialog = null;
function Probe() {
    toast = useToast();
    return null;
}
function DialogProbe() {
    dialog = useDialog();
    return null;
}

async function drawToasts(toasts) {
    const { host } = await render(h(NeuraKitProvider, { locale: 'en', messages: en }, h(ToastProvider, { position: 'top-left' }, h(Probe))));
    for (const input of toasts) {
        await act(async () => {
            toast.add(input);
        });
    }
    assert.ok(await until(() => toastsAtRest(host.querySelector('.nk-toast-pile'), toasts.length)), 'the cards came to rest');

    return host.querySelector('.nk-toast-pile');
}

async function drawDialog(options, loading) {
    const { host } = await render(h(NeuraKitProvider, { locale: 'en', messages: en }, h(DialogProvider, null, h(DialogProbe))));
    await act(async () => {
        dialog.open(loading ? { ...options, onConfirm: () => new Promise(() => {}) } : options);
    });
    // At rest: the enter transition's classes gone, as Alpine leaves it.
    assert.ok(await until(() => host.querySelector('.z-9999 > div') && !host.querySelector('.ease-enter')), 'the dialog came to rest');
    if (loading) {
        const buttons = host.querySelectorAll('button');
        await act(async () => buttons[buttons.length - 1].click());
        assert.ok(await until(() => buttons[buttons.length - 1].hasAttribute('disabled')), 'the dialog is busy');
    }
    const manager = host.querySelector('.relative.z-9999');
    assert.equal(manager?.children.length, 1, 'one dialog drawn');

    return manager;
}

/** A tooltip or a trail, from its fixture case, after the state's gestures. */
const OVERLAY_COMPONENTS = { input: kit.Input, textarea: kit.Textarea, checkbox: kit.Checkbox, 'checkbox.group': kit.CheckboxGroup, 'radio.group': kit.RadioGroup, 'radio.item': kit.RadioItem, switch: kit.Switch, accordion: kit.Accordion, 'accordion.item': kit.AccordionItem, 'accordion.trigger': kit.AccordionTrigger, 'accordion.content': kit.AccordionContent, 'accordion.item.trigger': kit.AccordionTrigger, 'accordion.item.content': kit.AccordionContent, tabs: kit.Tabs, 'tabs.list': kit.TabsList, 'tabs.trigger': kit.TabsTrigger, 'tabs.content': kit.TabsContent, rating: kit.Rating, otp: kit.Otp, 'otp.input': kit.OtpInput, 'otp.separator': kit.OtpSeparator, navlist: kit.Navlist, 'navlist.item': kit.NavlistItem, 'navlist.group': kit.NavlistGroup, 'navlist.label': kit.NavlistLabel, 'navlist.separator': kit.NavlistSeparator, tooltip: kit.Tooltip, breadcrumbs: kit.Breadcrumbs, 'breadcrumbs.item': kit.BreadcrumbsItem, 'hover-card': kit.HoverCard, 'hover-card.header': kit.HoverCardHeader, 'hover-card.footer': kit.HoverCardFooter, popover: kit.Popover, 'popover.trigger': kit.PopoverTrigger, 'popover.overlay': kit.PopoverOverlay };
const stand = () => h('svg', null, h('path'));
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const MENUS = menuCases(kit, h, stand);
const FIELDS = fieldCases(kit, h, stand);
/** The state's component, drawn and played, and what its case allows (as the static walk allows it). */
async function drawOverlay(state) {
    window.NEURA_KIT_ROOM = state.room;
    const entry = byName[state.case];
    // A described case is built from its entry; a hand-written one (the menus, the fields) where the static walk builds it.
    let element = MENUS[state.case]?.() ?? FIELDS[state.case]?.build();
    let options = FIELDS[state.case]?.options ?? (state.case.startsWith('navlist') ? navlistOptions({ name: state.case, component: 'navlist', props: {} }) : {});
    if (!element) {
        const adapted = adapt(entry, stand);
        options = adapted.options;
        const children = grow(entry.slot ?? undefined, (name, given, inner, key) => h(OVERLAY_COMPONENTS[name], { ...react(given), key }, inner), stand);
        element = h(OVERLAY_COMPONENTS[entry.component], reactField(entry.component, react(adapted.props)), children);
    }
    const { host } = await render(element);
    await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: pause });
    window.NEURA_KIT_ROOM = undefined;

    return { mine: host.firstElementChild, options };
}

for (const state of states) {
    test(`live: ${state.name}`, async () => {
        const drawn = state.case ? await drawOverlay(state) : null;
        const mine = drawn ? drawn.mine : state.toasts ? await drawToasts(state.toasts) : await drawDialog(state.options, state.loading);
        const options = drawn ? drawn.options : state.toasts ? { svg: 'exact' } : { ...MANAGED, ...(state.loading ? BUSY : {}) };
        // What Blade teleported, against what the component put in the body.
        const body = state.case ? { bladeTeleported: (state.body ?? []).map(bladeRoot), teleported: teleported(document, mine.parentElement).map(freeze) } : {};
        compare(bladeRoot(state.html), freeze(mine), { live: true, ...options, ...body });
    });
}

/**
 * The rules of live mode (a node x-show hides may be left out, the exemptions above, boolean
 * and empty attributes) and what it compares that the static walk does not (text Alpine
 * writes, inlined icons, inputs): each still fails on the fault it could hide.
 */
test('live mode still catches what its rules could hide', async () => {
    const byName = Object.fromEntries(states.map((state) => [state.name, state]));
    const caught = async (name, mutate, pattern) => {
        const state = byName[name];
        const mine = freeze(state.toasts ? await drawToasts(state.toasts) : await drawDialog(state.options, state.loading));
        const options = { live: true, ...(state.toasts ? { svg: 'exact' } : { ...MANAGED, ...(state.loading ? BUSY : {}) }) };
        compare(bladeRoot(state.html), mine, options);
        mutate(mine);
        assert.throws(() => compare(bladeRoot(state.html), mine, options), pattern, `${name}: ${mutate}`);
        await cleanup();
    };

    // What Blade shows is never left out; what it hides is not shown.
    await caught('dialog: info', (el) => el.querySelector('p').remove(), /children/);
    await caught('toast: timed', (el) => el.querySelector('.nk-toast-timer').remove(), /children/);
    await caught('dialog: info', (el) => el.querySelector('p').after(Object.assign(document.createElement('div'), { className: 'mb-6' })), /style missing/);
    await caught('toast: success', (el) => el.querySelector('.nk-toast-icon').append(el.querySelector('.nk-toast-icon svg').cloneNode(true)), /children/);
    // Text Alpine writes, an inlined icon, an input's value, a toast's place.
    await caught('dialog: info', (el) => (el.querySelector('h3').textContent = 'Other'), /text/);
    await caught('dialog: xl, success button, own texts', (el) => (el.querySelectorAll('button span span')[0].textContent = 'Cancel'), /text/);
    await caught('toast: success', (el) => (el.querySelector('.nk-toast-sr, .sr-only').textContent = 'Info: '), /text/);
    await caught('toast: error', (el) => el.querySelector('.nk-toast-icon path').setAttribute('d', 'M0 0'), /: d/);
    await caught('dialog: danger, lg, input', (el) => el.querySelector('input').setAttribute('value', 'x'), /: value/);
    await caught('toast: three stacked', (el) => (el.querySelector('article').style.zIndex = '9'), /style/);
    // The exemptions are where they say and no wider.
    await caught('dialog: info', (el) => el.querySelector('h3').setAttribute('data-slot', 'title'), /writes data-slot/);
    await caught('dialog: info', (el) => el.querySelector('button').setAttribute('role', 'button'), /writes role/);
    await caught('dialog: busy', (el) => el.querySelector('button').setAttribute('aria-disabled', 'false'), /aria-disabled/);
    await caught('dialog: info', (el) => el.querySelector('button').setAttribute('aria-disabled', 'true'), /aria-disabled/);
    // A boolean attribute is still needed; an empty class is none, a class is still a class.
    await caught('dialog: busy', (el) => el.querySelector('button').removeAttribute('disabled'), /disabled missing/);
    await caught('dialog: busy', (el) => el.querySelectorAll('button')[1].querySelector('.opacity-0').removeAttribute('class'), /class missing/);
    await caught('dialog: info', (el) => el.querySelector('h3').setAttribute('class', ''), /h3.text-lg\[0\]: class/);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});
