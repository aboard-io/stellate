import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker erhu A falls 101 cents', () => remix('erhu','a',2,800,350));
