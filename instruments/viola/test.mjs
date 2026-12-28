import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker viola G falls 101 cents', () => remix('viola','g',4,650,130));
