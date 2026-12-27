<?php

namespace Neura\Kit\Packs\Tabs;

use Neura\Kit\Packs\BasePack;

/**
 * The list sets --nk-tab-x, --nk-tab-y, --nk-tab-w and --nk-tab-h to the active
 * trigger's box, inside the list's padding; each look takes what it needs.
 */
class Indicator extends BasePack
{
    public static function default(): array
    {
        return [
            'line' => 'left-0 -bottom-px h-0.5 w-(--nk-tab-w) translate-x-(--nk-tab-x) bg-neutral-900 dark:bg-neutral-50',
            'pills' => 'left-0 top-0 h-(--nk-tab-h) w-(--nk-tab-w) translate-x-(--nk-tab-x) translate-y-(--nk-tab-y) bg-white shadow-sm dark:bg-neutral-950',
        ];
    }
}
