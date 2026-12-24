import { density as densities, rounded as rounds, shadow as shadows, variant as variants } from '../generated/table';
import { componentDefault, type NeuraKitStyleConfig } from './config';
import { lookup, type Value } from './php';

/**
 * The table's look, step for step as Table::getTableStyles() works it out
 * (packages/laravel/src/Components/Atoms/Table.php): what the component is given, else the config's, each name
 * read in its pack. tests/fixtures/shared-styles.json holds the PHP answers.
 */

export interface TableLook {
    variant?: Value;
    rounded?: Value;
    shadow?: Value;
    density?: Value;
}

export interface TableStyles {
    variant: { wrapper: string; toolbar: string; thead: string; row: string; footer: string };
    rounded: { wrapper: string; toolbar: string; footer: string };
    shadow: string;
    density: { toolbar: string; th: string; td: string; footer: string; text: string };
}

/** Table::tableConfig(): the config's own, or `fallback` where it is blank. */
function configured(property: string, fallback: string, config: NeuraKitStyleConfig): string {
    const value = componentDefault('table', property, config);

    return value === null || value === undefined || String(value).trim() === '' ? fallback : String(value);
}

/** Table::getTableStyles(): the classes of each part, for a look or the config's. */
export function tableStyles(look: TableLook = {}, config: NeuraKitStyleConfig = {}): TableStyles {
    const variant = look.variant ?? configured('variant', 'default', config);
    const rounded = look.rounded ?? configured('rounded', 'xl', config);
    const shadow = look.shadow ?? configured('shadow', 'sm', config);
    const density = look.density ?? configured('density', 'normal', config);

    return {
        variant: lookup(variants as Record<string, TableStyles['variant']>, variant) ?? variants.default,
        rounded: lookup(rounds as Record<string, TableStyles['rounded']>, rounded) ?? rounds.xl,
        shadow: lookup(shadows as Record<string, string>, shadow) ?? '',
        density: lookup(densities as Record<string, TableStyles['density']>, density) ?? densities.normal,
    };
}
