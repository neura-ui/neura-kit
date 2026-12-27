<?php

namespace Neura\Kit\Packs\FileManager;

use Neura\Kit\Packs\BasePack;

class Size extends BasePack
{
    public static function default(): array
    {
        return [
            'sm' => [
                'media' => 'h-14',
                'toolbar' => 'h-11 px-2 gap-1.5',
                'crumb' => 'text-xs',
                'row' => 'h-10 px-2 gap-2.5',
                'head' => 'px-2 gap-2.5',
                'headHeight' => 'h-8',
                'mark' => 'size-7',
                'glyph' => 'size-3.5',
                'label' => 'text-xs',
                'meta' => 'text-mini',
                'action' => 'size-6',
                'grid' => 'grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6',
                'tile' => 'p-2 gap-1.5',
                'thumb' => 'size-8',
                'body' => 'min-h-56',
                'panel' => 'w-64',
                'sidebar' => 'w-48',
                'chip' => 'h-7 px-2.5 text-xs gap-1.5',
            ],
            'md' => [
                'media' => 'h-20',
                'toolbar' => 'h-13 px-2.5 gap-2',
                'crumb' => 'text-ui',
                'row' => 'h-12 px-2.5 gap-3',
                'head' => 'px-2.5 gap-3',
                'headHeight' => 'h-9',
                'mark' => 'size-9',
                'glyph' => 'size-4',
                'label' => 'text-sm',
                'meta' => 'text-xs',
                'action' => 'size-7',
                'grid' => 'grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5',
                'tile' => 'p-3 gap-2',
                'thumb' => 'size-10',
                'body' => 'min-h-72',
                'panel' => 'w-72',
                'sidebar' => 'w-56',
                'chip' => 'h-7 px-3 text-xs gap-1.5',
            ],
            'lg' => [
                'media' => 'h-24',
                'toolbar' => 'h-14 px-3 gap-2.5',
                'crumb' => 'text-sm',
                'row' => 'h-14 px-3 gap-3.5',
                'head' => 'px-3 gap-3.5',
                'headHeight' => 'h-10',
                'mark' => 'size-10',
                'glyph' => 'size-4',
                'label' => 'text-lead',
                'meta' => 'text-ui',
                'action' => 'size-8',
                'grid' => 'grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4',
                'tile' => 'p-3.5 gap-2.5',
                'thumb' => 'size-12',
                'body' => 'min-h-96',
                'panel' => 'w-80',
                'sidebar' => 'w-64',
                'chip' => 'h-8 px-3.5 text-sm gap-2',
            ],
        ];
    }
}
