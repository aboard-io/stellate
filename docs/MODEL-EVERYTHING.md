# What else can be a model

A [console](CONSOLES.md) describes mixing habits across a style. A stereo record gives us useful evidence about panning and relative level, but several different processing chains can produce the same result. This December 2026 review explains which settings have measured support and which require judgement.

## What a finished stereo record can tell you

| | From the finished record | Why |
|---|---|---|
| Overall loudness, spectrum, width | Measured well | They are properties of the record itself |
| Where a part sits, left to right | Good | Separation keeps it to [about 0.1 dB between sides](https://arxiv.org/html/2507.00155v1) |
| How loud a part is | Fair | Separated parts still carry errors: [8 to 12 dB signal to distortion](https://arxiv.org/html/2310.01809v1) |
| A part's tone | Only the result | The microphone, the player and the EQ cannot be told apart |
| Compression and reverb settings | A guess | [Many settings match equally well](https://arxiv.org/html/2509.15948v1), and [effects survive separation poorly](https://arxiv.org/html/2507.02273v1) |
| Which desk, which engineer's habit | No | One record is one song, one band and one day |

I found no published error figures for a part's EQ, compression or reverb recovered from commercial stereo. So a console
should hold ranges and say what is a guess. The dry parts of a multitrack change this: with them,
[the settings can be searched for](https://arxiv.org/abs/2010.10291) as an instrument's are.

<a id="mixing"></a>Published figures the consoles start from:

- The lead voice is about [2.7 dB below the whole mix](https://archives.ismir.net/ismir2014/paper/000293.pdf), give or
  take 1.6. Bass is centred. Placing gets wider up to about 400 Hz.
- Listeners call reverb too wet at [9 dB below the mix](https://dspace.library.uvic.ca/items/274cc3b0-af9d-4da7-81a6-8204cf48e65f).
  About 14 below is better.
- Number ones fall [about 5 dB an octave](https://joshreiss.github.io/documents/2013/Pestana%20Ma%20Reiss%20-%20AES135.pdf)
  from 100 Hz to 4 kHz.
- The lead voice went from [about 5 dB over the band in 1946 to 1 dB in 1975](https://publishing.aip.org/?p=9366).

## Timing and groove

Random looseness is the wrong model. What studies find is systematic:

- Swing gets [straighter as the tempo rises](https://www.speech.kth.se/music/publications/thesisaf/sammfa2nd.htm).
- One drummer's hi-hat varied by [about 9 ms, drifting slowly](https://pmc.ncbi.nlm.nih.gov/articles/PMC4454559), not
  jumping about.
- Soloists [about 30 ms late on the beat](https://www.ds.mpg.de/swing), with their offbeats on time, are heard as swinging.
- Whether tiny timing makes people move [is disputed](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221/).

## Conducting

A conductor shapes tempo over the phrase, the dynamics of each section and which part leads.

[Loudness can be predicted from the score](https://arxiv.org/abs/1612.02198) by published methods. The recordings are the
hard part: 1930s discs squeeze the dynamics you want to measure. Today's Radio orchestra console has the seats and wider
dynamics only. It does not shape a phrase.

## Limits of a style model

- **Name the method, place and year.** A person can use many different approaches.
- **Compare multiple records.** With just one, a model may learn the song.
- **Check dataset rights.** MedleyDB, MUSDB18 and MoisesDB limit use. "Mixing Secrets" needs permission.
- **Test generalisation.** Apply the rule to another piece and judge the result.
