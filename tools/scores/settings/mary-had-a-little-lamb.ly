% Mary Had a Little Lamb
% Traditional, 1867. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  e4.-3\p d8 c4 d | e e e2 | d4 d d2 | e4 g-5 g2 |
  e4.-3\mf d8 c4 d | e e e e | d d e d | c1\p |
}
left = {
  \key c \major \time 4/4
  c2-5 g-1 | e-3 c | g-1 f | e c |
  c4 g e g | c g e c | f2-2 g | c4 g c2 |
}
verse = \lyricmode {
  Ma -- ry had a lit -- tle lamb, lit -- tle lamb, lit -- tle lamb, Ma -- ry had a lit -- tle lamb, its fleece was white as snow.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 112 }
}
