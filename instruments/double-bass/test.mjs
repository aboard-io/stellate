import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker double bass A falls 101 cents', () => remix('double-bass','a',4,10000,1900));
