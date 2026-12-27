/**
 * What the page wears while something is open over it: its scroll stopped, a margin as wide as a
 * sideover. Several can hold the same thing at once. The first notes what the page had, and the
 * last to leave gives it back, whatever the order they leave in.
 */

interface Claim {
    value: string;
    owner?: Element;
}

interface Held {
    before: string | null;
    claims: Claim[];
}

export interface Hold {
    set(value: string): void;
    /** Whether something else holds it too. */
    others(): boolean;
    release(): void;
}

type HeldStyle = 'overflow' | 'paddingRight' | 'marginLeft' | 'marginRight';

// On the element, under a shared name: a page may load two builds of the kit, for one count.
const HELD = Symbol.for('neura-kit.held');

const heldOn = (el: HTMLElement): Record<string, Held> => ((el as any)[HELD] ??= {});

function hold(el: HTMLElement, key: string, value: string, owner: Element | undefined, read: () => string | null, write: (value: string | null) => void): Hold {
    const all = heldOn(el);
    const held = (all[key] ??= { before: read(), claims: [] });
    const claim: Claim = { value, owner };
    const settle = () => {
        // One taken off the page without a word (a page swapped by wire:navigate) holds nothing.
        held.claims = held.claims.filter((one) => one === claim || !one.owner || one.owner.isConnected);
        write(held.claims.length ? held.claims[held.claims.length - 1].value : held.before);
    };
    held.claims.push(claim);
    settle();

    return {
        set(next) {
            if (!held.claims.includes(claim)) return;
            claim.value = next;
            settle();
        },
        others: () => held.claims.some((one) => one !== claim),
        release() {
            const at = held.claims.indexOf(claim);
            if (at < 0) return;
            held.claims.splice(at, 1);
            settle();
            if (!held.claims.length && all[key] === held) delete all[key];
        },
    };
}

/** A style of `el` held at `value`; `owner` is what asks for it, if it may leave the page unannounced. */
export function holdStyle(el: HTMLElement, name: HeldStyle, value: string, owner?: Element): Hold {
    return hold(el, name, value, owner, () => el.style[name], (next) => (el.style[name] = next ?? ''));
}

/** `el` out of reach (`inert`). */
export function holdInert(el: HTMLElement, owner?: Element): Hold {
    return hold(el, 'inert', '', owner, () => el.getAttribute('inert'), (next) => (next === null ? el.removeAttribute('inert') : el.setAttribute('inert', next)));
}

/** The page's scroll stopped, the room of its scrollbar kept. What it returns lets it go. */
export function holdScroll(owner?: Element): () => void {
    const page = document.documentElement;
    const gutter = getComputedStyle(page).scrollbarGutter;
    // Stopped already, its scrollbar is gone: the room kept for it stays as it is.
    const room = heldOn(page).overflow ? page.style.paddingRight : `${window.innerWidth - page.clientWidth}px`;
    const holds = [holdStyle(page, 'overflow', 'hidden', owner)];
    if (!gutter || gutter === 'auto') holds.push(holdStyle(page, 'paddingRight', room, owner));

    return () => holds.forEach((one) => one.release());
}
