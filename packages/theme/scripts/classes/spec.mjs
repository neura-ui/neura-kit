// The short classes of a plain HTML page: `<button class="btn-primary">`, `<div class="card">`.
//
// The looks are not decided here. A class is the list of utilities the Blade view writes for the
// same props, read from the functions React and Vue share (packages/shared, packages/tokens): a
// component that changes takes its short classes along. What is decided here is their names, the
// element that carries them and, for the controls the browser draws, which of its states answers
// to which of Blade's.
//
// The names: the component, then Blade's own value. `variant="danger-outline"` is
// `btn-danger-outline`, `size="lg"` is `btn-lg`. One class is a whole component, in its default
// size; a size is added to it. Tailwind's utilities win over them all.
import * as tokens from '@neura-kit/tokens';
import * as ui from '../../../shared/src/classes.ts';
import * as choice from '../../../shared/src/choice.ts';
import * as disclosure from '../../../shared/src/disclosure.ts';
import * as field from '../../../shared/src/field.ts';
import { OUTLINE_PATHS } from '../../../shared/src/icons.ts';
import * as navlist from '../../../shared/src/navlist.ts';

const SEMANTIC = tokens.button.styles.semanticColors;
const COLORS = [...SEMANTIC, ...tokens.button.styles.tailwindColors];
const STYLES = tokens.button.styles.styles;

const list = (classes) => [...new Set(String(classes ?? '').split(/\s+/).filter(Boolean))];
const join = (...classes) => list(classes.flat().filter(Boolean).join(' ')).join(' ');
const drop = (classes, ...patterns) => list(classes).filter((name) => !patterns.some((pattern) => pattern.test(name))).join(' ');

/** The end of a utility's variants: `dark:hover:bg-red-500` splits in `dark:hover:` and `bg-red-500`. */
const split = (name) => {
    let depth = 0;
    let at = 0;
    for (let i = 0; i < name.length; i++) {
        if (name[i] === '[' || name[i] === '(') depth++;
        else if (name[i] === ']' || name[i] === ')') depth--;
        else if (name[i] === ':' && !depth) at = i + 1;
    }

    return [name.slice(0, at), name.slice(at)];
};
/** The same utilities in one of the element's parts (`before`), then while it is in a state (`checked`). */
const during = (state, classes) => list(classes).map((name) => `${state}:${name}`).join(' ');
const under = (part, classes) => list(classes).map((name) => split(name).join(`${part}:`)).join(' ');
/** The utilities of an element inside, with its own states: `inside('.link', 'hover:underline')` is the link hovered. */
const inside = (selector, classes) => during(`[&${selector.startsWith('>') ? '' : '_'}${selector}]`, classes);
/** The state Blade writes in an attribute, as the browser's own control has it. An arbitrary variant: it wins over `hover:`, as Blade's does. */
const native = (classes) => classes.replaceAll('data-[checked]:', '[&:checked]:').replaceAll('data-[indeterminate]:', '[&:indeterminate]:');

const svg = (size, body, fill = true) => `url("data:image/svg+xml,${`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${size} ${size}'${fill ? '' : " fill='none' stroke='black'"}>${body}</svg>`.replaceAll('<', '%3C').replaceAll('>', '%3E').replaceAll('#', '%23')}")`;
const path = (d) => `<path fill-rule='evenodd' clip-rule='evenodd' d='${d}'/>`;
const mask = (image, size = 'contain') => `mask: ${image} center / ${size} no-repeat;`;

/** What each option of an axis adds, beside what all of them have. */
function compare(options, sample) {
    const samples = options.map((option) => list(sample(option)));
    const common = samples[0].filter((name) => samples.every((all) => all.includes(name)));

    return { common: common.join(' '), of: Object.fromEntries(options.map((option, i) => [option, samples[i].filter((name) => !common.includes(name)).join(' ')])) };
}

/**
 * A component whose look has axes.
 *   main  the axis a class says in full (`btn-primary`); its default is the bare name too
 *   more  the axes added to it (`btn-lg`)
 * A rule is [names, utilities, css].
 */
function component(name, { sample, main, more = {}, also = '', css = '' }) {
    const axes = { ...(main ? { [main.axis]: main } : {}), ...more };
    const defaults = Object.fromEntries(Object.entries(axes).map(([axis, { default: value }]) => [axis, value]));
    const at = (axis) => (option) => sample({ ...defaults, [axis]: option });
    const look = main && compare(main.options, at(main.axis));
    const rules = [[[name, ...(main?.options ?? []).map((option) => `${name}-${option}`)], join(look ? look.common : sample(defaults), also), css]];

    for (const option of main?.options ?? []) rules.push([[...(option === main.default ? [name] : []), `${name}-${option}`], look.of[option]]);
    for (const [axis, { options }] of Object.entries(more)) {
        const { of } = compare(options, at(axis));
        for (const option of options) rules.push([[`${name}-${option}`], of[option]]);
    }

    return rules;
}
const one = (name, utilities, css) => [[[name].flat(), utilities, css]];
const each = (table, rule) => Object.keys(table).flatMap(rule);

// An icon: `<svg>`, or `<i class="icon-check">` (icons.css).
const ICONS = "svg,[class^=icon-],[class*='_icon-']";
const ICON = `:is(${ICONS})`;
/** What a view aims by its data-slot, aimed by the short class as well. */
/** In a folded sidebar only the icon shows; the text, which has no element of its own, is still read aloud. */
const RAIL = 'in-[[data-collapsed]_[data-slot=sidebar]]';
const FOLDED = `${RAIL}:justify-center ${RAIL}:gap-0 ${RAIL}:text-[0px] ${RAIL}:leading-none`;
/** A brand without a logo shows its first letter there. */
const INITIAL = `${RAIL}:[&:not(:has(img,svg))]:block ${RAIL}:[&:not(:has(img,svg))]:text-center ${RAIL}:[&:not(:has(img,svg))]:first-letter:text-lg`;
const SLOTS = { label: '.label', description: '.description', error: '.error', field: '.field', control: '.input,.textarea,.select', avatar: '.avatar', icon: ICONS };
const slots = (classes) => classes.replace(/\[data-slot=(\w+)\](\[disabled\])?/g, (whole, slot, state = '') => (SLOTS[slot] ? `:is([data-slot=${slot}],${SLOTS[slot]})${state}` : whole));

// ─── Buttons and badges ─────────────────────────────────────────────────────

const styled = (colors, styles) => colors.flatMap((color) => [color, ...styles.map((style) => `${color}-${style}`)]);
const iconSizes = (sizes) => Object.fromEntries(Object.entries(sizes).map(([size, { icon }]) => [size, icon]));
const BUTTON_ICONS = iconSizes(tokens.button.size);

const buttons = [
    ...component('btn', {
        sample: ({ variant, size }) => join(drop(tokens.buttonClasses({ variant, size }).class, /data-loading/, /data-slot=/, /_svg\]:/), inside(`>${ICON}`, BUTTON_ICONS[size])),
        main: { axis: 'variant', default: 'primary', options: [...styled(COLORS, STYLES), ...STYLES] },
        more: { size: { default: 'sm', options: ['sm', 'xs', 'md', 'lg', 'xl'] } },
        also: `no-underline [&>${ICON}]:shrink-0`,
    }),
    // Blade gives an icon beside the text a little less room: 4px on its side.
    ...one('btn-icon', '-ms-1'),
    ...one('btn-icon-end', '-me-1'),
    ...one('btn-square', join(tokens.button.size.sm.paddingSquared, 'px-0')),
    ...['xs', 'md', 'lg', 'xl'].flatMap((size) => one(`btn-square.btn-${size}`, join(tokens.button.size[size].paddingSquared, 'px-0'))),
    ...one('btn-loading', 'pointer-events-none [&>*]:opacity-0 after:absolute after:inset-0 after:m-auto after:size-4 after:animate-spin after:rounded-full after:border-2 after:border-current after:border-t-transparent', '-webkit-text-fill-color: transparent;'),
];

const badge = ({ look, size, pill }) => {
    const [color, variant = 'solid'] = look.split('-');

    return drop(tokens.badgeClasses({ color, variant, size, pill }).class, /^cursor-/);
};
const badges = [
    ...component('badge', {
        sample: badge,
        main: { axis: 'look', default: 'primary', options: styled(COLORS, ['outline', 'soft']) },
        more: { size: { default: 'sm', options: ['sm', 'xs', 'md', 'lg'] } },
        also: `[&>${ICON}]:size-4 [&>${ICON}]:shrink-0`,
    }),
    ...['sm', 'xs', 'md', 'lg'].flatMap((size) => one(size === 'sm' ? 'badge-pill' : `badge-pill.badge-${size}`, join(tokens.badgeSizeClass(size, true), 'rounded-full'))),
];

// ─── Text ───────────────────────────────────────────────────────────────────

const texts = [
    ...component('heading', { sample: ({ size }) => ui.headingClass(size), more: { size: { default: 'sm', options: Object.keys(ui.HEADING_SIZES) } } }),
    ...one('text', ui.textClass('text', 'md')),
    ...one('description', ui.textClass('description', 'md')),
    ...component('link', { sample: ({ variant }) => tokens.linkClasses({ variant }), main: { axis: 'variant', default: 'default', options: ['default', 'ghost', 'soft'] } }),
    ...one('link-neutral', tokens.linkVariant('default', false).color),
    ...component('kbd', {
        // Not `primary`: its colours (bg-primary/10) are in no theme, so Blade draws nothing for it.
        sample: ({ size }) => ui.kbdClass('default', size),
        more: { size: { default: 'md', options: ['md', 'xs', 'sm', 'lg'] } },
    }),
    ...one('kbd-xs', 'leading-[inherit]'),
];

// ─── Surfaces ───────────────────────────────────────────────────────────────

// A colour draws some of the variants its own way, and the others as it does without one.
const CARDS = [...Object.keys(ui.CARD_VARIANTS), ...each(ui.CARD_COLORS, (color) => [color, ...Object.keys(ui.CARD_VARIANTS).filter((variant) => ui.cardClass({ color, variant }, {}) !== ui.cardClass({ color }, {})).map((variant) => `${color}-${variant}`)])];
const card = ({ look, padding }) => {
    const [first, second] = look.split('-');

    return ui.cardClass(ui.CARD_COLORS[first] ? { color: first, variant: second, padding } : { variant: first, padding }, {});
};
const alert = (type) => ui.alertStyles({ type }, {});
const ALERTS = Object.keys(tokens.alert.color ?? tokens.alert.colorAll);
const outline = (name) => svg(24, [OUTLINE_PATHS[name]].flat().map((d) => `<path stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round' d='${d}'/>`).join(''), false);
const callout = (variant) => ui.calloutStyles(variant, false, {});
const calloutLink = (variant) => ui.CALLOUT_LINK[variant] ?? ui.CALLOUT_LINK_DEFAULT;
const empty = (size, variant) => ui.emptyStateStyles(size, variant, false, {});
const emptyParts = ({ sizes }) => join(inside('.empty-title', sizes.title), inside('.empty-text', sizes.description), inside('>.empty-icon', sizes.iconWrapper), inside('>.empty-icon>*', sizes.icon));

const surfaces = [
    ...component('card', {
        sample: card,
        main: { axis: 'look', default: 'default', options: CARDS },
    }),
    // The kit's own shadows, lighter than Tailwind's
    ...['none', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', 'inner'].flatMap((shadow) => one(`card-shadow-${shadow}`, list(ui.cardClass({ shadow }, {})).filter((name) => /(^|:)shadow/.test(name)).join(' ') || 'shadow-none')),
    ...one('box', ui.boxClass({})),
    ...each(ui.BOX_VARIANTS, (variant) => one(`box-${variant}`, ui.boxClass({ variant }))),

    ...component('alert', {
        // The icon is the title's own, in the colour of the alert.
        sample: ({ type }) => join(slots(drop(alert(type).class, /^\[&:has/)), inside('>.alert-title', under('before', alert(type).iconColor.replaceAll('text-', 'bg-')))),
        main: { axis: 'type', default: 'info', options: ALERTS },
        also: '[&>.alert-title:has(+*)]:mb-2 [&>.alert-text:has(+*)]:mb-2',
    }),
    ...ALERTS.flatMap((type) => (OUTLINE_PATHS[alert(type).iconName] ? one(`alert-${type} > .alert-title`, '', `--nk-alert-icon: ${outline(alert(type).iconName)};`) : [])),
    ...one('alert-title', 'flex items-center gap-x-1 text-start before:size-7 before:shrink-0', `--nk-alert-icon: ${outline('information-circle')}; &::before { ${mask('var(--nk-alert-icon)', '1.5rem')} }`),
    ...one('alert-text', 'text-start'),
    ...one('alert-actions', 'flex flex-wrap gap-2'),

    ...component('callout', {
        sample: ({ variant }) => join(drop(callout(variant).class, /^space-y-/), inside(`>${ICON}`, callout(variant).iconClass), inside(`>.callout-title>${ICON}`, join('size-5 shrink-0', callout(variant).iconClass)), inside('.callout-link', calloutLink(variant))),
        main: { axis: 'variant', default: 'primary', options: SEMANTIC },
        also: `[&:has(>${ICON})]:grid [&:has(>${ICON})]:grid-cols-[auto_1fr] [&:has(>${ICON})]:gap-x-3 [&:has(>${ICON})]:gap-y-2 [&:has(>${ICON})]:space-y-0 [&:has(>${ICON})>*:not(${ICONS})]:col-start-2 [&:has(>${ICON})>.callout-actions]:mt-1 space-y-2`,
    }),
    ...one('callout-title', 'flex items-center gap-2 text-sm font-heading font-semibold text-neutral-900 dark:text-neutral-100'),
    ...one('callout-text', 'text-sm text-fg-secondary'),
    ...one('callout-link', 'hover:underline font-medium'),
    ...one('callout-actions', 'flex gap-2 flex-wrap mt-3'),

    ...component('empty', {
        sample: ({ variant, size }) => join(empty(size, variant).class, emptyParts(empty(size))),
        main: { axis: 'variant', default: 'default', options: ['default', ...Object.keys(ui.EMPTY_STATE_VARIANTS).filter((variant) => variant !== 'default')] },
        more: { size: { default: 'md', options: ['md', 'sm', 'lg'] } },
    }),
    ...one('empty-icon', 'shrink-0 flex items-center justify-center rounded-full bg-surface-inset text-fg-disabled'),
    ...one('empty-title', 'font-heading font-semibold text-fg'),
    ...one('empty-text', 'text-fg-muted max-w-sm mx-auto'),
    ...one('empty-actions', 'flex flex-wrap items-center justify-center gap-3 mt-2'),
];

// ─── Fields ─────────────────────────────────────────────────────────────────

const INPUT_SIZES = ['md', 'xs', 'sm', 'lg', 'xl'];
const input = (props) => field.inputModel({ icons: 0, leftIcon: false, ...props }, {});
const invalid = (() => compare([false, true], (state) => input({ invalid: state }).control).of.true)();
const CHEVRONS = svg(20, "<path fill='%23737373' fill-rule='evenodd' clip-rule='evenodd' d='M10 3a.75.75 0 0 1 .55.24l3.25 3.5a.75.75 0 1 1-1.1 1.02L10 4.852 7.3 7.76a.75.75 0 0 1-1.1-1.02l3.25-3.5A.75.75 0 0 1 10 3Zm-3.76 9.2a.75.75 0 0 1 1.06.04l2.7 2.908 2.7-2.908a.75.75 0 1 1 1.1 1.02l-3.25 3.5a.75.75 0 0 1-1.1 0l-3.25-3.5a.75.75 0 0 1 .04-1.06Z'/>").replaceAll('%2523', '%23');

const fields = [
    ...one('field', slots(ui.fieldClass(false))),
    ...one('label', `${ui.LABEL_CLASS} block`),
    ...one('label-required', '', `&::after { content: "*"; } ${''}`),
    ...one('fieldset', slots(ui.fieldsetClass({}))),
    ...one('legend', ui.legendClass(false)),
    ...one('error', join(drop(ui.ERROR_CLASS, /data-slot/), 'before:mt-0.5 before:size-4 before:shrink-0 before:bg-current'), `&::before { ${mask(outline('exclamation-circle'))} }`),

    ...component('input', { sample: ({ size }) => join('block', input({ size }).control), more: { size: { default: 'md', options: INPUT_SIZES } } }),
    ...one('input-invalid', invalid),
    ...one('input-group', join('isolate relative flex items-stretch w-full', `[&>${ICON}]:pointer-events-none [&>${ICON}]:absolute [&>${ICON}]:inset-y-0 [&>${ICON}]:start-0 [&>${ICON}]:z-20 [&>${ICON}]:my-auto [&>${ICON}]:ms-[0.525rem] [&>${ICON}]:size-[1.15rem] [&>${ICON}]:text-fg-muted`, `[&:has(>${ICON})>.input]:pl-[2.2rem]`, '[&:has(>.input-prefix)>.input]:rounded-l-none [&:has(>.input-suffix)>.input]:rounded-r-none')),
    ...one(['input-prefix', 'input-suffix'], drop(input({}).extra, /data-\[slot/)),
    ...one('input-prefix', 'rounded-l-box border-r-0'),
    ...one('input-suffix', 'rounded-r-box border-l-0'),

    ...one('textarea', join('block', field.textareaClass({}, {}))),
    ...one('textarea-invalid', compare([false, true], (state) => field.textareaClass({ invalid: state }, {})).of.true),

    // The browser's own list, in the dress of the kit's
    ...component('select', { sample: ({ size }) => join('block', input({ size }).control, 'appearance-none cursor-pointer disabled:opacity-50'), more: { size: { default: 'md', options: INPUT_SIZES } } }),
    ...one('select', 'pe-9 bg-no-repeat', `background-image: ${CHEVRONS}; background-position: right 0.5rem center; background-size: 1.15rem; &:has(option[value=""]:checked) { color: var(--color-fg-muted); }`),
    ...one('select-invalid', invalid),
];

// ─── Choices: the browser's own controls ────────────────────────────────────

const CHOICE_SIZES = ['md', 'xs', 'sm', 'lg', 'xl'];
const tick = (size, on) => (choice.checkboxIconMini(size) ? svg(20, path(on ? choice.CHECK_MINI_PATH : choice.MINUS_MINI_PATH)) : svg(16, path(on ? choice.CHECK_MICRO_PATH : choice.MINUS_MICRO_PATH)));
const checkbox = (size) => join(
    drop(native(choice.checkboxIndicatorClass({ size }, {})), /^flex$/),
    'inline-flex shrink-0 align-middle cursor-pointer before:bg-white before:opacity-0 before:scale-50 before:transition-all before:duration-fast before:ease-standard',
    'checked:before:opacity-100 checked:before:scale-100 indeterminate:before:opacity-100 indeterminate:before:scale-100',
    under('before', drop(choice.checkboxIconClass(size), /^text-/, /^(transition|duration|ease)/)),
);
const ticks = (size) => `&::before { ${mask(tick(size, true))} } &:indeterminate::before { ${mask(tick(size, false))} }`;

const radioOn = 'checked:bg-primary-500 checked:border-primary-500 checked:shadow-sm checked:after:opacity-100 checked:after:scale-100';
const sw = (size, on) => choice.switchModel({ size }, on, {});
const track = (size) => compare([false, true], (on) => sw(size, on).track);
const thumb = (size) => compare([false, true], (on) => sw(size, on).thumb);
const switched = (size) => join(track(size).common, track(size).of.false, during('checked', track(size).of.true), 'appearance-none align-middle before:block', under('before', thumb(size).common), under('before', thumb(size).of.false), during('checked', under('before', thumb(size).of.true)));

/** A choice drawn whole, its control inside: what Blade tells by data-checked is told by the control. */
const holding = (classes) => classes.replaceAll('data-[checked]:', 'has-[:checked]:').replaceAll('focus-visible:', 'has-[:focus-visible]:');

const choices = [
    ...component('checkbox', { sample: ({ size }) => checkbox(size), more: { size: { default: 'md', options: CHOICE_SIZES } }, css: ticks('md') }),
    ...CHOICE_SIZES.filter((size) => choice.checkboxIconMini(size) !== choice.checkboxIconMini('md')).flatMap((size) => one(`checkbox-${size}`, '', ticks(size))),
    ...one('checkbox-invalid', native(compare([false, true], (state) => choice.checkboxIndicatorClass({ size: 'md', invalid: state }, {})).of.true)),
    ...one('radio', join(choice.radioIndicatorClass(), 'inline-block align-middle appearance-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/25', radioOn)),
    ...component('switch', { sample: ({ size }) => switched(size), more: { size: { default: 'md', options: ['md', 'sm', 'lg'] } } }),

    // A control and its text: <label class="choice"><input type="checkbox" class="checkbox"> Remember me</label>
    ...one('choice', 'flex items-center gap-x-3 cursor-pointer select-none text-start text-sm text-fg has-[:disabled]:cursor-not-allowed has-[>.radio]:font-medium has-[>.radio]:leading-tight has-[>.radio]:text-fg-secondary has-[>.radio]:hover:text-fg [&:has(>.checkbox,>.switch):has(.choice-text)]:items-start [&:has(>.switch)_.choice-title]:leading-6 has-[>.radio:disabled]:opacity-50 [&:has(>.radio)_.choice-text]:text-xs [&:has(>.radio)_.choice-text]:leading-relaxed [&:has(>.radio)_.choice-text]:mt-0'),
    ...one('choice-title', 'block'),
    ...one('choice-text', choice.CHECKBOX_DESCRIPTION_CLASS.replace('col-start-2', 'block font-normal mt-1')),
    ...component('choice-pill', {
        sample: ({ size }) => join(holding(choice.checkboxPillClass({ size }, {})), during('has-[:checked]', under('before', choice.checkboxPillIconClass(size)))),
        more: { size: { default: 'md', options: ['md', 'xs', 'sm', 'lg', 'xl'] } },
        also: '[&>input]:sr-only relative has-[:disabled]:opacity-50 has-[:disabled]:pointer-events-none has-[:checked]:before:bg-current',
        css: `&::before { ${mask(svg(24, "<path stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round' d='M5 13l4 4L19 7'/>", false))} }`,
    }),
    ...component('choice-card', {
        sample: ({ size }) => holding(choice.checkboxCardClass({ size }, {})),
        more: { size: { default: 'md', options: ['md', 'xs', 'sm', 'lg', 'xl'] } },
        also: join(
            'has-[:disabled]:opacity-50 has-[:disabled]:pointer-events-none [&>input]:col-start-3',
            inside('>:not(input,.choice-card-icon)', choice.CHECKBOX_CARD_TEXT), '[&>:first-child:not(.choice-card-icon)]:col-span-2',
            inside('.choice-title', choice.CHECKBOX_CARD_LABEL), inside('.choice-text', `${choice.CHECKBOX_CARD_DESCRIPTION} mt-0`),
        ),
    }),
    ...one('choice-card-icon', `${choice.CHECKBOX_CARD_ICON_BOX} [&>${ICON}]:size-5 [:has(>:checked)>&]:bg-primary-100 dark:[:has(>:checked)>&]:bg-primary-500/10 [:has(>:checked)>&]:text-primary-600 dark:[:has(>:checked)>&]:text-primary-400`),
    ...one('choice-list', `${choice.radioListClass({}, {})} [&:has(>.choice>.checkbox)]:space-y-3`),
    ...one('choice-row', choice.radioListClass({ direction: 'horizontal' }, {}).replace('gap-1', 'flex-wrap gap-2 [&:has(>.choice>.radio)]:flex-nowrap [&:has(>.choice>.radio)]:gap-1 [&>.choice:has(>.radio)]:w-full')),
];

// ─── Layout ─────────────────────────────────────────────────────────────────

const layout = [
    // `container` and `grid` are Tailwind's: a size says which is meant.
    // From 2xl to 9xl Blade names widths no theme has (max-w-8xl): the container is as wide as the page.
    ...['xs', 'sm', 'md', 'lg', 'xl', 'full'].flatMap((size) => one(`container-${size}`, ui.containerClass(size, true))),
    ...one('container-default', ui.containerClass(undefined, true)),
    ...one('section', ui.sectionClass('md')),
    ...each(ui.SECTION_SPACING, (spacing) => (ui.SECTION_SPACING[spacing] ? one(`section-${spacing}`, ui.SECTION_SPACING[spacing]) : [])),
    ...each(ui.SECTION_VARIANTS, (variant) => one(`section-${variant}`, ui.SECTION_VARIANTS[variant])),
    ...one('stack', ui.stackClass({}, '')),
    ...one('stack-row', ui.stackClass({ direction: 'horizontal' }, '')),
    ...Array.from({ length: 12 }, (_, i) => one(`grid-${i + 1}`, ui.gridClass({ cols: i + 1 }))).flat(),
    ...one('divider', join(ui.DIVIDER_ORIENTATIONS.horizontal, 'border-0')),
    ...one('divider-vertical', ui.DIVIDER_ORIENTATIONS.vertical),
    ...one('divider-text', 'flex items-center gap-3 text-xs font-medium text-fg-secondary before:flex-1 before:border-t before:border-edge after:flex-1 after:border-t after:border-edge'),
    ...one('separator', join(
        'flex items-center w-full my-4 shrink-0 font-medium text-sm text-neutral-500 dark:text-neutral-300 whitespace-nowrap',
        under('before', ui.separatorLineClass(false, true)), 'before:me-6', under('after', ui.separatorLineClass(false, true)), 'after:ms-6',
    )),
    ...one('separator-line', join(ui.separatorLineClass(false, false), 'border-0')),
    ...one('separator-vertical', join(ui.DIVIDER_ORIENTATIONS.vertical, 'mx-1 self-stretch')),
    ...each(ui.SPACER_SIZES, (size) => one(size === 'md' ? ['spacer', 'spacer-md'] : `spacer-${size}`, ui.SPACER_SIZES[size])),
];

// ─── Display ────────────────────────────────────────────────────────────────

const avatar = ({ size, color }) => {
    const styles = ui.avatarStyles({ size, color }, '', {});

    return join(drop(styles.container, /data-\[slot/, /^flex$/), 'inline-flex select-none font-semibold tracking-tight object-cover', inside(`>${ICON}`, join(drop(styles.icon, /^opacity/), /slot=icon\]:text-white/.test(styles.container) && 'text-white')), '[&>img]:absolute [&>img]:inset-0 [&>img]:size-full [&>img]:object-cover');
};
const skeleton = (variant) => ui.skeletonStyles({ variant }, {}).class;
const progress = (props) => ui.progressStyles(props, {});
const spinner = (props) => ui.spinnerClasses({ size: 'md', color: 'primary', speed: 'normal', labelPosition: 'right', ...props });

const display = [
    ...component('avatar', {
        sample: avatar,
        main: { axis: 'color', default: 'neutral', options: Object.keys(tokens.avatar.color) },
        more: { size: { default: 'md', options: Object.keys(tokens.avatar.size) } },
    }),
    ...one('avatar-group', '*:not-first:-ml-2 flex isolate *:ring-4 *:ring-white *:dark:ring-neutral-900 dark:[&>*:not([class*=avatar-])]:bg-surface [&>.avatar-sm]:ring-2 [&>.avatar-xs]:ring-2'),

    ...component('skeleton', { sample: ({ variant }) => skeleton(variant), main: { axis: 'variant', default: 'text', options: Object.keys(ui.SKELETON_VARIANTS) } }),

    ...component('progress', {
        sample: ({ color, size }) => join(drop(progress({ size }).track, /^flex-1$/), 'w-full', inside('>*', progress({ color }).bar), 'block [&>*]:block [&>*]:transition-all [&>*]:duration-spring [&>*]:ease-spring'),
        main: { axis: 'color', default: 'primary', options: Object.keys(ui.PROGRESS_BARS) },
        more: { size: { default: 'md', options: Object.keys(ui.PROGRESS_SIZES) } },
    }),
    ...one('progress-bordered', ui.PROGRESS_TRACKS.bordered),
    ...one('progress-striped > *', '', 'background-image: linear-gradient(45deg, rgba(255, 255, 255, 0.15) 25%, transparent 25%, transparent 50%, rgba(255, 255, 255, 0.15) 50%, rgba(255, 255, 255, 0.15) 75%, transparent 75%, transparent); background-size: 1rem 1rem; animation: progress-stripes 1s linear infinite;'),
    ...one('progress-indeterminate > *', 'w-1/3 animate-[progress-indeterminate_1.5s_ease-in-out_infinite]'),

    ...component('spinner', {
        sample: ({ color, size }) => join('inline-block shrink-0 align-middle rounded-full border-2 border-current border-t-transparent', spinner({ color }).color, spinner({ size }).size, spinner({}).speed),
        main: { axis: 'color', default: 'primary', options: Object.keys(ui.SPINNER_COLORS) },
        more: { size: { default: 'md', options: Object.keys(ui.SPINNER_SIZES) } },
    }),
    ...each(ui.SPINNER_SPEEDS, (speed) => (speed === 'normal' ? [] : one(`spinner-${speed}`, ui.SPINNER_SPEEDS[speed]))),

    ...one('brand', `${FOLDED} ${INITIAL} flex items-center gap-x-3 transition-opacity font-medium text-lg tracking-heading whitespace-nowrap no-underline text-fg [&>img]:h-8 [&>img]:w-auto [&>svg]:h-8 [&>svg]:w-auto`),
];

// ─── Navigation ─────────────────────────────────────────────────────────────

/** The page being read: `aria-current="page"`, where Blade writes data-active-link. */
const current = (classes) => slots(classes).replaceAll('data-active-link:', 'aria-[current=page]:').replaceAll('data-[active-link]:', 'aria-[current=page]:');
const NAVLIST_SIZES = Object.keys(tokens.navlist.size);
const item = ({ size, variant, color }) => {
    const styles = navlist.navlistItemClass({ size, variant, color }, {});

    return join(current(drop(styles.className, /data-collapsed/)), styles.text, inside(`>${ICON}`, styles.icon), 'no-underline [&>:last-child:not(:first-child)[class^=badge]]:ms-auto', FOLDED, `${RAIL}:[&>[class^=badge]]:hidden`);
};

const navigation = [
    ...one('navbar', ui.NAVBAR_CLASS),
    ...one('navbar-item', join(current(ui.navbarItemClass(undefined, {})), `no-underline text-base [&>${ICON}]:size-5`)),
    ...one('navlist', join(drop(navlist.NAVLIST_CLASS, /data-collapsed/), '[&_ul]:flex [&_ul]:w-full [&_ul]:flex-col [&_ul]:gap-y-1')),
    ...one('navlist-item', item({})),
    ...Object.keys(tokens.navlist.variant).filter((variant) => tokens.navlist.variant[variant].length).flatMap((variant) => one(`navlist-item-${variant}`, compare(['', variant], (name) => item({ variant: name || undefined })).of[variant])),
    ...Object.keys(tokens.navlist.color).filter((color) => tokens.navlist.color[color].length).flatMap((color) => one(`navlist-item-${color}`, compare(['', color], (name) => item({ color: name || undefined })).of[color])),
    ...NAVLIST_SIZES.flatMap((size) => one(`navlist-item-${size}`, compare(NAVLIST_SIZES, (name) => item({ size: name })).of[size])),
    ...one('navlist-label', drop(navlist.navlistLabelClass('md'), /data-collapsed/)),
    ...one('navlist-separator', 'h-px border-0 bg-edge mx-2 mt-1.5 mb-4'),

    ...one('timeline', join(disclosure.TIMELINE_CLASS, disclosure.timelineListClass(false), under('before', disclosure.timelineLineClass(false)))),
    ...one('timeline-item', join(disclosure.TIMELINE_ITEM_CLASS, disclosure.TIMELINE_BODY_CLASS, 'before:absolute before:left-0 before:top-0', under('before', disclosure.timelineMarkerClass(false, false, false)), '[&:has(>.timeline-icon)]:before:hidden')),
    ...['active', 'completed'].flatMap((state) => one(`timeline-item-${state}`, under('before', compare(['x', state], (name) => disclosure.timelineMarkerClass(name === 'active', name === 'completed', false)).of[state]) + ' ' + inside('>.timeline-icon', compare(['x', state], (name) => disclosure.timelineMarkerClass(name === 'active', name === 'completed', true)).of[state]))),
    ...one('timeline-icon', join(`absolute left-0 top-0 [&>${ICON}]:size-5`, disclosure.timelineMarkerClass(false, false, true))),
    ...one('timeline-date', join(ui.textClass('text', 'md').replace('text-base', ''), disclosure.TIMELINE_DATE_CLASS)),
    ...one('timeline-title', join(ui.headingClass('sm'), disclosure.TIMELINE_TITLE_CLASS)),
    ...one('timeline-text', join(ui.textClass('text', 'md').replace('text-base', ''), disclosure.TIMELINE_DESCRIPTION_CLASS)),
];

// ─── Several elements together ──────────────────────────────────────────────

const crumbs = tokens.breadcrumbsSize('md');
const CHEVRON = (d) => svg(16, `<path stroke='black' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round' d='${d}'/>`, false);
const table = ({ variant, density }) => {
    const { variant: v, rounded, shadow, density: d } = tokens.tableStyles({ variant, density });

    return join(
        'w-full overflow-x-auto', v.wrapper, rounded.wrapper, shadow,
        inside('>table', `w-full min-w-max ${d.text}`), inside('>table>thead>tr', 'border-b border-separator'),
        inside('>table>thead>tr>th', `${d.th} ${v.thead} text-left font-medium whitespace-nowrap text-fg-muted`),
        inside('>table>tbody>tr', `last:border-b-0 transition-colors duration-fast ease-standard ${v.row}`), inside('>table>tbody>tr>td', `${d.td} text-fg`),
    );
};
const TABLES = ['default', ...Object.keys(tokens.table.variant).filter((name) => name !== 'default')];

const together = [
    // <div class="btn-group"><button class="btn-outline">…</button>…</div>
    ...one('btn-group', 'inline-flex items-stretch align-middle [&>*]:relative [&>:hover]:z-1 [&>:focus-visible]:z-1 [&>*+*]:-ms-px [&>:not(:first-child)]:rounded-s-none [&>:not(:last-child)]:rounded-e-none'),
    ...one('btn-group-vertical', 'inline-flex flex-col items-stretch align-middle [&>*]:relative [&>*]:w-full [&>:hover]:z-1 [&>:focus-visible]:z-1 [&>*+*]:-mt-px [&>:not(:first-child)]:rounded-t-none [&>:not(:last-child)]:rounded-b-none'),
    ...one('btn-group-spaced', 'inline-flex items-stretch align-middle gap-1.5'),

    // <nav class="breadcrumbs"><a href="/">Home</a><span aria-current="page">Button</span></nav>
    ...one('breadcrumbs', `flex flex-wrap items-center min-w-0 text-fg-secondary ${crumbs.text}`, `gap: ${crumbs.gap};`),
    ...one('breadcrumbs > *', 'inline-flex items-center rounded-lg no-underline transition-colors duration-fast ease-standard text-inherit aria-[current=page]:text-fg aria-[current=page]:font-semibold', `gap: ${crumbs.gap};`),
    ...one('breadcrumbs > a', 'hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500'),
    ...one('breadcrumbs > :not(:last-child)::after', '', `content: ""; flex: none; width: calc(${crumbs.icon} * 0.875); height: calc(${crumbs.icon} * 0.875); background: color-mix(in oklab, var(--color-fg) 30%, transparent); ${mask(CHEVRON('M6 3.5 10.5 8 6 12.5'))}`),

    // <div class="accordion"><details class="accordion-item"><summary class="accordion-title">…</summary><div class="accordion-text">…</div></details></div>
    ...one('accordion', disclosure.ACCORDION_CLASS),
    ...one('accordion-item', disclosure.accordionItemClass(false)),
    ...one('accordion-title', join(drop(disclosure.accordionTriggerClass(false, false), /^text-xl$/, /^font-bold$/), disclosure.ACCORDION_LABEL_CLASS.replace('flex-1', ''), 'list-none [&::-webkit-details-marker]:hidden after:ms-auto after:shrink-0 after:size-5 after:bg-current [[open]>&]:after:rotate-180'), `&::after { ${mask(outline('chevron-down'))} }`),
    ...one('accordion-text', disclosure.ACCORDION_CONTENT_CLASS),

    // <div class="tbl"><table>…</table></div>: `table` is Tailwind's
    ...component('tbl', {
        sample: table,
        main: { axis: 'variant', default: 'default', options: TABLES },
        more: { density: { default: 'normal', options: ['normal', 'compact', 'comfortable'] } },
    }),

    // <table class="simple-table"><thead>…</thead><tbody>…</tbody></table>, bare: in a card, or in the page
    ...one('simple-table', ui.simpleTableClass({})),
    ...['compact', 'comfortable'].flatMap((density) => one(`simple-table-${density}`, ui.SIMPLE_TABLE_DENSITIES[density])),
    ...one('simple-table-hover', ui.SIMPLE_TABLE_HOVER_CLASS),
];

/** Each group of rules, in the order of the sheet: what is added to a class comes after it. */
export const groups = { buttons, badges, texts, surfaces, fields, choices, layout, display, navigation, together };
