import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { beginsDialCode, fromAbroad, isBeginning, writeTyped } from '../../laravel/resources/js/shared/phone-typing';
import { cx, own, phpTruthy } from './utils';

/**
 * <neura::phone-input> (packages/laravel/resources/views/neura/phone-input/index.blade.php): what the view works
 * out in PHP, and its Alpine script (packages/laravel/resources/js/features/forms/phone-input.ts), step for step,
 * outside Alpine. A country picker (flag and dial code) beside a number field that formats as
 * it is typed and checks the number on blur; what it holds is the full number (+33612345678).
 */

export interface PhoneCountry {
    code: string;
    name: string;
    dialCode: string;
    flag: string;
    pattern?: RegExp;
    format?: string;
    example?: string;
    minLength?: number;
    maxLength?: number;
    /** What is dialled before a number inside the country, and not from abroad: 0 in France, 06 in Hungary. */
    nationalPrefix?: string;
    /** The area codes that are its own, where countries share a dial code. */
    areas?: RegExp;
}

// The script's countries (its COUNTRIES), pinned to it by the package tests.
export const PHONE_COUNTRIES: PhoneCountry[] = [
    // North America
    { code: 'US', name: 'United States', dialCode: '1', flag: '🇺🇸', pattern: /^[2-9]\d{2}[2-9]\d{6}$/, format: '(###) ###-####', example: '(201) 555-0123', minLength: 10, maxLength: 10, nationalPrefix: '1' },
    { code: 'CA', name: 'Canada', dialCode: '1', flag: '🇨🇦', pattern: /^[2-9]\d{2}[2-9]\d{6}$/, format: '(###) ###-####', example: '(416) 555-0123', minLength: 10, maxLength: 10, nationalPrefix: '1', areas: /^(?:204|2[23]6|2[48]9|25[07]|263|306|343|354|36[578]|382|403|41[68]|4[26]8|43[178]|450|474|506|51[49]|548|579|58[147]|604|6[18]3|639|647|672|70[59]|742|753|778|78[02]|8[06]7|819|825|87[39]|90[25]|942)/ },
    { code: 'MX', name: 'Mexico', dialCode: '52', flag: '🇲🇽', pattern: /^\d{10}$/, format: '## #### ####', example: '55 1234 5678', minLength: 10, maxLength: 10 },
    
    // Europe
    { code: 'GB', name: 'United Kingdom', dialCode: '44', flag: '🇬🇧', pattern: /^[1-9]\d{9,10}$/, format: '#### ######', example: '7911 123456', minLength: 10, maxLength: 11, nationalPrefix: '0' },
    { code: 'FR', name: 'France', dialCode: '33', flag: '🇫🇷', pattern: /^[1-9]\d{8}$/, format: '# ## ## ## ##', example: '6 12 34 56 78', minLength: 9, maxLength: 10, nationalPrefix: '0' },
    { code: 'DE', name: 'Germany', dialCode: '49', flag: '🇩🇪', pattern: /^[1-9]\d{6,14}$/, format: '### ########', example: '151 12345678', minLength: 7, maxLength: 15, nationalPrefix: '0' },
    { code: 'IT', name: 'Italy', dialCode: '39', flag: '🇮🇹', pattern: /^[0-9]\d{5,11}$/, format: '### ### ####', example: '312 345 6789', minLength: 6, maxLength: 12 },
    { code: 'ES', name: 'Spain', dialCode: '34', flag: '🇪🇸', pattern: /^[6-9]\d{8}$/, format: '### ### ###', example: '612 345 678', minLength: 9, maxLength: 9 },
    { code: 'PT', name: 'Portugal', dialCode: '351', flag: '🇵🇹', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '912 345 678', minLength: 9, maxLength: 9 },
    { code: 'NL', name: 'Netherlands', dialCode: '31', flag: '🇳🇱', pattern: /^[1-9]\d{8}$/, format: '# ########', example: '6 12345678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'BE', name: 'Belgium', dialCode: '32', flag: '🇧🇪', pattern: /^[1-9]\d{7,8}$/, format: '### ## ## ##', example: '470 12 34 56', minLength: 8, maxLength: 9, nationalPrefix: '0' },
    { code: 'CH', name: 'Switzerland', dialCode: '41', flag: '🇨🇭', pattern: /^[1-9]\d{8}$/, format: '## ### ## ##', example: '76 123 45 67', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'AT', name: 'Austria', dialCode: '43', flag: '🇦🇹', pattern: /^[1-9]\d{6,13}$/, format: '### ########', example: '664 1234567', minLength: 7, maxLength: 14, nationalPrefix: '0' },
    { code: 'PL', name: 'Poland', dialCode: '48', flag: '🇵🇱', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '512 345 678', minLength: 9, maxLength: 9 },
    { code: 'SE', name: 'Sweden', dialCode: '46', flag: '🇸🇪', pattern: /^[1-9]\d{6,12}$/, format: '## ### ## ##', example: '70 123 45 67', minLength: 7, maxLength: 13, nationalPrefix: '0' },
    { code: 'NO', name: 'Norway', dialCode: '47', flag: '🇳🇴', pattern: /^[2-9]\d{7}$/, format: '### ## ###', example: '406 12 345', minLength: 8, maxLength: 8 },
    { code: 'DK', name: 'Denmark', dialCode: '45', flag: '🇩🇰', pattern: /^[2-9]\d{7}$/, format: '## ## ## ##', example: '20 12 34 56', minLength: 8, maxLength: 8 },
    { code: 'FI', name: 'Finland', dialCode: '358', flag: '🇫🇮', pattern: /^[1-9]\d{5,11}$/, format: '## ### ####', example: '40 123 4567', minLength: 6, maxLength: 12, nationalPrefix: '0' },
    { code: 'IE', name: 'Ireland', dialCode: '353', flag: '🇮🇪', pattern: /^[1-9]\d{6,9}$/, format: '## ### ####', example: '85 123 4567', minLength: 7, maxLength: 10, nationalPrefix: '0' },
    { code: 'GR', name: 'Greece', dialCode: '30', flag: '🇬🇷', pattern: /^[2-9]\d{9}$/, format: '### ### ####', example: '691 234 5678', minLength: 10, maxLength: 10 },
    { code: 'CZ', name: 'Czech Republic', dialCode: '420', flag: '🇨🇿', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '601 234 567', minLength: 9, maxLength: 9 },
    { code: 'RO', name: 'Romania', dialCode: '40', flag: '🇷🇴', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '712 345 678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'HU', name: 'Hungary', dialCode: '36', flag: '🇭🇺', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '20 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '06' },
    { code: 'UA', name: 'Ukraine', dialCode: '380', flag: '🇺🇦', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '50 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'RU', name: 'Russia', dialCode: '7', flag: '🇷🇺', pattern: /^[1-9]\d{9}$/, format: '### ###-##-##', example: '912 345-67-89', minLength: 10, maxLength: 10, nationalPrefix: '8' },
    
    // Asia
    { code: 'CN', name: 'China', dialCode: '86', flag: '🇨🇳', pattern: /^1[3-9]\d{9}$/, format: '### #### ####', example: '131 2345 6789', minLength: 11, maxLength: 11, nationalPrefix: '0' },
    { code: 'JP', name: 'Japan', dialCode: '81', flag: '🇯🇵', pattern: /^[1-9]\d{8,9}$/, format: '##-####-####', example: '90-1234-5678', minLength: 9, maxLength: 10, nationalPrefix: '0' },
    { code: 'KR', name: 'South Korea', dialCode: '82', flag: '🇰🇷', pattern: /^[1-9]\d{8,9}$/, format: '##-####-####', example: '10-1234-5678', minLength: 9, maxLength: 10, nationalPrefix: '0' },
    { code: 'IN', name: 'India', dialCode: '91', flag: '🇮🇳', pattern: /^[6-9]\d{9}$/, format: '##### #####', example: '98765 43210', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'PK', name: 'Pakistan', dialCode: '92', flag: '🇵🇰', pattern: /^[1-9]\d{9}$/, format: '### #######', example: '300 1234567', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'BD', name: 'Bangladesh', dialCode: '880', flag: '🇧🇩', pattern: /^1[3-9]\d{8}$/, format: '#### ######', example: '1712 345678', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'ID', name: 'Indonesia', dialCode: '62', flag: '🇮🇩', pattern: /^[1-9]\d{8,11}$/, format: '### #### ####', example: '812 3456 7890', minLength: 9, maxLength: 12, nationalPrefix: '0' },
    { code: 'MY', name: 'Malaysia', dialCode: '60', flag: '🇲🇾', pattern: /^[1-9]\d{7,9}$/, format: '##-### ####', example: '12-345 6789', minLength: 8, maxLength: 10, nationalPrefix: '0' },
    { code: 'SG', name: 'Singapore', dialCode: '65', flag: '🇸🇬', pattern: /^[689]\d{7}$/, format: '#### ####', example: '8123 4567', minLength: 8, maxLength: 8 },
    { code: 'TH', name: 'Thailand', dialCode: '66', flag: '🇹🇭', pattern: /^[1-9]\d{8}$/, format: '##-###-####', example: '81-234-5678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'VN', name: 'Vietnam', dialCode: '84', flag: '🇻🇳', pattern: /^[1-9]\d{8,9}$/, format: '### ### ####', example: '912 345 678', minLength: 9, maxLength: 10, nationalPrefix: '0' },
    { code: 'PH', name: 'Philippines', dialCode: '63', flag: '🇵🇭', pattern: /^[1-9]\d{9}$/, format: '### ### ####', example: '917 123 4567', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'HK', name: 'Hong Kong', dialCode: '852', flag: '🇭🇰', pattern: /^[2-9]\d{7}$/, format: '#### ####', example: '5123 4567', minLength: 8, maxLength: 8 },
    { code: 'TW', name: 'Taiwan', dialCode: '886', flag: '🇹🇼', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '912 345 678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    
    // Middle East
    { code: 'AE', name: 'United Arab Emirates', dialCode: '971', flag: '🇦🇪', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '50 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'SA', name: 'Saudi Arabia', dialCode: '966', flag: '🇸🇦', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '50 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'IL', name: 'Israel', dialCode: '972', flag: '🇮🇱', pattern: /^[1-9]\d{8}$/, format: '##-###-####', example: '50-123-4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'TR', name: 'Turkey', dialCode: '90', flag: '🇹🇷', pattern: /^[1-9]\d{9}$/, format: '### ### ## ##', example: '532 123 45 67', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'QA', name: 'Qatar', dialCode: '974', flag: '🇶🇦', pattern: /^[1-9]\d{7}$/, format: '#### ####', example: '3312 3456', minLength: 8, maxLength: 8 },
    { code: 'KW', name: 'Kuwait', dialCode: '965', flag: '🇰🇼', pattern: /^[1-9]\d{7}$/, format: '#### ####', example: '5000 1234', minLength: 8, maxLength: 8 },
    { code: 'OM', name: 'Oman', dialCode: '968', flag: '🇴🇲', pattern: /^[1-9]\d{7}$/, format: '#### ####', example: '9212 3456', minLength: 8, maxLength: 8 },
    { code: 'BH', name: 'Bahrain', dialCode: '973', flag: '🇧🇭', pattern: /^[1-9]\d{7}$/, format: '#### ####', example: '3600 1234', minLength: 8, maxLength: 8 },
    { code: 'JO', name: 'Jordan', dialCode: '962', flag: '🇯🇴', pattern: /^[1-9]\d{8}$/, format: '# #### ####', example: '7 9012 3456', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'LB', name: 'Lebanon', dialCode: '961', flag: '🇱🇧', pattern: /^[1-9]\d{6,7}$/, format: '## ### ###', example: '71 123 456', minLength: 7, maxLength: 8, nationalPrefix: '0' },
    
    // Africa
    { code: 'EG', name: 'Egypt', dialCode: '20', flag: '🇪🇬', pattern: /^[1-9]\d{9}$/, format: '### ### ####', example: '100 123 4567', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'ZA', name: 'South Africa', dialCode: '27', flag: '🇿🇦', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '71 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'NG', name: 'Nigeria', dialCode: '234', flag: '🇳🇬', pattern: /^[1-9]\d{9}$/, format: '### ### ####', example: '802 123 4567', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'KE', name: 'Kenya', dialCode: '254', flag: '🇰🇪', pattern: /^[1-9]\d{8}$/, format: '### ######', example: '712 345678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'MA', name: 'Morocco', dialCode: '212', flag: '🇲🇦', pattern: /^[1-9]\d{8}$/, format: '### ## ## ##', example: '612 34 56 78', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'TN', name: 'Tunisia', dialCode: '216', flag: '🇹🇳', pattern: /^[1-9]\d{7}$/, format: '## ### ###', example: '20 123 456', minLength: 8, maxLength: 8 },
    { code: 'DZ', name: 'Algeria', dialCode: '213', flag: '🇩🇿', pattern: /^[1-9]\d{8}$/, format: '### ## ## ##', example: '551 23 45 67', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'GH', name: 'Ghana', dialCode: '233', flag: '🇬🇭', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '23 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    
    // Oceania
    { code: 'AU', name: 'Australia', dialCode: '61', flag: '🇦🇺', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '412 345 678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'NZ', name: 'New Zealand', dialCode: '64', flag: '🇳🇿', pattern: /^[1-9]\d{7,9}$/, format: '## ### ####', example: '21 123 4567', minLength: 8, maxLength: 10, nationalPrefix: '0' },
    
    // South America
    { code: 'BR', name: 'Brazil', dialCode: '55', flag: '🇧🇷', pattern: /^[1-9]\d{9,10}$/, format: '## #####-####', example: '11 91234-5678', minLength: 10, maxLength: 11, nationalPrefix: '0' },
    { code: 'AR', name: 'Argentina', dialCode: '54', flag: '🇦🇷', pattern: /^[1-9]\d{9}$/, format: '## ####-####', example: '11 1234-5678', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'CL', name: 'Chile', dialCode: '56', flag: '🇨🇱', pattern: /^[1-9]\d{8}$/, format: '# #### ####', example: '9 1234 5678', minLength: 9, maxLength: 9 },
    { code: 'CO', name: 'Colombia', dialCode: '57', flag: '🇨🇴', pattern: /^[1-9]\d{9}$/, format: '### ### ####', example: '301 234 5678', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'PE', name: 'Peru', dialCode: '51', flag: '🇵🇪', pattern: /^[1-9]\d{8}$/, format: '### ### ###', example: '912 345 678', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'VE', name: 'Venezuela', dialCode: '58', flag: '🇻🇪', pattern: /^[1-9]\d{9}$/, format: '### ###-####', example: '412 123-4567', minLength: 10, maxLength: 10, nationalPrefix: '0' },
    { code: 'EC', name: 'Ecuador', dialCode: '593', flag: '🇪🇨', pattern: /^[1-9]\d{8}$/, format: '## ### ####', example: '99 123 4567', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'UY', name: 'Uruguay', dialCode: '598', flag: '🇺🇾', pattern: /^[1-9]\d{7}$/, format: '#### ####', example: '9412 3456', minLength: 8, maxLength: 8, nationalPrefix: '0' },
    { code: 'PY', name: 'Paraguay', dialCode: '595', flag: '🇵🇾', pattern: /^[1-9]\d{8}$/, format: '### ######', example: '961 456789', minLength: 9, maxLength: 9, nationalPrefix: '0' },
    { code: 'BO', name: 'Bolivia', dialCode: '591', flag: '🇧🇴', pattern: /^[1-9]\d{7}$/, format: '# #######', example: '7 1234567', minLength: 8, maxLength: 8, nationalPrefix: '0' },
];

/** The area codes no country has for its own: the free numbers of +1. */
const SHARED_AREAS = /^8(00|33|44|55|66|77|88)/;

export interface PhoneInputProps {
    name?: string | null;
    placeholder?: string | null;
    defaultCountry?: string | null;
    preferredCountries?: string[] | null;
    onlyCountries?: string[] | null;
    excludeCountries?: string[] | null;
    showFlags?: unknown;
    showDialCode?: unknown;
    searchable?: unknown;
    searchPlaceholder?: string | null;
    disabled?: unknown;
    invalid?: unknown;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    autoFormat?: unknown;
    validateOnBlur?: unknown;
}

export const PHONE_FLAG_CLASS = 'text-lg leading-none';
export const PHONE_DIAL_CLASS = 'text-sm font-medium text-neutral-700 dark:text-neutral-300 whitespace-nowrap';
export const PHONE_CHEVRON_CLASS = 'w-4 h-4 text-neutral-400 transition-transform duration-fast ease-standard';
export const PHONE_MESSAGE_CLASS = 'mt-1 text-xs';
export const PHONE_VALID_CLASS = 'text-green-600 dark:text-green-400';
export const PHONE_WRONG_CLASS = 'text-red-600 dark:text-red-400';
export const PHONE_SEARCH_ROW_CLASS = 'p-2 border-b border-separator';
export const PHONE_LIST_CLASS = 'overflow-y-auto max-h-60';
export const PHONE_OPTION_CLASS = 'w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-hover transition-colors duration-fast ease-standard';
export const PHONE_FOCUSED_CLASS = 'bg-primary-50 dark:bg-primary-950';
export const PHONE_SELECTED_CLASS = 'bg-primary-100 dark:bg-primary-900';
export const PHONE_OPTION_FLAG_CLASS = 'text-lg';
export const PHONE_OPTION_NAME_CLASS = 'flex-1 text-sm text-fg';
export const PHONE_OPTION_DIAL_CLASS = 'text-sm text-fg-muted';
export const PHONE_RULE_CLASS = 'border-b border-separator my-1';
export const PHONE_EMPTY_CLASS = 'px-3 py-4 text-center text-sm text-fg-muted';

/** The validation message's x-transition (enter only: it hides at once). */
export const PHONE_MESSAGE_MOTION = {
    enter: 'transition ease-enter duration-standard',
    enterFrom: 'opacity-0 -translate-y-1',
    enterTo: 'opacity-100 translate-y-0',
    leave: '',
    leaveFrom: '',
    leaveTo: '',
};

const list = (value: unknown): string[] | null => (Array.isArray(value) ? value.map(String) : null);

/** The view's settings: its classes, texts and what its script reads. */
export function phoneInputSettings(props: PhoneInputProps, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('input', name, config) as string | null;
    const sizes = inputPack.size as Record<string, string>;
    const colors = inputPack.color.base;
    const invalid = phpTruthy(props.invalid ?? false);
    const rounded = roundedClass(props.rounded ?? read('rounded'), config);
    const shadow = shadowClass(props.shadow ?? read('shadow'), config);
    const size = own(sizes, (props.size ?? read('size')) || 'md', sizes.md);

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        placeholder: props.placeholder ?? null,
        searchPlaceholder: props.searchPlaceholder ?? null,
        showFlags: phpTruthy(props.showFlags ?? true),
        showDialCode: phpTruthy(props.showDialCode ?? true),
        searchable: phpTruthy(props.searchable ?? true),
        engine: {
            defaultCountry: props.defaultCountry === undefined ? 'US' : props.defaultCountry,
            preferredCountries: list(props.preferredCountries ?? ['US', 'GB', 'FR', 'DE', 'CA']) ?? [],
            onlyCountries: list(props.onlyCountries),
            excludeCountries: list(props.excludeCountries),
            searchable: !!(props.searchable ?? true),
            disabled: !!(props.disabled ?? false),
            autoFormat: !!(props.autoFormat ?? true),
            validateOnBlur: !!(props.validateOnBlur ?? true),
        },
        frame: cx('isolate relative flex items-stretch w-full disabled:shadow-none transition-colors duration-fast ease-standard', rounded),
        trigger: cx(
            'flex items-center gap-1.5 px-3 border border-r-0 bg-surface',
            'hover:bg-hover transition-colors duration-fast ease-standard',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
            'disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
            !invalid && colors.border,
            !invalid && colors.focus,
            invalid && colors.invalid,
            rounded,
            'rounded-r-none',
        ),
        control: cx(
            'z-10',
            'flex-1 inline-block border w-full text-fg disabled:text-fg-muted',
            'placeholder-neutral-400 disabled:placeholder-neutral-400/70',
            'dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
            'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
            'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
            shadow,
            'disabled:shadow-none',
            'focus:ring-offset-0 focus:outline-none',
            !invalid && colors.border,
            !invalid && colors.focus,
            invalid && colors.invalid,
            size,
            rounded,
            'rounded-l-none',
        ),
        panel: cx(
            'nk-menu-motion absolute z-50 mt-1 w-72 max-h-80 overflow-hidden bg-surface border border-edge',
            roundedClass(componentDefault('popup', 'rounded', config) as string | null, config),
            shadowClass(componentDefault('popup', 'shadow', config) as string | null, config),
        ),
        search: cx(
            'w-full px-3 py-2 text-sm bg-surface-inset border border-edge focus:outline-none focus:ring-2 focus:ring-primary-500 text-fg placeholder-neutral-400 dark:placeholder-neutral-500',
            roundedClass(read('rounded'), config),
        ),
    };
}

export type PhoneInputSettings = ReturnType<typeof phoneInputSettings>;
export type PhoneEngineOptions = PhoneInputSettings['engine'];

/** The countries offered: those kept and not left out, by name (the script's `countries`). */
export function phoneCountries(options: Pick<PhoneEngineOptions, 'onlyCountries' | 'excludeCountries'>): PhoneCountry[] {
    let all = [...PHONE_COUNTRIES];
    if (options.onlyCountries && options.onlyCountries.length > 0) all = all.filter((c) => options.onlyCountries!.includes(c.code));
    if (options.excludeCountries && options.excludeCountries.length > 0) all = all.filter((c) => !options.excludeCountries!.includes(c.code));
    return all.sort((a, b) => a.name.localeCompare(b.name));
}

export interface PhoneInputState {
    open: boolean;
    search: string;
    nationalNumber: string;
    country: PhoneCountry | null;
    /** A number the field can't read (a dial code not offered, a short number), sent as it is until another is typed. */
    kept: string | null;
    focusedIndex: number;
    isValid: boolean;
    validationMessage: string;
    touched: boolean;
}

/** Where the field meets the page: its elements, a redraw, Alpine's held $nextTick, the app. */
export interface PhoneInputHost {
    tel(): HTMLInputElement | null;
    searchField(): HTMLInputElement | null;
    render(): void;
    /** $nextTick, once the components drew the change: held while the panel's transition starts. */
    afterDraw(fn: () => void): void;
    /** The full number changed (the view's $wire.set). */
    changed(full: string): void;
}

/** The full number: +, the dial code and the digits ('' without a country or a number); one kept, as it is. */
export function phoneFullNumber(state: Pick<PhoneInputState, 'country' | 'nationalNumber' | 'kept'>): string {
    const digits = state.nationalNumber.replace(/\D/g, '');

    return state.kept ?? (!state.country || !digits || isBeginning(digits) ? '' : `+${state.country.dialCode}${digits}`);
}

/**
 * A number without what is dialled before it inside its country. Numbers begin with 8 in Russia,
 * and a 1 may be the start of one mistyped in America: those go once there is a digit too many.
 */
export function withoutTrunk(country: PhoneCountry | null, digits: string): string {
    const prefix = country?.nationalPrefix;
    if (!prefix || !digits.startsWith(prefix)) return digits;

    return prefix.startsWith('0') || digits.length > (country!.maxLength ?? 0) ? digits.substring(prefix.length) : digits;
}

const isOf = ({ pattern, minLength = 0, maxLength = Infinity }: PhoneCountry, digits: string) => digits.length >= minLength && digits.length <= maxLength && (!pattern || pattern.test(digits));

export function createPhoneInput(host: PhoneInputHost, options: () => PhoneEngineOptions, value?: string | null) {
    let countries = phoneCountries(options());
    let alive = true;
    let lastSynced = '';
    /** The last country known: a number typed with no dial code is one of its own. */
    let home: PhoneCountry | null = null;
    /** The digits that were there, while a dial code is typed before them. */
    let behind = '';
    const state: PhoneInputState = { open: false, search: '', nationalNumber: '', country: null, kept: null, focusedIndex: 0, isValid: false, validationMessage: '', touched: false };

    const searching = () => state.search.trim() !== '';
    const preferred = () => options().preferredCountries.map((code) => countries.find((c) => c.code === code)).filter((c): c is PhoneCountry => c !== undefined);
    const filtered = () => {
        if (!searching()) return countries.filter((c) => !options().preferredCountries.includes(c.code));
        const term = state.search.toLowerCase().trim();
        return countries.filter((c) => c.name.toLowerCase().includes(term) || c.dialCode.includes(term) || c.code.toLowerCase().includes(term));
    };
    const full = () => phoneFullNumber(state);

    /** x-model's effect: the field shows the number, written only where it differs. */
    const write = () => {
        const tel = host.tel();
        if (tel && tel.value !== state.nationalNumber) tel.value = state.nationalNumber;
    };

    const format = () => {
        const country = state.country;
        if (!country?.format || !state.nationalNumber || state.kept !== null) return;
        const digits = state.nationalNumber.replace(/\D/g, '');
        let formatted = '';
        let index = 0;
        for (const char of country.format) {
            if (index >= digits.length) break;
            if (char === '#') formatted += digits[index++];
            else formatted += char;
        }
        if (index < digits.length) formatted += digits.substring(index);
        state.nationalNumber = formatted.trim();
    };

    const validate = (): boolean => {
        const country = state.country;
        const fail = (message: string) => {
            state.isValid = false;
            state.validationMessage = message;
            return false;
        };
        if (!country) return fail('');
        const digits = withoutTrunk(country, state.nationalNumber.replace(/\D/g, ''));
        if (!digits) return fail('');
        const { pattern, minLength, maxLength, name } = country;
        if (minLength && digits.length < minLength) return fail(`Phone number is too short for ${name}`);
        if (maxLength && digits.length > maxLength) return fail(`Phone number is too long for ${name}`);
        if (pattern && !pattern.test(digits)) return fail(`Invalid phone number format for ${name}`);
        state.isValid = true;
        state.validationMessage = 'Valid phone number';
        return true;
    };

    const sync = () => {
        const value = full();
        if (value === lastSynced) return;
        lastSynced = value;
        host.changed(value);
    };

    /**
     * An international number's digits read: its country (the one whose area code it has, else the one
     * shown, for an area code they share) and what follows the dial code. Null: none offered has it.
     */
    const read = (digits: string): { country: PhoneCountry; rest: string } | null => {
        for (let length = 4; length >= 1; length--) {
            const sharing = countries.filter((c) => c.dialCode === digits.substring(0, length));
            if (!sharing.length) continue;
            const rest = digits.substring(length);
            const shown = state.country ?? home;
            const own = sharing.find((c) => c.areas?.test(rest));
            const kept = rest.length < 3 || SHARED_AREAS.test(rest) ? sharing.find((c) => c === shown) : null;
            return { country: own ?? kept ?? sharing.find((c) => !c.areas) ?? sharing[0], rest };
        }
        return null;
    };

    /** parseFullNumber(): the app's number, international or as dialled inside the country shown; any other is kept. */
    const parse = (number: string) => {
        state.kept = null;
        behind = '';
        const international = fromAbroad(number);
        const abroad = international !== null ? read(international) : null;
        const country = abroad?.country ?? state.country ?? home;
        // `+44 (0)7911…`: the 0 is for those who dial inside the country.
        const digits = withoutTrunk(country, abroad?.rest ?? number.replace(/\D/g, ''));

        if (!number || abroad || (country && isOf(country, digits))) {
            state.country = home = country;
            state.nationalNumber = number ? digits : '';
            if (options().autoFormat) format();
        } else {
            state.country = international !== null ? null : country;
            state.nationalNumber = state.kept = number;
        }
        lastSynced = full();
    };

    state.country = home = countries.find((c) => c.code === options().defaultCountry) ?? null;
    if (value) parse(String(value));

    const close = () => {
        state.open = false;
        state.search = '';
    };

    const select = (country: PhoneCountry) => {
        if (state.kept !== null) state.nationalNumber = withoutTrunk(country, state.kept.replace(/\D/g, ''));
        state.kept = null;
        behind = '';
        state.country = home = country;
        write();
        close();
        host.tel()?.focus();
        validate();
        sync();
        host.render();
    };

    const total = () => (searching() ? filtered().length : preferred().length + filtered().length);

    return {
        state,
        get fullNumber() {
            return full();
        },
        get preferred() {
            return preferred();
        },
        get filtered() {
            return filtered();
        },
        get searching() {
            return searching();
        },
        /** Where a preferred country sits in the highlight's count (getCountryIndex()). */
        indexOf(code: string): number {
            const pref = preferred().findIndex((c) => c.code === code);
            if (pref >= 0 && !searching()) return pref;
            const main = filtered().findIndex((c) => c.code === code);
            return searching() ? main : main + preferred().length;
        },
        attach() {
            alive = true;
            write();
        },
        destroy() {
            alive = false;
        },
        /** New options: the countries offered again, the country kept if still offered. */
        refresh() {
            const number = full();
            countries = phoneCountries(options());
            if (home && !countries.includes(home)) home = null;
            if (state.country && !countries.includes(state.country)) state.country = null;
            // Read again: its country may be offered now, or no longer be.
            if (!state.country && number) parse(number);
            write();
            host.render();
        },
        toggle() {
            if (!alive || options().disabled) return;
            state.open = !state.open;
            state.search = '';
            state.focusedIndex = 0;
            host.render();
            if (state.open && options().searchable) {
                host.afterDraw(() => host.searchField()?.focus());
            }
        },
        close() {
            if (!state.open && !state.search) return;
            close();
            host.render();
        },
        select(country: PhoneCountry) {
            if (alive) select(country);
        },
        hover(index: number) {
            if (state.focusedIndex === index) return;
            state.focusedIndex = index;
            host.render();
        },
        search(text: string) {
            state.search = text;
            state.focusedIndex = 0;
            host.render();
        },
        next() {
            const count = total();
            if (!count) return;
            state.focusedIndex = (state.focusedIndex + 1) % count;
            host.render();
        },
        previous() {
            const count = total();
            if (!count) return;
            state.focusedIndex = (state.focusedIndex - 1 + count) % count;
            host.render();
        },
        selectFocused() {
            const shown = searching() ? filtered() : [...preferred(), ...filtered()];
            const country = shown[state.focusedIndex];
            if (country && alive) select(country);
        },
        /**
         * Typed in the field: only digits and ( ) - . and spaces, the national prefix taken off, then
         * formatted. One typed or pasted with its + or its 00 names its country. `forward`: what follows
         * the caret was deleted.
         */
        input(raw: string, forward = false) {
            if (!alive) return;
            let text = raw.replace(/[^\d\s\-().]/g, '');
            let digits = text.replace(/\D/g, '');
            const international = fromAbroad(raw);
            const there = behind || (state.kept === null ? state.nationalNumber.replace(/\D/g, '') : '');
            behind = beginsDialCode(international, there, countries.map((c) => c.dialCode)) ? there : '';
            const abroad = international !== null && !behind ? read(international) : null;
            state.kept = null;
            if (international !== null && !abroad) {
                if (!behind) state.country = null;
                state.kept = international && `+${international}`;
                text = raw.trim().startsWith('+') ? `+${text.trim()}` : `+${international}`;
            } else {
                if (abroad) text = digits = abroad.rest;
                state.country = home = abroad?.country ?? state.country ?? home;
                const own = isBeginning(digits) ? digits : withoutTrunk(state.country, digits);
                if (own !== digits) text = own;
            }
            state.nationalNumber = text;
            if (options().autoFormat) format();
            const tel = host.tel();
            if (tel) writeTyped(tel, state.nationalNumber, forward);
            // Until the dial code is one, the number is the one before.
            if (!behind) sync();
            host.render();
        },
        blur() {
            if (!alive) return;
            state.touched = true;
            // A + left alone before the number says nothing.
            if (behind && state.kept === `+${behind}`) {
                state.kept = null;
                state.nationalNumber = behind;
            }
            behind = '';
            if (options().autoFormat) format();
            if (options().validateOnBlur) validate();
            write();
            sync();
            host.render();
        },
        /** The app's number, when it changes: its own last one comes back as it is. */
        setValue(next: string | null | undefined) {
            if (!alive) return;
            const number = next === null || next === undefined ? '' : String(next);
            if (number === lastSynced) return;
            if (number.replace(/\D/g, '') === full().replace(/\D/g, '')) return;
            parse(number);
            write();
            host.render();
        },
        /** Its form set back: `first`, the number it began with, or the app's, written in the field again. */
        back(first?: string | null) {
            if (!alive) return;
            if (first !== undefined) {
                parse(first === null ? '' : String(first));
                state.touched = false;
                state.validationMessage = '';
            }
            write();
            host.render();
        },
        /** isValidNumber(), as the script offers it. */
        validate(): boolean {
            const valid = validate();
            host.render();
            return valid;
        },
    };
}

export type PhoneInputEngine = ReturnType<typeof createPhoneInput>;

/**
 * x-on:click.outside as Alpine runs it: a click on the page, outside the root, closes; not one
 * on something already gone, nor while the root takes no room.
 */
export function listenOutside(root: () => HTMLElement | null, fn: () => void): () => void {
    const click = (event: MouseEvent) => {
        const el = root();
        const target = event.target as Node | null;
        if (!el || !target || el.contains(target)) return;
        if (target.isConnected === false) return;
        if (el.offsetWidth < 1 && el.offsetHeight < 1) return;
        fn();
    };
    document.addEventListener('click', click);

    return () => document.removeEventListener('click', click);
}
