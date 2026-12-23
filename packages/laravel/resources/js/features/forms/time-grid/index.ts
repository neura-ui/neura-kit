import { onAlpineInit } from '../../../runtime/alpine';
import { createNeuraTimeGrid } from './grid';

onAlpineInit(() => {
    window.Alpine.data('neuraTimeGrid', createNeuraTimeGrid);
});
