<?php

declare(strict_types=1);

namespace Neura\Kit\Services;

use Illuminate\Support\Facades\Session;
use Illuminate\Support\Str;

/**
 * Toasts queued on the server, outside Livewire: a controller flashes them to the session and
 * the next page shows them, through <neura::toast> (Blade) or the shared Inertia props (React
 * and Vue). Inside a Livewire component, $this->toast() shows them on the current page.
 *
 * Each request can queue several. Every toast carries an id, so a page that receives the
 * same props twice (an Inertia history visit) shows it once.
 */
class ToastService
{
    public const SESSION_KEY = 'neura-kit.toasts';

    /** Where one toast used to be flashed, still read so apps that write it keep working. */
    public const LEGACY_KEY = 'notify';

    public const TYPES = ['success', 'error', 'warning', 'info'];

    public function success(string $content, int $duration = 4000): void
    {
        $this->flash($content, 'success', $duration);
    }

    public function warning(string $content, int $duration = 4000): void
    {
        $this->flash($content, 'warning', $duration);
    }

    public function error(string $content, int $duration = 4000): void
    {
        $this->flash($content, 'error', $duration);
    }

    public function info(string $content, int $duration = 4000): void
    {
        $this->flash($content, 'info', $duration);
    }

    /** Queues a toast for the next page. An empty one is ignored; a duration of 0 stays until closed. */
    public function flash(string $content, string $type = 'info', int $duration = 4000): void
    {
        $toast = $this->normalize(['content' => $content, 'type' => $type, 'duration' => $duration]);

        if ($toast !== null) {
            Session::flash(self::SESSION_KEY, [...$this->queued(), $toast]);
        }
    }

    /**
     * The toasts waiting to be shown, oldest first, without taking them.
     *
     * @return list<array{id: string, content: string, type: string, duration: int}>
     */
    public function pending(): array
    {
        $legacy = Session::get(self::LEGACY_KEY);
        $legacy = is_array($legacy) && array_is_list($legacy) ? $legacy : [$legacy];

        return array_values(array_filter(
            array_map(fn ($toast) => $this->normalize($toast), [...$legacy, ...$this->queued()])
        ));
    }

    /**
     * The toasts waiting to be shown, taken out of the session: call it where they are shown.
     *
     * @return list<array{id: string, content: string, type: string, duration: int}>
     */
    public function pull(): array
    {
        $toasts = $this->pending();

        Session::forget([self::SESSION_KEY, self::LEGACY_KEY]);

        return $toasts;
    }

    /** @return list<array<string, mixed>> */
    private function queued(): array
    {
        $queued = Session::get(self::SESSION_KEY, []);

        return is_array($queued) ? array_values(array_filter($queued, 'is_array')) : [];
    }

    /** @return array{id: string, content: string, type: string, duration: int}|null */
    private function normalize(mixed $toast): ?array
    {
        if (! is_array($toast) || ! is_scalar($toast['content'] ?? null) || (string) $toast['content'] === '') {
            return null;
        }

        $type = (string) ($toast['type'] ?? 'info');
        $id = $toast['id'] ?? null;

        return [
            'id' => is_string($id) && $id !== '' ? $id : (string) Str::uuid(),
            'content' => (string) $toast['content'],
            'type' => in_array($type, self::TYPES, true) ? $type : 'info',
            'duration' => max(0, (int) ($toast['duration'] ?? 4000)),
        ];
    }
}
