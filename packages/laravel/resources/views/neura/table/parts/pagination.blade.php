@if ($paginator->total() > 0)
    <nav role="navigation" aria-label="{{ neura_trans('paginationNavigation') }}" class="nk-table-foot">
        <p class="nk-table-meta">
            @if ($paginator->hasPages())
                {{-- None: the last page lost its rows. --}}
                <strong>{{ $paginator->firstItem() ? $paginator->firstItem().'–'.$paginator->lastItem() : 0 }}</strong>
                {{ neura_trans('of') }}
                <strong>{{ $paginator->total() }}</strong>
            @else
                <strong>{{ $paginator->total() }}</strong> {{ neura_trans($paginator->total() === 1 ? 'result' : 'results') }}
            @endif
        </p>

        @if ($paginator->hasPages())
            <div class="flex items-center gap-0.5">
                <button type="button" @if ($paginator->onFirstPage()) disabled @else wire:click="previousPage" wire:loading.attr="disabled" @endif class="nk-table-iconbtn" aria-label="{{ neura_trans('previousPage') }}">
                    <neura::icon name="chevron-left" class="size-3.5 rtl:rotate-180" variant="mini" />
                </button>

                {{-- Narrow: where one is, without every page. --}}
                <span class="nk-table-meta px-1.5 sm:hidden">{{ $paginator->currentPage() }} / {{ $paginator->lastPage() }}</span>

                <span class="hidden items-center gap-0.5 sm:flex">
                    @foreach ($elements as $element)
                        @if (is_string($element))
                            <span class="nk-table-page is-gap">{{ $element }}</span>
                        @endif

                        @if (is_array($element))
                            @foreach ($element as $page => $url)
                                @if ($page == $paginator->currentPage())
                                    <button type="button" disabled class="nk-table-page is-current" aria-current="page">{{ $page }}</button>
                                @else
                                    <button type="button" wire:click="gotoPage({{ $page }})" wire:loading.attr="disabled" class="nk-table-page">{{ $page }}</button>
                                @endif
                            @endforeach
                        @endif
                    @endforeach
                </span>

                <button type="button" @if ($paginator->hasMorePages()) wire:click="nextPage" wire:loading.attr="disabled" @else disabled @endif class="nk-table-iconbtn" aria-label="{{ neura_trans('nextPage') }}">
                    <neura::icon name="chevron-right" class="size-3.5 rtl:rotate-180" variant="mini" />
                </button>
            </div>
        @endif
    </nav>
@endif
