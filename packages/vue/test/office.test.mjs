import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { OFFICE_CHECKS } from '../../shared/test/office-behaviour.mjs';
import fr from '@neura-kit/core/lang/fr';

/** The spreadsheet and the deck (shared/test/office-behaviour.mjs). */
afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    const given = await fn();
    await settle();
    return given;
};
/** React's names for the same props. */
const vue = ({ value, readOnly, ...props }) => ({ ...props, ...(value === undefined ? {} : { modelValue: value }), ...(readOnly === undefined ? {} : { readonly: readOnly }) });
const drive = {
    run,
    async one(kind, props, { french = false, form = false, hold = false } = {}) {
        const told = { values: [], selections: [], titles: [] };
        const box = Vue.ref(null);
        const state = Vue.reactive({ props, there: true });
        const Box = kit[kind === 'sheets' ? 'Sheets' : 'Slides'];
        const draw = () =>
            h(Box, {
                ...vue(state.props),
                ref: box,
                'onUpdate:modelValue': (value) => {
                    told.values.push(value);
                    if (hold) state.props = { ...state.props, value };
                },
                onSelectionChange: (selection) => told.selections.push(selection),
                onTitleChange: (title) => told.titles.push(title),
            });
        const { host } = await render(() => h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, () => (state.there ? (form ? h('form', { onSubmit: (event) => event.preventDefault() }, [draw()]) : draw()) : null)));
        return { host: form ? host.querySelector(`[data-slot="${kind}"]`) : host, told, handle: () => box.value, set: (more) => run(() => (state.props = { ...state.props, ...more })), leave: () => run(() => (state.there = false)) };
    },
};

for (const [name, check] of Object.entries(OFFICE_CHECKS)) test(`office: ${name}`, () => check(drive));

test('office: `@change` is told of the document, not of the fields inside', async () => {
    const heard = [];
    const { host } = await render(() => h(kit.Sheets, { defaultValue: { data: [['Desk']] }, title: 'Budget', debounce: 5, onChange: (value) => heard.push(value) }));
    for (let turn = 0; turn < 100 && !host.querySelector('.nk-sheets-stage'); turn++) await run(() => new Promise((resolve) => setTimeout(resolve, 10)));
    const name = host.querySelector('input.nk-doc-name');
    await run(() => name.dispatchEvent(new window.Event('change', { bubbles: true })));
    assert.deepEqual(heard, []);
    await run(() => {
        const field = host.querySelector('.nk-sheets-input');
        field.focus();
        field.value = 'Table';
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
        field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    await run(() => new Promise((resolve) => setTimeout(resolve, 40)));
    assert.equal(heard.length, 1);
    assert.match(JSON.stringify(heard[0].sheets), /Table/);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
