import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker fiddle A falls 101 cents', () => remix('fiddle','a',4,520,100));
