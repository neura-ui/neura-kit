<?php

namespace Neura\Kit\Tests\Unit\Console;

use Illuminate\Filesystem\Filesystem;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/** The name given to a generator, however it is written, as the class, the file and the view it makes. */
class GeneratedNamesTest extends TestCase
{
    /** @var array<string, string> The files written, by path from the app. */
    private array $written = [];

    protected function setUp(): void
    {
        parent::setUp();

        $keep = function (string $path, string $contents): void {
            $this->written[ltrim(str_replace($this->app->basePath(), '', $path), '/')] = $contents;
        };

        $this->app->instance('files', $files = new class($keep) extends Filesystem
        {
            public function __construct(private \Closure $keep) {}

            public function put($path, $contents, $lock = false)
            {
                ($this->keep)($path, $contents);

                return strlen($contents);
            }

            public function makeDirectory($path, $mode = 0755, $recursive = false, $force = false)
            {
                return true;
            }
        });
        $this->app->instance(Filesystem::class, $files);

        config(['livewire.class_namespace' => 'App\\Livewire', 'livewire.view_path' => resource_path('views/livewire')]);
    }

    #[DataProvider('names')]
    public function test_a_modal_and_a_table(string $name, string $class, string $view): void
    {
        $this->artisan('neura-kit:make-modal', ['name' => $name])->assertExitCode(0);

        $file = 'app/Livewire/'.str_replace('\\', '/', $class).'.php';
        $this->assertSame([$file, "resources/views/livewire/{$view}.blade.php"], array_keys($this->written));

        $namespace = rtrim('App\\Livewire\\'.implode('\\', array_slice(explode('\\', $class), 0, -1)), '\\');
        $this->assertStringContainsString("namespace {$namespace};", $this->written[$file]);
        $this->assertStringContainsString('class '.class_basename($class).' extends ModalComponent', $this->written[$file]);
        $this->assertStringContainsString("view('livewire.".str_replace('/', '.', $view)."')", $this->written[$file]);

        $this->written = [];
        $this->artisan('neura-kit:make-table', ['name' => $name])->assertExitCode(0);

        $this->assertSame([$file], array_keys($this->written));
        $this->assertStringContainsString("namespace {$namespace};", $this->written[$file]);
        $this->assertStringContainsString('class '.class_basename($class).' extends BaseTable', $this->written[$file]);
    }

    public static function names(): array
    {
        return [
            ['UserEdit', 'UserEdit', 'user-edit'],
            ['user-edit', 'UserEdit', 'user-edit'],
            ['user_edit', 'UserEdit', 'user-edit'],
            ['edit user', 'EditUser', 'edit-user'],
            ['admin/user-edit', 'Admin\\UserEdit', 'admin/user-edit'],
            ['admin.user-edit', 'Admin\\UserEdit', 'admin/user-edit'],
            ['Admin\\UserEdit', 'Admin\\UserEdit', 'admin/user-edit'],
            ['/BackOffice/People/UserEdit', 'BackOffice\\People\\UserEdit', 'back-office/people/user-edit'],
            ['App\\Livewire\\Admin\\UserEdit', 'Admin\\UserEdit', 'admin/user-edit'],
        ];
    }

    public function test_the_title_of_a_modal_is_its_name_alone(): void
    {
        $this->artisan('neura-kit:make-modal', ['name' => 'admin/user-edit'])->assertExitCode(0);

        $this->assertMatchesRegularExpression('/>\s*User Edit\s*</', last($this->written));
    }

    #[DataProvider('spotlight')]
    public function test_a_spotlight_command(string $name, array $options, string $file, string $title, string $id): void
    {
        $this->artisan('make:spotlight', ['name' => $name, ...$options])->assertExitCode(0);

        $this->assertSame(["app/Spotlight/{$file}.php"], array_keys($this->written));
        $code = last($this->written);
        $this->assertStringContainsString('namespace App\\Spotlight\\'.str_replace('/', '\\', dirname($file)).';', $code);
        $this->assertStringContainsString('class '.basename($file).' ', $code);
        $this->assertStringContainsString($title, $code);
        $id === '' ?: $this->assertStringContainsString("'{$id}'", $code);
    }

    public static function spotlight(): array
    {
        return [
            ['ToggleDarkMode', [], 'Commands/ToggleDarkMode', "'Toggle Dark Mode'", ''],
            ['toggle-dark-mode', [], 'Commands/ToggleDarkMode', "'Toggle Dark Mode'", ''],
            ['admin/purge-command', [], 'Commands/Admin/PurgeCommand', "'Purge'", ''],
            ['App\\Spotlight\\Commands\\Purge', [], 'Commands/Purge', "'Purge'", ''],
            ['shop/users-search', ['--type' => 'search'], 'Search/Shop/UsersSearch', 'Users Search', 'shop-users-search'],
        ];
    }

    #[DataProvider('refused')]
    public function test_a_name_that_is_no_class_writes_nothing(string $name): void
    {
        foreach (['neura-kit:make-modal', 'neura-kit:make-table'] as $command) {
            $this->artisan($command, ['name' => $name])->assertExitCode(1);
        }
        $this->artisan('make:spotlight', ['name' => $name]);

        $this->assertSame([], $this->written);
    }

    public static function refused(): array
    {
        return [['2fa'], ['admin/list'], ['users!'], ['/'], ['string'], ['admin/2fa/setup'], ['2024/report']];
    }
}
