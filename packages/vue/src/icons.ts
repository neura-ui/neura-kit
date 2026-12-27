import { defineComponent, h, type PropType } from 'vue';
import { OUTLINE_PATHS, X_MARK_PATH } from '../../shared/src/icons';
import type { DialogIcon } from '../../shared/src/classes';

/** The icons the components draw (shared/src/icons.ts); apps pass their own to buttons. */

/** A Heroicons outline icon, by name. */
export const OutlineIcon = defineComponent({
    name: 'NeuraOutlineIcon',
    props: { name: { type: String as PropType<DialogIcon>, required: true } },
    setup(props) {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { d: OUTLINE_PATHS[props.name], 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
            ]);
    },
});

/** Heroicons mini x-mark: what <neura::button icon="x-mark" size="sm"> draws. */
export const XMarkIcon = defineComponent({
    name: 'NeuraXMarkIcon',
    setup() {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { d: X_MARK_PATH }),
            ]);
    },
});
