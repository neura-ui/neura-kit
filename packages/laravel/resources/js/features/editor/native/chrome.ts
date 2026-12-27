/**
 * What is around the pages: the menus, read to be searched, and the toolbar,
 * kept on one line.
 */

import { fold } from './commands';

export { foldTools } from '../../../shared/fold-tools';

export interface MenuEntry {
  id: string;
  label: string;
  /** The menus it is under: "Format › Text case". */
  path: string;
  hint: string;
  keywords: string[];
  run(): void;
}

const words = (element: Element | null | undefined): string => (element?.textContent ?? '').trim();

/** Every command the menus hold now, read from the menus themselves: what is off or not offered is left out. */
export function menuEntries(host: HTMLElement): MenuEntry[] {
  const titles = Array.from(host.querySelectorAll<HTMLElement>('[data-menubar-trigger]')).map(words);
  const found: MenuEntry[] = [];
  const seen = new Set<string>();
  const add = (button: HTMLButtonElement, path: string[]) => {
    if (button.disabled || button.style.display === 'none') return;
    const [label, hint] = Array.from(button.children).filter((child) => child.tagName === 'SPAN').map(words);
    // The same command in two menus is offered once.
    const parent = path.length > 1 ? path[path.length - 1] : '';
    const key = `${parent}/${label}`;
    if (!label || seen.has(key)) return;
    seen.add(key);
    found.push({ id: `${path.join('/')}/${label}`, label, path: path.join(' › '), hint: hint ?? '', keywords: path.map(fold), run: () => button.click() });
  };

  host.querySelectorAll<HTMLElement>('[data-menubar-list]').forEach((list, at) => {
    for (const item of Array.from(list.children) as HTMLElement[]) {
      if (item.style.display === 'none') continue;
      if (item.tagName === 'BUTTON') {
        add(item as HTMLButtonElement, [titles[at]]);
        continue;
      }
      const [parent, ...children] = Array.from(item.querySelectorAll<HTMLButtonElement>('button'));
      for (const child of children) add(child, [titles[at], words(parent?.querySelector('span'))]);
    }
  });
  return found;
}
