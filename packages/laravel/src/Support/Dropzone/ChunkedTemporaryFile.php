<?php

namespace Neura\Kit\Support\Dropzone;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

/**
 * The files a dropzone sends in chunks, found again from what it gave its property.
 */
class ChunkedTemporaryFile
{
    /** Where the chunks are received, and where the file made of them is read. */
    public static function disk(): string
    {
        return config('neura-kit.upload.disk') ?: 'local';
    }

    public static function path(string $uuid): string
    {
        return "livewire-tmp/{$uuid}";
    }

    /**
     * What is given comes from the browser: anything that is no file of a dropzone gives none.
     *
     * @param  mixed  $data  An identifier, what the dropzone gave for a file (`['uuid' => …]`), or a file of Livewire's own upload.
     */
    public static function createFromChunkUpload(mixed $data): ?TemporaryUploadedFile
    {
        if ($data instanceof TemporaryUploadedFile) {
            return $data;
        }

        $uuid = is_array($data) ? ($data['uuid'] ?? null) : $data;

        if (! Str::isUuid($uuid) || ! Storage::disk(self::disk())->exists(self::path($uuid))) {
            return null;
        }

        return new DropzoneFile($uuid, self::disk());
    }

    /**
     * @param  array<int, mixed>  $items
     * @return array<int, TemporaryUploadedFile>
     */
    public static function createMultipleFromChunkUpload(array $items): array
    {
        return array_values(array_filter(array_map(self::createFromChunkUpload(...), $items)));
    }

    /** The file of a dropzone that takes one. */
    public static function fromDropzone(mixed $dropzoneData): ?TemporaryUploadedFile
    {
        return self::createFromChunkUpload($dropzoneData);
    }

    /**
     * The files of a dropzone that takes several.
     *
     * @param  array<int, mixed>  $dropzoneDataArray
     * @return array<int, TemporaryUploadedFile>
     */
    public static function fromDropzoneMultiple(array $dropzoneDataArray): array
    {
        return self::createMultipleFromChunkUpload($dropzoneDataArray);
    }

    /**
     * Deletes the files received too long ago.
     *
     * @return int How many there were.
     */
    public static function cleanup(int $olderThanMinutes = 1440): int
    {
        $storage = Storage::disk(self::disk());

        if (! $storage->exists('livewire-tmp')) {
            return 0;
        }

        $count = 0;
        $before = now()->timestamp - $olderThanMinutes * 60;

        // The chunks of a file that never came whole.
        foreach ($storage->directories('livewire-tmp/chunks') as $chunks) {
            $received = collect($storage->files($chunks));

            if ($received->isNotEmpty() && $received->every(fn (string $chunk): bool => $storage->lastModified($chunk) < $before)) {
                $storage->deleteDirectory($chunks);
                $count++;
            }
        }

        foreach ($storage->files('livewire-tmp') as $file) {
            // Livewire's own uploads have no notes beside them, and are deleted by Livewire.
            if (str_ends_with($file, '.meta') || ! $storage->exists("{$file}.meta")) {
                continue;
            }

            $uploadedAt = json_decode((string) $storage->get("{$file}.meta"), true)['uploaded_at'] ?? 0;

            if ($uploadedAt < $before) {
                $storage->delete([$file, "{$file}.meta"]);
                $count++;
            }
        }

        // The notes of a file already taken.
        foreach ($storage->files('livewire-tmp') as $file) {
            if (str_ends_with($file, '.meta') && ! $storage->exists(substr($file, 0, -5)) && $storage->lastModified($file) < $before) {
                $storage->delete($file);
            }
        }

        return $count;
    }
}
