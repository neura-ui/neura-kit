<?php

namespace Neura\Kit\Support\Dropzone;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;
use Neura\Kit\Services\Upload\FileNameSanitizerService;

/**
 * The files of a dropzone, ready to store.
 *
 * @extends Collection<int, TemporaryUploadedFile>
 */
class DropzoneFiles extends Collection
{
    /**
     * @param  mixed  $dropzoneData  The dropzone's property: a file, several, or whatever the browser put there.
     */
    public static function from(mixed $dropzoneData): static
    {
        $several = is_array($dropzoneData) && ! isset($dropzoneData['uuid']);

        return new static(ChunkedTemporaryFile::createMultipleFromChunkUpload($several ? $dropzoneData : [$dropzoneData]));
    }

    public function first(?callable $callback = null, $default = null): ?TemporaryUploadedFile
    {
        return parent::first($callback, $default);
    }

    /**
     * Stored under names of their own.
     *
     * @return array<int, string> Their paths.
     */
    public function storeAll(string $path, ?string $disk = null): array
    {
        return $this->map(fn (TemporaryUploadedFile $file) => $file->store($path, $disk ?? config('filesystems.default')))->all();
    }

    /**
     * Stored under the names they were sent with. A name already taken in the folder gets a number:
     * a visitor who sends a `report.pdf` does not replace another's.
     *
     * @return array<int, string> Their paths.
     */
    public function storeAllAs(string $path, ?string $disk = null): array
    {
        $disk ??= config('filesystems.default');
        $names = new FileNameSanitizerService;

        return $this->map(function (TemporaryUploadedFile $file) use ($path, $disk, $names) {
            $name = $names->forStorage($file->getClientOriginalName());
            ['filename' => $base, 'extension' => $extension] = pathinfo($name) + ['extension' => ''];

            for ($number = 2; Storage::disk($disk)->exists(trim("{$path}/{$name}", '/')); $number++) {
                $name = "{$base}-{$number}".($extension === '' ? '' : ".{$extension}");
            }

            return $file->storeAs($path, $name, $disk);
        })->all();
    }
}
