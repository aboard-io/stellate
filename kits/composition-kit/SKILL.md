# CompositionKit

Arrange phrases and turn tracks into an editable studio song.

```js
import { arrange } from 'stellate88/composition-kit';
console.log(arrange([{notes:[{n:60,s:0,l:4}],steps:16}]));
```

A section must contain each complete note. Invalid input throws a typed SDK error. See the [declarations](repo:kits/composition-kit/index.d.ts) for units and ownership.

## Arrange a maqam

```js
import { maqam, ensemble, form } from 'stellate88/composition-kit';
const m = maqam('bayati',62);
const line = m.path('resolve').map((d,i) => ({s:2*i,n:m.key(d),v:84,l:2}));
const [reply] = ensemble(line,16,[{role:'answer',count:2,delay:1}]);
const plan = form([{name:'Call',bars:1,cycle:'maqsum'},{name:'Return',repeat:0}]);
console.log(m.tuning,reply,plan.sections[0]?.hits);
```

Use zero-based degrees. On tuned tracks use key(), leaving the cents to the song.
For a pitch preview use pitch(). The paths give short starting phrases from
Stellate's theory records. Use the mode's rests and your ear to develop them.
A rhythm hit's n selects a row in the cycle. Map row names to the pads of your kit.
Incomplete cycles throw an error. The full editable example is in
`tools/compose/silk-window.mjs`. Run with Node and add `--solo` to isolate the qanun.

Add `--shuri` for a second arrangement. It pivots on G into
[Bayati Shuri](https://www.maqamworld.com/en/maqam/bayati_shuri.php) and back.

```js
import { maqam, modulate } from 'stellate88/composition-kit';
const home = maqam('bayati',62,'levant-folk');
const away = maqam('bayati-shuri',62);
const {key,scale,tuning} = modulate(home,away,home.key(home.pivot));
console.log(key,scale,tuning,away.path('explore').map(away.key));
```

Set all three song fields together. Use home.key and away.key to write
each passage. The combined tuning lets ringing notes cross the pivot.
Conflicting tunings of one MIDI key require a separate retuning and throw.

The default stays on the shelf. Optional profiles follow the direction of
Sami Abu Shumays' descriptions of [Bayati 2](https://tuning.ableton.com/arabic-maqam/bayati-2/),
[Egyptian Rast](https://tuning.ableton.com/arabic-maqam/rast-1-egypt-mid-20th/)
and [Syrian Rast](https://tuning.ableton.com/arabic-maqam/rast-3-syrian-mid-20th/).
The offsets are adjustable approximations. Pass a fourth argument from 0 to 1
to interpolate from the shelf to the full adjustment, rounded to whole cents.
