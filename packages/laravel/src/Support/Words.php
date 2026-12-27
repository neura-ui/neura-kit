<?php

declare(strict_types=1);

namespace Neura\Kit\Support;

/** The words a component's script writes itself, taken from the language files. */
final class Words
{
    /**
     * Every word whose key starts with one of these names, without it: `sheetsAddSheet` is `addSheet`.
     * The last name wins when two have the same word.
     *
     * @return array<string, string>
     */
    public static function of(string ...$names): array
    {
        static $known = [];

        $locale = app()->getLocale();

        return $known[$locale.':'.implode(',', $names)] ??= self::read($locale, $names);
    }

    /**
     * @param  array<int, string>  $names
     * @return array<string, string>
     */
    private static function read(string $locale, array $names): array
    {
        $all = neura_load_translations($locale);
        $words = [];

        foreach ($names as $name) {
            foreach ($all as $key => $text) {
                $rest = str_starts_with((string) $key, $name) ? substr((string) $key, strlen($name)) : '';

                if ($rest !== '' && ctype_upper($rest[0]) && is_string($text)) {
                    $words[lcfirst($rest)] = $text;
                }
            }
        }

        return $words;
    }
}
