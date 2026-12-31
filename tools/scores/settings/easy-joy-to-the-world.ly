% Joy to the World, easy
% Lowell Mason, 1839. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  c'2-5\mf b4.-4 a8-3 | g2.-2 f4-1 | e2-3 d | c2.-1 g4-4 |
  a2.-5 a4 | b2.-4 b4 | c'2.-5 c'4 | c'-5 b a g |
  g4.-5 f8 e4 c'-5 | c' b a g | g4.-5 f8 e4 e | e e e e8 f |
  g2. f8 e | d4-2 d d d8 e | f2. e8 d | c4-1 c'2-5 a4 |
  g4.-4 f8 e4 f | e2 d | c1 |
}
left = {
  \key c \major \time 4/4
  c2-5 g-1 | e-3 d | g-1 g,-5 | c4-4 d e c |
  f4-4 a c'-1 a | g-5 b d'-1 b | c'-1 g e c | c-5 g-1 f e |
  c2 c | c4-5 g-1 f e | c2 c | c4 g c g |
  c4 e g c | g,-5 g-1 g, g | g,-5 b, d g, | c2-5 f-2 |
  c2 c4-3 d | g2-1 g,-5 | c4-2 g,-5 <c g>2 |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 138 }
}
