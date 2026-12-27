export {};

interface Command {
  id: string;
  name: string;
  description: string;
  synonyms?: string[];
  shortcut?: string;
  action?: (() => void) | string;
  href?: string;
  navigate?: boolean;
  wireClick?: string;
  onClick?: () => void;
}

interface CommandSpotlightInstance {
  inputPlaceholder?: string;
  commands: Command[];
  showResultsWithoutInput?: boolean;
  isOpen: boolean;
  activeIndex: number | null;
  input: string;
  /** Tells the palettes apart: Alpine gives `this` as a new proxy at each call. */
  uid: number;
  init(): void;
  destroy(): void;
  handleKeydown(e: KeyboardEvent): void;
  handleEscape(e: KeyboardEvent): void;
  runsShortcut(e: KeyboardEvent): Command | undefined;
  toggleByKey(e: KeyboardEvent): void;
  close(): void;
  toggleOpen(): void;
  open(): void;
  filteredItems(): Array<[{ item: Command }, number]>;
  selectUp(): void;
  selectDown(): void;
  scrollToActive(behavior?: ScrollBehavior): void;
  go(id?: string): void;
  $watch: (property: string, callback: () => void) => void;
  $nextTick: (callback: () => void) => void;
  $refs: Record<string, HTMLElement | null>;
  $el: HTMLElement;
  $root: HTMLElement;
  $wire?: {
    call(method: string): void;
  };
}

interface CommandSpotlightManagerLocal {
  instances: CommandSpotlightInstance[];
  currentOpen: CommandSpotlightInstance | null;
  isOpening: boolean;
  /** Where the focus was before a palette opened. */
  before: HTMLElement | null;
  register(instance: CommandSpotlightInstance): void;
  unregister(instance: CommandSpotlightInstance): void;
  open(instance: CommandSpotlightInstance): boolean;
  close(instance: CommandSpotlightInstance): void;
}

/** The focus back where it was before the palette opened, unless it went elsewhere since. */
function giveFocusBack(palette: HTMLElement, before: HTMLElement | null): void {
  const active = document.activeElement as HTMLElement | null;
  if (active && active !== document.body && !palette.contains(active)) return;
  if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
  else active?.blur();
}

let count = 0;

if (typeof window !== 'undefined') {
  if (!window.CommandSpotlightManager) {
    (window as any).CommandSpotlightManager = {
      instances: [] as CommandSpotlightInstance[],
      currentOpen: null as CommandSpotlightInstance | null,
      isOpening: false,
      before: null as HTMLElement | null,

      register(instance: CommandSpotlightInstance): void {
        this.instances.push(instance);
      },

      unregister(instance: CommandSpotlightInstance): void {
        this.instances = this.instances.filter((one) => one.uid !== instance.uid);
        if (this.currentOpen?.uid === instance.uid) {
          this.currentOpen = null;
          this.isOpening = false;
        }
      },

      open(instance: CommandSpotlightInstance): boolean {
        if (this.isOpening) return false;

        // From one palette to another, the focus goes back to where the first one took it.
        if (!this.currentOpen) this.before = document.activeElement as HTMLElement | null;
        else if (this.currentOpen.uid !== instance.uid) this.currentOpen.isOpen = false;

        this.isOpening = true;
        this.currentOpen = instance;
        instance.isOpen = true;

        setTimeout(() => {
          this.isOpening = false;
        }, 50);

        return true;
      },

      close(instance: CommandSpotlightInstance): void {
        if (this.currentOpen?.uid === instance.uid) {
          this.currentOpen = null;
          giveFocusBack(instance.$root, this.before);
        }
        instance.isOpen = false;
        instance.input = '';
        instance.activeIndex = null;
        this.isOpening = false;
      },
    } as CommandSpotlightManagerLocal;
  }

  (window as any).CommandSpotlight = (config: {
    placeholder?: string;
    commands?: Command[];
    showResultsWithoutInput?: boolean;
  }): CommandSpotlightInstance => {
    /** Takes the listeners off; null until init(). */
    let off: (() => void) | null = null;
    /** The press last answered, by a command's shortcut or by the palette's own key. */
    let answered: KeyboardEvent | null = null;

    return {
      uid: ++count,
      inputPlaceholder: config.placeholder,
      commands: config.commands || [],
      showResultsWithoutInput: config.showResultsWithoutInput,
      isOpen: false,
      activeIndex: null,
      input: '',

      init(): void {
        // Alpine calls it; a view an app published before does it again.
        if (off) return;
        window.CommandSpotlightManager?.register(this);

        this.$watch('input', () => {
          this.activeIndex = 0;
          this.scrollToActive('auto');
        });

        this.commands = this.commands.map((cmd) => ({
          ...cmd,
          name: cmd.name || '',
          description: cmd.description || '',
          synonyms: cmd.synonyms || [],
        }));

        const keydown = (e: KeyboardEvent) => this.handleKeydown(e);
        const escape = (e: KeyboardEvent) => this.handleEscape(e);
        window.addEventListener('keydown', escape, true);
        window.addEventListener('keydown', keydown);
        off = () => {
          window.removeEventListener('keydown', escape, true);
          window.removeEventListener('keydown', keydown);
        };
      },

      destroy(): void {
        off?.();
        window.CommandSpotlightManager?.unregister(this);
      },

      // Heard first, and kept: what is under the palette (a modal) does not shut with it.
      handleEscape(e: KeyboardEvent): void {
        if (e.key !== 'Escape' || !this.isOpen || this.runsShortcut(e)) return;
        e.stopPropagation();
        this.close();
      },

      handleKeydown(e: KeyboardEvent): void {
        const command = this.isOpen ? this.runsShortcut(e) : undefined;
        if (!command) return;

        e.preventDefault();
        e.stopPropagation();
        answered = e;
        this.go(command.id);
      },

      /** The palette's own key, with Ctrl or Cmd. */
      toggleByKey(e: KeyboardEvent): void {
        // A command's shortcut may hold it too (Ctrl+Shift+S, with "s"): it has just run.
        if (answered === e) return;
        answered = e;
        // The spotlight leaves this press to the palette, and this one only.
        const page = window as { __nkCmdHandled?: boolean };
        page.__nkCmdHandled = true;
        setTimeout(() => (page.__nkCmdHandled = false));
        this.toggleOpen();
      },

      /** The command whose shortcut a press is. */
      runsShortcut(e: KeyboardEvent): Command | undefined {
        if (!e.key || ['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return undefined;

        return this.commands.find((cmd) => {
          if (!cmd.shortcut) return false;

          const defParts = cmd.shortcut.toUpperCase().split('+').map((p) => p.trim());

          const hasCtrl = defParts.includes('CTRL');
          const hasCmd = defParts.includes('CMD') || defParts.includes('META');
          const hasAlt = defParts.includes('ALT');
          const hasShift = defParts.includes('SHIFT');
          const defKey = defParts.find(
            (p) => !['CTRL', 'CMD', 'META', 'ALT', 'SHIFT'].includes(p)
          );

          if (!defKey) return false;

          if (hasCtrl !== e.ctrlKey) return false;
          if (hasAlt !== e.altKey) return false;
          if (hasShift !== e.shiftKey) return false;

          if (hasCmd) {
            if (!e.metaKey) return false;
          } else {
            if (e.metaKey && !hasCtrl) return false;
          }

          if (defKey === 'SPACE' && e.code === 'Space') return true;
          if (defKey === 'ESC' && e.code === 'Escape') return true;

          return e.key.toUpperCase() === defKey;
        });
      },

      close(): void {
        window.CommandSpotlightManager?.close(this);
      },

      toggleOpen(): void {
        if (this.isOpen) {
          this.close();
        } else {
          this.open();
        }
      },

      open(): void {
        if (!this.commands || this.commands.length === 0) return;

        const opened = window.CommandSpotlightManager?.open(this);
        if (opened) {
          this.input = '';
          this.activeIndex = 0;
          this.$nextTick(() => {
            if (this.isOpen) (this.$refs.input as HTMLInputElement | null)?.focus();
          });
          this.scrollToActive('auto');
        }
      },

      filteredItems(): Array<[{ item: Command }, number]> {
        if (!this.commands || this.commands.length === 0) return [];

        if (!this.input) {
          return this.showResultsWithoutInput
            ? this.commands.map((item, i) => [{ item }, i])
            : [];
        }

        const searchTerm = this.input.toLowerCase().trim();
        if (!searchTerm) return [];

        return this.commands
          .map((item, index) => {
            const name = item.name.toLowerCase();
            const description = item.description.toLowerCase();
            const synonyms = Array.isArray(item.synonyms)
              ? item.synonyms.map((s) => s.toLowerCase()).join(' ')
              : '';

            const searchableText = `${name} ${description} ${synonyms}`;

            if (searchableText.includes(searchTerm)) {
              return [{ item }, index];
            }
            return null;
          })
          .filter((item): item is [{ item: Command }, number] => item !== null);
      },

      selectUp(): void {
        if (!this.isOpen) return;
        const items = this.filteredItems();
        if (items.length === 0) return;

        if (this.activeIndex === null || this.activeIndex <= 0) {
          this.activeIndex = items.length - 1;
        } else {
          this.activeIndex--;
        }
        this.scrollToActive();
      },

      selectDown(): void {
        if (!this.isOpen) return;
        const items = this.filteredItems();
        if (items.length === 0) return;

        if (this.activeIndex === null || this.activeIndex >= items.length - 1) {
          this.activeIndex = 0;
        } else {
          this.activeIndex++;
        }
        this.scrollToActive();
      },

      scrollToActive(behavior: ScrollBehavior = 'smooth'): void {
        this.$nextTick(() => {
          if (!this.isOpen || this.activeIndex === null) return;
          const rows = this.$refs.list?.querySelectorAll(':scope > button');
          rows?.[this.activeIndex]?.scrollIntoView({ block: 'nearest', behavior });
        });
      },

      go(id?: string): void {
        const selectedItem = id
          ? this.commands.find((cmd) => cmd.id === id)
          : this.activeIndex !== null
            ? this.filteredItems()[this.activeIndex]?.[0]?.item
            : null;

        if (!selectedItem) return;

        const component = this.$root.closest('[wire\\:id]');
        this.close();

        this.$nextTick(() => {
          if (selectedItem.action) {
            if (typeof selectedItem.action === 'function') {
              selectedItem.action();
            } else if (typeof selectedItem.action === 'string') {
              try {
                const actionFunction = new Function(selectedItem.action);
                actionFunction();
              } catch (e) {
                console.error('Error executing action:', e);
              }
            }
          }

          if (selectedItem.href) {
            if (selectedItem.navigate && window.Livewire?.navigate) {
              window.Livewire.navigate(selectedItem.href);
            } else {
              window.location.href = selectedItem.href;
            }
          }

          if (selectedItem.wireClick) {
            // Livewire gives $wire everywhere, and throws where no component is around.
            if (this.$wire && component) {
              // "save", or a call as wire:click takes it: "remove(3)".
              if (/^\w+$/.test(selectedItem.wireClick)) this.$wire.call(selectedItem.wireClick);
              else (window as any).Alpine.evaluate(component, `$wire.${selectedItem.wireClick}`);
            } else {
              window.dispatchEvent(
                new CustomEvent<{ id: string; wireClick: string }>('command-selected', {
                  detail: {
                    id: selectedItem.id,
                    wireClick: selectedItem.wireClick,
                  },
                })
              );
              console.warn(
                'Command: $wire not available in this context. Dispatched "command-selected" event.'
              );
            }
          }

          if (selectedItem.onClick && typeof selectedItem.onClick === 'function') {
            selectedItem.onClick();
          }
        });
      },
    } as CommandSpotlightInstance;
  };
}

