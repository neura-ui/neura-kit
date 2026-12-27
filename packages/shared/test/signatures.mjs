import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The signature pad's states, for the packages' tests: tests/fixtures/signature-states.json, from
 * tests/js/parity/signature-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const signatureStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/signature-states.json', import.meta.url), 'utf8'));

/** The Blade case under an x-model (`sig`) holding `model`: the view's x-modelable, as an app binds it. */
export function signatureWrap(html, model) {
    const data = JSON.stringify({ sig: model }).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return `<div x-data="${data}">${html.trim().replace(/^<div /, '<div x-model="sig" ')}</div>`;
}

/** A described case's props. */
export function signatureCase(name) {
    const entry = byName[name];
    return { entry, props: { ...entry.props } };
}

/** The generated ids (nk-sign- and eight hex digits): Blade's are frozen, the components' come from their own. */
export const SIGNATURE_IDS = /nk-sign-[0-9a-f]{8}/g;

/** The state against what the component drew (`mine`) and what the page caught. */
export function checkSignatureState(state, mine, caught) {
    compare(bladeRoot(state.html), freeze(mine), { live: true, svg: 'exact', ids: SIGNATURE_IDS });
    assert.deepEqual(caught.live, state.live, 'what the live region said');
    assert.deepEqual(caught.events, state.events, 'the events sent');
    assert.deepEqual(caught.motion, state.motion, 'what was animated');
    assert.deepEqual(caught.saved, state.saved, 'the files saved');
    assert.equal(caught.focus, state.focus, 'the focus');
    if ('app' in state) assert.equal(caught.model, state.app, 'what the app holds (its model)');
}
