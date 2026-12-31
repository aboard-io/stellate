% Auld Lang Syne
% Traditional, 1799. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key f \major \time 4/4
  \partial 4 c4-1\p | f4.-2 f8 f4 a-4 | g4.-3 f8 g4 a | f4.-1 f8 a4-2 c'-4 | d'2.-5 d'4 |
  c'4.-4 a8 a4 f | g4.-3 f8 g4 a | f4.-4 d8 d4 c | f2.-2 d'4-5\mf |
  c'4.-4 a8 a4 f-1 | g4.-2 f8 g4 d'-5 | c'4.-4 a8-2 a4 c' | d'2.-5 d'4 |
  c'4.-4 a8 a4 f | g4.-3\> f8 g4 a | f4.-4 d8 d4 c | f2.-4\p
}
left = {
  \key f \major \time 4/4
  \partial 4 r4 | f2-1 c-4 | c e | f a | bes4-1 f d bes, |
  f2-1 d | c-5 e | bes,2-4 bes,4 c | f c a, bes, |
  a,2 d | c bes, | a, f | bes,4-5 d f bes |
  a2-1 d | c-5 e | bes,2-4 bes,4 c | f, c <f, c>
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 100 }
}
