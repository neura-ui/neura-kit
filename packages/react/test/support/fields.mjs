import { NAMELESS } from '../../../shared/test/described.mjs';

/**
 * The React side of the fields' hand-written fixture cases (MarkupFixturesTest::cases()): the
 * input's prefix and suffix are named slots there, props here. The static walk and the live
 * states build them from here; `options` are what each case allows.
 */
export function fieldCases(kit, h, stand) {
    const { Input, Field, Label, ErrorMessage } = kit;

    return {
        'input: prefix and suffix slots': { build: () => h(Input, { prefix: 'https://', suffix: h('b', null, '.com') }), options: NAMELESS },
        'input: prefix slot over its icon': { build: () => h(Input, { prefix: '@', prefixIcon: stand() }), options: NAMELESS },
        'input: in a field': {
            build: () => h(Field, null, h(Label, null, 'Email'), h(Input, { name: 'email', type: 'email', invalid: true }), h(ErrorMessage, null, 'Required')),
        },
        'label: of a field': { build: () => h(Field, null, h(Label, { htmlFor: 'email', className: 'mt-2' }, 'Email'), h(Input, { id: 'email', name: 'email' })) },
    };
}

/** HTML attribute names as React spells them, and a field's starting value. */
const DOM = { readonly: 'readOnly', autocomplete: 'autoComplete', maxlength: 'maxLength', tabindex: 'tabIndex' };
export function reactField(component, props) {
    if (component === 'rating' || component === 'otp' || component === 'mention-input' || component === 'signature-pad' || component === 'composer' || component === 'chart' || component === 'map' || component === 'time-grid') return reactOwn(props);
    if (component !== 'input' && component !== 'textarea') return props;
    const out = {};
    for (const [key, value] of Object.entries(props)) out[key === 'value' ? 'defaultValue' : (DOM[key] ?? key)] = value;

    return out;
}

/** The rating's, the code's and the mention input's props as React spells them: a style object, readOnly, autoFocus, a starting value. */
function reactOwn(props) {
    const out = {};
    for (const [key, value] of Object.entries(props)) {
        if (key === 'style' && typeof value === 'string') out.style = Object.fromEntries(value.split(';').filter((part) => part.includes(':')).map((part) => part.split(':').map((side) => side.trim())).map(([name, given]) => [name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), given]));
        else out[{ readonly: 'readOnly', autofocus: 'autoFocus', value: 'defaultValue' }[key] ?? key] = value;
    }

    return out;
}
