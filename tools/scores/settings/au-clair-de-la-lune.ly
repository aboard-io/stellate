% Au clair de la lune
% Traditional, 1790. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 4/4
  g4-1\mp g g a | b2 a | g4 b a a | g1 |
  g4 g g a | b2 a | g4 b a a | g1 |
  a4-5\mf a a a | e2-2 e | a4-5 g fis e | d1\> |
  g4-1\p g g a | b2 a | g4 b a a | g1 |
}
left = {
  \key g \major \time 4/4
  g,2-5 d-1 | g-1 fis | e d | g,2 b,4 d |
  g4-1 d b, d | g2 fis | e d | g,1 |
  fis2-1 d | c-3 cis | d a,-4 | d4-1 c b, a, |
  g,2-5 d | g fis | e d | <g, d>1 |
}
verse = \lyricmode {
  Au clair de la lu -- ne, Mon a -- mi Pier -- rot, Prê -- te- moi ta plu -- me Pour é -- crire un mot. Ma chan -- delle est mor -- te, Je n'ai plus de feu. Ou -- vre- moi ta por -- te, Pour l'a -- mour de Dieu.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 104 }
}
