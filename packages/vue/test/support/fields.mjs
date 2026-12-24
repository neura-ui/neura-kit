import { fieldOptions } from '../../../shared/test/described.mjs';

/**
 * The Vue side of the fields' hand-written fixture cases (MarkupFixturesTest::cases()): the
 * input's prefix and suffix are named slots there and here. The static walk and the live
 * states build them from here; `options` are what each case allows (fieldOptions()).
 */
export function fieldCases(C, h, stand) {
    return {
        'input: prefix and suffix slots': { build: () => h(C.Input, null, { prefix: () => 'https://', suffix: () => h('b', '.com') }), options: fieldOptions({}) },
        'input: prefix slot over its icon': { build: () => h(C.Input, { prefixIcon: stand() }, { prefix: () => '@' }), options: fieldOptions({}) },
        'input: in a field': {
            build: () => h(C.Field, null, () => [h(C.Label, null, () => 'Email'), h(C.Input, { name: 'email', type: 'email', invalid: true }), h(C.ErrorMessage, null, () => 'Required')]),
            options: fieldOptions({ name: 'email', invalid: true }),
        },
    };
}
