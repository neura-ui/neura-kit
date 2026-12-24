/**
 * The editor's File / Edit / View… menus share one panel.
 *
 * The behaviour is in `./menubar-panel`, which imports no Alpine, so the React
 * and Vue packages run the same code. This file registers it.
 */

import { onAlpineInit } from '../../../runtime/alpine';
import { nkMenubar } from './menubar-panel';

if (typeof window !== 'undefined') {
  onAlpineInit(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Alpine = (window as any).Alpine as any;

    Alpine.data('nkMenubar', nkMenubar);
  });
}
