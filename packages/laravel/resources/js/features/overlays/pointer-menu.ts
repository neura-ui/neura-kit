/**
 * A menu opened where the pointer is: the context menu of a Blade page, and those of the
 * React and Vue packages.
 */

import { growFrom } from './menu-morph';

/**
 * The menu kept inside the window. Its layout size is read, which the opening motion's scale
 * does not change, and a hidden menu is laid out for the time of reading it: nothing is painted
 * in between.
 */
export function keepInWindow(menu: HTMLElement, x: number, y: number): { x: number; y: number } {
    const display = menu.style.display;

    if (display === 'none') menu.style.display = '';
    const { offsetWidth: width, offsetHeight: height } = menu;
    if (display === 'none') {
        menu.style.display = display;
        // Taken in as hidden again: its opening would otherwise fade out from this glimpse of it first.
        void menu.offsetWidth;
    }

    const within = (value: number, room: number) => Math.min(Math.max(value, 0), Math.max(room, 0));

    return { x: within(x, window.innerWidth - width), y: within(y, window.innerHeight - height) };
}

/** Where a menu opens for a pointer at x, y, out of which it grows. */
export function openAtPointer(menu: HTMLElement, x: number, y: number): { x: number; y: number } {
    growFrom(menu, { x, y });

    return keepInWindow(menu, x, y);
}
