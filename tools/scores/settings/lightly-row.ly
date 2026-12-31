% Little Hans (Hänschen klein)
% Traditional, 1860. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  g4-5\mf e e2 | f4-4 d d2 | c4-1 d e f | g g g2 |
  g4 e e2 | f4 d d2 | c4 e g g | c1 |
  d4-2\mp d d d | d e f2 | e4-3 e e e | e f g2 |
  g4-5\mf e e2 | f4 d d2 | c4 e g g | c1 |
}
left = {
  \key c \major \time 4/4
  c2-5 g-1 | d-4 g | a,-2 g,-3 | c4-5 e g2 |
  c2-5 g-1 | d-4 g | c g, | c4-4 g c2 |
  g,4-5 d-2 g-1 d | g,2 b, | c4-5 g c g | c2 e |
  c2-5 g-1 | d-4 g | c g, | <c g>1 |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 120 }
}
