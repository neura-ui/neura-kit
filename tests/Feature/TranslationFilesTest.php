<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\File;
use Illuminate\Support\ServiceProvider;
use Neura\Kit\NeuraKitServiceProvider;
use Neura\Kit\Tests\TestCase;

/** The kit's strings and the app's own words for them: the same in a view and in a script. */
class TranslationFilesTest extends TestCase
{
    private string $folder;

    protected function setUp(): void
    {
        parent::setUp();

        $this->folder = sys_get_temp_dir().'/neura-lang-'.uniqid();
        File::ensureDirectoryExists($this->folder);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->folder);

        parent::tearDown();
    }

    private function says(string $locale, array $strings): void
    {
        $this->app->useLangPath($this->folder);
        File::put("{$this->folder}/{$locale}.json", json_encode($strings));
    }

    private function kit(string $locale): array
    {
        return json_decode(File::get(__DIR__."/../../packages/laravel/resources/lang/{$locale}.json"), true);
    }

    public function test_each_language_keeps_its_own_words(): void
    {
        $this->says('en', ['search' => 'Find']);
        $this->says('fr', ['cancel' => 'Laisser tomber']);

        $french = neura_load_translations('fr');

        $this->assertSame([$this->kit('fr')['search'], 'Laisser tomber'], [$french['search'], $french['cancel']]);
        $this->assertSame(['Find', $this->kit('en')['cancel']], [neura_load_translations('en')['search'], neura_load_translations('en')['cancel']]);
        // A language the kit does not speak: English under what the app says.
        $this->says('es', ['cancel' => 'Cancelar']);
        $this->assertSame(['Find', 'Cancelar'], [neura_load_translations('es')['search'], neura_load_translations('es')['cancel']]);
    }

    public function test_a_script_is_given_the_words_of_the_views(): void
    {
        $this->says('en', ['search' => 'Find', 'Internal memo' => 'Not for everyone']);
        $this->says('fr', ['cancel' => 'Laisser tomber', 'Internal memo' => 'Pas pour tous']);

        foreach (['en', 'fr', 'es'] as $locale) {
            $strings = $this->get("/neura-kit/lang/{$locale}.json")->assertOk()->json();

            $this->assertSame(array_diff_key(neura_load_translations($locale), ['Internal memo' => '']), $strings, $locale);
        }
    }

    public function test_the_published_files_go_where_they_are_read(): void
    {
        $this->assertSame([lang_path()], array_values(ServiceProvider::pathsToPublish(NeuraKitServiceProvider::class, 'neura-lang')));
    }
}
