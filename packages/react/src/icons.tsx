import type { SVGProps } from 'react';
import { OUTLINE_PATHS, X_MARK_PATH } from '../../shared/src/icons';
import type { DialogIcon } from '../../shared/src/classes';

/** The icons the components draw (shared/src/icons.ts); apps pass their own to `icon`. */

type IconProps = SVGProps<SVGSVGElement>;

/** A Heroicons outline icon, by name. */
export function OutlineIcon({ name, ...props }: IconProps & { name: DialogIcon }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" {...props}>
            <path d={OUTLINE_PATHS[name]} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

/** Heroicons mini x-mark: what <neura::button icon="x-mark" size="sm"> draws. */
export function XMarkIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            <path d={X_MARK_PATH} />
        </svg>
    );
}
