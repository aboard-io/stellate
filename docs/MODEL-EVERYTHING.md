# What else can be a model

An instrument here is modelled, then fitted to recordings. The question was where else that works: mixes, conductors,
genres, the command line. Researched and written in December 2026.

**The short answer**

- **Can a mix be a model?** Yes. 28 [consoles](CONSOLES.md) are built, one for every genre. They are studies of a method, not copies of a
  record.
- **A Fleetwood Mac, a Juan Atkins and a Toscanini console?** Each needs a different model. The first is a set of mixing
  habits. The second is a small machine setup, pushed. The third is mostly seats in a room and how people play.
- **Can Genre Lab use models?** Yes. Every genre now has a console. The larger gain is measured targets in place of
  written ones.
- **Can models help the command line?** Yes. [Suggestions learnt from the SPL here](SPL-NEXT.md) are built.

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

## The ideas, in order

"Cost" is a guess at the size of the work: small is one session, medium a few, large many.

| | Idea | Data it needs | How it is judged | Cost |
|---|---|---|---|---|
| 1 | **Consoles and microphones** (built) | Interviews, published figures | Figures in range on unseen songs, then your ear | Small for each new one |
| 2 | **How loud each sound is** (built) | Our own songs, rendered | Error on unseen songs | Done |
| 3 | **What comes next in SPL** (built) | The SPL here | Names guessed in unseen files | Done |
| 4 | **Measured genre targets** | Records you own, a dozen or more a genre | Does the range tell unseen records of the genre from others? | Medium |
| 5 | **Drummers and machines** | [Groove MIDI](https://magenta.tensorflow.org/datasets/groove), 3 MB, open licence | Predict the timing of unseen bars better than a straight grid | Medium |
| 6 | **Why a song misses its genre** | 4 | Fix the named cause: does the score rise? | Small after 4 |
| 7 | **Learn your habits** (built) | The changes you make after SMART MIX or a console | Does it need fewer changes on the next song? | Small, private to you |
| 8 | **Match a record you own** | One recording at a time | Loudness, spectrum and width against it, on a second song | Medium |
| 9 | **Conductors and players** | [Vienna 4x22](https://github.com/CPJKU/vienna4x22) for piano; little that is open for orchestra | Predict unseen performances | Large |
| 10 | **Singers' phrasing** | Separated voices | Blind listening, with and without | Large |
| 11 | **Mutes, rides and drops as moves** | Records you own; interviews | Your ear | Medium |
| 12 | **Playback: radio, club system, car** (built) | Published curves | Against the curve | Small |
| 13 | **Mastering by era** (built) | [Published loudness by year](https://pmc.ncbi.nlm.nih.gov/articles/PMC3405292/) | Figures in range | Small |
| 14 | **Say it in English, get SPL** | The SPL here as examples, and a large language model | Does it run, and does it do what was asked? | Medium, costs money to run |

### 4 and 6. Genre Lab with measured targets

`tools/genre_targets.json` says its ranges are "written from how these records are made, not measured from them". A
genre's score today says how well a song agrees with our opinion.

- **Measure** loudness, spectrum, width, tempo, density and swing from records you own. Keep the numbers, never the audio.
- **Check it.** Hold a third of the records back. A measure that cannot tell those from another genre's is dropped.
- **Dials** follow the ways records in a genre really differ, in place of ones we named.
- **Blending** two genres blends two sets of ranges. Two consoles would blend part by part, by role. Halving a pan is
  meaningless, so a place comes from the nearer one.
- **A genre is a bundle:** a console, a groove, a room, a player and ranges for its instruments. The console is in place.

### 5. Groove

Random looseness is the wrong model. What studies find is systematic:

- Swing gets [straighter as the tempo rises](https://www.speech.kth.se/music/publications/thesisaf/sammfa2nd.htm).
- One drummer's hi-hat varied by [about 9 ms, drifting slowly](https://pmc.ncbi.nlm.nih.gov/articles/PMC4454559), not
  jumping about.
- Soloists [about 30 ms late on the beat](https://www.ds.mpg.de/swing), with their offbeats on time, are heard as swinging.
- Whether tiny timing makes people move [is disputed](https://pmc.ncbi.nlm.nih.gov/articles/PMC5050221/).

### 9. Conductors

A Toscanini "console" is mostly this. The parts are tempo over the phrase, how loud each section plays, and who leads.
[Loudness can be predicted from the score](https://arxiv.org/abs/1612.02198) by published methods. The recordings are the
hard part: 1930s discs squeeze the dynamics you want to measure. Today's Radio orchestra console has the seats and wider
dynamics only. It does not shape a phrase. The best known open code for this has a licence we cannot use, so it would be
written from the papers.

### 14. English to SPL

The SPL here is about 6.7 MB. That is far too little to train a language model from nothing, but plenty of examples to
show one. The checker, the engine and SMART MIX's figures can throw out answers that do not run or do not sound. It would
send what you type to an outside service unless the model runs on your machine, so it is your decision.

## What I would not do

- **Name a console after a person.** Use the method, the place and the year.
- **Fit a console to one record** and call it a style. It would learn the song.
- **Use datasets with unclear rights.** MedleyDB, MUSDB18 and MoisesDB limit use. "Mixing Secrets" needs permission.
- **Copy a performance.** Fit the rule, play it on another piece, and judge that.

## What needs your decision

1. **Which records to measure**, from ones you own.
2. **Whether to download Groove MIDI** (3 MB of MIDI from Google's Magenta project, CC BY 4.0).
3. **Whether SPL from English may use an outside service.**
