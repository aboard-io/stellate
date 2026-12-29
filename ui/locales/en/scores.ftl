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
# The name of the room that holds the server's scores, and of its first folder.
rooms-scores = Scores
# Button: ask the server again after a failure.
scores-again = Try again
# Under the name of the Scores room, in the Songs shelf.
scores-count = { $count ->
    [one] 1 score
   *[other] { $count } scores
}
# The folder of pieces whose composer nobody noted.
scores-unknown = Unknown composer
