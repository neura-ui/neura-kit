<?php

namespace Neura\Kit\Services\Upload;

/**
 * Service for sanitizing filenames to prevent security issues
 */
class FileNameSanitizerService
{
    /**
     * Sanitize filename to prevent directory traversal and other attacks
     */
    public function sanitize(string $fileName): string
    {
        // Remove dangerous characters
        $fileName = str_replace(['..', '/', '\\', "\0"], '', $fileName);

        // Keep only alphanumeric characters, dots, hyphens and underscores
        $fileName = preg_replace('/[^a-zA-Z0-9._-]/', '_', $fileName);

        // Limit length
        if (strlen($fileName) > 255) {
            $extension = pathinfo($fileName, PATHINFO_EXTENSION);
            $basename = substr(pathinfo($fileName, PATHINFO_FILENAME), 0, 200);
            $fileName = $basename . '.' . $extension;
        }

        // Ensure filename is not empty
        if (empty($fileName) || $fileName === '.') {
            $fileName = 'file_' . uniqid();
        }

        return $fileName;
    }

    /**
     * A name a file can be stored under in a folder the web server reads: neither hidden, nor of a
     * kind the server would run.
     */
    public function forStorage(string $fileName): string
    {
        $fileName = ltrim($this->sanitize($fileName), '.');
        $runs = '/\.(?:php\d*|phtml|phar|pht|phps|cgi|pl|py|asp|aspx|jsp)(?=\.|$)/i';

        // Each of its extensions counts: Apache can run a `name.php.txt`.
        $fileName = preg_replace_callback($runs, fn (array $found): string => '_'.substr($found[0], 1), $fileName, -1, $count);

        return match (true) {
            $fileName === '' => 'file_'.uniqid(),
            $count > 0 && ! str_contains($fileName, '.') => $fileName.'.txt',
            default => $fileName,
        };
    }
}
