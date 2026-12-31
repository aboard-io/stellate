% Ode to Joy, theme
% Ludwig van Beethoven, 1824. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  e4-3\p e f g | g f e d | c c d e | e4. d8 d2 |
  e4 e f g | g f e d | c c d e | d4. c8 c2 |
  d4-2\mf d e c | d e8( f) e4 c | d e8( f) e4 d | c d g,-1 e-3~ |
  e4 e f g | g f e d | c c d e | d4.\> c8 c2\p |
}
left = {
  \key c \major \time 4/4
  c2-1 b, | c g, | a, g, | g,2 g4-1 f |
  e2 d | c g, | a, g, | g, c |
  b,2-2 c | b, c | b, gis,-4 | a,4-3 fis,-5 g,2-4 |
  c2-1 b, | c g, | a, d-1 | g, <c g> |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 116 }
}
