% Hot Cross Buns
% Traditional, 1798. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 4/4
  b4-3\mp a g2 | b4 a g2 | g8-1 g g g a a a a | b4 a g2 |
  b4\mf a g2 | b4 a g2 | g8 g g g a a a a | b4 a g2 |
}
left = {
  \key g \major \time 4/4
  g4-1 fis e2 | d4-1 d g,2-5 | e2-1 d | g4-1 d g,2 |
  g4-1 fis e b, | d d g,2 | e4-3 c-5 d fis | g d <g, d>2 |
}
verse = \lyricmode {
  Hot cross buns! Hot cross buns! One a pen -- ny, two a pen -- ny, Hot cross buns! Hot cross buns! Hot cross buns! One a pen -- ny, two a pen -- ny, Hot cross buns!
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 100 }
}
