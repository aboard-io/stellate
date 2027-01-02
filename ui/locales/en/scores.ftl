### Score library commands (ui/os/app/scores.js)

# Label for the command that opens a score from the server.
scores-open-label = OPEN SCORE
# Short label for opening a score.
scores-open-short = OPEN SCORE
# Description of the scores.open command.
scores-open-tip = Open a score as a song, with its credit in the song’s note
scores-list-label = LIST SCORES
# Description of the scores.list command.
scores-list-tip = What scores there are: the composers, the kinds of music of one composer, or the pieces
# Shown when no valid score id was given to scores.open.
scores-need-id = Give the id of a score to open
# Shown when the requested score id is not on the server.
scores-not-found = There is no score with that id
# Shown when a score script is not a plain song file.
scores-bad-file = That score could not be opened safely
scores-looking = Looking…
# Shown after opening a score from the library.
scores-opened = Opened { $name }
# Shown when a score request fails over the network.
scores-failed = Could not reach the score library
# The name of the room that holds the server's scores, and of its first folder.
rooms-scores = Scores
# Button: ask the server again after a failure.
scores-again = Try again
scores-back = Back to { $name }
# Under the name of the Scores room, in the Songs shelf.
scores-count = { $count ->
    [one] 1 score
   *[other] { $count } scores
}

scores-traditional = Traditional
scores-beginner = Beginner
scores-easy = Easy
scores-versions = { $count } versions
scores-works = { $count } works
scores-filter-clear = Clear
scores-filter-explore-scores = Explore scores
scores-filter-instruments = Instruments
scores-filter-no-scores-match-these-tags = No scores match these tags.
scores-filter-search-composer-work-instrument-key-meter = Search composer, work, instrument, key, meter, tag…
scores-filter-search-scores = Search scores
scores-filter-tags-and-level = Tags and level
scores-filter-tags = Tags
