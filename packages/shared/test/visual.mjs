import { writeFileSync } from 'node:fs';

/**
 * With NEURA_KIT_MARKUP_DUMP=<file>, the markup suites write what each case rendered as
 * JSON (case name => HTML), to draw it next to the frozen Blade render (tests/fixtures/
 * markup.json) in a real browser with the theme's CSS and compare the two pixel by pixel.
 * The walker's stand-in icons are swapped for the svg Blade drew there, so an icon is
 * the same shape on both sides. Without the variable this does nothing.
 */
const target = process.env.NEURA_KIT_MARKUP_DUMP;
const dump = {};

const standIn = (el) => el.tagName.toLowerCase() === 'svg' && el.children.length === 1 && el.firstElementChild.tagName.toLowerCase() === 'path' && !el.firstElementChild.hasAttribute('d');

function pathTo(root, node) {
    const path = [];
    for (let at = node; at !== root; at = at.parentNode) path.unshift([...at.parentNode.childNodes].indexOf(at));
    return path;
}

export function record(name, host, pairs = []) {
    if (!target) return;
    const clone = host.cloneNode(true);
    for (const [blade, mine] of pairs) {
        if (!standIn(mine) || blade.tagName.toLowerCase() !== 'svg') continue;
        const copy = pathTo(host, mine).reduce((at, index) => at.childNodes[index], clone);
        copy.replaceWith(blade.cloneNode(true));
    }
    dump[name] = clone.innerHTML;
}

if (target) process.on('exit', () => writeFileSync(target, JSON.stringify(dump)));
