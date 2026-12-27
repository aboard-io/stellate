# Weather

**Ida, shipping forecaster**, is a duck on the end of a very short pier.
She has two enormous red boots and has been issued one very small umbrella.
There is one cloud. It has no face. There are no ships.

## The shipping forecast

Ida forecasts which boot the next drop will land on. She puts the umbrella
over it. Rain comes off the other edge. The forecast sets the stereo position
of the next grain, even with the wind off. She gives a forecast four beats
before reconsidering it. In silence her forecast stands.

Tap a boot or drag the umbrella across. Ida keeps it there. The next grain
she sends off plays on the other side. A drop already in the air keeps
its destination, even if she has just covered it. Tap the pinned boot
again to let her choose. Both boots are buttons. Tab to either and use
Enter or Space. Their pressed state tells a screen reader which is pinned.
One move takes one step of undo.

| On the pier | In the headphones |
| --- | --- |
| Cloud swells and takes ink | Input peaks supply the water. More treble makes a heavier drop and favours a different boot. |
| Ida's scarf blows sideways | Level drives an equal-power stereo pan. A moving tape head bends the note in place (scaled by Mix, so part-wet mixes stay free of comb filtering and keep drum hits sharp). With Wind at 0, the dry sound passes untouched, sample for sample. |
| A drop comes down to a boot | Each slice (eighths by default, or quarters or sixteenths behind More), take a little window round the loudest part of the last slice. Give it one slice to fall. Play it on the next beat, on the uncovered side. The splash lasts as long as the grain. |
| The far shore disappears | On dark notes the low pass closes. Bright playing lifts the fog. |
| Lightning, then a count in seconds | A loud attack books one return at the current volume and distance. At the count, the same hit comes back at half speed, an octave down, smoothly below full scale. Ida's hat comes off. Then the rain has the pier to itself for 3.2 seconds. |

The size of the drop follows the peak times the grain gain. It flattens
on the toe and throws up a crown of water for the grain’s 80 ms.
Ida looks down at that boot for 160 ms.

The bolt stays at the edge of the cloud for just over half a second.
The cap clears Ida’s head for the full 640 ms return. In reduced motion
the bolt stays for the count and the cap holds still above her head.

Each line gets at least 1.6 seconds. The count and the cap keep audio
time even if the ink is still catching up. The rest leaves room for
“Different noise.” and a boot forecast. A hit during the rest is spent.
It takes a fresh attack to start another count.

On successive bookings Ida grows more certain. After eight seconds
without a booking she starts again at the top.

1. That was the last of it.
2. Quite sure that was it.
3. I guarantee it.
4. All clear. Signed, Ida.

## At the desk

Wind, rain, fog, thunder, distance (one or two seconds), drops (1/4, 1/8 or 1/16 behind More) and mix.
Open `#lab:weather/in` for the selected track. If it is full, prefer a
track with Weather, then one with a free slot. Use On to change tracks.
When a track has more than one Weather, the room shows and works the first one that is on.
The engine sends `status.weather[t]` to the room. Ida can work in an export.
`weather.use { t, preset }` takes pier, drizzle, channel or storm.
`weather.set { t, key, value }` takes a percentage, seconds for distance, or `4`, `8` or `16` for `step`.

`weather.umbrella { t, side }` takes `auto`, `left` or `right`. These are
the insert’s modes 0, 1 and 2. Presets start on auto. In a script,
`weather.umbrella track=1 side="left"` sends new grains right.

The report keeps the umbrella (`forecast`), falling grain (`target`) and wet boot
(`landed`) separate. Left is −1 and right is 1.

## Ten items for the bulletin

1. "Dry enough for suede." Ida has come in rubber from the knee down.
2. The umbrella is exactly one boot wide. It has never been wet.
3. "Left boot. I've checked." The right boot plays the check back.
4. "Right boot. This time." She moves the umbrella. So does the rain.
5. A run of identical notes. "Still certain." Same wet foot.
6. A drummer playing behind the beat finds the rain has got there on time.
7. "Visibility excellent." The bass takes away the entire coast.
8. "Quite still." Her scarf is trying to get to France without her.
9. "That was the last of it." One second. Two. The snare comes back the size of a wardrobe.
10. The hat goes up. Ida issues a correction without retrieving it. "Different noise."

## Left on shore

No stock storm recordings, extra voices, weather service, map or gauges.
No flash across the screen. A still print and a written account carry the same news.
