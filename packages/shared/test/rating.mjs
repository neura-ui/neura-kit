/**
 * What the rating and the code tests send that happy-dom does not make on its own: a paste
 * with its text, and a star with a size to click a half of.
 */

/** A paste event holding `text`, cancelable, as a browser sends it. */
export function paste(target, text) {
    const window = target.ownerDocument.defaultView;
    const event = new window.Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });

    return event;
}

/** A star laid out `width` px wide from the page's left edge. */
export function starAt(star, width) {
    star.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: width, width, height: width, toJSON() {} });
}
