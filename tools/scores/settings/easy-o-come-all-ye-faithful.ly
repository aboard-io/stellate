% O Come, All Ye Faithful, easy
% John Francis Wade, 1751. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key f \major \time 4/4
  \partial 4 f4-4\mf | f2 c4-1 f | g2 c-1 | a4-3 g a bes | a2 g4 f-4 |
  f2-4 e4 d | e-3 f g a | e2-3 d4. c8 | c2. r4 |
  c'2-5 bes4 a | bes2 a | g4-3 a f g | e4.-3 d8 c4 f-1\p |
  f4 e f g | f2 c4-1 a-3\< | a g a bes | a2 g4 a\mf |
  bes4-5 a g f | e2-1 f4 bes-4 | a2 g4. f8 | f2.
}
left = {
  \key f \major \time 4/4
  \partial 4 r4 | f2-1 a,-5 | c-4 e | f4 e f g | f2 c4 d |
  a,2-3 c4 g, | c-5 d e f | g2-1 g,-5 | c4-4 e c r |
  a2-1 g4 f | g2 f | e4-2 f d bes, | c2 a,4 r |
  a,4-4 c f e | d2 a,4 f | f-1 c f g | f2 c4 f |
  g4-1 f e d | c2 d4 g, | c2 c | f,4-5 c f
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 112 }
}
