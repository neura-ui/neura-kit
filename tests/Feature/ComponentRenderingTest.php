<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

class ComponentRenderingTest extends TestCase
{
    public function test_button_component_renders_correctly()
    {
        $html = Blade::render('<x-neura::button>Click me</x-neura::button>');

        $this->assertStringContainsString('Click me', $html);
        $this->assertStringContainsString('button', $html);
    }

    public function test_the_layout_main_pane_keeps_absolute_children_inside_its_scroll()
    {
        $html = Blade::render('<x-neura::layout.main>Content</x-neura::layout.main>');

        $this->assertMatchesRegularExpression('/data-slot="main"/', $html);
        $this->assertMatchesRegularExpression('/class="[^"]*\brelative\b[^"]*overflow-y-auto/', $html);
    }

    public function test_button_component_with_attributes()
    {
        $html = Blade::render('<x-neura::button variant="outline" size="lg" class="custom-class">Button</x-neura::button>');

        $this->assertStringContainsString('Button', $html);
        $this->assertStringContainsString('custom-class', $html);
    }

    public function test_button_component_with_icon()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render('<x-neura::button icon="check">Save</x-neura::button>');
            $this->assertStringContainsString('Save', $html);
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    public function test_button_loading_orb_indicator_renders()
    {
        $html = Blade::render('<x-neura::button loading="true" loadingIndicator="orb" orbVariant="S3">Save</x-neura::button>');

        $this->assertStringContainsString('data-slot="loading-indicator"', $html);
        $this->assertStringContainsString('data-engine="css"', $html);
        $this->assertStringContainsString('data-variant="S3"', $html);
        $this->assertStringNotContainsString('animate-spin', $html);
        $this->assertStringNotContainsString('data-nk-orb', $html);
    }

    public function test_button_loading_spinner_indicator_renders_by_default()
    {
        $html = Blade::render('<x-neura::button loading="true">Save</x-neura::button>');

        $this->assertStringContainsString('data-slot="loading-indicator"', $html);
        $this->assertStringContainsString('animate-spin', $html);
        $this->assertStringNotContainsString('data-nk-orb', $html);
    }

    public function test_modal_manager_component_renders()
    {
        $html = Blade::render('<x-neura::modal-manager :components="[]" />');

        $this->assertStringContainsString('modalManager', $html);
        $this->assertStringContainsString('x-data="modalManager()"', $html);
    }

    public function test_table_livewire_column_component_renders()
    {
        $html = Blade::render('<x-neura::table.columns.livewire :value="\'test-value\'" :row="null" :column="null" :extraAttributes="[\'component\' => \'test-component\']" />');

        $this->assertNotEmpty($html);
    }

    public function test_select_component_renders()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render('<x-neura::select name="test" />');
            $this->assertNotEmpty($html);
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    /**
     * A switch bound with wire:model or x-model starts from the bound value: without
     * x-modelable it always started off, whatever the value.
     */
    public function test_switch_starts_from_its_bound_value()
    {
        $html = Blade::render('<x-neura::switch wire:model="form.active" label="Active" />');

        $this->assertMatchesRegularExpression('/wire:model="form\.active"[^>]*x-modelable="checked"|x-modelable="checked"[^>]*wire:model="form\.active"/', $html);
    }

    /** `checked` ticks a box on its own; a model has the last word, and the box disabled is not sent. */
    public function test_a_checkbox_starts_checked()
    {
        $box = fn (string $attributes) => Blade::render("<x-neura::checkbox name=\"terms\" label=\"Terms\" {$attributes} />");

        $this->assertStringContainsString('_checked: false,', $box(''));
        $this->assertStringContainsString('_checked: true,', $box('checked'));
        $this->assertStringContainsString('_checked: false,', $box(':checked="false"'));
        $this->assertStringContainsString('_checked: false,', $box('checked x-model="terms"'));
        $this->assertStringContainsString('_checked: false,', $box('checked wire:model="terms"'));

        $this->assertMatchesRegularExpression('/<input type="checkbox"[^>]*name="terms"[^>]*x-bind:checked="_checked"/', $box('checked'));
        $this->assertDoesNotMatchRegularExpression('/<input type="checkbox"[^>]*\sdisabled/', $box('checked'));
        $this->assertMatchesRegularExpression('/<input type="checkbox"[^>]*\sdisabled/', $box('checked disabled'));
        $this->assertDoesNotMatchRegularExpression('/<input type="checkbox"[^>]*x-bind:checked/', $box('checked x-model="terms"'));
    }

    /** `value` gives the tags at first: a list, a collection or one tag. A list used to crash the page. */
    public function test_a_tags_input_starts_with_its_tags()
    {
        $tags = function (mixed $value, string $attributes = ''): string {
            $html = Blade::render("<x-neura::tags-input :value=\"\$value\" {$attributes} />", ['value' => $value]);
            $this->assertSame(1, preg_match('/^\s*state: (.*),$/m', $html, $found));

            return html_entity_decode($found[1]);
        };

        $list = $tags(['vue', 'react']);
        $this->assertStringContainsString('vue', $list);
        $this->assertStringContainsString('react', $list);
        $this->assertSame($list, $tags(collect(['vue', 'react'])));
        $this->assertSame($tags(['vue']), $tags('vue'));
        $this->assertSame('[]', $tags(null));
        $this->assertSame('[]', $tags(['', null]));
        $this->assertSame('[]', $tags(['vue'], 'x-model="tags"'));
        $this->assertSame('[]', $tags(['vue'], 'wire:model="tags"'));
    }

    /** Two lists may each have a “Pro” card: a screen reader reads each its own description. */
    public function test_a_checkbox_card_is_described_by_its_own_text()
    {
        $described = function (string $attributes): array {
            $html = Blade::render("<x-neura::checkbox variant=\"cards\" {$attributes} />");
            preg_match('/x-bind:aria-describedby="\'([^\']+)\'"/', $html, $by);
            preg_match('/<span\s+id="([^"]+)"/', $html, $id);

            return [$by[1] ?? null, $id[1] ?? null];
        };

        [$year, $yearId] = $described('label="Pro" description="A year"');
        [$month] = $described('label="Pro" description="A month"');

        $this->assertNotNull($year);
        $this->assertSame($year, $yearId);
        $this->assertNotSame($year, $month);
        $this->assertSame([null, null], $described('label="Pro"'));
    }

    /** A disabled box, by itself or by its group, hears no click and sends nothing; the variants already heard none. */
    public function test_a_disabled_checkbox_does_not_toggle()
    {
        $wrapper = '/data-slot="checkbox-wrapper"(?:[^"]|"[^"]*")*?@click="toggle"/';

        $this->assertMatchesRegularExpression($wrapper, Blade::render('<x-neura::checkbox label="A" />'));

        foreach (['default', 'pills', 'cards'] as $variant) {
            $html = Blade::render("<x-neura::checkbox name=\"a\" label=\"A\" variant=\"{$variant}\" x-model=\"a\" disabled />");
            $this->assertStringNotContainsString('@click=', $html);
            $this->assertStringNotContainsString('"toggle()"', $html);
            $this->assertMatchesRegularExpression('/<input type="checkbox"[^>]*\sdisabled/', $html);
        }

        $group = Blade::render('<x-neura::checkbox.group disabled><x-neura::checkbox value="a" label="A" /><x-neura::checkbox value="b" label="B" :disabled="false" /></x-neura::checkbox.group>');
        $this->assertSame(1, substr_count($group, '@click="toggle"'));
        $this->assertSame(1, preg_match_all('/<input type="checkbox"[^>]*\sdisabled/', $group));
        $this->assertMatchesRegularExpression('/<input type="checkbox"[^>]*value="a"[^>]*\sdisabled/', $group);
    }

    /** `name`, or the model's, names a field for each tag, as the calendar's days: `tags[]`. */
    public function test_a_tags_input_sends_its_tags()
    {
        $field = function (string $attributes): ?string {
            preg_match('/<input type="hidden" name="([^"]*)" x-bind:value="tag"([^>]*)>/', Blade::render("<x-neura::tags-input {$attributes} />"), $found);

            return $found ? $found[1].(str_contains($found[2], 'disabled') ? ' (disabled)' : '') : null;
        };

        $this->assertNull($field(''));
        $this->assertSame('labels[]', $field('name="labels"'));
        $this->assertSame('labels[]', $field('name="labels[]"'));
        $this->assertSame('tags[]', $field('wire:model="tags"'));
        $this->assertSame('labels[] (disabled)', $field('name="labels" disabled'));
    }

    /** x-model sits with x-modelable: on another element Alpine never links the two. */
    public function test_a_tags_input_takes_x_model_on_its_root()
    {
        $html = Blade::render('<x-neura::tags-input x-model.live="tags" class="mt-2" data-test="tags" />');

        $this->assertMatchesRegularExpression('/x-modelable="model"\s+x-model\.live="tags"\s+class="contents"/', $html);
        $this->assertSame(1, substr_count($html, 'x-model.live="tags"'));
        $this->assertMatchesRegularExpression('/<div class="[^"]*mt-2[^"]*" data-test="tags"/', $html);
    }

    /**
     * The select writes the chosen label itself, so a Livewire morph must leave that part alone,
     * and the muted placeholder colour must give way once a value is chosen.
     */
    public function test_select_keeps_its_chosen_label_through_livewire_morphs()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        $html = Blade::render('<x-neura::select name="status"><x-neura::select.option value="Active" label="Active" /></x-neura::select>');

        $this->assertMatchesRegularExpression('/x-ref="valueReel"[^>]*wire:ignore/', $html);
        $this->assertStringContainsString("{ 'text-fg': hasSelection, 'text-fg-muted': !hasSelection }", $html);
        $this->assertStringContainsString('destroy()', $html);
        $this->assertStringNotContainsString("Livewire.hook('commit'", $html);
    }

    public function test_input_component_renders()
    {
        $html = Blade::render('<x-neura::input name="email" type="email" />');

        $this->assertStringContainsString('name="email"', $html);
        $this->assertStringContainsString('type="email"', $html);
    }

    public function test_checkbox_component_renders()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render('<x-neura::checkbox name="agree" />');
            $this->assertNotEmpty($html);
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    public function test_textarea_component_renders()
    {
        $html = Blade::render('<x-neura::textarea name="message" />');

        $this->assertNotEmpty($html);
        $this->assertStringContainsString('textarea', $html);
    }

    public function test_rule_builder_component_renders()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render(<<<'BLADE'
                <x-neura::rule-builder
                    :fields="[
                        ['key' => 'status', 'label' => 'Status', 'type' => 'select', 'options' => [['value' => 'a', 'label' => 'A']]],
                    ]"
                    :actions="[
                        ['key' => 'notify', 'label' => 'Notify'],
                    ]"
                />
            BLADE);

            $this->assertStringContainsString('neuraRuleBuilder', $html);
            $this->assertStringContainsString('nk-rule-builder', $html);
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons') || str_contains($e->getMessage(), 'Svg by Name')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    public function test_rule_builder_can_hold_conditions_only_with_one_combinator()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render(<<<'BLADE'
                <x-neura::rule-builder
                    :then="false"
                    :combinators="['and']"
                    :max-depth="1"
                    :fields="[
                        ['key' => 'age', 'label' => 'Age', 'type' => 'number', 'operators' => ['at_least', 'at_most']],
                        ['key' => 'zip', 'label' => 'Zip code', 'type' => 'text', 'operators' => ['is_any_of', 'is_not_any_of']],
                    ]"
                />
            BLADE);

            $this->assertStringNotContainsString('nk-rule-builder-then', $html);
            $this->assertStringNotContainsString('addGroup(value.when.id)', $html);
            $this->assertStringContainsString('combinators', $html);
            $this->assertStringContainsString('onListKeydown', $html);
            $this->assertStringContainsString(__('atLeast'), html_entity_decode($html));
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons') || str_contains($e->getMessage(), 'Svg by Name')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    public function test_filters_offer_number_and_free_list_fields()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        try {
            $html = Blade::render(<<<'BLADE'
                <x-neura::filters
                    :fields="[
                        ['key' => 'age', 'label' => 'Age', 'type' => 'number', 'operators' => ['at_least']],
                        ['key' => 'zip', 'label' => 'Zip code', 'type' => 'tags'],
                    ]"
                    :value="[['field' => 'zip', 'values' => ['75', '92']]]"
                />
            BLADE);

            $this->assertStringContainsString('data-filter-tags', $html);
            $this->assertStringContainsString('at_least', $html);
            $this->assertStringContainsString('is_any_of', $html);
            $this->assertStringContainsString(__('atLeast'), html_entity_decode($html));
        } catch (\Exception $e) {
            if (str_contains($e->getMessage(), 'heroicons') || str_contains($e->getMessage(), 'Svg by Name')) {
                $this->markTestSkipped('Heroicons components not properly registered: '.$e->getMessage());
            } else {
                throw $e;
            }
        }
    }

    public function test_thinking_state_component_renders()
    {
        $html = Blade::render('<x-neura::thinking-state label="Thinking" />');

        $this->assertStringContainsString('Thinking', $html);
        $this->assertStringContainsString('data-slot="thinking-state"', $html);
        $this->assertStringContainsString('data-animate="true"', $html);
    }

    public function test_thinking_state_reasoning_mode_renders()
    {
        $html = Blade::render(<<<'BLADE'
            <x-neura::thinking-state
                :reasoning="['First step', 'Second step']"
                :done="true"
                :duration="3"
            />
        BLADE);

        $this->assertStringContainsString('neuraThinkingState', $html);
        $this->assertStringContainsString('data-variant="reasoning"', $html);
        $this->assertStringContainsString('First step', $html);
    }

    public function test_web_search_component_renders()
    {
        $html = Blade::render('<x-neura::web-search query="test query" :done="true" :loop="false" />');

        $this->assertStringContainsString('neuraWebSearch', $html);
        $this->assertStringContainsString('data-slot="web-search"', $html);
        $this->assertStringContainsString('test query', $html);
    }

    public function test_image_generation_component_renders()
    {
        $html = Blade::render('<x-neura::image-generation prompt="lake at dawn" aspect="landscape" />');

        $this->assertStringContainsString('data-slot="image-generation"', $html);
        $this->assertStringContainsString('nk-ig-canvas', $html);
        $this->assertStringContainsString('lake at dawn', $html);
    }

    public function test_file_diff_component_renders()
    {
        $html = Blade::render(<<<'BLADE'
            <x-neura::file-diff
                file="src/auth.ts"
                :rows="[
                    ['old' => 1, 'cur' => 1, 'type' => 'ctx', 'text' => 'const x = 1'],
                    ['old' => null, 'cur' => 2, 'type' => 'add', 'text' => 'const y = 2'],
                ]"
            />
        BLADE);

        $this->assertStringContainsString('data-slot="file-diff"', $html);
        $this->assertStringContainsString('src/auth.ts', $html);
        $this->assertStringContainsString('nk-diff-row', $html);
        $this->assertStringContainsString('const y = 2', $html);
    }

    public function test_todo_list_component_renders()
    {
        $html = Blade::render(<<<'BLADE'
            <x-neura::todo-list
                :items="[
                    ['label' => 'One', 'status' => 'done'],
                    ['label' => 'Two', 'status' => 'active'],
                ]"
            />
        BLADE);

        $this->assertStringContainsString('neuraTodoList', $html);
        $this->assertStringContainsString('data-slot="todo-list"', $html);
        $this->assertStringContainsString('One', $html);
    }

    public function test_todo_list_items_keep_only_the_status_they_came_with()
    {
        // The script plays (auto-play) a list whose items carry no status.
        $html = Blade::render(<<<'BLADE'
            <x-neura::todo-list
                :items="['Plain', ['label' => 'Bare'], ['label' => 'Done', 'status' => 'done'], ['label' => 'Odd', 'status' => 'odd'], ['label' => '']]"
            />
        BLADE);

        $this->assertSame([
            ['label' => 'Plain'],
            ['label' => 'Bare'],
            ['label' => 'Done', 'status' => 'done'],
            ['label' => 'Odd', 'status' => 'pending'],
        ], $this->liveProps($html)['items']);
    }

    /**
     * A new render (a Livewire update) changes only data-live: a changed x-data would make Alpine
     * build the widget again, and leave the page as it was (Livewire 3.7 and 3.8.3).
     */
    public function test_ai_widgets_keep_x_data_when_their_data_changes()
    {
        $renders = [
            [
                '<x-neura::thinking-state :reasoning="[\'Reading\']" :revealed="1" />',
                '<x-neura::thinking-state :reasoning="[\'Reading\', \'Writing\']" :done="true" :duration="4" :open="true" />',
                ['steps' => ['Reading', 'Writing'], 'duration' => 4, 'done' => true, 'open' => true, 'revealed' => null],
            ],
            [
                '<x-neura::web-search query="one" :sources="[[\'title\' => \'First\', \'state\' => \'loading\']]" />',
                '<x-neura::web-search query="two" :open="false" :sources="[[\'title\' => \'First\', \'state\' => \'done\'], [\'title\' => \'Second\', \'url\' => \'b.com\', \'state\' => \'done\']]" />',
                [
                    'sources' => [
                        ['title' => 'First', 'url' => '', 'state' => 'done', 'discover' => null, 'finish' => null],
                        ['title' => 'Second', 'url' => 'b.com', 'state' => 'done', 'discover' => null, 'finish' => null],
                    ],
                    'query' => 'two',
                    'open' => false,
                    'done' => true,
                ],
            ],
            [
                '<x-neura::todo-list :items="[\'One\', \'Two\']" :current="0" />',
                '<x-neura::todo-list :items="[\'One\', \'Two\', \'Three\']" :current="2" :collapsed="true" />',
                ['items' => [['label' => 'One'], ['label' => 'Two'], ['label' => 'Three']], 'current' => 2, 'collapsed' => true, 'done' => false],
            ],
        ];

        foreach ($renders as [$before, $after, $live]) {
            $first = Blade::render($before);
            $next = Blade::render($after);

            $this->assertSame($this->xData($first), $this->xData($next), $after);
            $this->assertNotSame($this->liveProps($first), $this->liveProps($next), $after);
            $this->assertSame($live, $this->liveProps($next), $after);
        }
    }

    private function xData(string $html): string
    {
        $this->assertSame(1, preg_match('/\sx-data="([^"]*)"/', $html, $match));

        return $match[1];
    }

    /** @return array<string, mixed> */
    private function liveProps(string $html): array
    {
        $this->assertSame(1, preg_match('/\sdata-live="([^"]*)"/', $html, $match));

        return json_decode(html_entity_decode($match[1], ENT_QUOTES), true, 512, JSON_THROW_ON_ERROR);
    }

    public function test_error_component_draws_the_messages_of_a_list_and_skips_empty_ones()
    {
        $bag = new \Illuminate\Support\MessageBag(['documents.0' => ['Not a PDF.'], 'documents.2' => ['Not a PDF.', 'Too big.']]);
        view()->share('errors', (new \Illuminate\Support\ViewErrorBag)->put('default', $bag));

        $html = Blade::render('<x-neura::error name="documents.*" />');
        $this->assertSame(1, substr_count($html, 'Not a PDF.'));
        $this->assertStringContainsString('Too big.', $html);

        $this->assertStringContainsString('<span>Second</span>', Blade::render('<x-neura::error :messages="[\'\', \'Second\']" />'));
    }

    public function test_error_component_renders_slot_content_with_error_styles()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        $html = Blade::render('<x-neura::error>Please enter a valid email address</x-neura::error>');

        $this->assertStringContainsString('Please enter a valid email address', $html);
        $this->assertStringContainsString('data-slot="error"', $html);
        $this->assertStringContainsString('text-red-600', $html);
        $this->assertStringContainsString('role="alert"', $html);
    }

    public function test_error_component_renders_messages_prop()
    {
        if (! class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $this->markTestSkipped('Heroicons package is not installed');

            return;
        }

        $html = Blade::render('<x-neura::error :messages="[\'Invalid value\']" />');

        $this->assertStringContainsString('Invalid value', $html);
        $this->assertStringContainsString('text-red-600', $html);
    }

    public function test_an_accordion_item_with_a_trigger_keeps_the_html_of_its_content()
    {
        $html = Blade::render('<x-neura::accordion><x-neura::accordion.item trigger="Shipping">Ships in <strong>two</strong> days</x-neura::accordion.item></x-neura::accordion>');

        $this->assertStringContainsString('Ships in <strong>two</strong> days', $html);
        $this->assertStringNotContainsString('&lt;strong&gt;', $html);
    }

    public function test_a_textarea_writes_the_name_it_is_given()
    {
        // The view renders the <textarea> alone, and its x-init holds `>`: read the attribute from the whole output.
        $textarea = fn (string $blade) => preg_match('/\sname="([^"]*)"/', Blade::render($blade), $m) ? $m[1] : null;

        $this->assertSame('notes', $textarea('<x-neura::textarea name="notes" />'));
        $this->assertSame('notes', $textarea('<x-neura::textarea name="notes" wire:model="form.notes" />'));
    }

    public function test_a_textarea_starts_with_its_value_or_its_slot(): void
    {
        $text = fn (string $blade, array $data = []): string => preg_match('#rows=3[^<]*?resize\(\)"\s+x-on:resize\.window="resize\(\)"\s+x-on:keydown="resize\(\)"\s*>(.*)</textarea>#s', Blade::render($blade, $data), $m) ? $m[1] : 'no textarea';

        $this->assertSame('', $text('<x-neura::textarea name="bio" />'));
        $this->assertSame('', $text('<x-neura::textarea name="bio" :value="null"></x-neura::textarea>'));
        $this->assertSame('0', $text('<x-neura::textarea :value="0" />'));
        $this->assertSame("  two\nlines ", $text('<x-neura::textarea :value="$value" />', ['value' => "  two\nlines "]));
        $this->assertSame('&lt;/textarea&gt;&lt;b&gt;', $text('<x-neura::textarea :value="$value" />', ['value' => '</textarea><b>']));
        $this->assertSame('a &lt; b', $text("<x-neura::textarea>\n    {{ \$value }}\n</x-neura::textarea>", ['value' => 'a < b']));
        $this->assertSame("\n\nafter", $text('<x-neura::textarea :value="$value" />', ['value' => "\nafter"]), 'a browser drops the first line break');

        // Bound to a model, its text is still the app's to set: neither is a `value` attribute.
        $bound = Blade::render('<x-neura::textarea wire:model="notes" value="Draft" />');
        $this->assertStringContainsString('wire:model="notes"', $bound);
        $this->assertStringContainsString('>Draft</textarea>', $bound);
        $this->assertDoesNotMatchRegularExpression('/\svalue="/', $bound);
    }

    public function test_a_link_holds_its_text_alone(): void
    {
        $html = Blade::render("See the <x-neura::link href=\"/privacy\">\n    privacy policy\n</x-neura::link>, or <x-neura::link href=\"/terms\">the terms</x-neura::link>.");

        $this->assertStringContainsString('>privacy policy</a>, or <a', $html);
        $this->assertStringEndsWith('>the terms</a>.', $html);
    }

    public function test_a_progress_bars_name_is_on_the_bar(): void
    {
        $bar = fn (string $attributes): string => preg_match('/<div class="flex-1[^>]*>/', $this->progress($attributes), $m) ? $m[0] : '';
        $root = fn (string $attributes): string => strtok(ltrim($this->progress($attributes)), '>');

        $this->assertStringContainsString('aria-label="Upload"', $bar('aria-label="Upload" id="up"'));
        $this->assertStringNotContainsString('aria-label', $root('aria-label="Upload" id="up"'));
        $this->assertStringContainsString('id="up"', $root('aria-label="Upload" id="up"'));
        $this->assertStringContainsString('aria-labelledby="heading"', $bar('aria-labelledby="heading" label="Upload"'));
        $this->assertStringNotContainsString('aria-label', $this->progress(''));

        $labelled = $this->progress('label="Upload"');
        $this->assertSame(1, preg_match('/<span\s+id="(progress-[^"]+-label)"[^>]*>Upload</', $labelled, $id));
        $this->assertStringContainsString('aria-labelledby="'.$id[1].'"', $labelled);
        $this->assertStringNotContainsString('<style', $labelled);
    }

    private function progress(string $attributes): string
    {
        return Blade::render('<x-neura::progress :value="40" '.$attributes.' />');
    }

    public function test_a_button_says_it_is_disabled_only_when_it_is(): void
    {
        foreach ([':disabled="false"' => 'false', ':disabled="null"' => 'false', '' => 'false', 'disabled' => 'true', 'disabled=""' => 'true', ':disabled="true"' => 'true'] as $written => $said) {
            $this->assertStringContainsString("aria-disabled=\"{$said}\"", Blade::render("<x-neura::button {$written}>Save</x-neura::button>"), $written);
        }
    }

    public function test_a_textarea_bound_to_a_model_gets_no_name_of_its_own()
    {
        foreach (['<x-neura::textarea wire:model="form.notes" />', '<x-neura::textarea x-model="notes" />', '<x-neura::textarea />'] as $blade) {
            $this->assertDoesNotMatchRegularExpression('/\sname="/', Blade::render($blade), $blade);
        }

        // Its own script holds no `name` or `state`: x-model="name" is the app's.
        $this->assertDoesNotMatchRegularExpression('/\b(name|state):/', Blade::render('<x-neura::textarea wire:model="form.notes" />'));
    }

    public function test_an_avatar_with_nothing_to_show_draws_the_user_icon()
    {
        $html = Blade::render('<x-neura::avatar />');

        // The tag held an @if, which kept Blade from compiling it: the page got <neura::icon> as text.
        $this->assertStringNotContainsString('<neura::icon', $html);
        $this->assertMatchesRegularExpression('/<svg[^>]*data-slot="icon"[^>]*class="text-current opacity-90 size-6"/', $html);
        $this->assertDoesNotMatchRegularExpression('/<svg[^>]*aria-hidden/', $html);
    }

    public function test_an_avatar_icon_behind_an_image_is_hidden_from_screen_readers()
    {
        $html = Blade::render('<x-neura::avatar src="/ada.png" icon="star" />');

        $this->assertStringNotContainsString('<neura::icon', $html);
        $this->assertMatchesRegularExpression('/<svg[^>]*aria-hidden="true"/', $html);
    }

    public function test_a_navbar_item_icon_gets_its_size_class_escaped_once()
    {
        $html = Blade::render('<x-neura::navbar.item href="/home" icon="home" label="Home" :active="false" />');

        // class() escaped the class before the icon escaped it again: [:where(&amp;amp;)]:size-5.
        $this->assertStringContainsString('class="[:where(&amp;)]:size-5"', $html);
        $this->assertStringNotContainsString('&amp;amp;', $html);
    }

    public function test_a_dropzone_label_says_it_is_required_where_its_field_does(): void
    {
        $draw = fn (string $field, string $own): string => Blade::render("<neura::field {$field}><neura::dropzone label=\"Documents\" {$own} /></neura::field>");

        foreach ([['required', '', 1], ['', 'required', 1], ['', '', 0], ['required', ':required="false"', 0]] as [$field, $own, $stars]) {
            $this->assertSame($stars, preg_match_all('/Documents\s*(?:<!--.*?-->\s*)*<span[^>]*text-red-600/', $draw($field, $own)), "{$field} | {$own}");
        }
    }

    public function test_a_breadcrumb_label_is_escaped_once_wherever_the_trail_repeats_it(): void
    {
        $html = Blade::render('<x-neura::breadcrumbs :max-items="2" truncate><x-neura::breadcrumbs.item href="/">Home</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/r">{{ \'R&D\' }}</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item></x-neura::breadcrumbs>');

        $this->assertStringNotContainsString('&amp;amp;', $html);
        // The "…" menu, the back link and the tooltip show the label as written.
        $this->assertSame(3, substr_count($html, '>R&amp;D</span>'));
        $this->assertStringContainsString('data-bc-label="R&amp;D"', $html);
    }

    public function test_a_bar_title_escapes_its_label_once(): void
    {
        $html = Blade::render('<x-neura::bars :data="[[\'value\' => 2, \'label\' => \'R&D\']]" />');

        $this->assertStringContainsString('title="R&amp;D: 2"', $html);
        $this->assertStringNotContainsString('&amp;amp;', $html);
    }

    /** Laravel's dynamic component turned `::class` into class="$class" and failed on `@click`. */
    public function test_an_icon_keeps_the_alpine_attributes_it_is_given(): void
    {
        // One of the kit's own icons, and one of Heroicons where the package is installed.
        $icons = class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class) ? ['arrow-down', 'chevron-down'] : ['arrow-down'];

        foreach ($icons as $icon) {
            $html = html_entity_decode(Blade::render('<x-neura::icon :name="$icon" :set="$set" class="size-3" ::class="open && \'rotate-180\'" ::style="{ rotate: turn }" @click.stop="open = ! open" x-show="shown" />', [
                'icon' => $icon,
                'set' => $icon === 'arrow-down' ? 'neura' : null,
            ]), ENT_QUOTES);

            $this->assertMatchesRegularExpression('/ class="[^"]*\bsize-3\b[^"]*"/', $html, $icon);
            $this->assertStringContainsString('x-bind:class="open && \'rotate-180\'"', $html, $icon);
            $this->assertStringContainsString('x-bind:style="{ rotate: turn }"', $html, $icon);
            $this->assertStringContainsString('x-on:click.stop="open = ! open"', $html, $icon);
            $this->assertStringContainsString('x-show="shown"', $html, $icon);
            $this->assertStringNotContainsString('"$', $html, $icon);
        }
    }
}
