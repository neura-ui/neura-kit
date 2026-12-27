@aware(['darkIcon'=>'moon','lightIcon'=>'sun','systemIcon'=>'computer-desktop','iconVariant' => "mini"])
<neura::dropdown>
    <x-slot:button
        class="cursor-pointer hover:opacity-80 transition"
        role="button"
        aria-haspopup="true"
        x-bind:aria-expanded="open"
        :aria-label="neura_trans('theme')"
    >
        <neura::icon :name="$darkIcon" :variant="$iconVariant" class="dark:hidden inline-flex"/>
        <neura::icon :name="$lightIcon" :variant="$iconVariant" class="hidden dark:inline-flex dark:text-white text-black"/>
    </x-slot:button>

    <x-slot:menu>
        <neura::dropdown.item
            :icon="$lightIcon"
            :iconVariant="$iconVariant"
            x-on:click="$theme.setLight($event);close()"
            x-bind:class="{'dark:bg-white/5 bg-black/5' : $theme.isLight }"
        >
            light
        </neura::dropdown.item>

        <neura::dropdown.item
            :icon="$darkIcon"
            :iconVariant="$iconVariant"
            x-on:click="$theme.setDark($event);close()"
            x-bind:class="{'dark:bg-white/5 bg-black/5' : $theme.isDark }"
        >
            dark
        </neura::dropdown.item>

        <neura::dropdown.item
            :icon="$systemIcon"
            :iconVariant="$iconVariant"
            x-on:click="$theme.setSystem($event);close()"
            x-bind:class="{'dark:bg-white/5 bg-black/5' : $theme.isSystem }"
        >
            system
        </neura::dropdown.item>
    </x-slot:menu>
</neura::dropdown>
