/**
 * @neura-kit/html: Neura Kit on a page without a build, Laravel or Livewire.
 *
 * One script brings Alpine with the plugins the kit's markup uses, the kit's
 * runtime and its strings (English and French, chosen by <html lang>). It starts
 * Alpine once the page is parsed and the features its markup uses are
 * registered. Page code registers its own components on `alpine:init`, as with
 * Alpine's own CDN build.
 *
 * Pages copy their markup from snippets/, which Blade rendered
 * (tests/Feature/HtmlSnippetsTest.php). The toast region and the dialog manager
 * are added when the page has none, so `NeuraKit.toast()` and
 * `NeuraKit.dialog()` work on any page.
 */

import './before';
import Alpine from '../../../resources/js/alpine.ts';
import { featuresReady } from '../../../resources/js/kit.ts';
import { boot } from '../../../resources/js/runtime/loader.ts';
import { hasAlpineStarted } from '../../../resources/js/runtime/alpine.ts';
import managers from '../snippets/managers.html';

/** The managers' roots, by what marks them in the markup. */
const MANAGERS = ['[x-data^="neuraToast("]', '[x-on\\:dialog\\.window]'];

function parsed(): Promise<void> {
    if (document.readyState !== 'loading') return Promise.resolve();

    return new Promise((resolve) => {
        document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
    });
}

/** Add the toast region and the dialog manager the page does not have yet. */
export function addManagers(): void {
    const template = document.createElement('template');
    template.innerHTML = managers.replace(/^<!--[\s\S]*?-->\n/, '');

    for (const element of Array.from(template.content.children)) {
        const marker = MANAGERS.find((selector) => element.matches(selector));

        if (marker && !document.querySelector(marker)) document.body.appendChild(element);
    }
}

void (async () => {
    // A script in <head> without `defer` runs before <body> exists: wait for it,
    // then look again for the features the markup uses.
    await parsed();
    addManagers();
    await Promise.all([featuresReady, boot()]);

    if (!hasAlpineStarted()) Alpine.start();
})();
