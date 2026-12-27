/** Lower case without accents, for matching typed text against labels. */
export function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Finds a text as written, whatever its case or as it is: places in its lower case would be off, "İ" being two letters there. */
export function finder(words: string, exact = false): RegExp {
  return new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), exact ? 'gu' : 'giu');
}
