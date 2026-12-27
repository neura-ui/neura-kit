<script>
    (function () {
        try {
            const layout = document.querySelector('[data-slot="layout"]');
            if (!layout) return;
    
            const mqMobile = window.matchMedia('(max-width: 767px)');
            const mqTablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');

            @if($collapsable)
                // A drawer on a phone, folded on a tablet, as it was left on a desktop.
                const folded = !mqMobile.matches && (mqTablet.matches || localStorage.getItem('_x_collapsedSidebar') === 'true');

                if (folded) {
                    layout.setAttribute('data-collapsed', 'true');
                } else {
                    layout.removeAttribute('data-collapsed');
                }
            @endif

            if (mqMobile.matches) {
                layout.setAttribute('data-in-mobile', 'true');
            }
    
            if (mqTablet.matches) {
                layout.setAttribute('data-in-tablet', 'true');
            }
        } catch (e) {
            console.warn('Init layout failed:', e);
        }
    })();
    </script>
    