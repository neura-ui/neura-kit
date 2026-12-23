<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Enum\Table\Density as DensityEnum;
use Neura\Kit\Enum\Table\Rounded as RoundedEnum;
use Neura\Kit\Enum\Table\Shadow as ShadowEnum;
use Neura\Kit\Enum\Table\Variant as VariantEnum;
use Neura\Kit\Support\Table\EmptyState;
use Neura\Kit\Tests\Feature\TableMarkupFixturesTest;

/** The Livewire table TableMarkupFixturesTest draws, as one of its SETS says; loaded only with Livewire. */
class KitTable extends Table
{
    public string $set = 'people';

    private function given(string $key, mixed $default = null): mixed
    {
        return TableMarkupFixturesTest::sets()[$this->set][$key] ?? $default;
    }

    protected function query(): Builder|QueryBuilder
    {
        return TableMarkupFixturesTest::rowsOf($this->given('table', 'people'));
    }

    protected function columns(): array
    {
        return $this->given('columns')();
    }

    public function actions(): array
    {
        return $this->given('actions', []);
    }

    public function bulkActions(): array
    {
        return $this->given('bulkActions', []);
    }

    /** What a bulk action and a row action call; they change nothing here. */
    public function bulkExport(array $ids): void {}

    public function bulkDelete(array $ids): void {}

    public function edit(int $id): void {}

    public function emptyState(): string|View|Htmlable|EmptyState|null
    {
        return $this->given('emptyState');
    }

    public function variant(): string|VariantEnum
    {
        return $this->given('variant') ?? parent::variant();
    }

    public function rounded(): string|RoundedEnum
    {
        return $this->given('rounded') ?? parent::rounded();
    }

    public function shadow(): string|ShadowEnum
    {
        return $this->given('shadow') ?? parent::shadow();
    }

    public function density(): string|DensityEnum
    {
        return $this->given('density') ?? parent::density();
    }

    public function bordered(): bool
    {
        return $this->given('bordered', true);
    }

    public function hoverable(): bool
    {
        return $this->given('hoverable', true);
    }

    public function fullHeight(): bool
    {
        return $this->given('fullHeight', false);
    }
}
