import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker cello D falls 101 cents', () => remix('bowed-cello','d',4,3000,550));
