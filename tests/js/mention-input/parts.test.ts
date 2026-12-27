import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    findMentionTrigger,
    mentionInitials,
    mentionInputId,
    mentionInputSettings,
    mentionMeta,
    mentionsIn,
    rankMentions,
    reconcileMentions,
    serializeMentions,
    type Mention,
} from '../../../packages/shared/src/mention-input.ts';

/**
 * The mention input's pure parts (packages/shared/src/mention-input.ts), as the view's script
 * (packages/laravel/resources/js/features/forms/mention-input.ts) has them: the text's mentions after an edit,
 * the trigger at the caret, the ranking, the serialized text; and the view's PHP settings.
 */

const ALICE: Mention = { kind: 'person', id: 'u1', label: 'Alice Martin', start: 3, end: 16 };
const DESIGN: Mention = { kind: 'channel', id: 'c2', label: 'design', start: 22, end: 29 };
const TEXT = 'Hi @Alice Martin, see #design';

test('an edit keeps the mentions it leaves whole, moved', () => {
    const cases: Array<[string, string, Mention[]]> = [
        [TEXT, `${TEXT}!`, [ALICE, DESIGN]],
        [TEXT, `Oh ${TEXT}`, [{ ...ALICE, start: 6, end: 19 }, { ...DESIGN, start: 25, end: 32 }]],
        [TEXT, 'Hi @Alice Martin, #design', [ALICE, { ...DESIGN, start: 18, end: 25 }]],
        [TEXT, 'Hi @Alice Marxtin, see #design', [{ ...DESIGN, start: 23, end: 30 }]],
        [TEXT, 'Hi , see #design', [{ ...DESIGN, start: 9, end: 16 }]],
        [TEXT, 'Good morning everyone', []],
        [TEXT, '', []],
    ];
    for (const [before, after, expected] of cases) assert.deepEqual(reconcileMentions(before, after, [ALICE, DESIGN]), expected, after);
    // Left whole by the edit, but not its token where it stands: dropped, as the view drops it.
    assert.deepEqual(reconcileMentions('Hi Bob', 'Hi Bob!', [{ kind: 'person', id: 'u1', label: 'Alice', start: 0, end: 6 }]), [], 'not its token');
});

test('the trigger at the caret: after a boundary, on one line, outside a mention, 48 letters at most', () => {
    const cases: Array<[string, number, Mention[], unknown]> = [
        ['@', 1, [], { kind: 'person', start: 0, query: '' }],
        ['Hey @bo', 7, [], { kind: 'person', start: 4, query: 'bo' }],
        ['See #de', 7, [], { kind: 'channel', start: 4, query: 'de' }],
        ['(@a', 3, [], { kind: 'person', start: 1, query: 'a' }],
        ['"#a', 3, [], { kind: 'channel', start: 1, query: 'a' }],
        ['@bo x', 5, [], { kind: 'person', start: 0, query: 'bo x' }],
        ['mail@b', 6, [], null],
        ['@a\nb', 4, [], null],
        ['Hey @bo', 2, [], null],
        [`@${'a'.repeat(48)}`, 49, [], { kind: 'person', start: 0, query: 'a'.repeat(48) }],
        [`@${'a'.repeat(49)}`, 50, [], null],
        [TEXT, 10, [ALICE, DESIGN], null],
        [TEXT, 16, [ALICE, DESIGN], null],
        [`${TEXT} @`, 31, [ALICE, DESIGN], { kind: 'person', start: 30, query: '' }],
    ];
    for (const [text, caret, mentions, expected] of cases) assert.deepEqual(findMentionTrigger(text, caret, mentions), expected, `${text} at ${caret}`);
});

test('the ranking: a name that starts with it, then a word, then anywhere, then a role or a description', () => {
    const people = [
        { id: 'a', name: 'Dan Alvarez' },
        { id: 'b', name: 'Alice Martin', role: 'Design' },
        { id: 'c', name: 'Bob Stone', role: 'Engineering' },
        { id: 'd', name: 'Kalani' },
    ];
    const names = (query: string) => rankMentions(people, query).map((person) => person.name);
    assert.deepEqual(names(''), ['Dan Alvarez', 'Alice Martin', 'Bob Stone', 'Kalani'], 'all, in order');
    assert.deepEqual(names('al'), ['Alice Martin', 'Dan Alvarez', 'Kalani']);
    assert.deepEqual(names(' AL '), ['Alice Martin', 'Dan Alvarez', 'Kalani'], 'trimmed, any case');
    assert.deepEqual(names('eng'), ['Bob Stone']);
    assert.deepEqual(names('zz'), []);
});

test('the serialized text, the initials and the second line', () => {
    assert.equal(serializeMentions(TEXT, [DESIGN, ALICE]), 'Hi <@u1>, see <#c2>');
    assert.equal(serializeMentions('plain', []), 'plain');
    assert.equal(mentionInitials('Alice Martin Moreau'), 'AM');
    assert.equal(mentionInitials('élodie'), 'É');
    assert.equal(mentionMeta({ id: 'c', name: 'general', description: 'Company news', members: 42 }), 'Company news · 42 members');
    assert.equal(mentionMeta({ id: 'c', name: 'random', members: 1 }), '1 members', "the view's words, kept");
    assert.equal(mentionMeta({ id: 'c', name: 'design', description: 'Crits' }), 'Crits');
    assert.equal(mentionMeta({ id: 'u', name: 'Bob', role: 'Engineering' }), 'Engineering');
    assert.equal(mentionMeta({ id: 'u', name: 'Dan' }), '');
});

test('the mentions a text starts with: those that read as their token, none over another', () => {
    assert.deepEqual(mentionsIn(TEXT, [DESIGN, ALICE]), [ALICE, DESIGN], 'in order');
    assert.deepEqual(mentionsIn('Hello there, how are you doing', [ALICE, DESIGN]), []);
    assert.deepEqual(mentionsIn(TEXT, [ALICE, { kind: 'person', id: 'u9', label: 'Alice', start: 3, end: 9 }]), [ALICE], 'the first of two over each other');
    const robot = { ...ALICE, kind: 'robot', id: 7, extra: true };
    assert.deepEqual(mentionsIn(TEXT, [robot]), [robot], 'a kind that is not a channel read as a person, and kept as given');
    assert.deepEqual(mentionsIn(TEXT, 'not a list'), []);
    assert.deepEqual(mentionsIn(TEXT, [null, { start: '3' }, ALICE]), [ALICE]);
});

test("the view's settings: rows, limits, placement, lists, look", () => {
    const odd = mentionInputSettings({ people: '[{"id":"u1","name":"A"}]', channels: 'not json', minRows: 0, maxRows: -2, maxSuggestions: 0, placement: 'left', submitOnEnter: 'yes', variant: 'neon', size: 'huge', color: 'Bad Color!' }, 'odd');
    assert.deepEqual([odd.minRows, odd.engine.maxRows, odd.engine.maxSuggestions, odd.engine.placement, odd.engine.submitOnEnter], [1, 1, 1, 'auto', true]);
    assert.deepEqual(odd.engine.people, [{ id: 'u1', name: 'A' }]);
    assert.deepEqual(odd.engine.channels, []);
    assert.deepEqual([odd.size, odd.variant, odd.color], ['md', 'outline', 'primary']);
    assert.equal(odd.engine.listId, 'odd-list');

    const plain = mentionInputSettings({}, 'x');
    assert.equal(plain.placeholder, 'Write a comment, @ to mention');
    assert.deepEqual([plain.label, plain.name, plain.ariaLabel, plain.engine.text], [null, null, null, '']);
    assert.equal(mentionInputSettings({ placeholder: null, label: '  ', name: 'n', ariaLabel: 'Reply' }, 'x').placeholder, '');
    assert.equal(mentionInputSettings({ label: '  ' }, 'x').label, null, 'a blank label is none');
    const look = mentionInputSettings({ variant: 'danger-solid', color: '' }, 'x');
    assert.deepEqual([look.variant, look.color], ['solid', 'danger']);
    assert.deepEqual([mentionInputSettings({ variant: 'soft', shadow: 'lg' }, 'x').shadowClass], ['shadow-none']);
});

test("the id, as the view's nk-mention- and eight hex digits, from a framework's stable id", () => {
    assert.match(mentionInputId(':r1:'), /^nk-mention-[0-9a-f]{8}$/);
    assert.equal(mentionInputId(':r1:'), mentionInputId(':r1:'));
    assert.notEqual(mentionInputId(':r1:'), mentionInputId(':r2:'));
});
