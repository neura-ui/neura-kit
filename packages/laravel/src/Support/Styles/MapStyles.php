<?php

namespace Neura\Kit\Support\Styles;

use Neura\Kit\NeuraKitConfig;
use Neura\Kit\Services\Map\DivisionStore;

/**
 * What `<neura::map>` reads of its config beside its looks (src/Packs/Map/Style.php), for
 * @neura-kit/tokens: the open datasets it draws, from which zoom their finer resolution is
 * asked for, and the credit they are drawn with. The view takes them from PackResolver
 * (mapDataset(), mapSetting()), as packages/tokens/src/resolvers/map.ts does.
 */
final class MapStyles
{
    /** @return array<string, mixed> */
    public static function tokens(): array
    {
        $map = NeuraKitConfig::map();

        return [
            'datasets' => $map['datasets'],
            'detail_zoom' => $map['detail_zoom'],
            'credit' => $map['credit'],
            'divisions' => ['levels' => DivisionStore::LEVELS, 'credit' => $map['divisions']['credit']],
        ];
    }
}
