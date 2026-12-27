<?php

declare(strict_types=1);

namespace Neura\Kit\Services;

use Neura\Kit\Support\Toast\PendingToast;
use Throwable;
use function htmlspecialchars;
use function json_encode;
use function sprintf;
use function view;

final class NeuraKitService
{
    /** A toast for the next page: NeuraKit::toast('Saved')->success(). */
    public function toast(?string $content = null): PendingToast
    {
        return new PendingToast(app(ToastService::class), $content);
    }

    /**
     * What a page outside Blade needs from the server, as Inertia shares it under `neuraKit`:
     * the toasts queued for it, taken out of the session. Call it only where they are shown.
     *
     * @return array{toasts: list<array{id: string, content: string, type: string, duration: int}>}
     */
    public function props(): array
    {
        return ['toasts' => app(ToastService::class)->pull()];
    }

    /**
     * @throws Throwable
     */
    public function renderManagers(): string
    {
        $view = 'neura-kit::components.neura-kit-managers';

        return view()->exists($view) ? view($view)->render() : '';
    }

    public function openModal(array $params = []): string
    {
        $component = $params['component'] ?? null;

        if (! $component) {
            return '';
        }

        $args = $params['arguments'] ?? [];
        $modalAttributes = $params['modalAttributes'] ?? [];

        return sprintf(
            'window.NeuraKitModal.open(%s, %s, %s);',
            $this->json($component),
            $this->json($args),
            $this->json($modalAttributes),
        );
    }

    private function json(mixed $value): string
    {
        return htmlspecialchars((string) json_encode($value), ENT_QUOTES, 'UTF-8');
    }
}
