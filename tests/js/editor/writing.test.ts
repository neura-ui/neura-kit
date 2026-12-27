import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { autolink, autotext } from '../../../packages/laravel/resources/js/features/editor/native/autotext.ts';
import { drawEquation, EQUATION_PARTS, makeEquation, paintEquation } from '../../../packages/laravel/resources/js/features/editor/native/equation.ts';
import { templateHtml, TEMPLATES } from '../../../packages/laravel/resources/js/features/editor/native/templates.ts';

const doc = new Window().document as unknown as Document;
/** What a text becomes once its last character is typed. */
const typed = (text: string, locale = 'en') => {
    const swap = autotext(text, locale);
    return swap ? text.slice(0, text.length - swap.remove) + swap.text : text;
};
/** An equation's elements and signs, without the outer pair. */
const drawn = (source: string, display = false) => {
    const write = (node: any): string => (node.nodeType === 3 ? node.nodeValue : `${node.localName}(${Array.from(node.childNodes).map(write).join(' ')})`);
    const math = drawEquation(doc, source, display) as any;
    return Array.from(math.firstChild.childNodes).map(write).join(' ');
};

test('quotes curl by the language they are typed in', () => {
    assert.equal(typed('"'), '“');
    assert.equal(typed('He said "'), 'He said “');
    assert.equal(typed('He said “yes"'), 'He said “yes”');
    assert.equal(typed('("'), '(“');
    assert.equal(typed('Il dit "', 'fr'), 'Il dit «\u00a0');
    assert.equal(typed('Il dit «\u00a0oui"', 'fr-FR'), 'Il dit «\u00a0oui\u00a0»');
    assert.equal(typed("don'"), 'don’');
    assert.equal(typed("'"), '‘');
    assert.equal(typed("l'", 'fr'), 'l’');
});

test('signs, dashes, arrows and fractions', () => {
    for (const [from, to] of [['a...', 'a…'], ['(c)', '©'], ['(TM)', '™'], ['->', '→'], ['a -->', 'a →'], ['<-', '←'], ['←>', '↔'], ['=>', '⇒'], ['a---', 'a—'], ['a -- ', 'a – '], ['1/2 ', '½ '], ['and 3/4 ', 'and ¾ ']]) assert.equal(typed(from), to);
    for (const same of ['a', '--', '-', '11/2 ', '1/2', '..', '(c']) assert.equal(typed(same), same);
});

test('an address typed becomes a link, without what closes the sentence', () => {
    assert.deepEqual(autolink('see https://example.com/a?b=1.'), { start: 4, end: 29, href: 'https://example.com/a?b=1' });
    assert.equal(autolink('(www.example.com)')!.href, 'https://www.example.com');
    assert.equal(autolink('https://a.org/x_(y)')!.href, 'https://a.org/x_(y)');
    assert.deepEqual(autolink('to ada@example.com'), { start: 3, end: 18, href: 'mailto:ada@example.com' });
    for (const none of ['', 'a word', 'example.com', 'http://', 'a@b', 'javascript:alert(1)']) assert.equal(autolink(none), null, none);
});

test('an equation is drawn from what is written', () => {
    assert.equal(drawn('x^2'), 'msup(mi(x) mn(2))');
    assert.equal(drawn('\\frac{a+1}{b}'), 'mfrac(mrow(mi(a) mo(+) mn(1)) mi(b))');
    assert.equal(drawn('a_i^{n}'), 'msubsup(mi(a) mi(i) mi(n))');
    assert.equal(drawn('\\sqrt[3]{x}'), 'mroot(mi(x) mn(3))');
    assert.equal(drawn('\\alpha \\leq 2\\pi'), 'mi(α) mo(≤) mn(2) mi(π)');
    assert.equal(drawn('\\sum_{i=1}^n i'), 'msubsup(mo(∑) mrow(mi(i) mo(=) mn(1)) mi(n)) mi(i)');
    assert.equal(drawn('\\sum_{i=1}^n i', true), 'munderover(mo(∑) mrow(mi(i) mo(=) mn(1)) mi(n)) mi(i)');
    assert.equal(drawn('\\left( x \\right)'), 'mrow(mo(() mi(x) mo()))');
    assert.equal(drawn('\\text{if } x'), 'mtext(if\u00a0) mi(x)');
    assert.equal(drawn('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'), 'mrow(mo(() mtable(mtr(mtd(mi(a)) mtd(mi(b))) mtr(mtd(mi(c)) mtd(mi(d)))) mo()))');
});

test('one half written still shows, and nothing it says is markup', () => {
    for (const source of ['\\frac{a}', '\\frac', 'x^', '\\sqrt[', '{{{', '}}', '\\left(', '\\begin{pmatrix} a &', '\\', '\\end{matrix}', '{'.repeat(500), '&&', '\\begin{', 'x__2']) assert.ok(drawEquation(doc, source), source.slice(0, 20));
    assert.equal(drawn('\\unknown'), 'mtext(\\unknown)');
    const math = makeEquation(doc, '\\text{<img src=x onerror=alert(1)>}');
    assert.equal(math.querySelector('img'), null);
    assert.equal(math.textContent, '<img\u00a0src=x\u00a0onerror=alert(1)>');
});

test('a loaded equation is drawn again: what came inside it goes', () => {
    const span = doc.createElement('span');
    span.setAttribute('data-math', ' x ');
    span.innerHTML = '<math><mi onclick="run()">y</mi></math>';
    paintEquation(span);
    assert.equal(span.getAttribute('data-math'), 'x');
    assert.equal(span.textContent, 'x');
    assert.equal(span.querySelector('[onclick]'), null);
    for (const part of EQUATION_PARTS) assert.ok(!drawEquation(doc, part.show).textContent!.includes('\\'), part.id);
});

test('ready-made parts are the words given, escaped', () => {
    const say = (_key: string, fallback: string) => `<${fallback}>`;
    for (const id of TEMPLATES) {
        const html = templateHtml(id, { say, choice: (value: string) => value, today: { iso: '2026-12-26', label: '26 & 27' } });
        assert.ok(!/<(Meeting|Task|To)>/.test(html), id);
        assert.ok(html.includes('&lt;'), id);
    }
    assert.equal(templateHtml('tracker', { say, choice: (value: string) => value, today: { iso: '2026-12-26', label: 'x' } }).match(/data-chip="choice"/g)!.length, 3);
});
