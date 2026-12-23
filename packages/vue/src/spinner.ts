import { defineComponent, h, type VNodeChild } from 'vue';
import { SPINNER_PATH, spinnerClasses } from '../../shared/src/classes';
import { isBlank } from './utils';

/**
 * packages/laravel/resources/views/neura/spinner/index.blade.php in Vue; the classes are in
 * shared/src/classes.ts. With a label (the prop or the `label` slot), the caller's
 * attributes go on the wrapper, as in the Blade view.
 */

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
export type SpinnerVariant = 'default' | 'ring' | 'dual-ring' | 'dots' | 'pulse' | 'bars' | 'square';

export const Spinner = defineComponent({
    name: 'NeuraSpinner',
    inheritAttrs: false,
    props: {
        size: { type: String, default: 'md' },
        variant: { type: String, default: 'ring' },
        /** primary, secondary, success, danger, warning, info, white, black or current. */
        color: { type: String, default: 'primary' },
        label: { type: String, default: null },
        labelPosition: { type: String, default: 'right' },
        speed: { type: String, default: 'normal' },
    },
    setup(props, { attrs, slots }) {
        return () => {
            const c = spinnerClasses(props);
            const label = slots.label?.();
            const outer = !!props.label || !isBlank(label);
            // Without a label, the caller's attributes (class, style, listeners) go on the spinner.
            const own = (classes: string) => (outer ? { class: classes } : { ...attrs, class: [classes, attrs.class] });
            let body: VNodeChild;

            switch (props.variant) {
                case 'dots':
                    body = h('div', own(`inline-flex items-center gap-1 ${c.color} align-middle`), [
                        h('span', { class: `${c.dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_infinite]` }),
                        h('span', { class: `${c.dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_0.2s_infinite]` }),
                        h('span', { class: `${c.dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_0.4s_infinite]` }),
                    ]);
                    break;
                case 'pulse':
                    body = h('div', own(`inline-flex ${c.size} ${c.color} relative shrink-0 align-middle`), [
                        h('span', { class: 'absolute inset-0 rounded-full bg-current opacity-75 animate-ping' }),
                        h('span', { class: `relative block rounded-full bg-current ${c.size}` }),
                    ]);
                    break;
                case 'bars':
                    body = h(
                        'div',
                        own(`inline-flex items-end gap-0.5 ${c.color} align-middle`),
                        ['0s', '0.1s', '0.2s', '0.3s'].map((delay) => h('span', { key: delay, class: c.bar, style: { animationDelay: delay } })),
                    );
                    break;
                case 'ring':
                    body = h('div', own(`inline-block ${c.size} ${c.color} ${c.speed} shrink-0 align-middle rounded-full border-2 border-current border-t-transparent`));
                    break;
                case 'dual-ring':
                    body = h('div', own(`inline-block ${c.size} relative shrink-0 align-middle`), [
                        h('div', { class: `absolute inset-0 rounded-full border-2 border-current border-t-transparent ${c.color} ${c.speed}` }),
                        h('div', { class: `absolute inset-1 rounded-full border-2 border-current border-b-transparent ${c.color} animate-[spin_0.8s_linear_infinite_reverse]` }),
                    ]);
                    break;
                case 'square':
                    body = h('div', own(`inline-block ${c.size} ${c.color} shrink-0 align-middle bg-current animate-[spin_1.2s_ease-in-out_infinite] rounded-sm`));
                    break;
                default:
                    body = h(
                        'svg',
                        {
                            ...own(`inline-block ${c.size} ${c.color} ${c.speed} shrink-0 align-middle`),
                            xmlns: 'http://www.w3.org/2000/svg',
                            fill: 'none',
                            viewBox: '0 0 24 24',
                            'aria-hidden': 'true',
                        },
                        [
                            h('circle', { class: 'opacity-25', cx: '12', cy: '12', r: '10', stroke: 'currentColor', 'stroke-width': '4' }),
                            h('path', { class: 'opacity-75', fill: 'currentColor', d: SPINNER_PATH }),
                        ],
                    );
            }

            if (!outer) return body;

            return h('div', { ...attrs, class: [c.container, attrs.class] }, [
                body,
                h('span', { class: `${c.label} ${c.color}` }, !isBlank(label) ? label : props.label),
            ]);
        };
    },
});
