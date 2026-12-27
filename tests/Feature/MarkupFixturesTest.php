<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Str;
use Neura\Kit\Tests\TestCase;

/**
 * The markup some Blade views render, frozen in tests/fixtures/markup.json, so the React
 * and Vue components can be held to it (packages/shared/test/markup.mjs compares them
 * element by element: tags, classes and every attribute that is not an Alpine binding).
 * What Alpine draws from these views is frozen in turn by tests/js/parity/live-markup.test.ts.
 *
 * The x-data attribute is left out of the comparison here: Laravel 12 and 13 encode it
 * differently, and the React test only reads the config out of it.
 *
 * Changing one of these views on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite
 * the fixture, then bring the React and Vue components in line.
 */
class MarkupFixturesTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/markup.json';

    /** The props a package names in camelCase where the view reads a `name:part` attribute. */
    /** Ids the views make at random outside a Livewire component: ElementId, eight hex digits after a prefix of theirs. */
    private const RANDOM = ['/nk-spark-[0-9a-f]{8}/', '/radio-group-[0-9a-f]{8}/', '/nk-switch-[0-9a-f]{8}/', '/navlist-group-[0-9a-f]{8}/', '/nk-num-[0-9a-f]{8}(?![0-9a-zA-Z])/', '/nk-mention-[0-9a-f]{8}(?![0-9a-zA-Z])/', '/nk-sign-[0-9a-f]{8}(?![0-9a-zA-Z])/', '/(?<=nk-pc-knob-|nk-pc-knob-sh-)pc-[0-9a-f]{8}/', '/flow-arrow-[0-9a-f]{8}/', '/(?<=id="|chartComponent\(\')chart-[0-9a-f]{8}/', '/nk-dz-[0-9a-f]{8}(?=-hint)/', '/nk-fm-[0-9a-f]{8}(?=-)/', '/nk-checkbox-[0-9a-f]{8}/', '/(?<=["\'])desc-[0-9a-f]{8}/', '/progress-[0-9a-f]{8}(?=-label)/', '/(?<=")select-[0-9a-f]{8}(?=-value")/'];

    private const FROZEN = ['nk-spark-id', 'radio-group-id', 'nk-switch-id', 'navlist-group-id', 'nk-num-00000000', 'nk-mention-00000000', 'nk-sign-00000000', 'pc0000000000000', 'flow-arrow-00000000', 'chart-id', 'nk-dz-00000000', 'nk-fm-00000000', 'nk-checkbox-00000000', 'desc-00000000', 'progress-00000000', 'select-00000000'];

    private const ATTRIBUTES = [
        'avatar' => [
            'initialsSingle' => 'initials:single', 'colorSeed' => 'color:seed', 'iconClass' => 'icon:class', 'slotClass' => 'slot:class',
            'badgeColor' => 'badge:color', 'badgeVariant' => 'badge:variant', 'badgePosition' => 'badge:position', 'badgeClass' => 'badge:class',
        ],
        'icon-stack' => ['iconClass' => 'icon:class'],
        'navbar.item' => ['iconClass' => 'icon:class'],
    ];

    /** @return array<string, string> */
    public static function cases(): array
    {
        return [
            'slider: default' => '<x-neura::slider :value="40" />',
            'slider: range, label, description' => '<x-neura::slider range label="Age" description="Pick a span" :min="18" :max="65" :value="[25, 44]" />',
            'slider: steps and marks' => '<x-neura::slider :steps="[0.1, 0.25, 0.5, 1, 2, 5]" :marks="true" suffix=" €" :value="1" />',
            'slider: named marks and histogram' => '<x-neura::slider :marks="[0 => \'Off\', 50 => \'Half\', 100 => \'Full\']" :histogram="[1, 4, 2, 0]" />',
            'slider: listed marks' => '<x-neura::slider :step="5" :marks="[0, 25, 100]" :value="25" />',
            'slider: linear marks' => '<x-neura::slider :min="0" :max="10" :marks="true" :value="3" />',
            'slider: fields' => '<x-neura::slider input range label="Budget" prefix="$" suffix=" €" name="budget" :value="[20, 60]" />',
            'slider: size, radius, colour' => '<x-neura::slider size="lg" rounded="none" color="warning-600" bubble="always" disabled :value="10" />',
            'slider: no value shown' => '<x-neura::slider label="Volume" :show-value="false" bubble="none" name="volume" />',
            'slider: decimals' => '<x-neura::slider label="Rate" :decimals="2" :step="0.5" :value="2.5" :min="0" :max="5" />',
            'modal' => '<x-neura::modal open size="lg"><x-neura::modal.header>Title</x-neura::modal.header><x-neura::modal.body>Body</x-neura::modal.body><x-neura::modal.footer align="between">Footer</x-neura::modal.footer></x-neura::modal>',
            'modal: custom width' => '<x-neura::modal open max-width="42rem"><x-neura::modal.body :padding="false">Body</x-neura::modal.body></x-neura::modal>',
            'dialog' => '<x-neura::dialog open title="Delete?" description="It cannot be undone.">Body</x-neura::dialog>',
            'toast region' => '<x-neura::toast position="top-left" />',
            // Its dialogs live in a <template>: tests/js/parity/live-markup.test.ts draws them with Alpine.
            'dialog manager' => '<x-neura::dialog-manager />',
            'spinner: default' => '<x-neura::spinner />',
            'spinner: svg, large, success' => '<x-neura::spinner variant="default" size="lg" color="success" />',
            'spinner: dual ring, slow' => '<x-neura::spinner variant="dual-ring" speed="slow" color="black" />',
            'spinner: dots' => '<x-neura::spinner variant="dots" size="sm" color="danger" />',
            'spinner: pulse' => '<x-neura::spinner variant="pulse" size="2xl" />',
            'spinner: bars' => '<x-neura::spinner variant="bars" size="xs" color="white" />',
            'spinner: square, fast' => '<x-neura::spinner variant="square" speed="fast" />',
            'spinner: label on top' => '<x-neura::spinner label="Loading" label-position="top" size="xl" color="info" />',
            'spinner: label on the left' => '<x-neura::spinner variant="dots" label="Wait" label-position="left" />',
            // A label reads `required` from its field (@aware).
            'field: required, with a label' => '<x-neura::field required><x-neura::label>Email</x-neura::label><x-neura::description size="sm">We never share it.</x-neura::description></x-neura::field>',
            'fieldset: fields inside' => '<x-neura::fieldset label="Account"><x-neura::field><x-neura::label text="Name" /></x-neura::field><x-neura::field><x-neura::label text="Email" /></x-neura::field></x-neura::fieldset>',
            'separator: markup label' => '<x-neura::separator><x-slot:label><strong>or</strong></x-slot:label></x-neura::separator>',
            'separator: coloured lines' => '<x-neura::separator class="bg-red-500" label="or" />',
            'alert: content and actions' => '<x-neura::alerts type="warning"><x-slot:heading>Heads up</x-slot:heading><x-slot:content>Check the form.</x-slot:content><x-slot:actions><a href="/fix">Fix</a></x-slot:actions></x-neura::alerts>',
            'callout: heading, text, link, actions, controls' => '<x-neura::callout variant="success" icon="check"><x-neura::callout.heading icon="check">Saved</x-neura::callout.heading><x-neura::callout.text>All good. <x-neura::callout.link href="/undo">Undo</x-neura::callout.link></x-neura::callout.text><x-slot:actions><a href="/next">Next</a></x-slot:actions><x-slot:controls><button type="button">x</button></x-slot:controls></x-neura::callout>',
            'callout: inline, actions' => '<x-neura::callout inline variant="info"><x-neura::callout.text>Inline</x-neura::callout.text><x-slot:actions><a href="/go">Go</a></x-slot:actions></x-neura::callout>',
            'callout: a button of its own, beside its icon' => '<x-neura::callout variant="info" icon="check"><x-slot:actions><x-neura::button size="sm">Undo</x-neura::button></x-slot:actions></x-neura::callout>',
            'callout: actions, no icon' => '<x-neura::callout><x-neura::callout.heading>Title</x-neura::callout.heading><x-slot:actions><a href="/go">Go</a></x-slot:actions></x-neura::callout>',
            'empty state: illustration, actions, footer' => '<x-neura::empty-state title="Nothing yet" description="Add a first item" variant="card"><x-slot:illustration><span>Art</span></x-slot:illustration>
 More text <x-slot:actions><a href="/new">New</a></x-slot:actions><x-slot:footer>Need help?</x-slot:footer></x-neura::empty-state>',
            'avatar: badge slot, class on the avatar' => '<x-neura::avatar name="Ada Lovelace" class="ring-4" id="ada"><x-slot:badge color="danger" variant="soft" position="top left">3</x-slot:badge></x-neura::avatar>',
            'avatar group' => '<x-neura::avatar.group class="gap-1"><x-neura::avatar name="Ada Lovelace" /><x-neura::avatar name="Grace Hopper" size="sm" /></x-neura::avatar.group>',
            'icon stack: badge' => '<x-neura::icon-stack color="primary">7<x-slot:badge><span>New</span></x-slot:badge></x-neura::icon-stack>',
            ...self::calloutVariants(),
            // A collapsed sidebar, as the layouts mark it: the icons show their label in a tooltip.
            'navlist: in a collapsed sidebar' => '<div x-data="{ collapsedSidebar: true }" data-collapsed><div data-slot="sidebar"><x-neura::navlist><x-neura::navlist.item href="/inbox" label="Inbox" icon="inbox" badge="3" /><x-neura::navlist.item href="/drafts" label="Drafts" icon="pencil" /></x-neura::navlist></div></div>',
            'navlist: in an open sidebar' => '<div x-data="{ collapsedSidebar: false }"><div data-slot="sidebar"><x-neura::navlist><x-neura::navlist.item href="/inbox" label="Inbox" icon="inbox" badge="3" /><x-neura::navlist.item href="/drafts" label="Drafts" icon="pencil" /></x-neura::navlist></div></div>',
            'layout: default' => '<x-neura::layout>Hi</x-neura::layout>',
            'layout: collapsable' => '<x-neura::layout collapsable>Hi</x-neura::layout>',
            'layout: not collapsable' => '<x-neura::layout :collapsable="false">Hi</x-neura::layout>',
            'layout: with a header' => '<x-neura::layout variant="with-sidebar-header" collapsable>Hi</x-neura::layout>',
            'layout: with a header, not collapsable' => '<x-neura::layout variant="with-sidebar-header">Hi</x-neura::layout>',
            'layout: without a sidebar' => '<x-neura::layout variant="without-sidebar" collapsable>Hi</x-neura::layout>',
            'layout: full' => '<x-neura::layout variant="full" collapsable>Hi</x-neura::layout>',
            'layout: sidebar' => '<x-neura::layout variant="sidebar">Hi</x-neura::layout>',
            'layout: unknown variant' => '<x-neura::layout variant="floating">Hi</x-neura::layout>',
            'layout: contrast' => '<x-neura::layout theme="contrast">Hi</x-neura::layout>',
            'layout: muted' => '<x-neura::layout theme="muted">Hi</x-neura::layout>',
            'layout: accent' => '<x-neura::layout theme="accent" accent-color="rose">Hi</x-neura::layout>',
            'layout: unknown theme and accent' => '<x-neura::layout theme="neon" accent-color="pink">Hi</x-neura::layout>',
            'layout: class, style and attributes' => '<x-neura::layout class="font-sans" style="color: red" id="app" data-x="y">Hi</x-neura::layout>',
            'layout: an app' => '<x-neura::layout variant="with-sidebar-header" collapsable><x-neura::layout.header><span>Title</span></x-neura::layout.header><x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand><x-neura::navlist><x-neura::navlist.item href="/inbox" label="Inbox" icon="inbox" badge="3" /><x-neura::navlist.item href="/drafts" label="Drafts" icon="pencil" /></x-neura::navlist><x-neura::sidebar.push /></x-neura::sidebar><x-neura::layout.main><p>Body</p></x-neura::layout.main></x-neura::layout>',
            'layout: an app, sidebar only' => '<x-neura::layout collapsable><x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand><x-neura::navlist><x-neura::navlist.item href="/inbox" label="Inbox" icon="inbox" badge="3" /><x-neura::navlist.item href="/drafts" label="Drafts" icon="pencil" /></x-neura::navlist></x-neura::sidebar><x-neura::layout.main><x-neura::layout.header><span>Title</span></x-neura::layout.header><p>Body</p></x-neura::layout.main></x-neura::layout>',
            'layout: an app, not collapsable' => '<x-neura::layout><x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand> <x-neura::navlist><x-neura::navlist.item href="/inbox" label="Inbox" icon="inbox" badge="3" /><x-neura::navlist.item href="/drafts" label="Drafts" icon="pencil" /></x-neura::navlist></x-neura::sidebar><x-neura::layout.main><p>Body</p></x-neura::layout.main></x-neura::layout>',
            'sidebar: default' => '<x-neura::sidebar>Menu</x-neura::sidebar>',
            'sidebar: brand' => '<x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand> Menu</x-neura::sidebar>',
            'sidebar: brand that scrolls' => '<x-neura::sidebar :sticky-header="false"><x-slot:brand><span>Acme</span></x-slot:brand> Menu</x-neura::sidebar>',
            'sidebar: not scrollable' => '<x-neura::sidebar :scrollable="false">Menu</x-neura::sidebar>',
            'sidebar: not collapsable' => '<x-neura::sidebar :collapsable="false"><x-slot:brand><span>Acme</span></x-slot:brand> Menu</x-neura::sidebar>',
            'sidebar: scroll to the active link' => '<x-neura::sidebar scroll-to-active>Menu</x-neura::sidebar>',
            'sidebar: scroll to the active link, not collapsable' => '<x-neura::sidebar scroll-to-active :collapsable="false">Menu</x-neura::sidebar>',
            'sidebar: resizable' => '<x-neura::layout collapsable><x-neura::sidebar resizable :width="280" :min-width="220" :max-width="400">Menu</x-neura::sidebar><x-neura::layout.main>Page</x-neura::layout.main></x-neura::layout>',
            'sidebar: class and attributes' => '<x-neura::sidebar class="w-72" id="side" data-x="y">Menu</x-neura::sidebar>',
            'sidebar: in a layout' => '<x-neura::layout><x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand> Menu</x-neura::sidebar></x-neura::layout>',
            'sidebar: in a layout not collapsable' => '<x-neura::layout :collapsable="false"><x-neura::sidebar><x-slot:brand><span>Acme</span></x-slot:brand> Menu</x-neura::sidebar></x-neura::layout>',
            'sidebar brand: default' => '<x-neura::sidebar.brand><span>Acme</span></x-neura::sidebar.brand>',
            'sidebar brand: not collapsable' => '<x-neura::sidebar.brand :collapsable="false" class="px-2"><span>Acme</span></x-neura::sidebar.brand>',
            'sidebar toggle: default' => '<x-neura::sidebar.toggle />',
            'sidebar toggle: mobile' => '<x-neura::sidebar.toggle mobile tooltip="Menu" />',
            'sidebar toggle: class and attributes' => '<x-neura::sidebar.toggle class="ml-auto" id="toggle" />',
            'sidebar push' => '<x-neura::sidebar.push class="min-h-4" />',
            'layout header: default' => '<x-neura::layout.header><span>Title</span></x-neura::layout.header>',
            'layout header: options' => '<x-neura::layout.header :sticky="false" size="md" :centered="false" direction="vertical" class="h-20" id="top"><span>Title</span></x-neura::layout.header>',
            'layout header: brand and actions' => '<x-neura::layout.header><x-slot:brand class="font-bold"><span>Acme</span></x-slot:brand> <x-slot:actions class="ms-2"><button type="button">Go</button></x-slot:actions> <span>Title</span></x-neura::layout.header>',
            'layout header: no toggle, unknown size and direction' => '<x-neura::layout.header :with-sidebar-toggle="false" size="huge" direction="diagonal"><span>Title</span></x-neura::layout.header>',
            'layout main: default' => '<x-neura::layout.main><p>Body</p></x-neura::layout.main>',
            'layout main: class and attributes' => '<x-neura::layout.main class="bg-surface-inset" id="main"><p>Body</p></x-neura::layout.main>',
            'action button: default' => '<x-neura::action-button />',
            'action button: labels and timings' => '<x-neura::action-button label="Publish" pending-label="Publishing" success-label="Published" :reset-after="0" :delay="5" />',
            'action button: wire:click names the method' => '<x-neura::action-button wire:click="save" />',
            'action button: wire:click with arguments is left alone' => '<x-neura::action-button wire:click="save(1)" />',
            'action button: method' => '<x-neura::action-button method="publish" />',
            'action button: look' => '<x-neura::action-button variant="outline" size="lg" color="danger" rounded="full" shadow="none" />',
            'action button: class and attributes' => '<x-neura::action-button class="w-40" id="go" data-x="y" />',
            'action button: disabled' => '<x-neura::action-button disabled />',
            'action button: a quick round' => '<x-neura::action-button label="Send" pending-label="Sending" success-label="Delivered" :delay="5" :reset-after="150" />',
            'action button: a kept suffix' => '<x-neura::action-button wire:click="mark" label="Mark as read" pending-label="Marking as read" success-label="Moved" :reset-after="0" />',
            'action button: a long label' => '<x-neura::action-button label="Save every change made today" />',
            'split button: default' => '<x-neura::split-button />',
            'split button: actions' => '<x-neura::split-button label="Merge" icon="inbox" :actions="[[\'label\' => \'Squash\', \'icon\' => \'trash\', \'pendingLabel\' => \'Squashing\', \'success-label\' => \'Squashed\', \'reset-after\' => 0], [\'label\' => \'Rebase\', \'swap\' => false, \'color\' => \'danger\', \'method\' => \'rebase\'], \'Plain\', [\'label\' => \'Off\', \'disabled\' => true, \'color\' => \'Bad!\']]" />',
            'split button: items in the slot' => '<x-neura::split-button label="Merge"><x-neura::split-button.item label="Squash" icon="trash" color="success" pending-label="Squashing" done-label="Squashed" :reset-after="0" /><x-neura::split-button.item label="Off" disabled /><x-neura::split-button.item label="Rebase" :swap="false" class="font-bold"><b>Rebase</b> now</x-neura::split-button.item></x-neura::split-button>',
            'split button: a menu slot' => '<x-neura::split-button label="Merge"><x-slot:menu><a href="/docs" role="menuitem" class="nk-menu-item">Docs</a></x-slot:menu></x-neura::split-button>',
            'split button: a leading slot' => '<x-neura::split-button label="Merge" :actions="[\'Squash\']"><x-slot:leading><svg class="size-4"></svg></x-slot:leading></x-neura::split-button>',
            'split button: a colour and a look' => '<x-neura::split-button variant="danger-outline" :actions="[\'Squash\']" />',
            'split button: a colour alone' => '<x-neura::split-button variant="success" :actions="[\'Squash\']" />',
            'split button: a look alone' => '<x-neura::split-button variant="soft" :actions="[\'Squash\']" />',
            'split button: secondary' => '<x-neura::split-button variant="secondary" :actions="[\'Squash\']" />',
            'split button: an unknown variant' => '<x-neura::split-button variant="glass" :actions="[\'Squash\']" />',
            'split button: sizes' => '<x-neura::split-button size="xs" rounded="full" shadow="lg" :actions="[\'Squash\']" />',
            'split button: large' => '<x-neura::split-button size="lg" variant="ghost" :actions="[\'Squash\']" />',
            'split button: wire:click and labels' => '<x-neura::split-button wire:click="merge" pending-label="Merging" done-label="Merged" :reset-after="0" :delay="5" :actions="[\'Squash\']" />',
            'split button: disabled, class and attributes' => '<x-neura::split-button disabled class="w-60" id="merge" data-x="y" :actions="[\'Squash\']" />',
            'split button: swap with methods' => '<x-neura::split-button wire:click="merge" :delay="5" :reset-after="0" :actions="[[\'label\' => \'Squash\', \'method\' => \'squash\']]" />',
            'split button: an action with a method and its labels' => '<x-neura::split-button :delay="5" :actions="[[\'label\' => \'Squash\', \'method\' => \'squash\', \'pending-label\' => \'Squashing\', \'success-label\' => \'Squashed\', \'reset-after\' => 300]]" />',
            'split button item: alone' => '<x-neura::split-button.item label="Squash" icon="trash" color="success" class="px-4" data-x="y" />',
            'confirm morph: default' => '<x-neura::confirm-morph />',
            'confirm morph: icon, prompt and labels' => '<x-neura::confirm-morph label="Archive" icon="trash" prompt="Archive all?" confirm-label="Archive" cancel-label="Keep" pending-label="Archiving" done-label="Archived" error-label="Failed" retry-label="Again" undo-label="Restore" undoing-label="Restoring…" />',
            'confirm morph: undo' => '<x-neura::confirm-morph method="destroy" undo-method="restore" :confirm-timeout="0" :result-timeout="0" />',
            'confirm morph: method with clocks' => '<x-neura::confirm-morph method="destroy" undo-method="restore" />',
            'confirm morph: a colour and a look' => '<x-neura::confirm-morph variant="warning-soft" size="sm" />',
            'confirm morph: unknown size and look' => '<x-neura::confirm-morph variant="glass" size="huge" />',
            'confirm morph: neutral' => '<x-neura::confirm-morph color="neutral" variant="solid" />',
            'confirm morph: a bad colour' => '<x-neura::confirm-morph color="Bad Colour!" variant="ghost" />',
            'confirm morph: rounded, shadow, disabled' => '<x-neura::confirm-morph rounded="full" shadow="lg" disabled />',
            'confirm morph: soft with a shadow' => '<x-neura::confirm-morph variant="soft" shadow="lg" />',
            'confirm morph: empty labels' => '<x-neura::confirm-morph method="destroy" pending-label="" done-label="" />',
            'confirm morph: class and attributes' => '<x-neura::confirm-morph class="mt-2" id="del" data-x="y" />',
            'expanding group: default' => '<x-neura::expanding-button-group :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\'], [\'id\' => \'move\', \'label\' => \'Move to folder\', \'icon\' => \'folder\'], [\'id\' => \'drop\', \'label\' => \'Delete\', \'icon\' => \'trash\']]" />',
            'expanding group: done labels and methods' => '<x-neura::expanding-button-group label="Message" :items="[[\'id\' => \'read\', \'label\' => \'Mark read\', \'icon\' => \'inbox\', \'method\' => \'markRead\', \'doneLabel\' => \'Marked\'], [\'id\' => \'star\', \'label\' => \'Star\', \'icon\' => \'check\', \'done-label\' => \'Starred\', \'color\' => \'warning\'], [\'id\' => \'drop\', \'label\' => \'Delete\', \'icon\' => \'trash\', \'method\' => \'drop\']]" />',
            'expanding group: a short confirmation' => '<x-neura::expanding-button-group :confirm-duration="300" :items="[[\'id\' => \'star\', \'label\' => \'Star\', \'done-label\' => \'Starred\'], [\'id\' => \'pin\', \'label\' => \'Pin\', \'done-label\' => \'Pinned\']]" />',
            'expanding group: chosen to start, a disabled item' => '<x-neura::expanding-button-group default-expanded="drop" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\', \'disabled\' => true], [\'id\' => \'move\', \'label\' => \'Move\', \'icon\' => \'folder\'], [\'id\' => \'drop\', \'label\' => \'Delete\', \'icon\' => \'trash\']]" />',
            'expanding group: the first enabled item at rest' => '<x-neura::expanding-button-group :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\', \'disabled\' => true], [\'id\' => \'move\', \'label\' => \'Move\', \'icon\' => \'folder\']]" />',
            'expanding group: a colour and a look' => '<x-neura::expanding-button-group variant="success-solid" size="lg" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\'], [\'id\' => \'drop\', \'label\' => \'Delete\', \'color\' => \'danger\']]" />',
            'expanding group: a colour given and a look with another' => '<x-neura::expanding-button-group color="info" variant="danger-outline" size="xs" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'expanding group: a dash that is not a look' => '<x-neura::expanding-button-group variant="danger-glow" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'expanding group: unknown look and size, a bad colour' => '<x-neura::expanding-button-group variant="glass" size="huge" color="Bad!" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'color\' => \'Not one\']]" />',
            'expanding group: neutral, rounded and shadow' => '<x-neura::expanding-button-group color="neutral" variant="ghost" rounded="full" shadow="lg" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'color\' => \'neutral\'], [\'id\' => \'drop\', \'label\' => \'Delete\', \'color\' => \'Danger\']]" />',
            'expanding group: items without ids' => '<x-neura::expanding-button-group :items="[[\'label\' => \'Edit\', \'icon\' => \'pencil\'], [\'label\' => \'Move\'], [\'id\' => \'drop\', \'label\' => \'Delete\']]" />',
            'expanding group: items in the slot' => '<x-neura::expanding-button-group label="Files"><x-neura::expanding-button-group.item id="edit" label="Edit" icon="pencil" done-label="Saved" /><x-neura::expanding-button-group.item id="off" label="Off" disabled /><x-neura::expanding-button-group.item id="drop" label="Delete" icon="trash" color="danger" method="drop" /></x-neura::expanding-button-group>',
            'expanding group: class and attributes' => '<x-neura::expanding-button-group class="mt-2" id="tools" data-x="y" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'expanding group: empty' => '<x-neura::expanding-button-group />',
            'sheets: with a title' => '<x-neura::sheets :value="[\'data\' => [[\'a\', 1]]]" title="Budget" name="budget" class="mt-4" />',
            'slides: with a title' => '<x-neura::slides :value="[[\'title\' => \'Launch\', \'subtitle\' => \'May\']]" title="Launch" name="deck" class="mt-4" />',
            'slides: read only, bare' => '<x-neura::slides label="Launch" height="fill" readonly :menubar="false" :toolbar="false" :strip="false" :notes="false" rounded="none" shadow="none" />',
            'sheets: read only, bare' => '<x-neura::sheets label="Prices" height="fill" readonly :menubar="false" :toolbar="false" :formula-bar="false" :tabs="false" currency="€" rounded="none" shadow="none" />',
            'float button: an icon' => '<x-neura::float-button icon="inbox" label="Inbox" badge="3" class="lg:hidden" id="inbox" />',
            'float button: text, look and place' => '<x-neura::float-button icon="pencil" variant="danger-soft" size="md" rounded="xl" shadow="sm" position="top-left" :offset="12" offset-y="4rem" badge contained>Compose</x-neura::float-button>',
            'float button: a link, loading, no tooltip' => '<x-neura::float-button icon="folder" label="Files" kbd="⌘ F" href="/files" loading /><x-neura::float-button icon="trash" label="Bin" :tooltip="false" disabled />',
            'float menu: its actions' => '<x-neura::float-button.menu label="Create" badge="2" :items="[[\'label\' => \'Document\', \'icon\' => \'pencil\', \'method\' => \'newDocument\'], [\'label\' => \'Folder\', \'icon\' => \'folder\', \'href\' => \'/folders/new\', \'badge\' => 4], [\'label\' => \'Bin\', \'icon\' => \'trash\', \'color\' => \'danger\', \'disabled\' => true]]"><x-neura::float-button.item label="Import" icon="inbox" x-on:click="$dispatch(\'imported\')" /></x-neura::float-button.menu>',
            'float menu: side by side, on hover' => '<x-neura::float-button.menu label="Share" trigger="hover" direction="left" extended tooltip="Share it" icon="folder" open-icon="check" :items="[[\'label\' => \'Mail\', \'icon\' => \'inbox\'], [\'label\' => \'Copy\', \'icon\' => \'pencil\', \'badge\' => true]]" />',
            'float group: back to top and a button' => '<x-neura::float-button.group position="bottom-left" label="Tools"><x-neura::float-button.back-to-top :after="200" progress variant="outline" /><x-neura::float-button icon="inbox" label="Inbox" /></x-neura::float-button.group>',
            'button group: default' => '<x-neura::button-group :items="[[\'id\' => \'bold\', \'label\' => \'Bold\', \'icon\' => \'pencil\'], [\'id\' => \'italic\', \'label\' => \'Italic\', \'icon\' => \'inbox\'], [\'id\' => \'link\', \'label\' => \'Link\']]" />',
            'button group: icon only, links and disabled items' => '<x-neura::button-group label="Files" :items="[[\'id\' => \'archive\', \'label\' => \'Archive\', \'icon\' => \'inbox\', \'iconOnly\' => true], [\'id\' => \'bin\', \'label\' => \'Bin\', \'icon\' => \'trash\', \'icon-only\' => true, \'disabled\' => true], [\'id\' => \'copy\', \'label\' => \'Copy\', \'href\' => \'/copy\'], [\'id\' => \'docs\', \'label\' => \'Docs\', \'href\' => \'/docs\', \'disabled\' => true], [\'label\' => \'No id\']]" />',
            'button group: confirm and reserve' => '<x-neura::button-group :items="[[\'id\' => \'save\', \'label\' => \'Save\', \'icon\' => \'check\', \'confirm\' => \'Saved\', \'method\' => \'save\', \'resetAfter\' => 300], [\'id\' => \'send\', \'label\' => \'Send\', \'reserve\' => [\'Sending\', \'Send\', \'Sent\'], \'confirm\' => \'Sent\', \'confirm-icon\' => \'inbox\', \'reset-after\' => 0], [\'id\' => \'plain\', \'label\' => \'Plain\', \'confirm\' => \'Done\', \'icon-only\' => true, \'icon\' => \'folder\']]" />',
            'button group: a menu' => '<x-neura::button-group :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\'], [\'id\' => \'move\', \'label\' => \'Move\']]" :dropdown="[\'label\' => \'More\', \'items\' => [[\'label\' => \'Rename\', \'icon\' => \'pencil\', \'method\' => \'rename\'], [\'label\' => \'Delete\', \'color\' => \'Danger\', \'method\' => \'drop\'], [\'label\' => \'Off\', \'disabled\' => true, \'color\' => \'Bad!\'], [\'label\' => \'Plain\']]]" />',
            'button group: vertical, a menu with its default label' => '<x-neura::button-group orientation="vertical" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\', \'icon\' => \'pencil\'], [\'id\' => \'move\', \'label\' => \'Move\', \'icon\' => \'folder\']]" :dropdown="[\'items\' => [[\'label\' => \'Rename\']]]" />',
            'button group: an unknown orientation' => '<x-neura::button-group orientation="diagonal" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: a colour and a look' => '<x-neura::button-group variant="danger-soft" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: a colour alone' => '<x-neura::button-group variant="success" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: secondary' => '<x-neura::button-group variant="secondary" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: a look alone' => '<x-neura::button-group variant="ghost" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: solid with a colour' => '<x-neura::button-group variant="solid" color="info" shadow="lg" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: an unknown variant' => '<x-neura::button-group variant="glass" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: sizes and rounding' => '<x-neura::button-group size="xs" rounded="full" shadow="lg" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: an unknown size' => '<x-neura::button-group size="huge" variant="dark" :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'button group: disabled, class and attributes' => '<x-neura::button-group label="Text tools" disabled class="mt-2" id="tools" data-x="y" :items="[[\'id\' => \'bold\', \'label\' => \'Bold\', \'icon\' => \'pencil\']]" :dropdown="[\'items\' => [[\'label\' => \'Rename\']]]" />',
            'button group: labels kept' => '<x-neura::button-group :collapse-labels="false" :items="[[\'id\' => \'bold\', \'label\' => \'Bold\', \'icon\' => \'pencil\']]" />',
            'button group: items with what only the slot takes' => '<x-neura::button-group :items="[[\'id\' => \'less\', \'label\' => \'Less\', \'icon\' => \'minus\', \'icon-only\' => true, \'step\' => -1, \'reel\' => \'qty\'], [\'id\' => \'qty\', \'label\' => \'Quantity\', \'content\' => \'3\', \'min\' => 0, \'max\' => 9], [\'id\' => \'level\', \'label\' => \'Level\', \'content\' => \'Low\', \'values\' => [\'Low\', \'High\']]]" />',
            'button group: segments in the slot' => '<x-neura::button-group label="Text"><x-neura::button-group.item id="bold" label="Bold" icon="pencil" method="bold" /><x-neura::button-group.item id="off" label="Off" disabled /><x-neura::button-group.item id="docs" label="Docs" href="/docs" icon="folder" confirm="Opened" :reserve="[\'Opening\']" :reset-after="250" /></x-neura::button-group>',
            'button group: a counter' => '<x-neura::button-group label="Quantity"><x-neura::button-group.item id="less" label="Less" icon="minus" icon-only :step="-1" reel="qty" method="setQty" /><x-neura::button-group.item id="qty" label="Quantity" content="3" :min="0" :max="12" /><x-neura::button-group.item id="more" label="More" icon="plus" icon-only :step="1" reel="qty" method="setQty" /></x-neura::button-group>',
            'button group: a counter with a suffix' => '<x-neura::button-group label="Width"><x-neura::button-group.item id="narrow" label="Narrower" icon="minus" icon-only :step="-10" reel="width" /><x-neura::button-group.item id="width" label="Width" content="98 px" :max="120" /><x-neura::button-group.item id="wide" label="Wider" icon="plus" icon-only :step="10" reel="width" /></x-neura::button-group>',
            'button group: a counter of zeros' => '<x-neura::button-group><x-neura::button-group.item id="up" label="Up" :step="1" /><x-neura::button-group.item id="count" label="Count" content="007" min="" /></x-neura::button-group>',
            'button group: values that morph' => '<x-neura::button-group label="Level"><x-neura::button-group.item id="down" label="Down" icon="minus" icon-only :step="-1" reel="level" method="setLevel" /><x-neura::button-group.item id="level" label="Level" content="Medium" :values="[\'Low\', \'Medium\', \'High\', \'\', true, false, 3, [\'x\']]" /><x-neura::button-group.item id="up" label="Up" icon="plus" icon-only :step="1" reel="level" /></x-neura::button-group>',
            'button group: text that is not a number' => '<x-neura::button-group><x-neura::button-group.item id="say" label="Say" content="Ok  wait" /><x-neura::button-group.item id="long" label="Long" content="12 apples" /><x-neura::button-group.item id="neg" label="Neg" content="-4" /><x-neura::button-group.item id="e" label="Élan" content="Éa / b" :values="[\'Éa / b\', \'Ç\']" /></x-neura::button-group>',
            'button group: a menu slot' => '<x-neura::button-group :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]"><x-slot:menu><x-neura::button-group.action label="Docs" href="/docs" icon="folder" color="info" /><x-neura::button-group.action label="Off" href="/off" disabled /><x-neura::button-group.action label="Ping" method="ping" class="font-bold">Ping <b>now</b></x-neura::button-group.action></x-slot:menu></x-neura::button-group>',
            'button group: a menu with items and a slot' => '<x-neura::button-group :items="[[\'id\' => \'edit\', \'label\' => \'Edit\']]" :dropdown="[\'label\' => \'Options\', \'items\' => [[\'label\' => \'Rename\', \'method\' => \'rename\']]]"><x-slot:menu><x-neura::button-group.action label="Help" /></x-slot:menu></x-neura::button-group>',
            'button group: a cluster of buttons' => '<x-neura::button-group><x-neura::button>One</x-neura::button><x-neura::button>Two</x-neura::button><x-neura::button>Three</x-neura::button></x-neura::button-group>',
            'button group: a cluster, vertical and apart' => '<x-neura::button-group vertical :attached="false" class="gap-2" id="stack"><x-neura::button>One</x-neura::button><x-neura::button>Two</x-neura::button></x-neura::button-group>',
            'button group: a cluster by orientation' => '<x-neura::button-group orientation="vertical"><x-neura::button>One</x-neura::button></x-neura::button-group>',
            'button group: button group action alone' => '<x-neura::button-group.action label="Docs" icon="folder" color="success" data-x="y" />',
            'button group: button group item alone' => '<x-neura::button-group.item id="bold" label="Bold" icon="pencil" />',
            'button group: a disabled group with a link' => '<x-neura::button-group disabled :items="[[\'id\' => \'docs\', \'label\' => \'Docs\', \'href\' => \'/docs\', \'confirm\' => \'Opened\'], [\'id\' => \'edit\', \'label\' => \'Edit\']]" />',
            'navbar: items' => '<x-neura::navbar class="border-b"><x-neura::navbar.item href="/a" label="A" :active="true" /><x-neura::navbar.item href="/b" label="B" :active="false" /></x-neura::navbar>',
            'box: class' => '<x-neura::box variant="card" class="mt-2">Body</x-neura::box>',
            'stack: classes win over props' => '<x-neura::stack class="gap-1 p-3 m-2 rounded-xl items-end justify-start" padding="lg" margin="lg" rounded="sm" gap="xl" align="start" justify="between">Body</x-neura::stack>',
            'stack: a class with no matching prop' => '<x-neura::stack class="bg-surface" padding="sm">Body</x-neura::stack>',
            'grid: class' => '<x-neura::grid cols="3" class="bg-surface p-4">Body</x-neura::grid>',
            'grid: tracks, beside a style of its own' => '<x-neura::grid cols="[200px_1fr]" style="color: red">Body</x-neura::grid>',
            'col: class' => '<x-neura::col span="2" class="bg-surface">Body</x-neura::col>',
            'form: fields and class' => '<x-neura::form method="patch" action="/profile" class="max-w-md"><input name="email" /></x-neura::form>',
            'brand: logo, name, class' => '<x-neura::brand href="/" logo="/logo.svg" name="Acme" alt="Acme" class="h-6" />',
            'brand: light and dark logos' => '<x-neura::brand logo-light="/light.svg" logo-dark="/dark.svg" name="Acme" />',
            'brand: light logo only' => '<x-neura::brand logo-light="/light.svg" />',
            'brand: logo slot' => '<x-neura::brand name="Acme"><x-slot:logo><span class="size-8 rounded bg-primary-500"></span></x-slot:logo></x-neura::brand>',
            'hover card: default' => '<x-neura::hover-card><x-slot:trigger><a href="/ada">Ada</a></x-slot:trigger><x-neura::hover-card.header title="Ada Lovelace" subtitle="Engineer" initials="AL" /><x-neura::hover-card.stats><x-neura::hover-card.stat label="Leads" value="3 140" /><x-neura::hover-card.stat label="Won">12</x-neura::hover-card.stat></x-neura::hover-card.stats><x-neura::hover-card.footer><button type="button">Open</button></x-neura::hover-card.footer></x-neura::hover-card>',
            'hover card: position, offset, size, corners, shadow' => '<x-neura::hover-card position="top-end" :offset="12" size="lg" rounded="none" shadow="lg" class="font-bold"><x-slot:trigger><a href="/ada">Ada</a></x-slot:trigger><x-neura::hover-card.header title="Ada Lovelace" subtitle="Engineer" initials="AL" /><x-neura::hover-card.stats><x-neura::hover-card.stat label="Leads" value="3 140" /><x-neura::hover-card.stat label="Won">12</x-neura::hover-card.stat></x-neura::hover-card.stats><x-neura::hover-card.footer><button type="button">Open</button></x-neura::hover-card.footer></x-neura::hover-card>',
            'hover card: odd position, disabled, delays' => '<x-neura::hover-card position="middle" disabled :delay="0" :close-delay="0" size="odd"><x-slot:trigger>Ada</x-slot:trigger> Card</x-neura::hover-card>',
            'hover card: side only, offset as text' => '<x-neura::hover-card position="left" offset="4"><x-slot:trigger><b>Ada</b></x-slot:trigger><p>Card</p></x-neura::hover-card>',
            'hover card: no trigger' => '<x-neura::hover-card>Card</x-neura::hover-card>',
            // The menus: the dropdown's button and menu, and the context menu's content, are named slots.
            'dropdown: default' => '<x-neura::dropdown><x-slot:button><button type="button">Options</button></x-slot:button><x-slot:menu><x-neura::dropdown.item>Rename</x-neura::dropdown.item><x-neura::dropdown.item>Duplicate</x-neura::dropdown.item></x-slot:menu></x-neura::dropdown>',
            'dropdown: position, slot attributes, wrapper class' => '<x-neura::dropdown position="top-end" class="ml-2" id="actions"><x-slot:button class="gap-1">Go</x-slot:button><x-slot:menu class="w-60" data-test="menu">Hi</x-slot:menu></x-neura::dropdown>',
            'dropdown: odd position' => '<x-neura::dropdown position="middle-odd"><x-slot:button>Go</x-slot:button><x-slot:menu>Hi</x-slot:menu></x-neura::dropdown>',
            'dropdown: side only' => '<x-neura::dropdown position="left"><x-slot:button>Go</x-slot:button><x-slot:menu>Hi</x-slot:menu></x-neura::dropdown>',
            'dropdown: disabled' => '<x-neura::dropdown disabled><x-slot:button>Go</x-slot:button><x-slot:menu><x-neura::dropdown.item>Rename</x-neura::dropdown.item></x-slot:menu></x-neura::dropdown>',
            'dropdown: disabled false' => '<x-neura::dropdown :disabled="false"><x-slot:button>Go</x-slot:button><x-slot:menu>Hi</x-slot:menu></x-neura::dropdown>',
            'dropdown: in a portal' => '<x-neura::dropdown portal><x-slot:button>Go</x-slot:button><x-slot:menu><x-neura::dropdown.item>Rename</x-neura::dropdown.item></x-slot:menu></x-neura::dropdown>',
            'dropdown: everything in the menu' => '<x-neura::dropdown><x-slot:button><button type="button">Options</button></x-slot:button><x-slot:menu><x-neura::dropdown.item icon="pencil">Rename</x-neura::dropdown.item><x-neura::dropdown.item disabled>Archive</x-neura::dropdown.item><x-neura::dropdown.separator /><x-neura::dropdown.group label="More"><x-neura::dropdown.item href="/x" variant="danger">Delete</x-neura::dropdown.item></x-neura::dropdown.group><x-neura::dropdown.submenu label="Move" icon="folder"><x-neura::dropdown.item>Inbox</x-neura::dropdown.item><x-neura::dropdown.item>Spam</x-neura::dropdown.item></x-neura::dropdown.submenu></x-slot:menu></x-neura::dropdown>',
            'context menu: default' => '<x-neura::context-menu><div>Right click</div><x-slot:content><x-neura::context-menu.item label="Rename" /></x-slot:content></x-neura::context-menu>',
            'context menu: everything' => '<x-neura::context-menu class="block"><div>Right click</div><x-slot:content><x-neura::context-menu.group label="File" /><x-neura::context-menu.item icon="pencil" label="Rename" shortcut="F2" /><x-neura::context-menu.separator /><x-neura::context-menu.item label="Delete" variant="danger" disabled /></x-slot:content></x-neura::context-menu>',
            'context menu: disabled, no content' => '<x-neura::context-menu disabled><div>Right click</div></x-neura::context-menu>',
            'tooltip: content slot' => '<x-neura::tooltip><x-slot:content><b>Bold</b> tip</x-slot:content><button type="button">Go</button></x-neura::tooltip>',
            'breadcrumbs: actions' => '<x-neura::breadcrumbs :responsive="false"><x-neura::breadcrumbs.item href="/">Home</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item><x-slot:actions><button type="button">Share</button></x-slot:actions></x-neura::breadcrumbs>',
            'breadcrumbs: menu footer, markup in a label' => '<x-neura::breadcrumbs :responsive="false"><x-neura::breadcrumbs.item href="/" :options="[\'Acme\', \'Beta\']"><b>Ac</b>me<x-slot:footer><a href="/new">New team</a></x-slot:footer></x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item></x-neura::breadcrumbs>',
            // The input's prefix and suffix as named slots; a Field, its Label and an error around one.
            'input: prefix and suffix slots' => '<x-neura::input><x-slot:prefix>https://</x-slot:prefix><x-slot:suffix><b>.com</b></x-slot:suffix></x-neura::input>',
            'input: prefix slot over its icon' => '<x-neura::input prefix-icon="globe-alt"><x-slot:prefix>@</x-slot:prefix></x-neura::input>',
            'input: in a field' => '<x-neura::field><x-neura::label>Email</x-neura::label><x-neura::input name="email" type="email" invalid /><x-neura::error>Required</x-neura::error></x-neura::field>',
            // With a `for`, a label is a real one.
            'label: of a field' => '<x-neura::field><x-neura::label for="email" class="mt-2">Email</x-neura::label><x-neura::input id="email" name="email" /></x-neura::field>',
            // The composer's header, tools, submit and actions are named slots; x-model goes to its textarea.
            'composer: header, tools, submit' => '<x-neura::composer placeholder="Ask anything" name="prompt" id="ask" rows="2" max-rows="4"><x-slot:header><b>Model</b></x-slot:header><x-slot:tools><button type="button">Attach</button></x-slot:tools><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: tools only' => '<x-neura::composer><x-slot:tools><button type="button">Attach</button><button type="button">Mic</button></x-slot:tools></x-neura::composer>',
            'composer: submit only, Enter off' => '<x-neura::composer :submit-on-enter="false"><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: Enter off as text' => '<x-neura::composer submit-on-enter="no"><x-slot:tools><button type="button">Attach</button></x-slot:tools></x-neura::composer>',
            'composer: Enter on as text' => '<x-neura::composer submit-on-enter="yes"><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: Enter, a word' => '<x-neura::composer submit-on-enter="sure"><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: actions' => '<x-neura::composer><x-slot:actions><span>Left</span><button type="button">Go</button></x-slot:actions></x-neura::composer>',
            'composer: inline, tools and submit' => '<x-neura::composer inline placeholder="Reply"><x-slot:tools><button type="button">Attach</button></x-slot:tools><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: inline, submit only' => '<x-neura::composer inline><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            'composer: inline, actions' => '<x-neura::composer inline><x-slot:actions><button type="button">Go</button></x-slot:actions></x-neura::composer>',
            'composer: inline, header' => '<x-neura::composer inline><x-slot:header>To: Ada</x-slot:header></x-neura::composer>',
            // x-model goes to the hidden input of the color picker, and of the phone input, which it names too.
            'color picker: x-model' => '<x-neura::color-picker x-model="tint" value="blue-500" />',
            'phone input: x-model' => '<x-neura::phone-input x-model="phone" default-country="GB" />',
            // wire:model: the app's value, read by their scripts through $wire (the live states).
            'color picker: wire:model' => '<x-neura::color-picker wire:model="tint" />',
            'emoji picker: x-model' => '<x-neura::emoji-picker x-model="message" value="Hello" />',
            'emoji picker: wire:model' => '<x-neura::emoji-picker wire:model="message" />',
            'phone input: wire:model' => '<x-neura::phone-input wire:model="phone" />',
            'composer: x-model, its attributes' => '<x-neura::composer x-model="text" class="mt-2" data-test="composer" placeholder="Say"><x-slot:submit><button type="submit">Send</button></x-slot:submit></x-neura::composer>',
            // x-model and wire:model name the autocomplete's hidden input and stay on its root,
            // where its script reads them; the tags input's root takes x-model, its inner box wire:model.
            'autocomplete: x-model' => '<x-neura::autocomplete x-model="city"><x-neura::autocomplete.option value="par" label="Paris" /><x-neura::autocomplete.option value="lyo" label="Lyon" /><x-neura::autocomplete.option value="mar" label="Marseille" /></x-neura::autocomplete>',
            'autocomplete: wire:model' => '<x-neura::autocomplete wire:model="city"><x-neura::autocomplete.option value="par" label="Paris" /><x-neura::autocomplete.option value="lyo" label="Lyon" /><x-neura::autocomplete.option value="mar" label="Marseille" /></x-neura::autocomplete>',
            'tags input: x-model' => '<x-neura::tags-input x-model="tags" />',
            'tags input: wire:model' => '<x-neura::tags-input wire:model="tags" />',
            'tags input: wire:model.live, suggestions' => '<x-neura::tags-input wire:model.live="tags" :suggestions="[\'vue\', \'react\', \'svelte\']" />',
            'tags input: wire:model, sorted' => '<x-neura::tags-input wire:model="tags" sort-tags />',
            // x-model and wire:model stay on the kanban's root, where its script reads them.
            'kanban: x-model' => '<x-neura::kanban x-model="board" :columns="[[\'title\' => \'Now\', \'cards\' => []]]" />',
            'kanban: wire:model' => '<x-neura::kanban wire:model="board" on-card-click="openCard" :columns="[[\'title\' => \'Now\', \'cards\' => []]]" />',
            'kanban: wire:model, no columns' => '<x-neura::kanban wire:model="board" />',
            'kanban: wire:model, its own cards, its moves called' => '<x-neura::kanban wire:model="board" on-card-move="cardMoved" on-column-move="columnMoved"><x-slot:card><b class="own" x-text="card.title + \' \' + columnIndex + cardIndex"></b><input class="note"></x-slot:card></x-neura::kanban>',
            // x-model and wire:model stay on the time picker's root, where x-modelable holds them.
            'time picker: x-model' => '<x-neura::time-picker x-model="time" />',
            'time picker: wire:model' => '<x-neura::time-picker wire:model="time" />',
            'time picker: range, x-model' => '<x-neura::time-picker range x-model="hours" />',
            'time picker: several slots, wire:model' => '<x-neura::time-picker range multiple wire:model="slots" />',
            'time columns: x-model' => '<x-neura::time-picker.columns x-model="start" />',
            // x-model and wire:model name the calendar's hidden inputs and stay on its root,
            // where x-modelable holds them.
            'calendar: x-model' => '<x-neura::calendar x-model="day" />',
            'calendar: wire:model' => '<x-neura::calendar wire:model="day" />',
            'calendar: a range, x-model' => '<x-neura::calendar range x-model="stay" />',
            'calendar: several, wire:model' => '<x-neura::calendar multiple wire:model="days" />',
            'calendar: two months, wire:model' => '<x-neura::calendar :months="2" wire:model="day" />',
            'date picker: x-model' => '<x-neura::date-picker x-model="day" />',
            'date picker: wire:model' => '<x-neura::date-picker wire:model="day" />',
            'date picker: a range, x-model' => '<x-neura::date-picker range x-model="stay" />',
            'date picker: several, wire:model' => '<x-neura::date-picker multiple wire:model="days" />',
            'date picker: a time, x-model' => '<x-neura::date-picker time natural x-model="at" />',
            'date picker: a time, wire:model' => '<x-neura::date-picker time wire:model="at" />',
            'recurrence: x-model' => '<x-neura::recurrence start="2026-05-13" x-model="repeat" />',
            'recurrence: wire:model' => '<x-neura::recurrence start="2026-05-13" wire:model="repeat" />',
            'recurrence: optional, x-model' => '<x-neura::recurrence start="2026-05-13" optional x-model="repeat" />',
            'event calendar: a toolbar, a sidebar' => '<x-neura::event-calendar date="2026-05-13" show-mini-calendar><a href="/new">New event</a><x-slot:sidebar><p>My calendars</p></x-slot:sidebar></x-neura::event-calendar>',
            'calendar: a footer, an aside' => '<x-neura::calendar show-today natural value="2026-05-06"><x-slot:footer><p>Closed on Sundays</p></x-slot:footer><x-slot:aside class="w-40"><p>Beside</p></x-slot:aside></x-neura::calendar>',
        ] + self::tagColors() + self::selectSlots();
    }

    /** The callout's heading and link take its variant (@aware): one case per variant. */
    private static function calloutVariants(): array
    {
        $cases = [];
        foreach (['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'odd'] as $variant) {
            $cases["callout: {$variant} heading and link"] = "<x-neura::callout variant=\"{$variant}\"><x-neura::callout.heading icon=\"bell\">Title</x-neura::callout.heading><x-neura::callout.link href=\"/more\">More</x-neura::callout.link></x-neura::callout>";
        }

        return $cases;
    }

    /**
     * Cases given as a component, its props and its slot, which the fixture keeps: the Blade
     * tag is built from them here, and the package tests build the React element and the Vue
     * vnode from the same entry (packages/shared/test/described.mjs). Props carry the JS
     * names; an icon is a Heroicon name. One case per key of each class table, at least:
     * packages/shared/test/coverage.mjs says which keys a case must reach.
     *
     * @return array<string, array{0: string, 1: array<string, mixed>, 2?: string}>
     */
    public static function described(): array
    {
        $cases = [
            'button: text' => ['button', [], 'Save'],
            'button: submit, loading' => ['button', ['type' => 'submit', 'loading' => true], 'Save'],
            'button: disabled' => ['button', ['disabled' => true, 'variant' => 'danger'], 'Delete'],
            'button: link' => ['button', ['as' => 'a', 'href' => '/docs', 'target' => '_blank', 'variant' => 'ghost'], 'Docs'],
            'button: link without href' => ['button', ['as' => 'a'], 'Open'],
            'button: div' => ['button', ['as' => 'div', 'size' => 'lg'], 'Box'],
            'button: icon' => ['button', ['icon' => 'check', 'variant' => 'success'], 'Done'],
            'button: icon after' => ['button', ['iconAfter' => 'arrow-right', 'size' => 'xs'], 'Next'],
            'button: both icons' => ['button', ['icon' => 'arrow-left', 'iconAfter' => 'arrow-right', 'rounded' => 'full'], 'Move'],
            'button: icon only' => ['button', ['icon' => 'trash', 'variant' => 'outline', 'size' => 'xl']],
            'button: icon classes' => ['button', ['icon' => 'check', 'iconClasses' => 'text-yellow-500'], 'Star'],
            'badge: text' => ['badge', [], 'New'],
            'badge: soft, icons' => ['badge', ['variant' => 'soft', 'color' => 'success', 'icon' => 'check', 'iconAfter' => 'arrow-right'], 'Done'],
            'badge: outline icon, pill, link' => ['badge', ['icon' => 'check', 'iconVariant' => 'outline', 'pill' => true, 'size' => 'lg', 'href' => '/orders'], 'Orders'],
            'badge: tailwind colour, outline' => ['badge', ['color' => 'teal', 'variant' => 'outline'], 'Teal'],
            'badge: unknown colour' => ['badge', ['color' => 'unknown'], 'Odd'],
            'badge: square corners, xs' => ['badge', ['rounded' => 'none', 'size' => 'xs'], 'Tag'],
            'badge: div' => ['badge', ['as' => 'div'], 'Box'],
            'badge: link without href' => ['badge', ['as' => 'a'], 'Open'],
            'badge: form' => ['badge', ['as' => 'form'], 'Send'],
        ];

        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', 'huge'] as $size) {
            $cases["heading: size {$size}"] = ['heading', ['size' => $size], 'Title'];
        }
        foreach (['h1', 'h3', 'h6', 'h7'] as $level) {
            $cases["heading: {$level}"] = ['heading', ['level' => $level], 'Title'];
        }
        foreach (['left', 'center', 'right', 'middle'] as $align) {
            $cases["heading: align {$align}"] = ['heading', ['align' => $align], 'Title'];
        }
        foreach (['text', 'description'] as $component) {
            $cases["{$component}: default"] = [$component, [], 'Some words'];
            foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', 'huge'] as $size) {
                $cases["{$component}: size {$size}"] = [$component, ['size' => $size], 'Some words'];
            }
            foreach (['left', 'center', 'right', 'justify'] as $align) {
                $cases["{$component}: align {$align}"] = [$component, ['align' => $align], 'Some words'];
            }
            foreach (['fg', 'secondary', 'muted', 'inherit', 'default', 'odd'] as $color) {
                $cases["{$component}: color {$color}"] = [$component, ['color' => $color], 'Some words'];
            }
            $cases["{$component}: a paragraph"] = [$component, ['as' => 'p'], 'Some words'];
            $cases["{$component}: a paragraph like its surroundings"] = [$component, ['as' => 'p', 'size' => 'inherit', 'color' => 'inherit'], 'Some words'];
            $cases["{$component}: a span"] = [$component, ['as' => 'span', 'class' => 'font-medium'], 'Some words'];
            $cases["{$component}: a term, with a size and a color"] = [$component, ['as' => 'dt', 'size' => 'sm', 'color' => 'muted', 'align' => 'right'], 'Some words'];
            $cases["{$component}: a link"] = [$component, ['as' => 'a', 'href' => '/docs'], 'Some words'];
            $cases["{$component}: no such tag"] = [$component, ['as' => 'a b'], 'Some words'];
        }
        foreach (['default', 'primary', 'odd'] as $variant) {
            foreach (['xs', 'sm', 'md', 'lg', 'huge'] as $size) {
                $cases["kbd: {$variant}, {$size}"] = ['kbd', ['variant' => $variant, 'size' => $size], 'K'];
            }
        }
        $cases['kbd: default'] = ['kbd', [], '⌘'];
        $cases['link: default'] = ['link', ['href' => '/docs'], 'Docs'];
        $cases['link: new tab'] = ['link', ['href' => 'https://example.com', 'openInNewTab' => true], 'Example'];
        foreach (['default', 'ghost', 'soft', 'odd'] as $variant) {
            $cases["link: {$variant}"] = ['link', ['href' => '/', 'variant' => $variant], 'Home'];
            $cases["link: {$variant}, neutral"] = ['link', ['href' => '/', 'variant' => $variant, 'primary' => false], 'Home'];
        }
        $cases['label: text'] = ['label', ['text' => 'Email']];
        $cases['label: slot'] = ['label', [], 'Email'];
        $cases['field: default'] = ['field', [], 'Body'];
        $cases['field: disabled'] = ['field', ['disabled' => true], 'Body'];
        $cases['fieldset: label'] = ['fieldset', ['label' => 'Shipping'], 'Body'];
        $cases['fieldset: hidden label'] = ['fieldset', ['label' => 'Shipping', 'labelHidden' => true], 'Body'];
        $cases['fieldset: no label'] = ['fieldset', [], 'Body'];
        foreach (['horizontal', 'vertical', 'diagonal'] as $orientation) {
            $cases["divider: {$orientation}"] = ['divider', ['orientation' => $orientation]];
        }
        $cases['divider: label'] = ['divider', ['label' => 'or']];
        foreach ([false, true] as $vertical) {
            $side = $vertical ? 'vertical' : 'horizontal';
            $cases["separator: {$side}"] = ['separator', $vertical ? ['vertical' => true] : []];
            $cases["separator: {$side}, label"] = ['separator', ['label' => 'or'] + ($vertical ? ['vertical' => true] : [])];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', 'huge'] as $size) {
            $cases["spacer: {$size}"] = ['spacer', ['size' => $size]];
        }
        $cases['spacer: default'] = ['spacer', []];
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl', 'full', 'huge'] as $size) {
            $cases["container: {$size}"] = ['container', ['size' => $size], 'Body'];
        }
        $cases['container: default'] = ['container', [], 'Body'];
        $cases['container: not centered, vertical'] = ['container', ['centered' => false, 'direction' => 'vertical'], 'Body'];
        $cases['container: full, horizontal'] = ['container', ['size' => 'full', 'direction' => 'horizontal'], 'Body'];
        $cases['container: none'] = ['container', ['direction' => 'none'], 'Body'];
        foreach (['none', 'sm', 'md', 'lg', 'xl', 'huge'] as $spacing) {
            $cases["section: spacing {$spacing}"] = ['section', ['spacing' => $spacing], 'Body'];
        }
        foreach (['muted', 'bordered', 'odd'] as $variant) {
            $cases["section: {$variant}"] = ['section', ['variant' => $variant], 'Body'];
        }
        $cases['section: default'] = ['section', [], 'Body'];
        $cases['card: default'] = ['card', [], 'Body'];
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full', 'huge'] as $size) {
            $cases["card: size {$size}"] = ['card', ['size' => $size], 'Body'];
        }
        foreach (['none', 'xs', 'sm', 'normal', 'md', 'lg', 'xl', 'huge'] as $padding) {
            $cases["card: padding {$padding}"] = ['card', ['padding' => $padding], 'Body'];
        }
        foreach (['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full', 'blobby'] as $rounded) {
            $cases["card: rounded {$rounded}"] = ['card', ['rounded' => $rounded], 'Body'];
        }
        foreach (['none', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', 'inner', 'huge'] as $shadow) {
            $cases["card: shadow {$shadow}"] = ['card', ['shadow' => $shadow], 'Body'];
        }
        foreach (['default', 'outline', 'soft', 'elevated', 'flat', 'ghost', 'odd'] as $variant) {
            $cases["card: {$variant}"] = ['card', ['variant' => $variant], 'Body'];
        }
        $cases['card: elevated, small shadow'] = ['card', ['variant' => 'elevated', 'shadow' => 'sm'], 'Body'];
        foreach (['primary' => 'soft', 'secondary' => 'outline', 'success' => 'ghost', 'danger' => 'default', 'warning' => 'soft', 'info' => 'outline', 'odd' => 'soft'] as $color => $variant) {
            $cases["card: {$color}, {$variant}"] = ['card', ['color' => $color, 'variant' => $variant], 'Body'];
        }

        foreach (['xs', 'sm', 'md', 'lg'] as $size) {
            $cases["badge: size {$size}"] = ['badge', ['size' => $size], 'Size'];
            $cases["badge: pill, size {$size}"] = ['badge', ['pill' => true, 'size' => $size], 'Pill'];
        }
        foreach (['solid', 'outline', 'soft'] as $variant) {
            $cases["badge: danger {$variant}"] = ['badge', ['color' => 'danger', 'variant' => $variant], 'Alert'];
        }

        foreach (['info', 'success', 'warning', 'danger', 'error', 'odd'] as $type) {
            $cases["alert: {$type}"] = ['alerts', ['type' => $type], 'Saved'];
        }
        $cases['alert: default'] = ['alerts', [], 'Note'];
        $cases['alert: colour wins over type'] = ['alerts', ['type' => 'danger', 'color' => 'success'], 'Done'];
        $cases['alert: radius, shadow, icon class'] = ['alerts', ['rounded' => 'none', 'shadow' => 'lg', 'iconClass' => 'size-6'], 'Hey'];
        $cases['alert: own icon'] = ['alerts', ['iconName' => 'bell'], 'Ring'];
        $cases['alert: no icon'] = ['alerts', ['type' => 'success', 'icon' => false], 'Saved'];

        foreach (['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'odd'] as $variant) {
            $cases["callout: {$variant}"] = ['callout', ['variant' => $variant, 'icon' => 'bell'], 'Body'];
        }
        $cases['callout: default'] = ['callout', [], 'Body'];
        $cases['callout: inline'] = ['callout', ['inline' => true], 'Body'];
        $cases['callout: inline, icon'] = ['callout', ['inline' => true, 'icon' => 'bell'], 'Body'];
        $cases['callout heading: no icon'] = ['callout.heading', [], 'Title'];
        $cases['callout link: default address'] = ['callout.link', [], 'More'];
        $cases['callout text'] = ['callout.text', [], 'Words'];

        $cases['error: one message'] = ['error', ['messages' => ['Required']]];
        $cases['error: a string'] = ['error', ['messages' => 'Required']];
        $cases['error: messages, repeats and blanks dropped'] = ['error', ['messages' => ['Too short', 'Too short', 'Needs a digit', '0', '']]];
        $cases['error: slot'] = ['error', [], 'Custom'];

        foreach (['sm', 'md', 'lg', 'odd'] as $size) {
            $cases["empty state: size {$size}"] = ['empty-state', ['size' => $size, 'icon' => 'inbox', 'title' => 'Nothing', 'description' => 'Add one']];
        }
        foreach (['default', 'bordered', 'card', 'ghost', 'odd'] as $variant) {
            $cases["empty state: {$variant}"] = ['empty-state', ['variant' => $variant, 'title' => 'Nothing'], 'More'];
        }
        $cases['empty state: compact'] = ['empty-state', ['compact' => true, 'title' => 'Nothing']];
        $cases['empty state: image'] = ['empty-state', ['image' => '/empty.png', 'icon' => 'inbox']];

        foreach (['text', 'heading', 'title', 'paragraph', 'avatar', 'circle', 'button', 'card', 'image', 'badge', 'odd'] as $variant) {
            $cases["skeleton: {$variant}"] = ['skeleton', ['variant' => $variant]];
        }
        foreach (['full', '3/4', '1/2', '1/3', '1/4', 'xs', 'sm', 'md', 'lg', 'xl', '120px'] as $width) {
            $cases["skeleton: width {$width}"] = ['skeleton', ['width' => $width]];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3rem'] as $height) {
            $cases["skeleton: height {$height}"] = ['skeleton', ['height' => $height]];
        }
        foreach (['avatar', 'circle'] as $variant) {
            foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as $height) {
                $cases["skeleton: {$variant}, height {$height}"] = ['skeleton', ['variant' => $variant, 'height' => $height]];
            }
        }
        $cases['skeleton: rounded none'] = ['skeleton', ['rounded' => 'none']];
        $cases['skeleton: button, rounded xl'] = ['skeleton', ['variant' => 'button', 'rounded' => 'xl']];
        $cases['skeleton: not animated'] = ['skeleton', ['animate' => false]];

        $cases['progress: default'] = ['progress', ['value' => 40]];
        $cases['progress: one of three'] = ['progress', ['value' => 1, 'max' => 3, 'showValue' => true]];
        $cases['progress: a fraction'] = ['progress', ['value' => 33.5, 'showValue' => true]];
        $cases['progress: over the max'] = ['progress', ['value' => 150, 'showValue' => true]];
        $cases['progress: below zero'] = ['progress', ['value' => -5, 'showValue' => true]];
        $cases['progress: no max'] = ['progress', ['value' => 5, 'max' => 0, 'showValue' => true]];
        $cases['progress: label'] = ['progress', ['value' => 30, 'label' => 'Upload']];
        $cases['progress: a name for screen readers'] = ['progress', ['value' => 30, 'aria-label' => 'Upload', 'id' => 'upload']];
        $cases['progress: named by another element'] = ['progress', ['value' => 30, 'aria-labelledby' => 'heading', 'label' => 'Upload']];
        foreach (['right', 'top', 'bottom', 'inside'] as $position) {
            $cases["progress: value {$position}"] = ['progress', ['value' => 50, 'showValue' => true, 'valuePosition' => $position, 'label' => 'Disk']];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', 'odd'] as $size) {
            $cases["progress: size {$size}"] = ['progress', ['value' => 50, 'size' => $size, 'showValue' => true]];
        }
        foreach (['none', 'sm', 'md', 'lg', 'full', 'odd'] as $rounded) {
            $cases["progress: rounded {$rounded}"] = ['progress', ['value' => 50, 'rounded' => $rounded]];
        }
        foreach (['default', 'soft', 'bordered', 'odd'] as $variant) {
            $cases["progress: {$variant}"] = ['progress', ['value' => 50, 'variant' => $variant]];
        }
        foreach (['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'gradient', 'gradient-success', 'gradient-danger', 'gradient-warning', 'gradient-info', 'odd'] as $color) {
            $cases["progress: {$color}"] = ['progress', ['value' => 50, 'color' => $color, 'showValue' => true]];
        }
        $cases['progress: animated'] = ['progress', ['value' => 50, 'animated' => true]];
        $cases['progress: striped'] = ['progress', ['value' => 50, 'striped' => true]];
        $cases['progress: indeterminate, striped'] = ['progress', ['indeterminate' => true, 'striped' => true, 'animated' => true]];

        $cases['avatar: default'] = ['avatar', []];
        $cases['avatar: name'] = ['avatar', ['name' => 'Ada Lovelace']];
        $cases['avatar: one word'] = ['avatar', ['name' => 'ada']];
        $cases['avatar: lowercase, accented'] = ['avatar', ['name' => 'élodie dupont']];
        $cases['avatar: spaces'] = ['avatar', ['name' => '  Grace   Hopper ']];
        $cases['avatar: single initial'] = ['avatar', ['name' => 'Grace Hopper', 'initialsSingle' => true]];
        $cases['avatar: initials given'] = ['avatar', ['initials' => 'XY', 'name' => 'Ada Lovelace']];
        $cases['avatar: slot'] = ['avatar', [], 'AB'];
        $cases['avatar: image and name'] = ['avatar', ['src' => '/ada.png', 'name' => 'Ada Lovelace']];
        $cases['avatar: image only'] = ['avatar', ['src' => '/ada.png', 'alt' => 'Ada']];
        $cases['avatar: icon'] = ['avatar', ['icon' => 'star']];
        $cases['avatar: image and icon'] = ['avatar', ['src' => '/ada.png', 'icon' => 'star']];
        foreach (['Ada Lovelace', 'Grace Hopper', 'élodie dupont', 'Zoë', 'Alan Turing', 'Linus'] as $name) {
            $cases["avatar: auto colour, {$name}"] = ['avatar', ['name' => $name, 'color' => 'auto']];
        }
        $cases['avatar: auto colour, nothing given'] = ['avatar', ['color' => 'auto']];
        $cases['avatar: auto colour, seed'] = ['avatar', ['name' => 'Ada Lovelace', 'color' => 'auto', 'colorSeed' => 'team-7']];
        $cases['avatar: auto colour, initials'] = ['avatar', ['initials' => 'QZ', 'color' => 'auto']];
        $cases['avatar: auto colour, slot'] = ['avatar', ['color' => 'auto'], 'AB'];
        $cases['avatar: auto colour, image only'] = ['avatar', ['src' => '/ada.png', 'color' => 'auto']];
        foreach (['neutral', 'red', 'teal', 'rose', 'primary', 'odd'] as $color) {
            $cases["avatar: {$color}"] = ['avatar', ['name' => 'Ada Lovelace', 'color' => $color]];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', 'huge'] as $size) {
            $cases["avatar: size {$size}"] = ['avatar', ['name' => 'Ada Lovelace', 'size' => $size]];
        }
        foreach (['none', 'full', 'odd'] as $rounded) {
            $cases["avatar: rounded {$rounded}"] = ['avatar', ['name' => 'Ada Lovelace', 'rounded' => $rounded]];
        }
        $cases['avatar: circle'] = ['avatar', ['name' => 'Ada Lovelace', 'circle' => true, 'rounded' => 'none']];
        $cases['avatar: shadow lg'] = ['avatar', ['name' => 'Ada Lovelace', 'shadow' => 'lg']];
        $cases['avatar: link'] = ['avatar', ['name' => 'Ada Lovelace', 'href' => '/people/ada']];
        $cases['avatar: button'] = ['avatar', ['name' => 'Ada Lovelace', 'as' => 'button']];
        $cases['avatar: badge'] = ['avatar', ['name' => 'Ada Lovelace', 'badge' => '3']];
        $cases['avatar: no badge'] = ['avatar', ['name' => 'Ada Lovelace', 'badge' => null]];
        $cases['avatar: badge dot'] = ['avatar', ['name' => 'Ada Lovelace', 'badge' => true]];
        foreach (['top left', 'top right', 'bottom left', 'bottom right', 'middle'] as $position) {
            $cases["avatar: badge {$position}"] = ['avatar', ['name' => 'Ada Lovelace', 'badge' => '1', 'badgePosition' => $position]];
        }
        $cases['avatar: badge colour'] = ['avatar', ['name' => 'Ada Lovelace', 'badge' => '2', 'badgeColor' => 'danger', 'badgeVariant' => 'soft']];
        $cases['avatar: classes'] = ['avatar', ['name' => 'Ada Lovelace', 'slotClass' => 'tracking-wide', 'badge' => '1', 'badgeClass' => 'ring-0']];
        $cases['avatar: icon class'] = ['avatar', ['icon' => 'star', 'iconClass' => 'text-amber-500']];

        foreach (['xs', 'sm', 'md', 'lg', 'xl', 'odd'] as $size) {
            $cases["icon stack: size {$size}"] = ['icon-stack', ['size' => $size], 'A'];
        }
        foreach (['foreground', 'muted', 'primary', 'success', 'warning', 'danger', 'odd'] as $color) {
            $cases["icon stack: {$color}"] = ['icon-stack', ['color' => $color], 'A'];
        }
        $cases['icon stack: empty'] = ['icon-stack', []];
        $cases['icon stack: icon'] = ['icon-stack', ['icon' => 'folder', 'iconClass' => 'text-red-500']];

        $cases['navbar'] = ['navbar', [], 'Items'];
        $cases['navbar item: link'] = ['navbar.item', ['href' => '/home', 'label' => 'Home', 'active' => false]];
        $cases['navbar item: active'] = ['navbar.item', ['href' => '/home', 'label' => 'Home', 'active' => true]];
        $cases['navbar item: icon'] = ['navbar.item', ['href' => '/home', 'label' => 'Home', 'icon' => 'home', 'active' => false]];
        $cases['navbar item: icon class'] = ['navbar.item', ['href' => '/home', 'label' => 'Home', 'icon' => 'home', 'iconClass' => 'text-red-500', 'active' => false]];
        $cases['navbar item: badge'] = ['navbar.item', ['href' => '/inbox', 'label' => 'Inbox', 'badge' => '3', 'active' => false]];
        $cases['navbar item: no badge'] = ['navbar.item', ['href' => '/inbox', 'label' => 'Inbox', 'badge' => null, 'active' => false]];
        $cases['navbar item: button'] = ['navbar.item', ['label' => 'Menu', 'active' => false]];
        $cases['navbar item: odd variant'] = ['navbar.item', ['href' => '/home', 'label' => 'Home', 'variant' => 'odd', 'active' => false]];

        foreach (['top-left', 'top-right', 'bottom-left', 'bottom-right'] as $position) {
            $cases["toast region: {$position}"] = ['toast', ['position' => $position]];
        }
        $cases['toast region: unknown position'] = ['toast', ['position' => 'top-center']];
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full'] as $size) {
            $cases["modal: {$size}"] = ['modal', ['open' => true, 'size' => $size], 'Body'];
        }
        foreach (['left', 'center', 'right', 'between'] as $align) {
            $cases["modal footer: {$align}"] = ['modal.footer', ['align' => $align], 'Footer'];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as $size) {
            $cases["spinner: size {$size}"] = ['spinner', ['size' => $size, 'label' => 'Wait']];
            $cases["spinner: dots, size {$size}"] = ['spinner', ['variant' => 'dots', 'size' => $size]];
            $cases["spinner: bars, size {$size}"] = ['spinner', ['variant' => 'bars', 'size' => $size]];
        }
        foreach (['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'white', 'black', 'current'] as $color) {
            $cases["spinner: {$color}"] = ['spinner', ['color' => $color]];
        }
        foreach (['slow', 'normal', 'fast'] as $speed) {
            $cases["spinner: {$speed}"] = ['spinner', ['variant' => 'dual-ring', 'speed' => $speed]];
        }
        foreach (['top', 'bottom', 'left', 'right'] as $position) {
            $cases["spinner: label {$position}"] = ['spinner', ['label' => 'Saving', 'labelPosition' => $position]];
        }
        foreach (['default', 'pulse', 'square'] as $variant) {
            $cases["spinner: {$variant}, size 3xl"] = ['spinner', ['variant' => $variant, 'size' => '3xl']];
        }

        return [...$cases, ...self::blocks(), ...self::charts(), ...self::tooltips(), ...self::trails(), ...self::floating(), ...self::menus(), ...self::fields(), ...self::choices(), ...self::disclosure(), ...self::ratings(), ...self::navlists(), ...self::nativeCharts(), ...self::maps(), ...self::networks()];
    }

    /** The accordion, the tabs and the timeline, with their parts. */
    private static function disclosure(): array
    {
        $item = fn (string $trigger, string $body, array $more = []) => ['accordion.item', ['trigger' => $trigger, ...$more], $body];
        $tabs = fn (array $props, array $list = [], array $triggers = [[], []], array $panels = [[], []]) => ['tabs', $props, [
            ['tabs.list', $list, [['tabs.trigger', ['value' => 'one', ...$triggers[0]], 'One'], ['tabs.trigger', ['value' => 'two', ...$triggers[1]], 'Two']]],
            ['tabs.content', ['value' => 'one', ...$panels[0]], 'First'],
            ['tabs.content', ['value' => 'two', ...$panels[1]], 'Second'],
        ]];
        $step = fn (string $title, array $more = [], ?string $slot = null) => ['timeline.item', ['title' => $title, ...$more], $slot];

        return [
            'accordion: items with a trigger' => ['accordion', [], [$item('First', 'One'), $item('Second', 'Two', ['class' => 'mt-1', 'data-test' => 'two'])]],
            // Every panel is hidden until Alpine runs, the expanded one too.
            'accordion: reversed, expanded, disabled' => ['accordion', ['reverse' => true, 'class' => 'gap-2'], [$item('Open', 'Shown', ['expanded' => true]), $item('Off', 'Never', ['disabled' => true])]],
            // Each expanded item's init() opens it in turn: the last one stays open.
            'accordion: two expanded' => ['accordion', [], [$item('A', 'One', ['expanded' => true]), $item('B', 'Two', ['expanded' => true])]],
            // Expanded but disabled: isVisible stays false, so it never opens.
            'accordion: expanded and disabled' => ['accordion', [], [$item('Off', 'Never', ['expanded' => true, 'disabled' => true]), $item('B', 'Two')]],
            'accordion: own trigger and content' => ['accordion', ['id' => 'faq'], [['accordion.item', [], [['accordion.trigger', ['class' => 'text-sm'], 'Question'], ['accordion.content', ['class' => 'text-fg-muted', 'data-test' => 'answer'], 'Answer']]]]],
            'accordion item: alone' => $item('Alone', 'Body'),
            'accordion item: its own trigger and content' => ['accordion.item', ['disabled' => true], [['accordion.item.trigger', ['id' => 'q1'], 'Q'], ['accordion.item.content', ['id' => 'a1'], 'A']]],
            'tabs: default tab' => $tabs(['defaultTab' => 'one']),
            // Until Alpine runs, no trigger is active and every panel shows.
            'tabs: no default tab' => $tabs([]),
            // No trigger to start on: once Alpine runs, activeTab stays null and every panel hides.
            'tabs: panels only' => ['tabs', [], [['tabs.content', ['value' => 'one'], 'First'], ['tabs.content', ['value' => 'two'], 'Second']]],
            'tabs: pills' => $tabs(['variant' => 'pills', 'defaultTab' => 'two']),
            'tabs: the list over the tabs' => $tabs(['variant' => 'pills', 'defaultTab' => 'one'], ['variant' => 'line']),
            'tabs: a trigger of its own' => $tabs(['defaultTab' => 'one'], [], [['variant' => 'pills'], []]),
            'tabs: unknown variant' => $tabs(['variant' => 'odd', 'defaultTab' => 'one']),
            'tabs: attributes' => $tabs(['defaultTab' => 'two', 'class' => 'mt-4', 'id' => 'tabs'], ['class' => 'w-auto', 'aria-label' => 'Sections'], [['class' => 'px-6'], ['disabled' => true, 'id' => 't2']], [['class' => 'mt-2'], ['data-test' => 'second']]),
            'tabs: numbers' => ['tabs', ['defaultTab' => 2], [
                ['tabs.list', [], [['tabs.trigger', ['value' => 1], 'One'], ['tabs.trigger', ['value' => 2], 'Two']]],
                ['tabs.content', ['value' => 1], 'First'],
                ['tabs.content', ['value' => 2], 'Second'],
            ]],
            'tabs: numbers, no default tab' => ['tabs', [], [
                ['tabs.list', [], [['tabs.trigger', ['value' => 1], 'One'], ['tabs.trigger', ['value' => 2], 'Two']]],
                ['tabs.content', ['value' => 1], 'First'],
                ['tabs.content', ['value' => 2], 'Second'],
            ]],
            'timeline: vertical' => ['timeline', [], [
                $step('Ordered', ['description' => 'We got it', 'date' => 'Mon 3', 'completed' => true]),
                $step('Shipped', ['icon' => 'truck', 'active' => true], 'Tracking 123'),
                $step('Delivered', ['icon' => 'home']),
            ]],
            'timeline: horizontal' => ['timeline', ['variant' => 'horizontal'], [$step('One', ['completed' => true]), $step('Two', ['active' => true, 'date' => 'Today'])]],
            // The timeline hands only its variant on: its attributes go nowhere.
            'timeline: attributes' => ['timeline', ['class' => 'mt-8', 'id' => 'steps'], [$step('Only')]],
            'timeline item: empty' => ['timeline.item', []],
            'timeline item: slot only' => ['timeline.item', ['class' => 'pb-4', 'data-test' => 'step'], 'Just text'],
            'timeline item: completed icon' => ['timeline.item', ['icon' => 'check', 'completed' => true, 'description' => 'Done']],
            'timeline item: active and completed' => ['timeline.item', ['title' => 'Now', 'active' => true, 'completed' => true]],
        ];
    }

    /** The navigation list: the list, its items, groups and their looks, labels and separators. */
    private static function navlists(): array
    {
        $item = fn (string $label, array $props = []) => ['navlist.item', ['label' => $label, 'href' => '/'.strtolower($label), ...$props]];
        $two = [$item('Inbox'), $item('Drafts')];
        $cases = [
            'navlist: default' => ['navlist', [], $two],
            'navlist: label, class, attributes' => ['navlist', ['label' => 'Main', 'class' => 'w-64', 'id' => 'side'], $two],
            'navlist: size lg' => ['navlist', ['size' => 'lg'], $two],
            'navlist: through a group, the list\'s size' => ['navlist', ['size' => 'lg'], [['navlist.group', ['label' => 'Mail'], $two]]],
            'navlist: the group\'s size wins' => ['navlist', ['size' => 'lg'], [['navlist.group', ['label' => 'Mail', 'size' => 'sm'], $two]]],
            'navlist: the item\'s size wins' => ['navlist', ['size' => 'lg'], [$item('Inbox', ['size' => 'xs'])]],
            'navlist: rail through a group' => ['navlist', ['variant' => 'rail'], [['navlist.group', ['label' => 'Mail'], $two]]],
            'navlist: rail in a card group' => ['navlist', ['variant' => 'rail'], [['navlist.group', ['label' => 'Mail', 'variant' => 'card'], $two]]],
            'navlist: the item\'s look wins' => ['navlist', ['variant' => 'rail'], [$item('Inbox', ['variant' => 'soft', 'active' => true]), $item('Drafts')]],
            'navlist: icons' => ['navlist', [], [$item('Inbox', ['icon' => 'inbox', 'badge' => '3']), $item('Drafts', ['icon' => 'pencil'])]],
            'navlist: not collapsible' => ['navlist', ['collapsible' => false], [$item('Inbox', ['icon' => 'inbox'])]],
            'navlist: label and separator' => ['navlist', [], [['navlist.label', [], 'Mail'], $item('Inbox'), ['navlist.separator', []], $item('Drafts')]],
            'navlist item: alone' => $item('Inbox'),
            'navlist item: default address' => ['navlist.item', ['label' => 'Home']],
            'navlist item: icon, badge' => $item('Inbox', ['icon' => 'inbox', 'badge' => '12']),
            'navlist item: badge 0' => $item('Inbox', ['badge' => '0']),
            'navlist item: badge as a number' => $item('Inbox', ['badge' => 4]),
            'navlist item: active' => $item('Inbox', ['active' => true]),
            'navlist item: not active, the current page' => ['navlist.item', ['label' => 'Home', 'href' => '/', 'active' => false]],
            'navlist item: the current page' => ['navlist.item', ['label' => 'Home', 'href' => '/']],
            'navlist item: an empty address' => ['navlist.item', ['label' => 'Home', 'href' => '']],
            'navlist item: a pattern' => $item('Orders', ['activePattern' => '/*']),
            'navlist item: a pattern elsewhere' => $item('Orders', ['activePattern' => '/orders/*']),
            'navlist item: rail' => $item('Inbox', ['variant' => 'rail', 'active' => true]),
            'navlist item: rail, coloured' => $item('Inbox', ['variant' => 'rail', 'color' => 'primary']),
            'navlist item: unknown variant' => $item('Inbox', ['variant' => 'blobby']),
            'navlist item: unknown colour' => $item('Inbox', ['color' => 'pink']),
            'navlist item: empty colour' => $item('Inbox', ['color' => '']),
            'navlist item: attributes' => $item('Inbox', ['class' => 'font-bold', 'id' => 'inbox', 'target' => '_blank', 'data-x' => 'y']),
            'navlist item: no label' => ['navlist.item', ['href' => '/x', 'icon' => 'inbox']],
            'navlist label: class' => ['navlist.label', ['class' => 'mt-4'], 'Mail'],
            'navlist label: unknown size' => ['navlist.label', ['size' => 'huge'], 'Mail'],
            'navlist separator: class' => ['navlist.separator', ['class' => 'my-2']],
            'navlist group: no label' => ['navlist.group', [], $two],
            'navlist group: an empty label' => ['navlist.group', ['label' => ''], $two],
            'navlist group: attributes' => ['navlist.group', ['label' => 'Mail', 'class' => 'pt-2', 'id' => 'mail'], $two],
            'navlist group: separated, no label' => ['navlist.group', ['variant' => 'separated'], $two],
        ];
        foreach (['ghost', 'soft', 'rail', 'unknown'] as $variant) {
            $cases["navlist: variant {$variant}"] = ['navlist', ['variant' => $variant], $two];
        }
        foreach (['xs', 'sm', 'md', 'lg', 'xl', 'huge'] as $size) {
            $cases["navlist item: size {$size}"] = $item('Inbox', ['size' => $size, 'icon' => 'inbox']);
        }
        foreach (['neutral', 'primary', 'success', 'warning', 'danger'] as $color) {
            $cases["navlist item: {$color}"] = $item('Inbox', ['color' => $color, 'icon' => 'inbox']);
        }
        foreach (['default', 'compact', 'separated', 'card', 'unknown'] as $variant) {
            $cases["navlist group: {$variant}"] = ['navlist.group', ['label' => 'Mail', 'variant' => $variant, 'icon' => 'inbox'], $two];
            $cases["navlist group: {$variant}, collapsable"] = ['navlist.group', ['label' => 'Mail', 'variant' => $variant, 'collapsable' => true], $two];
        }
        foreach (['sm', 'lg'] as $size) {
            $cases["navlist group: size {$size}"] = ['navlist.group', ['label' => 'Mail', 'size' => $size, 'collapsable' => true], $two];
            $cases["navlist group: compact, size {$size}"] = ['navlist.group', ['label' => 'Mail', 'size' => $size, 'variant' => 'compact', 'icon' => 'inbox', 'collapsable' => true], $two];
            $cases["navlist label: size {$size}"] = ['navlist.label', ['size' => $size], 'Mail'];
        }

        return $cases;
    }

    /** The rating and the one-time code. */
    private static function ratings(): array
    {
        $digits = fn (int $count) => array_fill(0, $count, ['otp.input', []]);

        return [
            'rating: default' => ['rating', []],
            'rating: value and name' => ['rating', ['value' => 3, 'name' => 'score']],
            'rating: half' => ['rating', ['value' => 3.5, 'half' => true, 'label' => 'Quality']],
            // Out of step: the server draws 4.3, Alpine rounds it to 4.
            'rating: a value between notes' => ['rating', ['value' => 4.3, 'showValue' => true]],
            'rating: built-in labels' => ['rating', ['value' => 4, 'labels' => true]],
            'rating: own labels' => ['rating', ['value' => 2, 'max' => 3, 'labels' => ['Low', 'Mid', 'High']]],
            'rating: show value, count' => ['rating', ['value' => 2, 'showValue' => true, 'count' => 1234]],
            'rating: disabled' => ['rating', ['value' => 2, 'disabled' => true, 'clearable' => false]],
            'rating: not clearable' => ['rating', ['value' => 3, 'clearable' => false]],
            'rating: heart, large, rose' => ['rating', ['icon' => 'heart', 'size' => 'lg', 'color' => 'rose', 'value' => 1]],
            'rating: circle, small, hex' => ['rating', ['icon' => 'circle', 'size' => 'sm', 'color' => '#ff0000']],
            'rating: unknown icon and size, empty colour' => ['rating', ['icon' => 'odd', 'size' => 'huge', 'color' => '']],
            'rating: max over ten' => ['rating', ['max' => 12, 'value' => 11]],
            'rating: max under one' => ['rating', ['max' => 0, 'value' => -2]],
            'rating: value not a number' => ['rating', ['value' => 'abc']],
            'rating: attributes' => ['rating', ['class' => 'mt-2', 'id' => 'stars', 'style' => 'color: red', 'data-test' => 'rate']],
            'rating: readonly' => ['rating', ['readonly' => true, 'value' => 4.3, 'showValue' => true, 'count' => 87]],
            'rating: readonly fractions' => ['rating', ['readonly' => true, 'value' => 3.33]],
            'rating: readonly rounding' => ['rating', ['readonly' => true, 'value' => 2.675, 'max' => 3]],
            'rating: readonly in French' => ['rating', ['readonly' => true, 'value' => 4.5, 'showValue' => true, 'count' => 1234, 'locale' => 'fr']],
            'rating: readonly, a tie' => ['rating', ['readonly' => true, 'value' => 4.25, 'showValue' => true]],
            'rating: readonly, a tie in French' => ['rating', ['readonly' => true, 'value' => 0.25, 'showValue' => true, 'locale' => 'fr']],
            'rating: readonly attributes' => ['rating', ['readonly' => true, 'value' => 2, 'class' => 'mt-2', 'style' => 'color: red', 'icon' => 'heart']],
            'rating: locale' => ['rating', ['value' => 2.5, 'half' => true, 'showValue' => true, 'locale' => 'fr']],
            'otp: default' => ['otp', []],
            'otp: six, named, password' => ['otp', ['length' => 6, 'name' => 'code', 'type' => 'password']],
            'otp: invalid, error' => ['otp', ['invalid' => true, 'error' => 'Wrong code']],
            'otp: error only' => ['otp', ['error' => 'Try again', 'length' => 2]],
            'otp: error "0"' => ['otp', ['error' => '0', 'length' => 2]],
            'otp: letters, autofocus' => ['otp', ['allowedPattern' => '[a-z]', 'autofocus' => true, 'length' => 3]],
            'otp: with a separator' => ['otp', ['name' => 'pin'], [...$digits(3), ['otp.separator', []], ...$digits(3)]],
            // The view writes the attributes on its root and on the group inside it.
            'otp: attributes' => ['otp', ['class' => 'mt-4', 'id' => 'code', 'data-test' => 'otp']],
            'otp: no boxes' => ['otp', ['length' => 0]],
            'otp input: alone' => ['otp.input', ['class' => 'font-mono']],
            'otp separator: alone' => ['otp.separator', []],
        ];
    }

    /** The input and the textarea, by their props. */
    private static function fields(): array
    {
        $cases = [
            'input: default' => ['input', []],
            'input: attributes go on the field' => ['input', ['name' => 'email', 'id' => 'email', 'type' => 'email', 'value' => 'ada@example.com', 'placeholder' => 'you@example.com', 'autocomplete' => 'email', 'class' => 'mt-2', 'data-test' => 'field', 'disabled' => true, 'readonly' => true, 'required' => true]],
            'input: rounded none, shadow none' => ['input', ['rounded' => 'none', 'shadow' => 'none']],
            'input: rounded full, shadow lg' => ['input', ['rounded' => 'full', 'shadow' => 'lg']],
            'input: invalid' => ['input', ['invalid' => true, 'name' => 'email']],
            'input: left and right icons' => ['input', ['leftIcon' => 'magnifying-glass', 'rightIcon' => 'command-line']],
            'input: prefix and suffix icons' => ['input', ['prefixIcon' => 'globe-alt', 'suffixIcon' => 'at-symbol']],
            // A string prefix: the view draws only a slot, and leaves the box empty.
            'input: prefix as text' => ['input', ['prefix' => 'https://', 'suffix' => '.com']],
            'input: every button' => ['input', ['type' => 'password', 'clearable' => true, 'copyable' => true, 'revealable' => true]],
            'input: one button' => ['input', ['clearable' => true]],
            'input: disabled, a clear button' => ['input', ['value' => 'Kept', 'disabled' => true, 'clearable' => true]],
            'input: read-only, a clear button' => ['input', ['value' => 'Kept', 'readonly' => true, 'clearable' => true]],
            'input: a search to clear' => ['input', ['type' => 'search', 'clearable' => true, 'leftIcon' => 'magnifying-glass', 'rightIcon' => 'funnel']],
            'input: buttons, both icons' => ['input', ['copyable' => true, 'leftIcon' => 'magnifying-glass', 'rightIcon' => 'command-line']],
            'input: four on the right' => ['input', ['type' => 'password', 'clearable' => true, 'copyable' => true, 'revealable' => true, 'rightIcon' => 'key']],
            'textarea: default' => ['textarea', []],
            'textarea: everything' => ['textarea', ['name' => 'bio', 'rows' => 5, 'resize' => 'none', 'placeholder' => 'Bio', 'invalid' => true, 'disabled' => true, 'class' => 'mt-1', 'id' => 'bio', 'maxlength' => 200]],
            'textarea: a text to start with' => ['textarea', ['name' => 'bio', 'value' => "I <b>draw</b> & write.\nIt's fun."]],
            'textarea: one row' => ['textarea', ['rows' => 1]],
            'textarea: unknown resize' => ['textarea', ['resize' => 'sideways']],
        ];
        foreach (['xs', 'sm', 'lg', 'xl', 'odd'] as $size) {
            $cases["input: size {$size}"] = ['input', ['size' => $size]];
        }
        foreach (['both', 'horizontal', 'vertical'] as $resize) {
            $cases["textarea: resize {$resize}"] = ['textarea', ['resize' => $resize]];
        }

        return $cases;
    }

    /** The checkbox (alone, as pills, as cards, in a group), the radio group's variants, the switch. */
    private static function choices(): array
    {
        $box = fn (string $value, string $label, array $more = []) => ['checkbox', ['value' => $value, 'label' => $label, ...$more]];
        $radio = fn (string $value, string $label, array $more = [], ?string $slot = null) => ['radio.item', ['value' => $value, 'label' => $label, ...$more], $slot];

        $cases = [
            'checkbox: default' => ['checkbox', []],
            'checkbox: label, name, value, attributes' => ['checkbox', ['name' => 'terms', 'value' => 'yes', 'label' => 'I agree', 'id' => 'terms', 'class' => 'mt-2', 'data-test' => 'box']],
            'checkbox: description' => ['checkbox', ['label' => 'Email', 'description' => 'Get the news']],
            'checkbox: checked' => ['checkbox', ['name' => 'news', 'label' => 'News', 'checked' => true]],
            'checkbox: checked, disabled' => ['checkbox', ['name' => 'terms', 'label' => 'Accepted', 'checked' => true, 'disabled' => true]],
            'checkbox: indeterminate' => ['checkbox', ['label' => 'All', 'indeterminate' => true]],
            'checkbox: invalid' => ['checkbox', ['label' => 'Accept', 'invalid' => true]],
            'checkbox: disabled, indeterminate, invalid' => ['checkbox', ['label' => 'All', 'disabled' => true, 'indeterminate' => true, 'invalid' => true]],
            // The view draws the label: the slot goes nowhere.
            'checkbox: label and slot' => ['checkbox', ['label' => 'Label'], 'Slot text'],
            'checkbox: pill' => ['checkbox', ['variant' => 'pills', 'label' => 'Tag']],
            'checkbox: pill from its slot' => ['checkbox', ['variant' => 'pills'], 'Slot tag'],
            'checkbox: pill, label over slot' => ['checkbox', ['variant' => 'pills', 'label' => 'Label wins'], 'Slot'],
            'checkbox: pill, invalid' => ['checkbox', ['variant' => 'pills', 'label' => 'Tag', 'invalid' => true]],
            'checkbox: pill, disabled and invalid' => ['checkbox', ['variant' => 'pills', 'label' => 'Tag', 'disabled' => true, 'invalid' => true, 'size' => 'xl']],
            'checkbox: card' => ['checkbox', ['variant' => 'cards', 'label' => 'Pro', 'description' => 'All features', 'icon' => 'bolt']],
            'checkbox: card, checked' => ['checkbox', ['variant' => 'cards', 'label' => 'Pro', 'checked' => true]],
            'checkbox: card without icon' => ['checkbox', ['variant' => 'cards', 'label' => 'Pro']],
            'checkbox: card without label' => ['checkbox', ['variant' => 'cards', 'description' => 'Only a description']],
            'checkbox: card, invalid, xs' => ['checkbox', ['variant' => 'cards', 'label' => 'Card', 'description' => 'Text', 'invalid' => true, 'size' => 'xs']],
            'checkbox: card, disabled' => ['checkbox', ['variant' => 'cards', 'label' => 'Card', 'disabled' => true]],
            'checkbox: card without its box' => ['checkbox', ['variant' => 'cards', 'label' => 'Card', 'indicator' => false]],
            'checkbox: card, label and slot' => ['checkbox', ['variant' => 'cards', 'label' => 'Label'], 'Slot text'],
            'checkbox group: default' => ['checkbox.group', ['class' => 'mt-1'], [$box('a', 'A'), $box('b', 'B', ['description' => 'Bee']), $box('c', 'C')]],
            'checkbox group: pills' => ['checkbox.group', ['variant' => 'pills'], [$box('a', 'A'), $box('b', 'B')]],
            'checkbox group: cards' => ['checkbox.group', ['variant' => 'cards'], [$box('a', 'A', ['description' => 'First']), $box('b', 'B')]],
            // The group hands its size, disabled and invalid down, and writes them on its <div> too.
            'checkbox group: size, disabled, invalid for its boxes' => ['checkbox.group', ['size' => 'lg', 'disabled' => true, 'invalid' => true], [$box('a', 'A'), $box('b', 'B', ['disabled' => false])]],
            'checkbox group: cards without their box' => ['checkbox.group', ['variant' => 'cards', 'indicator' => false, 'size' => 'xl'], [$box('a', 'A')]],
            'radio: default' => ['radio.group', ['name' => 'plan'], [$radio('free', 'Free', ['checked' => true]), $radio('pro', 'Pro', ['description' => 'Best value']), $radio('team', 'Team', ['disabled' => true])]],
            'radio: label, error, horizontal' => ['radio.group', ['name' => 'size', 'label' => 'Size', 'error' => 'Pick one', 'direction' => 'horizontal', 'labelClass' => 'text-lg', 'wrapperClass' => 'mt-3', 'class' => 'mt-2', 'data-test' => 'sizes'], [$radio('s', 'S'), $radio('m', 'M')]],
            // Without a name the ids are "{value}-".
            'radio: no name' => ['radio.group', [], [$radio('a', 'A'), $radio('b', 'B')]],
            'radio: segmented' => ['radio.group', ['name' => 'view', 'variant' => 'segmented', 'direction' => 'horizontal'], [$radio('list', 'List', ['icon' => 'bars-3', 'iconClass' => 'size-4']), $radio('grid', 'Grid')]],
            'radio: segmented without the dot' => ['radio.group', ['name' => 'view', 'variant' => 'segmented', 'indicator' => false], [$radio('list', 'List', ['icon' => 'bars-3'])]],
            'radio: cards' => ['radio.group', ['name' => 'plan', 'variant' => 'cards'], [$radio('pro', 'Pro', ['description' => 'All of it', 'icon' => 'bolt', 'iconClass' => 'text-red-500'], 'Extra'), $radio('team', 'Team')]],
            'radio: cards without the circle' => ['radio.group', ['name' => 'plan', 'variant' => 'cards', 'indicator' => false], [$radio('pro', 'Pro', ['description' => 'All of it'])]],
            'radio: pills' => ['radio.group', ['name' => 'tone', 'variant' => 'pills', 'direction' => 'horizontal'], [$radio('warm', 'Warm', ['description' => 'Not drawn']), $radio('cool', 'Cool')]],
            'radio: disabled group' => ['radio.group', ['name' => 'off', 'disabled' => true], [$radio('a', 'A'), $radio('b', 'B', ['disabled' => false])]],
            'radio: grid around the items' => ['radio.group', ['name' => 'grid', 'wrapperClass' => 'grid grid-cols-2 gap-2'], [$radio('a', 'A'), $radio('b', 'B')]],
            // The default items draw no icon.
            'radio: default ignores the icon' => ['radio.group', ['name' => 'v'], [$radio('a', 'A', ['icon' => 'bolt'])]],
            'radio: two checked' => ['radio.group', ['name' => 'two'], [$radio('a', 'A', ['checked' => true]), $radio('b', 'B', ['checked' => true])]],
            'radio: attributes on the items' => ['radio.group', ['name' => 'plan', 'variant' => 'cards'], [$radio('pro', 'Pro', ['class' => 'mt-2', 'id' => 'pro-card', 'data-test' => 'pro']), $radio('team', 'Team')]],
            'switch: default' => ['switch', []],
            'switch: everything' => ['switch', ['name' => 'notify', 'label' => 'Notify me', 'description' => 'By email', 'checked' => true, 'class' => 'mt-2', 'data-test' => 'notify']],
            'switch: left, small, narrow' => ['switch', ['label' => 'Left', 'align' => 'left', 'size' => 'sm', 'maxWidth' => 'max-w-xs']],
            'switch: large, icons and classes' => ['switch', ['label' => 'Icons', 'size' => 'lg', 'iconOn' => 'check', 'iconOff' => 'x-mark', 'switchClass' => 'shadow-inner', 'thumbClass' => 'ring-1', 'onClass' => 'ring-primary-300', 'offClass' => 'ring-neutral-300', 'thumbOnClass' => 'ring-white', 'thumbOffClass' => 'ring-neutral-200']],
            'switch: disabled' => ['switch', ['label' => 'Off', 'disabled' => true]],
            'switch: odd size' => ['switch', ['label' => 'Odd', 'size' => 'huge']],
            'switch: checked, no label' => ['switch', ['checked' => true, 'name' => 'on']],
        ];
        foreach (['xs', 'sm', 'lg', 'xl', 'odd'] as $size) {
            $cases["checkbox: size {$size}"] = ['checkbox', ['label' => "Size {$size}", 'size' => $size]];
        }
        foreach (['xs', 'sm', 'lg'] as $size) {
            $cases["checkbox: pill, size {$size}"] = ['checkbox', ['variant' => 'pills', 'label' => 'Tag', 'size' => $size]];
            $cases["checkbox: card, size {$size}"] = ['checkbox', ['variant' => 'cards', 'label' => 'Card', 'size' => $size]];
        }

        return $cases;
    }

    /** The floating panels: the hover card's parts, the popup, the popover. */
    private static function floating(): array
    {
        $popover = fn (array $props, array $trigger = [], array $overlay = [], string $body = 'Hello') => ['popover', $props, [['popover.trigger', $trigger, 'Open'], ['popover.overlay', $overlay, $body]]];

        $cases = [
            'hover card header: avatar from the title' => ['hover-card.header', ['title' => 'Ada Lovelace']],
            'hover card header: all of it' => ['hover-card.header', ['title' => 'Ada', 'subtitle' => 'Engineer', 'src' => '/ada.png', 'color' => 'teal', 'circle' => true, 'aside' => 'Pro', 'class' => 'mt-2'], 'More'],
            'hover card header: initials, colour' => ['hover-card.header', ['initials' => 'AL', 'color' => 'rose', 'subtitle' => 'Only a subtitle']],
            'hover card header: nothing' => ['hover-card.header', []],
            'hover card stats: default' => ['hover-card.stats', [], 'Stats'],
            'hover card stats: two columns' => ['hover-card.stats', ['columns' => 2], 'Stats'],
            'hover card stats: columns zero' => ['hover-card.stats', ['columns' => 0], 'Stats'],
            'hover card stats: columns as text' => ['hover-card.stats', ['columns' => '4', 'class' => 'mt-1'], 'Stats'],
            'hover card stat: label and value' => ['hover-card.stat', ['label' => 'Leads', 'value' => '3 140']],
            'hover card stat: value from the slot' => ['hover-card.stat', ['label' => 'Won'], '12'],
            'hover card stat: value over the slot' => ['hover-card.stat', ['label' => 'Won', 'value' => 0], '12'],
            'hover card stat: nothing' => ['hover-card.stat', []],
            'hover card footer: default' => ['hover-card.footer', ['class' => 'justify-end'], 'Actions'],
            'hover card: text trigger' => ['hover-card', ['trigger' => 'Ada'], [['hover-card.header', ['title' => 'Ada Lovelace', 'subtitle' => 'Engineer']], ['hover-card.footer', [], 'Actions']]],
            'hover card: on the left, no delay' => ['hover-card', ['trigger' => 'Ada', 'position' => 'left-end', 'delay' => 0, 'closeDelay' => 0], 'Card'],
            'hover card: disabled, no delay' => ['hover-card', ['trigger' => 'Ada', 'disabled' => true, 'delay' => 0], 'Card'],
            'popup: default' => ['popup', [], 'Menu'],
            'popup: autofocus' => ['popup', ['autofocus' => true], 'Menu'],
            'popup: tooltip' => ['popup', ['variant' => 'tooltip'], 'Tip'],
            'popup: class' => ['popup', ['class' => 'w-80'], 'Menu'],
        ];
        foreach (['menu', 'compact', 'odd'] as $variant) {
            $cases["popup: variant {$variant}"] = ['popup', ['variant' => $variant], 'Menu'];
        }
        foreach (['xs', 'sm', 'lg', 'odd'] as $size) {
            $cases["popup: size {$size}"] = ['popup', ['size' => $size], 'Menu'];
        }
        foreach (['right', 'start', 'end', 'center', 'odd'] as $align) {
            $cases["popup: align {$align}"] = ['popup', ['align' => $align], 'Menu'];
        }
        foreach (['top', 'left', 'right', 'odd'] as $side) {
            $cases["popup: side {$side}"] = ['popup', ['side' => $side], 'Menu'];
        }
        $cases += [
            'popover: default' => $popover([]),
            'popover: on hover' => $popover(['onHover' => true]),
            'popover: position, offset, size' => $popover(['position' => 'right-start', 'offset' => 10, 'size' => 'lg']),
            'popover: tooltip' => $popover(['variant' => 'tooltip']),
            'popover: tooltip on hover' => $popover(['variant' => 'tooltip', 'onHover' => true]),
            'popover: the overlay\'s own' => $popover(['position' => 'top'], [], ['position' => 'left-end', 'offset' => 0, 'size' => 'xs', 'variant' => 'menu']),
            'popover: classes' => $popover(['class' => 'ml-2'], ['class' => 'font-bold'], ['class' => 'w-64']),
            'popover: as wide as its trigger' => $popover([], [], ['matchWidth' => true]),
            'popover: odd size and position' => $popover(['position' => 'middle', 'size' => 'odd']),
        ];

        return $cases;
    }

    /** The menus' parts on their own: the dropdown's item, group, separator and submenu, the context menu's. */
    private static function menus(): array
    {
        return [
            'dropdown item: default' => ['dropdown.item', [], 'Rename'],
            'dropdown item: icons, danger, link' => ['dropdown.item', ['icon' => 'pencil', 'iconAfter' => 'arrow-right', 'variant' => 'danger', 'href' => '/x'], 'Rename'],
            'dropdown item: disabled button' => ['dropdown.item', ['as' => 'button', 'disabled' => true], 'Rename'],
            'dropdown item: a button of its own type' => ['dropdown.item', ['as' => 'button', 'type' => 'submit', 'class' => 'font-bold'], 'Save'],
            'dropdown item: a form' => ['dropdown.item', ['as' => 'form', 'action' => '/logout', 'method' => 'POST'], 'Log out'],
            'dropdown item: a link with no address' => ['dropdown.item', ['as' => 'a'], 'Home'],
            'dropdown item: no text' => ['dropdown.item', ['icon' => 'pencil']],
            'dropdown item: shortcut' => ['dropdown.item', ['shortcut' => 'R'], 'Rename'],
            'dropdown group: label' => ['dropdown.group', ['label' => 'More', 'class' => 'mt-1'], 'Items'],
            'dropdown group: no label' => ['dropdown.group', [], 'Items'],
            'dropdown separator: default' => ['dropdown.separator', ['class' => 'opacity-50']],
            'dropdown submenu: default' => ['dropdown.submenu', ['label' => 'Move'], 'Inbox'],
            'dropdown submenu: icon, disabled, position, class' => ['dropdown.submenu', ['label' => 'Move', 'icon' => 'folder', 'disabled' => true, 'position' => 'left-end', 'class' => 'font-bold', 'id' => 'dropped'], 'Inbox'],
            'dropdown submenu: odd position' => ['dropdown.submenu', ['label' => 'Move', 'position' => 'up'], 'Inbox'],
            'dropdown submenu: side only' => ['dropdown.submenu', ['label' => 'Move', 'position' => 'left'], 'Inbox'],
            'context menu item: default' => ['context-menu.item', ['label' => 'Rename']],
            'context menu item: icon, shortcut, primary' => ['context-menu.item', ['label' => 'Rename', 'icon' => 'pencil', 'shortcut' => 'F2', 'variant' => 'primary', 'class' => 'font-bold']],
            'context menu item: slot icon, danger' => ['context-menu.item', ['label' => 'Delete', 'variant' => 'danger'], '!'],
            'context menu item: disabled' => ['context-menu.item', ['label' => 'Delete', 'disabled' => true]],
            'context menu item: a link' => ['context-menu.item', ['label' => 'Open', 'icon' => 'pencil', 'href' => '/files/1?a=1&b=2', 'target' => '_blank']],
            'context menu item: a disabled link' => ['context-menu.item', ['label' => 'Open', 'href' => '/files/1', 'disabled' => true]],
            'context menu item: odd variant, no label' => ['context-menu.item', ['variant' => 'odd']],
            'context menu group: default' => ['context-menu.group', ['label' => 'File', 'class' => 'mt-1']],
            'context menu separator: default' => ['context-menu.separator', ['class' => 'opacity-50']],
        ];
    }

    private static function tooltips(): array
    {
        $cases = [
            'tooltip: default' => ['tooltip', ['content' => 'Run'], 'Go'],
            'tooltip: nothing to show' => ['tooltip', [], 'Go'],
            'tooltip: keys' => ['tooltip', ['content' => 'Search', 'kbd' => '⌘ K'], 'Go'],
            'tooltip: keys only, as a list' => ['tooltip', ['kbd' => ['Ctrl', '', 'S']], 'Go'],
            'tooltip: blank keys' => ['tooltip', ['content' => 'Run', 'kbd' => '  '], 'Go'],
            'tooltip: arrow' => ['tooltip', ['content' => 'Run', 'arrow' => true], 'Go'],
            'tooltip: arrow as text' => ['tooltip', ['content' => 'Run', 'arrow' => 'true'], 'Go'],
            'tooltip: arrow off' => ['tooltip', ['content' => 'Run', 'arrow' => false], 'Go'],
            'tooltip: light' => ['tooltip', ['content' => 'Run', 'variant' => 'light'], 'Go'],
            'tooltip: odd variant' => ['tooltip', ['content' => 'Run', 'variant' => 'odd'], 'Go'],
            'tooltip: offset and delay' => ['tooltip', ['content' => 'Run', 'offset' => 12, 'delay' => 0], 'Go'],
            'tooltip: long delay' => ['tooltip', ['content' => 'Run', 'delay' => 1500], 'Go'],
            'tooltip: offset as text, negative delay' => ['tooltip', ['content' => 'Run', 'offset' => '4', 'delay' => -5], 'Go'],
            'tooltip: disabled' => ['tooltip', ['content' => 'Run', 'disabled' => true], 'Go'],
            'tooltip: overflow' => ['tooltip', ['content' => 'A long label', 'overflow' => true], 'Go'],
            'tooltip: text to escape' => ['tooltip', ['content' => '<b>R&D</b>'], 'Go'],
            'tooltip: class' => ['tooltip', ['content' => 'Run', 'class' => 'ml-2'], 'Go'],
        ];
        foreach (['top', 'bottom', 'left', 'right', 'top-start', 'bottom-end', 'left-start', 'right-end', 'middle', 'top-center'] as $position) {
            $cases["tooltip: {$position}"] = ['tooltip', ['content' => 'Run', 'position' => $position], 'Go'];
        }
        foreach (['none', 'sm', 'xl', 'full'] as $rounded) {
            $cases["tooltip: rounded {$rounded}"] = ['tooltip', ['content' => 'Run', 'rounded' => $rounded], 'Go'];
        }

        return $cases;
    }

    /** Breadcrumb trails, their items given as child components: [component, props, slot]. */
    private static function trails(): array
    {
        $item = fn (?string $href, ?string $text, array $props = []) => ['breadcrumbs.item', array_filter(['href' => $href], fn ($v) => $v !== null) + $props, $text];
        $three = [$item('/', 'Home', ['icon' => 'home']), $item('/docs', 'Docs'), $item(null, 'Page')];
        $five = [$item('/', 'A'), $item('/b', 'B'), $item(null, 'C'), $item('/d', 'D'), $item(null, 'E')];
        $seven = array_map(fn ($n) => $item($n < 7 ? "/{$n}" : null, "Level {$n}"), range(1, 7));
        $trail = fn (array $props, array $items) => ['breadcrumbs', $props, $items];

        $cases = [
            'breadcrumbs: default' => $trail([], $three),
            'breadcrumbs: no badge' => $trail([], [$item('/', 'Home', ['badge' => null]), $item(null, 'Page', ['badge' => 3])]),
            'breadcrumbs: not responsive' => $trail(['responsive' => false], $three),
            'breadcrumbs: not responsive, folded' => $trail(['responsive' => false, 'maxItems' => 3], $five),
            'breadcrumbs: no link back' => $trail([], [$item(null, 'A'), $item(null, 'B')]),
            'breadcrumbs: seven levels' => $trail([], $seven),
            'breadcrumbs: one item' => $trail([], [$item(null, 'Only')]),
            'breadcrumbs: no items' => $trail(['label' => 'Empty'], []),
            'breadcrumbs: label' => $trail(['label' => 'You are here'], $three),
            'breadcrumbs: tinted' => $trail(['tinted' => true, 'color' => 'primary', 'variant' => 'pills'], $three),
            'breadcrumbs: max items folds the middle' => $trail(['maxItems' => 3], $five),
            'breadcrumbs: max items, nothing to fold' => $trail(['maxItems' => 5], $five),
            'breadcrumbs: max items four' => $trail(['maxItems' => 4], $five),
            'breadcrumbs: max items zero' => $trail(['maxItems' => 0], $five),
            'breadcrumbs: max items as text' => $trail(['maxItems' => '3'], $five),
            'breadcrumbs: max items not a number' => $trail(['maxItems' => 'abc'], $five),
            'breadcrumbs: none before, one after' => $trail(['maxItems' => 3, 'itemsBefore' => 0, 'itemsAfter' => 1], $seven),
            'breadcrumbs: two before, three after' => $trail(['maxItems' => 4, 'itemsBefore' => 2, 'itemsAfter' => 3], $seven),
            'breadcrumbs: after below one' => $trail(['maxItems' => 3, 'itemsAfter' => 0, 'itemsBefore' => -2], $seven),
            'breadcrumbs: a middle that does not fold' => $trail(['itemsBefore' => 3, 'itemsAfter' => 3], $five),
            'breadcrumbs: labels to escape, folded' => $trail(['maxItems' => 3, 'truncate' => true], [$item('/', 'A'), $item('/b', 'R&D <b>'), $item(null, 'Q&A'), $item('/d', 'Tom & Jerry'), $item(null, 'E')]),
            'breadcrumbs: truncate' => $trail(['truncate' => true], $three),
            'breadcrumbs: truncate width' => $trail(['truncate' => '8rem', 'responsive' => false], $three),
            'breadcrumbs: truncate off' => $trail(['truncate' => false], $three),
            'breadcrumbs: current in the middle' => $trail([], [$item('/', 'Home'), $item('/docs', 'Docs', ['current' => true]), $item('/docs/a', 'Page')]),
            'breadcrumbs: current false on the last' => $trail([], [$item('/', 'Home'), $item(null, 'Page', ['current' => false])]),
            'breadcrumbs: an item\'s own separator' => $trail([], [$item('/', 'Home', ['separator' => 'slash']), $item('/docs', 'Docs', ['separator' => 'arrow-right']), $item(null, 'Page')]),
            'breadcrumbs: avatars, dots, badges' => $trail(['responsive' => false], [
                $item('/', 'Acme', ['initials' => 'AC', 'color' => 'blue']),
                $item('/p', 'People', ['src' => '/a.png']),
                $item('/t', 'Team', ['initials' => 'TM']),
                $item('/s', 'Status', ['dot' => 'green', 'badge' => 'Pro', 'badgeColor' => 'success']),
                $item(null, 'Page', ['dot' => '#ff0000', 'badge' => '3']),
            ]),
            'breadcrumbs: labels, links and classes' => $trail(['responsive' => false], [
                $item('/a?x=1&y=2', 'R&D <team>', ['class' => 'font-bold']),
                $item('/b', 'Shown', ['label' => 'Named']),
                $item('/c', null, ['label' => 'No slot', 'icon' => 'folder', 'iconVariant' => 'outline']),
                $item(null, '  Spaced   out  '),
            ]),
            'breadcrumbs: options as names' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => ['Acme', 'Beta']]), $item(null, 'Page')]),
            'breadcrumbs: options as links' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => ['/a' => 'Acme', '/b' => 'Beta']]), $item(null, 'Page')]),
            'breadcrumbs: options in full' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => [
                ['label' => 'Acme', 'href' => '/a', 'initials' => 'AC', 'color' => 'blue', 'meta' => 'Pro'],
                ['label' => 'Beta', 'href' => '/b', 'dot' => 'green', 'active' => true],
                ['label' => 'Gamma', 'icon' => 'folder'],
                ['href' => '/x'],
            ]]), $item(null, 'Page')]),
            'breadcrumbs: many options search' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta']]), $item(null, 'Page')]),
            'breadcrumbs: many options, no search' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'], 'searchable' => false]), $item(null, 'Page')]),
            'breadcrumbs: few options, search' => $trail(['responsive' => false], [$item('/', 'Acme', ['options' => ['Acme', 'Beta'], 'searchable' => true]), $item(null, 'Page')]),
            'breadcrumbs: options and truncate' => $trail(['truncate' => true], [$item('/', 'Acme', ['options' => ['Acme', 'Beta']]), $item('/p', 'Project'), $item(null, 'Page')]),
        ];
        foreach (['default', 'ghost', 'pills', 'steps', 'contained', 'underline', 'odd'] as $variant) {
            $cases["breadcrumbs: variant {$variant}"] = $trail(['variant' => $variant], $three);
        }
        foreach (['chevron', 'slash', 'dot', 'arrow', 'pipe', 'arrow-right'] as $separator) {
            $cases["breadcrumbs: separator {$separator}"] = $trail(['separator' => $separator], $three);
        }
        $cases['breadcrumbs: icon separator, folded'] = $trail(['separator' => 'arrow-right', 'maxItems' => 3], $five);
        foreach (['sm', 'md', 'lg', 'odd'] as $size) {
            $cases["breadcrumbs: size {$size}"] = $trail(['size' => $size], $three);
        }
        foreach (['neutral', 'foreground', 'fg', 'primary', 'blue', '#ff0000'] as $color) {
            $cases["breadcrumbs: colour {$color}"] = $trail(['color' => $color], $three);
        }
        foreach (['none', 'xl', 'full'] as $rounded) {
            $cases["breadcrumbs: rounded {$rounded}"] = $trail(['rounded' => $rounded], $three);
        }

        return $cases;
    }

    /** The data views: bars, sparkline, file diff, image generation, contribution graph. */
    private static function charts(): array
    {
        $cases = [
            'bars: default' => ['bars', ['data' => [3, 5, 2]]],
            'bars: empty' => ['bars', ['data' => []]],
            'bars: values and labels' => ['bars', ['data' => [3, ['value' => 2.5, 'label' => 'Tue'], [1234.56, 'Big'], ['value' => -1, 'label' => 'Neg'], 'x', '7.25', ['label' => 'None']], 'showValues' => true, 'showLabels' => true]],
            'bars: label with an ampersand' => ['bars', ['data' => [['value' => 2, 'label' => 'R&D']], 'showLabels' => true]],
            'bars: max and min' => ['bars', ['data' => [5, 10, 15], 'min' => 5, 'max' => 20]],
            'bars: all at or below one' => ['bars', ['data' => [0.25, 0.5, 1]]],
            'bars: max below min' => ['bars', ['data' => [1, 2], 'min' => 5, 'max' => 2]],
            'bars: height' => ['bars', ['data' => [1, 2], 'height' => '4rem']],
            'bars: item colours' => ['bars', ['data' => [['value' => 1, 'color' => 'danger'], ['value' => 2, 'color' => 'odd'], ['value' => 3, 'color' => 'fg']], 'variant' => 'soft']],
        ];
        foreach (['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'fg', 'odd'] as $color) {
            $cases["bars: {$color}"] = ['bars', ['data' => [1, 2], 'color' => $color]];
            $cases["bars: {$color}, soft"] = ['bars', ['data' => [1, 2], 'color' => $color, 'variant' => 'soft']];
            $cases["sparkline: {$color}"] = ['sparkline', ['data' => [1, 3, 2], 'color' => $color, 'showDots' => true]];
        }
        foreach (['none', 'xs', 'sm', 'md', 'lg', 'odd'] as $gap) {
            $cases["bars: gap {$gap}"] = ['bars', ['data' => [1, 2], 'gap' => $gap]];
        }
        foreach (['none', 'sm', 'md', 'lg', 'full', 'odd'] as $rounded) {
            $cases["bars: rounded {$rounded}"] = ['bars', ['data' => [1, 2], 'rounded' => $rounded]];
        }

        $cases += [
            'sparkline: default' => ['sparkline', ['data' => [1, 2.125, 3, 0.375]]],
            'sparkline: a class that hides it' => ['sparkline', ['data' => [1, 2], 'class' => 'hidden sm:block']],
            'sparkline: linear' => ['sparkline', ['data' => [4, 1, 3, 2, 5], 'curve' => 'linear']],
            'sparkline: one value' => ['sparkline', ['data' => [5]]],
            'sparkline: empty' => ['sparkline', ['data' => []]],
            'sparkline: not numbers left out' => ['sparkline', ['data' => [1, 'x', null, '4', 2]]],
            'sparkline: flat' => ['sparkline', ['data' => [2, 2, 2], 'showDots' => true]],
            'sparkline: min and max' => ['sparkline', ['data' => [3, 7], 'min' => 0, 'max' => 10]],
            'sparkline: no fill' => ['sparkline', ['data' => [1, 2], 'fill' => false]],
            'sparkline: size and stroke' => ['sparkline', ['data' => [0.1, 0.7, 0.3], 'width' => 200, 'height' => 48, 'strokeWidth' => 2.5, 'dotRadius' => 3, 'showDots' => true]],
            'sparkline: stroke as text' => ['sparkline', ['data' => [1, 2], 'strokeWidth' => '3']],
            'sparkline: tiny' => ['sparkline', ['data' => [1, 2], 'width' => 1, 'height' => 0]],
            'sparkline: half way values' => ['sparkline', ['data' => [0, 1, 0.5, 0.25], 'width' => 7, 'height' => 7, 'strokeWidth' => 0.5, 'dotRadius' => 0.5, 'showDots' => true]],

            'file diff: rows' => ['file-diff', ['file' => 'src/app.ts', 'rows' => [
                ['old' => 1, 'cur' => 1, 'type' => 'ctx', 'text' => 'import x from \'x\';'],
                ['old' => 2, 'type' => 'del', 'text' => 'const a = 1;'],
                ['cur' => 2, 'type' => 'add', 'text' => 'const a = 2;'],
                ['old' => 3, 'new' => 3, 'text' => '<b>&amp;</b>'],
                ['old' => 4, 'cur' => 4, 'type' => null, 'text' => 'untyped'],
                ['old' => 5, 'text' => '   '],
                ['old' => 6, 'text' => 12.5],
            ]]],
            'file diff: no rows' => ['file-diff', []],
            'file diff: no file name' => ['file-diff', ['rows' => [['type' => 'add', 'text' => 'x']]]],
        ];

        foreach (['square', 'portrait', 'landscape', 'odd'] as $aspect) {
            $cases["image generation: {$aspect}"] = ['image-generation', ['aspect' => $aspect, 'prompt' => 'A red fox in snow']];
        }
        $cases += [
            'image generation: default' => ['image-generation', []],
            'image generation: done' => ['image-generation', ['status' => 'done', 'src' => '/fox.png', 'prompt' => 'A fox']],
            'image generation: an image is done' => ['image-generation', ['src' => '/fox.png']],
            'image generation: done, no image' => ['image-generation', ['status' => 'done']],
            'image generation: label, alt, resolution' => ['image-generation', ['label' => 'Painting', 'alt' => 'Fox', 'resolution' => '512 × 512', 'aspect' => 'landscape']],
        ];

        $year = ['2024-01-05' => 3, '2024-02-01' => 12, '2024-02-29' => 1, '2024-03-10' => 6, '2023-12-31' => 9, '2023-11-30' => 2, '2024-03-16' => 50];
        $cases += [
            'contribution graph: a quarter' => ['contribution-graph', ['data' => $year, 'from' => '2023-12-15', 'to' => '2024-03-15']],
            'contribution graph: a year to a day' => ['contribution-graph', ['data' => $year, 'to' => '2024-03-15']],
            'contribution graph: a year from a leap day' => ['contribution-graph', ['to' => '2024-02-29', 'showTotal' => false, 'showLegend' => false]],
            'contribution graph: a list of days' => ['contribution-graph', ['data' => [['date' => '2024-01-02', 'count' => 4], ['date' => '2024-01-03'], ['count' => 9], ['date' => '2024-01-04 10:30:00', 'count' => '2']], 'from' => '2024-01-01', 'to' => '2024-01-20']],
            'contribution graph: thresholds' => ['contribution-graph', ['data' => ['2024-01-02' => 1, '2024-01-03' => 2, '2024-01-04' => 5, '2024-01-05' => 20], 'from' => '2024-01-01', 'to' => '2024-01-06', 'thresholds' => [2, 5, 10, 20]]],
            'contribution graph: big counts' => ['contribution-graph', ['data' => ['2024-01-02' => 1234, '2024-01-03' => 1000000], 'from' => '2024-01-01', 'to' => '2024-01-06']],
            'contribution graph: heading, nothing else' => ['contribution-graph', ['from' => '2024-01-01', 'to' => '2024-01-31', 'heading' => 'Activity', 'showMonths' => false, 'showWeekdays' => false, 'showLegend' => false]],
            'contribution graph: one day' => ['contribution-graph', ['data' => ['2024-01-03' => 1], 'from' => '2024-01-03', 'to' => '2024-01-03']],
            'contribution graph: months mid week' => ['contribution-graph', ['from' => '2024-04-28', 'to' => '2024-07-10']],
        ];
        foreach (['green', 'emerald', 'primary', 'odd'] as $color) {
            $cases["contribution graph: {$color}"] = ['contribution-graph', ['data' => ['2024-01-02' => 1, '2024-01-03' => 3, '2024-01-04' => 6, '2024-01-05' => 10], 'from' => '2024-01-01', 'to' => '2024-01-06', 'color' => $color]];
        }
        foreach (['sm', 'md', 'lg', 'odd'] as $size) {
            $cases["contribution graph: size {$size}"] = ['contribution-graph', ['from' => '2024-01-01', 'to' => '2024-01-13', 'size' => $size]];
        }
        foreach (['none', 'sm', 'lg', 'full'] as $rounded) {
            $cases["contribution graph: rounded {$rounded}"] = ['contribution-graph', ['from' => '2024-01-01', 'to' => '2024-01-06', 'rounded' => $rounded]];
        }

        return $cases + self::aiWidgets() + self::dataWidgets() + self::numberFields() + self::timeDials() + self::ruleBuilders() + self::dateReels() + self::mentionInputs() + self::themeSwitchers() + self::orbs() + self::preloaders() + self::signaturePads() + self::composers() + self::imageGalleries() + self::colorPickers() + self::phoneInputs() + self::autocompletes() + self::tagsInputs() + self::timePickers() + self::simpleTables() + self::calendars() + self::datePickers() + self::recurrences() + self::selects() + self::commands() + self::flows() + self::managers() + self::editors() + self::dropzones() + self::fileManagers() + self::eventCalendars() + self::timeGrids() + self::kanbans() + self::wizards() + self::filterBars() + self::emojiPickers();
    }

    /** The AI widgets: thinking state, web search, to-do list. */
    private static function aiWidgets(): array
    {
        $steps = ['Reading the question', 'Looking at the views', 'Writing the answer'];
        $cases = [
            'thinking state: default' => ['thinking-state', []],
            'thinking state: label, still' => ['thinking-state', ['label' => 'Reasoning', 'animate' => false]],
            'thinking state: a slot' => ['thinking-state', ['class' => 'text-primary-600', 'id' => 'busy'], 'Working on it'],
        ];
        foreach (['xs', 'sm', 'md', 'lg', 'xl', 'odd'] as $size) {
            $cases["thinking state: size {$size}"] = ['thinking-state', ['size' => $size]];
        }
        $cases += [
            'thinking state: reasoning, two shown' => ['thinking-state', ['reasoning' => $steps, 'revealed' => 2]],
            'thinking state: reasoning, none shown yet' => ['thinking-state', ['reasoning' => $steps, 'revealed' => 0, 'thinkingLabel' => 'Pondering', 'size' => 'lg']],
            'thinking state: reasoning, done' => ['thinking-state', ['reasoning' => $steps, 'done' => true, 'duration' => 4]],
            'thinking state: reasoning, done and open' => ['thinking-state', ['reasoning' => $steps, 'done' => true, 'open' => true, 'maxHeight' => 40]],
            'thinking state: reasoning, playing' => ['thinking-state', ['reasoning' => $steps, 'autoPlay' => true, 'delays' => [200, 200, 200], 'maxHeight' => 50]],
            'thinking state: reasoning, playing with fewer delays' => ['thinking-state', ['reasoning' => $steps, 'autoPlay' => true, 'delays' => [200]]],
            'thinking state: reasoning, given whole' => ['thinking-state', ['reasoning' => $steps]],
            'thinking state: reasoning, its labels' => ['thinking-state', ['reasoning' => $steps, 'label' => 'Reasoning', 'thoughtFor' => 'Took {seconds} s', 'done' => true, 'delays' => [1200, 2600], 'size' => 'xs', 'animate' => false, 'class' => 'mt-2', 'id' => 'why']],
            'thinking state: reasoning, the label while thinking' => ['thinking-state', ['reasoning' => $steps, 'label' => 'Reasoning', 'revealed' => 1, 'animate' => false]],
            'thinking state: reasoning with gaps, more shown than there are' => ['thinking-state', ['reasoning' => ['One', '', 'Two', '  '], 'revealed' => 5]],
            'thinking state: a zero for a step' => ['thinking-state', ['reasoning' => ['One', 0], 'revealed' => 2]],
            'thinking state: blank reasoning' => ['thinking-state', ['reasoning' => ['', '  '], 'label' => 'Idle']],
            'web search: default' => ['web-search', []],
            'web search: a query, sources in each state' => ['web-search', ['query' => 'neura kit', 'sources' => [['title' => 'Neura', 'url' => 'neura.dev', 'state' => 'done'], ['title' => 'Docs', 'url' => 'https://docs.neura.dev', 'state' => 'loading'], ['title' => 'Blog', 'state' => 'pending']]]],
            'web search: every source done' => ['web-search', ['query' => 'alpine', 'sources' => [['title' => 'Alpine', 'url' => 'alpinejs.dev', 'state' => 'done'], ['title' => 'Docs', 'url' => 'alpinejs.dev/start', 'state' => 'done']]]],
            'web search: done, closed' => ['web-search', ['done' => true, 'open' => false, 'sources' => [['title' => 'One', 'url' => 'one.dev'], ['title' => 'Two', 'url' => 'two.dev']]]],
            'web search: playing' => ['web-search', ['query' => 'tailwind', 'autoPlay' => true, 'sources' => [['title' => 'Tailwind', 'url' => 'tailwindcss.com', 'discover' => 150, 'finish' => 650], ['title' => 'Docs', 'url' => 'tailwindcss.com/docs', 'discover' => 400, 'finish' => 900]]]],
            'web search: playing in a loop' => ['web-search', ['autoPlay' => true, 'loop' => true, 'sources' => [['title' => 'Loop', 'url' => 'loop.dev', 'discover' => 50, 'finish' => 100]]]],
            'web search: playing, its own pace' => ['web-search', ['autoPlay' => true, 'sources' => [['title' => 'One'], ['title' => 'Two', 'url' => 'two.dev', 'state' => 'done']]]],
            'web search: labels, odd sources, class' => ['web-search', ['searchingLabel' => 'Looking up', 'emptyText' => 'Nothing', 'class' => 'mt-2', 'id' => 'search', 'sources' => [['title' => 'Odd', 'state' => 'odd'], ['url' => 'untitled.dev'], ['title' => 'Kept', 'url' => 'https://kept.dev', 'state' => 'done']]]],
            'web search: nothing found, its text' => ['web-search', ['query' => 'nothing', 'emptyText' => 'Nothing yet', 'searchingLabel' => 'Hunting']],
            'web search: two sources at one address' => ['web-search', ['sources' => [['title' => 'First', 'url' => 'same.dev'], ['title' => 'Second', 'url' => 'same.dev']]]],
            'todo list: default' => ['todo-list', []],
            'todo list: labels only' => ['todo-list', ['items' => ['Parse the request', 'Draft the view', 'Wire it up']]],
            'todo list: labels, one current' => ['todo-list', ['items' => ['Parse the request', 'Draft the view', 'Wire it up'], 'current' => 1]],
            'todo list: statuses' => ['todo-list', ['items' => [['label' => 'Parse the request', 'status' => 'done'], ['label' => 'Draft the view', 'status' => 'active'], ['label' => 'Wire it up', 'status' => 'pending']]]],
            'todo list: every status done' => ['todo-list', ['done' => true, 'items' => [['label' => 'Parse', 'status' => 'done'], ['label' => 'Draft', 'status' => 'done']]]],
            'todo list: labels, done' => ['todo-list', ['done' => true, 'items' => ['Parse', 'Draft']]],
            'todo list: labels, playing' => ['todo-list', ['autoPlay' => true, 'startDelay' => 100, 'stepMs' => 300, 'items' => ['Parse', 'Draft', 'Wire']]],
            'todo list: title, collapsed, odd items, class' => ['todo-list', ['title' => 'Plan', 'collapsed' => true, 'class' => 'mt-2', 'id' => 'plan', 'items' => ['First', ['label' => ''], ['label' => 'Odd', 'status' => 'odd'], ['status' => 'done'], ['label' => 'Last', 'status' => 'done']]]],
            'todo list: current past the end' => ['todo-list', ['current' => 5, 'items' => ['Parse', 'Draft']]],
            'todo list: current at the start' => ['todo-list', ['current' => 0, 'items' => ['Parse', 'Draft']]],
            'todo list: statuses and a current' => ['todo-list', ['current' => 0, 'items' => [['label' => 'Parse', 'status' => 'done'], ['label' => 'Draft']]]],
            // What a playing list shows, given as data: the view's own never plays.
            'todo list: labels, the first current' => ['todo-list', ['current' => 0, 'items' => ['Parse', 'Draft', 'Wire']]],
            'todo list: labels, every one past' => ['todo-list', ['current' => 3, 'items' => ['Parse', 'Draft', 'Wire']]],
        ];

        return $cases;
    }

    /** The data widgets: JSON viewer, activity rings. */
    private static function dataWidgets(): array
    {
        $user = ['name' => 'Ada Lovelace', 'age' => 36, 'admin' => true, 'manager' => null, 'tags' => ['math', 'engines'], 'address' => ['city' => 'London', 'zip' => 'W1']];

        return [
            'json viewer: default' => ['json-viewer', []],
            'json viewer: an object' => ['json-viewer', ['data' => $user]],
            'json viewer: two levels open' => ['json-viewer', ['data' => ['user' => $user, 'count' => 2], 'defaultExpandDepth' => 2]],
            'json viewer: all shut' => ['json-viewer', ['data' => $user, 'defaultExpandDepth' => 0]],
            'json viewer: every level open' => ['json-viewer', ['data' => ['user' => $user], 'defaultExpandDepth' => 9]],
            'json viewer: a list in pages of three' => ['json-viewer', ['data' => ['list' => range(1, 8), 'more' => [['id' => 1], ['id' => 2]]], 'pageSize' => 3, 'defaultExpandDepth' => 2]],
            'json viewer: text that is not JSON' => ['json-viewer', ['data' => 'hello world']],
            'json viewer: JSON text' => ['json-viewer', ['data' => '[{}, [], 1]']],
            'json viewer: a key with a dot' => ['json-viewer', ['data' => ['empty' => [], 'a.b' => 'dotted', 'a' => ['b' => 'nested']], 'defaultExpandDepth' => 2]],
            'json viewer: a number' => ['json-viewer', ['data' => 42.5]],
            'json viewer: a list at the top' => ['json-viewer', ['data' => ['one', 2, false, null]]],
            'json viewer: a long string' => ['json-viewer', ['data' => ['text' => str_repeat('abcdefghij', 5).'needle', 'short' => 'ok', 'one' => ['x']], 'defaultExpandDepth' => 2]],
            'json viewer: no search, no copy, no path' => ['json-viewer', ['data' => $user, 'searchable' => false, 'copyable' => false, 'showPath' => false]],
            'json viewer: its label, height, root name, class' => ['json-viewer', ['data' => $user, 'label' => 'Payload', 'maxHeight' => 200, 'rootName' => 'payload', 'class' => 'mt-2', 'id' => 'payload']],
            'json viewer: odd settings' => ['json-viewer', ['data' => ['a' => [1, 2]], 'pageSize' => 0, 'maxHeight' => 50, 'defaultExpandDepth' => -2, 'rootName' => '', 'searchable' => 'false', 'copyable' => 'no', 'showPath' => '0']],
            'json viewer: text settings' => ['json-viewer', ['data' => ['a' => 1], 'pageSize' => '2', 'maxHeight' => '300', 'defaultExpandDepth' => '1', 'searchable' => 'true', 'label' => '']],
        ] + self::rings() + self::trees();
    }

    /** The number field: its digits and its bound attributes are Alpine's, in the live states (form-states.test.ts). */
    private static function numberFields(): array
    {
        return [
            'number field: default' => ['number-field', []],
            'number field: guests' => ['number-field', ['label' => 'Guests', 'value' => 2, 'min' => 1, 'max' => 5, 'suffixOne' => ' guest', 'suffixMany' => ' guests', 'description' => 'Up to five', 'name' => 'guests']],
            'number field: a price' => ['number-field', ['label' => 'Price', 'value' => 9.5, 'step' => 0.25, 'prefix' => '$', 'max' => 20, 'scrub' => true]],
            'number field: a step written 1.50' => ['number-field', ['label' => 'Odd', 'value' => '3', 'step' => '1.50']],
            'number field: two decimals' => ['number-field', ['label' => 'Rate', 'value' => '7.256', 'decimals' => 2, 'max' => 9.99]],
            'number field: below zero' => ['number-field', ['label' => 'Temp', 'value' => -3, 'min' => -10, 'max' => 10, 'largeStep' => 5, 'suffix' => '°']],
            'number field: above its max' => ['number-field', ['label' => 'Over', 'value' => 10, 'max' => 5]],
            'number field: disabled' => ['number-field', ['label' => 'Off', 'value' => 4, 'disabled' => true]],
            'number field: one below' => ['number-field', ['label' => 'Score', 'value' => -1, 'min' => -5, 'max' => 5, 'suffixOne' => ' point', 'suffixMany' => ' points']],
            'number field: no hint' => ['number-field', ['label' => 'Quiet', 'value' => 1, 'max' => 1, 'limitHint' => 'no']],
            'number field: danger solid, large, full' => ['number-field', ['label' => 'Look', 'value' => 12, 'variant' => 'danger-solid', 'size' => 'lg', 'rounded' => 'full', 'shadow' => 'lg']],
            'number field: danger solid, no colour' => ['number-field', ['label' => 'Split', 'value' => 3, 'variant' => 'danger-solid', 'color' => '']],
            'number field: soft, neutral' => ['number-field', ['label' => 'Calm', 'value' => 1, 'variant' => 'soft', 'color' => 'neutral', 'size' => 'xs']],
            'number field: odd look' => ['number-field', ['label' => 'Odd look', 'value' => 1, 'variant' => 'neon', 'size' => 'huge', 'color' => 'Bad Color!']],
            'number field: its id and class' => ['number-field', ['label' => 'Qty', 'value' => 1, 'id' => 'qty', 'class' => 'max-w-xs', 'data-test' => 'qty', 'color' => 'success']],
        ];
    }

    /** The rule builder: its rows are Alpine's (x-for), drawn in the live states (rule-states.test.ts). */
    private static function ruleBuilders(): array
    {
        $fields = [
            ['key' => 'status', 'label' => 'Status', 'type' => 'select', 'options' => [['value' => 'open', 'label' => 'Open'], ['value' => 'closed', 'label' => 'Closed'], ['value' => 'pending', 'label' => 'Pending']]],
            ['key' => 'tags', 'label' => 'Tags', 'type' => 'multiselect', 'options' => [['value' => 'bug', 'label' => 'Bug'], ['value' => 'feature', 'label' => 'Feature'], ['value' => 'docs', 'label' => 'Docs']]],
            ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'placeholder' => 'Some words'],
            ['key' => 'votes', 'label' => 'Votes', 'type' => 'number'],
            ['key' => 'due', 'label' => 'Due', 'type' => 'date'],
        ];
        $actions = [
            ['key' => 'notify', 'label' => 'Notify', 'params' => [
                ['key' => 'channel', 'label' => 'Channel', 'type' => 'select', 'options' => [['value' => 'email', 'label' => 'Email'], ['value' => 'slack', 'label' => 'Slack']]],
                ['key' => 'note', 'label' => 'Note', 'type' => 'text', 'placeholder' => 'A note'],
            ]],
            ['key' => 'assign', 'label' => 'Assign', 'params' => [['key' => 'to', 'type' => 'text']]],
            ['key' => 'close', 'label' => 'Close'],
        ];
        $rule = fn (string $id, string $field, string $operator, array $values, bool $locked = false) => ['id' => $id, 'kind' => 'rule', 'field' => $field, 'operator' => $operator, 'values' => $values] + ($locked ? ['locked' => true] : []);
        $group = fn (string $id, string $combinator, array $children, bool $locked = false) => ['id' => $id, 'kind' => 'group', 'combinator' => $combinator, 'children' => $children] + ($locked ? ['locked' => true] : []);
        $value = [
            'when' => $group('group-root', 'and', [
                $rule('rule-1', 'status', 'is', ['open']),
                $rule('rule-2', 'tags', 'is_any_of', ['bug', 'docs']),
                $group('group-1', 'or', [$rule('rule-3', 'title', 'contains', ['crash']), $rule('rule-4', 'votes', 'greater_than', ['10'])]),
                $rule('rule-5', 'due', 'empty', []),
            ]),
            'then' => [
                'ifTrue' => [['id' => 'act-1', 'type' => 'notify', 'params' => ['channel' => 'slack', 'note' => 'Look']], ['id' => 'act-2', 'type' => 'close', 'params' => []]],
                'ifFalse' => [['id' => 'act-3', 'type' => 'assign', 'params' => ['to' => 'ana']]],
            ],
        ];
        $two = ['when' => $group('group-root', 'and', [$rule('rule-1', 'status', 'is', ['open']), $rule('rule-2', 'title', 'contains', ['a'])]), 'then' => ['ifTrue' => [], 'ifFalse' => []]];
        $deep = ['when' => $group('group-root', 'and', [
            $rule('rule-1', 'title', 'contains', ['a']),
            $group('group-1', 'or', [$rule('rule-2', 'title', 'contains', ['b']), $group('group-2', 'and', [$rule('rule-3', 'title', 'contains', ['c']), $rule('rule-5', 'title', 'contains', ['e']), $group('group-3', 'or', [$rule('rule-4', 'title', 'contains', ['d'])])])]),
        ]), 'then' => ['ifTrue' => [], 'ifFalse' => []]];
        $lists = [
            ['key' => 'name', 'type' => 'text', 'operators' => ['is_any_of', 'is_not_any_of', 'contains'], 'placeholder' => 'Names'],
            ['key' => 'score', 'type' => 'number', 'operators' => ['is_any_of', 'is', 'empty']],
        ];

        return [
            'rule builder: default' => ['rule-builder', ['fields' => $fields, 'actions' => $actions]],
            'rule builder: rules, a group, actions' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value]],
            'rule builder: locked' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => ['when' => $group('group-root', 'and', [
                $rule('rule-1', 'status', 'is', ['open'], true),
                $rule('rule-2', 'tags', 'includes_all', ['bug', 'feature'], true),
                $group('group-1', 'or', [$rule('rule-3', 'title', 'contains', ['x']), $rule('rule-4', 'votes', 'less_than', ['3'])], true),
                $rule('rule-5', 'title', 'starts_with', ['re']),
            ]), 'then' => ['ifTrue' => [], 'ifFalse' => []]]]],
            'rule builder: disabled' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value, 'disabled' => true]],
            'rule builder: or only' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value, 'combinators' => ['or']]],
            'rule builder: no then' => ['rule-builder', ['fields' => $fields, 'value' => $two, 'then' => false]],
            'rule builder: one level' => ['rule-builder', ['fields' => $fields, 'value' => $deep, 'maxDepth' => 1, 'then' => false]],
            'rule builder: two levels' => ['rule-builder', ['fields' => $fields, 'value' => $deep, 'maxDepth' => 2, 'then' => false]],
            'rule builder: no depth' => ['rule-builder', ['fields' => $fields, 'value' => $deep, 'maxDepth' => 0, 'then' => false]],
            'rule builder: extra small' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value, 'size' => 'xs', 'rounded' => 'xl']],
            'rule builder: extra large' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value, 'size' => 'xl', 'rounded' => 'full']],
            'rule builder: odd size' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $value, 'size' => 'huge', 'rounded' => 'odd']],
            'rule builder: free lists' => ['rule-builder', ['fields' => $lists, 'value' => ['when' => $group('group-root', 'and', [
                $rule('rule-1', 'name', 'is_any_of', ['ann', 'bob']),
                $rule('rule-2', 'score', 'is_any_of', ['1', '2']),
                $rule('rule-3', 'name', 'contains', ['x']),
                $rule('rule-4', 'score', 'empty', []),
            ]), 'then' => ['ifTrue' => [], 'ifFalse' => []]], 'then' => false]],
            'rule builder: values alike' => ['rule-builder', ['fields' => [
                ['key' => 'score', 'label' => 'Score', 'type' => 'number', 'operators' => ['is_any_of', 'is']],
                ['key' => 'tier', 'label' => 'Tier', 'type' => 'multiselect', 'options' => [['value' => 1, 'label' => 'One'], ['value' => '1', 'label' => 'One text'], ['value' => 2, 'label' => 'Two']]],
                ['key' => 'rank', 'label' => 'Rank', 'type' => 'select', 'options' => [['value' => 1, 'label' => 'One'], ['value' => '1', 'label' => 'One text']]],
            ], 'value' => ['when' => $group('group-root', 'and', [
                $rule('rule-1', 'score', 'is_any_of', [1, '1', 2]),
                $rule('rule-2', 'tier', 'is_any_of', [1, '1']),
                $rule('rule-3', 'rank', 'is', ['1']),
            ]), 'then' => ['ifTrue' => [], 'ifFalse' => []]], 'then' => false]],
            'rule builder: one choice' => ['rule-builder', ['fields' => [
                ['key' => 'plan', 'label' => 'Plan', 'type' => 'select', 'options' => [['value' => 'pro', 'label' => 'Pro']]],
                ['key' => 'flags', 'label' => 'Flags', 'type' => 'multiselect', 'options' => [['value' => 'beta', 'label' => 'Beta']]],
                ['key' => 'kind', 'label' => 'Kind', 'type' => 'select', 'operators' => ['is'], 'options' => [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B'], ['value' => '', 'label' => 'None']]],
                ['key' => 'size', 'label' => 'Size', 'type' => 'select', 'operators' => ['is_not', 'empty'], 'options' => []],
                ['key' => 'level', 'label' => 'Level', 'type' => 'number', 'defaultOperator' => 'less_than'],
            ], 'value' => ['when' => $group('group-root', 'and', [
                ['id' => 'rule-1', 'kind' => 'rule', 'field' => 'plan', 'operator' => 'is'],
                ['id' => 'rule-2', 'kind' => 'rule', 'field' => 'flags'],
                ['id' => 'rule-3', 'kind' => 'rule', 'field' => 'kind', 'values' => ['b']],
                ['id' => 'rule-4', 'kind' => 'rule', 'field' => 'size'],
                ['id' => 'rule-5', 'kind' => 'rule', 'field' => 'level'],
                ['id' => 'rule-6', 'kind' => 'rule', 'operator' => 'is'],
                ['id' => 'rule-7', 'kind' => 'rule', 'field' => 'plan', 'operator' => 'not_empty'],
            ]), 'then' => ['ifTrue' => [], 'ifFalse' => []]], 'then' => false]],
            'rule builder: keys for labels' => ['rule-builder', ['fields' => [
                ['key' => 'first_name', 'type' => 'text'],
                ['key' => 'due-date', 'type' => 'date'],
                ['key' => 'colour', 'type' => 'colour'],
                ['key' => 'plan_tier', 'options' => [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B']]],
            ], 'actions' => [['key' => 'send_mail', 'params' => [['key' => 'to_address'], ['key' => 'tone', 'type' => 'select']]]], 'value' => [
                'when' => $group('group-root', 'and', [$rule('rule-1', 'first_name', 'contains', ['ann']), $rule('rule-2', 'colour', 'is', ['red']), $rule('rule-3', 'gone', 'is', ['x']), $rule('rule-4', 'plan_tier', 'is', ['b']), $rule('rule-5', 'first_name', 'sounds_like', ['an'])]),
                'then' => ['ifTrue' => [['id' => 'act-1', 'type' => 'send_mail', 'params' => []], ['id' => 'act-2', 'type' => 'gone', 'params' => ['a' => 1]]], 'ifFalse' => []],
            ]]],
            'rule builder: no fields, no actions' => ['rule-builder', ['value' => $two]],
            'rule builder: odd combinators' => ['rule-builder', ['fields' => $fields, 'value' => $value, 'combinators' => 'or', 'then' => false]],
            'rule builder: unknown combinators' => ['rule-builder', ['fields' => $fields, 'value' => $value, 'combinators' => ['xor'], 'then' => false]],
            'rule builder: its name and class' => ['rule-builder', ['fields' => $fields, 'actions' => $actions, 'value' => $two, 'name' => 'rules', 'class' => 'max-w-3xl', 'id' => 'rules', 'data-test' => 'rules']],
        ];
    }

    /**
     * The date reel: its reels are its script's, built in the stage, and its quick picks are
     * Alpine's (x-for); both are drawn in the live states (reel-states.test.ts).
     */
    private static function dateReels(): array
    {
        return [
            'date reel: default' => ['date-reel', []],
            'date reel: a value, a title, confirm' => ['date-reel', ['value' => '2026-12-24 18:30', 'today' => '2026-12-20', 'title' => 'Ship it', 'confirm' => true, 'name' => 'when', 'class' => 'w-80']],
            'date reel: date' => ['date-reel', ['mode' => 'date', 'value' => '2024-02-29', 'today' => '2026-12-20', 'name' => 'born']],
            'date reel: time, 24 hours' => ['date-reel', ['mode' => 'time', 'hourCycle' => 24, 'minuteStep' => 15, 'presets' => false, 'label' => 'Alarm']],
            'date reel: own quick picks' => ['date-reel', ['today' => '2026-12-20', 'presets' => [
                ['label' => 'Launch', 'value' => '2026-12-31 23:30'],
                ['label' => '', 'value' => '2026-12-22'],
                ['label' => 'Never', 'value' => 'not a date'],
                ['label' => 'Soon', 'value' => '2026-12-21T8:05'],
            ]]],
            'date reel: odd settings' => ['date-reel', ['mode' => 'week', 'minuteStep' => 7, 'hourCycle' => '24', 'speed' => '2.5', 'intro' => 'false', 'paused' => 1, 'confirm' => 'yes', 'title' => 0, 'presets' => []]],
            // The live states' cases (reel-states.test.ts): a today given, as the script's is not the browser's.
            'date reel: paused' => ['date-reel', ['today' => '2026-12-20', 'value' => '2026-12-24 18:30', 'paused' => true, 'confirm' => true, 'title' => 'Ship it', 'name' => 'when']],
            'date reel: paused, 24 hours' => ['date-reel', ['today' => '2026-12-20', 'value' => '2026-12-20 07:45', 'paused' => true, 'hourCycle' => 24, 'minuteStep' => 15, 'presets' => [
                ['label' => 'Soon', 'value' => '2026-12-21 08:00'],
                ['label' => 'Later', 'value' => '2026-12-22 08:15'],
            ]]],
            'date reel: date, paused' => ['date-reel', ['mode' => 'date', 'today' => '2026-12-20', 'value' => '2024-02-29', 'min' => '2020-01-15', 'max' => '2030-06-30', 'paused' => true]],
            'date reel: time, paused' => ['date-reel', ['mode' => 'time', 'today' => '2026-12-20', 'value' => '2026-12-20 23:55', 'paused' => true, 'presets' => false]],
            'date reel: near the ends' => ['date-reel', ['today' => '2026-12-20', 'value' => '2026-12-21 10:00', 'min' => '2026-12-18', 'max' => '2026-12-22', 'paused' => true]],
            'date reel: sprung' => ['date-reel', ['today' => '2026-12-20', 'value' => '2026-12-24 21:30', 'intro' => false]],
            'date reel: entrance' => ['date-reel', ['today' => '2026-12-20', 'value' => '2026-12-24 18:30', 'speed' => 2]],
            'date reel: a Monday' => ['date-reel', ['today' => '2026-12-21', 'value' => '2026-12-24 18:30', 'paused' => true]],
        ];
    }

    /** The mention input: its suggestions are Alpine's (x-for), drawn in the live states (mention-states.test.ts). */
    private static function mentionInputs(): array
    {
        $people = [
            ['id' => 'u1', 'name' => 'Alice Martin', 'role' => 'Design'],
            ['id' => 'u2', 'name' => 'Bob Stone', 'role' => 'Engineering'],
            ['id' => 'u3', 'name' => 'Chloé Durand', 'role' => 'Product', 'avatar' => 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 8 8%22%3E%3Ccircle cx=%224%22 cy=%224%22 r=%224%22 fill=%22%23e07a5f%22/%3E%3C/svg%3E'],
            ['id' => 'u4', 'name' => 'Dan Alvarez'],
        ];
        $channels = [
            ['id' => 'c1', 'name' => 'general', 'description' => 'Company news', 'members' => 42],
            ['id' => 'c2', 'name' => 'design', 'description' => 'Crits and reviews'],
            ['id' => 'c3', 'name' => 'random', 'members' => 1],
        ];
        $mentions = [
            ['kind' => 'person', 'id' => 'u1', 'label' => 'Alice Martin', 'start' => 3, 'end' => 16],
            ['kind' => 'channel', 'id' => 'c2', 'label' => 'design', 'start' => 22, 'end' => 29],
        ];

        return [
            'mention input: default' => ['mention-input', []],
            'mention input: people and channels' => ['mention-input', ['label' => 'Comment', 'people' => $people, 'channels' => $channels, 'name' => 'comment', 'id' => 'note']],
            'mention input: a value with mentions' => ['mention-input', ['people' => $people, 'channels' => $channels, 'value' => 'Hi @Alice Martin, see #design', 'mentions' => $mentions, 'name' => 'reply', 'id' => 'reply']],
            'mention input: submit on enter' => ['mention-input', ['people' => $people, 'submitOnEnter' => true, 'placeholder' => 'Reply…', 'minRows' => 2, 'maxRows' => 3, 'maxSuggestions' => 2, 'id' => 'quick']],
            'mention input: placed above' => ['mention-input', ['people' => $people, 'channels' => $channels, 'placement' => 'top', 'id' => 'above']],
            'mention input: danger solid, large, full' => ['mention-input', ['variant' => 'danger-solid', 'size' => 'lg', 'rounded' => 'full', 'shadow' => 'lg', 'disabled' => true, 'ariaLabel' => 'Reply', 'aria-describedby' => 'hint', 'class' => 'max-w-md', 'style' => 'max-width: 30rem', 'data-test' => 'reply', 'id' => 'look']],
            'mention input: soft, neutral' => ['mention-input', ['variant' => 'soft', 'color' => 'neutral', 'size' => 'xs', 'label' => 'Note', 'id' => 'calm']],
            'mention input: odd settings' => ['mention-input', ['people' => $people, 'channels' => 'not json', 'minRows' => 0, 'maxRows' => -2, 'maxSuggestions' => 0, 'placement' => 'left', 'variant' => 'neon', 'size' => 'huge', 'color' => 'Bad Color!', 'submitOnEnter' => 'yes', 'id' => 'odd']],
        ];
    }

    /** The theme switcher: what it marks is the page's theme ($theme), drawn in the live states (theme-states.test.ts). */
    private static function themeSwitchers(): array
    {
        return [
            'theme switcher: default' => ['theme-switcher', []],
            'theme switcher: stacked' => ['theme-switcher', ['variant' => 'stacked']],
            'theme switcher: inline' => ['theme-switcher', ['variant' => 'inline']],
            'theme switcher: icons, micro, polygon' => ['theme-switcher', ['darkIcon' => 'star', 'lightIcon' => 'bolt', 'systemIcon' => 'cog-6-tooth', 'iconVariant' => 'micro', 'animation' => 'polygon']],
            'theme switcher: blur circle' => ['theme-switcher', ['animation' => 'blur-circle']],
            'theme switcher: stacked, micro' => ['theme-switcher', ['variant' => 'stacked', 'iconVariant' => 'micro']],
            'theme switcher: stacked, outline, qr scan' => ['theme-switcher', ['variant' => 'stacked', 'iconVariant' => 'outline', 'animation' => 'qr-scan']],
            'theme switcher: stacked, solid, own light icon, polygon gradient' => ['theme-switcher', ['variant' => 'stacked', 'iconVariant' => 'solid', 'lightIcon' => 'bolt', 'animation' => 'polygon-gradient']],
            'theme switcher: inline, micro, no animation' => ['theme-switcher', ['variant' => 'inline', 'iconVariant' => 'micro', 'animation' => 'none']],
            'theme switcher: inline, own icons' => ['theme-switcher', ['variant' => 'inline', 'darkIcon' => 'star', 'lightIcon' => 'bolt']],
            'theme switcher: an unknown icon variant' => ['theme-switcher', ['iconVariant' => 'neon']],
            'theme switcher: an unknown variant' => ['theme-switcher', ['variant' => 'neon', 'animation' => 'gif']],
            'theme switcher: class and attributes' => ['theme-switcher', ['variant' => 'stacked', 'class' => 'ml-2', 'id' => 'theme', 'data-test' => 'theme']],
            'theme switcher: pullcord' => ['theme-switcher', ['variant' => 'pullcord']],
            'theme switcher: pullcord, class and attributes' => ['theme-switcher', ['variant' => 'pullcord', 'noEntrance' => true, 'class' => 'top-0', 'data-test' => 'cord']],
            'theme switcher: pullcord, settings' => ['theme-switcher', ['variant' => 'pullcord', 'ariaLabel' => 'Lights', 'noEntrance' => true, 'embedded' => true, 'gravity' => 900, 'damping' => 0.9, 'iterations' => 12, 'stretchMax' => 30]],
            'theme switcher: pullcord, odd settings' => ['theme-switcher', ['variant' => 'pullcord', 'ariaLabel' => '0', 'noEntrance' => true, 'gravity' => 'heavy', 'iterations' => '7.9', 'stretchMax' => '']],
        ];
    }

    /**
     * The orb: the canvas (its dots are the script's, drawn in the live states) and the CSS orb,
     * every variant, its nodes placed by OrbCssGeometry.
     */
    private static function orbs(): array
    {
        return [
            'orb: default' => ['orb', []],
            'orb: working' => ['orb', ['state' => 'working']],
            'orb: solving' => ['orb', ['state' => 'solving']],
            'orb: listening' => ['orb', ['state' => 'listening']],
            'orb: composing' => ['orb', ['state' => 'composing']],
            'orb: shaping' => ['orb', ['state' => 'shaping']],
            'orb: an unknown state' => ['orb', ['state' => 'dreaming']],
            'orb: a float size, a word for a speed, a colour' => ['orb', ['size' => 48.5, 'speed' => 'fast', 'color' => 'primary', 'class' => 'mx-2']],
            'orb: a slow speed, an unknown colour' => ['orb', ['speed' => 0.5, 'size' => '40', 'color' => 'nope']],
            'orb: css S1' => ['orb', ['variant' => 'S1']],
            'orb: css S2' => ['orb', ['variant' => 'S2']],
            'orb: css S3' => ['orb', ['variant' => 'S3']],
            'orb: css S4' => ['orb', ['variant' => 'S4']],
            'orb: css S5' => ['orb', ['variant' => 'S5']],
            'orb: css B1' => ['orb', ['variant' => 'B1']],
            'orb: css B2' => ['orb', ['variant' => 'B2']],
            'orb: css B3' => ['orb', ['variant' => 'B3']],
            'orb: css B4' => ['orb', ['variant' => 'B4']],
            'orb: css B5' => ['orb', ['variant' => 'B5']],
            'orb: css C1' => ['orb', ['variant' => 'C1']],
            'orb: css C2' => ['orb', ['variant' => 'C2']],
            'orb: css C3' => ['orb', ['variant' => 'C3']],
            'orb: css C4' => ['orb', ['variant' => 'C4']],
            'orb: css C5' => ['orb', ['variant' => 'C5']],
            'orb: css G1' => ['orb', ['variant' => 'G1']],
            'orb: css G2' => ['orb', ['variant' => 'G2']],
            'orb: css G3' => ['orb', ['variant' => 'G3']],
            'orb: css G4' => ['orb', ['variant' => 'G4']],
            'orb: css G5' => ['orb', ['variant' => 'G5']],
            'orb: css M1' => ['orb', ['variant' => 'M1']],
            'orb: css M2' => ['orb', ['variant' => 'M2']],
            'orb: css M3' => ['orb', ['variant' => 'M3']],
            'orb: css M4' => ['orb', ['variant' => 'M4']],
            'orb: css M5' => ['orb', ['variant' => 'M5']],
            'orb: css, lower case, a pill, its label' => ['orb', ['variant' => 's3', 'pill' => true, 'label' => 'Thinking hard', 'size' => 37, 'color' => 'muted', 'class' => 'ml-1']],
            'orb: css, the stage size, an empty label' => ['orb', ['variant' => 'C2', 'size' => '28', 'label' => '']],
            'orb: css, a pill as text' => ['orb', ['variant' => 'B1', 'pill' => 'yes', 'size' => 50]],
            'orb: an unknown variant' => ['orb', ['variant' => 'Z9']],
            'button: an orb while loading' => ['button', ['loadingIndicator' => 'orb'], 'Save'],
            'button: its own orb' => ['button', ['loadingIndicator' => 'orb', 'orbVariant' => 'M2', 'orbColor' => 'primary', 'size' => 'lg'], 'Save'],
            'button: an orb of its own size' => ['button', ['loadingIndicator' => 'orb', 'orbVariant' => 'g5', 'orbSize' => 30, 'loading' => true], 'Save'],
            'button: an unknown orb' => ['button', ['loadingIndicator' => 'orb', 'orbVariant' => 'Z9'], 'Save'],
        ];
    }

    /** The preloader: its showing and hiding are the script's (preloader-states.test.ts). */
    private static function preloaders(): array
    {
        return [
            'preloader: default' => ['preloader', []],
            'preloader: orb, brand' => ['preloader', ['indicator' => 'orb', 'brand' => 'Acme', 'orbState' => 'shaping', 'orbSize' => '60']],
            'preloader: spinner, in place, label, logo' => ['preloader', ['indicator' => 'spinner', 'spinnerVariant' => 'dots', 'overlay' => false, 'label' => 'Please wait', 'logo' => '/a.svg']],
            'preloader: logos, brand, z-index, no auto hide' => ['preloader', ['logoLight' => '/l.svg', 'logoDark' => '/d.svg', 'brand' => 'Acme', 'zIndex' => 40, 'autoHide' => false, 'minDuration' => 0, 'class' => 'p-4']],
            'preloader: one logo' => ['preloader', ['logo' => '/a.svg', 'label' => '']],
            'preloader: no indicator, no label' => ['preloader', ['indicator' => 'none', 'label' => '', 'logo' => '/a.svg'], 'Waiting for the app'],
            'preloader: orb, no brand' => ['preloader', ['indicator' => 'orb', 'overlay' => 'false', 'autoHide' => 'off']],
        ];
    }

    /**
     * The signature pad: what its script draws (the strokes, the glides, the live text) is in the
     * live states (tests/fixtures/signature-states.json). Its compound variant keeps the configured
     * colour unless the colour is blank, and `disabled` is a PHP cast ("false" is on).
     */
    private static function signaturePads(): array
    {
        return [
            'signature pad: default' => ['signature-pad', []],
            'signature pad: signer, hint, ink, nib, field' => ['signature-pad', ['id' => 'sig', 'signer' => 'Ada Lovelace', 'hint' => 'Sign below', 'ink' => 'blue', 'nib' => 'bold', 'name' => 'signature', 'fileName' => 'contract']],
            'signature pad: look' => ['signature-pad', ['id' => 'sig', 'size' => 'lg', 'variant' => 'soft', 'color' => 'danger', 'rounded' => 'full', 'shadow' => 'lg', 'class' => 'w-96', 'style' => 'margin: 4px', 'data-test' => 'pad']],
            'signature pad: compound variant' => ['signature-pad', ['id' => 'sig', 'variant' => 'danger-solid']],
            'signature pad: compound variant, blank colour' => ['signature-pad', ['id' => 'sig', 'variant' => 'danger-solid', 'color' => '']],
            'signature pad: neutral, square, flat' => ['signature-pad', ['id' => 'sig', 'color' => 'neutral', 'rounded' => 'none', 'shadow' => 'none', 'size' => 'xs', 'variant' => 'dark']],
            'signature pad: unknown values' => ['signature-pad', ['id' => 'sig', 'color' => 'Bad Color!', 'size' => 'huge', 'variant' => 'odd', 'ink' => 'red', 'nib' => 'thick', 'rounded' => 'blob']],
            'signature pad: disabled, label' => ['signature-pad', ['id' => 'sig', 'disabled' => true, 'label' => 'Contract signature', 'variant' => 'ghost']],
            'signature pad: disabled as text' => ['signature-pad', ['id' => 'sig', 'disabled' => 'false']],
            'signature pad: blank hint, label, signer' => ['signature-pad', ['id' => 'sig', 'hint' => '', 'label' => '', 'signer' => '', 'size' => 'xl', 'variant' => 'outline']],
            'signature pad: a colour shade' => ['signature-pad', ['id' => 'sig', 'color' => 'teal-500', 'size' => 'sm', 'name' => 'sign']],
            'signature pad: a file name to clean' => ['signature-pad', ['id' => 'sig', 'fileName' => ' My contract (final)!.v2 ']],
        ];
    }

    /**
     * The composer: its slots are in cases(); here its props. `disabled` and `autofocus` are PHP
     * casts ("false" is on), the rows an (int) cast, at least one row high.
     */
    private static function composers(): array
    {
        return [
            'composer: default' => ['composer', []],
            'composer: placeholder, name, id, rows' => ['composer', ['placeholder' => 'Write to Ada', 'name' => 'message', 'id' => 'message', 'rows' => 3, 'maxRows' => 6]],
            'composer: disabled, autofocus' => ['composer', ['disabled' => true, 'autofocus' => true]],
            'composer: disabled as text' => ['composer', ['disabled' => 'false', 'autofocus' => 'false']],
            'composer: rows as text' => ['composer', ['rows' => '2', 'maxRows' => '3']],
            'composer: no rows' => ['composer', ['rows' => 0]],
            'composer: rows, a word' => ['composer', ['rows' => 'two', 'maxRows' => 'many']],
            'composer: inline, its class' => ['composer', ['inline' => true, 'class' => 'max-w-xl', 'data-test' => 'composer']],
            'composer: a blank placeholder' => ['composer', ['placeholder' => '']],
        ];
    }

    /**
     * The image gallery: its pictures are Alpine's (x-for) and its viewer is teleported, both in
     * the live states (gallery-states.test.ts). `columns` is a strict match: "3" is the default.
     */
    private static function imageGalleries(): array
    {
        $images = [
            ['url' => '/img/a.jpg', 'alt' => 'A lake'],
            ['photo' => '/img/b.jpg', 'caption' => 'A hill', 'url' => '/img/b-small.jpg'],
            ['src' => '/img/c.jpg'],
        ];

        return [
            'image gallery: empty' => ['image-gallery', []],
            'image gallery: pictures' => ['image-gallery', ['images' => $images]],
            'image gallery: two columns, gap, ratio' => ['image-gallery', ['images' => $images, 'columns' => 2, 'gap' => 'gap-2', 'aspectRatio' => 'aspect-square']],
            'image gallery: three columns' => ['image-gallery', ['images' => $images, 'columns' => 3]],
            'image gallery: four columns' => ['image-gallery', ['images' => $images, 'columns' => 4]],
            'image gallery: six columns' => ['image-gallery', ['images' => $images, 'columns' => 6]],
            'image gallery: columns as text' => ['image-gallery', ['images' => $images, 'columns' => '3']],
            'image gallery: seven columns' => ['image-gallery', ['images' => $images, 'columns' => 7]],
            'image gallery: no keys, its class' => ['image-gallery', ['images' => $images, 'keyboardNavigation' => false, 'class' => 'mt-4', 'id' => 'shots']],
            'image gallery: empty, its class' => ['image-gallery', ['class' => 'p-2']],
        ];
    }

    /**
     * The sideover's parts, and the managers with nothing open: what they open is Livewire's, in
     * the live states (tests/js/parity/manager-states.test.ts, from ManagerTranscriptTest).
     */
    private static function managers(): array
    {
        $cases = [
            'sideover header' => ['sideover.header', [], 'Order 12'],
            'sideover header: not closeable, its class' => ['sideover.header', ['closeable' => false, 'class' => 'h-20', 'id' => 'top'], 'Order 12'],
            'sideover body' => ['sideover.body', [], 'Lines'],
            'sideover body: no padding, its class' => ['sideover.body', ['padding' => false, 'class' => 'bg-surface', 'data-x' => 'y'], 'Lines'],
            'sideover footer' => ['sideover.footer', [], 'Total'],
            'sideover footer: its class' => ['sideover.footer', ['class' => 'gap-1', 'id' => 'foot'], 'Total'],
            'modal manager: nothing open' => ['modal-manager', []],
            'sideover manager: nothing open' => ['sideover-manager', []],
            'floating window manager: nothing open' => ['floating-window-manager', []],
            'floating window' => ['floating-window', ['title' => 'Notes'], 'Lines'],
            'floating window: its icon, no way to fill or close, its attributes' => ['floating-window', ['title' => 'Notes', 'icon' => 'pencil', 'expandable' => false, 'closeable' => false, 'padding' => false, 'class' => 'max-w-lg', 'id' => 'notes', 'data-x' => 'y'], 'Lines'],
            'floating window: of one size' => ['floating-window', ['title' => 'Notes', 'resizable' => false, 'width' => 320, 'height' => '20rem', 'placement' => 'center'], 'Lines'],
            'floating window: its own parts' => ['floating-window', [], 'Lines'],
            'floating window header' => ['floating-window.header', [], 'Notes'],
            'floating window header: a title and an icon' => ['floating-window.header', ['title' => 'Notes', 'icon' => 'pencil', 'class' => 'px-6', 'id' => 'bar'], 'and more'],
            'floating window header: no button' => ['floating-window.header', ['expandable' => false, 'closeable' => false], 'Notes'],
            'floating window body' => ['floating-window.body', [], 'Lines'],
            'floating window body: no padding, its class' => ['floating-window.body', ['padding' => false, 'class' => 'bg-surface', 'data-x' => 'y'], 'Lines'],
            'floating window footer' => ['floating-window.footer', ['class' => 'gap-1', 'id' => 'foot'], 'Total'],
        ];
        foreach (['left', 'center', 'right', 'between', 'unknown'] as $align) {
            $cases["floating window footer: {$align}"] = ['floating-window.footer', ['align' => $align], 'Total'];
            $cases["sideover footer: {$align}"] = ['sideover.footer', ['align' => $align], 'Total'];
        }

        return $cases;
    }

    /**
     * The autocomplete: its options are read by its script from the hidden items of its slot and
     * drawn by Alpine (x-for), in the live states (autocomplete-states.test.ts).
     */
    private static function autocompletes(): array
    {
        $option = fn (string $value, ?string $label = null) => ['autocomplete.option', $label === null ? ['value' => $value] : ['value' => $value, 'label' => $label]];
        $cities = [$option('par', 'Paris'), $option('lyo', 'Lyon'), $option('mar', 'Marseille'), $option('nic')];
        $many = array_map(fn (int $n) => $option('c'.$n, 'City '.$n), range(1, 14));

        return [
            'autocomplete: default' => ['autocomplete', [], $cities],
            'autocomplete: a name, clearable' => ['autocomplete', ['name' => 'city', 'clearable' => true], $cities],
            'autocomplete: disabled, icons, small' => ['autocomplete', ['disabled' => true, 'leftIcon' => 'magnifying-glass', 'rightIcon' => 'map-pin', 'size' => 'sm', 'name' => 'town'], $cities],
            'autocomplete: invalid, placeholder, label, large' => ['autocomplete', ['invalid' => true, 'placeholder' => 'Find a city', 'label' => 'City', 'size' => 'lg', 'clearable' => true, 'leftIcon' => 'map-pin'], $cities],
            'autocomplete: two letters, no wait' => ['autocomplete', ['minChars' => 2, 'debounce' => 0], $cities],
            'autocomplete: its attributes' => ['autocomplete', ['id' => 'town', 'data-test' => 'ac', 'class' => 'max-w-sm'], $cities],
            'autocomplete: no options' => ['autocomplete', []],
            'autocomplete: many options' => ['autocomplete', ['debounce' => 0], $many],
        ];
    }

    /**
     * The select: its options are its slot's, their data-value, ids and state Alpine's bindings;
     * what is chosen, the chips and what a search leaves are its script's, in the live states
     * (select-states.test.ts).
     */
    private static function selects(): array
    {
        $option = fn (string|int $value, ?string $label = null, array $more = []) => ['select.option', ['value' => $value] + ($label === null ? [] : ['label' => $label]) + $more];
        $countries = [$option('us', 'United States'), $option('uk', 'United Kingdom'), $option('fr', 'France'), $option('de', 'Germany'), $option('it', 'Italy'), $option('es', 'Spain')];
        $cities = array_map(fn (int $n) => $option($n, 'City '.$n), range(1, 12));

        $cases = [
            'select: default' => ['select', [], $countries],
            'select: a name, a value, clearable' => ['select', ['name' => 'country', 'value' => 'fr', 'clearable' => true, 'placeholder' => 'Pick a country'], $countries],
            'select: a value it does not offer' => ['select', ['name' => 'country', 'value' => 'zz'], $countries],
            'select: numbers' => ['select', ['name' => 'city', 'value' => 10], $cities],
            'select: searchable, a name' => ['select', ['name' => 'city', 'searchable' => true, 'clearable' => true], $cities],
            'select: searchable, a value, its own words' => ['select', ['searchable' => true, 'value' => 'de', 'searchPlaceholder' => 'Find a country', 'placeholder' => 'Pick'], $countries],
            'select: several, a name' => ['select', ['multiple' => true, 'name' => 'countries', 'clearable' => true, 'value' => ['us', 'fr', 'de']], $countries],
            'select: several, none' => ['select', ['multiple' => true, 'name' => 'countries'], $countries],
            'select: several, one value' => ['select', ['multiple' => true, 'name' => 'countries', 'value' => 'it'], $countries],
            'select: several, searchable' => ['select', ['multiple' => true, 'searchable' => true, 'value' => ['uk']], $countries],
            'select: several, four chips' => ['select', ['multiple' => true, 'maxVisible' => 4, 'value' => ['us', 'uk', 'fr', 'de', 'zz']], $countries],
            'select: several, no chip less than one' => ['select', ['multiple' => true, 'maxVisible' => 0, 'value' => ['us', 'uk']], $countries],
            'select: disabled, an icon, clearable' => ['select', ['disabled' => true, 'name' => 'country', 'icon' => 'globe-alt', 'clearable' => true, 'value' => 'uk'], $countries],
            'select: several, disabled' => ['select', ['disabled' => true, 'multiple' => true, 'value' => ['uk', 'fr']], $countries],
            'select: invalid, large, another icon after' => ['select', ['invalid' => true, 'size' => 'lg', 'iconAfter' => 'chevron-down'], $countries],
            'select: no icon after' => ['select', ['iconAfter' => '', 'icon' => 'map-pin'], $countries],
            'select: its attributes' => ['select', ['id' => 'country', 'class' => 'max-w-sm', 'data-test' => 'select', 'triggerClass' => 'font-medium'], $countries],
            'select: its name' => ['select', ['id' => 'country', 'aria-label' => 'Country', 'name' => 'country', 'value' => 'uk'], $countries],
            'select: named by another element' => ['select', ['aria-labelledby' => 'heading', 'label' => 'Not said'], $countries],
            'select: its label, a name for its button' => ['select', ['label' => 'Country', 'multiple' => true], $countries],
            'select: no options' => ['select', []],
            'select: no options, searchable' => ['select', ['searchable' => true]],
            'select: options by value, by slot, with an icon, an empty one' => ['select', ['name' => 'status'], [['select.option', ['value' => ''], 'All'], ['select.option', ['value' => 'open'], 'Open now'], $option('shut'), $option('late', 'Late', ['icon' => 'clock', 'iconClass' => 'text-red-500'])]],
        ];
        $cases['select: an option named by its slot'] = ['select', [], [['select.option', ['value' => 'fish'], "Fish & chips, l'été"]]];
        foreach (['xs', 'sm', 'md', 'xl', 'odd'] as $size) {
            $cases["select: size {$size}"] = ['select', ['size' => $size], $countries];
        }

        return $cases;
    }

    /**
     * The command palette: its rows are its template's, drawn once the page runs: the live
     * states (command-states.test.ts).
     */
    private static function commands(): array
    {
        $commands = [
            ['id' => 'home', 'name' => 'Go to Home', 'description' => 'Navigate to the home page'],
            ['id' => 'profile', 'name' => 'View Profile', 'description' => 'Open your user profile'],
            ['id' => 'settings', 'name' => 'Settings', 'description' => 'Open application settings'],
            ['id' => 'docs', 'name' => 'Documentation', 'description' => "Everything's & more"],
        ];
        $icons = [
            ['id' => 'home', 'name' => 'Go to Home', 'description' => 'Navigate to the home page', 'icon' => 'home', 'shortcut' => 'Ctrl+H'],
            ['id' => 'settings', 'name' => 'Settings', 'description' => 'Open application settings', 'icon' => 'cog-6-tooth', 'shortcut' => 'Ctrl + Shift + S'],
            ['id' => 'docs', 'name' => 'Documentation', 'shortcut' => 'G'],
            ['id' => 'user', 'name' => 'Profile', 'icon' => 'user'],
        ];

        return [
            'command: default' => ['command', ['commands' => $commands]],
            'command: icons and shortcuts' => ['command', ['commands' => $icons]],
            'command: its own words and keys' => ['command', ['commands' => $commands, 'placeholder' => 'Search commands...', 'shortcuts' => ['i', 'p']]],
            'command: nothing before typing' => ['command', ['commands' => $commands, 'showResultsWithoutInput' => false]],
            'command: one, with a name only' => ['command', ['commands' => [['id' => 'only', 'name' => 'Only']]]],
            'command: no commands' => ['command', []],
        ];
    }

    /** The select's named slots and bindings. */
    private static function selectSlots(): array
    {
        $options = implode('', array_map(fn (array $one) => '<x-neura::select.option value="'.$one[0].'" label="'.$one[1].'" />', [['ada', 'Ada'], ['bob', 'Bob'], ['cyd', 'Cyd']]));
        $invite = '<x-slot:action><x-neura::select.action panel="invite" label="Invite" /><x-neura::select.action icon="trash" label="Remove" data-test="remove" /></x-slot:action>';
        $panels = '<x-slot:panels><x-neura::select.panel name="invite" heading="Invite a member"><input type="email" name="email"><button type="button">Send</button></x-neura::select.panel><x-neura::select.panel name="edit" class="w-60"><p>Edit</p></x-neura::select.panel><x-neura::select.panel name="bare" :back="false"><p>Bare</p></x-neura::select.panel></x-slot:panels>';
        $rows = '<x-neura::select.option value="ada" label="Ada"><x-slot:prefix><i>A</i></x-slot:prefix><x-slot:suffix><x-neura::select.option-action panel="edit" label="Edit" /></x-slot:suffix></x-neura::select.option>'
            .'<x-neura::select.option value="bob" label="Bob" prefix="B" suffix="12" /><x-neura::select.option value="cyd" label="Cyd"><x-slot:suffix><x-neura::select.option-action panel="bare" icon="trash" /><x-neura::select.option-action icon="">More</x-neura::select.option-action></x-slot:suffix></x-neura::select.option>';

        return [
            'select: actions and panels' => '<x-neura::select name="member">'.$options.$invite.$panels.'</x-neura::select>',
            'select: searchable, actions and panels' => '<x-neura::select name="member" searchable value="bob">'.$options.$invite.$panels.'</x-neura::select>',
            'select: actions, disabled' => '<x-neura::select disabled>'.$options.'<x-slot:action><x-neura::select.action panel="invite">Invite</x-neura::select.action></x-slot:action></x-neura::select>',
            'select: prefixes, suffixes and their panels' => '<x-neura::select>'.$rows.$panels.'</x-neura::select>',
            'select: several, prefixes, suffixes and their panels' => '<x-neura::select multiple>'.$rows.$panels.'</x-neura::select>',
            'select: x-model' => '<x-neura::select x-model="member">'.$options.'</x-neura::select>',
            'select: several, x-model' => '<x-neura::select x-model="member" multiple clearable>'.$options.'</x-neura::select>',
            'select: wire:model' => '<x-neura::select wire:model="member" placeholder="Pick">'.$options.'</x-neura::select>',
        ];
    }

    /**
     * The tags input: its tags and suggestions are Alpine's (x-for), drawn in the live states
     * (tags-states.test.ts); each tag color by its partial, alone.
     */
    private static function tagsInputs(): array
    {
        return [
            'tags input: default' => ['tags-input', []],
            'tags input: starting tags' => ['tags-input', ['value' => ['vue', 'react']]],
            'tags input: starting tags, a name' => ['tags-input', ['name' => 'labels', 'value' => ['vue', 'react']]],
            'tags input: starting tags, a name, disabled' => ['tags-input', ['name' => 'labels[]', 'value' => ['vue', 'react'], 'disabled' => true]],
            'tags input: one starting tag' => ['tags-input', ['value' => 'vue']],
            'tags input: a name, suggestions, three at most' => ['tags-input', ['name' => 'tags', 'suggestions' => ['vue', 'react', 'svelte', 'solid', 'angular', 'astro', 'alpine'], 'maxTags' => 3]],
            'tags input: no counter, no clear, red pills' => ['tags-input', ['showCounter' => false, 'showClearAll' => false, 'tagColor' => 'red', 'tagVariant' => 'pill']],
            'tags input: counter only, a suffix' => ['tags-input', ['showClearAll' => false, 'suffix' => 'labels', 'tagColor' => 'sky']],
            'tags input: clear only' => ['tags-input', ['showCounter' => false]],
            'tags input: disabled, sizes' => ['tags-input', ['disabled' => true, 'size' => 'lg', 'rounded' => 'full', 'shadow' => 'none']],
            'tags input: rules' => ['tags-input', ['minTagLength' => 2, 'maxTagLength' => 5, 'allowedChars' => '^[a-z]+$', 'blockedWords' => ['bad', 'Worse']]],
            'tags input: duplicates, a key of its own, no blur, no paste, no trim' => ['tags-input', ['allowDuplicates' => true, 'splitKeys' => ['|'], 'createOnBlur' => false, 'createOnPaste' => false, 'trimWhitespace' => false]],
            'tags input: only suggestions, sorted' => ['tags-input', ['suggestions' => ['beta', 'alpha', 'gamma', 'Delta'], 'allowCustom' => false, 'sortTags' => true]],
            'tags input: sorted down' => ['tags-input', ['sortTags' => true, 'sortDirection' => 'desc']],
            'tags input: words, placeholder, its attributes' => ['tags-input', ['placeholder' => 'Add a label', 'maxTagsMessage' => 'Full', 'duplicateMessage' => 'Twice', 'invalidMessage' => 'Bad', 'emptyMessage' => 'None', 'ariaLabel' => 'Labels', 'id' => 'labels', 'data-test' => 'tags', 'class' => 'max-w-md', 'maxTags' => 2, 'size' => 'sm', 'rounded' => 'none', 'shadow' => 'lg']],
            'tags input: a size it does not know' => ['tags-input', ['size' => 'odd', 'rounded' => 'odd', 'shadow' => 'odd', 'tagColor' => 'odd']],
        ];
    }

    /** A table written by hand: its parts are drawn in it, as a browser drops a cell that is out of one. */
    private static function simpleTables(): array
    {
        $part = fn (string $name, array $props, string|array|null $slot = null) => ["simple-table.{$name}", $props, $slot];
        $head = fn (array ...$cells) => $part('head', [], $cells);
        $body = fn (array ...$rows) => $part('body', [], array_map(fn (array $cells) => $part('row', [], $cells), $rows));
        $plain = [$head($part('heading', [], 'Name'), $part('heading', [], 'Total')), $body([$part('cell', [], 'Ada'), $part('cell', [], '12')])];

        $cases = [
            'simple table: default' => ['simple-table', [], $plain],
            'simple table: hover' => ['simple-table', ['hover' => true], $plain],
            'simple table: no scroll' => ['simple-table', ['scroll' => false, 'class' => 'table-fixed', 'id' => 'plans'], $plain],
            'simple table: caption' => ['simple-table', ['caption' => 'What each plan has'], $plain],
            'simple table: empty caption, class on the table' => ['simple-table', ['caption' => ' ', 'class' => 'min-w-160'], $plain],
            'simple table: a heading for each row, two bodies' => ['simple-table', [], [
                $part('head', ['class' => 'text-sm'], [$part('cell', []), $part('heading', ['class' => 'w-12', 'id' => 'team'], 'Team')]),
                $body([$part('heading', ['scope' => 'row'], 'Seats'), $part('cell', [], '10')]),
                $part('body', ['id' => 'more', 'class' => 'align-top'], [$part('row', ['class' => 'bg-hover', 'data-row' => 'storage'], [$part('heading', ['scope' => 'row', 'class' => 'font-normal'], 'Storage'), $part('cell', ['class' => 'tabular-nums', 'data-test' => 'size'], '2 GB')])]),
            ]],
        ];
        foreach (['compact', 'normal', 'comfortable', 'odd'] as $density) {
            $cases["simple table: {$density}"] = ['simple-table', ['density' => $density], $plain];
        }
        foreach (['left', 'center', 'right', 'odd'] as $align) {
            $cases["simple table: aligned {$align}"] = ['simple-table', [], [$head($part('heading', ['align' => $align], 'Total')), $body([$part('cell', ['align' => $align, 'class' => 'font-medium'], '12')])]];
        }
        foreach (['fg', 'secondary', 'muted', 'odd'] as $color) {
            $cases["simple table: a {$color} cell"] = ['simple-table', [], [$body([$part('cell', ['color' => $color], '12')])]];
        }

        return $cases;
    }

    /**
     * The time picker: its rows (and with `multiple` its hidden inputs) are Alpine's (x-for),
     * drawn in the live states (time-picker-states.test.ts), as are the columns' options.
     */
    private static function timePickers(): array
    {
        return [
            'time picker: default' => ['time-picker', []],
            'time picker: a name, a time' => ['time-picker', ['name' => 'start', 'value' => '9:30']],
            'time picker: a range, a name' => ['time-picker', ['range' => true, 'name' => 'hours', 'value' => ['start' => '09:00', 'end' => '18:00']]],
            'time picker: several, a name' => ['time-picker', ['multiple' => true, 'name' => 'alarms', 'value' => ['08:00', '20:15:00']]],
            'time picker: several slots, a name' => ['time-picker', ['range' => true, 'multiple' => true, 'name' => 'slots', 'value' => [['start' => '09:00', 'end' => '12:00'], ['start' => '14:00', 'end' => '18:00', 'day' => 'mon']]]],
            'time picker: 24 hours, a quarter, bounds' => ['time-picker', ['hourCycle' => 24, 'minuteStep' => 15, 'min' => '8:00', 'max' => '18:30', 'value' => '12:00']],
            'time picker: a range, bounds' => ['time-picker', ['range' => true, 'min' => '08:00', 'max' => '20:00']],
            'time picker: French' => ['time-picker', ['locale' => 'fr', 'value' => '14:05']],
            'time picker: 12 hours in French, ten minutes' => ['time-picker', ['locale' => 'fr', 'hourCycle' => 12, 'minuteStep' => 10, 'value' => '23:20']],
            'time picker: a step it does not take' => ['time-picker', ['minuteStep' => 7, 'hourCycle' => 13, 'value' => '14:37']],
            'time picker: disabled, several' => ['time-picker', ['disabled' => true, 'multiple' => true, 'value' => ['07:00']]],
            'time picker: small, rounded, a shadow' => ['time-picker', ['size' => 'sm', 'rounded' => 'full', 'shadow' => 'lg']],
            'time picker: large, its words' => ['time-picker', ['size' => 'lg', 'placeholder' => 'Pick a time', 'addLabel' => 'One more', 'multiple' => true]],
            'time picker: a size it does not know' => ['time-picker', ['size' => 'odd', 'rounded' => 'odd', 'shadow' => 'odd']],
            'time picker: its attributes' => ['time-picker', ['id' => 'when', 'data-test' => 'tp', 'class' => 'max-w-xs']],
            'time columns: default' => ['time-picker.columns', []],
            'time columns: a label, 12 hours, small' => ['time-picker.columns', ['label' => 'Start', 'hourCycle' => 12, 'size' => 'sm']],
            'time columns: French, ten minutes, large' => ['time-picker.columns', ['locale' => 'fr', 'minuteStep' => 10, 'size' => 'lg']],
            'time columns: its attributes' => ['time-picker.columns', ['id' => 'clock', 'class' => 'h-64', 'data-test' => 'cols']],
        ];
    }

    /**
     * The dropzone: its area, its words and limits. Its files, its refusals and its bar are
     * its script's: the live states (tests/fixtures/dropzone-states.json). `uploadUrl` empty
     * is a dropzone that sends nothing: the packages' without `upload`.
     *
     * @return array<string, array{0: string, 1: array<string, mixed>}>
     */
    private static function dropzones(): array
    {
        $cases = [
            'dropzone: default' => ['dropzone', []],
            'dropzone: several' => ['dropzone', ['multiple' => true]],
            'dropzone: several, a name, a limit' => ['dropzone', ['multiple' => true, 'name' => 'photos', 'maxFiles' => 3, 'maxSize' => 1]],
            'dropzone: several, in a list' => ['dropzone', ['multiple' => true, 'name' => 'files', 'accept' => '*', 'previewMode' => 'list', 'concurrency' => 1]],
            'dropzone: several, any type' => ['dropzone', ['multiple' => true, 'accept' => '*/*', 'compactAt' => 2]],
            'dropzone: one, in tiles' => ['dropzone', ['previewMode' => 'grid', 'name' => 'cover']],
            'dropzone: its types' => ['dropzone', ['accept' => '.pdf, .docx, image/*, video/*,audio/*, application/zip, .PDF, text/csv', 'name' => 'doc']],
            'dropzone: a type twice, one empty' => ['dropzone', ['accept' => '.pdf,,.PDF, image/png,0']],
            'dropzone: no type' => ['dropzone', ['accept' => '']],
            'dropzone: a size with decimals' => ['dropzone', ['maxSize' => 1.5]],
            'dropzone: a size as text' => ['dropzone', ['maxSize' => '2.50']],
            'dropzone: a label, a description' => ['dropzone', ['label' => 'Cover', 'description' => 'Shown at the top of the page']],
            'dropzone: its words' => ['dropzone', ['text' => 'Your picture here', 'hint' => 'PNG or JPG', 'icon' => 'photo']],
            'dropzone: an empty hint' => ['dropzone', ['hint' => '']],
            'dropzone: invalid' => ['dropzone', ['invalid' => true, 'name' => 'cover']],
            'dropzone: disabled' => ['dropzone', ['disabled' => true, 'multiple' => true, 'label' => 'Photos']],
            'dropzone: disabled, an avatar' => ['dropzone', ['disabled' => true, 'variant' => 'avatar']],
            'dropzone: not removable' => ['dropzone', ['removable' => false, 'multiple' => true, 'accept' => '*']],
            'dropzone: an avatar, not removable' => ['dropzone', ['removable' => false, 'variant' => 'avatar']],
            'dropzone: no preview' => ['dropzone', ['preview' => false, 'multiple' => true]],
            'dropzone: rounded, a shadow' => ['dropzone', ['rounded' => 'full', 'shadow' => 'lg']],
            'dropzone: values it does not know' => ['dropzone', ['rounded' => 'odd', 'shadow' => 'odd', 'size' => 'odd', 'maxFiles' => 0, 'multiple' => true]],
            'dropzone: its attributes' => ['dropzone', ['id' => 'drop', 'class' => 'max-w-md', 'data-test' => 'dz']],
            'dropzone: an avatar, its attributes' => ['dropzone', ['variant' => 'avatar', 'id' => 'face', 'class' => 'mx-auto', 'label' => 'Photo']],
            'dropzone: nothing sent' => ['dropzone', ['uploadUrl' => '', 'multiple' => true, 'name' => 'held', 'accept' => '*']],
            'dropzone: nothing sent, one' => ['dropzone', ['uploadUrl' => '', 'accept' => '*']],
            'dropzone: sent by hand' => ['dropzone', ['autoUpload' => false, 'multiple' => true, 'accept' => '*']],
            'dropzone: told in a toast' => ['dropzone', ['notify' => true, 'multiple' => true]],
        ];
        foreach (['default', 'solid', 'card', 'minimal', 'cover', 'avatar', 'odd'] as $variant) {
            $cases["dropzone: variant {$variant}"] = ['dropzone', ['variant' => $variant]];
        }
        foreach (['sm', 'md', 'lg'] as $size) {
            $cases["dropzone: size {$size}"] = ['dropzone', ['size' => $size, 'multiple' => true]];
            $cases["dropzone: size {$size}, in a list"] = ['dropzone', ['size' => $size, 'accept' => '*']];
        }

        return $cases;
    }

    /**
     * The file manager: its toolbar, its panels and its menus. Its entries, its trail and its
     * folders are its script's (x-for, x-if): the live states (tests/fixtures/file-manager-*.json),
     * whose clock is held on 13 May 2026.
     *
     * @return array<string, array{0: string, 1: array<string, mixed>}>
     */
    private static function fileManagers(): array
    {
        $few = [
            ['id' => 'docs', 'name' => 'Documents', 'type' => 'folder', 'modified' => '2026-05-12T09:00:00', 'children' => [
                ['id' => 'work', 'name' => 'Work', 'type' => 'folder', 'children' => [
                    ['id' => 'plan', 'name' => 'plan.docx', 'size' => 48_000, 'modified' => '2026-05-01T08:00:00'],
                ]],
                ['id' => 'notes', 'name' => 'notes.txt', 'size' => 420, 'modified' => '2026-05-13T09:50:00', 'url' => '/files/notes.txt'],
            ]],
            ['id' => 'pics', 'name' => 'Pictures', 'type' => 'folder', 'children' => []],
            ['id' => 'report', 'name' => 'report.pdf', 'size' => 1_250_000, 'modified' => '2026-05-13T07:00:00', 'url' => '/files/report.pdf'],
            ['id' => 'sunset', 'name' => 'sunset.jpg', 'size' => 2_400_000, 'modified' => '2025-08-20T18:30:00', 'url' => '/files/sunset.jpg', 'thumbnail' => '/thumbs/sunset.jpg', 'width' => 1600, 'height' => 900],
        ];
        $kinds = [
            ['id' => 1, 'name' => 'Projects', 'type' => 'folder', 'children' => [], 'starred' => true],
            ['id' => 2, 'name' => 'clip.mp4', 'size' => 90_000_000, 'modified' => '2026-05-12T20:00:00', 'url' => '/files/clip.mp4', 'thumbnail' => '/thumbs/clip.jpg', 'duration' => 83],
            ['id' => 3, 'name' => 'raw.mov', 'size' => 10, 'duration' => 3725],
            ['id' => 4, 'name' => 'song.mp3', 'size' => 4_100_000, 'url' => '/files/song.mp3', 'starred' => true],
            ['id' => 5, 'name' => 'budget.xlsx', 'size' => 0, 'modified' => 1_778_000_000],
            ['id' => 6, 'name' => 'backup.tar.gz', 'size' => 5_000],
            ['id' => 7, 'name' => 'app.ts', 'size' => 900, 'url' => '/files/app.ts'],
            ['id' => 8, 'name' => '<b>bold</b>.md', 'size' => 12],
            ['id' => 9, 'name' => 'LICENSE'],
            ['id' => 10, 'name' => 'unsafe.pdf', 'url' => 'javascript:alert(1)'],
            ['id' => 11, 'name' => 'photo.png', 'url' => '/files/photo.png'],
        ];
        $shortcuts = [['id' => 'home', 'label' => 'My files'], ['id' => 'recent', 'label' => 'Recent'], ['id' => 7]];
        $cases = [
            'file manager: default' => ['file-manager', ['items' => $few]],
            'file manager: nothing in it' => ['file-manager', []],
            'file manager: a grid' => ['file-manager', ['items' => $few, 'view' => 'grid']],
            'file manager: every kind' => ['file-manager', ['items' => $kinds, 'height' => '30rem']],
            'file manager: every kind, in a grid, starred' => ['file-manager', ['items' => $kinds, 'view' => 'grid', 'starrable' => true, 'thumbSize' => 5]],
            'file manager: starred' => ['file-manager', ['items' => $kinds, 'starrable' => true, 'sort' => 'size', 'direction' => 'desc']],
            'file manager: its look' => ['file-manager', ['items' => $few, 'size' => 'sm', 'rounded' => 'sm', 'shadow' => 'lg', 'color' => 'info', 'thumbSize' => 9]],
            'file manager: large' => ['file-manager', ['items' => $few, 'size' => 'lg', 'color' => '#c2410c', 'rounded' => 'none', 'thumbSize' => 0]],
            'file manager: in the order given' => ['file-manager', ['items' => $few, 'sort' => 'manual']],
            'file manager: nothing to choose or sort' => ['file-manager', ['items' => $few, 'selectable' => false, 'sortable' => false]],
            'file manager: a grid, nothing to choose or sort' => ['file-manager', ['items' => $few, 'view' => 'grid', 'selectable' => false, 'sortable' => false]],
            'file manager: one at a time' => ['file-manager', ['items' => $few, 'multiple' => false]],
            'file manager: read only' => ['file-manager', ['items' => $few, 'uploadable' => false, 'creatable' => false, 'deletable' => false, 'renamable' => false, 'downloadable' => false, 'details' => false]],
            'file manager: no search, no filters, no viewer' => ['file-manager', ['items' => $few, 'searchable' => false, 'filters' => false, 'preview' => false]],
            'file manager: a search of its own' => ['file-manager', ['items' => $few, 'searchPlaceholder' => 'Find a file', 'scopeToggle' => false, 'searchScope' => 'all']],
            'file manager: a search the app answers' => ['file-manager', ['items' => $few, 'searchMode' => 'remote', 'searchDelay' => 30]],
            'file manager: loading' => ['file-manager', ['loading' => true]],
            'file manager: a name for the top' => ['file-manager', ['items' => $few, 'rootLabel' => 'Team']],
            'file manager: a side panel' => ['file-manager', ['items' => $few, 'sidebar' => true]],
            'file manager: a side panel, shortcuts' => ['file-manager', ['items' => $few, 'sidebar' => true, 'shortcuts' => $shortcuts]],
            'file manager: the app adds and uploads' => ['file-manager', ['items' => $few, 'inlineCreate' => false, 'uploadPicker' => false]],
            'file manager: uploads only' => ['file-manager', ['items' => $few, 'creatable' => false]],
            'file manager: its attributes' => ['file-manager', ['items' => $few, 'id' => 'files', 'class' => 'max-w-3xl', 'data-test' => 'fm', 'height' => '20rem']],
        ];

        return $cases;
    }

    /**
     * The calendar: its months, its presets and what its plain words field answers are Alpine's
     * (x-for, x-if), in the live states (calendar-states.test.ts), whose clock is held on
     * 13 May 2026.
     */
    private static function calendars(): array
    {
        return [
            'calendar: default' => ['calendar', []],
            'calendar: a name, a day' => ['calendar', ['name' => 'day', 'value' => '2026-05-06']],
            'calendar: a date and time' => ['calendar', ['name' => 'day', 'value' => '2026-04-08T22:30:00.000000Z']],
            'calendar: a range, a name' => ['calendar', ['range' => true, 'name' => 'stay', 'value' => ['start' => '2026-05-08', 'end' => '2026-05-20T10:00']]],
            'calendar: an empty range' => ['calendar', ['range' => true, 'name' => 'stay']],
            'calendar: several, a name' => ['calendar', ['multiple' => true, 'name' => 'days', 'value' => ['2026-05-04', '2026-05-12T08:00', '2026-05-29']]],
            'calendar: bounds' => ['calendar', ['minDate' => '2026-05-11T09:30', 'maxDate' => '2026-06-17', 'name' => 'day']],
            'calendar: today out of bounds' => ['calendar', ['minDate' => '2026-05-20', 'showToday' => true]],
            'calendar: bounds in the past' => ['calendar', ['maxDate' => '2025-12-24']],
            'calendar: days off' => ['calendar', ['disabledDates' => ['2026-05-14', '2026-05-25'], 'disabledDaysOfWeek' => [0, '6'], 'value' => '2026-05-15']],
            'calendar: two months, a range' => ['calendar', ['months' => 2, 'range' => true, 'value' => ['start' => '2026-05-25', 'end' => '2026-06-04']]],
            'calendar: more months than it takes' => ['calendar', ['months' => 9, 'value' => '2026-05-06']],
            'calendar: menus' => ['calendar', ['captionLayout' => 'dropdown', 'fromYear' => 2020, 'toYear' => '2030', 'value' => '2026-05-06']],
            'calendar: menus, bounds' => ['calendar', ['captionLayout' => 'dropdowns', 'minDate' => '2025-11-10', 'maxDate' => '2026-08-20']],
            'calendar: menus need one month' => ['calendar', ['captionLayout' => 'dropdown', 'months' => 2]],
            'calendar: Monday first, French' => ['calendar', ['firstDayOfWeek' => 1, 'locale' => 'fr', 'value' => '2026-05-06']],
            'calendar: no outside days' => ['calendar', ['showOutsideDays' => false, 'value' => '2026-05-06']],
            'calendar: Today and Reset' => ['calendar', ['showToday' => true, 'showReset' => true, 'value' => '2026-02-06', 'name' => 'day']],
            'calendar: Today and Reset, a range' => ['calendar', ['showToday' => true, 'showReset' => true, 'range' => true, 'value' => ['start' => '2026-02-06', 'end' => '2026-02-09'], 'name' => 'stay']],
            'calendar: Today and Reset, several' => ['calendar', ['showToday' => true, 'showReset' => true, 'multiple' => true, 'value' => ['2026-02-06'], 'name' => 'days']],
            'calendar: presets' => ['calendar', ['presets' => ['Kick-off' => '2026-05-04', 'Launch' => '2026-07-01']]],
            'calendar: presets, a range' => ['calendar', ['range' => true, 'presets' => ['First week' => ['2026-05-01', '2026-05-07'], 'June' => ['start' => '2026-06-01', 'end' => '2026-06-30'], 'From June' => ['start' => '2026-06-01'], 'One day' => ['2026-05-20', '2026-05-20'], 'Last year' => ['2025-01-01', '2025-12-31']], 'name' => 'stay']],
            'calendar: presets, several' => ['calendar', ['multiple' => true, 'presets' => ['The fifth' => '2026-05-05', 'Two days' => ['2026-05-06', '2026-05-07']]]],
            'calendar: day labels, events' => ['calendar', ['dayLabels' => ['2026-05-06' => '€120', '2026-05-07' => 90], 'events' => ['2026-05-06' => [['title' => 'Standup'], ['title' => 'Review']], '2026-05-08' => true, '2026-05-09' => []], 'value' => '2026-05-06']],
            'calendar: disabled' => ['calendar', ['disabled' => true, 'value' => '2026-05-06', 'name' => 'day', 'showToday' => true, 'showReset' => true, 'presets' => ['Kick-off' => '2026-05-04'], 'natural' => true, 'captionLayout' => 'dropdown']],
            'calendar: plain words' => ['calendar', ['natural' => true, 'name' => 'day']],
            'calendar: plain words, a range' => ['calendar', ['natural' => true, 'range' => true, 'value' => ['start' => '2026-05-08', 'end' => '2026-05-10']]],
            'calendar: plain words, several, French' => ['calendar', ['natural' => true, 'multiple' => true, 'locale' => 'fr', 'firstDayOfWeek' => 1]],
            'calendar: plain words and a time' => ['calendar', ['natural' => true, 'naturalTime' => true]],
            'calendar: plain words, its hint, bounds' => ['calendar', ['natural' => true, 'naturalPlaceholder' => 'When?', 'minDate' => '2026-05-11']],
            'calendar: its attributes' => ['calendar', ['id' => 'when', 'class' => 'mx-auto', 'data-test' => 'cal']],
        ];
    }

    /**
     * The recurrence editor: each starts on a day held here (its root is keyed by its start, and
     * the default rule is its weekday), run as Alpine runs it in recurrence-{rules,choices,words,app}.test.ts.
     */
    private static function recurrences(): array
    {
        $day = '2026-05-13';

        return [
            'recurrence: default' => ['recurrence', ['start' => $day]],
            'recurrence: a name, a rule' => ['recurrence', ['start' => $day, 'name' => 'repeat', 'value' => 'FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=30;UNTIL=20260930T235959']],
            'recurrence: every month, French' => ['recurrence', ['start' => $day, 'locale' => 'fr', 'value' => 'FREQ=MONTHLY;INTERVAL=2;BYDAY=-1FR;BYHOUR=14;BYMINUTE=0;COUNT=6', 'showRule' => true]],
            'recurrence: every year, British' => ['recurrence', ['start' => $day, 'locale' => 'en-GB', 'value' => 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29', 'hourCycle' => 24]],
            'recurrence: optional, none' => ['recurrence', ['start' => $day, 'optional' => true, 'name' => 'repeat', 'showRule' => true]],
            'recurrence: some frequencies, a longest interval' => ['recurrence', ['start' => $day, 'frequencies' => ['yearly', 'monthly', 'hourly'], 'maxInterval' => 3, 'value' => 'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=31']],
            'recurrence: no words, no time, no end' => ['recurrence', ['start' => $day, 'natural' => false, 'time' => false, 'ends' => false, 'value' => 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0']],
            'recurrence: its own sentences, three dates' => ['recurrence', ['start' => $day, 'suggestions' => ['every day at noon', "l'été"], 'preview' => 3]],
            'recurrence: no sentences, nothing beside' => ['recurrence', ['start' => $day, 'suggestions' => false, 'preview' => 0, 'summary' => false]],
            'recurrence: no date left' => ['recurrence', ['start' => $day, 'value' => 'FREQ=DAILY;UNTIL=20260501T235959', 'preview' => 40]],
            'recurrence: disabled' => ['recurrence', ['start' => $day, 'disabled' => true, 'name' => 'repeat', 'value' => 'FREQ=DAILY']],
            'recurrence: size sm' => ['recurrence', ['start' => $day, 'size' => 'sm', 'rounded' => 'full']],
            'recurrence: size lg' => ['recurrence', ['start' => $day, 'size' => 'lg', 'rounded' => 'none']],
            'recurrence: size odd' => ['recurrence', ['start' => $day, 'size' => 'odd', 'rounded' => 'xl']],
            'recurrence: its attributes' => ['recurrence', ['start' => $day, 'class' => 'max-w-xl', 'id' => 'series', 'style' => 'margin: 4px', 'data-test' => 'yes', 'preview' => 0]],
        ];
    }

    /**
     * The date picker: its field and its calendar shut under it. What the field says, the months
     * and the hours are Alpine's, in the live states (date-picker-{days,times}.test.ts), whose
     * clock is held on 13 May 2026.
     */
    private static function datePickers(): array
    {
        return [
            'date picker: default' => ['date-picker', []],
            'date picker: a name, a day' => ['date-picker', ['name' => 'birthday', 'value' => '2026-05-06']],
            'date picker: a date and time' => ['date-picker', ['name' => 'birthday', 'value' => '2026-04-08T22:30:00.000000Z']],
            'date picker: a range, a name' => ['date-picker', ['range' => true, 'name' => 'stay', 'value' => ['start' => '2026-05-08', 'end' => '2026-05-20']]],
            'date picker: an empty range, French' => ['date-picker', ['range' => true, 'locale' => 'fr', 'firstDayOfWeek' => 1, 'natural' => true, 'placeholder' => 'Vos dates']],
            'date picker: several, a name' => ['date-picker', ['multiple' => true, 'name' => 'days', 'value' => ['2026-05-04', '2026-05-12']]],
            'date picker: bounds, a day off' => ['date-picker', ['minDate' => '2026-05-11', 'maxDate' => '2026-06-17', 'disabledDates' => ['2026-05-14', '2026-05-15']]],
            'date picker: plain words, their hint' => ['date-picker', ['natural' => true, 'naturalPlaceholder' => 'When?']],
            'date picker: disabled' => ['date-picker', ['disabled' => true, 'value' => '2026-05-06']],
            'date picker: a time' => ['date-picker', ['time' => true]],
            'date picker: a time, a name' => ['date-picker', ['time' => true, 'name' => 'at', 'value' => '2026-05-06T14:30']],
            'date picker: a time, a day only' => ['date-picker', ['time' => true, 'name' => 'at', 'value' => '2026-05-06']],
            'date picker: a time, a database value' => ['date-picker', ['time' => true, 'name' => 'at', 'value' => '2026-05-06 09:07:00', 'hourCycle' => 13, 'minuteStep' => 7]],
            'date picker: a time, French' => ['date-picker', ['time' => true, 'locale' => 'fr', 'firstDayOfWeek' => 1, 'value' => '2026-05-06T09:05']],
            'date picker: a time, bounds, a default' => ['date-picker', ['time' => true, 'hourCycle' => 24, 'minuteStep' => 15, 'defaultTime' => '09:00', 'minDate' => '2026-05-15T10:30', 'maxDate' => '2026-05-29T18:00']],
            'date picker: a time, days off' => ['date-picker', ['time' => true, 'disabledDates' => ['2026-05-13', '2026-05-14']]],
            'date picker: a time, disabled' => ['date-picker', ['time' => true, 'disabled' => true, 'value' => '2026-05-06T14:30']],
            'date picker: a time does not go with a range' => ['date-picker', ['time' => true, 'range' => true]],
            'date picker: its attributes' => ['date-picker', ['id' => 'when', 'class' => 'max-w-xs', 'data-test' => 'dp']],
        ];
    }

    /**
     * The flow: its nodes and its map are Alpine's (x-for), its connections its script's, all in
     * the live states (tests/fixtures/flow-states.json); here its frame, its settings (x-data,
     * read by that test) and the icons it renders for the script.
     */
    private static function flows(): array
    {
        $steps = [
            'nodes' => [
                ['id' => 'w1', 'type' => 'trigger', 'position' => ['x' => 16, 'y' => 168], 'data' => ['label' => 'Submit', 'description' => 'Form sent', 'color' => '#6366f1', 'icon' => '▶', 'trigger' => true]],
                ['id' => 'w2', 'position' => ['x' => 284, 'y' => 168], 'data' => ['label' => 'Review', 'description' => 'Route <b>decision</b>', 'color' => 'amber', 'icon' => '<i>', 'outputs' => [['id' => 'ok', 'label' => 'true'], ['id' => 'ko', 'label' => 'false']]]],
                ['id' => 'w3', 'type' => 'step', 'position' => ['x' => 552, 'y' => 48], 'data' => ['label' => 'Approved', 'status' => 'ok', 'icon' => 'mail', 'variant' => 'soft']],
                ['id' => 'w4', 'type' => 'step', 'position' => ['x' => 552, 'y' => 288], 'data' => ['label' => 'Rejected', 'description' => 'Ask changes', 'status' => 'On hold', 'color' => 'red;background:red', 'disabled' => true]],
            ],
            'edges' => [
                ['id' => 'e1', 'source' => 'w1', 'target' => 'w2'],
                ['id' => 'e2', 'source' => 'w2', 'target' => 'w3', 'sourceHandle' => 'ok', 'animated' => true, 'label' => '3 <items>'],
                ['source' => 'w2', 'target' => 'w4', 'sourceHandle' => 'ko'],
            ],
        ];
        $agent = [
            'shape' => 'node',
            'nodes' => [
                ['id' => 'note', 'type' => 'note', 'position' => ['x' => 0, 'y' => -20], 'width' => 220, 'height' => 120, 'data' => ['label' => 'Calendar assistant', 'text' => 'It reads your calendar.']],
                ['id' => 'chat', 'type' => 'trigger', 'position' => ['x' => 40, 'y' => 200], 'data' => ['label' => 'Chat message', 'description' => 'When received', 'icon' => 'mail', 'color' => 'violet', 'status' => 'success']],
                ['id' => 'agent', 'type' => 'agent', 'position' => ['x' => 240, 'y' => 200], 'data' => ['label' => 'AI Agent', 'icon' => 'settings', 'status' => 'running', 'steps' => ['plan', 'calendar', 'reply']]],
                ['id' => 'model', 'type' => 'sub', 'position' => ['x' => 176, 'y' => 400], 'data' => ['label' => 'Chat Model', 'icon' => 'star', 'color' => 'emerald']],
                ['id' => 'tool', 'type' => 'sub', 'position' => ['x' => 440, 'y' => 400], 'data' => ['label' => 'Calendar', 'image' => 'data:image/gif;base64,R0lGODlhAQABAAAAACw=']],
                ['id' => 'reply', 'position' => ['x' => 560, 'y' => 200], 'data' => ['label' => 'Send reply', 'icon' => 'arrow-right', 'status' => 'error']],
            ],
            'edges' => [
                ['id' => 'e1', 'source' => 'chat', 'target' => 'agent', 'status' => 'success', 'label' => '1 item'],
                ['id' => 'e2', 'source' => 'agent', 'target' => 'reply', 'status' => 'running'],
                ['id' => 'e3', 'source' => 'model', 'target' => 'agent', 'sourceHandle' => 'ai', 'targetHandle' => 'model'],
            ],
        ];
        $tables = [
            'nodes' => [
                ['id' => 'customers', 'type' => 'table', 'position' => ['x' => 0, 'y' => 0], 'data' => ['label' => 'customers', 'description' => 'source', 'icon' => 'user', 'rows' => [['id' => 'id', 'type' => 'uuid', 'key' => 'pk'], ['id' => 'country', 'label' => 'Country', 'type' => 'text'], 'email']]],
                ['id' => 'orders', 'type' => 'table', 'position' => ['x' => 360, 'y' => 80], 'data' => ['label' => 'orders', 'rows' => [['id' => 'customer_id', 'type' => 'uuid', 'key' => 'fk'], ['id' => 'country']]]],
            ],
            'edges' => [
                ['id' => 'e1', 'source' => 'customers', 'target' => 'orders', 'sourceHandle' => 'id', 'targetHandle' => 'customer_id'],
                ['id' => 'e2', 'source' => 'customers', 'target' => 'orders', 'sourceHandle' => 'country', 'targetHandle' => 'country'],
            ],
        ];

        return [
            'flow: empty' => ['flow', []],
            'flow: steps' => ['flow', $steps],
            'flow: an agent' => ['flow', $agent],
            'flow: tables' => ['flow', ['height' => '26rem', ...$tables]],
            'flow: the signal theme' => ['flow', ['theme' => 'signal', ...$agent]],
            'flow: to look at' => ['flow', ['nodesDraggable' => false, 'nodesConnectable' => false, 'elementsSelectable' => false, 'zoomOnWheelScroll' => false, 'backgroundClasses' => 'grid', 'toolbarClasses' => 'top right', 'edgeType' => 'smoothstep', ...$steps]],
            'flow: only looked at' => ['flow', ['connectable' => false, 'nodeActions' => false, 'trace' => false, 'showMinimap' => false, 'showToolbar' => false, 'backgroundClasses' => 'none', 'autoCenter' => false, 'panOnDrag' => false, 'panOnScroll' => false, 'zoomOnPinch' => false, ...$steps]],
            'flow: every setting' => ['flow', ['height' => '70vh', 'minZoom' => 0.5, 'maxZoom' => 1.5, 'fitViewOnInit' => false, 'autoCenter' => true, 'connectable' => false, 'nodesConnectable' => true, 'direction' => 'tb', 'snapToGrid' => false, 'gridSize' => 24, 'edgeType' => 'bezier', 'defaultEdgeAnimated' => true, 'theme' => 'signal', 'shape' => 'card', 'variant' => 'outline', ...$steps]],
            'flow: settings as text' => ['flow', ['minZoom' => '0.3', 'maxZoom' => '2x', 'gridSize' => '24px', 'variant' => 'solid']],
            'flow: names it does not know' => ['flow', ['theme' => 'neon', 'shape' => 'blob', 'variant' => 'glass']],
            'flow: icons for later' => ['flow', ['icons' => ['star', 'mail', 'star', 'x', '<b>']]],
            'flow: places left out' => ['flow', ['nodes' => [['id' => 'a'], ['id' => 'b', 'type' => 'trigger'], ['id' => 'c', 'data' => ['label' => 'C']], ['id' => 'd']], 'edges' => [['source' => 'a', 'target' => 'b'], ['source' => 'c', 'target' => 'gone']]]],
            'flow: its attributes' => ['flow', ['id' => 'pipeline', 'class' => 'shadow-sm', 'data-test' => 'flow']],
            'flow: a style' => ['flow', ['height' => '320px', 'style' => 'max-width: 40rem']],
        ];
    }

    /**
     * The editor: its menus, panels and dialogs are all in the page from the start; what its
     * x-for and x-if draw, and the document itself, are in the live states
     * (editor-states.test.ts), which start from these cases.
     */
    private static function editors(): array
    {
        return [
            'editor: default' => ['editor', []],
            'editor: a name, a document' => ['editor', ['name' => 'body', 'value' => '<p>Hello world.</p>', 'documentTitle' => 'Notes', 'placeholder' => 'Write here', 'author' => 'Ada Lovelace']],
            'editor: JSON' => ['editor', ['name' => 'body', 'mode' => 'json', 'value' => ['type' => 'doc', 'content' => [['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [['type' => 'text', 'text' => 'Tree']]], ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Bold', 'marks' => [['type' => 'bold']]]]]]]]],
            'editor: disabled' => ['editor', ['name' => 'body', 'value' => '<p>Read only.</p>', 'disabled' => true]],
            'editor: menus only, its attributes' => ['editor', ['toolbar' => false, 'ruler' => false, 'id' => 'doc', 'data-test' => 'ed', 'class' => 'mt-4']],
            'editor: the pages alone' => ['editor', ['menubar' => false, 'toolbar' => false, 'ruler' => false, 'statusbar' => false, 'value' => '<p>Alone.</p>']],
        ];
    }

    /**
     * The event calendar: its days, hours and events are Alpine's (x-for, x-if), in the live states
     * (event-calendar-states.test.ts). Each case has its date: without one the view writes the
     * server's day in x-data.
     */
    private static function eventCalendars(): array
    {
        $day = ['date' => '2026-05-13'];
        $events = [
            ['id' => 1, 'title' => 'Standup', 'start' => '2026-05-13 09:00', 'end' => '2026-05-13 09:30', 'color' => 'emerald', 'location' => 'Room 2'],
            ['title' => 'Fair', 'start' => '2026-05-14', 'end' => '2026-05-16', 'allDay' => true],
        ];

        return [
            'event calendar: default' => ['event-calendar', $day],
            'event calendar: a day and its hour' => ['event-calendar', ['date' => '2026-05-13T22:30:00', 'events' => $events]],
            'event calendar: week' => ['event-calendar', $day + ['view' => 'week', 'events' => $events]],
            'event calendar: day' => ['event-calendar', $day + ['view' => 'day', 'events' => $events]],
            'event calendar: agenda' => ['event-calendar', $day + ['view' => 'agenda', 'events' => $events]],
            'event calendar: two views, out of order' => ['event-calendar', $day + ['views' => ['day', 'month']]],
            'event calendar: a view it does not offer' => ['event-calendar', $day + ['views' => ['week', 'agenda'], 'view' => 'month']],
            'event calendar: one view, no switcher' => ['event-calendar', $day + ['views' => ['week'], 'view' => 'week']],
            'event calendar: one view, as text' => ['event-calendar', $day + ['views' => 'agenda']],
            'event calendar: odd views' => ['event-calendar', $day + ['views' => ['year'], 'view' => 'decade']],
            'event calendar: office hours' => ['event-calendar', $day + ['view' => 'week', 'hourStart' => 8, 'hourEnd' => '18', 'scrollTo' => 9]],
            'event calendar: hours out of bounds' => ['event-calendar', $day + ['view' => 'day', 'hourStart' => 30, 'hourEnd' => -2, 'scrollTo' => 40]],
            'event calendar: a small month beside' => ['event-calendar', $day + ['showMiniCalendar' => true]],
            'event calendar: a small month, Monday first, French' => ['event-calendar', $day + ['showMiniCalendar' => true, 'firstDayOfWeek' => 1, 'locale' => 'fr']],
            'event calendar: small' => ['event-calendar', $day + ['size' => 'sm', 'rounded' => 'none', 'shadow' => 'none']],
            'event calendar: large' => ['event-calendar', $day + ['size' => 'lg', 'rounded' => 'xl', 'shadow' => 'lg', 'view' => 'week']],
            'event calendar: odd looks' => ['event-calendar', $day + ['size' => 'odd', 'rounded' => 'odd', 'shadow' => 'odd']],
            'event calendar: its height' => ['event-calendar', $day + ['height' => 'calc(100vh - 4rem)']],
            'event calendar: its attributes' => ['event-calendar', $day + ['id' => 'team', 'class' => 'w-full', 'data-test' => 'agenda']],
            'event calendar: worked with' => ['event-calendar', $day + ['editable' => true, 'details' => true, 'events' => $events]],
            'event calendar: a month worked with' => ['event-calendar', $day + ['editable' => true, 'details' => true, 'views' => ['month']]],
            'event calendar: a week worked with' => ['event-calendar', $day + ['editable' => true, 'views' => ['week'], 'view' => 'week', 'hourStart' => 7, 'hourEnd' => 20]],
            'event calendar: a day by the half hour' => ['event-calendar', $day + ['editable' => true, 'snap' => 30, 'views' => ['day'], 'view' => 'day', 'hourStart' => 8, 'hourEnd' => 18]],
            'event calendar: a card, nothing to change' => ['event-calendar', $day + ['details' => true, 'views' => ['month']]],
        ];
    }

    private static function timeGrids(): array
    {
        $morning = ['days' => ['mon', 'tue'], 'start' => 8, 'end' => 10];
        $slots = [['day' => 'mon', 'start' => '08:00', 'end' => '09:00']];
        // Three days of five hours, for the live states.
        $office = ['days' => ['mon', 'tue', 'wed'], 'firstDay' => 'mon', 'start' => 8, 'end' => 13];

        return [
            'time grid: default' => ['time-grid', []],
            'time grid: French, a week from Monday' => ['time-grid', ['locale' => 'fr', 'start' => '08:00', 'end' => '10:00']],
            'time grid: half hours, down the page' => ['time-grid', ['step' => 30, 'days' => ['mon', 'sun']]],
            'time grid: half hours across a long day' => ['time-grid', ['step' => 30, 'days' => ['mon'], 'orientation' => 'rows', 'start' => 6, 'end' => 22, 'hourCycle' => 24]],
            'time grid: quarter hours' => ['time-grid', ['step' => '15', 'orientation' => 'columns', 'hourCycle' => 24] + $morning],
            'time grid: hours down the page' => ['time-grid', ['orientation' => 'columns', 'hourCycle' => '12'] + $morning],
            'time grid: hours off the step' => ['time-grid', ['days' => ['wed'], 'start' => '08:20', 'end' => '10:10', 'step' => 30]],
            'time grid: hours the wrong way round' => ['time-grid', ['days' => ['wed'], 'start' => '10:00', 'end' => '09:00']],
            'time grid: odd hours, step and look' => ['time-grid', ['days' => ['wed'], 'start' => 'noon', 'end' => '3:00:00', 'step' => 20, 'orientation' => 'odd', 'hourCycle' => 13, 'size' => 'odd', 'rounded' => 'odd']],
            'time grid: until midnight' => ['time-grid', ['days' => ['wed'], 'start' => 22, 'end' => '24:00']],
            'time grid: days in any order, from Wednesday' => ['time-grid', ['days' => ['fri', 'mon', 'wed'], 'firstDay' => 'wed'] + $morning],
            'time grid: days with labels of their own' => ['time-grid', ['days' => ['tue' => 'Tuesday 2', 'mon' => 'Monday 1'], 'firstDay' => 'mon'] + $morning],
            'time grid: rooms' => ['time-grid', ['days' => ['a' => 'Room A', 'studio' => 'Studio']] + $morning],
            'time grid: rooms as a list' => ['time-grid', ['days' => ['Room A', 'mon']] + $morning],
            'time grid: levels' => ['time-grid', ['levels' => ['on' => 'Live', 'boost' => ['label' => 'Boost', 'color' => 'rose'], 'x' => ['color' => '#123456'], 'y' => 'Four', 'z' => 'Five', 'q' => 'Six']] + $morning],
            'time grid: levels as a list, no clear button' => ['time-grid', ['levels' => ['Low', 'High'], 'clearable' => false] + $morning],
            'time grid: nothing over it' => ['time-grid', ['clearable' => false] + $morning],
            'time grid: a value and a name' => ['time-grid', ['name' => 'slots', 'value' => $slots] + $morning],
            'time grid: hours that cannot be picked' => ['time-grid', ['disabled' => $slots, 'format' => 'days', 'selection' => 'paint'] + $morning],
            'time grid: locked' => ['time-grid', ['disabled' => true, 'value' => $slots] + $morning],
            'time grid: read only' => ['time-grid', ['readonly' => true, 'value' => $slots] + $morning],
            'time grid: small' => ['time-grid', ['size' => 'sm', 'rounded' => 'none', 'color' => 'emerald'] + $morning],
            'time grid: large' => ['time-grid', ['size' => 'lg', 'rounded' => 'xl', 'color' => '#ff0000'] + $morning],
            'time grid: three days' => ['time-grid', ['name' => 'slots'] + $office],
            'time grid: three days, down the page, by day' => ['time-grid', ['orientation' => 'columns', 'format' => 'days', 'hourCycle' => 24] + $office],
            'time grid: three days, some hours blocked' => ['time-grid', ['disabled' => [['day' => 'tue', 'start' => '09:00', 'end' => '11:00'], ['day' => 'wed', 'start' => '12:30', 'end' => '13:00'], ['day' => 'mon', 'start' => '08:00', 'end' => '13:00']]] + $office],
            'time grid: three days, two levels' => ['time-grid', ['levels' => ['on' => 'Live', 'boost' => ['label' => 'Boost', 'color' => 'rose']], 'name' => 'slots'] + $office],
            'time grid: three days, painted' => ['time-grid', ['selection' => 'paint'] + $office],
            'time grid: three days, read only' => ['time-grid', ['readonly' => true, 'name' => 'slots'] + $office],
            'time grid: three days, locked' => ['time-grid', ['disabled' => true] + $office],
            'time grid: two rooms, two levels, painted' => ['time-grid', ['days' => ['a' => 'Room A', 'b' => 'Room B'], 'start' => 8, 'end' => 12, 'selection' => 'paint', 'levels' => ['Low', 'High'], 'name' => 'plan', 'hourCycle' => 24]],
            'time grid: its attributes' => ['time-grid', ['id' => 'week', 'class' => 'mt-2', 'style' => 'max-width: 40rem', 'aria-label' => 'Opening hours'] + $morning],
        ];
    }

    /**
     * The kanban: its columns and cards are Alpine's (x-for), in the live states
     * (kanban-states.test.ts).
     */
    private static function kanbans(): array
    {
        $board = [
            ['title' => 'To do', 'cards' => [['id' => 1, 'title' => 'Plan'], ['id' => 2, 'title' => 'Write'], ['id' => 3, 'title' => 'Draw']]],
            ['title' => 'Doing', 'cards' => [['id' => 4, 'title' => 'Build'], ['id' => 5, 'title' => 'Test']]],
            ['title' => 'Done', 'cards' => []],
        ];
        $rich = [
            ['title' => 'Backlog', 'description' => 'What comes next', 'class' => 'w-80', 'color' => '#0ea5e9', 'limit' => 3, 'action' => ['label' => 'Add a card', 'icon' => true], 'cards' => [
                ['id' => 'a', 'title' => 'Audit', 'subtitle' => 'Q2', 'description' => 'Every page.', 'badge' => 'High', 'meta' => ['3 files', 12], 'footer' => 'Due Friday', 'dueDate' => 'Friday', 'overdue' => true, 'logo' => '/acme.png', 'assignee' => ['name' => 'Ada Lovelace', 'src' => '/ada.png']],
                ['id' => 'b', 'title' => '<b>Bold</b> & co', 'badge' => 'bug', 'badgeTone' => 'Warning', 'color' => '#8b5cf6', 'meta' => 'One chip', 'assignee' => 'Grace Brewster Hopper'],
                ['id' => 'c', 'assignee' => ['name' => 'Zoe', 'initials' => 'zzz']],
                ['id' => 'd', 'title' => 'Shared', 'dueDate' => '2 Jan', 'assignee' => 'Not her', 'assignees' => ['Ada Lovelace', '', ['name' => 'Grace Hopper', 'src' => '/grace.png'], ['initials' => 'at'], 'Linus', 'Margaret Hamilton']],
            ]],
            ['title' => 'Review', 'emptyState' => 'Nothing to review', 'limit' => 4, 'cards' => null, 'action' => ['label' => 'New', 'class' => 'mt-2', 'attributes' => ['class' => 'w-full', 'data-column' => 'review', 'title' => 'New card']]],
            ['cards' => [['title' => 'No id'], ['title' => 'No id either', 'assignee' => ['initials' => 'x']]], 'action' => ['icon' => true]],
        ];

        return [
            'kanban: no column' => ['kanban', []],
            'kanban: no column, its words, its attributes' => ['kanban', ['emptyState' => 'Nothing here', 'variant' => 'odd', 'id' => 'board', 'class' => 'mt-4', 'data-test' => 'kb']],
            'kanban: three columns' => ['kanban', ['columns' => $board]],
            'kanban: one column' => ['kanban', ['columns' => [$board[0]]]],
            'kanban: everything a card holds' => ['kanban', ['columns' => $rich]],
            'kanban: colorful' => ['kanban', ['columns' => $rich, 'variant' => 'colorful', 'showCount' => false]],
            'kanban: compact, cards and columns that stay' => ['kanban', ['columns' => $board, 'variant' => 'compact', 'draggable' => false, 'draggableColumns' => false, 'emptyState' => 'Empty', 'maxHeight' => 320]],
            'kanban: columns that scroll' => ['kanban', ['columns' => $board, 'maxHeight' => '20rem', 'style' => 'color: red']],
            'kanban: flat, columns that stay' => ['kanban', ['columns' => $board, 'variant' => 'flat', 'draggableColumns' => false]],
            'kanban: outlined, cards that stay' => ['kanban', ['columns' => $board, 'variant' => 'outlined', 'draggable' => false]],
            'kanban: its cards clicked' => ['kanban', ['columns' => $board, 'onCardClick' => 'openCard']],
            'kanban: its cards clicked, that stay' => ['kanban', ['columns' => $board, 'onCardClick' => 'openCard', 'draggable' => false, 'draggableColumns' => false]],
        ];
    }

    /**
     * The wizard and its parts, bound to a Livewire component (bound(), below). On the first
     * step: the rest, and what the server does, is in the live states (wizard-states.test.ts).
     */
    private static function wizards(): array
    {
        $panels = fn (int $count) => array_map(fn (int $n) => ['wizard.step', ['step' => $n], "Panel {$n}"], range(1, $count));
        $whole = fn (array $steps, array $navigation, int $count) => [['wizard.steps', $steps], ...$panels($count), ['wizard.navigation', $navigation]];
        $rich = [
            ['label' => 'Account', 'description' => 'Who you are', 'icon' => 'user'],
            ['label' => 'Team <b>', 'description' => 'Who comes along'],
            ['label' => 'Look', 'icon' => 'swatch'],
            'Review',
        ];

        return [
            'wizard: tabs' => ['wizard', ['steps' => ['Account', 'Team', 'Review']], $whole([], [], 3)],
            'wizard: tabs, icons and descriptions, primary' => ['wizard', ['steps' => $rich, 'color' => 'primary', 'id' => 'onboarding'], $whole(['label' => 'Setup'], ['showCounter' => true], 4)],
            'wizard: pills' => ['wizard', ['steps' => $rich, 'color' => 'teal', 'size' => 'sm'], $whole(['variant' => 'pills'], ['previousLabel' => 'Before', 'nextLabel' => 'After', 'finishLabel' => 'Send'], 4)],
            'wizard: markers' => ['wizard', ['steps' => ['Account', 'Team', 'Review']], $whole(['variant' => 'default'], [], 3)],
            'wizard: markers, icons and descriptions, large, success' => ['wizard', ['steps' => $rich, 'color' => 'success', 'size' => 'lg'], $whole(['variant' => 'default'], [], 4)],
            'wizard: markers, small, a colour it does not know' => ['wizard', ['steps' => $rich, 'color' => 'odd', 'size' => 'sm', 'linear' => false], $whole(['variant' => 'stepper'], [], 4)],
            'wizard: vertical markers, a heading' => ['wizard', ['steps' => $rich, 'orientation' => 'vertical', 'size' => 'odd'], $whole(['variant' => 'default', 'heading' => 'Setup', 'subheading' => 'Four steps'], [], 4)],
            'wizard: vertical tabs' => ['wizard', ['steps' => $rich, 'orientation' => 'vertical', 'color' => 'danger'], $whole(['heading' => 'Setup'], [], 4)],
            'wizard: vertical pills' => ['wizard', ['steps' => $rich, 'orientation' => 'vertical'], $whole(['variant' => 'pills', 'subheading' => 'Four steps'], [], 4)],
            'wizard: a last word, links' => ['wizard', ['steps' => ['Account', 'Team', 'Review', 'Done'], 'totalSteps' => 3, 'id' => 'signup'], $whole(['variant' => 'default'], ['showCounter' => true, 'showCancel' => true, 'cancelUrl' => '/home', 'cancelLabel' => 'Leave', 'completeUrl' => '/dashboard', 'completeVariant' => 'outline'], 4)],
            'wizard: any step' => ['wizard', ['steps' => ['Account', 'Team', 'Review'], 'linear' => false], $whole([], ['showPrevious' => false, 'completeLabel' => 'Again'], 3)],
            'wizard: buttons of other looks' => ['wizard', ['steps' => ['Account', 'Team']], $whole([], ['previousVariant' => 'ghost', 'nextVariant' => 'success', 'finishVariant' => 'danger', 'showCancel' => true, 'cancelUrl' => '/home', 'cancelVariant' => 'outline', 'showCompleteButton' => false], 2)],
            'wizard: no Next, a Cancel that goes nowhere' => ['wizard', ['steps' => ['Account', 'Team']], $whole([], ['showNext' => false, 'showCancel' => true], 2)],
            'wizard: its attributes' => ['wizard', ['steps' => ['Account', 'Team'], 'id' => 'w', 'class' => 'max-w-lg', 'data-test' => 'wz'], [
                ['wizard.steps', ['class' => 'px-2', 'data-test' => 'steps']],
                ['wizard.step', ['step' => 1, 'class' => 'p-4', 'data-test' => 'step'], 'Panel 1'],
                ['wizard.navigation', ['class' => 'border-t', 'data-test' => 'navigation']],
            ]],
            'wizard: nothing given' => ['wizard', [], $whole([], ['showCounter' => true], 1)],
            'wizard steps: on their own' => ['wizard.steps', ['steps' => ['One', 'Two'], 'variant' => 'default']],
            'wizard step: on its own' => ['wizard.step', ['step' => 1], 'Panel'],
            'wizard navigation: on its own' => ['wizard.navigation', ['showCounter' => true]],
        ];
    }

    /** What a wizard is bound to: @entangle asks for the Livewire component around it. */
    private static function bound(string $name, string $blade): string
    {
        if (! str_starts_with($name, 'wizard')) {
            return Blade::render($blade);
        }

        view()->share('__livewire', new class
        {
            public function getId(): string
            {
                return 'wizard';
            }
        });

        try {
            return Blade::render($blade);
        } finally {
            view()->share('__livewire', null);
        }
    }

    /** Each tag color and variant, as the tags input's partial draws a tag (its text is Alpine's). */
    private static function tagColors(): array
    {
        $cases = [];
        foreach (['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'odd'] as $color) {
            foreach (['rounded', 'pill'] as $variant) {
                $cases["tags input tag: {$color}, {$variant}"] = "<x-neura::tags-input.tag tagColor=\"{$color}\" tagVariant=\"{$variant}\" />";
            }
        }

        return $cases;
    }

    /**
     * The color picker: its swatches are Alpine's (x-for) and what it shows is set by its script,
     * both in the live states (color-states.test.ts). Its attributes are not drawn (the view
     * forwards none but wire:model and x-model, to its hidden input).
     */
    private static function colorPickers(): array
    {
        return [
            'color picker: default' => ['color-picker', []],
            'color picker: a token, a name' => ['color-picker', ['value' => 'red-500', 'name' => 'color']],
            'color picker: hex, label, hint, left icon' => ['color-picker', ['value' => '#3B82F6', 'label' => 'Brand', 'hint' => 'Pick one', 'leftIcon' => 'swatch']],
            'color picker: rgb' => ['color-picker', ['value' => 'rgb(16, 185, 129)']],
            'color picker: disabled with a value' => ['color-picker', ['value' => 'red-500', 'disabled' => true, 'name' => 'tint']],
            'color picker: own colors' => ['color-picker', ['colors' => [['token' => 'brand-500', 'hex' => '#ff6600'], ['token' => 'ink', 'hex' => '#111111'], ['hex' => '#00ff88']], 'value' => 'brand-500', 'placeholder' => 'Pick a color']],
            'color picker: popup right, small, menu' => ['color-picker', ['popupAlign' => 'right', 'popupSize' => 'sm', 'popupVariant' => 'menu', 'size' => 'lg', 'rounded' => 'full', 'shadow' => 'none', 'class' => 'max-w-sm']],
            'color picker: popup large, compact' => ['color-picker', ['popupSize' => 'lg', 'popupVariant' => 'compact', 'size' => 'sm', 'rounded' => 'none', 'shadow' => 'lg']],
            'color picker: popup extra small' => ['color-picker', ['popupSize' => 'xs']],
            'color picker: odd sizes' => ['color-picker', ['popupSize' => 'odd', 'popupVariant' => 'odd', 'size' => 'odd', 'popupAlign' => 'odd']],
            'color picker: a value it cannot read' => ['color-picker', ['value' => 'nope']],
            'color picker: its attributes' => ['color-picker', ['id' => 'tint', 'data-test' => 'picker']],
        ];
    }

    /**
     * The phone input: its countries are Alpine's (x-if, x-for) and its flag, dial code and
     * placeholder are set by its script, all in the live states (phone-states.test.ts).
     */
    private static function phoneInputs(): array
    {
        return [
            'phone input: default' => ['phone-input', []],
            'phone input: a name, France' => ['phone-input', ['name' => 'phone', 'defaultCountry' => 'FR']],
            'phone input: no flag, no dial code, no search' => ['phone-input', ['showFlags' => false, 'showDialCode' => false, 'searchable' => false]],
            'phone input: some countries' => ['phone-input', ['onlyCountries' => ['FR', 'BE', 'CH'], 'preferredCountries' => ['CH'], 'defaultCountry' => 'BE']],
            'phone input: one left out, its default' => ['phone-input', ['excludeCountries' => ['US'], 'defaultCountry' => 'US']],
            'phone input: disabled, invalid, sizes' => ['phone-input', ['disabled' => true, 'invalid' => true, 'size' => 'lg', 'rounded' => 'full', 'shadow' => 'none']],
            'phone input: placeholders, its attributes' => ['phone-input', ['placeholder' => 'Your number', 'searchPlaceholder' => 'Find a country', 'id' => 'tel', 'data-test' => 'phone', 'class' => 'mt-2', 'required' => true]],
            'phone input: no preferred countries' => ['phone-input', ['preferredCountries' => []]],
            'phone input: no format, no check on blur' => ['phone-input', ['autoFormat' => false, 'validateOnBlur' => false, 'size' => 'sm', 'rounded' => 'none']],
            'phone input: a size it does not know' => ['phone-input', ['size' => 'odd', 'rounded' => 'odd', 'shadow' => 'odd']],
        ];
    }

    /** The time dial: its cities are Alpine's (x-for), drawn in the live states (form-states.test.ts). */
    private static function timeDials(): array
    {
        $three = [
            ['id' => 'par', 'name' => 'Paris', 'code' => 'par', 'offset' => 60],
            ['id' => 'nyc', 'name' => 'New York', 'code' => 'NYC', 'offset' => -300],
            ['id' => 'tyo', 'name' => 'Tokyo', 'code' => 'TYO', 'offset' => 540],
        ];

        return [
            'time dial: default' => ['time-dial', []],
            'time dial: three cities' => ['time-dial', ['cities' => $three, 'value' => 720, 'name' => 'meeting']],
            'time dial: 24 hours, a home' => ['time-dial', ['cities' => $three, 'value' => 900, 'homeId' => 'nyc', 'hourCycle' => 24, 'workingHours' => [480, 1020], 'weekday' => 5]],
            'time dial: limits' => ['time-dial', ['cities' => $three, 'value' => 660, 'min' => 600, 'max' => 900, 'label' => 'Call']],
            'time dial: night hours' => ['time-dial', ['cities' => $three, 'value' => 60, 'workingHours' => [1320, 360]]],
            'time dial: long days' => ['time-dial', ['cities' => $three, 'value' => 600, 'workingHours' => [300, 1260]]],
            'time dial: all day' => ['time-dial', ['cities' => $three, 'value' => 1430, 'workingHours' => [0, 0], 'weekday' => 0]],
            'time dial: half hours' => ['time-dial', ['cities' => [['id' => 'del', 'name' => 'Delhi', 'code' => 'DEL', 'offset' => 330], ['id' => 'lon', 'name' => 'London', 'code' => 'LON', 'offset' => 0], ['id' => 'sjo', 'name' => 'St John\'s', 'code' => 'SJO', 'offset' => -150]], 'value' => 0]],
            'time dial: six cities, odd ones' => ['time-dial', ['cities' => [
                ['id' => 'a', 'name' => 'A', 'code' => 'aa', 'offset' => '90.7'],
                ['name' => 'No id', 'code' => 'NO', 'offset' => 0],
                ['id' => 7, 'name' => 'Seven', 'offset' => -60],
                ['id' => 'c', 'name' => 'C', 'code' => 'cc', 'offset' => 600],
                ['id' => 'd', 'name' => 'D', 'code' => 'dd', 'offset' => -600],
                ['id' => 'e', 'name' => 'E', 'code' => 'ee', 'offset' => 0],
            ], 'value' => '300.9', 'hourCycle' => '24']],
            'time dial: a home not listed' => ['time-dial', ['cities' => $three, 'homeId' => 'zz', 'value' => -90]],
            'time dial: its class' => ['time-dial', ['cities' => $three, 'class' => 'max-w-3xl', 'data-test' => 'dial', 'id' => 'dial']],
        ];
    }

    /** The tree: its rows are Alpine's (x-for), drawn in the live states (data-states.test.ts). */
    private static function trees(): array
    {
        $items = [
            ['id' => 'src', 'type' => 'folder', 'name' => 'src', 'children' => [
                ['id' => 'app', 'type' => 'file', 'name' => 'app.ts', 'icon' => 'code'],
                ['id' => 'logo', 'type' => 'file', 'name' => 'logo.png', 'icon' => 'image'],
                ['id' => 'lib', 'type' => 'folder', 'name' => 'lib', 'children' => [
                    ['id' => 'util', 'type' => 'file', 'name' => 'util.ts'],
                ]],
            ]],
            ['id' => 'docs', 'type' => 'folder', 'name' => 'docs', 'label' => 'Documents', 'badge' => '2', 'children' => [
                ['id' => 'guide', 'type' => 'document', 'name' => 'guide.md'],
                ['id' => 'shot', 'type' => 'document', 'name' => 'shot.png', 'icon' => 'image', 'iconClass' => 'text-sky-500'],
            ]],
            ['id' => 'empty', 'type' => 'folder', 'name' => 'empty', 'children' => []],
            ['id' => 'readme', 'type' => 'file', 'label' => 'Read me', 'name' => 'README.md', 'badge' => 'new'],
        ];

        return [
            'tree: files and folders' => ['tree', ['items' => $items]],
            'tree: all open' => ['tree', ['items' => $items, 'expandAll' => true]],
            'tree: selectable' => ['tree', ['items' => $items, 'expandAll' => true, 'selectable' => true]],
            'tree: many selected' => ['tree', ['items' => $items, 'expandAll' => true, 'selectable' => true, 'multiSelect' => true]],
            'tree: small, ghost' => ['tree', ['items' => $items, 'expandAll' => true, 'selectable' => true, 'size' => 'sm', 'variant' => 'ghost']],
            'tree: large, bordered' => ['tree', ['items' => $items, 'expandAll' => true, 'selectable' => true, 'size' => 'lg', 'variant' => 'bordered']],
            'tree: odd size and variant' => ['tree', ['items' => $items, 'expandAll' => true, 'selectable' => true, 'size' => 'xl', 'variant' => 'neon']],
            'tree: no icons' => ['tree', ['items' => $items, 'expandAll' => true, 'showIcons' => false]],
            'tree: folders only' => ['tree', ['items' => $items, 'expandAll' => true, 'onlyFolders' => true]],
            'tree: empty' => ['tree', []],
            'tree: its class' => ['tree', ['items' => $items, 'class' => 'max-w-xs border', 'data-test' => 'files']],
            'tree: its id' => ['tree', ['items' => $items, 'id' => 'files']],
        ];
    }

    /** The activity rings. */
    private static function rings(): array
    {
        $metrics = [
            ['id' => 'move', 'label' => 'Move', 'unit' => 'kcal', 'goal' => 500],
            ['id' => 'steps', 'label' => 'Steps', 'unit' => 'steps', 'goal' => 8000, 'color' => 'sky'],
            ['id' => 'stand', 'label' => 'Stand', 'unit' => 'h', 'goal' => 12, 'color' => '#f59e0b'],
        ];
        $days = [
            ['id' => 'mon', 'label' => 'Monday', 'short' => 'M', 'values' => ['move' => 320, 'steps' => 9000, 'stand' => 6]],
            ['id' => 'tue', 'label' => 'Tuesday', 'short' => 'T', 'values' => ['move' => 650, 'steps' => 4000, 'stand' => 12]],
            ['id' => 'wed', 'label' => 'Wednesday', 'short' => 'W', 'values' => ['move' => 1200, 'steps' => 0]],
        ];

        return [
            'activity rings: default' => ['activity-rings', []],
            'activity rings: three goals, three days' => ['activity-rings', ['metrics' => $metrics, 'days' => $days]],
            'activity rings: a day given' => ['activity-rings', ['metrics' => $metrics, 'days' => $days, 'day' => 'mon']],
            'activity rings: a day not there' => ['activity-rings', ['metrics' => $metrics, 'days' => $days, 'day' => 'sun']],
            'activity rings: one focused' => ['activity-rings', ['metrics' => $metrics, 'days' => $days, 'day' => 'tue', 'focused' => 'steps']],
            'activity rings: its label, class' => ['activity-rings', ['metrics' => array_slice($metrics, 0, 2), 'days' => array_slice($days, 0, 1), 'label' => 'Today', 'class' => 'mt-2', 'id' => 'rings']],
            'activity rings: odd metrics' => ['activity-rings', ['metrics' => [
                ['id' => 'a', 'label' => 'Hsl', 'unit' => 'u', 'goal' => '10', 'color' => 'hsl(200, 50%, 50%)'],
                ['label' => 'No id', 'goal' => 5],
                ['id' => 'b', 'label' => 'Var', 'goal' => 0, 'color' => 'var(--color-rose-500)'],
                ['id' => 'c', 'label' => 'Rgb', 'unit' => 'x', 'goal' => 2.5, 'color' => 'rgb(10, 20, 30)'],
                ['id' => 'd', 'label' => 'Blank', 'unit' => 'y', 'goal' => 4, 'color' => ''],
                ['id' => 'e', 'label' => 'Fifth', 'goal' => 1],
            ], 'days' => [['id' => 'one', 'label' => 'One', 'short' => '1', 'values' => ['a' => 25, 'c' => 1.25, 'd' => 3]], ['label' => 'No id'], ['id' => 'two', 'short' => '2']]]],
            'activity rings: no days' => ['activity-rings', ['metrics' => $metrics]],
        ];
    }

    /** The building blocks: box, stack, grid, col, form, brand. */
    private static function blocks(): array
    {
        $cases = ['box: default' => ['box', [], 'Body']];
        foreach (['default', 'bordered', 'muted', 'card', 'odd'] as $variant) {
            $cases["box: variant {$variant}"] = ['box', ['variant' => $variant], 'Body'];
        }
        foreach (['none', 'xs', 'sm', 'default', 'lg', 'xl'] as $size) {
            $cases["box: padding {$size}"] = ['box', ['padding' => $size], 'Body'];
            $cases["box: gap {$size}"] = ['box', ['gap' => $size], 'Body'];
        }
        foreach (['auto', 'full', 'fit', 'sm', 'md', 'lg', 'xl', 'odd'] as $width) {
            $cases["box: width {$width}"] = ['box', ['width' => $width], 'Body'];
        }
        foreach (['block', 'flex', 'inline', 'inline-flex', 'grid', 'odd'] as $display) {
            $cases["box: display {$display}"] = ['box', ['display' => $display], 'Body'];
        }
        $cases['box: flex, horizontal'] = ['box', ['display' => 'flex', 'direction' => 'horizontal'], 'Body'];
        $cases['box: inline-flex, horizontal'] = ['box', ['display' => 'inline-flex', 'direction' => 'horizontal'], 'Body'];
        foreach (['static', 'relative', 'absolute', 'fixed', 'sticky'] as $position) {
            $cases["box: position {$position}"] = ['box', ['position' => $position], 'Body'];
            $cases["stack: position {$position}"] = ['stack', ['position' => $position], 'Body'];
        }
        foreach (['none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl', 'full', 'odd'] as $rounded) {
            $cases["box: rounded {$rounded}"] = ['box', ['rounded' => $rounded], 'Body'];
            $cases["stack: rounded {$rounded}"] = ['stack', ['rounded' => $rounded], 'Body'];
        }

        $cases['stack: default'] = ['stack', [], 'Body'];
        $cases['stack: horizontal'] = ['stack', ['direction' => 'horizontal'], 'Body'];
        foreach (['none', 'xs', 'sm', 'md', 'lg', 'xl'] as $size) {
            $cases["stack: gap {$size}"] = ['stack', ['gap' => $size], 'Body'];
            $cases["stack: padding {$size}"] = ['stack', ['padding' => $size], 'Body'];
            $cases["stack: margin {$size}"] = ['stack', ['margin' => $size], 'Body'];
        }
        $cases['stack: padding odd'] = ['stack', ['padding' => 'odd'], 'Body'];
        foreach (['flex', 'inline-flex', 'block', 'grid', 'contents', 'odd'] as $display) {
            $cases["stack: display {$display}"] = ['stack', ['display' => $display], 'Body'];
            $cases["stack: display {$display}, horizontal"] = ['stack', ['display' => $display, 'direction' => 'horizontal', 'justify' => 'center'], 'Body'];
        }
        foreach (['start', 'center', 'end', 'stretch', 'odd'] as $align) {
            $cases["stack: align {$align}"] = ['stack', ['align' => $align], 'Body'];
        }
        foreach (['start', 'center', 'end', 'between', 'around', 'odd'] as $justify) {
            $cases["stack: justify {$justify}"] = ['stack', ['justify' => $justify], 'Body'];
        }

        foreach (['full', 'auto', 'fit', 'odd'] as $width) {
            $cases["stack: width {$width}"] = ['stack', ['width' => $width], 'Body'];
            $cases["stack: width {$width}, horizontal"] = ['stack', ['width' => $width, 'direction' => 'horizontal'], 'Body'];
        }
        foreach (['box', 'stack', 'grid'] as $component) {
            $cases["{$component}: a list"] = [$component, ['as' => 'ul'], 'Body'];
            $cases["{$component}: a link"] = [$component, ['as' => 'a', 'href' => '/docs'], 'Body'];
            $cases["{$component}: no such tag"] = [$component, ['as' => 'a b'], 'Body'];
            // What the class says wins over the prop, unless it only says it from a breakpoint.
            $cases["{$component}: a width and a position in the class"] = [$component, ['class' => 'absolute w-10'], 'Body'];
            $cases["{$component}: a size in the class"] = [$component, ['class' => 'relative size-10'], 'Body'];
            $cases["{$component}: a width from a breakpoint"] = [$component, ['class' => 'sm:w-auto lg:sticky min-w-0'], 'Body'];
        }
        $cases['grid: gap and alignment in the class'] = ['grid', ['class' => 'gap-3 items-baseline justify-items-end'], 'Body'];
        $cases['grid: both alignments in the class'] = ['grid', ['class' => 'place-items-center'], 'Body'];
        $cases['grid: default'] = ['grid', [], 'Body'];
        foreach ([1, 2, 3, 4, 5, 6, 7, 12, 13] as $cols) {
            $cases["grid: {$cols} columns"] = ['grid', ['cols' => $cols], 'Body'];
        }
        foreach ([1, 4, 12, 13] as $cols) {
            $cases["grid: {$cols} columns, not responsive"] = ['grid', ['cols' => $cols, 'responsive' => false], 'Body'];
        }
        foreach (['auto-fit', 'auto-fill', 'auto', '[200px_1fr]', 'repeat(3,1fr)', 'minmax(0,1fr)', 'abc', '0', '-2', '3.7', '4'] as $cols) {
            $cases["grid: columns {$cols}"] = ['grid', ['cols' => $cols], 'Body'];
        }
        $cases['grid: breakpoints'] = ['grid', ['cols' => 6, 'sm' => 1, 'md' => 4, 'lg' => 5, 'xl' => 6], 'Body'];
        $cases['grid: up to 2xl'] = ['grid', ['cols' => 2, 'lg' => 4, 'xl' => 6, '2xl' => 8], 'Body'];
        $cases['grid: a list of tracks'] = ['grid', ['cols' => '200px minmax(0,1fr)'], 'Body'];
        $cases['grid: md like sm'] = ['grid', ['cols' => 4, 'sm' => 3, 'md' => 3], 'Body'];
        $cases['grid: md like sm, as a string'] = ['grid', ['cols' => 4, 'sm' => '3', 'md' => 3], 'Body'];
        $cases['grid: out of range'] = ['grid', ['cols' => 4, 'sm' => 0, 'md' => 13, 'lg' => 20, 'xl' => -1], 'Body'];
        $cases['grid: breakpoint not a number'] = ['grid', ['cols' => 4, 'sm' => 'abc', 'md' => '10x'], 'Body'];
        foreach (['none', 'xs', 'sm', 'md', 'lg', 'xl'] as $gap) {
            $cases["grid: gap {$gap}"] = ['grid', ['gap' => $gap], 'Body'];
        }
        foreach (['start', 'center', 'end', 'stretch', 'odd'] as $align) {
            $cases["grid: align {$align}"] = ['grid', ['align' => $align], 'Body'];
            $cases["grid: justify {$align}"] = ['grid', ['justify' => $align], 'Body'];
        }
        foreach ([1, 13, 14, 0, '3'] as $line) {
            $cases["grid: col start {$line}"] = ['grid', ['colStart' => $line], 'Body'];
            $cases["grid: col end {$line}"] = ['grid', ['colEnd' => $line], 'Body'];
        }

        $cases['col: default'] = ['col', [], 'Body'];
        $cases['col: span'] = ['col', ['span' => 4], 'Body'];
        $cases['col: span auto'] = ['col', ['span' => 'auto'], 'Body'];
        $cases['col: span full'] = ['col', ['span' => 'full'], 'Body'];
        $cases['col: start and end'] = ['col', ['start' => 2, 'end' => 'auto'], 'Body'];
        $cases['col: start auto'] = ['col', ['start' => 'auto', 'end' => 5], 'Body'];
        $cases['col: breakpoints'] = ['col', ['sm' => 2, 'md' => 3, 'lg' => 4, 'xl' => 6], 'Body'];
        $cases['col: up to 2xl'] = ['col', ['span' => 12, 'xl' => 6, '2xl' => 4], 'Body'];
        $cases['col: to the last line'] = ['col', ['start' => '3', 'end' => 'rest'], 'Body'];
        $cases['col: rows'] = ['col', ['rowSpan' => 2, 'rowStart' => 1, 'rowEnd' => 3], 'Body'];
        $cases['col: row span auto'] = ['col', ['rowSpan' => 'auto'], 'Body'];
        $cases['col: not responsive'] = ['col', ['span' => 3, 'responsive' => false], 'Body'];

        $cases['form: default'] = ['form', [], 'Body'];
        foreach (['get', 'GET', 'post', 'put', 'PATCH', 'delete', 'odd'] as $method) {
            $cases["form: method {$method}"] = ['form', ['method' => $method], 'Body'];
        }
        $cases['form: action'] = ['form', ['action' => '/save'], 'Body'];
        $cases['form: spacing'] = ['form', ['spacing' => 'space-y-2'], 'Body'];

        $cases['brand: default'] = ['brand', []];
        $cases['brand: name'] = ['brand', ['name' => 'Acme']];
        $cases['brand: logo'] = ['brand', ['logo' => '/logo.svg', 'alt' => 'Acme']];
        $cases['brand: link'] = ['brand', ['href' => '/home', 'target' => '_blank', 'name' => 'Acme']];
        foreach (['left', 'center', 'right', 'odd'] as $align) {
            $cases["brand: align {$align}"] = ['brand', ['align' => $align, 'name' => 'Acme']];
        }

        return $cases;
    }

    /**
     * The chart (<neura::chart>): its frame and its empty canvas. What the script draws is in the
     * live states (tests/fixtures/chart-states.json), from the cases with data.
     */
    private static function nativeCharts(): array
    {
        $months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
        $two = ['labels' => $months, 'datasets' => [
            ['label' => '2023', 'data' => [12, 19, 3, 5, 2, 3], 'borderColor' => 'rgb(99, 102, 241)', 'backgroundColor' => 'rgba(99, 102, 241, 0.1)', 'fill' => true],
            ['label' => '2024', 'data' => [2, 3, 20, 5, 1, 4], 'borderColor' => '#8b5cf6', 'fill' => false],
        ]];
        $shares = ['labels' => ['Desktop', 'Mobile', 'Tablet'], 'datasets' => [['data' => [60, 30, 10], 'backgroundColor' => ['rgb(99, 102, 241)', 'rgb(139, 92, 246)', 'rgb(168, 85, 247)']]]];
        $quarters = ['labels' => ['Q1', 'Q2', 'Q3', 'Q4'], 'datasets' => [['label' => 'Sales', 'data' => [12, 19, 15, 25], 'backgroundColor' => 'rgba(99, 102, 241, 0.8)']]];

        return [
            'chart: no data' => ['chart', []],
            'chart: line' => ['chart', ['data' => $two]],
            'chart: line, no colour, dots, no grid' => ['chart', ['data' => ['labels' => $months, 'datasets' => [['data' => [1200, 1900.5, 300, 0, 2500, 800]]]], 'options' => ['elements' => ['line' => ['borderWidth' => 4], 'point' => ['radius' => 3]], 'fillOpacity' => 0.5, 'scales' => ['y' => ['grid' => ['display' => false]]]]]],
            'chart: bar' => ['chart', ['type' => 'bar', 'height' => '200px', 'data' => $quarters]],
            'chart: bar, two series, a title' => ['chart', ['type' => 'bar', 'data' => $two, 'options' => ['title' => 'Two years', 'barGap' => 0.1]]],
            'chart: bar, a colour a value, no legend' => ['chart', ['type' => 'bar', 'data' => ['labels' => ['A', 'B', 'C'], 'datasets' => [['label' => 'Sales', 'data' => [45, 78, 32], 'backgroundColor' => ['rgba(99, 102, 241, 0.8)', 'rgba(139, 92, 246, 0.8)', 'rgba(192, 38, 211, 0.8)']]]], 'options' => ['plugins' => ['title' => ['display' => true, 'text' => 'Monthly Sales Report'], 'legend' => ['display' => false]]]]],
            'chart: bar, under zero' => ['chart', ['type' => 'bar', 'data' => ['labels' => ['A', 'B', 'C', 'D'], 'datasets' => [['label' => 'Net', 'data' => [4, -3, null, 0]]]]]],
            'chart: pie' => ['chart', ['type' => 'pie', 'height' => '240px', 'data' => $shares]],
            'chart: doughnut' => ['chart', ['type' => 'doughnut', 'height' => '240px', 'data' => $shares]],
            'chart: donut, a hole, a title' => ['chart', ['type' => 'donut', 'data' => $shares, 'options' => ['cutout' => 0.8, 'title' => 'Visits by source']]],
            'chart: waffle' => ['chart', ['type' => 'waffle', 'height' => '380px', 'data' => $shares, 'options' => ['unit' => 'TWh', 'title' => 'Electricity generation, 2023']]],
            'chart: waffle, five by four' => ['chart', ['type' => 'waffle', 'data' => ['labels' => ['One', 'Two'], 'datasets' => [['data' => [3, 1]]]], 'options' => ['rows' => 5, 'columns' => 4, 'showLegend' => false]]],
            'chart: slope' => ['chart', ['type' => 'slope', 'height' => '420px', 'options' => ['startLabel' => 'Q1', 'endLabel' => 'Q2', 'unit' => '%', 'title' => 'Conversion by channel'], 'data' => ['datasets' => [['label' => 'Email', 'data' => [3.1, 4.6], 'borderColor' => 'rgb(99, 102, 241)'], ['label' => 'Direct', 'data' => [3.9, 3.7]], ['label' => 'Organic search', 'data' => [3.4, 3.6]], ['label' => 'Paid social', 'data' => [1.9, 1.3]]]]]],
            'chart: text that is no JSON' => ['chart', ['type' => 'bar', 'data' => 'nonsense', 'options' => 'nonsense']],
            'chart: minimal' => ['chart', ['variant' => 'minimal', 'height' => '10rem', 'data' => $two]],
            'chart: card' => ['chart', ['variant' => 'card', 'data' => $two]],
            'chart: an unknown variant' => ['chart', ['variant' => 'odd', 'data' => $two]],
            'chart: its attributes' => ['chart', ['id' => 'sales', 'role' => 'img', 'aria-label' => 'Sales', 'data-test' => 'chart', 'data' => $two]],
            'chart: its class and style' => ['chart', ['class' => 'w-96', 'style' => 'margin: 4px', 'data' => $two]],
        ];
    }

    /**
     * The map (<neura::map>): its frame, its buttons and the empty viewport its script draws in
     * (the live states: tests/fixtures/map-states.json). The data is the kit's own small world,
     * in the page: no case is ever drawn from the network.
     */
    private static function maps(): array
    {
        $square = fn (string $code, string $name, float $lng, float $lat, float $side, array $more = []): array => [
            'type' => 'Feature',
            'properties' => ['ISO_A2_EH' => $code, 'NAME' => $name, 'NAME_FR' => $name.' (fr)', 'LABELRANK' => 2, 'MIN_LABEL' => 1, ...$more],
            'geometry' => ['type' => 'Polygon', 'coordinates' => [[[$lng, $lat], [$lng + $side, $lat], [$lng + $side, $lat + $side], [$lng, $lat + $side], [$lng, $lat]]]],
        ];
        $world = ['type' => 'FeatureCollection', 'features' => [
            $square('AA', 'Alphaland', -40, 0, 30),
            $square('BB', 'Betaland', 0, 10, 30),
            $square('CC', 'Gammaland', 40, -30, 40),
        ]];
        $lake = $square('-99', 'Lake', 10, 20, 8);
        $place = fn (string $name, float $lng, float $lat, int $people, string $region): array => [
            'type' => 'Feature',
            'properties' => ['name' => $name, 'iso_a2' => 'BB', 'pop_max' => $people, 'adm1name' => $region],
            'geometry' => ['type' => 'Point', 'coordinates' => [$lng, $lat]],
        ];
        $places = ['type' => 'FeatureCollection', 'features' => [$place('Bravo', 6, 16, 900000, 'South'), $place('Élan', 24, 32, 400000, 'North'), $place('Port Bay', 25, 14, 100000, 'South')]];
        $pins = [
            ['lat' => 15, 'lng' => -25, 'label' => 'Office', 'popup' => 'Head <b>office</b>', 'id' => 7],
            ['lat' => -10, 'lng' => 60, 'color' => 'danger'],
            ['lat' => 40, 'lng' => 10, 'label' => 'Depot', 'color' => '#f97316'],
        ];
        $own = ['land' => $world, 'lakes' => false];
        // A country in parts, some of them far away.
        $parts = fn (string $code, string $name, array ...$squares): array => [
            ...$square($code, $name, 0, 0, 1),
            'geometry' => ['type' => 'MultiPolygon', 'coordinates' => array_map(fn (array $at): array => $square('', '', ...$at)['geometry']['coordinates'], $squares)],
        ];
        $wide = [
            'land' => ['type' => 'FeatureCollection', 'features' => [$square('AA', 'Alphaland', -40, 0, 30), $parts('DD', 'Deltaland', [0, 10, 30], [32, 12, 2], [100, -40, 5], [-120, 40, 3])]],
            'lakes' => false,
            'country' => 'DD',
            'cities' => ['type' => 'FeatureCollection', 'features' => array_map(fn (array $city): array => [...$city, 'properties' => [...$city['properties'], 'iso_a2' => 'DD']], [...$places['features'], $place('Farport', 102, -38, 90000, 'Isle')])],
            'cityValues' => ['bravo' => 120, 'farport' => 30],
            'markers' => [['lat' => -36, 'lng' => 104, 'label' => 'Station', 'popup' => 'Out there'], $pins[2]],
            'territories' => [['name' => 'Far Isle', 'box' => [98, -42, 107, -33]], ['name' => 'High Isle', 'box' => ['-122', 38, -115, 45]], ['name' => 'Nowhere']],
        ];
        $france = ['land' => ['type' => 'FeatureCollection', 'features' => [$parts('FR', 'France', [0, 43, 6], [-54, 3, 2], [-61.6, 16, 0.5])]], 'lakes' => false, 'country' => 'FR', 'cities' => false];

        $tiny = ['land' => ['type' => 'FeatureCollection', 'features' => [$square('AA', 'Alphaland', -40, 0, 30), $parts('MT', 'Malta', [14.3, 35.8, 0.25], [14.15, 36, 0.1])]], 'lakes' => false, 'country' => 'MT', 'cities' => false];

        return [
            'map: default' => ['map', []],
            'map: its own world' => ['map', $own],
            'map: values, markers' => ['map', [...$own, 'lakes' => $lake, 'values' => ['AA' => 10, 'BB' => 90.5, 'CC' => 40], 'markers' => $pins, 'height' => '320px']],
            'map: framed on its data' => ['map', [...$own, 'values' => ['BB' => 1], 'fit' => true, 'graticule' => false, 'labels' => false]],
            'map: colours, details, selected' => ['map', [...$own, 'colors' => ['AA' => 'success', 'betaland' => 'red-500', 'CC' => '#123456'], 'details' => ['AA' => 'One line', 'BB' => ['Two', 'lines'], 'CC' => ['title' => 'A title', 'lines' => ['Under it']]], 'selected' => ['BB']]],
            'map: an overlay' => ['map', [...$own, 'geojson' => $square('ZZ', 'Zone', -10, -20, 20, ['id' => 'z1', 'title' => 'Zone one']), 'valueKey' => 'id', 'nameKey' => 'title', 'values' => ['z1' => 3]]],
            'map: an overlay by URL, no land' => ['map', ['land' => false, 'lakes' => false, 'geojson' => 'https://geo.test/overlay.json', 'nameKey' => ['title', 'name'], 'valueKey' => ['ref']]],
            'map: a country, its cities' => ['map', [...$own, 'country' => 'bb', 'cities' => $places, 'cityValues' => ['bravo' => 120, 'elan' => 30]]],
            'map: a country, its cities, no zones' => ['map', [...$own, 'country' => 'BB', 'cities' => $places, 'zones' => false]],
            'map: a country, the cities of the config' => ['map', ['country' => 'fr']],
            'map: a country, no city' => ['map', [...$own, 'country' => 'BB', 'cities' => false]],
            'map: a country in parts' => ['map', ['land' => ['type' => 'FeatureCollection', 'features' => [$parts('DD', 'Deltaland', [0, 10, 30], [32, 12, 2], [38, 14, 2], [56, 0, 12], [100, -40, 5], [-120, 40, 3])]], 'lakes' => false, 'country' => 'DD', 'cities' => false]],
            'map: a small country' => ['map', [...$tiny, 'country' => 'FJ', 'land' => ['type' => 'FeatureCollection', 'features' => [$parts('FJ', 'Fiji', [177.5, -18.5, 1.2], [-179.8, -17, 0.4], [-170, -17, 0.4])]]]],
            'map: a tiny country' => ['map', $tiny],
            'map: a tiny country, its closest zoom' => ['map', [...$tiny, 'maxZoom' => 8]],
            'map: cities, no country' => ['map', [...$own, 'cities' => true]],
            'map: far territories beside their country' => ['map', $wide],
            'map: far territories, divisions' => ['map', [...$wide, 'cities' => null, 'divisions' => 'states', 'drillDown' => 'adm2']],
            'map: far territories at their own place' => ['map', [...$france, 'territories' => 'apart']],
            'map: far territories of a country that has none' => ['map', [...$own, 'country' => 'BB', 'cities' => false, 'territories' => true]],
            'map: far territories without a country' => ['map', [...$own, 'territories' => true]],
            'map: far territories without a place' => ['map', [...$france, 'territories' => [['name' => 'Nowhere'], ['box' => [1, 2, 'x', 4]]]]],
            'map: far territories, no controls' => ['map', [...$france, 'territories' => true, 'controls' => false]],
            'map: divisions, a finer level in them' => ['map', [...$own, 'country' => 'bb', 'divisions' => 'states', 'drillDown' => 'adm2', 'values' => ['BB-S' => 12, 'NORTH' => 30], 'highlight' => 'orange']],
            'map: divisions by name' => ['map', [...$own, 'country' => 'BB', 'divisions' => 'adm1', 'labelKey' => 'name', 'highlight' => 'warning-600']],
            'map: divisions, no label, an odd level inside' => ['map', [...$own, 'country' => 'BB', 'divisions' => 'states', 'labelKey' => 'none', 'drillDown' => 'states', 'highlight' => '#ff0000']],
            'map: divisions without a country' => ['map', [...$own, 'divisions' => 'states', 'drillDown' => 'adm1']],
            'map: looks to choose from' => ['map', [...$own, 'mapStyle' => 'atlas', 'mapStyles' => ['standard', 'atlas', 'dots', 'nope']]],
            'map: one look offered' => ['map', [...$own, 'mapStyles' => ['dots']]],
            'map: dots' => ['map', [...$own, 'mapStyle' => 'dots', 'values' => ['AA' => 1]]],
            'map: an unknown look' => ['map', [...$own, 'mapStyle' => 'nope', 'mapStyles' => 'paper']],
            'map: its view, its zooms' => ['map', [...$own, 'center' => [48.85, 2.35], 'zoom' => 3.5, 'minZoom' => 2, 'maxZoom' => 5, 'scrollZoom' => false]],
            'map: no controls, minimal' => ['map', [...$own, 'controls' => false, 'variant' => 'minimal', 'height' => '20rem', 'label' => 'Our offices']],
            'map: its attributes' => ['map', [...$own, 'id' => 'offices', 'data-test' => 'map', 'class' => 'w-96']],
            'map: its style' => ['map', [...$own, 'style' => 'margin: 4px', 'height' => '320px']],
        ];
    }

    /**
     * The network map (<neura::network-map>): its frame, its bars and the empty viewport its script
     * draws in (the live states: tests/fixtures/network-states.json).
     */
    private static function networks(): array
    {
        $team = [
            ['id' => 'ines', 'name' => 'Inès Roche'],
            ['id' => 2, 'name' => 'Tom Adler', 'short' => 'T. A.', 'color' => 'success', 'avatar' => ''],
            ['id' => 'mina', 'name' => 'Mina', 'avatar' => 'https://img.test/mina.png', 'color' => '#7c3aed'],
        ];
        $groups = [
            ['id' => 'blue', 'name' => 'Blue Works', 'logo' => 'https://img.test/blue.svg', 'people' => [
                ['id' => 'ada', 'name' => 'Ada Berg', 'role' => 'CEO', 'strength' => 'strong', 'note' => 'Met last week', 'links' => ['ines', 2]],
                ['id' => 'noe', 'name' => 'Noé Costa', 'role' => 'Buyer', 'strength' => 'weak', 'links' => ['ines', 'ines', 'nobody']],
                ['id' => 'lina', 'name' => 'Lina', 'strength' => 'unknown', 'links' => ['mina']],
            ]],
            ['id' => 7, 'name' => 'North Bank', 'color' => 'orange-600', 'people' => [
                ['id' => 'ada', 'name' => 'Omar Diallo', 'strength' => 'cold', 'links' => [2]],
            ]],
            ['id' => 'quiet', 'name' => 'Quiet Labs'],
        ];
        $own = ['team' => $team, 'groups' => $groups];

        return [
            'network map: default' => ['network-map', []],
            'network map: a team, its groups' => ['network-map', $own],
            'network map: one group alone' => ['network-map', [...$own, 'focused' => 'blue', 'height' => '400px']],
            'network map: a group that is not there' => ['network-map', [...$own, 'focused' => 'nope']],
            'network map: its own strengths' => ['network-map', [...$own, 'strengths' => [['id' => 'strong', 'label' => 'Client', 'color' => 'success'], ['id' => 'weak', 'label' => 'Prospect', 'color' => 'orange-600'], ['id' => 'cold', 'color' => '#123456'], ['id' => 1, 'label' => 'None']], 'teamLabel' => 'Sales']],
            'network map: no bars, minimal' => ['network-map', [...$own, 'controls' => false, 'legend' => false, 'variant' => 'minimal', 'height' => '20rem', 'label' => 'Our contacts']],
            'network map: its zooms' => ['network-map', [...$own, 'minZoom' => 0.5, 'maxZoom' => 4, 'scrollZoom' => true, 'height' => 320]],
            'network map: odd data' => ['network-map', ['team' => [['name' => 'No id'], ['id' => 'x']], 'groups' => [['id' => 'g', 'people' => [['id' => 'p'], ['name' => 'No id'], ['id' => '']]], ['id' => null]]]],
            'network map: its attributes' => ['network-map', [...$own, 'id' => 'contacts', 'data-test' => 'network', 'class' => 'w-96']],
            'network map: its style' => ['network-map', [...$own, 'style' => 'margin: 4px', 'height' => '320px']],
        ];
    }

    /** The Blade tag for a described case: strings as they are, the rest as PHP expressions. */
    /** `$slot`: text, or child components given as [component, props, slot] each. */
    public static function tag(string $component, array $props, string|array|null $slot): string
    {
        $attributes = '';
        foreach ($props as $name => $value) {
            $attribute = self::ATTRIBUTES[$component][$name] ?? Str::kebab($name);
            $attributes .= match (true) {
                $value === true => " {$attribute}",
                // As a template writes it: Blade passes the text as it is, entities and all.
                is_string($value) => str_contains($value, '"')
                    ? throw new \InvalidArgumentException("{$component}: a \" in {$name} cannot be written as an attribute")
                    : " {$attribute}=\"{$value}\"",
                default => " :{$attribute}=\"".var_export($value, true).'"',
            };
        }

        $inner = is_array($slot)
            ? implode('', array_map(fn (array $child) => self::tag($child[0], $child[1], $child[2] ?? null), $slot))
            : ($slot === null ? null : e($slot));

        return $inner === null
            ? "<x-neura::{$component}{$attributes} />"
            : "<x-neura::{$component}{$attributes}>{$inner}</x-neura::{$component}>";
    }

    public function test_the_views_render_the_frozen_markup(): void
    {
        $results = [];

        foreach (self::cases() as $name => $blade) {
            $results[] = ['name' => $name, 'blade' => $blade, 'html' => trim(Blade::render($blade))];
        }
        foreach (self::described() as $name => $case) {
            [$component, $props] = $case;
            $slot = $case[2] ?? null;
            $blade = self::tag($component, $props, $slot);
            $results[] = [
                'name' => $name,
                'blade' => $blade,
                'component' => $component,
                'props' => (object) $props,
                'slot' => $slot,
                'html' => trim(self::bound($name, $blade)),
            ];
        }

        // A text @js() writes ('…'): Laravel 13 leaves an é as it is where 12 writes \u00e9, the same to JavaScript.
        foreach ($results as $i => $result) {
            $results[$i]['html'] = preg_replace_callback(
                "/('|&#039;)[^'\"<>&]*\\1/",
                fn (array $text) => preg_replace_callback('/(?<!\\\\)\\\\u(?!00[0-7])([0-9a-f]{4})/', fn (array $match) => mb_chr(hexdec($match[1])), $text[0]),
                $result['html'],
            );
            // An app's style after a view's own that ends with no `;`: the older Laravel 12 (12.41) joins them with none, the newer add it.
            $results[$i]['html'] = preg_replace('/(style="--nk-filter-round: [^;"]*\)) (?=[a-z-]+:)/', '$1; ', $results[$i]['html']);
        }

        // A tag left as it was (a broken case, or a view that prints one) is no render to freeze.
        foreach ($results as $result) {
            $this->assertDoesNotMatchRegularExpression('/<(x-)?neura::/', $result['html'], $result['name'].': a component tag was left unrendered');
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            // The random ids (the sparkline's gradient, the radio group's label, a switch's
            // uuid without a name, a navigation group's label): frozen as one name each, so a rewrite changes nothing it did not change.
            foreach ($results as $i => $result) {
                $results[$i]['html'] = preg_replace(self::RANDOM, self::FROZEN, $result['html']);
            }
            file_put_contents(
                self::FIXTURE,
                json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);
        // Alpine's x-data payloads, and the random ids, frozen as one name each.
        $strip = fn (string $html) => preg_replace(['/\sx-data="[^"]*"/', ...self::RANDOM], [' x-data=""', ...self::FROZEN], $html);

        $this->assertSame(array_column($frozen, 'name'), array_column($results, 'name'), 'The fixture lists other cases: rewrite it.');

        foreach ($frozen as $i => $expected) {
            // The package tests build their side from the entry: what it describes must be current too.
            $described = fn (array $entry) => json_decode(json_encode(array_diff_key($entry, ['html' => true]), JSON_THROW_ON_ERROR), true);
            $this->assertSame($described($expected), $described($results[$i]), $expected['name'].': the case changed; rewrite the fixture.');
            $this->assertSame($strip($expected['html']), $strip($results[$i]['html']), $expected['name']);
        }
    }

    /**
     * The filters: their chips are Alpine's (x-for), in the live states (filters-states.test.ts).
     * Every filter has its id: the view makes a random one otherwise.
     */
    private static function filterBars(): array
    {
        $fields = [
            ['key' => 'status', 'label' => 'Status', 'icon' => 'bolt', 'options' => [['value' => 'active', 'label' => 'Active', 'color' => '#22c55e'], ['value' => 'inactive', 'label' => 'Inactive', 'color' => '#a1a1aa']]],
            ['key' => 'priority', 'label' => 'Priority', 'type' => 'multiselect', 'options' => [['value' => 'low', 'label' => 'Low', 'icon' => 'flag'], ['value' => 'high', 'label' => 'High'], ['value' => 'urgent', 'label' => 'Urgent']]],
            ['key' => 'full_name', 'type' => 'text', 'placeholder' => 'Enter a name'],
            ['key' => 'age', 'type' => 'number'],
            ['key' => 'zip', 'label' => 'Zip code', 'type' => 'tags', 'placeholder' => 'A code'],
            ['key' => 'words', 'label' => 'Words', 'type' => 'tags'],
        ];
        $value = [
            ['id' => 'f1', 'field' => 'status', 'operator' => 'is', 'values' => ['active']],
            ['id' => 'f2', 'field' => 'priority', 'values' => ['low', 'urgent']],
            ['id' => 'f3', 'field' => 'full_name', 'operator' => 'starts_with', 'values' => ['ada']],
            ['id' => 'f4', 'field' => 'age', 'operator' => 'at_least', 'values' => ['18']],
            ['id' => 'f5', 'field' => 'zip', 'values' => ['75', '92', '13']],
        ];
        $cases = [
            'filters: default' => ['filters', []],
            'filters: fields' => ['filters', ['fields' => $fields]],
            'filters: some filters, a name' => ['filters', ['fields' => $fields, 'value' => $value, 'name' => 'filters']],
            'filters: disabled' => ['filters', ['fields' => $fields, 'value' => $value, 'disabled' => true]],
            'filters: one of each field' => ['filters', ['fields' => array_slice($fields, 0, 2), 'value' => [['id' => 'f1', 'field' => 'status', 'values' => ['active']]], 'allowMultiple' => false]],
            'filters: one of its only field' => ['filters', ['fields' => [$fields[1]], 'allowMultiple' => false]],
            'filters: no search, no clear, its label' => ['filters', ['fields' => $fields, 'value' => $value, 'showSearch' => false, 'showClear' => false, 'label' => 'Add a filter']],
            'filters: operators, no option search' => ['filters', ['fields' => [
                ['key' => 'plan', 'operators' => ['is_not', 'empty'], 'searchable' => false, 'options' => [['value' => 1, 'label' => 'Free'], ['value' => '1', 'label' => 'Trial'], ['value' => 2, 'label' => 'Paid']]],
                ['key' => 'note', 'type' => 'text', 'operators' => ['is', 'near'], 'defaultOperator' => 'near'],
                ['key' => 'mood', 'type' => 'select'],
                ['key' => 'rank', 'type' => 'odd', 'options' => [['value' => 'a', 'label' => 'A']]],
            ], 'value' => [
                ['id' => 'f1', 'field' => 'plan', 'values' => ['1']],
                ['id' => 'f2', 'field' => 'note', 'values' => ['x']],
                ['id' => 'f3', 'field' => 'mood'],
                ['id' => 'f4', 'field' => 'rank', 'values' => ['a']],
            ]]],
            'filters: a field no longer there, a value no longer there' => ['filters', ['fields' => array_slice($fields, 0, 2), 'value' => [
                ['id' => 'f1', 'field' => 'gone', 'operator' => 'contains', 'values' => ['x']],
                ['id' => 'f2', 'field' => 'status', 'values' => ['old']],
                ['id' => 'f3', 'field' => 'priority', 'operator' => 'near', 'values' => ['low', 'old']],
                ['id' => 'f4', 'field' => 'status', 'operator' => 'empty', 'values' => []],
            ]]],
            'filters: rounded full, no shadow, color' => ['filters', ['fields' => array_slice($fields, 0, 3), 'value' => array_slice($value, 0, 3), 'rounded' => 'full', 'shadow' => 'none', 'color' => 'danger']],
            'filters: square, a large shadow, no color' => ['filters', ['fields' => array_slice($fields, 0, 3), 'value' => array_slice($value, 0, 3), 'rounded' => 'none', 'shadow' => 'lg', 'color' => 'default']],
            'filters: odd look' => ['filters', ['fields' => array_slice($fields, 0, 3), 'value' => array_slice($value, 0, 3), 'size' => 'huge', 'variant' => 'odd', 'rounded' => 'odd', 'shadow' => 'odd']],
            'filters: its attributes' => ['filters', ['fields' => [$fields[2]], 'class' => 'mt-2', 'id' => 'bar', 'data-test' => 'filters']],
            'filters: its style' => ['filters', ['fields' => [$fields[2]], 'style' => 'margin-top: 10px']],
        ];
        $few = ['fields' => [$fields[0], $fields[2]], 'value' => [$value[0], $value[2]]];
        foreach (['xs', 'sm', 'md', 'lg', 'xl'] as $size) {
            $cases["filters: size {$size}"] = ['filters', $few + ['size' => $size]];
        }
        foreach (['default', 'solid', 'card', 'minimal'] as $variant) {
            $cases["filters: variant {$variant}"] = ['filters', $few + ['variant' => $variant]];
        }

        return $cases;
    }

    /**
     * The emoji picker: its categories and emojis are Alpine's (x-for), what its field holds and
     * its words over them its script's, so the packages draw them once their own script runs.
     */
    private static function emojiPickers(): array
    {
        $cases = [
            'emoji picker: default' => ['emoji-picker', []],
            'emoji picker: a value, a name' => ['emoji-picker', ['value' => 'Hello', 'name' => 'message']],
            'emoji picker: label, hint, placeholder' => ['emoji-picker', ['label' => 'Message', 'hint' => 'Say it with a face', 'placeholder' => 'Write here']],
            'emoji picker: disabled' => ['emoji-picker', ['value' => 'Hello', 'name' => 'message', 'disabled' => true]],
            'emoji picker: stays open' => ['emoji-picker', ['closeOnSelect' => false, 'value' => 'Hello', 'name' => 'message']],
            'emoji picker: to the right, on top' => ['emoji-picker', ['popupAlign' => 'right', 'popupPlacement' => 'top']],
            'emoji picker: rounded full, no shadow' => ['emoji-picker', ['rounded' => 'full', 'shadow' => 'none']],
            'emoji picker: square, a large shadow' => ['emoji-picker', ['rounded' => 'none', 'shadow' => 'lg']],
            'emoji picker: odd look' => ['emoji-picker', ['size' => 'huge', 'variant' => 'odd', 'popupAlign' => 'odd', 'popupPlacement' => 'odd', 'closeOnSelect' => 'odd']],
            'emoji picker: its attributes' => ['emoji-picker', ['class' => 'mt-2', 'id' => 'picker', 'data-test' => 'emoji', 'style' => 'margin-top: 10px']],
            'emoji picker: button' => ['emoji-picker', ['variant' => 'button']],
            'emoji picker: button, a name, no label' => ['emoji-picker', ['variant' => 'button', 'name' => 'face', 'label' => 'Message', 'hint' => 'Say it with a face']],
            'emoji picker: button, stays open' => ['emoji-picker', ['variant' => 'button', 'closeOnSelect' => 'false']],
            'emoji picker: button, disabled' => ['emoji-picker', ['variant' => 'button', 'disabled' => true, 'class' => 'ml-2']],
            'emoji picker: button for another field' => ['emoji-picker', ['variant' => 'button', 'for' => 'note', 'name' => 'face']],
            'emoji picker: field for another field' => ['emoji-picker', ['for' => 'note', 'value' => 'Hello']],
        ];
        foreach (['xs', 'sm', 'md', 'lg', 'xl'] as $size) {
            $cases["emoji picker: size {$size}"] = ['emoji-picker', ['size' => $size]];
        }

        return $cases;
    }
}
