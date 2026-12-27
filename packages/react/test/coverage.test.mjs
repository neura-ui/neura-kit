import { test } from 'node:test';
import { kit } from './support/dom.mjs';
import { coverage } from '../../shared/test/coverage.mjs';

coverage(test, kit, 'React');
