<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Toast;

use Neura\Kit\Services\ToastService;

/**
 * NeuraKit::toast(): the same calls as $this->toast() in a Livewire component, for code that
 * runs outside one (a controller, a job dispatched in the request). The toast is flashed to
 * the session and shown on the next page.
 */
final class PendingToast
{
    private string $content = '';

    private int $duration = 4000;

    public function __construct(
        private readonly ToastService $toasts,
        ?string $content = null
    ) {
        if ($content !== null) {
            $this->content = $content;
        }
    }

    public function content(string $content): self
    {
        $this->content = $content;

        return $this;
    }

    /** In milliseconds; 0 keeps the toast until it is closed. */
    public function duration(int $milliseconds): self
    {
        $this->duration = $milliseconds;

        return $this;
    }

    public function success(?string $content = null): void
    {
        $this->send('success', $content);
    }

    public function error(?string $content = null): void
    {
        $this->send('error', $content);
    }

    public function warning(?string $content = null): void
    {
        $this->send('warning', $content);
    }

    public function info(?string $content = null): void
    {
        $this->send('info', $content);
    }

    private function send(string $type, ?string $content): void
    {
        $this->toasts->flash($content ?? $this->content, $type, $this->duration);
    }
}
