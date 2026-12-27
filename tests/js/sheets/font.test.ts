import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Nine pixels a letter, then six: the page's font has come. Set before anything is measured.
const asked: string[] = [];
let each = 9;
HTMLCanvasElement.prototype.getContext = (() => ({
    font: '',
    measureText(this: { font: string }, text: string) {
        asked.push(`${this.font}|${text}`);
        return { width: text.length * each };
    },
})) as never;
const fonts = new EventTarget();
Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
document.body.style.fontFamily = 'Inter, sans-serif';

const { Sheets } = await import('../../../packages/laravel/resources/js/features/data/sheets/view.ts');

test('a sheet is measured in the font of its page, and again when that font comes', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const sheets = new Sheets(host, { data: [[1234567], ['one two three']], widths: { A: 60 } } as never, { words: {}, locale: 'en' });
    const cell = () => host.querySelector('[data-cell=A1]')!.textContent!;
    sheets.session.setStyle({ size: 11 });
    assert.ok(asked.length && asked.every((one) => /px Inter/.test(one)), asked.join(' / '));
    assert.ok(asked.some((one) => /14\.67px Inter, sans-serif\|0000000$/.test(one)), 'the figures all have the width of a zero, as they are drawn');
    assert.match(cell(), /^#+$/, 'a number cut short is not shown');
    each = 6;
    fonts.dispatchEvent(new Event('loadingdone'));
    assert.equal(cell(), '1234567');

    // The page changes its font: the next thing drawn is measured in it.
    asked.length = 0;
    document.body.style.fontFamily = 'Lora, serif';
    sheets.session.selectCell({ row: 1, column: 0 });
    assert.ok(asked.length && asked.every((one) => /px Lora/.test(one)), asked.join(' / '));

    sheets.destroy();
    asked.length = 0;
    fonts.dispatchEvent(new Event('loadingdone'));
    assert.deepEqual(asked, [], 'and nothing once it is gone');
});
