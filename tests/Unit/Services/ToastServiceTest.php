<?php

namespace Neura\Kit\Tests\Unit\Services;

use Illuminate\Support\Facades\Session;
use Neura\Kit\Services\ToastService;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

class ToastServiceTest extends TestCase
{
    protected ToastService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new ToastService;
    }

    #[Test]
    public function it_flashes_toasts_to_the_session(): void
    {
        $this->service->success('Hello World');

        $this->assertTrue(Session::has(ToastService::SESSION_KEY));
        $this->assertContains(ToastService::SESSION_KEY, Session::get('_flash.new'), 'flashed: gone after the next request');
        [$toast] = $this->service->pending();

        $this->assertSame('Hello World', $toast['content']);
        $this->assertSame('success', $toast['type']);
        $this->assertSame(4000, $toast['duration']);
        $this->assertNotSame('', $toast['id']);
    }

    #[Test]
    public function every_toast_of_a_request_is_kept_in_order(): void
    {
        $this->service->success('Saved');
        $this->service->error('Mail not sent', 0);
        $this->service->flash('Heads up', 'warning', 6000);

        $toasts = $this->service->pending();

        $this->assertSame(['Saved', 'Mail not sent', 'Heads up'], array_column($toasts, 'content'));
        $this->assertSame(['success', 'error', 'warning'], array_column($toasts, 'type'));
        $this->assertSame([4000, 0, 6000], array_column($toasts, 'duration'));
        $this->assertCount(3, array_unique(array_column($toasts, 'id')), 'each toast has its own id');
    }

    #[Test]
    public function it_does_nothing_if_content_is_empty(): void
    {
        $this->service->flash('');
        $this->assertFalse(Session::has(ToastService::SESSION_KEY));
        $this->assertSame([], $this->service->pending());
    }

    #[Test]
    public function an_unknown_type_is_info_and_a_negative_duration_is_zero(): void
    {
        $this->service->flash('Odd', 'danger', -5);

        [$toast] = $this->service->pending();
        $this->assertSame('info', $toast['type']);
        $this->assertSame(0, $toast['duration']);
    }

    #[Test]
    public function pull_takes_the_toasts_and_pending_does_not(): void
    {
        $this->service->info('One');

        $this->assertCount(1, $this->service->pending());
        $this->assertCount(1, $this->service->pending());
        $this->assertSame(['One'], array_column($this->service->pull(), 'content'));
        $this->assertSame([], $this->service->pull());
        $this->assertFalse(Session::has(ToastService::SESSION_KEY));
    }

    #[Test]
    public function a_toast_flashed_under_notify_is_still_read_first(): void
    {
        Session::flash(ToastService::LEGACY_KEY, ['content' => 'From an app', 'type' => 'success', 'duration' => 3000]);
        $this->service->info('From the kit');

        $toasts = $this->service->pull();

        $this->assertSame(['From an app', 'From the kit'], array_column($toasts, 'content'));
        $this->assertNotSame('', $toasts[0]['id'], 'given an id');
        $this->assertFalse(Session::has(ToastService::LEGACY_KEY));

        Session::flash(ToastService::LEGACY_KEY, [['content' => 'A'], ['content' => ''], 'junk', ['content' => 'B', 'type' => 'error']]);
        $this->assertSame([['A', 'info'], ['B', 'error']], array_map(fn ($t) => [$t['content'], $t['type']], $this->service->pull()));
    }
}
