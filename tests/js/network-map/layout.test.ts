import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeAll, arrangeGroup, groupKey, memberKey, personKey, type NetworkGroup, type NetworkMember, type Point } from '../../../packages/laravel/resources/js/features/data/network-map/layout.ts';

/** Where everyone stands on a network map: nobody on anybody, whatever the size of the network. */

const members = (count: number): NetworkMember[] => Array.from({ length: count }, (_, i) => ({ id: `m${i}`, name: `Member ${i}` }));
/** Groups of 0 to `most` people, each in touch with one member or two, the same at every run. */
const groups = (count: number, most: number, team: number): NetworkGroup[] =>
    Array.from({ length: count }, (_, i) => ({
        id: `g${i}`,
        name: `Group ${i}`,
        people: Array.from({ length: (i * 7) % (most + 1) }, (_, k) => ({ id: `p${k}`, name: `Person ${k}`, links: team ? [`m${(i + k) % team}`, ...(k % 3 ? [] : [`m${(i * 3 + 1) % team}`])] : [] })),
    }));
const HALF = { member: 20, group: 16, person: 14 };
const half = (key: string) => HALF[key.split(':')[0] as keyof typeof HALF];

/** The two nodes nearest to touching, and the room between them. */
function closest(places: Map<string, Point>): [number, string] {
    const all = [...places];
    let least: [number, string] = [Infinity, ''];
    all.forEach(([a, from], i) => all.slice(i + 1).forEach(([b, to]) => {
        const room = Math.hypot(from.x - to.x, from.y - to.y) - half(a) - half(b);
        if (room < least[0]) least = [room, `${a} and ${b}`];
    }));

    return least;
}

for (const [team, count, most] of [[0, 3, 4], [1, 1, 1], [1, 12, 3], [2, 5, 9], [4, 72, 4], [6, 30, 24], [12, 200, 6], [30, 8, 2]]) {
    test(`everyone, ${team} members and ${count} groups of up to ${most}: nobody on anybody`, () => {
        const all = groups(count, most, team);
        const places = arrangeAll(members(team), all);
        assert.equal(places.size, team + count + all.reduce((sum, group) => sum + group.people.length, 0));
        for (const tall of [false, true]) {
            const [room, who] = closest(arrangeAll(members(team), all, tall));
            assert.ok(room >= 4, `${who}: ${room}`);
        }
        assert.ok([...places.values()].every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
        assert.deepEqual([...arrangeAll(members(team), all)], [...places], 'the same at every run');
    });
}

for (const [team, people] of [[1, 0], [1, 1], [3, 2], [8, 5], [20, 3], [5, 40], [40, 1]]) {
    test(`one group alone, ${people} people and ${team} members: nobody on anybody`, () => {
        const group: NetworkGroup = { id: 'g', name: 'Group', people: Array.from({ length: people }, (_, k) => ({ id: `p${k}`, name: 'Person', links: Array.from({ length: team }, (_, m) => `m${m}`).filter((_, m) => people === 1 || m % people === k % team || (m + k) % 4 === 0) })) };
        const places = arrangeGroup(members(team), group);
        assert.deepEqual(places.get(groupKey('g')), { x: 0, y: 0 }, 'in the middle');
        const known = members(team).filter(({ id }) => group.people.some((person) => person.links.includes(id)));
        assert.equal(places.size, 1 + people + known.length, 'and only who is in touch with it');
        for (const tall of [false, true]) {
            const [room, who] = closest(arrangeGroup(members(team), group, tall));
            assert.ok(room >= 4 || places.size === 1, `${who}: ${room}`);
        }
    });
}

test('in a tall frame the map is as much taller than wide as it is wider in a wide one', () => {
    const size = (tall: boolean) => {
        const all = [...arrangeAll(members(4), groups(40, 4, 4), tall).values()];

        return (Math.max(...all.map(({ x }) => x)) - Math.min(...all.map(({ x }) => x))) / (Math.max(...all.map(({ y }) => y)) - Math.min(...all.map(({ y }) => y)));
    };
    assert.ok(size(false) > 1.05 && size(true) < 1 / 1.05, `${size(false)} ${size(true)}`);
});

test('a group stands on the side of its members, its people towards them', () => {
    const team = members(4);
    const all = [0, 1, 2, 3].map((m): NetworkGroup => ({ id: `g${m}`, name: '', people: [{ id: 'p', name: '', links: [`m${m}`] }] }));
    const places = arrangeAll(team, all);
    for (const m of [0, 1, 2, 3]) {
        const [member, group, person] = [memberKey(`m${m}`), groupKey(`g${m}`), personKey(`g${m}`, 'p')].map((key) => places.get(key) as Point);
        assert.ok(member.x * group.x + member.y * group.y > 0, `group ${m}`);
        assert.ok(Math.hypot(person.x, person.y) < Math.hypot(group.x, group.y));
    }
});

test('links to nobody, twice to somebody, or that cancel out, are no trouble', () => {
    const places = arrangeAll(members(2), [{ id: 'g', name: '', people: [{ id: 'p', name: '', links: ['m0', 'm0', 'm1', 'nobody'] }] }]);
    assert.ok([...places.values()].every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
});
