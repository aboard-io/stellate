% Row, Row, Row Your Boat
% Traditional, 1881. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 6/8
  c4.-1\p c | c4 d8 e4. | e4-3 d8 e4 f8 | g2. |
  c'8-5\mf c' c' g-3 g g | e-2 e e c-1 c c | g4-5 f8 e4 d8 | c2. |
  c4.-1\p c | c4 d8 e4. | e4-3 d8 e4 f8 | g2. |
  c'8-5\mf c' c' g-3 g g | e-2 e e c-1 c c | g4-5 f8 e4 d8 | c2. |
  b4-5\> a8 g4 f8 | e2.\p |
}
left = {
  \key c \major \time 6/8
  c4.-5 g-1 | c g | c a, | g,-5 g-1 |
  c-5 e | g e | g-1 g,-5 | c2. |
  c2.~ | c | c4.-5 c | c4 d8 e4. |
  e4-3 d8 e4 f8 | g2. | c'8-1 c' c' g-2 g g | e-3 e e c-5 c c |
  g4-1 f8 e4 d8 | c2. |
}
verse = \lyricmode {
  Row, row, row your boat, gent -- ly down the stream. Mer -- ri -- ly, mer -- ri -- ly, mer -- ri -- ly, mer -- ri -- ly, life is but a dream.
  Row, row, row your boat, gent -- ly down the stream. Mer -- ri -- ly, mer -- ri -- ly, mer -- ri -- ly, mer -- ri -- ly, life is but a dream. _ _ _ _ _
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 120 }
}
