% Amazing Grace (New Britain)
% Traditional, 1835. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 3/4
  \partial 4 d4-1\p | g2-2 b8-4( g) | b2 a4-3 | g2-2 e4-1 | d2 d4-1 |
  g2-2\< b8( g) | b2 a4 | d'2.-5~\mf | d'2 b4-3 |
  d'4.-5( b8) d'( b) | g2-2 d4-1 | e4.-2( g8) g( e) | d2 d4-1 |
  g2-2\> b8( g) | b2 a4-3 | g2.-2~\p | g2
}
left = {
  \key g \major \time 3/4
  \partial 4 r4 | g,2-5 d4 | g2-1 d4 | e2 c4-4 | g,-5 b, d |
  g2-1 d4 | e2 cis4 | d2.-1 | d4 c b, |
  b,2-3 g,4 | e2-1 b,4 | c2-3 e4 | g,-5 b, d |
  g2-1 d4 | e2 d4 | g,-5 d g | <g, d>2
}
verse = \lyricmode {
  A -- maz -- ing grace! how sweet the sound That saved a wretch like me! I once was lost, but now am found, Was blind, but now I see.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 84 }
}
