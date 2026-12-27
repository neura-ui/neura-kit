import { onAlpineInit } from '../../../runtime/alpine';
import { createSlider, createWriter } from './controller';
import type { SliderOptions } from './controller';

/**
 * Slider and range slider.
 *
 * The thumbs are native range inputs (keyboard, screen readers and touch for free) laid over
 * a drawn rail; the rail itself takes a press or a drag and moves the nearest thumb. The value
 * is written when a thumb is released or stepped with the keyboard, or on every move with
 * `live`, so a deferred wire:model stays quiet while the thumb travels.
 *
 * This is the Alpine adapter: the behaviour lives in ./controller.ts, shared with the other
 * frameworks. Here stay the reactive state, the DOM (events, measuring the track, pointer
 * capture, focus) and the Alpine glue ($watch, $dispatch). The members below are bound by
 * resources/views/neura/slider/index.blade.php, and by apps that publish it: keep their names.
 */

onAlpineInit(() => {
    window.Alpine.data('neuraSlider', (config: SliderOptions = {}) => {
        const slider = createSlider(config);
        const writer = createWriter();
        let drag: { pointer: number; thumb: number } | null = null;

        return {
            value: config.value ?? null,
            ends: slider.read(config.value),
            active: -1,
            last: 1,

            init(this: any) {
                // A bound value has arrived through x-modelable by now.
                this.ends = slider.read(this.value);
                writer.seen(this.value);

                this.$watch('value', (value: unknown) => {
                    if (!writer.take(value)) return;
                    this.ends = slider.read(value);
                });
            },

            output(this: any): number | number[] {
                return slider.output(this.ends);
            },

            commit(this: any) {
                const value = this.output();
                if (!writer.take(value)) return;
                this.value = value;
                this.$dispatch('slider-change', { value });
            },

            position(this: any, index: number): number {
                return slider.position(this.ends, index);
            },

            slot(this: any, index: number): number {
                return slider.slot(this.ends, index);
            },

            text(this: any, index: number): string {
                return slider.text(this.ends, index);
            },

            get valueText(): string {
                return slider.valueText((this as any).ends);
            },

            /** Fill and thumb positions, set on the body inside wire:ignore. */
            get vars(): Record<string, string> {
                return slider.vars((this as any).ends);
            },

            at(this: any, index: number): Record<string, string> {
                return slider.at(this.ends, index);
            },

            /** Which thumb sits on top: the last moved, or the one that can still move when they meet. */
            top(this: any, index: number): boolean {
                return slider.top(this.ends, this.last, index);
            },

            /** A tick, a bar or a mark label inside the selection. */
            within(this: any, position: number): boolean {
                return slider.within(this.ends, position);
            },

            set(this: any, index: number, value: number) {
                this.ends = slider.move(this.ends, index, value);
                this.last = index;
            },

            onInput(this: any, index: number, event: Event) {
                const input = event.target as HTMLInputElement;
                this.set(index, slider.fromSlot(Number(input.value)));
                // A thumb held back by the other one stays where it stopped.
                input.value = String(this.slot(index));
                if (slider.live) this.commit();
            },

            onField(this: any, index: number, event: Event) {
                const input = event.target as HTMLInputElement;
                const typed = slider.typed(input.value);
                if (typed !== null) {
                    this.set(index, typed);
                    this.commit();
                }
                input.value = String(this.ends[index]);
            },

            /** A press on the rail moves the nearest thumb there, and drags it until release. */
            trackDown(this: any, event: PointerEvent) {
                if (slider.disabled || event.button !== 0) return;
                if ((event.target as HTMLElement).closest('input')) return;
                const track = event.currentTarget as HTMLElement;
                const value = this.valueAt(track, event.clientX);
                const thumb = slider.thumbFor(this.ends, value);
                event.preventDefault();
                drag = { pointer: event.pointerId, thumb };
                track.setPointerCapture?.(event.pointerId);
                this.active = thumb;
                this.set(thumb, value);
                track.querySelectorAll<HTMLInputElement>('input[type="range"]')[thumb]?.focus({ preventScroll: true });
                if (slider.live) this.commit();
            },

            trackMove(this: any, event: PointerEvent) {
                if (!drag || event.pointerId !== drag.pointer) return;
                this.set(drag.thumb, this.valueAt(event.currentTarget as HTMLElement, event.clientX));
                if (slider.live) this.commit();
            },

            trackUp(this: any, event: PointerEvent) {
                if (!drag || event.pointerId !== drag.pointer) return;
                drag = null;
                this.commit();
            },

            valueAt(track: HTMLElement, clientX: number): number {
                const rect = track.getBoundingClientRect();
                // The track is as tall as a thumb, and a thumb's centre stops half a thumb from each end.
                return slider.valueAt(clientX, rect.left, rect.width, track.clientHeight);
            },
        };
    });
});
