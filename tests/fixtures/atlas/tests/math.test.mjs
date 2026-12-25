// Unit test referencing lib/math.js and an unresolved bare read() guess. MIT
import assert from 'node:assert/strict';
import { clamp, lerp, distribute } from '../lib/math.js';

assert.equal(clamp(5, 0, 3), 3);
assert.equal(lerp(0, 10, 0.5), 5);
assert.deepEqual(distribute([1, 3], 100), [25, 75]);

// Deliberate unresolved bare filename reference for link-certainty drop tests:
const guessRef = () => read('nonexistent_guess.js');
void guessRef;
