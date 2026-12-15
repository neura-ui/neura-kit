import { tableContract } from '../../shared/test/table-contract.mjs';

const kit = await import('../dist/index.js');

tableContract(kit);
