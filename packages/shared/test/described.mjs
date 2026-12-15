import { OVERLAY, fixture } from './markup.mjs';

/**
 * The fixture cases given as a component, its props and its slot
 * (MarkupFixturesTest::described()): React and Vue build theirs from the same entry, so a
 * case is written once, in PHP.
 */
export const described = fixture.filter((entry) => entry.component);

/**
 * The props a package component takes for an entry, and what the comparison allows. An icon
 * is a Heroicon name in Blade; the packages take any icon, sized by the button, and the
 * walker compares an icon on its class: `icon(name)` draws a stand-in. A modal renders in
 * place (`inline`) and adds what the overlays add.
 */
export function adapt(entry, icon) {
    const props = { ...entry.props };
    for (const key of ['icon', 'iconAfter']) if (typeof props[key] === 'string') props[key] = icon(props[key]);
    if (entry.component === 'modal') return { props: { ...props, inline: true }, options: OVERLAY };
    if (entry.component === 'button') return button(entry, props);

    return { props, options: {} };
}

/** Str::title(), for an icon name. */
const title = (name) => name.replace(/(^|[^a-zA-Z])([a-z])/g, (_, before, letter) => before + letter.toUpperCase());

/**
 * Two Blade bugs, reported and not copied: the button writes type="button" on an <a> and a
 * <div> (index.blade.php hands `type` to button.abstract, where only <button> takes it), and
 * href="" on a link given none, which reloads the page when clicked.
 *
 * Blade names an icon-only button after its Heroicon (aria-label="Trash"); the packages take
 * any icon and cannot name it: the app passes aria-label, as the case does here.
 */
function button(entry, props) {
    const bladeOnly = [];
    if (props.as === 'a' || props.as === 'div' || props.href) bladeOnly.push('type');
    if (props.as === 'a' && !props.href) bladeOnly.push('href');
    if (typeof entry.props.icon === 'string' && !entry.props.iconAfter && entry.slot == null) props['aria-label'] = title(entry.props.icon);

    return { props, options: bladeOnly.length ? { bladeOnly: { root: bladeOnly } } : {} };
}
