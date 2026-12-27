<?php

namespace Neura\Kit\Support\Wizard;

class State
{
    /**
     * Normalize a steps array into a predictable shape.
     *
     * Accepts an array or a collection of plain strings (`'Account'`) or arrays keyed by
     * `label`, `description` and `icon`, so every variant can render
     * the same structure instead of stringifying objects.
     *
     * @param  iterable<int, mixed>|null  $steps
     * @return array<int, array{label: string, description: string|null, icon: string|null}>
     */
    public static function normalize(mixed $steps): array
    {
        return array_map(function ($step): array {
            if (is_array($step)) {
                return [
                    'label' => (string) ($step['label'] ?? $step[0] ?? ''),
                    'description' => isset($step['description']) ? (string) $step['description'] : null,
                    'icon' => isset($step['icon']) ? (string) $step['icon'] : null,
                ];
            }

            return [
                'label' => (string) $step,
                'description' => null,
                'icon' => null,
            ];
        }, neura_list($steps));
    }

    /**
     * Size tokens for the stepper variant.
     *
     * Connectors are centred with flexbox rather than magic offsets,
     * so only intrinsic sizes live here.
     *
     * @return array<string, string>
     */
    public static function sizes(?string $size): array
    {
        return match ($size) {
            'sm' => [
                'circle' => 'size-7 text-xs',
                'icon' => 'size-3.5',
                'label' => 'text-xs',
                'description' => 'text-micro',
                'trackGap' => 'gap-2',
                'verticalPad' => 'pb-6',
            ],
            'lg' => [
                'circle' => 'size-12 text-base',
                'icon' => 'size-5',
                'label' => 'text-base',
                'description' => 'text-xs',
                'trackGap' => 'gap-4',
                'verticalPad' => 'pb-10',
            ],
            default => [
                'circle' => 'size-9 text-sm',
                'icon' => 'size-4',
                'label' => 'text-sm',
                'description' => 'text-mini',
                'trackGap' => 'gap-3',
                'verticalPad' => 'pb-8',
            ],
        };
    }

    /**
     * Stable key used to share "furthest step reached" between the wizard
     * parts, which each own an independent Alpine scope.
     */
    public static function scope(?string $id, ?string $stepProperty): string
    {
        return $id ?: ($stepProperty ?: 'wizard');
    }

    /**
     * A part's step in Alpine when no server holds it: its wizard's (`nkWizard`, the
     * container's), or its own outside of one.
     */
    public static function clientStep(mixed $currentStep): string
    {
        $step = (int) ($currentStep ?: 1);

        return "ownStep: {$step}, "
            .'get step() { return this.nkWizard ? this.nkWizard.step : this.ownStep; }, '
            .'set step(value) { this.nkWizard ? (this.nkWizard.step = value) : (this.ownStep = value); },';
    }
}
