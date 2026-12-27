/**
 * What is loaded or pasted, told the editor's way.
 *
 * A saved document says how a paragraph looks in ordinary styles, for any reader. The editor's
 * commands and its stylesheet go by `data-nk-*`: read back here, they find what they wrote.
 */

import { isBlock, tag, wrapLoose } from './dom';
import { ALIGNMENTS, INDENT_STEP_REM, MAX_INDENT, SPACINGS } from './schema';

/** An indent in steps, or 0 when it is not a whole number of them: that one stays as it is. */
export function stepsOf(margin: string): number {
  const [, value, unit] = /^([\d.]+)(rem|em|px|pt)$/.exec(margin.trim()) ?? [];
  if (!value) return 0;
  const rem = Number(value) / ({ rem: 1, em: 1, px: 16, pt: 12 }[unit] ?? 1);
  const steps = rem / INDENT_STEP_REM;
  return Math.abs(steps - Math.round(steps)) < 0.01 && steps <= MAX_INDENT ? Math.round(steps) : 0;
}

function readLook(block: HTMLElement): void {
  const { style } = block;
  const name = tag(block);

  const look = block.getAttribute('data-style');
  if (look) block.setAttribute('data-nk-style', look);
  block.removeAttribute('data-style');

  // A picture starts in the middle: on the left, it says so.
  if ((ALIGNMENTS as readonly string[]).includes(style.textAlign) && (style.textAlign !== 'left' || name === 'figure')) {
    block.setAttribute('data-nk-align', style.textAlign);
    style.removeProperty('text-align');
  }
  const steps = ['li', 'figure', 'td', 'th'].includes(name) ? 0 : stepsOf(style.marginLeft);
  if (steps) {
    block.setAttribute('data-nk-indent', String(steps));
    style.removeProperty('margin-left');
  }
  if (SPACINGS.includes(style.lineHeight)) {
    block.setAttribute('data-nk-spacing', style.lineHeight);
    style.removeProperty('line-height');
  }
  if (!block.getAttribute('style')) block.removeAttribute('style');
}

export function adopt(content: ParentNode & Node): void {
  content.querySelectorAll<HTMLElement>('[style], [data-style]').forEach((element) => {
    if (isBlock(element)) readLook(element);
  });
}

/** A document to lay out: nothing loose between its blocks. */
export function adoptDocument(content: ParentNode & Node): void {
  wrapLoose(content);
  adopt(content);
}
