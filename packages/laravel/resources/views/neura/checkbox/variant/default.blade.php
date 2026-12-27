@aware([
    'disabled' => null,
    'invalid' => null,
    'size' => null,
    'variant' => null,
    'label' => null,
    'labelId' => null,
    'controlLabel' => null,
    'description' => null,
])

<div class="grid text-start grid-cols-[auto_1fr] gap-x-3 gap-y-1">
    <div class="grid grid-cols-subgrid col-span-2 items-center  ">
        <neura::checkbox.indicator class="col-start-1" :aria-labelledby="$labelId" :aria-label="$label ? null : $controlLabel" />

        @if ($label)
            <neura::checkbox.label class="col-start-2" :id="$labelId" />
        @endif
    </div>

    @if ($description)
        <span data-slot="checkbox-description" class="text-sm text-fg-muted col-start-2">
            {{ $description }}
        </span>
    @endif
</div>
