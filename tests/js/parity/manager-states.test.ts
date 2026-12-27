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
await import('../../../packages/laravel/resources/js/features/overlays/hold-page.ts');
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

/** The view as an app may have published it before 4.0.0: closed by the script's own event, a sideover's scroll held by each panel, the focus given back by the traps. */
const published = (html: string) => html
    .replace(/x-data="(modal|sideover)Manager\(\)"/, '$& @$1-close.window="setShow(false)"')
    .replaceAll('x-trap.inert.noreturn="show && showActiveComponent" x-hold-page=', 'x-trap.inert.noscroll=')
    .replaceAll('x-trap.noreturn=', 'x-trap.noscroll=');

/** A manager on a page, answered with a transcript; `before`: with the view of `published`. */
async function managed(kind: 'modal' | 'sideover', sequence: string, { before = false, ...options }: { before?: boolean; latency?: number } = {}) {
    const main = managerPage(document);
    // The scripts find their component once: each state has its own.
    document.dispatchEvent(new Event('livewire:navigated'));
    const answers = transcripts[`${kind}: ${sequence}`];
    const server = serveManager(window, kind, before ? answers.map((answer: any) => ({ ...answer, html: published(answer.html) })) : answers, options);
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
        await playManager(() => run.root, state, run as any).catch((error) => {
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

type Kind = 'modal' | 'sideover';
type Run = Awaited<ReturnType<typeof managed>>;

/** What the states cannot show, each kind in turn: what packages/shared/test/managers-behaviour.mjs checks of the components. */
const behaves = (name: string, sequence: string, kinds: Kind[], check: (run: Run, kind: Kind) => Promise<void>, options = {}) => {
    for (const kind of kinds) {
        test(`Blade's ${kind}s: ${name}`, async () => {
            motion.reset();
            const run = await managed(kind, sequence, options);
            await check(run, kind).finally(() => run.end());
            assert.deepEqual(errors.splice(0), []);
        });
    }
};
const BOTH: Kind[] = ['modal', 'sideover'];
const x = (run: any) => run.play(run.root, { click: '[role="dialog"] [data-modal-id]:not([style*="none"]) button[aria-label="Close"], [data-sideover-id]:not([style*="none"]) button[aria-label="Close"]' });
const stackOf = (run: Run, kind: Kind) => run.data()[kind === 'modal' ? '_modalStack' : '_sideoverStack'];
const panelsOf = (run: Run, kind: Kind) => run.root.querySelectorAll(`[data-${kind}-id]`).length;
const main = () => document.querySelector('main')!;
const page = () => document.documentElement.style.overflow;

for (const [when, options] of [['', {}], [', with a view published before', { before: true }]] as const) {
    behaves(`the header button of one over another goes back to the first${when}`, 'two, the second closed, a third', BOTH, async (run, kind) => {
        await run.open('First');
        await run.open('Second');
        await wait(100);
        await x(run);
        await wait(400);
        assert.deepEqual([run.data().show, run.titles(), run.data().stackDirection, panelsOf(run, kind)], [true, ['First'], 'back', 1]);
        await run.open('Third');
        await wait(100);
        assert.deepEqual([run.titles(), stackOf(run, kind).length], [['Third'], 1]);
        await run.close();
        await wait(400);
        assert.deepEqual([run.data().show, run.titles(), stackOf(run, kind).length], [true, ['First'], 0]);
    }, options);

    behaves(`one over another and both closed, the page scrolls only then${when}`, 'two', BOTH, async (run) => {
        document.documentElement.style.paddingRight = '3px';
        await run.open('First');
        await wait(100);
        assert.equal(page(), 'hidden');
        await run.open('Second');
        await wait(100);
        assert.equal(page(), 'hidden');
        await run.close();
        await wait(400);
        assert.equal(page(), 'hidden', 'back to the first');
        await run.close();
        await wait(400);
        assert.deepEqual([page(), document.documentElement.style.paddingRight], ['', '3px']);
    }, options);
}

behaves('one opened over another slides in as the other leaves', 'two', BOTH, async (run, kind) => {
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
    assert.deepEqual([run.data().stackDirection, [...seen].sort()], ['forward', ['First: leave', 'Second: enter']]);
});

behaves('closed, the focus goes back where it was, and stays there', 'one', BOTH, async (run, kind) => {
    motion.manual(true, null, { now: true });
    await run.open('First');
    // In a browser the panel takes the focus some frames after its trap was asked for, which comes on 15 ms later: either may be first. Here the focus is.
    for (let i = 0; i < 4; i++) {
        await motion.tick(1);
        await new Promise((resolve) => setTimeout(resolve));
    }
    await wait(50);
    await run.play(run.root, { focus: 'button[data-next]' });
    // Asked for, whether or not the panel can still take it: here it is hidden at once, in a browser it leaves for 240 ms.
    const asked: string[] = [];
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (...given) {
        asked.push(this.id || this.getAttribute('aria-label')!);
        focus.apply(this, given);
    };
    (window as any)[kind === 'modal' ? 'NeuraKitModal' : 'NeuraKitSideover'].close();
    for (let i = 0; i < 10; i++) await null;
    await motion.tick(1);
    await wait(20);
    HTMLElement.prototype.focus = focus;
    assert.deepEqual(asked, ['opener']);
});

behaves('one skipped goes with the one in front, on the page as on the server', 'three, one skipped', BOTH, async (run, kind) => {
    for (const title of ['First', 'Second', 'Third']) {
        await run.open(title);
        await wait(250);
    }
    await run.close({ skipPrevious: 1 });
    // At once, before the server has answered.
    assert.deepEqual([run.titles().at(0), run.data().stackDirection, stackOf(run, kind).length], ['First', 'back', 0]);
    await wait(600);
    assert.deepEqual([run.titles(), run.data().stackDirection, panelsOf(run, kind)], [['First'], 'back', 1]);
    await run.close();
    await wait(600);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
}, { latency: 100 });

behaves('more skipped than there are: all of them close', 'two, all skipped', BOTH, async (run, kind) => {
    await run.open('First');
    await run.open('Second');
    await wait(100);
    await run.close({ skipPrevious: 5 });
    await wait(400);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
});

behaves('one kept goes with the last one closed', 'two, the second kept', BOTH, async (run, kind) => {
    await run.open('First');
    await run.open('Second', { destroyOnClose: false });
    await wait(100);
    await run.close();
    assert.equal(panelsOf(run, kind), 2, 'kept');
    await run.open('Second');
    await wait(100);
    await run.close();
    await wait(100);
    await run.close();
    await wait(400);
    assert.deepEqual([run.data().show, stackOf(run, kind).length, run.data().activeComponent, panelsOf(run, kind)], [false, 0, null, 0]);
});

behaves('gone back to one, the focus stays where it was in it once the server has answered', 'two', BOTH, async (run) => {
    await run.open('First');
    await wait(400);
    await run.play(run.root, { focus: 'button[data-next]' });
    await run.open('Second');
    await wait(400);
    await run.close();
    await wait(200);
    assert.equal(run.page().focus, 'First: Next');
    await wait(400);
    assert.equal(run.page().focus, 'First: Next', 'the server has answered');
}, { latency: 300 });

/** The manager's own leave, which lasts nothing here, as long as the kit's stylesheet has it. */
const leavesLikeABrowser = (run: Run) => (run.root.style.transitionDuration = '0.24s');

behaves('opened again while it leaves, it is there', 'one, again', BOTH, async (run, kind) => {
    leavesLikeABrowser(run);
    await run.open('First');
    await wait(300);
    await run.close();
    await wait(80);
    await run.open('First');
    await wait(400);
    assert.equal(run.root.style.display, '');
    assert.deepEqual([run.data().show, run.titles(), panelsOf(run, kind), run.data().stackDirection], [true, ['First'], 1, null]);
    if (kind === 'sideover') assert.equal(main().style.marginRight, '24rem', 'the page pushed again');
    await run.close();
    await wait(800);
    assert.deepEqual([run.data().show, panelsOf(run, kind), main().style.marginRight, run.page().focus], [false, 0, '', 'Open']);
});

behaves('another opened while the last one leaves is the first again', 'one, then another', BOTH, async (run, kind) => {
    leavesLikeABrowser(run);
    await run.open('First');
    await wait(300);
    await run.close();
    await wait(80);
    await run.open('Second');
    await wait(400);
    assert.equal(run.root.style.display, '');
    assert.deepEqual([run.titles(), run.data().stackDirection, stackOf(run, kind).length, panelsOf(run, kind)], [['Second'], null, 0, 1]);
    await run.close();
    await wait(400);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
});

behaves('closed and another opened before the server has answered: the server is not asked to close that one', 'one, then another', BOTH, async (run, kind) => {
    await run.open('First');
    await wait(250);
    await run.close();
    await run.open('Second');
    await wait(800);
    assert.deepEqual([run.data().show, run.titles(), panelsOf(run, kind), run.data().stackDirection], [true, ['Second'], 1, null]);
    assert.deepEqual(run.server.calls.map(([method]: unknown[]) => String(method).slice(0, 4)), ['open', 'clos', 'open']);
    await run.close();
    await wait(600);
    assert.deepEqual([run.data().show, panelsOf(run, kind), run.page().focus], [false, 0, 'Open']);
}, { latency: 100 });

behaves('another opened while the page slides back pushes it again, and gives it back its own margin', 'one, then another', ['sideover'], async (run) => {
    main().style.marginRight = '1px';
    await run.open('First');
    await wait(100);
    await run.close();
    await wait(280);
    await run.open('Second');
    await wait(400);
    assert.equal(main().style.marginRight, '24rem');
    await run.close();
    await wait(800);
    assert.deepEqual([run.data().show, main().style.marginRight], [false, '1px']);
});

behaves("the page's own scroll lock and a page already held are given back as they were", 'one', BOTH, async (run) => {
    document.body.style.overflow = 'clip';
    main().setAttribute('inert', '');
    await run.open('First');
    await wait(100);
    await run.close();
    await wait(400);
    assert.deepEqual([document.body.style.overflow, main().hasAttribute('inert'), page()], ['clip', true, '']);
});

behaves('the first one asked for again and closed, then the second: closed at once', 'the first again over the second', BOTH, async (run, kind) => {
    await run.open('First');
    await wait(150);
    await run.open('Second');
    await wait(150);
    await run.open('First');
    await wait(150);
    assert.equal(stackOf(run, kind).length, 1, 'once in the stack');
    await run.close();
    await wait(500);
    // Its panel has taken the place of the first's, which takes the focus from what is in it.
    assert.deepEqual([run.titles(), run.page().focus], [['Second'], 'Second: Close']);
    await run.close();
    await wait(40);
    assert.equal(run.data().show, false, 'before the server has answered');
    await wait(500);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
}, { latency: 100 });

behaves('two closed before the server has answered the first: its answers move nothing', 'three', BOTH, async (run, kind) => {
    for (const title of ['First', 'Second', 'Third']) {
        await run.open(title);
        await wait(250);
    }
    await run.close();
    await run.close();
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
        seen.add(run.server.ids().indexOf(run.data().activeComponent) + run.data().stackDirection);
        await wait(20);
    }
    assert.deepEqual([[...seen], run.titles(), panelsOf(run, kind)], [['0back'], ['First'], 1]);
    await run.close();
    await wait(600);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
}, { latency: 100 });

behaves('one closed before the server has opened it: the first is there in the end', 'two', BOTH, async (run, kind) => {
    await run.open('First');
    await wait(250);
    await run.open('Second');
    await run.close();
    await wait(800);
    assert.deepEqual([run.data().show, run.titles(), panelsOf(run, kind), stackOf(run, kind).length], [true, ['First'], 1, 0]);
    await run.close();
    await wait(600);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
}, { latency: 100 });

behaves('taken off the page while open, it lets the page go', 'one', BOTH, async (run) => {
    await run.open('First');
    await wait(100);
    run.root.remove();
    await wait(50);
    assert.deepEqual([page(), document.body.style.overflow, main().hasAttribute('inert'), main().style.marginRight], ['', '', false, '']);
});

behaves('closed by the server alone, as an event sent on the page does: the page follows', 'two', BOTH, async (run, kind) => {
    const ask = () => window.dispatchEvent(new CustomEvent(kind === 'modal' ? 'closeModal' : 'closeSideover', { detail: {} }));
    await run.open('First');
    await run.open('Second');
    await wait(100);
    ask();
    await wait(400);
    assert.deepEqual([run.titles(), run.data().stackDirection, stackOf(run, kind).length], [['First'], 'back', 0]);
    ask();
    await wait(400);
    assert.deepEqual([run.data().show, panelsOf(run, kind)], [false, 0]);
});
