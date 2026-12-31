% Minuet in G major, first half
% Christian Petzold, 1725. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 3/4
  d'4-5\mf g8-1 a b c' | d'4 g-1 g | e'4-3 c'8-1 d' e' fis' | g'4-5 g-1 g |
  c'4-4 d'8 c' b a | b4-3 c'8 b a g | fis4-2 g8 a b g | a2.-2 |
  d'4-5\mp g8-1 a b c' | d'4 g-1 g | e'4-3 c'8-1 d' e' fis' | g'4-5 g-1 g |
  c'4-4 d'8 c' b a | b4-3 c'8 b a g | a4-2 b8 a g fis | g2. |
}
left = {
  \key g \major \time 3/4
  <g b d'>2 a4-4 | b2.-3 | c'-2 | b |
  a-4 | g-5 | d'4-1 b-2 g-4 | d'-1 d8-5 c'-1 b a |
  b2-1 a4 | g-4 b g | c'2.-1 | b4-2 c'8-1 b a g |
  a2-2 fis4 | g2-2 b4-1 | c'-2 d'-1 d-5 | g2-1 g,4-5 |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 116 }
}
