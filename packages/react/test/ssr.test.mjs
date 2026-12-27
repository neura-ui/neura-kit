import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { checkServerActions, checkServerDisclosure, checkServerNavlist, checkServerRating, checkServerTable, servedTable } from '../../shared/test/ssr.mjs';
import { actionsPage, navlistPage, ratingPage } from './support/hydrated-trail.mjs';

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

test('a tooltip and a trail render on the server as Blade does before Alpine', () => {
    const { NeuraKitProvider, Tooltip, Breadcrumbs, BreadcrumbsItem, Button } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    const item = (label, i, props = {}) => h(BreadcrumbsItem, { key: label, href: `/${i}`, ...props }, label);

    try {
        const html = renderToString(
            h(NeuraKitProvider, { locale: 'fr', messages: fr },
                h(Tooltip, { content: 'Enregistrer', kbd: '⌘ S' }, h(Button, null, 'Save')),
                h(Breadcrumbs, { maxItems: 3, responsive: false }, ...['A', 'B', 'C', 'D', 'E'].map((label, i) => item(label, i))),
                h(Breadcrumbs, { truncate: true }, item('Acme', 0, { options: ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'] }), h(BreadcrumbsItem, { key: 'p' }, 'Page')),
            ),
        );

        // The tip is there and hidden, as x-show leaves it; the trail folds on the server.
        assert.match(html, /role="tooltip"[^>]*style="display:none/);
        assert.match(html, /data-bc-index="1"[^>]*hidden=""/);
        assert.match(html, /data-responsive=""/);
        assert.match(html, /aria-label="Fil d’Ariane"|aria-label="[^"]+"/);
        assert.match(html, /placeholder="[^"]+"/, 'the switch menu has its search');
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('a hover card, a popover and a popup render on the server, the card waiting for the page', () => {
    const { HoverCard, HoverCardHeader, Popover, PopoverTrigger, PopoverOverlay, Popup } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h('div', null,
                h(HoverCard, { trigger: h('a', { href: '/ada' }, 'Ada') }, h(HoverCardHeader, { title: 'Ada Lovelace' })),
                h(Popover, { variant: 'tooltip' }, h(PopoverTrigger, null, 'Open'), h(PopoverOverlay, null, 'Hello')),
                h(Popup, { autofocus: true }, 'Menu'),
            ),
        );

        // The trigger is there; the card goes to the body once on the page, as Blade teleports it.
        assert.match(html, /class="nk-hover-card-anchor"><a href="\/ada">Ada<\/a>/);
        assert.doesNotMatch(html, /hover-card-content|Ada Lovelace/);
        // The popover's panel is there and hidden, as x-show leaves it.
        assert.match(html, /role="tooltip"[^>]*style="display:none/);
        assert.match(html, />Menu</);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('a dropdown, its submenu and a context menu render on the server, hidden; what goes to the body waits for the page', () => {
    const { Dropdown, DropdownItem, DropdownSubmenu, ContextMenu, ContextMenuItem } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h('div', null,
                h(Dropdown, { button: 'Go' }, h(DropdownItem, null, 'Rename'), h(DropdownSubmenu, { label: 'Move' }, h(DropdownItem, null, 'Inbox'))),
                h(Dropdown, { button: 'Far', portal: true }, h(DropdownItem, null, 'Away')),
                h(ContextMenu, { content: h(ContextMenuItem, { label: 'Copy' }) }, 'Area'),
            ),
        );

        // The panels are there and hidden, as x-show leaves them.
        assert.match(html, /role="menu"[^>]*style="display:none;z-index:9999/);
        assert.match(html, />Rename</);
        assert.match(html, /aria-expanded="false"/);
        assert.match(html, />Inbox</);
        // A portal's panel and the context menu go to the body once on the page, as Blade teleports them.
        assert.match(html, />Far</);
        assert.doesNotMatch(html, /Away|Copy/);
        assert.match(html, />Area</);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('an input and a textarea render on the server as Blade does before Alpine: no height, the buttons named', () => {
    const { Input, Textarea, NeuraKitProvider } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h(NeuraKitProvider, { locale: 'fr', messages: fr },
                h(Input, { name: 'password', type: 'password', clearable: true, copyable: true, revealable: true, prefix: 'https://', invalid: true, defaultValue: 'hunter2' }),
                h(Textarea, { name: 'bio', defaultValue: 'Hello', rows: 4 }),
            ),
        );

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
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('a checkbox, a radio group and a switch render on the server ticked as their props say, the shown icons only', () => {
    const { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h('form', null,
                h(Checkbox, { name: 'terms', value: 'yes', label: 'Terms', defaultChecked: true }),
                h(Checkbox, { label: 'All', indeterminate: true }),
                h(CheckboxGroup, { variant: 'cards', defaultValue: ['b'] }, h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })),
                h(RadioGroup, { name: 'plan', defaultValue: 'pro', label: 'Plan' }, h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })),
                h(Switch, { name: 'notify', label: 'Notify', defaultChecked: true }),
            ),
        );
        const [terms, all] = html.match(/<div[^>]*data-slot="checkbox-wrapper"[\s\S]*?<\/label>/g);
        assert.match(terms, /aria-checked="true"[^>]*data-checked="true"/);
        assert.match(terms, /^<div data-slot="checkbox-wrapper"><input type="checkbox" tabindex="-1" hidden[^>]*>/);
        assert.deepEqual(['name="terms"', 'value="yes"', ' checked'].filter((part) => !terms.match(/^<div[^>]*><input[^>]*>/)[0].includes(part)), [], 'the hidden box sends terms=yes');
        assert.match(terms, /<svg[^>]*style="display:none"[^>]*><path[^>]*d="M3\.75 7\.25/, 'the dash is hidden');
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
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('an accordion, tabs and a timeline render on the server open and chosen as their props say', () => {
    const { Accordion, AccordionItem, Tabs, TabsList, TabsTrigger, TabsContent, Timeline, TimelineItem } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    const tabs = (props, id) =>
        h(Tabs, { ...props, id }, h(TabsList, null, h(TabsTrigger, { value: 'a' }, 'A'), h(TabsTrigger, { value: 'b' }, 'B')), h(TabsContent, { value: 'a' }, 'First'), h(TabsContent, { value: 'b' }, 'Second'));

    try {
        const html = renderToString(
            h('div', null,
                h(Accordion, null, h(AccordionItem, { trigger: 'A', expanded: true }, 'One'), h(AccordionItem, { trigger: 'B' }, 'Two')),
                tabs({ defaultTab: 'b' }, 'given'),
                tabs({}, 'none'),
                tabs({ value: 'b' }, 'held'),
                h(Timeline, null, h(TimelineItem, { title: 'Ordered', date: 'Mon' })),
            ),
        );
        checkServerDisclosure(html);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('every component renders on the server', () => {
    const { NeuraKitProvider, ToastProvider, DialogProvider, Button, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, Slider } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h(NeuraKitProvider, { locale: 'fr', messages: fr },
                h(ToastProvider, null,
                    h(DialogProvider, null,
                        h(Button, { loading: true }, 'Save'),
                        ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].map((variant) => h(Spinner, { key: variant, variant, label: variant })),
                        h(Modal, { open: true }, h(ModalHeader, null, 'T'), h(ModalBody, null, 'B'), h(ModalFooter, null, 'F')),
                        h(Modal, { open: true, inline: true }, h(ModalHeader, null, 'H'), h(ModalBody, null, 'Inline')),
                        h(Dialog, { open: false, title: 'Hidden' }),
                        h(Slider, { range: true, label: 'Age', value: [20, 40], marks: true, step: 10, input: true, name: 'age', histogram: [1, 2, 3] }),
                    ),
                ),
            ),
        );

        assert.match(html, /class="nk-toast"/);
        assert.match(html, /class="nk-slider text-sm"/);
        // A portal has nothing to render into on the server; an inline modal renders in place.
        assert.doesNotMatch(html, />B</);
        assert.match(html, /Inline/);
        assert.match(html, /aria-valuetext="20"/);
        assert.match(html, /aria-label="Fermer"/);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('a navigation list renders on the server with the given page marked and its groups open', () => {
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        checkServerNavlist(renderToString(navlistPage(h, kit)));
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('a rating and a one-time code render on the server as the Alpine ones show them once running', () => {
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        checkServerRating(renderToString(ratingPage(h, kit)));
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('an action button, a split button and a confirm morph render on the server as Blade does before Alpine', () => {
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        checkServerActions(renderToString(actionsPage(h, kit)));
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});

test('the app shell renders on the server as Blade does, with the runtime script Blade writes, word for word', async () => {
    const { readFileSync } = await import('node:fs');
    const { shellCases } = await import('./support/shell.mjs');
    const cases = shellCases(kit, h, () => h('svg', null, h('path')));
    const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
    const blade = (name) => fixture.find((entry) => entry.name === name).html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        const served = (name) => renderToString(cases[name]()).match(/<script>([\s\S]*?)<\/script>/)[1];
        for (const name of ['layout: collapsable', 'layout: default', 'layout: without a sidebar', 'layout: an app']) assert.equal(served(name), blade(name), name);
        const html = renderToString(cases['layout: an app']());
        assert.equal(html.split('<script>').length, 2, 'one script, after the layout');
        assert.match(html, /<\/div><script>/);
        assert.match(html, /bg-surface-overlay[^"]*"><\/div><\/div><script>|style="display:none" class="[^"]*bg-surface-overlay/, 'the overlay hidden');
    } finally {
        console.error = original;
    }
    assert.deepEqual(errors, []);
});

test('a table renders on the server with its rows, sorted and ticked as its props say; one that loads asks for nothing', () => {
    const { NeuraKitProvider, Table } = kit;
    const errors = [];
    const asked = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        const html = renderToString(
            h(NeuraKitProvider, { locale: 'fr', messages: fr }, h(Table, servedTable(h('svg', null, h('path')))), h(Table, { load: async (request) => void asked.push(request) })),
        );
        checkServerTable(html, asked);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});
