<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Storage;
use Livewire\Attributes\Locked;
use Livewire\Component;
use Livewire\Exceptions\MethodNotFoundException;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Concerns\WithDropzone;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/** What WithDropzone gives a component, and does not give the browser. */
#[RequiresMethod(LivewireManager::class, 'test')]
class WithDropzoneTest extends TestCase
{
    private const UUID = '11111111-1111-4111-8111-111111111111';

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        Storage::fake('public');
        Storage::disk('local')->put('livewire-tmp/'.self::UUID, 'hello');
        Storage::disk('local')->put('livewire-tmp/'.self::UUID.'.meta', json_encode(['filename' => 'hello.txt']));
    }

    #[DataProvider('helpers')]
    public function test_the_browser_cannot_call_its_helpers(string $method, array $arguments): void
    {
        $component = Livewire::test(DocumentsForm::class)->set('documents', ['uuid' => self::UUID]);

        try {
            $component->call($method, ...$arguments);
            $this->fail("{$method} answers the browser");
        } catch (MethodNotFoundException) {
            $this->assertSame([], Storage::disk('public')->allFiles());
        }
    }

    public static function helpers(): array
    {
        return [
            ['getDropzoneFiles', ['documents']],
            ['getDropzoneFile', ['documents']],
            ['storeDropzoneFiles', ['documents', 'anywhere', 'public']],
            ['storeDropzoneFile', ['documents', 'anywhere', 'public']],
            ['clearDropzone', ['folders']],
        ];
    }

    public function test_the_component_does(): void
    {
        Livewire::test(DocumentsForm::class)
            ->set('documents', ['uuid' => self::UUID])
            ->call('save')
            ->assertSet('stored', 1)
            ->assertSet('documents', []);

        $this->assertSame(['hello'], array_map(Storage::disk('public')->get(...), Storage::disk('public')->files('uploads')));
    }

    public function test_what_is_no_file_stores_nothing(): void
    {
        foreach (['str', ['uuid' => ['a']], ['uuid' => '../../x'], [5]] as $given) {
            Livewire::test(DocumentsForm::class)->set('documents', $given)->call('save')->assertSet('stored', 0)
                ->set('documents', $given)->call('saveOne')->assertSet('stored', 0);
        }
    }
}

class DocumentsForm extends Component
{
    use WithDropzone;

    public $documents = [];

    #[Locked]
    public array $folders = [1, 2];

    public int $stored = 0;

    public function save(): void
    {
        $this->stored = count($this->storeDropzoneFiles('documents', 'uploads', 'public'));
        $this->clearDropzone('documents');
    }

    public function saveOne(): void
    {
        $this->stored = $this->storeDropzoneFile('documents', 'uploads', 'public') === null ? 0 : 1;
    }

    public function render(): string
    {
        return '<div></div>';
    }
}
