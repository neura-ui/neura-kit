/**
 * @neura-kit/html: Neura Kit on a page without a build, Laravel or Livewire.
 *
 * One script brings Alpine with the plugins the kit's markup uses, the kit's
 * runtime and its strings (English and French, chosen by <html lang>). It starts
 * Alpine once the page is parsed and the features its markup uses are
 * registered. Page code registers its own components on `alpine:init`, as with
 * Alpine's own CDN build.
 *
 * A class draws a whole component: CSS alone for `btn-primary` or `card`, and this script
 * for the ones that move (`<div class="date-picker">`, components/). The markup Blade renders
 * works as well (snippets/, tests/Feature/HtmlSnippetsTest.php). The toast region and the
 * dialog manager are added when the page has none, so `NeuraKit.toast()` and
 * `NeuraKit.dialog()` work on any page.
 */

import './before';
import Alpine from '../../laravel/resources/js/alpine.ts';
import { featuresReady } from '../../laravel/resources/js/kit.ts';
import { boot } from '../../laravel/resources/js/runtime/loader.ts';
import { hasAlpineStarted } from '../../laravel/resources/js/runtime/alpine.ts';
import { extend, start } from './components/start';
import managers from '../snippets/managers.html';

/** The managers' roots, by what marks them in the markup. */
const MANAGERS = ['[x-data^="neuraToast("]', '[x-on\\:dialog\\.window]'];

function parsed(): Promise<void> {
    if (document.readyState !== 'loading') return Promise.resolve();

    return new Promise((resolve) => {
        document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
    });
}

/** What `<div class="toast-top-left" data-max-toasts="3"></div>` asks of the toast region, and the element away. */
function placeToasts(region: Element): void {
    const asked = document.querySelector<HTMLElement>(['', '-top-left', '-top-right', '-bottom-left', '-bottom-right'].map((at) => `.toast${at}:empty:not([data-neura="off"])`).join());
    if (!asked) return;

    const position = /\btoast-((?:top|bottom)-(?:left|right))\b/.exec(asked.className)?.[1] ?? 'bottom-right';
    const edge = position.split('-')[0];
    const maxToasts = Math.max(1, parseInt(asked.dataset.maxToasts ?? '', 10) || 5);

    region.setAttribute('data-position', position);
    region.setAttribute('data-edge', edge);
    region.setAttribute('x-data', `neuraToast(${JSON.stringify({ maxToasts, fromBottom: edge === 'bottom', session: null })})`);
    asked.remove();
}

/** Add the toast region and the dialog manager the page does not have yet. */
export function addManagers(): void {
    const template = document.createElement('template');
    template.innerHTML = managers.replace(/^<!--[\s\S]*?-->\n/, '');

    const region = template.content.querySelector(MANAGERS[0]);
    if (region) placeToasts(region);

    for (const element of Array.from(template.content.children)) {
        const marker = MANAGERS.find((selector) => element.matches(selector));

        if (marker && !document.querySelector(marker)) document.body.appendChild(element);
    }
}

const ready = (async () => {
    // A script in <head> without `defer` runs before <body> exists: wait for it,
    // then look again for the features the markup uses.
    await parsed();
    addManagers();
    // Whatever becomes of the components, the rest of the page starts.
    const drawn = start().catch((error) => console.error(error));
    await Promise.all([featuresReady, boot()]);

    if (!hasAlpineStarted()) Alpine.start();
    await drawn;
})();

extend(ready);
