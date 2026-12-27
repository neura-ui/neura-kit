import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { OFFICE_CHECKS } from '../../shared/test/office-behaviour.mjs';
import fr from '@neura-kit/core/lang/fr';

/** The spreadsheet and the deck, under <StrictMode> (shared/test/office-behaviour.mjs). */
afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    let given;
    await act(async () => void (given = await fn()));
    return given;
};
const drive = {
    run,
    async one(kind, props, { french = false, form = false, hold = false } = {}) {
        const told = { values: [], selections: [], titles: [] };
        const ref = React.createRef();
        let change = null;
        const Box = kit[kind === 'sheets' ? 'Sheets' : 'Slides'];
        function App() {
            const [state, set] = React.useState({ props, there: true });
            change = (next) => set((before) => ({ ...before, ...next, props: { ...before.props, ...next.props } }));
            if (!state.there) return null;
            const box = h(Box, {
                ...state.props,
                ref,
                onChange: (value) => {
                    told.values.push(value);
                    if (hold) change({ props: { value } });
                },
                onSelectionChange: (selection) => told.selections.push(selection),
                onTitleChange: (title) => told.titles.push(title),
            });
            return form ? h('form', { onSubmit: (event) => event.preventDefault() }, box) : box;
        }
        const { host } = await render(h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, h(App)));
        return { host: host.querySelector(`[data-slot="${kind}"]`).parentElement.localName === 'form' ? host.querySelector(`[data-slot="${kind}"]`) : host, told, handle: () => ref.current, set: (more) => run(() => change({ props: more })), leave: () => run(() => change({ there: false })) };
    },
};

for (const [name, check] of Object.entries(OFFICE_CHECKS)) test(`office: ${name}`, () => check(drive));

test('office: hidden for a while, a document goes on from what was written in it', { skip: !React.Activity && 'React 19.2 and later' }, async () => {
    const told = [];
    let show;
    function App() {
        const [mode, set] = React.useState('visible');
        show = (next) => run(() => set(next));
        return h(React.Activity, { mode }, h(kit.Sheets, { defaultValue: { data: [['Desk', 240]] }, debounce: 5000, onChange: (value) => told.push(value) }));
    }
    const { host } = await render(h(App));
    const cell = () => host.querySelector('[data-cell="A1"]')?.textContent;
    const until = async (text) => {
        for (let turn = 0; turn < 100 && cell() !== text; turn++) await run(() => new Promise((resolve) => setTimeout(resolve, 10)));
        assert.equal(cell(), text);
    };
    await until('Desk');
    await run(() => {
        const field = host.querySelector('.nk-sheets-input');
        field.focus();
        field.value = 'Table';
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
        field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    await show('hidden');
    assert.match(JSON.stringify(told), /Table/, 'told as it goes');
    await show('visible');
    await until('Table');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
