// What the page needs of the map library (ui/lib/atlas) as it starts: the shells, the camera, its sums and the lock, under the names
// that the page's scripts know. The rest is ui/atlas-parts.mjs, which comes with the first map or list.
import * as library from './lib/atlas/src/index.js';
import * as lock from './lib/atlas/lock.js';
import * as math from './lib/atlas/math.js';
import * as picture from './daw-picture.js';
import * as camera from './lib/surface/camera.js';

Object.assign(globalThis, { S88DawPicture: picture, S88AtlasLibrary: library, S88SurfaceCore: camera, S88AtlasMath: math, S88AtlasLock: lock });
