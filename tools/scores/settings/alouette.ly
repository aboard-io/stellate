% Alouette, refrain
% Traditional, 1879. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key f \major \time 4/4
  f4.-1\mf g8 a4 a | g8-2 f g a f4-4 c-1 | f4.-1 g8 a4 a | g8 f g a f2 |
  f4.\f g8 a4 a | g8 f g a f4-4 c-1 | f4.-1 g8 a4 a | g8 f g a f2 |
}
left = {
  \key f \major \time 4/4
  f2-1 c-4 | c f | f4 c a, c | bes,-2 c f,2-5 |
  f4-5 a c'-1 a | c-5 g f a | f-5 a c' a | bes,-3 c <f, c>2 |
}
verse = \lyricmode {
  A -- lou -- et -- te, gen -- tille a -- lou -- et -- te, A -- lou -- et -- te, je te plu -- me -- rai. A -- lou -- et -- te, gen -- tille a -- lou -- et -- te, A -- lou -- et -- te, je te plu -- me -- rai.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 132 }
}
