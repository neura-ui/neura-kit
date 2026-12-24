import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, data, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * The slider as the page sees it: a real Alpine runs `neuraSlider` on markup that copies
 * the bindings of packages/laravel/resources/views/neura/slider/index.blade.php, and every assertion reads
 * the rendered page (text, style, attributes, the parent's x-model), not a return value.
 *
 * Those bindings are the factory's public contract, since apps can publish and edit the
 * view: value, ends, active, text(), slot(), at(), vars, valueText, within(), top(),
 * commit(), onInput(), onField(), trackDown/Move/Up() and the `slider-change` event.
 */

await import('../../../packages/laravel/resources/js/features/forms/slider/index.ts');
start();

afterEach(cleanup);
after(teardown);

interface Options {
    config: Record<string, unknown>;
    model?: unknown;
    fields?: boolean;
    ticks?: number[];
}

function markup({ config, model, fields = false, ticks = [] }: Options): string {
    const range = config.range === true;
    const thumbs = range ? [0, 1] : [0];
    const steps = Array.isArray(config.steps) ? config.steps : null;
    const slotMin = steps ? 0 : (config.min ?? 0);
    const slotMax = steps ? steps.length - 1 : (config.max ?? 100);
    const slotStep = steps ? 1 : (config.step ?? 1);
    const json = JSON.stringify(config).replace(/"/g, '&quot;');

    const field = (thumb: number) => `
        <input type="text" class="nk-slider-number" data-field="${thumb}"
            x-bind:value="ends[${thumb}]"
            x-on:change="onField(${thumb}, $event)"
            x-on:keydown.enter.prevent="onField(${thumb}, $event)" />`;

    const thumb = (index: number) => `
        <span class="nk-slider-bubble" data-bubble="${index}"
            x-bind:style="at(${index})"
            x-bind:data-active="active === ${index} ? '' : null"
            x-text="text(${index})"></span>
        <input type="range" class="nk-slider-input" data-thumb="${index}"
            x-bind:id="$id('nk-slider', ${index})"
            min="${slotMin}" max="${slotMax}" step="${slotStep}"
            x-bind:value="slot(${index})"
            x-bind:aria-valuetext="text(${index})"
            x-bind:data-top="top(${index}) ? '' : null"
            x-on:input="onInput(${index}, $event)"
            x-on:change="commit()"
            x-on:focus="active = ${index}"
            x-on:blur="active = -1" />`;

    return `
        <div x-data="{ model: ${JSON.stringify(model ?? null).replace(/"/g, '&quot;')}, events: [] }">
            <span data-model x-text="JSON.stringify(model)"></span>
            <div x-data="neuraSlider(${json})" x-modelable="value" ${model === undefined ? '' : 'x-model="model"'} x-id="['nk-slider']"
                x-on:slider-change="events.push($event.detail.value)">
                <div class="nk-slider-body" x-bind:style="vars">
                    <output data-output x-text="valueText"></output>
                    ${fields ? thumbs.map(field).join('') : ''}
                    <div class="nk-slider-track" data-track
                        x-on:pointerdown="trackDown($event)"
                        x-on:pointermove="trackMove($event)"
                        x-on:pointerup="trackUp($event)"
                        x-on:pointercancel="trackUp($event)"
                        x-on:lostpointercapture="trackUp($event)">
                        ${ticks.map((at) => `<span class="nk-slider-tick" data-tick="${at}" x-bind:data-on="within(${at}) ? '' : null"></span>`).join('')}
                        ${thumbs.map(thumb).join('')}
                    </div>
                    ${thumbs.map((t) => `<input type="hidden" data-hidden="${t}" x-bind:value="ends[${t}]" />`).join('')}
                </div>
            </div>
        </div>`;
}

async function slider(options: Options) {
    const root = await mount(markup(options));
    const el = root.querySelector('[x-data^="neuraSlider"]') as HTMLElement;
    const q = <T extends Element = HTMLElement>(selector: string) => root.querySelector(selector) as unknown as T;

    return {
        root,
        el,
        q,
        output: () => q('[data-output]').textContent,
        model: () => q('[data-model]').textContent,
        events: () => [...data(root).events],
        body: () => q('.nk-slider-body').style,
        thumb: (i: number) => q<HTMLInputElement>(`[data-thumb="${i}"]`),
        field: (i: number) => q<HTMLInputElement>(`[data-field="${i}"]`),
        bubble: (i: number) => q(`[data-bubble="${i}"]`),
        hidden: (i: number) => q<HTMLInputElement>(`[data-hidden="${i}"]`),
        track: () => q('[data-track]'),
    };
}

async function input(el: HTMLInputElement, value: string, event = 'input') {
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
    await settle();
}

/** The track is 216px wide and 16px tall: a thumb's centre travels 200px, from 8 to 208. */
function sizeTrack(track: HTMLElement) {
    track.getBoundingClientRect = () => ({ left: 0, top: 0, right: 216, bottom: 16, width: 216, height: 16, x: 0, y: 0, toJSON() {} }) as DOMRect;
    Object.defineProperty(track, 'clientHeight', { configurable: true, value: 16 });
}

async function pointer(track: HTMLElement, type: string, fraction: number, init: Record<string, unknown> = {}) {
    track.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: 8 + fraction * 200, ...init }));
    await settle();
}

const linear = { value: 40, min: 0, max: 100, step: 10, locale: 'en' };

test('first paint shows the value everywhere the view binds it', async () => {
    const s = await slider({ config: linear });

    assert.equal(s.output(), '40');
    assert.equal(s.bubble(0).textContent, '40');
    assert.equal(s.thumb(0).value, '40');
    assert.equal(s.thumb(0).getAttribute('aria-valuetext'), '40');
    assert.equal(s.hidden(0).value, '40');
    assert.equal(s.body().getPropertyValue('--nk-slider-from'), '0');
    assert.equal(s.body().getPropertyValue('--nk-slider-to'), '0.4');
    assert.equal(s.bubble(0).style.getPropertyValue('--nk-slider-at'), '0.4');
    assert.ok(s.thumb(0).hasAttribute('data-top'));
});

test('moving a thumb redraws at once but writes the model on release', async () => {
    const s = await slider({ config: linear, model: 40 });

    await input(s.thumb(0), '73');
    assert.equal(s.output(), '70', 'snapped to the step');
    assert.equal(s.thumb(0).value, '70');
    assert.equal(s.body().getPropertyValue('--nk-slider-to'), '0.7');
    assert.equal(s.model(), '40', 'not written while moving');
    assert.deepEqual(s.events(), []);

    s.thumb(0).dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    assert.equal(s.model(), '70');
    assert.deepEqual(s.events(), [70]);

    s.thumb(0).dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    assert.deepEqual(s.events(), [70], 'an unchanged value is not written twice');
});

test('live writes the model on every move', async () => {
    const s = await slider({ config: { ...linear, live: true }, model: 40 });

    await input(s.thumb(0), '20');
    assert.equal(s.model(), '20');
    await input(s.thumb(0), '30');
    assert.equal(s.model(), '30');
    assert.deepEqual(s.events(), [20, 30]);
});

test('a model set from outside moves the slider without echoing back', async () => {
    const s = await slider({ config: linear, model: 40 });

    data(s.root).model = 90;
    await settle();
    assert.equal(s.output(), '90');
    assert.equal(s.thumb(0).value, '90');
    assert.equal(s.body().getPropertyValue('--nk-slider-to'), '0.9');
    assert.deepEqual(s.events(), []);

    s.thumb(0).dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    assert.deepEqual(s.events(), [], 'the outside value counts as already written');
});

test('focus marks the active bubble', async () => {
    const s = await slider({ config: linear });

    s.thumb(0).dispatchEvent(new Event('focus'));
    await settle();
    assert.ok(s.bubble(0).hasAttribute('data-active'));

    s.thumb(0).dispatchEvent(new Event('blur'));
    await settle();
    assert.ok(!s.bubble(0).hasAttribute('data-active'));
});

test('a range keeps its gap, stacks the moved thumb on top and lights the ticks inside', async () => {
    const s = await slider({
        config: { value: [20, 80], min: 0, max: 100, step: 10, range: true, minGap: 10, locale: 'en' },
        model: [20, 80],
        ticks: [0.1, 0.5, 0.9],
    });

    assert.equal(s.output(), '20 – 80');
    assert.equal(s.body().getPropertyValue('--nk-slider-from'), '0.2');
    assert.equal(s.body().getPropertyValue('--nk-slider-to'), '0.8');
    assert.ok(!s.q('[data-tick="0.1"]').hasAttribute('data-on'));
    assert.ok(s.q('[data-tick="0.5"]').hasAttribute('data-on'));

    await input(s.thumb(0), '95');
    assert.equal(s.output(), '70 – 80', 'held back by the gap');
    assert.equal(s.thumb(0).value, '70', 'the thumb stays where it stopped');
    assert.ok(s.thumb(0).hasAttribute('data-top'));
    assert.ok(!s.thumb(1).hasAttribute('data-top'));
    assert.ok(!s.q('[data-tick="0.5"]').hasAttribute('data-on'));

    s.thumb(0).dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    assert.equal(s.model(), '[70,80]');

    await input(s.thumb(1), '40');
    assert.equal(s.output(), '70 – 80', 'the upper thumb cannot cross below the gap either');
    assert.ok(s.thumb(1).hasAttribute('data-top'));
});

test('a range model set from outside redraws both thumbs', async () => {
    const s = await slider({ config: { value: null, min: 0, max: 100, step: 10, range: true, locale: 'en' }, model: [10, 30] });

    assert.equal(s.output(), '10 – 30');
    data(s.root).model = [50, 60];
    await settle();
    assert.equal(s.output(), '50 – 60');
    assert.equal(s.hidden(1).value, '60');
});

test('a typed value is snapped and written, a bad one is put back', async () => {
    const s = await slider({ config: linear, model: 40, fields: true });

    await input(s.field(0), '55', 'change');
    assert.equal(s.output(), '60');
    assert.equal(s.field(0).value, '60');
    assert.equal(s.model(), '60');

    await input(s.field(0), '1 000', 'change');
    assert.equal(s.output(), '100', 'spaces dropped, clamped to max');

    await input(s.field(0), 'abc', 'change');
    assert.equal(s.output(), '100');
    assert.equal(s.field(0).value, '100');
    assert.deepEqual(s.events(), [60, 100]);
});

test('a decimal comma is read as a dot', async () => {
    const s = await slider({ config: { value: 1, min: 0, max: 5, step: 0.5, locale: 'en' }, model: 1, fields: true });

    await input(s.field(0), '2,5', 'change');
    assert.equal(s.output(), '2.5');
    assert.equal(s.model(), '2.5');
});

test('listed steps are spaced evenly and step by index', async () => {
    const s = await slider({ config: { value: 1, steps: [0.1, 0.25, 0.5, 1, 2, 5], locale: 'en', decimals: 2 }, model: 1 });

    assert.equal(s.output(), '1.00');
    assert.equal(s.thumb(0).value, '3', 'the native input holds the index');
    assert.equal(s.body().getPropertyValue('--nk-slider-to'), '0.6');

    await input(s.thumb(0), '5');
    assert.equal(s.output(), '5.00');
    s.thumb(0).dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    assert.equal(s.model(), '5');
});

test('a press on the rail jumps the thumb there and drags it until release', async () => {
    const s = await slider({ config: linear, model: 40 });
    sizeTrack(s.track());

    await pointer(s.track(), 'pointerdown', 0.25);
    assert.equal(s.output(), '30', '25 snaps up to 30');
    assert.ok(s.bubble(0).hasAttribute('data-active'));
    assert.equal(s.model(), '40');

    await pointer(s.track(), 'pointermove', 0.62);
    assert.equal(s.output(), '60');
    assert.equal(s.model(), '40', 'not written while dragging');

    await pointer(s.track(), 'pointermove', 0.62, { pointerId: 2 });
    await pointer(s.track(), 'pointerup', 0.62);
    assert.equal(s.model(), '60');
    assert.deepEqual(s.events(), [60]);

    await pointer(s.track(), 'pointermove', 0.9);
    assert.equal(s.output(), '60', 'no drag after release');
});

test('a press on a range rail takes the nearest thumb', async () => {
    const s = await slider({ config: { value: [20, 80], min: 0, max: 100, step: 10, range: true, locale: 'en' }, model: [20, 80] });
    sizeTrack(s.track());

    await pointer(s.track(), 'pointerdown', 0.7);
    await pointer(s.track(), 'pointerup', 0.7);
    assert.equal(s.output(), '20 – 70');

    await pointer(s.track(), 'pointerdown', 0.4);
    await pointer(s.track(), 'pointerup', 0.4);
    assert.equal(s.output(), '40 – 70', 'nearer the lower thumb');

    await pointer(s.track(), 'pointerdown', 0.9);
    await pointer(s.track(), 'pointerup', 0.9);
    assert.equal(s.output(), '40 – 90', 'past the upper thumb');
    assert.equal(s.model(), '[40,90]');
});

test('a disabled slider ignores the rail, and only the main button presses', async () => {
    const off = await slider({ config: { ...linear, disabled: true }, model: 40 });
    sizeTrack(off.track());
    await pointer(off.track(), 'pointerdown', 0.9);
    assert.equal(off.output(), '40');

    const right = await slider({ config: linear, model: 40 });
    sizeTrack(right.track());
    await pointer(right.track(), 'pointerdown', 0.9, { button: 2 });
    assert.equal(right.output(), '40');
});

test('prefix, suffix and locale shape the text', async () => {
    const s = await slider({ config: { value: 1250, min: 0, max: 5000, step: 50, prefix: '€ ', suffix: ' /mo', locale: 'fr' } });

    assert.match(s.output() ?? '', /^€ 1\s?250 \/mo$/);
});
