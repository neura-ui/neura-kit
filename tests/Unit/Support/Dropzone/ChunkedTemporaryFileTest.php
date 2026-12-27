<?php

namespace Neura\Kit\Tests\Unit\Support\Dropzone;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;
use Neura\Kit\Support\Dropzone\ChunkedTemporaryFile;
use Neura\Kit\Support\Dropzone\DropzoneFiles;
use Neura\Kit\Tests\TestCase;
use Livewire\LivewireManager;
use PHPUnit\Framework\Attributes\RequiresMethod;

#[RequiresMethod(LivewireManager::class, 'component')]
class ChunkedTemporaryFileTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['livewire.temporary_file_upload.disk' => 'local']);
        Storage::disk('local')->deleteDirectory('livewire-tmp');
    }

    protected function tearDown(): void
    {
        Storage::disk('local')->deleteDirectory('livewire-tmp');
        parent::tearDown();
    }

    /** @test */
    public function it_creates_temporary_file_from_chunk_upload()
    {
        $uuid = \Illuminate\Support\Str::uuid()->toString();
        $fileName = 'test-document.pdf';

        // Simule un fichier uploadé par chunks
        $this->createFakeChunkUpload($uuid, $fileName);

        // Crée le TemporaryUploadedFile
        $file = ChunkedTemporaryFile::createFromChunkUpload($uuid);

        $this->assertInstanceOf(TemporaryUploadedFile::class, $file);
        $this->assertSame('test-document.pdf', $file->getClientOriginalName());
        $this->assertSame('pdf', $file->getClientOriginalExtension());
        $this->assertTrue(Storage::disk('local')->exists("livewire-tmp/{$uuid}"));
    }

    /** @test */
    public function it_returns_null_for_non_existent_uuid()
    {
        $uuid = \Illuminate\Support\Str::uuid()->toString();

        $file = ChunkedTemporaryFile::createFromChunkUpload($uuid);

        $this->assertNull($file);
    }

    /** @test */
    public function it_creates_temporary_file_when_only_raw_chunk_exists()
    {
        $uuid = \Illuminate\Support\Str::uuid()->toString();

        Storage::disk('local')->put("livewire-tmp/{$uuid}", 'file content');

        $file = ChunkedTemporaryFile::createFromChunkUpload($uuid);

        $this->assertInstanceOf(TemporaryUploadedFile::class, $file);
        $this->assertSame([$uuid, ''], [$file->getClientOriginalName(), $file->getClientOriginalExtension()]);
    }

    /** @test */
    public function it_reads_the_files_where_the_chunks_are_received()
    {
        $uuid = \Illuminate\Support\Str::uuid()->toString();
        $this->createFakeChunkUpload($uuid, 'report.txt');

        // Livewire as it installs, its files on the app's default disk and in the folder it is told.
        config(['livewire.temporary_file_upload' => ['disk' => null, 'directory' => 'elsewhere'], 'filesystems.default' => 'public']);

        $file = DropzoneFiles::from([['uuid' => $uuid]])->first();

        $this->assertSame('Fake file content for testing', $file?->get());
        $this->assertSame('report.txt', $file->getClientOriginalName());
    }

    /** @test */
    public function it_ignores_what_is_no_file_of_a_dropzone()
    {
        foreach ([null, '', 'str', 5, ['uuid' => ['a']], ['uuid' => 5], ['uuid' => '../../x'], [5, null, ['uuid' => '../x'], [[]]]] as $given) {
            $this->assertCount(0, DropzoneFiles::from($given), json_encode($given));
        }
    }

    /** @test */
    public function it_takes_the_files_livewire_uploads_itself()
    {
        Storage::disk('local')->put('livewire-tmp/photo.png', 'x');
        $photo = new TemporaryUploadedFile('photo.png', 'local');

        $this->assertSame([$photo], DropzoneFiles::from([$photo])->all());
        $this->assertSame([$photo], DropzoneFiles::from($photo)->all());
    }

    /** @test */
    public function it_stores_the_files_under_the_names_they_were_sent_with()
    {
        Storage::fake('public');
        Storage::disk('public')->put('docs/report.txt', 'of someone else');

        $sent = ['report.txt', 'report.txt', '../.htaccess', 'shell.php', 'shell.PHP.jpg', 'archive.tar.gz'];
        $uuids = array_map(function (string $name): array {
            $this->createFakeChunkUpload($uuid = \Illuminate\Support\Str::uuid()->toString(), $name);

            return ['uuid' => $uuid];
        }, $sent);

        $paths = DropzoneFiles::from($uuids)->storeAllAs('docs', 'public');

        $this->assertSame(['docs/report-2.txt', 'docs/report-3.txt', 'docs/htaccess', 'docs/shell_php.txt', 'docs/shell_PHP.jpg', 'docs/archive.tar.gz'], $paths);
        $this->assertSame('of someone else', Storage::disk('public')->get('docs/report.txt'));
        Storage::disk('public')->assertExists($paths);
    }

    /** @test */
    public function it_creates_multiple_temporary_files_from_uuids()
    {
        $uuid1 = \Illuminate\Support\Str::uuid()->toString();
        $uuid2 = \Illuminate\Support\Str::uuid()->toString();

        $this->createFakeChunkUpload($uuid1, 'file1.pdf');
        $this->createFakeChunkUpload($uuid2, 'file2.pdf');

        $files = ChunkedTemporaryFile::createMultipleFromChunkUpload([$uuid1, $uuid2]);

        $this->assertCount(2, $files);
        $this->assertContainsOnlyInstancesOf(TemporaryUploadedFile::class, $files);
    }

    /** @test */
    public function it_filters_out_invalid_uuids_when_creating_multiple()
    {
        $validUuid = \Illuminate\Support\Str::uuid()->toString();
        $invalidUuid = \Illuminate\Support\Str::uuid()->toString();

        $this->createFakeChunkUpload($validUuid, 'file.pdf');
        // Ne crée pas de fichier pour invalidUuid

        $files = ChunkedTemporaryFile::createMultipleFromChunkUpload([$validUuid, $invalidUuid]);

        $this->assertCount(1, $files);
    }

    /** @test */
    public function it_cleans_up_expired_files()
    {
        $oldUuid = \Illuminate\Support\Str::uuid()->toString();
        $recentUuid = \Illuminate\Support\Str::uuid()->toString();

        // Crée un vieux fichier (plus de 24h)
        $this->createFakeChunkUpload($oldUuid, 'old-file.pdf', now()->subDays(2)->timestamp);

        // Crée un fichier récent
        $this->createFakeChunkUpload($recentUuid, 'recent-file.pdf', now()->timestamp);

        // Nettoie les fichiers de plus de 24h (1440 minutes)
        $cleaned = ChunkedTemporaryFile::cleanup(1440);

        $this->assertEquals(1, $cleaned);
        $this->assertFalse(Storage::disk('local')->exists("livewire-tmp/{$oldUuid}"));
        $this->assertTrue(Storage::disk('local')->exists("livewire-tmp/{$recentUuid}"));
    }

    /** @test */
    public function it_cleans_up_what_an_upload_left_behind()
    {
        $storage = Storage::disk('local');
        foreach (['chunks/old/chunk_0', 'chunks/old/chunk_1', 'chunks/going/chunk_0', 'chunks/going/chunk_1', 'taken.meta', 'just-taken.meta'] as $file) {
            $storage->put("livewire-tmp/{$file}", '{}');
        }
        foreach (['chunks/old/chunk_0', 'chunks/old/chunk_1', 'chunks/going/chunk_0', 'taken.meta'] as $file) {
            touch($storage->path("livewire-tmp/{$file}"), now()->subDays(2)->timestamp);
        }

        $this->assertSame(1, ChunkedTemporaryFile::cleanup());
        $this->assertSame(['livewire-tmp/chunks/going/chunk_0', 'livewire-tmp/chunks/going/chunk_1', 'livewire-tmp/just-taken.meta'], $storage->allFiles('livewire-tmp'));
    }

    /** @test */
    public function it_returns_zero_when_no_files_to_cleanup()
    {
        $cleaned = ChunkedTemporaryFile::cleanup(1440);

        $this->assertEquals(0, $cleaned);
    }

    /** @test */
    public function it_cleans_up_files_based_on_custom_age()
    {
        $uuid = \Illuminate\Support\Str::uuid()->toString();

        // Crée un fichier de 2h
        $this->createFakeChunkUpload($uuid, 'file.pdf', now()->subHours(2)->timestamp);

        // Nettoie les fichiers de plus de 1h (60 minutes)
        $cleaned = ChunkedTemporaryFile::cleanup(60);

        $this->assertEquals(1, $cleaned);
        $this->assertFalse(Storage::disk('local')->exists("livewire-tmp/{$uuid}"));
    }

    /**
     * Helper pour créer un faux upload par chunks
     */
    protected function createFakeChunkUpload(string $uuid, string $fileName, ?int $timestamp = null): void
    {
        $disk = 'local';
        $path = "livewire-tmp/{$uuid}";

        // Crée le fichier
        $content = 'Fake file content for testing';
        Storage::disk($disk)->put($path, $content);

        // Crée les métadonnées
        $metadata = [
            'filename' => $fileName,
            'size' => strlen($content),
            'mime' => 'application/pdf',
            'path' => $path,
            'uploaded_at' => $timestamp ?? now()->timestamp,
        ];

        Storage::disk($disk)->put("{$path}.meta", json_encode($metadata));
    }
}
