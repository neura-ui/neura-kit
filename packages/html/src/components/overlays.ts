/**
 * The side panel and the spotlight, opened by a button in HTML as a modal is: an app opens
 * them from its code (useSideoverManager(), useSpotlight()), which a page has no place for.
 */

import { defineComponent, h, watch, type PropType } from 'vue';
import { SideoverManagerProvider, useSideoverManager, type SideoverAttributes } from '../../../vue/src/overlay-managers';
import { SpotlightProvider, useSpotlight, type SpotlightActionEvent, type SpotlightCommand, type SpotlightMode, type SpotlightSize } from '../../../vue/src/spotlight';
import { named } from './read';

const Panel = defineComponent({
    name: 'NeuraSideoverPanel',
    props: { open: Boolean, options: { type: Object as PropType<SideoverAttributes>, required: true } },
    emits: ['closed'],
    setup(props, { slots, emit }) {
        const manager = useSideoverManager();
        const Content = () => h('div', { class: 'flex h-full min-h-0 flex-col' }, slots.default?.());
        let id: string | null = null;

        watch(
            () => props.open,
            (open) => {
                if (open && !id) {
                    id = manager.open(Content, {}, { ...props.options, onClose: () => ((id = null), emit('closed')) }) as unknown as string;
                } else if (!open && id) manager.close();
            },
            { immediate: true, flush: 'post' },
        );

        return () => null;
    },
});

/** `<div class="sideover" id="cart">`: a panel at the edge of the page. */
export const Sideover = defineComponent({
    name: 'NeuraSideover',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, default: false },
        side: { type: String as PropType<'left' | 'right'>, default: 'right' },
        /** The page pushed aside (push), or the panel over it (over). */
        mode: { type: String as PropType<'push' | 'over'>, default: undefined },
        width: { type: String, default: undefined },
        widthClass: { type: String, default: undefined },
        closeOnClickAway: { type: Boolean, default: true },
        closeOnEscape: { type: Boolean, default: true },
    },
    emits: ['update:open'],
    setup(props, { slots, emit }) {
        const options = () => ({ side: props.side, mode: props.mode, width: props.width, widthClass: props.widthClass, closeOnClickAway: props.closeOnClickAway, closeOnEscape: props.closeOnEscape });

        return () => h(SideoverManagerProvider, null, () => h(Panel, { open: props.open, options: options(), onClosed: () => emit('update:open', false) }, slots));
    },
});

/** A command as JSON writes it: `run` is the name of a function of the page, `url` or `action` what it does without one. */
interface Written extends Omit<SpotlightCommand, 'run'> {
    run?: string;
    url?: string;
    action?: string;
}

const Opener = defineComponent({
    name: 'NeuraSpotlightOpener',
    props: { open: Boolean, mode: { type: String as PropType<SpotlightMode>, default: undefined } },
    setup(props) {
        const spotlight = useSpotlight();
        watch(
            () => props.open,
            (open) => {
                if (open === spotlight.isOpen.value) return;
                if (open) spotlight.open(props.mode as never);
                else spotlight.close();
            },
            { immediate: true, flush: 'post' },
        );

        return () => null;
    },
});

/** `<div class="spotlight" id="search">`, its commands in JSON. */
export const Spotlight = defineComponent({
    name: 'NeuraSpotlight',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, default: false },
        commands: { type: Array as PropType<Written[]>, default: undefined },
        search: { type: Function as PropType<(...args: unknown[]) => never>, default: undefined },
        ask: { type: Function as PropType<(...args: unknown[]) => never>, default: undefined },
        mode: { type: String as PropType<SpotlightMode>, default: undefined },
        placeholders: { type: Object as PropType<Partial<Record<SpotlightMode, string>>>, default: undefined },
        showModes: { type: Boolean, default: true },
        showFooter: { type: Boolean, default: true },
        size: { type: String as PropType<SpotlightSize>, default: 'lg' },
        maxResults: { type: Number, default: 20 },
    },
    emits: { action: (_event: SpotlightActionEvent) => true, 'update:open': (_open: boolean) => true },
    setup(props, { emit }) {
        const commands = () =>
            props.commands?.map(({ run, url, action, ...command }): SpotlightCommand => ({ ...command, run: run ? (named(run, document.body) as SpotlightCommand['run']) : () => ({ url, action }) }));

        return () => {
            const { open, search, ask, mode, placeholders, showModes, showFooter, size, maxResults } = props;

            return h(
                SpotlightProvider,
                { commands: commands(), search, ask, defaultMode: mode, placeholders, showModes, showFooter, panelSize: size, maxResults, onAction: (event) => emit('action', event), onOpenChange: (now) => emit('update:open', now) },
                () => h(Opener, { open, mode }),
            );
        };
    },
});
