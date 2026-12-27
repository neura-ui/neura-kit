import { readFileSync } from 'node:fs';

/**
 * Every class the components write has a rule in @neura-kit/theme/neura-kit.css, so an app
 * can use them with the compiled sheet alone, without a Tailwind build of its own.
 */
const sheet = readFileSync(new URL('../../theme/dist/neura-kit.css', import.meta.url), 'utf8');

/** CSS.escape, as Tailwind and lightningcss write class selectors. */
function escape(name) {
    let out = '';
    for (let i = 0; i < name.length; i++) {
        const char = name[i];
        if (/[a-zA-Z0-9_-]/.test(char) && !(i === 0 && /[0-9]/.test(char))) out += char;
        else if (i === 0 && /[0-9]/.test(char)) out += `\\3${char} `;
        else out += `\\${char}`;
    }
    return out;
}

// Hooks the Blade views write too, with no rule in the kit CSS.
const hooks = new Set(['nk-slider-dash']);

/** The selector, ending where the class name ends (not a prefix of a longer one). */
const hasRule = (name) => new RegExp(`\\.${escape(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zA-Z0-9_\\\\-])`).test(sheet);

/** The classes on the page, and those without a rule in the compiled sheet. */
export function classesOnPage() {
    const written = new Set();
    for (const el of document.querySelectorAll('[class]')) {
        for (const name of String(el.getAttribute('class')).split(/\s+/)) if (name) written.add(name);
    }
    const missing = [...written].filter((name) => !hooks.has(name) && !hasRule(name)).sort();

    return { written, missing };
}
