import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker viol C falls 101 cents', () => remix('bass-viol','c',6,2300,650));
