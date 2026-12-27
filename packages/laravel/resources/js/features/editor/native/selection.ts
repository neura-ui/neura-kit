/**
 * Selection bookkeeping.
 *
 * Pagination physically moves blocks between page hosts, which destroys any
 * `Range` pointing into them. So the caret is stored logically instead: the
 * stable id of the block it sits in, plus a character offset inside that
 * block's text. That survives the block being re-parented, and — because a
 * block split across a page boundary keeps its id on every part — it survives
 * the block being cut in half too.
 *
 * Text offsets cannot tell the two sides of a line break apart, so a point
 * also counts the `<br>`s between the last text before it and itself.
 */

import { isText, isVoid } from './dom';

export interface CaretPoint {
  blockId: string;
  /** Character offset within the block's text, counting every part. */
  offset: number;
  /** Line breaks between the text at `offset` and the caret. */
  breaks?: number;
}

export interface SavedSelection {
  anchor: CaretPoint;
  focus: CaretPoint;
}

const ID_ATTR = 'data-nk-id';
const PART_ATTR = 'data-nk-part';

let idCounter = 0;

/** Stable id for a block, minted on first use. */
export function blockId(block: HTMLElement): string {
  let id = block.getAttribute(ID_ATTR);
  if (!id) {
    id = `b${Date.now().toString(36)}${(idCounter++).toString(36)}`;
    block.setAttribute(ID_ATTR, id);
  }
  return id;
}

/**
 * Give every block a caret can sit in an id: the top-level blocks under each
 * page host, and the leaves inside lists, tables and figures. Without one, a
 * caret in a cell would be kept relative to the whole table.
 */
const CARET_BLOCKS = '[data-nk-content] > *, [data-nk-content] :is(li, td, th, figcaption)';

export function assignIds(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(CARET_BLOCKS).forEach(blockId);
}

/**
 * Every element carrying `id`, in document order.
 *
 * More than one means pagination split the block across pages; they are treated
 * as a single logical block whose text is the concatenation of the parts.
 */
export function blockParts(root: HTMLElement, id: string): HTMLElement[] {
  const parts = Array.from(
    root.querySelectorAll<HTMLElement>(`[${ID_ATTR}="${CSS.escape(id)}"]`)
  );
  if (parts.length < 2) return parts;
  return parts.sort((a, b) => {
    const partA = Number(a.getAttribute(PART_ATTR) ?? 0);
    const partB = Number(b.getAttribute(PART_ATTR) ?? 0);
    return partA - partB;
  });
}

/** The nearest ancestor that has a block id. */
function idOwner(node: Node | null, root: HTMLElement): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const element = current as HTMLElement;
      if (element.hasAttribute(ID_ATTR)) return element;
    }
    current = current.parentNode;
  }
  return null;
}

/** Character offset of (container, offset) measured from the start of `block`. */
function offsetInBlock(block: HTMLElement, container: Node, offset: number): number {
  const doc = block.ownerDocument!;
  const walker = doc.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let total = 0;

  // A caret anchored on an element counts the text of the children before it.
  if (!isText(container)) {
    const before = doc.createRange();
    before.selectNodeContents(block);
    try {
      before.setEnd(container, offset);
      return before.toString().length;
    } catch {
      return 0;
    }
  }

  let node = walker.nextNode();
  while (node) {
    if (node === container) return total + offset;
    total += node.nodeValue?.length ?? 0;
    node = walker.nextNode();
  }
  return total;
}

/** Turn a DOM point into a logical caret point, in the nearest block with an id unless told which one. */
function toPoint(root: HTMLElement, container: Node, offset: number, owner = idOwner(container, root)): CaretPoint | null {
  if (!owner) return null;

  const id = blockId(owner);
  const parts = blockParts(root, id);
  const index = parts.indexOf(owner);

  // Text in earlier parts of a split block counts toward the offset.
  let preceding = 0;
  for (let i = 0; i < index; i += 1) preceding += parts[i].textContent?.length ?? 0;

  const point: CaretPoint = { blockId: id, offset: preceding + offsetInBlock(owner, container, offset) };
  const breaks = breaksBefore(owner, container, offset);
  if (breaks) point.breaks = breaks;
  return point;
}

const isBreak = (node: Node): boolean => node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'BR';

/** The `<br>`s between the last text before (container, offset) and that point. */
function breaksBefore(block: HTMLElement, container: Node, offset: number): number {
  const doc = block.ownerDocument!;
  const caret = doc.createRange();
  try {
    caret.setStart(container, offset);
  } catch {
    return 0;
  }

  const walker = doc.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let count = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node === container) {
      if (isText(node) && offset > 0) count = 0;
      break;
    }
    if (caret.comparePoint(node, 0) >= 0) break;
    if (isText(node) && node.nodeValue) count = 0;
    else if (isBreak(node)) count += 1;
  }
  return count;
}

/** Step forward from a resolved point over `count` line breaks, stopping at any text. */
function skipBreaks(part: HTMLElement, point: { node: Node; offset: number }, count: number): { node: Node; offset: number } {
  const doc = part.ownerDocument!;
  const start = doc.createRange();
  start.setStart(point.node, point.offset);

  const walker = doc.createTreeWalker(part, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let result = point;
  let left = count;
  for (let node = walker.nextNode(); node && left > 0; node = walker.nextNode()) {
    if (node === point.node || start.comparePoint(node, 0) < 0) continue;
    if (isText(node) && node.nodeValue) break;
    if (isBreak(node) && node.parentNode) {
      result = { node: node.parentNode, offset: Array.from(node.parentNode.childNodes).indexOf(node as ChildNode) + 1 };
      left -= 1;
    }
  }
  return result;
}

/** Resolve a logical caret point back to a concrete DOM position. */
function toDom(root: HTMLElement, point: CaretPoint): { node: Node; offset: number } | null {
  const found = toText(root, point);
  if (!found || !point.breaks) return found?.position ?? null;
  return skipBreaks(found.part, found.position, point.breaks);
}

/** The DOM position of a point's text offset, and the part it is in. */
function toText(root: HTMLElement, point: CaretPoint): { part: HTMLElement; position: { node: Node; offset: number } } | null {
  const parts = blockParts(root, point.blockId);
  if (parts.length === 0) return null;

  let remaining = point.offset;

  for (const part of parts) {
    const length = part.textContent?.length ?? 0;
    // The last part absorbs any overshoot so a shrunken block still resolves.
    const isLast = part === parts[parts.length - 1];

    if (remaining <= length || isLast) {
      remaining = Math.min(remaining, length);
      const doc = part.ownerDocument!;
      const walker = doc.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      let seen = 0;
      let node = walker.nextNode();

      while (node) {
        const size = node.nodeValue?.length ?? 0;
        if (seen + size >= remaining) {
          return { part, position: { node, offset: Math.max(0, Math.min(size, remaining - seen)) } };
        }
        seen += size;
        node = walker.nextNode();
      }

      // No text at all (an empty block, or one holding only a `<br>`).
      const voidChild = Array.from(part.childNodes).find(isVoid);
      if (voidChild) {
        return { part, position: { node: part, offset: Array.from(part.childNodes).indexOf(voidChild) } };
      }
      return { part, position: { node: part, offset: 0 } };
    }

    remaining -= length;
  }

  return null;
}

/** The live range, but only when it actually sits inside the editor. */
export function currentRange(root: HTMLElement): Range | null {
  const selection = root.ownerDocument!.defaultView?.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  return range;
}

/** Snapshot the caret in a form that survives the DOM being rebuilt. */
export function save(root: HTMLElement): SavedSelection | null {
  const selection = root.ownerDocument!.defaultView?.getSelection();
  if (!selection || selection.rangeCount === 0 || !selection.anchorNode) return null;
  if (!root.contains(selection.anchorNode)) return null;

  const anchor = toPoint(root, selection.anchorNode, selection.anchorOffset);
  const focus = selection.focusNode
    ? toPoint(root, selection.focusNode, selection.focusOffset)
    : null;

  if (!anchor) return null;
  return { anchor, focus: focus ?? anchor };
}

/** Put the caret back where `save` found it. */
export function restore(root: HTMLElement, saved: SavedSelection | null): void {
  if (!saved) return;

  const anchor = toDom(root, saved.anchor);
  if (!anchor) return;
  const focus = toDom(root, saved.focus) ?? anchor;

  const selection = root.ownerDocument!.defaultView?.getSelection();
  if (!selection) return;

  try {
    const range = root.ownerDocument!.createRange();
    range.setStart(anchor.node, anchor.offset);
    range.setEnd(focus.node, focus.offset);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Offsets can go stale if content shrank mid-flight; a lost caret is
    // recoverable, a thrown exception mid-reflow is not.
  }
}

/**
 * A selection by the rank of its blocks in the document: a document written out and read back
 * has the same blocks in the same order, with new ids.
 */
export interface Place {
  anchor: RankedPoint;
  focus: RankedPoint;
}
interface RankedPoint {
  rank: number;
  offset: number;
  breaks?: number;
}

/** The ids of the blocks a caret can be in, in document order, a block cut by a page once. */
function ranks(root: HTMLElement): string[] {
  const blocks = Array.from(root.querySelectorAll<HTMLElement>(CARET_BLOCKS)).filter((block) => !block.matches('hr, nav, figure, [data-nk-break]'));
  return [...new Set(blocks.map(blockId))];
}

export function savePlace(root: HTMLElement): Place | null {
  const selection = root.ownerDocument!.defaultView?.getSelection();
  if (!selection?.anchorNode || !selection.focusNode || !root.contains(selection.anchorNode)) return null;

  const ids = ranks(root);
  const rank = (node: Node, offset: number): RankedPoint | null => {
    const element = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
    const point = toPoint(root, node, offset, element?.closest<HTMLElement>(CARET_BLOCKS) ?? null);
    const at = point ? ids.indexOf(point.blockId) : -1;
    return point && at >= 0 ? { rank: at, offset: point.offset, ...(point.breaks ? { breaks: point.breaks } : {}) } : null;
  };
  const anchor = rank(selection.anchorNode, selection.anchorOffset);
  if (!anchor) return null;
  return { anchor, focus: rank(selection.focusNode, selection.focusOffset) ?? anchor };
}

export function restorePlace(root: HTMLElement, place: Place | null): void {
  if (!place) return;
  const ids = ranks(root);
  if (!ids.length) return;
  const point = ({ rank, offset, breaks }: RankedPoint): CaretPoint =>
    rank < ids.length ? { blockId: ids[rank], offset, breaks } : { blockId: ids[ids.length - 1], offset: Infinity };
  restore(root, { anchor: point(place.anchor), focus: point(place.focus) });
}

/** The text of each block a caret can be in. */
export function blockTexts(root: HTMLElement): string[] {
  return ranks(root).map((id) => blockParts(root, id).map((part) => part.textContent ?? '').join(''));
}

/** Where a document that was `before` and is now `after` changed: the end of what is not the same. Null when the text is. */
export function changedAt(before: string[], after: string[]): Place | null {
  const least = Math.min(before.length, after.length);
  let same = 0;
  while (same < least && before[same] === after[same]) same += 1;
  if (same === before.length && same === after.length) return null;

  let tail = 0;
  while (tail < least - same && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail += 1;

  const rank = after.length - 1 - tail;
  let point: RankedPoint;
  if (rank < same) {
    // Only taken away: the caret goes where it was, at the end of what comes before.
    point = same > 0 ? { rank: same - 1, offset: after[same - 1].length } : { rank: 0, offset: 0 };
  } else {
    const now = after[rank];
    const was = before.length - 1 - tail >= same ? before[before.length - 1 - tail] : '';
    let end = 0;
    let start = 0;
    while (start < now.length && start < was.length && now[start] === was[start]) start += 1;
    while (end < Math.min(now.length, was.length) - start && now[now.length - 1 - end] === was[was.length - 1 - end]) end += 1;
    point = { rank, offset: now.length - end };
  }
  return { anchor: point, focus: point };
}

/** Run `mutate`, keeping the caret where the user left it. */
export function preserving<T>(root: HTMLElement, mutate: () => T): T {
  const saved = save(root);
  const result = mutate();
  restore(root, saved);
  return result;
}

/** Place the caret at a character offset inside a block. */
export function setCaret(root: HTMLElement, block: HTMLElement, offset = 0): void {
  restore(root, {
    anchor: { blockId: blockId(block), offset },
    focus: { blockId: blockId(block), offset },
  });
}

export { ID_ATTR, PART_ATTR };
