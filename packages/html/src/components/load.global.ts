/**
 * The components, for the classic script: the module build's files, next to this one, of
 * which a page loads only what it uses. A page opened from a disk may not load modules: it
 * gets all of them in one classic script.
 */

type Components = typeof import('./index');

declare global {
    interface Window {
        NeuraKitComponents?: Components;
    }
}

const source = (document.currentScript as HTMLScriptElement | null)?.src || Array.from(document.scripts).find(({ src }) => /neura-kit\.global\.js/.test(src))?.src || document.baseURI;

function classic(): Promise<Components> {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL('neura-kit.components.global.js', source).href;
        script.onload = () => resolve(window.NeuraKitComponents!);
        script.onerror = () => reject(new Error(`[neura-kit] ${script.src} did not load: the components of this page are in it.`));
        document.head.append(script);
    });
}

export function load(): Promise<Components> {
    if (new URL(source).protocol === 'file:') return classic();

    return import(/* @vite-ignore */ new URL('neura-kit.components.js', source).href).catch(classic) as Promise<Components>;
}
