@props([
    'team' => [],
    'groups' => [],
    'strengths' => null,
    'focused' => null,
    'minZoom' => 0.2,
    'maxZoom' => 2.5,
    'scrollZoom' => false,
    'controls' => true,
    'legend' => true,
    'teamLabel' => null,
    'height' => '520px',
    'variant' => 'card',
    'label' => null,
])

@php
    use Neura\Kit\Support\PackResolver;

    /*
     * Who knows whom: the members of the `team` in the middle, the `groups` (companies, clubs,
     * classes) around them with their `people`, and a line from each member to everyone they are
     * in touch with (`links`). The script draws it in the viewport and keeps it by itself; the
     * bars around it are drawn here.
     */
    $text = fn (mixed $value): ?string => $value === null || $value === '' ? null : (string) $value;
    $listed = fn (mixed $items): array => array_values(array_filter((array) neura_plain($items), fn ($item): bool => is_array($item) && $text($item['id'] ?? null) !== null));
    $entry = fn (array $item, array $more): array => array_filter([
        'id' => (string) $item['id'],
        'name' => (string) ($item['name'] ?? $item['id']),
        'color' => $text($item['color'] ?? null),
        ...$more,
    ], fn ($value): bool => $value !== null);

    $members = array_map(fn (array $member): array => $entry($member, [
        'short' => $text($member['short'] ?? null),
        'avatar' => $text($member['avatar'] ?? null),
    ]), $listed($team));

    $companies = array_map(fn (array $group): array => $entry($group, [
        'logo' => $text($group['logo'] ?? null),
        'people' => array_map(fn (array $person): array => $entry($person, [
            'role' => $text($person['role'] ?? null),
            'avatar' => $text($person['avatar'] ?? null),
            'strength' => $text($person['strength'] ?? null),
            'note' => $text($person['note'] ?? null),
            'links' => array_map(strval(...), array_values((array) ($person['links'] ?? []))),
        ]), $listed($group['people'] ?? [])),
    ]), $listed($groups));

    // The four of a contact list, unless the app has its own scale.
    $scale = $strengths === null
        ? [
            ['id' => 'strong', 'label' => neura_trans('networkStrong'), 'color' => 'var(--nk-network-strong)'],
            ['id' => 'good', 'label' => neura_trans('networkGood'), 'color' => 'var(--nk-network-good)'],
            ['id' => 'weak', 'label' => neura_trans('networkWeak'), 'color' => 'var(--nk-network-weak)'],
            ['id' => 'cold', 'label' => neura_trans('networkCold'), 'color' => 'var(--nk-network-cold)'],
        ]
        : array_map(fn (array $strength): array => [
            'id' => (string) $strength['id'],
            'label' => (string) ($strength['label'] ?? $strength['id']),
            'color' => $text($strength['color'] ?? null) ?? 'var(--nk-network-cold)',
        ], $listed($strengths));

    // A palette name (`success`, `orange-600`) as its colour; any other CSS colour as it is.
    $tone = fn (string $color): string => preg_match('/^(?!(?:transparent|currentcolor|inherit|none|white|black)$)([a-z]+)(?:-(\d{2,3}))?$/', trim($color), $match)
        ? (isset($match[2]) ? "var(--color-{$match[1]}-{$match[2]})" : "var(--color-{$match[1]}-500, var(--color-{$match[1]}))")
        : $color;

    // What the zoom's list offers, of what the map allows.
    $zooms = array_filter([0.25, 0.5, 0.75, 1, 1.5, 2], fn (int|float $zoom): bool => $zoom >= (float) $minZoom && $zoom <= (float) $maxZoom);

    $config = [
        'strengths' => $scale,
        'minZoom' => (float) $minZoom,
        'maxZoom' => (float) $maxZoom,
        'scrollZoom' => (bool) $scrollZoom,
        'phrases' => [
            'contacts' => neura_trans('networkContacts'),
            'people' => neura_trans('networkPeople'),
        ],
    ];

    $data = [
        'members' => $members,
        'groups' => $companies,
        'focused' => $text($focused),
    ];

    $roundedClass = PackResolver::rounded(neura_config('network-map', 'rounded'));
    $shadowClass = PackResolver::shadow(neura_config('network-map', 'shadow'));

    $containerClass = match ($variant) {
        'minimal' => '',
        default => "border border-edge {$roundedClass} {$shadowClass}",
    };
@endphp

<div
    {{ $attributes->class(['nk-network', $containerClass])->style(['height: '.(is_numeric($height) ? "{$height}px" : $height)]) }}
    data-nk-network
    data-network="{{ json_encode($data) }}"
    x-data="neuraNetworkMap(@js($config))"
>
    <div
        x-ref="viewport"
        wire:ignore
        class="nk-network-viewport"
        tabindex="0"
        role="region"
        aria-label="{{ $label ?? neura_trans('networkMap') }}"
    ></div>

    <div class="nk-network-focus" role="status">
        <button type="button" class="nk-network-back" x-show="focused" x-cloak x-on:click="leave()">
            <span class="nk-network-back-name" x-text="focused?.name"></span>
            <span class="nk-network-back-hint">{{ neura_trans('networkShowAll') }}</span>
            <neura::icon name="x-mark" class="size-4" />
        </button>
    </div>

    @if ($legend)
        <ul class="nk-network-legend" aria-label="{{ neura_trans('networkStrength') }}">
            @foreach ($scale as $strength)
                <li><span class="nk-network-dot" style="--nk-network-tone: {{ $tone($strength['color']) }}"></span>{{ $strength['label'] }}</li>
            @endforeach
            <li class="nk-network-legend-team"><span class="nk-network-dot"></span>{{ $teamLabel ?? neura_trans('networkTeam') }}</li>
        </ul>
    @endif

    @if ($controls)
        <div class="nk-network-controls">
            <button type="button" class="nk-network-control" x-on:click="zoomOut()" aria-label="{{ neura_trans('zoomOut') }}">
                <neura::icon name="minus" class="size-4" />
            </button>
            <span class="nk-network-zoom">
                <select aria-label="{{ neura_trans('networkZoom') }}" x-on:change="zoomTo(Number($event.target.value)); $event.target.value = ''">
                    <option value="" hidden x-text="Math.round(zoom * 100) + '%'">100%</option>
                    @foreach ($zooms as $zoom)
                        <option value="{{ $zoom }}">{{ $zoom * 100 }}%</option>
                    @endforeach
                </select>
                <neura::icon name="chevron-down" class="size-3" />
            </span>
            <button type="button" class="nk-network-control" x-on:click="zoomIn()" aria-label="{{ neura_trans('zoomIn') }}">
                <neura::icon name="plus" class="size-4" />
            </button>
            <button type="button" class="nk-network-control" x-on:click="fit()" aria-label="{{ neura_trans('networkFit') }}">
                <svg viewBox="0 0 20 20" fill="none" class="size-4" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
        </div>
    @endif
</div>
