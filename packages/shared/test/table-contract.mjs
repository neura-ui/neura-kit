import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * tableQuery() writes the query strings TableData::fromRequest() reads: for each request in
 * tests/fixtures/table-requests.json (written by TableDataTest), the same pairs as PHP's
 * http_build_query, whose state the PHP test pins.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-requests.json', import.meta.url), 'utf8'));

const pairs = (query) => [...new URLSearchParams(query)].map(([key, value]) => `${key}=${value}`).sort();

export function tableContract(kit) {
    const { tableQuery, nextSort } = kit;

    test('the table request cases are all there', () => {
        assert.ok(fixture.length >= 8, `${fixture.length} cases`);
    });

    for (const { name, request, query } of fixture) {
        test(`tableQuery: ${name}`, () => {
            assert.deepEqual(pairs(tableQuery(request)), pairs(query));
        });
    }

    test('tableQuery leaves out empty parts, and writes a sort with its direction', () => {
        assert.equal(tableQuery({ search: '', filters: { a: '', b: null, c: [] }, page: 1 }), '');
        assert.equal(tableQuery({ sort: 'name' }), 'sort=name&direction=asc');
    });

    test('nextSort flips the same column and starts another ascending, as the Livewire Table', () => {
        assert.deepEqual(nextSort({ sort: null, direction: 'asc' }, 'name'), { sort: 'name', direction: 'asc' });
        assert.deepEqual(nextSort({ sort: 'name', direction: 'asc' }, 'name'), { sort: 'name', direction: 'desc' });
        assert.deepEqual(nextSort({ sort: 'name', direction: 'desc' }, 'name'), { sort: 'name', direction: 'asc' });
        assert.deepEqual(nextSort({ sort: 'name', direction: 'desc' }, 'city'), { sort: 'city', direction: 'asc' });
    });
}
