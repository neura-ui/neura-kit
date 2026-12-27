import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, until } from './support/dom.mjs';
import en from '@neura-kit/core/lang/en';
import { bladeRoot, compare } from '../../shared/test/markup.mjs';
import { BUSY, MANAGED, freeze, liveStates, play, stubClipboard, stubLayout, stubRoom, teleported, toastsAtRest } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow, navlistOptions } from '../../shared/test/described.mjs';
import { menuCases } from './support/menus.mjs';
import { fieldCases } from './support/fields.mjs';

/**
 * The toast cards and the dialogs opened from code against the Blade views as Alpine draws
 * them (tests/fixtures/live-markup.json, written by tests/js/parity/live-markup.test.ts):
 * each state replayed from the input it was drawn from, with the walker React is held to.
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
const Probe = { setup: () => ((toast = useToast()), () => null) };
const DialogProbe = { setup: () => ((dialog = useDialog()), () => null) };

async function drawToasts(toasts) {
    const { host } = await render(() => h(NeuraKitProvider, { locale: 'en', messages: en }, () => h(ToastProvider, { position: 'top-left' }, () => h(Probe))));
    for (const input of toasts) {
        toast.add(input);
        await settle();
    }
    assert.ok(await until(() => toastsAtRest(host.querySelector('.nk-toast-pile'), toasts.length)), 'the cards came to rest');

    return host.querySelector('.nk-toast-pile');
}

async function drawDialog(options, loading) {
    const { host } = await render(() => h(NeuraKitProvider, { locale: 'en', messages: en }, () => h(DialogProvider, null, () => h(DialogProbe))));
    dialog.open(loading ? { ...options, onConfirm: () => new Promise(() => {}) } : options);
    await settle();
    // At rest: the enter transition's classes gone, as Alpine leaves it.
    assert.ok(await until(() => host.querySelector('.z-9999 > div') && !host.querySelector('.ease-enter')), 'the dialog came to rest');
    if (loading) {
        const buttons = host.querySelectorAll('button');
        buttons[buttons.length - 1].click();
        assert.ok(await until(() => buttons[buttons.length - 1].hasAttribute('disabled')), 'the dialog is busy');
    }
    const manager = host.querySelector('.relative.z-9999');
    assert.equal(manager?.children.length, 1, 'one dialog drawn');

    return manager;
}

/** A tooltip or a trail, from its fixture case, after the state's gestures. */
const OVERLAY_COMPONENTS = { input: kit.Input, textarea: kit.Textarea, checkbox: kit.Checkbox, 'checkbox.group': kit.CheckboxGroup, 'radio.group': kit.RadioGroup, 'radio.item': kit.RadioItem, switch: kit.Switch, accordion: kit.Accordion, 'accordion.item': kit.AccordionItem, 'accordion.trigger': kit.AccordionTrigger, 'accordion.content': kit.AccordionContent, 'accordion.item.trigger': kit.AccordionTrigger, 'accordion.item.content': kit.AccordionContent, tabs: kit.Tabs, 'tabs.list': kit.TabsList, 'tabs.trigger': kit.TabsTrigger, 'tabs.content': kit.TabsContent, rating: kit.Rating, otp: kit.Otp, 'otp.input': kit.OtpInput, 'otp.separator': kit.OtpSeparator, navlist: kit.Navlist, 'navlist.item': kit.NavlistItem, 'navlist.group': kit.NavlistGroup, 'navlist.label': kit.NavlistLabel, 'navlist.separator': kit.NavlistSeparator, tooltip: kit.Tooltip, breadcrumbs: kit.Breadcrumbs, 'breadcrumbs.item': kit.BreadcrumbsItem, 'hover-card': kit.HoverCard, 'hover-card.header': kit.HoverCardHeader, 'hover-card.footer': kit.HoverCardFooter, popover: kit.Popover, 'popover.trigger': kit.PopoverTrigger, 'popover.overlay': kit.PopoverOverlay };
const stand = () => h('svg', null, [h('path')]);
const pause = async (ms) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};
const MENUS = menuCases(kit, h, stand);
const FIELDS = fieldCases(kit, h, stand);

/** The state's component, drawn and played, and what its case allows (as the static walk allows it). */
async function drawOverlay(state) {
    window.NEURA_KIT_ROOM = state.room;
    const entry = byName[state.case];
    // A described case is built from its entry; a hand-written one (the menus, the fields) where the static walk builds it.
    let draw = MENUS[state.case] ?? FIELDS[state.case]?.build;
    let options = FIELDS[state.case]?.options ?? (state.case.startsWith('navlist') ? navlistOptions({ name: state.case, component: 'navlist', props: {} }) : {});
    if (!draw) {
        const adapted = adapt(entry, stand);
        const props = adapted.props;
        options = adapted.options;
        const children = Array.isArray(entry.slot) ? grow(entry.slot, (name, given, inner, key) => h(OVERLAY_COMPONENTS[name], { ...given, key }, inner == null ? undefined : () => inner), stand) : entry.slot;
        draw = () => h(OVERLAY_COMPONENTS[entry.component], props, children == null ? undefined : () => children);
    }
    const { host } = await render(draw);
    await play(host.firstElementChild, state.steps, { wrap: async (fn) => {
        await fn();
        await settle();
    }, wait: pause });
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

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
