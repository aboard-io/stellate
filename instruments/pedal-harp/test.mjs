import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker harp string falls 101 cents', () => remix('pedal-harp','middle9',47,38000,4200));
