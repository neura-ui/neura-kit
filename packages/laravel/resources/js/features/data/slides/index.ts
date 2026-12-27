/** `<neura::slides>`: the deck of `view.ts`, given to Alpine and Livewire. */

import { register } from '../../office/alpine';
import { Slides, type SlidesOptions } from './view';

register<SlidesOptions>('neuraSlides', 'slides-change', (root, value, options, told) => new Slides(root, value, {
  ...options,
  onChange: told.change,
  onSelect: (detail) => told.event('slides-select', detail),
  onTitle: (title) => told.event('title-change', title),
}));
