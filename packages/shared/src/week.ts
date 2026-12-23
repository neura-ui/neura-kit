/**
 * The day a locale's week starts on (Support\TimeGrid\Layout::localeFirstDay(), which asks ICU):
 * CLDR's table (edition 48), held here so that a server and every browser say the same (Intl's own
 * getWeekInfo() is missing from some of them). Monday where a region is not listed.
 */
const SUNDAY = 'AG AS BD BR BS BT BU BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY RH SA SG SV TH TT TW UM US VE VI WS YD YE ZA ZW'.split(' ');
const SATURDAY = 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' ');
const FRIDAY = 'MV'.split(' ');

/** 0 (Sunday) to 6. A locale without a region takes its language's most likely one: en, the US. */
export function localeFirstDay(locale: string): number {
    let region: string | undefined;
    try {
        region = new Intl.Locale(locale.replace(/_/g, '-')).maximize().region;
    } catch {
        region = undefined;
    }
    if (region === undefined) return 1;

    return SUNDAY.includes(region) ? 0 : SATURDAY.includes(region) ? 6 : FRIDAY.includes(region) ? 5 : 1;
}
