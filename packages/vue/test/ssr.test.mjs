import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { checkServerActions, checkServerDisclosure, checkServerNavlist, checkServerRating, checkServerTable, servedTable } from '../../shared/test/ssr.mjs';
import { actionsPage } from './support/actions.mjs';

/**
 * Server rendering in plain Node: no window, no document. Importing the package and
 * rendering every component must not touch the page.
 */
test('no page globals here', () => {
    assert.equal(typeof window, 'undefined');
    assert.equal(typeof document, 'undefined');
});

const kit = await import('../dist/index.js');
const { default: fr } = await import('@neura-kit/core/lang/fr');

test('a tooltip and a trail render on the server as Blade does before Alpine', async () => {
    const { createNeuraKit, Tooltip, Breadcrumbs, BreadcrumbsItem, Button } = kit;
    const problems = [];
    const item = (label, i, props = {}) => h(BreadcrumbsItem, { key: label, href: `/${i}`, ...props }, () => label);
    const app = createSSRApp({
        render: () => [
            h(Tooltip, { content: 'Enregistrer', kbd: '⌘ S' }, () => h(Button, null, () => 'Save')),
            h(Breadcrumbs, { maxItems: 3, responsive: false }, () => ['A', 'B', 'C', 'D', 'E'].map((label, i) => item(label, i))),
            h(Breadcrumbs, { truncate: true }, () => [item('Acme', 0, { options: ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'] }), h(BreadcrumbsItem, { key: 'p' }, () => 'Page')]),
        ],
    });
    app.use(createNeuraKit({ locale: 'fr', messages: fr }));
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    assert.match(html, /role="tooltip"[^>]*style="display:none/);
    assert.match(html, /data-bc-index="1"[^>]*hidden/);
    assert.match(html, /data-responsive/);
    assert.match(html, /placeholder="[^"]+"/, 'the switch menu has its search');
    assert.deepEqual(problems, []);
});

test('a hover card, a popover and a popup render on the server, the card waiting for the page', async () => {
    const { HoverCard, HoverCardHeader, Popover, PopoverTrigger, PopoverOverlay, Popup } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () => [
            h(HoverCard, null, { trigger: () => h('a', { href: '/ada' }, 'Ada'), default: () => h(HoverCardHeader, { title: 'Ada Lovelace' }) }),
            h(Popover, { variant: 'tooltip' }, () => [h(PopoverTrigger, null, () => 'Open'), h(PopoverOverlay, null, () => 'Hello')]),
            h(Popup, { autofocus: true }, () => 'Menu'),
        ],
    });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    // The trigger is there; the card goes to the body once on the page, as Blade teleports it.
    assert.match(html, /class="nk-hover-card-anchor"><a href="\/ada">Ada<\/a>/);
    assert.doesNotMatch(html, /hover-card-content|Ada Lovelace/);
    assert.match(html, /role="tooltip"[^>]*style="display:none/);
    assert.match(html, />Menu</);
    assert.deepEqual(problems, []);
});

test('a dropdown, its submenu and a context menu render on the server, hidden; what goes to the body waits for the page', async () => {
    const { Dropdown, DropdownItem, DropdownSubmenu, ContextMenu, ContextMenuItem } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () => [
            h(Dropdown, { button: 'Go' }, () => [h(DropdownItem, null, () => 'Rename'), h(DropdownSubmenu, { label: 'Move' }, () => h(DropdownItem, null, () => 'Inbox'))]),
            h(Dropdown, { button: 'Far', portal: true }, () => h(DropdownItem, null, () => 'Away')),
            h(ContextMenu, null, { default: () => 'Area', content: () => h(ContextMenuItem, { label: 'Copy' }) }),
        ],
    });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    // The panels are there and hidden, as x-show leaves them.
    assert.match(html, /role="menu"[^>]*style="display:none;z-index:9999/);
    assert.match(html, />Rename</);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, />Inbox</);
    // A portal's panel and the context menu go to the body once on the page, as Blade teleports them.
    assert.match(html, />Far</);
    assert.doesNotMatch(html, /Away|Copy/);
    assert.match(html, />Area</);
    assert.deepEqual(problems, []);
});

test('an input and a textarea render on the server as Blade does before Alpine: no height, the buttons named', async () => {
    const { Input, Textarea, createNeuraKit } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () => [
            h(Input, { name: 'password', type: 'password', clearable: true, copyable: true, revealable: true, prefix: 'https://', invalid: true, modelValue: 'hunter2' }),
            h(Textarea, { name: 'bio', modelValue: 'Hello', rows: 4 }),
        ],
    });
    app.use(createNeuraKit({ locale: 'fr', messages: fr }));
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    assert.match(html, /<input[^>]*type="password"[^>]*data-slot="control"/);
    assert.match(html, /value="hunter2"/);
    assert.match(html, / invalid(="")? [^>]*aria-invalid="true"/);
    assert.match(html, /--icon-count:3/);
    assert.match(html, /aria-label="Copier dans le presse-papiers"/);
    assert.match(html, /aria-label="Afficher le mot de passe"/);
    assert.match(html, /data-slot="input-prefix">https:\/\/</);
    assert.doesNotMatch(html, /data-slot-copied=|data-slot-revealed=/);
    assert.match(html, /<textarea[^>]*rows="4"[^>]*>Hello<\/textarea>/);
    assert.doesNotMatch(html, /<textarea[^>]*style=/);
    assert.deepEqual(problems, []);
});

test('a checkbox, a radio group and a switch render on the server ticked as their props say, the shown icons only', async () => {
    const { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () =>
            h('form', null, [
                h(Checkbox, { name: 'terms', value: 'yes', label: 'Terms', modelValue: true }),
                h(Checkbox, { label: 'All', indeterminate: true }),
                h(CheckboxGroup, { variant: 'cards', modelValue: ['b'] }, () => [h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })]),
                h(RadioGroup, { name: 'plan', modelValue: 'pro', label: 'Plan' }, () => [h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })]),
                h(Switch, { name: 'notify', label: 'Notify', modelValue: true }),
            ]),
    });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);
    const [terms, all] = html.match(/<div[^>]*data-slot="checkbox-wrapper"[\s\S]*?<\/label>/g);
    assert.match(terms, /aria-checked="true"[^>]*data-checked="true"/);
    assert.match(terms, /^<div data-slot="checkbox-wrapper"><input type="checkbox" tabindex="-1" hidden[^>]*>/);
    assert.deepEqual(['name="terms"', 'value="yes"', ' checked'].filter((part) => !terms.match(/^<div[^>]*><input[^>]*>/)[0].includes(part)), [], 'the hidden box sends terms=yes');
    assert.match(terms, /<svg[^>]*style="display:none;?"[^>]*><path[^>]*d="M3\.75 7\.25/, 'the dash is hidden');
    assert.match(terms, /aria-labelledby="(nk-checkbox-[^"]+)"[\s\S]*id="\1"/, 'the box is named after its label');
    assert.match(all, /aria-checked="mixed"[^>]*data-indeterminate="true"/);
    const group = html.slice(html.indexOf('data-slot="checkbox-group"'), html.indexOf('role="radiogroup"'));
    assert.deepEqual([...group.matchAll(/aria-checked="(\w+)"/g)].map((m) => m[1]), ['false', 'true'], 'the group\'s second card');
        assert.equal([...group.matchAll(/data-checked="true"[^>]*data-slot="checkbox-indicator"|aria-hidden="true"[^>]*data-checked="true"[^>]*data-slot="checkbox-indicator"/g)].length, 1, 'and its box, drawn only');
    assert.ok(html.match(/<input[^>]*type="radio"[^>]*>/g).find((input) => input.includes('value="pro"')).includes(' checked'), 'the chosen radio');
    assert.ok(!html.match(/<input[^>]*type="radio"[^>]*>/g).find((input) => input.includes('value="free"')).includes(' checked'));
    assert.match(html, /<div[^>]*role="radiogroup"[^>]*aria-labelledby="radio-group-[a-zA-Z0-9_]+-label"/);
    assert.match(html, /<button[^>]*role="switch"[^>]*aria-checked="true"/);
    assert.match(html, /<input type="hidden" name="notify" value="1"/);
    assert.deepEqual(problems, []);
});

test('an accordion, tabs and a timeline render on the server open and chosen as their props say', async () => {
    const { Accordion, AccordionItem, Tabs, TabsList, TabsTrigger, TabsContent, Timeline, TimelineItem } = kit;
    const problems = [];
    const tabs = (props, id) =>
        h(Tabs, { ...props, id }, () => [
            h(TabsList, null, () => [h(TabsTrigger, { value: 'a' }, () => 'A'), h(TabsTrigger, { value: 'b' }, () => 'B')]),
            h(TabsContent, { value: 'a' }, () => 'First'),
            h(TabsContent, { value: 'b' }, () => 'Second'),
        ]);
    const app = createSSRApp({
        render: () =>
            h('div', null, [
                h(Accordion, null, () => [h(AccordionItem, { trigger: 'A', expanded: true }, () => 'One'), h(AccordionItem, { trigger: 'B' }, () => 'Two')]),
                tabs({ defaultTab: 'b' }, 'given'),
                tabs({}, 'none'),
                tabs({ modelValue: 'b' }, 'held'),
                h(Timeline, null, () => [h(TimelineItem, { title: 'Ordered', date: 'Mon' })]),
            ]),
    });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    checkServerDisclosure(await renderToString(app));
    assert.deepEqual(problems, []);
});

test('every component renders on the server', async () => {
    const { createNeuraKit, ToastProvider, DialogProvider, Button, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, Slider, ServerToasts } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () =>
            h(ToastProvider, null, () =>
                h(DialogProvider, null, () => [
                    h(ServerToasts, { toasts: [{ id: 's', content: 'Shown once mounted', type: 'info', duration: 0 }] }),
                    h(Button, { loading: true }, () => 'Save'),
                    ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].map((variant) => h(Spinner, { key: variant, variant, label: variant })),
                    h(Modal, { open: true }, () => [h(ModalHeader, null, () => 'T'), h(ModalBody, null, () => 'B'), h(ModalFooter, null, () => 'F')]),
                    h(Modal, { open: true, inline: true }, () => [h(ModalHeader, null, () => 'H'), h(ModalBody, null, () => 'Inline')]),
                    h(Dialog, { open: false, title: 'Hidden' }),
                    h(Slider, { range: true, label: 'Age', modelValue: [20, 40], marks: true, step: 10, input: true, name: 'age', histogram: [1, 2, 3] }),
                ]),
            ),
    });
    app.use(createNeuraKit({ locale: 'fr', messages: fr }));
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    assert.match(html, /class="nk-toast"/);
    assert.doesNotMatch(html, /Shown once mounted/, 'no toast in the server HTML');
    assert.match(html, /class="nk-slider text-sm"/);
    // Nothing teleports on the server (the modal waits for the page); an inline modal renders in place.
    assert.doesNotMatch(html, />B</);
    assert.match(html, /Inline/);
    assert.match(html, /aria-valuetext="20"/);
    assert.match(html, /aria-label="Fermer"/);
    assert.match(html, /value="20"/, 'the number field and the hidden input carry the value');
    assert.deepEqual(problems, []);
});

/** A rating with its words, a read-only one, a code with a name and two characters, a code of your own boxes. */
export const ratingPage = ({ Rating, Otp, OtpInput, OtpSeparator }) => () =>
    h('div', null, [
        h(Rating, { id: 'rate', name: 'score', defaultValue: 4.3, labels: true }),
        h(Rating, { id: 'fixed', readonly: true, modelValue: 4.3, count: 87 }),
        h(Otp, { id: 'code', name: 'code', defaultValue: '12' }),
        h(Otp, { id: 'pin' }, () => [h(OtpInput), h(OtpInput), h(OtpSeparator), h(OtpInput)]),
    ]);

/** A list given the page's address, with a badge and a group that folds; a list given none. */
export const navlistPage = ({ Navlist, NavlistGroup, NavlistItem }) => () =>
    h('div', null, [
        h(Navlist, { id: 'side', currentUrl: 'https://app.test/inbox' }, () => [
            h(NavlistItem, { href: '/inbox', label: 'Inbox', badge: 3 }),
            h(NavlistGroup, { label: 'Mail', collapsable: true }, () => [h(NavlistItem, { href: '/drafts', label: 'Drafts' }), h(NavlistItem, { href: '/sent', label: 'Sent' })]),
        ]),
        h(Navlist, { id: 'plain' }, () => [h(NavlistItem, { href: '/', label: 'Home' })]),
    ]);

test('a navigation list renders on the server with the given page marked and its groups open', async () => {
    const problems = [];
    const app = createSSRApp({ render: navlistPage(kit) });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    checkServerNavlist(await renderToString(app));
    assert.deepEqual(problems, []);
});

test('a rating and a one-time code render on the server as the Alpine ones show them once running', async () => {
    const problems = [];
    const app = createSSRApp({ render: ratingPage(kit) });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    checkServerRating(await renderToString(app));
    assert.deepEqual(problems, []);
});

test('an action button, a split button and a confirm morph render on the server as Blade does before Alpine', async () => {
    const problems = [];
    const app = createSSRApp({ render: actionsPage(kit, h) });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    checkServerActions(await renderToString(app));
    assert.deepEqual(problems, []);
});

test('a table renders on the server with its rows, sorted and ticked as its props say; one that loads asks for nothing', async () => {
    const problems = [];
    const asked = [];
    const app = createSSRApp({
        render: () => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => [h(kit.Table, servedTable(h('svg', null, [h('path')]))), h(kit.Table, { load: async (request) => void asked.push(request) })]),
    });
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    checkServerTable(await renderToString(app), asked);
    assert.deepEqual(problems, []);
});
