const FOLDED = 'data-nk-folded';

/**
 * Mark the toolbar's groups its first line has no room for; true when there are
 * some. The group marked `data-nk-fold` goes first, then the last ones; the
 * review group and the button that shows the others keep their room.
 */
export function foldTools(bar: HTMLElement): boolean {
  const children = (Array.from(bar.children) as HTMLElement[]).filter((child) => !child.matches('.nk-review-group, .nk-tools-more'));
  for (const child of children) child.removeAttribute(FOLDED);

  const style = getComputedStyle(bar);
  const room = bar.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
  if (room <= 0) return false;
  const gap = parseFloat(style.columnGap) || 0;
  const width = (element: HTMLElement | null): number => {
    if (!element) return 0;
    const own = getComputedStyle(element);
    // The review group's own margin is what pushes it to the end.
    const left = element.classList.contains('nk-review-group') ? 0 : parseFloat(own.marginLeft) || 0;
    return element.offsetWidth + left + (parseFloat(own.marginRight) || 0) + gap;
  };

  const widths = new Map(children.map((child) => [child, width(child)]));
  let total = width(bar.querySelector('.nk-review-group')) - gap;
  for (const one of widths.values()) total += one;
  if (total <= room) return false;

  // The button is hidden until something is folded: its size is a tool's.
  total += 34;
  const line = (child: HTMLElement) => child.classList.contains('nk-tool-divider');
  const groups = children.filter((child) => !line(child));
  const drop = (child: HTMLElement | undefined) => {
    if (!child || child.hasAttribute(FOLDED)) return;
    child.setAttribute(FOLDED, '');
    total -= widths.get(child)!;
  };
  for (const group of [...groups.filter((child) => child.hasAttribute('data-nk-fold')), ...groups.filter((child) => !child.hasAttribute('data-nk-fold')).reverse()]) {
    if (total <= room) break;
    drop(group);
    // The line before a group goes with it.
    const before = children[children.indexOf(group) - 1];
    if (before && line(before)) drop(before);
  }
  // Shown below, the first line drawn between groups has nothing before it.
  children.find((child) => line(child) && child.hasAttribute(FOLDED))?.setAttribute(FOLDED, 'first');
  return true;
}
