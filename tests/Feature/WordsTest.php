<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/** The words of the views: each one in every language the kit speaks, none written in English in a view. */
class WordsTest extends TestCase
{
    private const VIEWS = __DIR__.'/../../packages/laravel/resources/views';

    /** What a view asks of its reader's language and answers itself when it is not there. */
    private const ANSWERED = ['noAiProvider'];

    /** @return iterable<string, string> */
    private static function views(): iterable
    {
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator(self::VIEWS)) as $file) {
            if ($file->isFile() && str_ends_with($file->getFilename(), '.blade.php')) {
                yield substr($file->getPathname(), strlen(self::VIEWS) + 1) => preg_replace('/\{\{--.*?--\}\}/s', '', file_get_contents($file->getPathname()));
            }
        }
    }

    #[DataProvider('locales')]
    public function test_every_word_a_view_asks_for_is_there(string $locale): void
    {
        $words = json_decode(file_get_contents(__DIR__."/../../packages/laravel/resources/lang/{$locale}.json"), true);
        $missing = [];

        foreach (self::views() as $view => $source) {
            // __('word') and neura_trans('word') alone: with a text of its own to fall back on, neura_trans has one in English only.
            preg_match_all('/(?:__|neura_trans)\(\s*([\'"])((?:(?!\1).)+)\1\s*[,)]/', $source, $asked);
            foreach (array_diff(array_unique($asked[2]), array_keys($words), self::ANSWERED) as $word) {
                $missing[] = "{$view}: {$word}";
            }
        }

        $this->assertSame([], $missing);
    }

    /** @return array<string, array{string}> */
    public static function locales(): array
    {
        return ['English' => ['en'], 'French' => ['fr']];
    }

    public function test_no_view_names_a_control_in_english(): void
    {
        $written = [];

        foreach (self::views() as $view => $source) {
            preg_match_all('/\s(?:aria-label|title|placeholder)="([A-Z][a-z][^"{]*)[^"]*"/', $source, $found);
            foreach ($found[1] as $words) {
                $written[] = "{$view}: {$words}";
            }
        }

        $this->assertSame([], $written);
    }

    public function test_the_controls_speak_the_apps_language(): void
    {
        app()->setLocale('fr');

        $this->assertStringContainsString('aria-label="Augmenter Places"', Blade::render('<x-neura::number-field label="Places" />'));
        $this->assertStringContainsString('aria-label="Afficher ou masquer la barre latérale"', Blade::render('<x-neura::sidebar.toggle />'));
        $pad = html_entity_decode(Blade::render('<x-neura::signature-pad />'), ENT_QUOTES);
        foreach (['Zone de signature', 'Signez ici', "Couleur de l'encre", 'Rétablir', 'Enregistrer en'] as $words) {
            $this->assertStringContainsString($words, $pad);
        }
    }
}
