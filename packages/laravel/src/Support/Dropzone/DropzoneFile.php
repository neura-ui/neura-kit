<?php

namespace Neura\Kit\Support\Dropzone;

use Illuminate\Support\Facades\Storage;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;

/**
 * A file received in chunks: Livewire's temporary file, with the name it was sent under. Livewire
 * reads that name in the file's own, which is here an identifier; it is in the notes kept beside it.
 */
class DropzoneFile extends TemporaryUploadedFile
{
    public function __construct(string $uuid, string $disk)
    {
        parent::__construct($uuid, $disk);

        // Where the chunks are put together, whatever folder Livewire has for its own files.
        $this->path = ChunkedTemporaryFile::path($uuid);
    }

    public function getClientOriginalName(): string
    {
        $storage = Storage::disk($this->disk);
        $notes = $storage->exists($this->path.'.meta') ? json_decode((string) $storage->get($this->path.'.meta'), true) : [];

        return (string) ($notes['filename'] ?? basename($this->path));
    }

    public function getClientOriginalExtension(): string
    {
        return pathinfo($this->getClientOriginalName(), PATHINFO_EXTENSION);
    }
}
