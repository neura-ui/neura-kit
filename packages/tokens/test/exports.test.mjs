import { test } from 'node:test';
import assert from 'node:assert/strict';

import * as tokens from '../dist/index.js';

test('packs are exposed per component, shared packs at the top', () => {
    assert.equal(tokens.button.size.sm.base, 'h-8 text-sm');
    assert.equal(tokens.rounded.lg, 'rounded-lg');
    assert.equal(typeof tokens.shadow, 'object');
    assert.equal(typeof tokens.wizard.colorTailwindColors.red.active, 'string');
});

test('defaults mirror config/neura-kit.php', () => {
    assert.deepEqual(tokens.defaults.globalStyle, { shadow: 'sm', rounded: 'lg', color: 'primary' });
    assert.equal(tokens.defaults.components.button.variant, 'dark');
});

test('a JavaScript config overrides defaults the way config/neura-kit.php does', () => {
    assert.equal(tokens.componentDefault('button', 'rounded'), 'lg');
    assert.equal(tokens.componentDefault('button', 'rounded', { style: { rounded: 'xl' } }), 'xl');
    assert.equal(tokens.componentDefault('button', 'size', { components: { button: { size: 'lg' } } }), 'lg');
    assert.equal(tokens.componentDefault('button', 'color', { components: { button: { color: null } } }), 'primary');
});
