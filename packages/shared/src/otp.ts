import { componentDefault, input as inputPack, otpGroupRounded, otpInputRounded, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx } from './utils';

/**
 * The one-time code, for the component packages: the classes packages/laravel/resources/views/neura/otp
 * writes, and the rules its Alpine side runs: which boxes take a key, what a typed or pasted
 * character does, where the focus goes.
 */

export const OTP_ROOT_CLASS = 'contents';
export const OTP_GROUP_CLASS = 'text-start';
export const OTP_ERROR_CLASS = 'text-sm text-danger-500 mt-2 font-medium';
/** <neura::otp.separator>: a short line between two groups of boxes (a separator alone is as wide as its row). Its class goes on the line in it too. */
export const OTP_SEPARATOR_CLASS = 'w-4! shrink-0 mx-1.5! [&>*]:mx-0!';

/** The row of boxes: the corners on either side of a separator, from config('neura-kit.otp.rounded'). */
export const otpRowClass = (config: NeuraKitStyleConfig = {}) =>
    cx('flex items-center -space-x-px', ...otpGroupRounded(componentDefault('otp', 'rounded', config), config));

/** A digit box, as <neura::otp.input> writes it; red when `invalid`. */
export function otpInputClass(invalid: boolean, config: NeuraKitStyleConfig = {}) {
    const colors = inputPack.color.base;
    const [first, last] = otpInputRounded(componentDefault('otp', 'rounded', config), config);

    return cx(
        first,
        last,
        'text-center text-base max-w-12 w-full h-12',
        'bg-surface',
        'text-fg placeholder:text-neutral-400 dark:placeholder:text-neutral-500',
        !invalid && colors.border,
        !invalid && colors.focus,
        invalid && colors.invalid,
        'focus:outline-none',
        'transition-all duration-fast ease-standard',
        shadowClass(componentDefault('otp', 'shadow', config), config),
        'disabled:shadow-none disabled:opacity-50 disabled:cursor-not-allowed',
        'border focus:z-10',
    );
}

/** "Digit 2 of 6", each box's name. */
export const otpBoxLabel = (t: (key: string) => string, index: number, count: number) => `${t('digit')} ${index + 1} ${t('of')} ${count}`;

/**
 * The boxes that take a key once the code is drawn: the filled ones, and the one after
 * them. The others wait, disabled, for the code to reach them.
 */
export const otpOpenBoxes = (chars: string[], count: number) => Array.from({ length: count }, (_, index) => index <= chars.length);

/** The characters of a code given from outside, one per box. */
export const otpChars = (code: unknown, count: number) => (code === null || code === undefined ? [] : Array.from(String(code)).slice(0, count));

/** What `allowedPattern` lets in: a typed box's value whole, and each character of a paste. */
export function otpPattern(pattern: string) {
    const whole = new RegExp(`^${pattern}$`);
    const any = new RegExp(pattern);

    return { typed: (value: string) => whole.test(value), pasted: (text: string) => Array.from(text).filter((char) => any.test(char)) };
}

/** The code the boxes hold: their values one after the other, an empty box left out. */
export const otpCode = (values: string[]) => values.map((value) => value || '').join('');

/**
 * Goes to a box at once: a frame later, a key that comes sooner would reach the box just
 * left, which is full, and be lost. A box only now opened is still drawn disabled, and
 * would refuse the focus: it opens here.
 */
export function otpGo(box: HTMLInputElement | null | undefined) {
    if (!box) return;
    box.disabled = false;
    box.focus();
    box.select();
}

/**
 * Selects the character of a box that takes the focus or a click, so that the next one typed
 * replaces it: once the click is over, as the browser puts the caret down after its event;
 * not when the focus has moved on, or a character came, meanwhile.
 */
export function otpSelect(box: HTMLInputElement) {
    const { value } = box;
    const select = () => {
        if ((box.getRootNode() as Document | ShadowRoot).activeElement === box && box.value === value) box.select();
    };

    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(select);
    else setTimeout(select, 16);
}

/**
 * The box the arrows go to, as $focus.within(the group).next() and .prev() find it: the next
 * or the previous box that takes the focus (a disabled one does not), none past the ends.
 */
export function otpStep(open: boolean[], from: number, direction: 1 | -1): number | null {
    for (let index = from + direction; index >= 0 && index < open.length; index += direction) {
        if (open[index]) return index;
    }

    return null;
}
