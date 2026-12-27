<?php

namespace Neura\Kit\Concerns;

use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;
use Neura\Kit\Support\Dropzone\DropzoneFiles;

/**
 * For a Livewire component with a dropzone: what the browser sent, as files ready to store.
 *
 *     class Documents extends Component
 *     {
 *         use WithDropzone;
 *
 *         public $documents = [];
 *
 *         public function save()
 *         {
 *             foreach ($this->getDropzoneFiles('documents') as $file) {
 *                 $file->store('documents');
 *             }
 *
 *             // or at once
 *             $paths = $this->storeDropzoneFiles('documents', 'uploads/documents');
 *         }
 *     }
 *
 * All protected: a public method of a Livewire component can be called by the browser, which would
 * then choose the property to empty, and the disk and the folder a file goes to.
 */
trait WithDropzone
{
    protected function getDropzoneFiles(string $property): DropzoneFiles
    {
        return DropzoneFiles::from($this->{$property} ?? []);
    }

    /** The file of a dropzone that takes one; the first of a dropzone that takes several. */
    protected function getDropzoneFile(string $property): ?TemporaryUploadedFile
    {
        return $this->getDropzoneFiles($property)->first();
    }

    /**
     * @param  string|null  $disk  The app's default disk unless given.
     * @return array<int, string> The paths of the stored files.
     */
    protected function storeDropzoneFiles(string $property, string $path, ?string $disk = null): array
    {
        return $this->getDropzoneFiles($property)->storeAll($path, $disk);
    }

    /** @param  string|null  $disk  The app's default disk unless given. */
    protected function storeDropzoneFile(string $property, string $path, ?string $disk = null): ?string
    {
        return $this->getDropzoneFile($property)?->store($path, $disk ?? config('filesystems.default')) ?: null;
    }

    protected function clearDropzone(string $property): void
    {
        $this->{$property} = [];
    }
}
