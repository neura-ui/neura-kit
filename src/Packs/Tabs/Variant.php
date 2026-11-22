<?php

namespace Neura\Kit\Packs\Tabs;

use Neura\Kit\Packs\BasePack;

class Variant extends BasePack
{
    public static function default(): array
    {
        return [
            'line' => 'px-3 py-1.5 data-[state=active]:text-neutral-900 dark:data-[state=active]:text-neutral-50 text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-50',
            'pills' => 'px-3 py-1.5 data-[state=active]:text-neutral-950 dark:data-[state=active]:text-neutral-50',
        ];
    }
}
