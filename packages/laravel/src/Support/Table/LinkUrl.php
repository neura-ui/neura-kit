<?php

namespace Neura\Kit\Support\Table;

/**
 * The address of a link the table draws from a row, whose values may be anybody's.
 */
class LinkUrl
{
    /** The address, or null when it would run a script. */
    public static function safe(mixed $url): ?string
    {
        $url = (string) $url;

        return preg_match('/^(?:javascript|vbscript|data):/i', self::bare($url)) ? null : $url;
    }

    /** A cell's: a mail address and a phone number get their scheme (`linkType`, from Column::email() and phone()). */
    public static function forCell(mixed $url, ?string $linkType = null): ?string
    {
        $url = (string) $url;
        $plain = ! in_array($url, ['', '#'], true) && ! str_contains($url, '/') && ! preg_match('/^[a-z][a-z0-9+.-]*:/i', self::bare($url));

        return match (true) {
            $plain && $linkType === 'email' => 'mailto:'.trim($url),
            $plain && $linkType === 'phone' => 'tel:'.preg_replace('/[^\d+*#]/', '', $url),
            default => self::safe($url),
        };
    }

    /** As a browser reads a scheme: without the blanks and the control characters in it. */
    private static function bare(string $url): string
    {
        return (string) preg_replace('/[\x00-\x20]+/', '', $url);
    }
}
