export type ColValue = number | string | null | undefined;

export interface ColPlace {
  span?: ColValue;
  start?: ColValue;
  end?: ColValue;
  sm?: ColValue;
  md?: ColValue;
  lg?: ColValue;
  xl?: ColValue;
  '2xl'?: ColValue;
  rowSpan?: ColValue;
  rowStart?: ColValue;
  rowEnd?: ColValue;
}

/** A whole number as PHP reads one, or null. */
const whole = (value: ColValue): number | null => {
  const number = typeof value === 'number' ? value : /^\s*[+-]?\d/.test(value ?? '') ? Number.parseInt(value as string, 10) : Number.NaN;

  return Number.isFinite(number) ? Math.trunc(number) : null;
};

const across = (value: ColValue): string | null => {
  if (value === 'full') return '1 / -1';
  const count = whole(value);

  return count === null ? null : `span ${count} / span ${count}`;
};

/** A line of the grid: its number, or the last one. */
const line = (value: ColValue, last = false): string | null => {
  if (last && (value === 'full' || value === 'rest')) return '-1';
  const place = whole(value);

  return place === null ? null : String(place);
};

/**
 * Where a <neura::col> sits, as the variables `.col-dynamic` reads (resources/css/app.css).
 * The Blade view writes the same ones; the React and Vue components call this.
 */
export function colVariables(place: ColPlace): Record<string, string> {
  const entries: Array<[string, string | null]> = [
    ['--col-span', across(place.span)],
    ['--col-span-sm', across(place.sm)],
    ['--col-span-md', across(place.md)],
    ['--col-span-lg', across(place.lg)],
    ['--col-span-xl', across(place.xl)],
    ['--col-span-2xl', across(place['2xl'])],
    ['--col-start', line(place.start)],
    ['--col-end', line(place.end, true)],
    ['--row-span', across(place.rowSpan)],
    ['--row-start', line(place.rowStart)],
    ['--row-end', line(place.rowEnd, true)],
  ];

  return Object.fromEntries(entries.filter((entry): entry is [string, string] => entry[1] !== null));
}
