import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { MANAGERS, managerPage, managerTranscripts, named, pageUnder, playManager, serveManager } from '../../../packages/shared/test/managers.mjs';

/**
 * The modal and sideover managers (<neura::modal-manager>, <neura::sideover-manager>) as Alpine
 * and their scripts run them, with x-trap from @alpinejs/focus: each state of MANAGERS opened and
 * closed through window.NeuraKitModal and window.NeuraKitSideover, the header's button, Escape
 * and a press outside, answered with what the Livewire components answered in PHP
 * (tests/fixtures/manager-transcripts.json, from tests/Feature/ManagerTranscriptTest.php).
 * Recorded with the manager as drawn and the page under it (its scroll, what is held or hidden,
 * how far it is pushed, the focus). Frozen in tests/fixtures/manager-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/overlay-managers.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/manager-states.json', import.meta.url);
const transcripts = managerTranscripts();

likeABrowser(window);
const motion = stubMotion(window);
const hooks: Array<(detail: unknown) => void> = ((window as any).NEURA_KIT_MORPH_HOOKS = []);
(window as any).Livewire = {
    find: () => (window as any).NEURA_KIT_LIVEWIRE.find(),
    hook: (name: string, callback: (detail: unknown) => void) => {
        if (name === 'morph.removing') hooks.push(callback);
    },
};
await import('../../../packages/laravel/resources/js/features/overlays/modal.ts');
await import('../../../packages/laravel/resources/js/features/overlays/sideover.ts');
Alpine.magic('wire', () => (window as any).NEURA_KIT_LIVEWIRE.find());
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

/** A manager on a page, answered with a transcript. */
async function managed(kind: 'modal' | 'sideover', sequence: string, options = {}) {
    const main = managerPage(document);
    // The scripts find their component once: each state has its own.
    document.dispatchEvent(new Event('livewire:navigated'));
    const server = serveManager(window, kind, transcripts[`${kind}: ${sequence}`], options);
    const box = document.createElement('div');
    box.innerHTML = server.html;
    server.root(null);
    const wire = (window as any).NEURA_KIT_LIVEWIRE.find();
    // $wire.on() as the view starts: before mount() hands the root back.
    const waiting: Array<[string, (detail: unknown) => void]> = [];
    const { on } = wire;
    wire.on = (name: string, callback: (detail: unknown) => void) => waiting.push([name, callback]);
    const root = await mount(server.html);
    root.setAttribute('data-manager', '');
    server.root(root);
    for (const [name, callback] of waiting) on(name, callback);
    const api = (window as any)[kind === 'modal' ? 'NeuraKitModal' : 'NeuraKitSideover'];
    const data = () => (Alpine as any).$data(root);

    return {
        root,
        server,
        data,
        open: async (title: string, attributes = {}) => {
            api.open(`managed-${kind}`, { title }, attributes);
            await wait(20);
        },
        close: async ({ force = false, skipPrevious = 0 } = {}) => {
            api.close(force, skipPrevious);
            await wait(20);
        },
        goBack: async () => {
            api.goBack();
            await wait(20);
        },
        play: (el: Element, step: unknown) => play(el, [step], { wait }),
        html: () => named(freeze(root).outerHTML, kind, server.ids()),
        page: () => pageUnder(root, kind),
        titles: () => [...root.querySelectorAll(`[data-${kind}-id]`)].filter((el: any) => el.style.display !== 'none').map((el) => el.querySelector('.flex-1.min-w-0')!.textContent!.trim()),
        async end(settled = false) {
            // Shut, so that its trap lets the page go before the next state.
            motion.manual(false);
            if (data().show) data().setShow(false);
            // Past the scripts' own timers, one of which the page's next sideover would run into.
            await wait(settled ? 0 : 400);
            server.stop();
            (document.activeElement as HTMLElement | null)?.blur?.();
            await cleanup();
            main.remove();
            document.documentElement.removeAttribute('style');
            document.body.removeAttribute('style');
            await wait(10);
        },
    };
}

async function managerStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of MANAGERS as any[]) {
        motion.reset();
        const run = await managed(state.kind, state.sequence.replace(/^\w+: /, ''));
        if (state.manual) motion.manual(true, null, { now: true });
        await playManager(() => run.root, { ...state, given: undefined }, run as any).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        run.root.removeAttribute('data-manager');
        states.push({ ...state, html: run.html(), page: run.page() });
        await run.end((state.steps.at(-1)?.wait ?? 0) >= 400 && !run.data().show);
    }
    return states;
}

test('the Blade managers, as Alpine runs them, are frozen in manager-states.json', async () => {
    const states = await managerStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** A fault of the Blade managers, each kind in turn, which packages/shared/test/managers-behaviour.mjs checks the components do not have. */
const fault = (name: string, sequence: string, kinds: Array<'modal' | 'sideover'>, check: (run: Awaited<ReturnType<typeof managed>>, kind: 'modal' | 'sideover') => Promise<void>, options = {}) => {
    for (const kind of kinds) {
        test(`Blade's ${kind}s: ${name}`, async () => {
            motion.reset();
            const run = await managed(kind, sequence, options);
            await check(run, kind).finally(() => run.end());
            assert.deepEqual(errors.splice(0), []);
        });
    }
};
const x = (run: any) => run.play(run.root, { click: '[data-modal-id]:not([style*="none"]) button[aria-label="Close"]' });

fault('the header button of one over another closes them all, and the first haunts the next', 'two, the second closed, a third', ['modal'], async (run) => {
    await run.open('First');
    await run.open('Second');
    await wait(100);
    await x(run);
    await wait(400);
    assert.equal(run.root.style.display, 'none', 'all closed on the page');
    assert.equal(run.root.querySelectorAll('[data-modal-id]').length, 1, 'while the server still holds the first');
    await run.open('Third');
    await wait(100);
    await run.close();
    await wait(400);
    assert.deepEqual([run.data().show, run.titles()], [true, ['First']], 'so closing the next one brings it back');
});

fault('one opened over another does not slide in: it is there at once', 'two', ['modal', 'sideover'], async (run, kind) => {
    await run.open('First');
    await wait(100);
    const seen = new Set<string>();
    const watch = new MutationObserver((records) => {
        for (const { target } of records as any[]) {
            const move = /nk-\S+-(enter|leave)( |$)/.exec(target.className)?.[1];
            if (target.dataset[`${kind}Id`] && move) seen.add(`${target.querySelector('.flex-1.min-w-0').textContent.trim()}: ${move}`);
        }
    });
    watch.observe(run.root, { subtree: true, attributes: true });
    await run.open('Second');
    await wait(100);
    watch.disconnect();
    assert.deepEqual([run.data().stackDirection, [...seen]], ['forward', ['First: leave']], 'the first leaves, nothing comes in');
});

fault('closed, the focus it gives back is taken into the panel that leaves', 'one', ['sideover'], async (run) => {
    motion.manual(true, null, { now: true });
    await run.open('First');
    // In a browser the panel takes the focus a frame (16 ms) after its trap was asked for, which comes on 15 ms later: either may be first. Here the focus is.
    for (let i = 0; i < 4; i++) {
        await motion.tick(1);
        await new Promise((resolve) => setTimeout(resolve));
    }
    await wait(50);
    await run.play(run.root, { focus: 'button[data-next]' });
    // Asked for, whether or not the panel can still take it: here it is hidden at once, in a browser it slides for 240 ms.
    const asked: string[] = [];
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (...given) {
        asked.push(this.id || this.getAttribute('aria-label')!);
        focus.apply(this, given);
    };
    (window as any).NeuraKitSideover.close();
    for (let i = 0; i < 10; i++) await null;
    await motion.tick(1);
    await wait(20);
    HTMLElement.prototype.focus = focus;
    assert.deepEqual(asked, ['opener', 'Close']);
});

fault('one skipped, the page and the server part, and an empty dialog is left', 'three, one skipped', ['modal', 'sideover'], async (run) => {
    for (const title of ['First', 'Second', 'Third']) {
        await run.open(title);
        await wait(250);
    }
    await run.close({ skipPrevious: 1 });
    await wait(600);
    assert.deepEqual([run.titles(), run.data().stackDirection], [['First'], 'forward'], 'the right one, sliding in as if it were new');
    await run.close();
    await wait(600);
    assert.deepEqual([run.data().show, run.titles()], [true, []], 'closed: still open, on nothing');
}, { latency: 100 });

fault('one kept comes back on the server once the first has closed', 'two, the second kept', ['modal', 'sideover'], async (run, kind) => {
    await run.open('First');
    await run.open('Second', { destroyOnClose: false });
    await wait(100);
    await run.close();
    await run.open('Second');
    await wait(100);
    await run.close();
    await wait(100);
    await run.close();
    await wait(400);
    const { show, activeComponent, [kind === 'modal' ? '_modalStack' : '_sideoverStack']: under } = run.data();
    assert.deepEqual([show, under.length, activeComponent === run.server.ids()[1]], [false, 1, true], 'closed, with the first still under the second');
});

// With the Alpine Livewire bundles (3.15) it can no longer be scrolled at all once they have closed;
// with the one here (3.17), which runs the two traps in the other order on the way back, it can.
fault('one over another, the page scrolls under them', 'two', ['sideover'], async (run) => {
    await run.open('First');
    await wait(100);
    assert.equal(document.documentElement.style.overflow, 'hidden');
    await run.open('Second');
    await wait(100);
    assert.equal(document.documentElement.style.overflow, '');
});

fault('gone back to one, the focus given back is taken to its first button', 'two', ['modal', 'sideover'], async (run, kind) => {
    await run.open('First');
    await wait(400);
    await run.play(run.root, { focus: 'button[data-next]' });
    await run.open('Second');
    await wait(400);
    await run.close();
    await wait(200);
    assert.equal(run.page().focus, 'First: Next', 'back where it was');
    await wait(400);
    assert.equal(run.page().focus, 'First: Close', `until the server answers (${kind})`);
}, { latency: 300 });

fault('opened again within 300 ms, it is empty', 'one, again', ['modal', 'sideover'], async (run) => {
    await run.open('First');
    await wait(100);
    await run.close();
    await run.open('First');
    await wait(400);
    assert.deepEqual([run.data().show, run.titles()], [true, []]);
});

fault('another opened within 260 ms slides over the one that has gone', 'one, then another', ['modal', 'sideover'], async (run) => {
    await run.open('First');
    await wait(100);
    await run.close();
    await run.open('Second');
    await wait(100);
    assert.deepEqual([run.titles(), run.data().stackDirection], [['Second'], 'forward']);
    await run.close();
    await wait(400);
});

fault('another opened within 350 ms leaves the page pushed for good', 'one, then another', ['sideover'], async (run) => {
    await run.open('First');
    await wait(100);
    await run.close();
    await wait(280);
    await run.open('Second');
    await wait(400);
    await run.close();
    await wait(800);
    assert.deepEqual([run.data().show, document.querySelector('main')!.style.marginRight], [false, '24rem']);
});

fault("the app's own scroll lock is lost", 'one', ['modal'], async (run) => {
    document.body.style.overflow = 'clip';
    await run.open('First');
    await wait(100);
    await run.close();
    await wait(400);
    assert.equal(document.body.style.overflow, '');
});

fault('the first one asked for again and closed, an empty dialog shows until the server answers', 'the first again over the second', ['modal', 'sideover'], async (run) => {
    await run.open('First');
    await wait(150);
    await run.open('Second');
    await wait(150);
    await run.open('First');
    await wait(150);
    await run.close();
    await wait(500);
    await run.close();
    await wait(40);
    assert.deepEqual([run.data().show, run.titles()], [true, []], 'open on the one that has gone');
    await wait(500);
    assert.equal(run.data().show, false);
}, { latency: 100 });

test("Blade's managers ignore a width given alone (the components take it)", () => {
    const panel = (name: string) => {
        const box = document.createElement('div');
        box.innerHTML = transcripts[name][1].html;
        const el = box.querySelector<HTMLElement>('[data-modal-id], [data-sideover-id]')!;

        return [el.className.split(/\s+/).filter((one) => /^(max-)?w-/.test(one)).join(' '), el.getAttribute('style'), el.dataset.sideoverPushWidth ?? null];
    };
    assert.deepEqual(panel('modal: max width sm'), ['w-full max-w-xl', null, null], 'maxWidth: sm');
    assert.deepEqual(panel('modal: max width 42rem'), ['w-full max-w-xl', null, null], 'maxWidth: 42rem');
    assert.deepEqual(panel('sideover: width 30rem'), ['w-96 max-w-full', null, '30rem'], 'width: 30rem, though the page is pushed by it');
    assert.deepEqual(panel('sideover: width class alone'), ['w-96 max-w-full', null, '24rem'], 'widthClass alone');
});
