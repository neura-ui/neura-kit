import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * Two of the editor's modules (native/history.ts, native/pagination.ts) declare fields in
 * their constructor's parameters, which Node does not take out of a TypeScript file: compiled
 * here, as Vite does. Import it before the editor's script.
 */
registerHooks({
    load(url, context, nextLoad) {
        if (!/\/editor\/native\/(history|pagination)\.ts$/.test(url)) return nextLoad(url, context);
        const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), {
            compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
        });

        return { format: 'module', source: outputText, shortCircuit: true };
    },
});

/**
 * Alpine stops watching the page around each thing it writes, then watches again: happy-dom
 * walks every node of the page both times, which for an editor (1,200 elements) takes seconds.
 * An observer of the document is left in place instead, and what it saw meanwhile dropped,
 * which is what stopping it does.
 */
export function muteObservers(window: Window & typeof globalThis): void {
    const proto = window.MutationObserver.prototype;
    const { observe, disconnect } = proto;
    const muted = new WeakMap<MutationObserver, boolean>();
    proto.observe = function (target, options) {
        if (muted.get(this)) {
            this.takeRecords();
            muted.set(this, false);
            return;
        }
        if (target === window.document) muted.set(this, false);
        observe.call(this, target, options);
    };
    proto.disconnect = function () {
        if (muted.has(this)) muted.set(this, true);
        else disconnect.call(this);
    };
}
