% Largo from the New World Symphony, easy
% Antonín Dvořák, 1893. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  e4.-3\p g8-5 g2 | e4.-3 d8 c2 | d4.-2 e8 g4.-5 e8 | d1-2 |
  e4.-3 g8-5 g2 | e4.-3 d8 c2 | d4.-2 e8 d4. c8 | c1 |
  a4.-3\mp c'8-5 c'2 | b4-4 g-2 a2-3 | a4.-3 c'8-5 b4 g | a1 |
  e4.-3\p g8-5 g2 | e4.-3 d8 c2 | d4.-2\> e8 d4. c8 | c1\pp |
}
left = {
  \key c \major \time 4/4
  <c g>1 | c2-2 a,-4 | <g, d>1 | g,2-5 g-1 |
  c2-5 e | c-2 a,-4 | f-1 g,-5 | <c g>1 |
  f1-2 | e2 f | f e | f4-1 e d g, |
  <c g>1 | c2-2 a,-4 | f-1 g,-5 | <c g>1 |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 63 }
}
