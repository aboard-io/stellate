import test from 'node:test';
import { remix } from '../../parts/bowedneck/check.mjs';

test('a thicker upright D falls 101 cents', () => remix('upright-bass','d',4,10000,1800));
