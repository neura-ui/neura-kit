/**
 * Keyboard and clipboard handling.
 *
 * Almost everything here exists because the browser's default contenteditable
 * behaviour is wrong once the document is paginated. Enter at the bottom of a
 * sheet, Backspace at the top of one — left to itself the browser will happily
 * drag a page host into another page host, or delete one outright. So the
 * structural edits are intercepted and performed against the *logical*
 * document, and the flow engine puts the pages right afterwards.
 */

import { adopt } from './adopt';
import {
  blocksInRange,
  closestBlock,
  emptyParagraph,
  isBlock,
  isElement,
  isEmptyBlock,
  isText,
  standsAlone,
  tag,
  topLevelAncestor,
  trimRange,
  wrapLoose,
} from './dom';
import { applyMark, toggleMark } from './marks';
import * as blocks from './blocks';
import * as images from './images';
import * as review from './review';
import { isList, wholeBlocks } from './parts';
import { blockId, blockParts, currentRange, setCaret } from './selection';
import { sanitizeHtml, sanitizeRegion, textToFragment, isSafeUrl } from './sanitize';
import type { BlockName } from './schema';

export interface InputContext {
  root: HTMLElement;
  /** Called after a structural edit so the host can reflow and record history. */
  changed(kind?: 'typing' | 'command'): void;
  /** Ask the host to prompt for a link target. */
  promptLink(): void;
  undo(): void;
  redo(): void;
  /**
   * In Suggesting mode, who is suggesting: a new paragraph or two joined
   * become suggestions instead of happening at once.
   */
  suggesting?: { author: string } | null;
}

/** What the pages hold, from the first to the last: their headers and footers are not the document's. */
function documentRange(root: HTMLElement): Range | null {
  const bodies = root.querySelectorAll<HTMLElement>('[data-nk-page] > [data-nk-content]');
  const last = bodies[bodies.length - 1];
  if (!last) return null;
  const range = root.ownerDocument!.createRange();
  range.setStart(bodies[0], 0);
  range.setEnd(last, last.childNodes.length);
  return range;
}

/** Selects the document. The browser's own "Select all" takes the page hosts too, which an edit then empties. */
export function selectDocument(root: HTMLElement): void {
  const range = documentRange(root);
  if (!range) return;
  const selection = root.ownerDocument!.defaultView?.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/**
 * A selection left outside the document, on a page itself, its header or its footer, is brought back:
 * a caret to the nearest text, a longer one to the whole document. What is typed out there is in no
 * document. Focusing the editor with Tab, a press on a header and the browser's own menu all do it.
 * So is a caret between two blocks or in a rule, where a key would act on the page.
 */
export function bringInside(root: HTMLElement, range: Range): void {
  const element = (node: Node): Element | null => (node.nodeType === 1 ? (node as Element) : node.parentElement);
  const stray = (node: Node): boolean => {
    const el = element(node);
    return el === root || Boolean(el?.matches('[data-nk-page]') || el?.closest('[data-nk-header], [data-nk-footer]')) || (range.collapsed && !closestBlock(node, root) && !el?.closest('[contenteditable="false"]'));
  };
  if (!stray(range.startContainer) || !stray(range.endContainer)) return;
  if (!range.collapsed) {
    selectDocument(root);
    return;
  }

  const page = element(range.startContainer)?.closest('[data-nk-page]') ?? root;
  const body = page.querySelector<HTMLElement>('[data-nk-content]');
  if (!body) return;
  const inside = root.ownerDocument!.createRange();
  inside.selectNodeContents(body);
  const texts = blocksInRange(inside, root).filter((block) => !block.closest('nav, [contenteditable="false"]'));
  // The text that follows on the page, or else the end of its last.
  const next = texts.find((block) => range.comparePoint(block, 0) >= 0);
  const block = next ?? texts[texts.length - 1];
  if (block) setCaret(root, block, next ? 0 : (block.textContent ?? '').length);
}

/** Whether a selection leaves nothing of the document out. One within a block is that block's own. */
export function isWholeDocument(root: HTMLElement, range: Range): boolean {
  const whole = range.collapsed ? null : documentRange(root);
  if (!whole) return false;
  const block = closestBlock(range.startContainer, root);
  if (block && block === closestBlock(range.endContainer, root)) return false;

  const holds = (rest: Range): boolean => {
    const copy = rest.cloneContents();
    return Boolean(copy.textContent?.replace(/\u200b/g, '').trim() || copy.querySelector('img, hr, table, nav, [data-chip], [data-math]'));
  };
  if (range.compareBoundaryPoints(Range.START_TO_START, whole) > 0) {
    const before = whole.cloneRange();
    before.setEnd(range.startContainer, range.startOffset);
    if (holds(before)) return false;
  }
  if (range.compareBoundaryPoints(Range.END_TO_END, whole) < 0) {
    const after = whole.cloneRange();
    after.setStart(range.endContainer, range.endOffset);
    if (holds(after)) return false;
  }
  return true;
}

/** The document gone, one empty paragraph is left with the caret in it; the pages keep their headers and footers. */
export function clearDocument(root: HTMLElement): void {
  const bodies = Array.from(root.querySelectorAll<HTMLElement>('[data-nk-page] > [data-nk-content]'));
  if (!bodies.length) return;
  bodies.forEach((body) => body.replaceChildren());
  const paragraph = emptyParagraph(root.ownerDocument!);
  bodies[0].appendChild(paragraph);
  setCaret(root, paragraph, 0);
}

/** The leaf block before `block` in document order, across page hosts. */
function previousBlock(block: HTMLElement, root: HTMLElement): HTMLElement | null {
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => (isBlock(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });

  let previous: HTMLElement | null = null;
  let node = walker.nextNode();
  while (node) {
    if (node === block) return previous;
    previous = node as HTMLElement;
    node = walker.nextNode();
  }
  return null;
}

/** The leaf block after `block` in document order, across page hosts. */
function nextBlock(block: HTMLElement, root: HTMLElement): HTMLElement | null {
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => (isBlock(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });

  let found = false;
  let node = walker.nextNode();
  while (node) {
    if (found) return node as HTMLElement;
    if (node === block) found = true;
    node = walker.nextNode();
  }
  return null;
}

/** Character offset of the caret inside its block. */
function offsetInBlock(block: HTMLElement, range: Range): number {
  const probe = block.ownerDocument!.createRange();
  probe.selectNodeContents(block);
  try {
    probe.setEnd(range.startContainer, range.startOffset);
  } catch {
    return 0;
  }
  return probe.toString().length;
}

/** How much text a block holds before the list nested in it, if any. */
function ownLength(block: HTMLElement): number {
  let length = 0;
  for (const child of Array.from(block.childNodes)) {
    if (isList(child)) break;
    length += (child.textContent ?? '').length;
  }
  return length;
}

const cellOf = (node: Node | null): HTMLElement | null =>
  (isElement(node) ? node : (node?.parentElement ?? null))?.closest<HTMLElement>('td, th') ?? null;

/** Leave a break in a block that holds nothing any more, so a caret can sit in it. */
function keepOpen(block: HTMLElement): void {
  if (isEmptyBlock(block) && !block.querySelector('br, [data-chip], [data-math], [data-footnote], ul, ol')) {
    block.replaceChildren(block.ownerDocument!.createElement('br'));
  }
}

/** Remove a block along with any container it just emptied. */
function removeBlock(block: HTMLElement): void {
  const parent = block.parentElement;
  block.remove();

  if (parent && ['ul', 'ol', 'tbody', 'table'].includes(tag(parent)) && !parent.firstElementChild) {
    removeBlock(parent);
  }
}

/**
 * Move what a block holds to the end of another one's text, and remove it. A list nested in it
 * stays a list: under the item it joins, or after the paragraph.
 */
function joinInto(target: HTMLElement, source: HTMLElement): void {
  if (!(target.textContent ?? '').length) target.querySelector(':scope > br:only-child')?.remove();
  const nested = Array.from(target.children).find(isList) ?? null;
  const lists: Element[] = [];
  for (const child of Array.from(source.childNodes)) {
    if (isList(child)) lists.push(child as Element);
    else if (tag(child) === 'br' && !child.nextSibling) child.parentNode!.removeChild(child);
    else target.insertBefore(child, nested);
  }
  if (tag(target) === 'li') target.append(...lists);
  else target.after(...lists);
  removeBlock(source);
  target.normalize();
  keepOpen(target);
}

/** The part of a range that lies in an element, or null when none does. */
function within(range: Range, element: Element): Range | null {
  if (!range.intersectsNode(element)) return null;
  const inside = element.ownerDocument.createRange();
  inside.selectNodeContents(element);
  if (range.compareBoundaryPoints(Range.START_TO_START, inside) > 0) inside.setStart(range.startContainer, range.startOffset);
  if (range.compareBoundaryPoints(Range.END_TO_END, inside) < 0) inside.setEnd(range.endContainer, range.endOffset);
  return inside;
}

/** Whether a selection goes from one block to another, or takes in what no block holds. */
export function spansBlocks(root: HTMLElement, range: Range): boolean {
  if (range.collapsed) return false;
  const block = closestBlock(range.startContainer, root);
  return !block || block !== closestBlock(range.endContainer, root);
}

/**
 * Take out what a selection over several blocks holds, and join what is left of the first and the
 * last. Page by page, so no header or footer goes with it; and a table keeps its cells, of which
 * only the text goes, unless all of it is selected from outside.
 */
function deleteAcross(root: HTMLElement, range: Range): void {
  const doc = root.ownerDocument!;
  trimRange(range, root);
  const first = closestBlock(range.startContainer, root);
  const last = closestBlock(range.endContainer, root);
  const offset = first ? offsetInBlock(first, range) : 0;
  [first, last].forEach((block) => block && blockId(block));
  const bodies = Array.from(root.querySelectorAll<HTMLElement>('[data-nk-content]'));
  const startCell = cellOf(range.startContainer);
  const endCell = cellOf(range.endContainer);

  if (startCell === endCell) {
    for (const body of startCell ? [startCell] : bodies) within(range, body)?.deleteContents();
    if (first?.isConnected && last?.isConnected && first !== last && tag(first) !== 'figure' && tag(last) !== 'figure') {
      // Nothing left of the first: the last keeps its own look.
      if (!startCell && offset === 0 && !ownLength(first) && ownLength(last) && !Array.from(first.children).some(isList)) {
        removeBlock(first);
        setCaret(root, last, 0);
        return;
      }
      joinInto(first, last);
    }
  } else {
    // From a table, into one, or from one to another: the cells stay.
    const tableOf = (cell: HTMLElement | null): HTMLElement[] => {
      const table = cell && (topLevelAncestor(cell, cell.closest<HTMLElement>('[data-nk-content]')!) as HTMLElement);
      const id = table?.getAttribute('data-nk-id');
      return table ? (id ? blockParts(root, id) : [table]) : [];
    };
    const from = tableOf(startCell);
    const to = tableOf(endCell);
    const between = doc.createRange();
    between.setStart(range.startContainer, range.startOffset);
    between.setEnd(range.endContainer, range.endOffset);
    if (from.length) between.setStartAfter(from[from.length - 1]);
    if (to.length) between.setEndBefore(to[0]);
    for (const table of new Set([...from, ...to])) {
      for (const cell of Array.from(table.querySelectorAll<HTMLElement>('td, th'))) {
        if (cell.querySelector('table')) continue;
        within(range, cell)?.deleteContents();
        keepOpen(cell);
      }
    }
    if (from[0] !== to[0] && !between.collapsed) for (const body of bodies) within(between, body)?.deleteContents();
  }

  for (const block of [first, last]) if (block?.isConnected) keepOpen(block);
  const caret = first?.isConnected ? first : last?.isConnected ? last : null;
  if (caret) setCaret(root, caret, caret === first ? offset : 0);
  else {
    // The selection held all of its blocks.
    const body = bodies.find((one) => one.isConnected);
    if (body && !body.firstElementChild) body.appendChild(emptyParagraph(doc));
    const at = currentRange(root);
    if (at) {
      at.collapse(true);
      bringInside(root, at);
    }
  }
}

function collapsedAt(range: Range, start: boolean): Range {
  const point = range.cloneRange();
  point.collapse(start);
  return point;
}

/**
 * Take the selection out — or, while suggesting, suggest it — and return where the caret is left.
 * What replaces it is the caller's, which tells the change once both are done.
 */
export function deleteSelection(context: InputContext, range: Range, direction: 'backward' | 'forward' = 'forward'): Range {
  const { root } = context;
  if (range.collapsed) return range;
  if (spansBlocks(root, range)) range = wholeBlocks(root, range);

  if (context.suggesting) {
    const caret = review.suggestDeletion(root, range, context.suggesting.author, direction);
    return caret ?? collapsedAt(range, true);
  }
  if (isWholeDocument(root, range)) clearDocument(root);
  else if (spansBlocks(root, range)) deleteAcross(root, range);
  else {
    const block = closestBlock(range.startContainer, root);
    range.deleteContents();
    if (block) keepOpen(block);
    if (block && !(block.textContent ?? '').length) setCaret(root, block, 0);
    return block && !(block.textContent ?? '').length ? (currentRange(root) ?? range) : range;
  }
  return currentRange(root) ?? range;
}

/** Split the block at the caret, returning the new block that follows it. */
function splitBlockAtCaret(root: HTMLElement, range: Range): HTMLElement | null {
  const block = closestBlock(range.startContainer, root);
  if (!block || !block.parentElement) return null;

  const doc = root.ownerDocument!;
  const atEnd = offsetInBlock(block, range) >= (block.textContent ?? '').length;

  const tail = doc.createRange();
  tail.setStart(range.startContainer, range.startOffset);
  tail.setEnd(block, block.childNodes.length);
  const rest = tail.extractContents();

  const next = block.cloneNode(false) as HTMLElement;
  next.removeAttribute('data-nk-id');
  next.removeAttribute('data-nk-part');
  // A suggested join or new paragraph belongs to where the block started, not to its new half.
  next.removeAttribute('data-suggest-join');
  next.removeAttribute('data-suggest-split');
  // A new checklist item starts unticked.
  if (next.hasAttribute('data-checked')) next.setAttribute('data-checked', 'false');
  next.appendChild(rest);

  if (!next.textContent?.length && !next.querySelector('img, br')) {
    next.appendChild(doc.createElement('br'));
  }
  if (!block.textContent?.length && !block.querySelector('img, br')) {
    block.appendChild(doc.createElement('br'));
  }

  block.parentElement.insertBefore(next, block.nextSibling);
  blockId(next);

  // Enter at the end of a heading starts ordinary text, as in Docs.
  const style = blocks.blockNameOf(next);
  if (atEnd && style && style !== 'paragraph' && tag(next) !== 'li') {
    const paragraph = emptyParagraph(doc);
    paragraph.setAttribute('data-nk-id', next.getAttribute('data-nk-id')!);
    next.replaceWith(paragraph);
    return paragraph;
  }

  return next;
}

/** A new paragraph at the caret, as Enter makes one (voice typing's "new paragraph"). */
export function breakParagraph(root: HTMLElement, range: Range): void {
  const next = splitBlockAtCaret(root, range);
  if (next) setCaret(root, next, 0);
}

/** Enter: split the block, or lift out of an empty list item. */
function handleEnter(context: InputContext, selected: Range): boolean {
  const { root } = context;
  const range = wholeBlocks(root, deleteSelection(context, selected));
  const block = closestBlock(range.startContainer, root);
  if (!block) return false;

  // A cell is one block of its own: Enter starts a new line in it rather than
  // splitting it into two cells side by side.
  if (tag(block) === 'td' || tag(block) === 'th') {
    insertLineBreak(range);
    context.changed();
    return true;
  }

  // Enter in a caption, or beside an image, starts a paragraph below the figure.
  const figure = block.closest('figure');
  if (figure && figure.querySelector('img')) {
    setCaret(root, images.paragraphAfter(figure as HTMLElement), 0);
    context.changed();
    return true;
  }

  // Enter on an empty list item leaves the list instead of adding a bullet.
  if (tag(block) === 'li' && isEmptyBlock(block)) {
    blocks.outdent(root, range);
    context.changed();
    return true;
  }

  const next = splitBlockAtCaret(root, range);
  if (!next) return false;
  if (context.suggesting) review.suggestSplit(next, context.suggesting.author);

  setCaret(root, next, 0);
  context.changed();
  return true;
}

/** A `<br>` at the caret, with the second one a line needs when it ends the block. */
export function insertLineBreak(range: Range): void {
  const doc = range.startContainer.ownerDocument!;
  const lineBreak = doc.createElement('br');
  range.insertNode(lineBreak);

  const block = lineBreak.parentElement;
  let after = lineBreak.nextSibling;
  while (after && after.nodeType === Node.TEXT_NODE && !after.nodeValue) after = after.nextSibling;
  if (!after && block) block.appendChild(doc.createElement('br'));

  const caret = doc.createRange();
  caret.setStartAfter(lineBreak);
  caret.collapse(true);
  const selection = doc.defaultView?.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(caret);
}

/** What comes right before (-1) or after (1) a block of the document itself, on the page beside too. */
function besideOf(block: HTMLElement, step: -1 | 1): Element | null {
  const body = block.parentElement;
  if (!body?.matches('[data-nk-content]')) return null;
  const sibling = step < 0 ? block.previousElementSibling : block.nextElementSibling;
  if (sibling) return sibling;
  const page = body.closest('[data-nk-page]');
  const beside = (step < 0 ? page?.previousElementSibling : page?.nextElementSibling)?.querySelector('[data-nk-content]');
  return (step < 0 ? beside?.lastElementChild : beside?.firstElementChild) ?? null;
}

/** Take out the letter before (-1) or after (1) an offset of a block. */
function deleteLetter(context: InputContext, block: HTMLElement, offset: number, step: -1 | 1): boolean {
  const { root } = context;
  const text = block.textContent ?? '';
  // What is seen as one letter may be several characters: an accent, an emoji.
  const letters = Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text));
  const letter = letters.find(({ index, segment }) => (step < 0 ? index + segment.length >= offset : index + segment.length > offset));
  if (!letter) return true;

  setCaret(root, block, step < 0 ? letter.index : offset);
  const start = currentRange(root);
  setCaret(root, block, step < 0 ? offset : letter.index + letter.segment.length);
  const end = currentRange(root);
  if (!start || !end) return true;
  start.setEnd(end.endContainer, end.endOffset);
  const caret = deleteSelection(context, start, step < 0 ? 'backward' : 'forward');
  if (!context.suggesting) setCaret(root, block, step < 0 ? letter.index : offset);
  else caret.collapse(true);
  context.changed();
  return true;
}

/** Backspace at the very start of a block merges it into the previous one. */
function handleBackspaceAtStart(context: InputContext, caret: Range): boolean {
  const { root } = context;
  const range = wholeBlocks(root, caret);
  const block = closestBlock(range.startContainer, root);
  if (!block) return false;

  // Only the start of what a page cut off it: the letter before goes, on the page before.
  const at = offsetInBlock(block, range);
  if (at > 0) return deleteLetter(context, block, at, -1);

  // The start of a cell is as far as it goes.
  if (tag(block) === 'td' || tag(block) === 'th') return true;

  // An indented or listed block first steps back out, like Docs.
  if (tag(block) === 'li' || blocks.indentOf(block) > 0) {
    blocks.outdent(root, range);
    context.changed();
    return true;
  }

  // A rule, table or image sitting directly above is deleted rather than
  // merged into — there is nothing to merge text with.
  const sibling = besideOf(block, -1);
  // At the top of a page a break started, Backspace takes the break away.
  if (sibling && sibling.hasAttribute('data-nk-break')) {
    sibling.remove();
    context.changed();
    return true;
  }
  if (sibling && ['hr', 'table', 'figure', 'nav'].includes(tag(sibling))) {
    removeBlock(sibling as HTMLElement);
    context.changed();
    return true;
  }

  const previous = previousBlock(block, root);
  // A cell is never joined to another, nor what follows a table to its last one.
  if (cellOf(block) !== cellOf(previous)) return true;
  if (!previous) {
    // Start of the document: only reset the style.
    if (blocks.blockNameOf(block) !== 'paragraph') {
      blocks.setBlockType(root, range, 'paragraph');
      context.changed();
      return true;
    }
    return true; // swallow, nothing before to merge with
  }

  const previousLength = ownLength(previous);

  if (tag(previous) === 'figure') {
    removeBlock(previous);
    context.changed();
    return true;
  }

  // Suggesting: the two paragraphs are marked to be joined, the caret goes up.
  if (context.suggesting) {
    const joined = review.suggestJoin(root, block, context.suggesting.author);
    setCaret(root, previous, joined ? previousLength : ownLength(previous));
    context.changed();
    return true;
  }

  joinInto(previous, block);
  setCaret(root, previous, previousLength);
  context.changed();
  return true;
}

/** Delete at the very end of a block pulls the next block up into it. */
function handleDeleteAtEnd(context: InputContext, caret: Range): boolean {
  const { root } = context;
  const range = wholeBlocks(root, caret);
  const block = closestBlock(range.startContainer, root);
  if (!block) return false;

  const offset = ownLength(block);
  // Only the end of what a page cut: the letter after goes, on the next page.
  const at = offsetInBlock(block, range);
  if (at < offset) return deleteLetter(context, block, at, 1);

  // What comes right after with no text to join: a rule, a break, an image, a table.
  const beside = besideOf(block, 1);
  if (beside && (beside.hasAttribute('data-nk-break') || ['hr', 'figure', 'table', 'nav'].includes(tag(beside)))) {
    removeBlock(beside as HTMLElement);
    context.changed();
    return true;
  }

  const next = nextBlock(block, root);
  if (!next || cellOf(next) !== cellOf(block)) return true;

  if (tag(next) === 'figure') {
    removeBlock(next);
    context.changed();
    return true;
  }

  if (context.suggesting) {
    review.suggestJoin(root, next, context.suggesting.author);
    setCaret(root, block, offset);
    context.changed();
    return true;
  }

  joinInto(block, next);
  setCaret(root, block, offset);
  context.changed();
  return true;
}

/** Markdown-style shortcuts fired by the space key at the start of a block. */
const AUTOFORMAT: Array<{ pattern: RegExp; apply: (root: HTMLElement, range: Range) => void }> = [
  { pattern: /^#$/, apply: (r, g) => blocks.setBlockType(r, g, 'heading1') },
  { pattern: /^##$/, apply: (r, g) => blocks.setBlockType(r, g, 'heading2') },
  { pattern: /^###$/, apply: (r, g) => blocks.setBlockType(r, g, 'heading3') },
  { pattern: /^####$/, apply: (r, g) => blocks.setBlockType(r, g, 'heading4') },
  { pattern: /^>$/, apply: (r, g) => blocks.setBlockType(r, g, 'blockquote') },
  { pattern: /^[-*+]$/, apply: (r, g) => blocks.toggleList(r, g, 'ul') },
  { pattern: /^1\.$/, apply: (r, g) => blocks.toggleList(r, g, 'ol') },
  { pattern: /^\[\s?\]$/, apply: (r, g) => blocks.toggleChecklist(r, g) },
  { pattern: /^\[[xX]\]$/, apply: (r, g) => blocks.toggleChecklist(r, g, true) },
];

function tryAutoformat(context: InputContext, range: Range): boolean {
  const { root } = context;
  const block = closestBlock(range.startContainer, root);
  if (!block || tag(block) === 'li' || tag(block) === 'pre' || Number(block.getAttribute('data-nk-part') ?? 0) > 0) return false;

  const offset = offsetInBlock(block, range);
  const prefix = (block.textContent ?? '').slice(0, offset);

  const rule = AUTOFORMAT.find((entry) => entry.pattern.test(prefix));
  if (!rule) return false;

  // Drop the marker characters, then apply the style. The block is another element after it, with the same id.
  const doc = root.ownerDocument!;
  range = wholeBlocks(root, range);
  const id = blockId(block);
  const cut = doc.createRange();
  cut.setStart(block, 0);
  cut.setEnd(range.startContainer, range.startOffset);
  cut.deleteContents();

  keepOpen(block);
  setCaret(root, block, 0);
  rule.apply(root, currentRange(root) ?? range);
  const styled = blockParts(root, id)[0];
  if (styled) setCaret(root, styled, 0);
  context.changed();
  return true;
}

const isMod = (event: KeyboardEvent): boolean => event.metaKey || event.ctrlKey;

const HEADING_KEYS: Record<string, BlockName> = {
  '0': 'paragraph',
  '1': 'heading1',
  '2': 'heading2',
  '3': 'heading3',
  '4': 'heading4',
};

/** Central keydown handler. Returns true when the event was consumed. */
export function handleKeydown(event: KeyboardEvent, context: InputContext): boolean {
  const { root } = context;
  let range = currentRange(root);
  if (!range) return false;
  if (range.collapsed && !closestBlock(range.startContainer, root)) {
    bringInside(root, range);
    range = currentRange(root) ?? range;
  }

  // ---- shortcuts -------------------------------------------------------
  if (isMod(event)) {
    const key = event.key.toLowerCase();

    if (key === 'a' && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      selectDocument(root);
      return true;
    }
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      context.undo();
      return true;
    }
    if ((key === 'z' && event.shiftKey) || key === 'y') {
      event.preventDefault();
      context.redo();
      return true;
    }
    if (key === 'b' || key === 'i' || key === 'u') {
      event.preventDefault();
      const mark = key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline';
      if (context.suggesting && !range.collapsed) {
        review.suggestFormat(root, range, mark, false, () => toggleMark(root, range, mark), context.suggesting.author);
      } else {
        toggleMark(root, range, mark);
      }
      context.changed();
      return true;
    }
    if (key === 'k') {
      event.preventDefault();
      context.promptLink();
      return true;
    }
    if (key === '\\') {
      event.preventDefault();
      blocks.clearBlockFormatting(root, range);
      context.changed();
      return true;
    }
    if (event.altKey && HEADING_KEYS[event.key]) {
      event.preventDefault();
      const apply = () => blocks.setBlockType(root, range, HEADING_KEYS[event.key]);
      if (context.suggesting) review.suggestStyle(root, blocksInRange(range, root), apply, context.suggesting.author);
      else apply();
      context.changed();
      return true;
    }
    if (event.shiftKey && (key === '9' || event.code === 'Digit9')) {
      event.preventDefault();
      blocks.toggleChecklist(root, range);
      context.changed();
      return true;
    }
    if (event.shiftKey && (key === '7' || key === '8')) {
      event.preventDefault();
      blocks.toggleList(root, range, key === '7' ? 'ol' : 'ul');
      context.changed();
      return true;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      blocks.insertPageBreak(root, range);
      context.changed();
      return true;
    }
  }

  // ---- structural keys -------------------------------------------------
  if (event.key === 'Enter' && !event.shiftKey && !isMod(event)) {
    event.preventDefault();
    return handleEnter(context, range);
  }

  if (event.key === 'Tab') {
    event.preventDefault();

    // Inside a table, Tab walks the cells — and adds a row when it runs off the
    // end — rather than indenting the cell's contents.
    if (blocks.moveToAdjacentCell(root, range, !event.shiftKey)) {
      context.changed();
      return true;
    }

    const apply = () => (event.shiftKey ? blocks.outdent(root, range) : blocks.indent(root, range));
    // A paragraph's indent is part of its look; list items change level, which applies at once.
    const touched = blocksInRange(range, root);
    if (context.suggesting && touched.every((block) => tag(block) !== 'li')) review.suggestStyle(root, touched, apply, context.suggesting.author);
    else apply();
    context.changed();
    return true;
  }

  if ((event.key === 'Backspace' || event.key === 'Delete') && !range.collapsed) {
    // Within one block the browser does it.
    if (!spansBlocks(root, range) && !isWholeDocument(root, range)) return false;
    event.preventDefault();
    deleteSelection(context, range, event.key === 'Delete' ? 'forward' : 'backward');
    context.changed();
    return true;
  }

  if (event.key === 'Backspace') {
    const block = closestBlock(range.startContainer, root);
    if (block && offsetInBlock(block, range) === 0) {
      event.preventDefault();
      return handleBackspaceAtStart(context, range);
    }
    return false;
  }

  if (event.key === 'Delete') {
    const block = closestBlock(range.startContainer, root);
    if (block && offsetInBlock(block, range) === ownLength(block)) {
      event.preventDefault();
      return handleDeleteAtEnd(context, range);
    }
    return false;
  }

  if (event.key === ' ' && range.collapsed) {
    if (tryAutoformat(context, range)) {
      event.preventDefault();
      return true;
    }
  }

  return false;
}

/** Paste: prefer HTML, sanitize it, fall back to plain text. */
export function handlePaste(event: ClipboardEvent, context: InputContext): void {
  event.preventDefault();

  const { root } = context;
  const range = currentRange(root);
  if (!range) return;

  const data = event.clipboardData;
  if (!data) return;

  const html = data.getData('text/html');
  const text = data.getData('text/plain');

  // A bare URL over a few words becomes a link on them, as users expect; on its own, one that reads as it is.
  const address = !html && /^https?:\/\/\S+$/i.test(text.trim()) && isSafeUrl(text) ? text.trim() : '';
  if (address && !range.collapsed && !spansBlocks(root, range)) {
    applyMark(root, range, 'link', address);
    context.changed();
    return;
  }

  const target = deleteSelection(context, range);
  const fragment = html ? sanitizeHtml(html) : textToFragment(text);
  if (address) {
    const link = root.ownerDocument!.createElement('a');
    link.setAttribute('href', address);
    link.setAttribute('rel', 'noopener noreferrer nofollow');
    link.append(...Array.from(fragment.firstElementChild!.childNodes));
    fragment.replaceChildren(link);
  }
  // Comment threads stay with their own document.
  fragment.querySelectorAll('aside[data-comments]').forEach((aside) => aside.remove());
  insertFragment(context, target, fragment);
}

/**
 * Text dropped on the document, cleaned as a paste is: the browser would put it in
 * as it comes, and what Alpine reads in it would run. `place` says where it lands: a note takes text only, a
 * header or a footer (outside the document's blocks) keeps its own fields.
 */
export function handleDrop(event: InputEvent, context: InputContext, place: 'body' | 'region' | 'note'): void {
  event.preventDefault();

  const { root } = context;
  const doc = root.ownerDocument!;
  const target = event.getTargetRanges?.()[0];
  const range = target ? doc.createRange() : currentRange(root);
  if (target && range) {
    range.setStart(target.startContainer, target.startOffset);
    range.setEnd(target.endContainer, target.endOffset);
  }
  if (!range || !root.contains(range.commonAncestorContainer)) return;

  const html = event.dataTransfer?.getData('text/html') ?? '';
  const text = event.dataTransfer?.getData('text/plain') || event.data || '';
  range.deleteContents();

  if (place === 'body') {
    const fragment = html ? sanitizeHtml(html) : textToFragment(text);
    fragment.querySelectorAll('aside[data-comments]').forEach((aside) => aside.remove());
    insertFragment(context, range, fragment);
    return;
  }

  let fragment = doc.createDocumentFragment();
  if (html && place === 'region') fragment = doc.createRange().createContextualFragment(sanitizeRegion(html).replace(/<!--(Start|End)Fragment-->/g, ''));
  else fragment.append(text.replace(/\s+/g, ' '));
  range.insertNode(fragment);
  range.collapse(false);
  const selection = doc.defaultView?.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** The last block of what was put in that a caret can go on writing in, or null after a rule, an image or a table. */
function lastText(element: HTMLElement): HTMLElement | null {
  if (isList(element)) {
    const items = element.querySelectorAll<HTMLElement>('li');
    return items[items.length - 1] ?? null;
  }
  return isBlock(element) && tag(element) !== 'figure' ? element : null;
}

/** What is pasted as lines of text: where only text goes, a cell, a caption or a code block. */
function linesOf(pieces: HTMLElement[]): Node[][] {
  return pieces.flatMap((piece) =>
    isList(piece)
      ? Array.from(piece.querySelectorAll('li'), (item) => Array.from(item.childNodes).filter((node) => !isList(node)))
      : [Array.from(piece.childNodes)]
  );
}

/** Put nodes at a caret and leave it after them. */
function insertInline(root: HTMLElement, range: Range, nodes: Node[]): void {
  const doc = root.ownerDocument!;
  const block = closestBlock(range.startContainer, root);
  // A line kept open by a break alone gives way to its text.
  if (block && nodes.length && !(block.textContent ?? '').length) {
    const hold = block.querySelector(':scope > br:only-child');
    if (hold) {
      range.setStartBefore(hold);
      range.collapse(true);
      hold.remove();
    }
  }
  const last = nodes[nodes.length - 1];
  const content = doc.createDocumentFragment();
  content.append(...nodes);
  range.insertNode(content);
  if (!last) return;

  const after = doc.createRange();
  if (isText(last)) after.setStart(last, last.length);
  else after.setStartAfter(last);
  after.collapse(true);
  const selection = doc.defaultView?.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(after);
}

/**
 * Insert cleaned content at the caret.
 *
 * Text goes in the line, and so does a single paragraph. Of several blocks, the first carries on
 * the line the caret is in and the last takes what followed it. In a list they are items; in a
 * cell, a caption or a code block, lines; and a table, an image or a rule goes after those.
 */
export function insertFragment(
  context: InputContext,
  range: Range,
  fragment: DocumentFragment
): void {
  const { root } = context;
  const doc = root.ownerDocument!;
  range = wholeBlocks(root, range);

  if (!closestBlock(range.startContainer, root)) {
    bringInside(root, collapsedAt(range, true));
    range = currentRange(root) ?? range;
  }
  let block = closestBlock(range.startContainer, root);
  if (!block) return;
  if (tag(block) === 'figure') {
    block = images.paragraphAfter(block);
    setCaret(root, block, 0);
    range = currentRange(root) ?? range;
  }

  // The line ends the clipboard puts around what was copied are not part of it.
  for (const edge of ['firstChild', 'lastChild'] as const) {
    while (isText(fragment[edge]) && /^\s*[\r\n]\s*$/.test(fragment[edge]!.nodeValue ?? '')) fragment[edge]!.remove();
  }

  const empty = isEmptyBlock(block) && !block.querySelector('[data-chip], [data-math], [data-footnote]');
  if (!Array.from(fragment.childNodes).some((node) => standsAlone(node) || tag(node) === 'li')) {
    insertInline(root, range, Array.from(fragment.childNodes));
    context.changed();
    return;
  }

  wrapLoose(fragment);
  adopt(fragment);
  const pieces = Array.from(fragment.children) as HTMLElement[];
  const isTextPiece = (piece: HTMLElement): boolean => isBlock(piece) && tag(piece) !== 'figure';

  if (pieces.length === 1 && isTextPiece(pieces[0]) && (!empty || tag(pieces[0]) === 'p')) {
    insertInline(root, range, Array.from(pieces[0].childNodes).filter((node) => !(tag(node) === 'br' && !node.nextSibling)));
    context.changed();
    return;
  }

  const inCell = cellOf(block) !== null;
  const object = (piece: HTMLElement): boolean => !isTextPiece(piece) && !isList(piece);
  const apart = inCell || !block.parentElement?.matches('[data-nk-content]') || tag(block) === 'pre' ? pieces.filter(object) : [];
  const flowing = pieces.filter((piece) => !apart.includes(piece));
  const container = block.closest<HTMLElement>('[data-nk-content]');
  const outside = container && topLevelAncestor(block, container);

  if (['td', 'th', 'figcaption', 'pre'].includes(tag(block))) {
    const name = tag(block);
    const nodes = linesOf(flowing).flatMap((line, index) => {
      const content: Node[] = name === 'pre' || name === 'figcaption' ? [doc.createTextNode(line.map((node) => node.textContent ?? '').join(''))] : line;
      if (!index) return content;
      return [name === 'pre' ? doc.createTextNode('\n') : name === 'figcaption' ? doc.createTextNode(' ') : doc.createElement('br'), ...content];
    });
    insertInline(root, range, nodes);
  } else if (flowing.length) {
    const list = tag(block) === 'li';
    const items = list
      ? flowing.flatMap((piece) => {
          if (isList(piece)) return Array.from(piece.children) as HTMLElement[];
          const item = doc.createElement('li');
          item.append(...Array.from(piece.childNodes));
          return [item];
        })
      : flowing;
    // Among tasks they are tasks to do, and no box is left among others.
    if (list) {
      for (const item of items) {
        if (block.hasAttribute('data-checked') && !item.hasAttribute('data-checked')) item.setAttribute('data-checked', 'false');
        else if (!block.hasAttribute('data-checked')) item.removeAttribute('data-checked');
      }
    }

    const tail = splitBlockAtCaret(root, range)!;
    // The first carries on the line, unless there is none to carry on.
    if (!isEmptyBlock(block) && isTextPiece(items[0]) && ['p', 'li'].includes(tag(items[0]))) {
      const first = items.shift()!;
      const nested = Array.from(first.children).filter(isList);
      nested.forEach((one) => one.remove());
      block.append(...Array.from(first.childNodes));
      block.append(...nested);
      block.normalize();
    }
    tail.before(...items);
    items.forEach(blockId);

    const last = items.length ? lastText(items[items.length - 1]) : block;
    if (last && (isEmptyBlock(tail) || ['p', 'li'].includes(tag(last)))) {
      const end = ownLength(last);
      joinInto(last, tail);
      setCaret(root, last, end);
    } else {
      setCaret(root, tail, 0);
    }
    if (items.length && isEmptyBlock(block) && !block.querySelector('ul, ol')) removeBlock(block);
  }

  // What the line cannot hold goes after the list or the table it is in, and writing goes on below.
  if (apart.length && outside) {
    outside.after(...apart);
    apart.forEach(blockId);
    let below = apart[apart.length - 1].nextElementSibling as HTMLElement | null;
    if (!below || !isTextPiece(below)) {
      below = emptyParagraph(doc);
      apart[apart.length - 1].after(below);
    }
    setCaret(root, below, 0);
  }
  context.changed();
}
