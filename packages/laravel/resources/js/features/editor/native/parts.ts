/**
 * Blocks a page cuts: a paragraph between two lines, a list between two items, a table between two
 * rows. Each piece keeps the id of the block, and says which one it is (`data-nk-part`).
 */

import { tag } from './dom';
import { blockId, currentRange, ID_ATTR, PART_ATTR, restore, save } from './selection';
import { joinTableParts } from './tables';

const CONTINUED = 'data-nk-continued';

export const isList = (node: Node | null): boolean => tag(node) === 'ul' || tag(node) === 'ol';

/** Say of a block and what a page took off its end which piece each is. */
export function markParts(block: HTMLElement, rest: HTMLElement): void {
  const id = blockId(block);
  const index = Number(block.getAttribute(PART_ATTR) ?? 0);
  block.setAttribute(PART_ATTR, String(index));
  rest.setAttribute(ID_ATTR, id);
  rest.setAttribute(PART_ATTR, String(index + 1));
  // The rest of an item has no bullet of its own.
  if (tag(rest) === 'li') rest.setAttribute(CONTINUED, '');
}

/** Put the pieces of every block back together, the first taking in the others. */
export function joinParts(container: ParentNode): void {
  const owners = new Map<string, HTMLElement>();
  for (const part of Array.from(container.querySelectorAll<HTMLElement>(`[${PART_ATTR}]`))) {
    const id = part.getAttribute(ID_ATTR);
    const owner = id ? owners.get(id) : undefined;
    if (!owner) {
      if (id) owners.set(id, part);
      else part.removeAttribute(PART_ATTR);
      continue;
    }
    // A table's pieces give back their rows, not the copy of the header.
    if (tag(owner) === 'table') joinTableParts(owner, part);
    else {
      while (part.firstChild) owner.appendChild(part.firstChild);
      part.remove();
    }
  }
  for (const owner of owners.values()) {
    owner.removeAttribute(PART_ATTR);
    owner.normalize();
  }
}

/** The document with no block cut, for an edit that changes blocks; the pages are made again after it. */
export function wholeBlocks(root: HTMLElement, range: Range): Range {
  if (!root.querySelector(`[${PART_ATTR}]`)) return range;
  const saved = save(root);
  joinParts(root);
  restore(root, saved);
  return currentRange(root) ?? range;
}

/**
 * Cut a list at the foot of a page: the items that fit stay, the rest go to a new piece, returned for
 * the next page. An item is cut in the list nested in it, or by `cutText` when no page could hold it.
 * Null when the first of its items does not fit.
 */
export function cutList(list: HTMLElement, outside: (element: HTMLElement) => boolean, cutText: (item: HTMLElement) => DocumentFragment | null): HTMLElement | null {
  const items = Array.from(list.children) as HTMLElement[];
  const at = items.findIndex(outside);
  if (at < 0) return null;

  const cut = cutItem(items[at], outside, cutText);
  if (!cut && at === 0) return null;

  const rest = list.cloneNode(false) as HTMLElement;
  if (tag(list) === 'ol') rest.setAttribute('start', String(Number(list.getAttribute('start') ?? 1) + at));
  if (cut) rest.append(cut);
  rest.append(...items.slice(cut ? at + 1 : at));
  markParts(list, rest);
  return rest;
}

function cutItem(item: HTMLElement, outside: (element: HTMLElement) => boolean, cutText: (item: HTMLElement) => DocumentFragment | null): HTMLElement | null {
  const nested = Array.from(item.children).find(isList) as HTMLElement | undefined;
  const taken = (nested && cutList(nested, outside, cutText)) || cutText(item);
  if (!taken) return null;

  const rest = item.cloneNode(false) as HTMLElement;
  rest.append(taken);
  markParts(item, rest);
  return rest;
}
