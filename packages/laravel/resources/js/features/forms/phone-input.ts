import { onFormReset } from '../../shared/form-reset';
import { beginsDialCode, fromAbroad, isBeginning, writeTyped } from '../../shared/phone-typing';

interface Country {
    code: string;
    name: string;
    dialCode: string;
    flag: string;
    pattern?: RegExp;
    format?: string;
    example?: string;
    minLength?: number;
    maxLength?: number;
    nationalPrefix?: string; // Dialled before a number inside the country, and not from abroad: 0 in France, 06 in Hungary
    areas?: RegExp; // The area codes that are its own, where countries share a dial code
}

interface PhoneInputConfig {
    defaultCountry: string;
    preferredCountries: string[];
    onlyCountries: string[] | null;
    excludeCountries: string[] | null;
    showFlags: boolean;
    showDialCode: boolean;
    searchable: boolean;
    disabled: boolean;
    autoFormat: boolean;
    validateOnBlur: boolean;
    wireProperty: string | null;
    wireModelLive?: boolean; // .live: each change sends a request
    wireModelLazy?: boolean; // .blur, .change, .lazy: a request once the field is left, or a country picked
}

// Comprehensive country data with validation patterns
// The area codes no country has for its own: the free numbers of +1
const SHARED_AREAS = /^8(00|33|44|55|66|77|88)/;

const COUNTRIES: Country[] = [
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

// A number without what is dialled before it inside its country. Numbers begin with 8 in Russia, and a 1
// may be the start of one mistyped in America: those go once there is a digit too many.
function withoutTrunk(country: Country | null, digits: string): string {
    const prefix = country?.nationalPrefix;
    if (!prefix || !digits.startsWith(prefix)) return digits;
    
    return prefix.startsWith('0') || digits.length > (country!.maxLength ?? 0) ? digits.substring(prefix.length) : digits;
}

function isOf({ pattern, minLength = 0, maxLength = Infinity }: Country, digits: string): boolean {
    return digits.length >= minLength && digits.length <= maxLength && (!pattern || pattern.test(digits));
}

function neuraPhoneInput(config: PhoneInputConfig) {
    return {
        // State
        open: false,
        search: '',
        nationalNumber: '',
        selectedCountry: null as Country | null,
        _home: null as Country | null, // The last country known: a number typed with no dial code is one of its own
        _behind: '', // The digits that were there, while a dial code is typed before them
        _there: '', // The digits in the field, before what is typed now
        _kept: null as string | null, // A number the field can't read (a dial code not offered, a short number), sent as it is until another is typed
        focusedIndex: 0,
        isValid: false,
        validationMessage: '',
        touched: false,
        _stopReset: null as (() => void) | null,
        _lastSyncedValue: '', // Track last synced value to prevent loops
        _unsent: false, // A change .blur, .change or .lazy still has to send
        
        // Config
        isDisabled: config.disabled,
        autoFormat: config.autoFormat,
        validateOnBlur: config.validateOnBlur,
        wireProperty: config.wireProperty,
        preferredCountryCodes: config.preferredCountries || [],
        
        // Computed
        get countries(): Country[] {
            let list = [...COUNTRIES];
            
            if (config.onlyCountries && config.onlyCountries.length > 0) {
                list = list.filter(c => config.onlyCountries!.includes(c.code));
            }
            
            if (config.excludeCountries && config.excludeCountries.length > 0) {
                list = list.filter(c => !config.excludeCountries!.includes(c.code));
            }
            
            return list.sort((a, b) => a.name.localeCompare(b.name));
        },
        
        get preferredCountriesList(): Country[] {
            return this.preferredCountryCodes
                .map(code => this.countries.find(c => c.code === code))
                .filter((c): c is Country => c !== undefined);
        },
        
        // A search of spaces is no search
        get searching(): boolean {
            return this.search.trim() !== '';
        },
        
        get filteredCountries(): Country[] {
            if (!this.searching) {
                // Exclude preferred countries from main list when showing preferred section
                return this.countries.filter(c => !this.preferredCountryCodes.includes(c.code));
            }
            
            const term = this.search.toLowerCase().trim();
            return this.countries.filter(c => 
                c.name.toLowerCase().includes(term) ||
                c.dialCode.includes(term) ||
                c.code.toLowerCase().includes(term)
            );
        },
        
        get fullNumber(): string {
            if (this._kept !== null) return this._kept;
            if (!this.selectedCountry || !this.nationalNumber) return '';
            const cleanNumber = this.nationalNumber.replace(/\D/g, '');
            return cleanNumber && !isBeginning(cleanNumber) ? `+${this.selectedCountry.dialCode}${cleanNumber}` : '';
        },
        
        get placeholder(): string {
            return this.selectedCountry?.example || '';
        },
        
        // Methods
        init() {
            // Set default country
            const defaultCountry = this.countries.find(c => c.code === config.defaultCountry);
            if (defaultCountry) {
                this.selectedCountry = this._home = defaultCountry;
            }
            
            // Initialize from wire model if exists
            if (this.wireProperty && this.$wire) {
                const value = this.$wire.get(this.wireProperty);
                if (value) {
                    this.parseFullNumber(String(value), true); // skipSync = true for initial load
                }
                
                (this as any).$watch(() => (this as any).$wire.get(this.wireProperty), (newValue: string | null) => this.follow(newValue));
            } else {
                // x-model is on the hidden input, bound once this has run: its number is read then, and followed
                (this as any).$nextTick(() => {
                    const model = (this as any).$refs.hidden?._x_model;
                    if (!model) return;
                    (this as any).$watch(() => model.get(), (newValue: string | null) => this.follow(newValue));
                    this.follow(model.get());
                });
            }

            // Its form set back: the app's number, or none, in the field and in what is posted.
            this._stopReset = onFormReset(() => (this as any).$root, () => {
                const { $wire, $refs } = this as any;
                const value = this.wireProperty && $wire ? $wire.get(this.wireProperty) : $refs.hidden?._x_model?.get();
                this.parseFullNumber(String(value ?? ''), true);
                this.validationMessage = '';
                this.touched = false;
                $refs.phoneInput.value = this.nationalNumber;
            });
        },

        destroy() {
            this._stopReset?.();
        },
        
        // The app's number: EXTERNAL changes only (not our own updates)
        follow(value: string | null) {
            const newValue = String(value ?? '');
            // Skip if this is the value we just sent
            if (newValue === this._lastSyncedValue) return;
            
            // Only parse if the cleaned digits are different
            const newDigits = newValue.replace(/\D/g, '');
            const currentDigits = this.fullNumber.replace(/\D/g, '');
            
            if (newDigits !== currentDigits) {
                this.parseFullNumber(newValue, true); // skipSync = true for watcher updates
            }
        },
        
        // An international number's digits read: its country (the one whose area code it has, else the
        // one shown, for an area code they share) and what follows the dial code. Null: none offered has it.
        readInternational(digits: string): { country: Country; rest: string } | null {
            for (let len = 4; len >= 1; len--) {
                const sharing = this.countries.filter(c => c.dialCode === digits.substring(0, len));
                if (!sharing.length) continue;
                
                const rest = digits.substring(len);
                const shown = (this.selectedCountry ?? this._home)?.code;
                const own = sharing.find(c => c.areas?.test(rest));
                const kept = rest.length < 3 || SHARED_AREAS.test(rest) ? sharing.find(c => c.code === shown) : null;
                const country = own ?? kept ?? sharing.find(c => !c.areas) ?? sharing[0];
                return { country, rest };
            }
            return null;
        },
        
        // The app's number, international or as dialled inside the country shown; any other is kept
        parseFullNumber(fullNumber: string, skipSync = false) {
            this._kept = null;
            this._behind = '';
            const international = fromAbroad(fullNumber);
            const abroad = international !== null ? this.readInternational(international) : null;
            const country = abroad?.country ?? this.selectedCountry ?? this._home;
            // `+44 (0)7911…`: the 0 is for those who dial inside the country
            const digits = withoutTrunk(country, abroad?.rest ?? fullNumber.replace(/\D/g, ''));
            
            if (!fullNumber || abroad || (country && isOf(country, digits))) {
                this.selectedCountry = this._home = country;
                this.nationalNumber = fullNumber ? digits : '';
                if (this.autoFormat) {
                    this.formatNumber();
                }
            } else {
                this.selectedCountry = international !== null ? null : country;
                this.nationalNumber = this._kept = fullNumber;
            }
            this._there = this._kept === null ? this.nationalNumber.replace(/\D/g, '') : '';
            // When parsing from external source, update lastSyncedValue to prevent loop
            if (skipSync) {
                this._lastSyncedValue = this.fullNumber;
            }
        },
        
        toggleDropdown() {
            if (this.isDisabled) return;
            
            this.open = !this.open;
            this.search = '';
            this.focusedIndex = 0;
            
            if (this.open && config.searchable) {
                this.$nextTick(() => {
                    this.$refs.searchInput?.focus();
                });
            }
        },
        
        closeDropdown() {
            this.open = false;
            this.search = '';
        },
        
        selectCountry(country: Country) {
            if (this._kept !== null) this.nationalNumber = withoutTrunk(country, this._kept.replace(/\D/g, ''));
            this._kept = null;
            this._behind = '';
            this._there = this.nationalNumber.replace(/\D/g, '');
            this.selectedCountry = this._home = country;
            this.closeDropdown();
            this.$refs.phoneInput?.focus();
            this.validate();
            this.syncToWire(true);
        },
        
        getCountryIndex(code: string): number {
            const prefIndex = this.preferredCountriesList.findIndex(c => c.code === code);
            if (prefIndex >= 0 && !this.searching) return prefIndex;
            
            const mainIndex = this.filteredCountries.findIndex(c => c.code === code);
            return this.searching ? mainIndex : mainIndex + this.preferredCountriesList.length;
        },
        
        focusNext() {
            const total = this.searching 
                ? this.filteredCountries.length 
                : this.preferredCountriesList.length + this.filteredCountries.length;
            
            if (total) this.focusedIndex = (this.focusedIndex + 1) % total;
        },
        
        focusPrev() {
            const total = this.searching 
                ? this.filteredCountries.length 
                : this.preferredCountriesList.length + this.filteredCountries.length;
            
            if (total) this.focusedIndex = (this.focusedIndex - 1 + total) % total;
        },
        
        selectFocused() {
            const list = this.searching 
                ? this.filteredCountries 
                : [...this.preferredCountriesList, ...this.filteredCountries];
            
            const country = list[this.focusedIndex];
            if (country) {
                this.selectCountry(country);
            }
        },
        
        handleInput(event: Event) {
            const input = event.target as HTMLInputElement;
            let value = input.value;
            
            // Allow only digits and formatting characters
            value = value.replace(/[^\d\s\-().]/g, '');
            
            // One typed or pasted with its + or its 00 names its country, unless its dial code is still being typed
            let digits = value.replace(/\D/g, '');
            const international = fromAbroad(input.value);
            const there = this._behind || this._there;
            this._behind = beginsDialCode(international, there, this.countries.map(c => c.dialCode)) ? there : '';
            const abroad = international !== null && !this._behind ? this.readInternational(international) : null;
            this._kept = null;
            if (international !== null && !abroad) {
                if (!this._behind) this.selectedCountry = null;
                this._kept = international && `+${international}`;
                value = input.value.trim().startsWith('+') ? `+${value.trim()}` : `+${international}`;
            } else {
                if (abroad) value = digits = abroad.rest;
                this.selectedCountry = this._home = abroad?.country ?? this.selectedCountry ?? this._home;
                // Without what is dialled before it inside the country
                const own = isBeginning(digits) ? digits : withoutTrunk(this.selectedCountry, digits);
                if (own !== digits) value = own;
            }
            
            this.nationalNumber = value;
            
            if (this.autoFormat) {
                this.formatNumber();
            }
            
            this._there = this._kept === null ? this.nationalNumber.replace(/\D/g, '') : '';
            writeTyped(input, this.nationalNumber, (event as InputEvent).inputType === 'deleteContentForward');
            // Until the dial code is one, the number is the one before
            if (!this._behind) this.syncToWire();
        },
        
        handleBlur() {
            this.touched = true;
            // A + left alone before the number says nothing
            if (this._behind && this._kept === `+${this._behind}`) {
                this._kept = null;
                this.nationalNumber = this._there = this._behind;
            }
            this._behind = '';
            
            if (this.autoFormat) {
                this.formatNumber();
            }
            
            if (this.validateOnBlur) {
                this.validate();
            }
            
            this.syncToWire(true);
        },
        
        formatNumber() {
            if (!this.selectedCountry?.format || !this.nationalNumber || this._kept !== null) return;
            
            const digits = this.nationalNumber.replace(/\D/g, '');
            const format = this.selectedCountry.format;
            
            let formatted = '';
            let digitIndex = 0;
            
            for (const char of format) {
                if (digitIndex >= digits.length) break;
                
                if (char === '#') {
                    formatted += digits[digitIndex];
                    digitIndex++;
                } else {
                    formatted += char;
                }
            }
            
            // Add remaining digits if format is shorter
            if (digitIndex < digits.length) {
                formatted += digits.substring(digitIndex);
            }
            
            this.nationalNumber = formatted.trim();
        },
        
        validate(): boolean {
            if (!this.selectedCountry) {
                this.isValid = false;
                this.validationMessage = '';
                return false;
            }
            
            const digits = withoutTrunk(this.selectedCountry, this.nationalNumber.replace(/\D/g, ''));
            
            if (!digits) {
                this.isValid = false;
                this.validationMessage = '';
                return false;
            }
            
            const { pattern, minLength, maxLength, name } = this.selectedCountry;
            
            // Check length
            if (minLength && digits.length < minLength) {
                this.isValid = false;
                this.validationMessage = `Phone number is too short for ${name}`;
                return false;
            }
            
            if (maxLength && digits.length > maxLength) {
                this.isValid = false;
                this.validationMessage = `Phone number is too long for ${name}`;
                return false;
            }
            
            // Check pattern
            if (pattern && !pattern.test(digits)) {
                this.isValid = false;
                this.validationMessage = `Invalid phone number format for ${name}`;
                return false;
            }
            
            this.isValid = true;
            this.validationMessage = 'Valid phone number';
            return true;
        },
        
        // left: the field is left, or a country picked, what .blur, .change and .lazy wait for
        syncToWire(left = false) {
            const value = this.fullNumber;
            // A view an app published before these options says neither: it sends each change, as it did
            const send = (config.wireModelLive ?? true) || (left && !!config.wireModelLazy);
            // Only sync if value actually changed
            if (value === this._lastSyncedValue && !(send && this._unsent)) return;
            
            this._lastSyncedValue = value;
            this._unsent = !send;
            const { $wire, $refs } = this as any;
            if (this.wireProperty && $wire) {
                // A plain wire:model waits for the next request
                $wire.set(this.wireProperty, value, send);
            } else {
                $refs.hidden?._x_model?.set(value);
            }
        },
        
        // Allow external access
        getFullNumber(): string {
            return this.fullNumber;
        },
        
        isValidNumber(): boolean {
            return this.validate();
        },
        
        getCountryCode(): string {
            return this.selectedCountry?.code || '';
        },
        
        getDialCode(): string {
            return this.selectedCountry?.dialCode || '';
        },
        
        getNationalNumber(): string {
            return this.nationalNumber.replace(/\D/g, '');
        },
    };
}

// Register globally for Alpine.js
if (typeof window !== 'undefined') {
    (window as any).neuraPhoneInput = neuraPhoneInput;
}

export { neuraPhoneInput, COUNTRIES };
export type { Country, PhoneInputConfig };
