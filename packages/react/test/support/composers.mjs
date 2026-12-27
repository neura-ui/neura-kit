import { Fragment } from 'react';
import { h, kit } from './dom.mjs';

/**
 * The composer's Blade string cases (tests/Feature/MarkupFixturesTest.php) as React draws them:
 * their slots given as props. `extra`: props a test adds (its value, what it hears).
 */
const attach = () => h('button', { type: 'button' }, 'Attach');
const send = () => h('button', { type: 'submit' }, 'Send');

export const COMPOSER_CASES = {
    'composer: default': {},
    'composer: placeholder, name, id, rows': { placeholder: 'Write to Ada', name: 'message', id: 'message', rows: 3, maxRows: 6 },
    'composer: rows, a word': { rows: 'two', maxRows: 'many' },
    'composer: header, tools, submit': { placeholder: 'Ask anything', name: 'prompt', id: 'ask', rows: '2', maxRows: '4', header: h('b', null, 'Model'), tools: attach(), submit: send() },
    'composer: tools only': { tools: h(Fragment, null, attach(), h('button', { type: 'button' }, 'Mic')) },
    'composer: submit only, Enter off': { submitOnEnter: false, submit: send() },
    'composer: Enter off as text': { submitOnEnter: 'no', tools: attach() },
    'composer: Enter on as text': { submitOnEnter: 'yes', submit: send() },
    'composer: Enter, a word': { submitOnEnter: 'sure', submit: send() },
    'composer: actions': { actions: h(Fragment, null, h('span', null, 'Left'), h('button', { type: 'button' }, 'Go')) },
    'composer: inline, tools and submit': { inline: true, placeholder: 'Reply', tools: attach(), submit: send() },
    'composer: inline, submit only': { inline: true, submit: send() },
    'composer: inline, actions': { inline: true, actions: h('button', { type: 'button' }, 'Go') },
    'composer: inline, header': { inline: true, header: 'To: Ada' },
    'composer: x-model, its attributes': { className: 'mt-2', 'data-test': 'composer', placeholder: 'Say', submit: send() },
};

export const composerElement = (name, extra = {}) => h(kit.Composer, { ...COMPOSER_CASES[name], ...extra });
