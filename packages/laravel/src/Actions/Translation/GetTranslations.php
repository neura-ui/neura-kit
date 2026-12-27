<?php

namespace Neura\Kit\Actions\Translation;

use Illuminate\Http\JsonResponse;

/**
 * Serve the kit's client-side translation bundle for a locale.
 *
 * The response is cached hard and tagged with an ETag: the strings only change
 * on deploy, so browsers should not re-fetch them on every page.
 */
class GetTranslations
{
    public function __invoke(string $locale): JsonResponse
    {
        $translations = $this->load($this->sanitizeLocale($locale));

        if ($translations === []) {
            return response()->json([], 404);
        }

        $etag = '"'.md5((string) json_encode($translations, JSON_UNESCAPED_UNICODE)).'"';

        if (request()->header('If-None-Match') === $etag) {
            return response()->json(null, 304);
        }

        return response()->json($translations, 200, [
            'Content-Type' => 'application/json; charset=utf-8',
            'Cache-Control' => 'public, max-age=86400, stale-while-revalidate=604800',
            'ETag' => $etag,
        ]);
    }

    /** The locale reaches the filesystem, so strip anything path-like. */
    private function sanitizeLocale(string $locale): string
    {
        return preg_replace('/[^a-z0-9_-]/i', '', $locale) ?? '';
    }

    /**
     * The strings neura_trans() gives in that locale. The kit's alone: what else the app
     * translates is its own, and goes to no page through here.
     *
     * @return array<string, string>
     */
    private function load(string $locale): array
    {
        $kit = json_decode((string) file_get_contents(__DIR__.'/../../../resources/lang/en.json'), true);

        return array_intersect_key(neura_load_translations($locale), $kit ?? []);
    }
}
