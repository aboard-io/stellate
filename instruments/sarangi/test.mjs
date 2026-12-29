import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker sarangi middle string falls 101 cents', () => remix('sarangi','middle',3,2000,350));
