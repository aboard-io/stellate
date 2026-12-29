### Score library commands (ui/os/app/scores.js)

# Label for the command that searches the server's score library.
scores-find-label = FIND SCORES
# Short label for searching scores.
scores-find-short = SCORES
# Description of the scores.find command.
scores-find-tip = Search the server’s score library by words, composer, key, parts, instruments or tune
# Label for the command that opens a score from the server.
scores-open-label = OPEN SCORE
# Short label for opening a score.
scores-open-short = OPEN SCORE
# Description of the scores.open command.
scores-open-tip = Open a score from the server as a song, with its credit in the song’s note
# Shown when the server does not serve a score library.
scores-none = This server has no score library
# Shown when no valid score id was given to scores.open.
scores-need-id = Give the id of a score to open
# Shown when the requested score id is not on the server.
scores-not-found = That score is not on this server
# Shown when a score script is not a plain song file.
scores-bad-file = That score could not be opened safely
# Shown after searching scores when matches are found.
scores-found = { $count ->
    [one] 1 score: { $names }
   *[other] { $count } scores: { $names }
}
# Shown after searching scores when nothing matches.
scores-empty = No scores found
scores-looking = Looking…
# Shown after opening a score from the library.
scores-opened = Opened { $name }
# Shown when a score search fails over the network.
scores-failed = Could not reach the score library
# The name of the room where the server's scores are searched.
rooms-scores = Find a score
# In the empty search field of the Scores room.
scores-words = Title, composer or instrument
# Beside the small keyboard: playing notes searches for the tune.
scores-tune = Or play the first notes of a tune
scores-tune-more = { $count ->
    [one] One more note to search
   *[other] { $count } more notes to search
}
# Button: take away the last note of the tune.
scores-last = Undo
# Button: take away all notes of the tune.
scores-clear = Clear
# Button: show the next results.
scores-more = More
# Button: ask the server again after a failure.
scores-again = Try again
# Spoken label of the button that stops showing only one composer's pieces.
scores-everybody = Only { $name }. Show everybody
# Under the name of the Scores room, in the Songs shelf.
scores-count = { $count ->
    [one] 1 score to search
   *[other] { $count } scores to search
}
# The button beside a piece that is there more than once; $name is its title
scores-versions = { $count ->
    [one] One version of { $name }
   *[other] { $count } versions of { $name }
}
# Details that distinguish scores with the same title.
scores-bars = { $count ->
    [one] 1 bar
   *[other] { $count } bars
}
scores-movement = Movement { $number }
scores-unknown = Unknown composer
