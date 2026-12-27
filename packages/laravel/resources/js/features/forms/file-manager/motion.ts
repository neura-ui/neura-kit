/**
 * What moves on the screen while files are dragged: the card that follows the pointer, the
 * list that scrolls near its edges, and the entries that slide to their new places.
 */

import { edgeSpeed } from './drag';

const calm = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The browser's own picture of a drag cannot change on the way: a blank one leaves room for ours. */
let blank: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  blank = new Image();
  blank.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
}

export interface DragWatch {
  /** Over: the card goes into `target`, or fades where it is. */
  end(target?: Element | null): void;
}

/**
 * Follows a drag from its start to its end. `card` is a popover: above everything, and placed
 * from the window's corner whatever it is in. `over` hears when nothing is dragged any more:
 * an entry taken away on the way (its folder was left) never hears its own `dragend`.
 */
export function watchDrag(event: DragEvent, card: HTMLElement | undefined, list: () => HTMLElement | undefined, over: () => void): DragWatch {
  const shown = !!card?.showPopover && !!event.dataTransfer?.setDragImage && !!blank;
  let y = event.clientY;
  let frame = 0;

  const place = (left: number, top: number) => {
    if (shown) card!.style.translate = `${left + 14}px ${top + 12}px`;
  };

  const scroll = () => {
    const box = list();
    if (box) {
      const { top, bottom } = box.getBoundingClientRect();
      const speed = edgeSpeed(y, top, bottom);
      if (speed) box.scrollTop += speed;
    }
    frame = requestAnimationFrame(scroll);
  };

  const follow = (moved: DragEvent) => {
    y = moved.clientY;
    place(moved.clientX, moved.clientY);
  };

  // No pointer event is sent during a drag: the first one says that it is over.
  const late = () => over();

  if (shown) {
    card!.getAnimations().forEach((animation) => animation.cancel());
    event.dataTransfer!.setDragImage(blank!, 0, 0);
    place(event.clientX, event.clientY);
    if (!card!.matches(':popover-open')) card!.showPopover();
  }

  document.addEventListener('dragover', follow, true);
  document.addEventListener('dragend', late);
  const armed = setTimeout(() => document.addEventListener('pointermove', late), 100);
  frame = requestAnimationFrame(scroll);

  return {
    end(target) {
      clearTimeout(armed);
      cancelAnimationFrame(frame);
      document.removeEventListener('dragover', follow, true);
      document.removeEventListener('dragend', late);
      document.removeEventListener('pointermove', late);
      if (!shown) return;

      const hide = () => card!.matches(':popover-open') && card!.hidePopover();
      if (calm() || !card!.animate) return hide();

      const to: Keyframe = { opacity: 0, scale: 0.92 };
      if (target) {
        const box = target.getBoundingClientRect();
        const own = card!.getBoundingClientRect();
        Object.assign(to, {
          scale: 0.3,
          translate: `${box.left + (box.width - own.width) / 2}px ${box.top + (box.height - own.height) / 2}px`,
        });
      }
      const leaving = card!.animate([{ opacity: 1, scale: 1, translate: card!.style.translate }, to], {
        duration: target ? 200 : 120,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards',
      });
      leaving.finished.then(hide, () => {});
    },
  };
}

/** Runs a change of the entries, then slides those still there from where they were. */
export function glide(root: HTMLElement | undefined, change: () => void, settled: (after: () => void) => void): void {
  const boxes = () => {
    const found = new Map<string, { el: HTMLElement; left: number; top: number }>();
    for (const el of root?.querySelectorAll<HTMLElement>('[data-entry]') ?? []) {
      const { left, top, width } = el.getBoundingClientRect();
      if (width) found.set(el.dataset.entry!, { el, left, top });
    }

    return found;
  };

  if (!root || calm()) return change();

  const before = boxes();
  change();
  settled(() => {
    for (const [id, now] of boxes()) {
      const was = before.get(id);
      if (!was || !now.el.animate) continue;
      const x = was.left - now.left;
      const y = was.top - now.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      now.el.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    }
  });
}
