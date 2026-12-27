import '../support/alpine-dom.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

const JS = '../../../packages/laravel/resources/js/features/data/slides/';
const { Slides } = await import(`${JS}view.ts`);
const { drawLines, readLines } = await import(`${JS}draw.ts`);
const { plainText, readText, saveText } = await import(`${JS}text.ts`);
const catalogue = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const words: Record<string, string> = {};
for (const name of ['office', 'slides']) for (const [key, text] of Object.entries<string>(catalogue)) if (key.startsWith(name) && /[A-Z]/.test(key[name.length] ?? '')) words[key[name.length].toLowerCase() + key.slice(name.length + 1)] = text;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const opened: any[] = [];
after(() => opened.forEach((slides) => slides.destroy()));

function open(value: unknown, options: Record<string, unknown> = {}) {
    const host = document.createElement('div');
    document.body.append(host);
    const changes: any[] = [];
    const slides = new Slides(host, value, { words, debounce: 5, onChange: (deck: unknown) => changes.push(deck), ...options });
    opened.push(slides);
    const stage = host.querySelector<HTMLElement>('.nk-slides-stage')!;
    const strip = host.querySelector<HTMLElement>('.nk-slides-strip')!;
    const press = (key: string, more: Record<string, unknown> = {}, target: HTMLElement = document.activeElement as HTMLElement) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
        target.dispatchEvent(event);
        return event.defaultPrevented;
    };
    const lines = () => host.querySelector<HTMLElement>('[contenteditable]')!;
    /** As a browser tells it before it writes. */
    const input = (inputType: string, data: string | null = null) => {
        const event = Object.assign(new Event('beforeinput', { bubbles: true, cancelable: true }), { inputType, data, getTargetRanges: () => [] });
        lines().dispatchEvent(event);
        return event.defaultPrevented;
    };
    const click = (label: string, inside: ParentNode = host) => {
        const button = Array.from(inside.querySelectorAll<HTMLElement>('button')).filter((one) => !one.closest('[inert]')).find((one) => one.getAttribute('aria-label') === label || one.textContent!.trim() === label || one.querySelector('.nk-office-label')?.textContent === label);
        assert.ok(button, `no button “${label}”`);
        button.click();
    };
    const texts = () => slides.session.slide.items.map((item: any) => (item.text ? plainText(item.text) : item.type));
    return { host, slides, changes, stage, strip, press, input, click, texts, lines };
}
const two = [{ id: 'a', title: 'One', body: ['x', 'y'] }, { id: 'b', title: 'Two' }];

test('its parts are drawn, or left out', () => {
    const { host, stage, strip } = open(two, { title: 'Launch' });
    assert.equal(strip.querySelectorAll('.nk-slides-thumb').length, 2);
    assert.equal(strip.querySelector('[aria-selected=true]')!.getAttribute('aria-label'), 'Slide 1, One');
    assert.equal(stage.getAttribute('aria-label'), 'Slide 1 of 2');
    assert.equal(stage.querySelectorAll('[data-mark]').length, 2);
    assert.deepEqual(Array.from(host.querySelectorAll('.nk-doc-menu'), (one) => one.textContent), ['File', 'Edit', 'View', 'Insert', 'Format', 'Slide', 'Arrange']);
    const nameless = Array.from(host.querySelectorAll('button')).filter((one) => !one.hidden && !one.getAttribute('aria-label') && !one.textContent!.trim());
    assert.deepEqual(nameless.map((one) => one.className), [], 'every button has a name');

    const bare = open(null, { menubar: false, toolbar: false, strip: false, notes: false }).host;
    assert.equal(bare.querySelector('.nk-office-chrome'), null);
    assert.ok('noStrip' in bare.dataset && 'noNotes' in bare.dataset);
});

test('a text is written, split, erased, and the app is told once', async () => {
    const { slides, stage, press, input, texts, changes, lines } = open(two);
    stage.focus();
    press('Tab');
    assert.deepEqual(slides.session.chosen, [slides.session.slide.items[0].id]);
    press('Enter');
    assert.equal(document.activeElement, lines());
    for (const sign of ' more') input('insertText', sign);
    assert.equal(texts()[0], 'One more');
    input('insertParagraph');
    input('insertText', 'x');
    assert.equal(texts()[0], 'One more\nx');
    input('deleteContentBackward');
    input('deleteContentBackward');
    assert.equal(texts()[0], 'One more');
    assert.equal(stage.contains(lines()), true, 'written in the same element');
    await wait(20);
    assert.equal(changes.length, 1);
    assert.equal(changes[0].slides[0].items[0].text, 'One more');
    press('Escape');
    assert.equal(lines(), null);
    assert.equal(slides.session.chosen.length, 1);
    press('Escape');
    assert.equal(slides.session.chosen.length, 0);
});

test('lists begin by their sign, go deeper with Tab, and end on an empty point', () => {
    const { slides, input, press } = open([{ title: 'T', body: '' }]);
    const body = slides.session.slide.items[1].id;
    const paragraphs = () => slides.session.find(body).text;
    slides.writer.start(body);
    input('insertText', '-');
    input('insertText', ' ');
    assert.deepEqual([paragraphs()[0].list, plainText(paragraphs())], ['bullet', '']);
    input('insertText', 'a');
    input('insertParagraph');
    press('Tab');
    input('insertText', 'b');
    assert.equal(paragraphs()[1].level, 1);
    input('insertParagraph');
    input('insertParagraph');
    input('insertParagraph');
    assert.equal(paragraphs()[2].list, undefined);
    assert.equal(paragraphs()[2].level, undefined);
});

test('a look on the caret is for what comes next; on a bold box, a word may be plain', () => {
    const { slides, input } = open([{ title: 'T' }]);
    const { id } = slides.session.slide.items[0];
    slides.writer.start(id);
    assert.equal(slides.look.bold, true);
    slides.toggle('bold');
    assert.equal(slides.look.bold, false);
    input('insertText', 'u');
    assert.deepEqual(slides.session.find(id).text[0].runs, [{ text: 'T' }, { bold: false, text: 'u' }]);
    slides.writer.stop();
    slides.setLook({ size: 20 });
    assert.equal(slides.session.find(id).look.size, 20);
});

test('what the browser wrote on its own is read back', () => {
    const root = document.createElement('div');
    const text = readText([{ list: 'bullet', runs: [{ text: 'a', bold: true }, { text: 'b' }] }, '']);
    drawLines(root, text, true);
    assert.deepEqual(saveText(readLines(root)), saveText(text));
    root.children[1].append('typed');
    root.append(document.createTextNode('loose'));
    assert.deepEqual(saveText(readLines(root)), [{ list: 'bullet', runs: [{ bold: true, text: 'a' }, { text: 'b' }] }, 'typed', 'loose']);
});

test('the keys move, copy, order and remove what is picked', () => {
    const { slides, stage, press } = open({ slides: [{ items: [{ id: 'a', type: 'shape', x: 0, y: 0 }, { id: 'b', type: 'shape', x: 300, y: 0 }] }] });
    const ids = () => slides.session.slide.items.map((item: any) => item.id);
    stage.focus();
    press('Tab');
    press('ArrowRight');
    press('ArrowDown', { shiftKey: true });
    assert.deepEqual([slides.session.find('a').x, slides.session.find('a').y], [8, 1]);
    press('ArrowUp', { ctrlKey: true, shiftKey: true });
    assert.deepEqual(ids(), ['b', 'a']);
    press('d', { ctrlKey: true });
    assert.equal(ids().length, 3);
    press('Delete');
    assert.deepEqual(ids(), ['b', 'a']);
    press('a', { ctrlKey: true });
    press('g', { ctrlKey: true });
    assert.ok(slides.session.find('a').group);
    for (let step = 0; step < 5; step += 1) press('z', { ctrlKey: true });
    assert.deepEqual(ids(), ['a', 'b']);
    assert.equal(slides.session.find('a').x, 0);
    // Past the last thing, Tab leaves the slide.
    slides.session.choose(['b']);
    assert.equal(press('Tab'), false);
});

test('the strip opens, moves and removes slides', () => {
    const { slides, strip, press } = open([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }]);
    const ids = () => slides.session.deck.slides.map((slide: any) => slide.id).join('');
    strip.focus();
    press('ArrowDown');
    assert.equal(strip.getAttribute('aria-activedescendant'), `${slides.id}-b`);
    press('ArrowUp', { ctrlKey: true });
    assert.equal(ids(), 'bac');
    press('ArrowDown', { ctrlKey: true });
    press('ArrowDown', { ctrlKey: true });
    assert.equal(ids(), 'acb');
    press('ArrowUp', { shiftKey: true });
    assert.equal(slides.session.picked.size, 2);
    press('Delete');
    assert.equal(ids(), 'a');
    press('m', { ctrlKey: true });
    assert.equal(slides.session.deck.slides.length, 2);
});

test('the tools are those of what is picked', () => {
    const { host, slides } = open({ slides: [{ items: [{ id: 'i', type: 'image', src: '/a.png' }, { id: 't', type: 'text', text: 'x' }, { id: 'l', type: 'line' }] }] });
    const has = (label: string) => Boolean(host.querySelector(`.nk-native-toolbar [aria-label="${label}"]`));
    assert.deepEqual(['Layout', 'Bold', 'Line ends', 'Replace the image'].map(has), [true, false, false, false]);
    slides.session.choose(['t']);
    assert.deepEqual(['Layout', 'Bold', 'Line ends', 'Replace the image'].map(has), [false, true, false, false]);
    slides.session.choose(['l']);
    assert.deepEqual(['Bold', 'Line ends'].map(has), [false, true]);
    slides.session.choose(['i']);
    assert.deepEqual(['Bold', 'Replace the image'].map(has), [false, true]);
});

test('every menu and submenu opens', () => {
    const { host, slides } = open({ slides: [{ items: [{ id: 't', type: 'table', cells: [['a', 'b']] }, { id: 's', type: 'shape', text: 'x' }] }] });
    slides.session.choose(['t', 's']);
    let seen = 0;
    for (const title of Array.from(host.querySelectorAll<HTMLElement>('.nk-doc-menu'))) {
        title.click();
        for (const item of Array.from(host.querySelectorAll<HTMLButtonElement>('.nk-office-panel:not([inert]) [aria-haspopup]:not(:disabled)'))) {
            item.click();
            const panels = host.querySelectorAll('.nk-office-panel:not([inert])');
            assert.ok(panels.length > 1, item.textContent!);
            for (const label of Array.from(panels[panels.length - 1].querySelectorAll('.nk-office-label'))) {
                assert.doesNotMatch(label.textContent!, /^[a-z]+[A-Z]/, `“${label.textContent}” is a key, not words`);
                seen += 1;
            }
        }
        slides.popups.close(false);
    }
    assert.ok(seen > 80, String(seen));
});

test('copied things and slides are pasted, other sites\u2019 too', () => {
    const { slides, texts } = open({ slides: [{ id: 'one', items: [{ id: 'a', type: 'text', text: 'Copy me', x: 10, y: 10 }] }] });
    const clipboard = () => { const data: Record<string, string> = {}; return { data, setData: (kind: string, text: string) => (data[kind] = text), getData: (kind: string) => data[kind] ?? '', files: [] }; };
    const send = (type: string, clipboardData: unknown) => (document.activeElement as HTMLElement).dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clipboardData }));
    slides.stage.element.focus();
    slides.session.choose(['a']);
    const first = clipboard();
    send('copy', first);
    assert.equal(first.data['text/plain'], 'Copy me');
    send('paste', first);
    assert.deepEqual(texts(), ['Copy me', 'Copy me']);
    assert.equal(slides.session.slide.items[1].x, 34);
    slides.strip.element.focus();
    const second = clipboard();
    send('copy', second);
    send('paste', second);
    assert.equal(slides.session.deck.slides.length, 2);
    slides.stage.element.focus();
    const other = clipboard();
    other.setData('text/html', '<div data-nk-slides="%7Bbroken"><img src=x onerror=alert(1)></div>');
    other.setData('text/plain', 'Plain\nwords');
    send('paste', other);
    assert.equal(texts().at(-1), 'Plain\nwords');
});

test('the panels change the theme, the movement and the measures', () => {
    const { host, slides, click } = open(two);
    slides.tools.side.open('theme');
    host.querySelector<HTMLElement>('[data-key="theme:ink"]')!.click();
    assert.equal(slides.session.deck.theme.id, 'ink');
    slides.tools.side.open('motion');
    const pick = (key: string, value: string) => { const field = host.querySelector<HTMLSelectElement>(`[data-key="${key}"]`)!; field.value = value; field.dispatchEvent(new Event('change', { bubbles: true })); };
    pick('transition', 'push');
    slides.session.choose([slides.session.slide.items[0].id]);
    click('Animate what is selected');
    pick('kind:0', 'zoom');
    assert.equal(slides.session.slide.transition, 'push');
    assert.equal(slides.session.slide.motions[0].kind, 'zoom');
    slides.tools.side.open('options');
    pick('width', '500');
    pick('rotation', '-90');
    assert.deepEqual([slides.session.item.width, slides.session.item.rotation], [500, 270]);
});

test('shown: slides and what comes on them, one press at a time', () => {
    const { slides } = open({ slides: [{ id: 'a', title: 'A', items: [{ id: 'x', type: 'shape' }, { id: 'y', type: 'shape' }], motions: [{ item: 'x' }, { item: 'y', when: 'after' }] }, { id: 'h', title: 'H', hidden: true }, { id: 'b', title: 'B' }] });
    slides.present();
    const show = document.querySelector<HTMLElement>('.nk-show')!;
    const waiting = () => show.querySelectorAll('[data-waiting]').length;
    const press = (key: string) => show.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    assert.equal(waiting(), 2);
    assert.equal(show.querySelector('.nk-show-count')!.textContent, '1 / 2');
    press('ArrowRight');
    assert.equal(waiting(), 0);
    press(' ');
    assert.match(show.querySelector('.nk-show-sheet:last-child')!.textContent!, /B/);
    press('ArrowLeft');
    assert.equal(waiting(), 0, 'gone back to, all has come');
    press('End');
    press('ArrowRight');
    assert.equal(document.querySelector('.nk-show'), null);
    assert.equal(slides.session.slide.id, 'b');
});

test('to read only, nothing changes and links work', () => {
    const { host, slides, stage, press } = open({ slides: [{ id: 'a', items: [{ id: 't', type: 'text', text: [{ text: 'go', link: '#b' }] }] }, { id: 'b', title: 'B' }] }, { editable: false });
    assert.equal(host.querySelector('.nk-native-toolbar'), null);
    stage.focus();
    press('Delete');
    press('Enter');
    assert.equal(host.querySelector('[contenteditable]'), null);
    host.querySelector<HTMLElement>('.nk-slides-stage a')!.click();
    assert.equal(slides.session.slide.id, 'b');
    press('ArrowLeft');
    assert.equal(slides.session.slide.id, 'a');
    assert.equal(slides.notes.readOnly, true);
});

test('the notes are kept with their slide', async () => {
    const { slides, changes } = open(two);
    slides.notes.value = 'Say hello';
    slides.notes.dispatchEvent(new Event('input', { bubbles: true }));
    slides.open(1);
    assert.equal(slides.notes.value, '');
    await wait(20);
    assert.equal(changes.at(-1).slides[0].notes, 'Say hello');
    slides.load({ slides: [{ id: 'z', title: 'Z', notes: 'New' }] });
    assert.equal(slides.notes.value, 'New');
    assert.equal(slides.session.canUndo, false);
});

test('what another page left in the clipboard is read like any value: no script, no unknown colour', () => {
    const { slides, host } = open([{ title: 'Here' }]);
    const paste = (copied: unknown) => slides.paste(`<div data-nk-slides="${encodeURIComponent(JSON.stringify(copied))}">x</div>`, 'x');
    const bad = 'red;background:url(//evil.example/a)';
    const run = { text: 'press', link: 'javascript:alert(1)', color: bad, font: 'x;}</style><script>alert(1)</script>' };

    paste({ kind: 'items', content: [null, 7, { type: 'script' }, { type: 'text', text: [{ runs: [run] }], fill: bad, look: { color: bad, link: 'javascript:alert(1)' } }, { type: 'image', src: 'javascript:alert(1)', alt: '"><img src=x onerror=alert(1)>' }] });
    paste({ kind: 'slides', content: [null, { title: '<img src=x onerror=alert(1)>', background: bad, image: '"),url(//evil.example/b' }] });
    paste({ kind: 'slides', content: 'no list' });

    const kept = JSON.stringify(slides.save());
    assert.equal(slides.session.deck.slides.length, 3);
    assert.match(kept, /press/);
    assert.doesNotMatch(kept, /javascript:|red;/);
    assert.equal(host.querySelectorAll('script, img[onerror], [onerror], a[href^="javascript"]').length, 0);
    assert.doesNotMatch(host.innerHTML, /url\(\/\/evil/);
});

test('what is searched is found again once the deck changed, so that no other word is replaced', () => {
    const { slides, host, texts, click, press } = open([{ id: 'a', title: 'one plan, two plan' }]);
    slides.tools.openFind(true);
    const [query, by] = Array.from(host.querySelectorAll<HTMLInputElement>('.nk-find-field input'));
    const type = (field: HTMLInputElement, text: string) => {
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type(query, 'plan');
    type(by, 'road');
    const count = () => host.querySelector('.nk-find-count')!.textContent;
    assert.equal(count(), '1 / 2');
    const { items } = slides.session.slide;
    slides.session.set({ ...slides.session.slide, items: items.map((item: any) => ({ ...item, text: readText('The very first plan of all') })) });
    slides.refresh?.();
    click('Replace all');
    assert.deepEqual(texts(), ['The very first road of all']);
    press('z', { ctrlKey: true }, slides.stage.element);
    click('Replace all');
    assert.deepEqual(texts(), ['The very first road of all'], 'after an undo too');
});

test('the name is changed over the menus, and any command is found by its name', () => {
    const titles: string[] = [];
    const { host, slides, press } = open(two, { title: 'Launch', onTitle: (title: string) => titles.push(title) });
    const name = host.querySelector<HTMLInputElement>('input.nk-doc-name')!;
    const give = (text: string, key: string) => {
        name.focus();
        name.value = text;
        press(key, {}, name);
        return [titles.join(), slides.title, name.value];
    };
    assert.deepEqual(give(' Launch 2027 ', 'Enter'), ['Launch 2027', 'Launch 2027', 'Launch 2027']);
    assert.equal(host.getAttribute('aria-label'), 'Launch 2027');
    assert.deepEqual(give('zzz', 'Escape'), ['Launch 2027', 'Launch 2027', 'Launch 2027']);
    assert.deepEqual(give('', 'Enter'), ['Launch 2027', 'Launch 2027', 'Launch 2027']);

    // As a Mac writes it.
    press('\u00f7', { altKey: true }, host.querySelector<HTMLElement>('.nk-slides-stage')!);
    const field = host.querySelector<HTMLInputElement>('.nk-office-find input')!;
    field.value = 'slide 4:3';
    field.dispatchEvent(new Event('input'));
    press('Enter', {}, field);
    assert.equal(slides.session.deck.ratio, '4:3');
});

test('a show asked from the whole screen takes the keys as soon as it may', () => {
    const { slides } = open(two);
    slides.present(0);
    const show = document.querySelector<HTMLElement>('.nk-show')!;
    // What is outside the deck cannot have the focus while the deck has the screen.
    (document.activeElement as HTMLElement).blur();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => show });
    document.dispatchEvent(new Event('fullscreenchange'));
    assert.equal(document.activeElement, show);
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null });
    document.dispatchEvent(new Event('fullscreenchange'));
    assert.equal(document.querySelector('.nk-show'), null);
});

test('the ready-made decks: added after the slide that is open, or none at all', async () => {
    const { host, slides, click } = open(two, { title: 'Launch', locale: 'fr' });
    host.querySelector<HTMLElement>('.nk-doc-side .nk-tool[aria-label="Templates"]')!.click();
    await wait(60);
    const gallery = document.querySelector<HTMLElement>('.nk-gallery')!;
    assert.deepEqual([gallery.querySelectorAll('.nk-gallery-card').length, gallery.querySelectorAll('.nk-gallery-shown .nk-deck-slide').length, gallery.querySelector('.nk-gallery-card b')!.textContent], [8, 8, 'Pitch']);
    assert.ok(gallery.textContent!.includes('Nom de l\u2019entreprise'));
    click('Add after this slide', gallery);
    assert.deepEqual([slides.session.deck.slides.length, slides.session.index], [10, 1]);
    slides.session.undo();
    assert.equal(slides.session.deck.slides.length, 2);
    assert.equal(open(two, { title: 'x', templates: false }).host.querySelector('[aria-label="Templates"]'), null);
});

test('taken away, the deck takes its templates with it, those still on their way too', async () => {
    const shown = () => document.querySelectorAll('.nk-gallery[open]').length;
    const { slides } = open(two, { title: 'Launch' });
    await slides.openTemplates();
    assert.equal(shown(), 1);
    slides.destroy();
    assert.equal(shown(), 0);
    const other = open(two, { title: 'Launch' }).slides;
    const asked = other.openTemplates();
    other.destroy();
    await asked;
    assert.equal(shown(), 0);
});

test('closed while a text is written, it keeps the words and listens no more', () => {
    const add = document.addEventListener;
    const signals: AbortSignal[] = [];
    document.addEventListener = function (this: Document, name: string, listener: any, options: any) {
        if (name === 'selectionchange') signals.push(options.signal);
        return add.call(this, name, listener, options);
    } as typeof add;
    try {
        const { slides, input, changes } = open([{ title: 'T' }]);
        slides.writer.start(slides.session.slide.items[0].id);
        input('insertText', 'u');
        assert.deepEqual(signals.map((signal) => signal.aborted), [false]);
        slides.destroy();
        assert.deepEqual(signals.map((signal) => signal.aborted), [true]);
        assert.equal(changes.at(-1).slides[0].items[0].text, 'Tu');
    } finally {
        document.addEventListener = add;
    }
});
