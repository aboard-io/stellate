# PhysicsKit

Turn motion into timed impacts in an acoustic room.

```js
import { drop } from 'stellate88/physics-kit';
console.log(drop({height:1,velocity:0},0.5,{bounce:0.4}));
```

Time is in seconds. Bounce retains a fraction of speed between zero and one. Invalid input throws a typed SDK error. See the [declarations](repo:kits/physics-kit/index.d.ts) for units and ownership.
