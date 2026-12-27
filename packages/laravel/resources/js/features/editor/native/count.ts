/**
 * What the status bar and the word count say of the document.
 *
 * A new block or a new line starts a new word; the join of two pages is no
 * character, and a table header repeated at the top of a page counts once.
 */

export interface TextCount {
  words: number;
  characters: number;
  charactersNoSpaces: number;
}

const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, li, td, th, pre, blockquote, figcaption, nav, [data-nk-content]';

function countText(parts: Element[]): TextCount {
  let text = '';
  let characters = 0;
  let spaces = 0;

  for (const part of parts) {
    const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let block: Element | null = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType !== Node.TEXT_NODE) {
        if ((node as Element).tagName === 'BR') text += ' ';
        continue;
      }
      const own = node.parentElement!.closest(BLOCKS);
      if (own !== block) text += ' ';
      block = own;
      const data = (node.nodeValue ?? '').replace(/\u200B/g, '');
      text += data;
      characters += data.length;
      spaces += data.length - data.replace(/\s/g, '').length;
    }
    text += ' ';
  }

  return { words: text.split(/\s+/).filter(Boolean).length, characters, charactersNoSpaces: characters - spaces };
}

/** Only the page bodies count, not the headers, the footers or any other chrome. */
export function countDocument(root: HTMLElement): TextCount {
  const all = countText(Array.from(root.querySelectorAll('[data-nk-content]')));
  const repeated = countText(Array.from(root.querySelectorAll('[data-nk-content] [data-nk-repeat]')));

  return {
    words: all.words - repeated.words,
    characters: all.characters - repeated.characters,
    charactersNoSpaces: all.charactersNoSpaces - repeated.charactersNoSpaces,
  };
}
