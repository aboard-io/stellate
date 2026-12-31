% Yankee Doodle
% Traditional, 1782. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 2/4
  g8-1\mf g a b | g b a d-1 | g-2 g a b | g4 fis |
  g8-1 g a b | c'-5 b a g | fis-3 d-1 e fis | g4 g |
  e8.-2\f fis16 e8 d | e fis g4 | d8.-3 e16 d8 c | b,4-1 d |
  e8.-2 fis16 e8 d | e fis g e | d-1 g-4 fis a | g4 g |
}
left = {
  \key g \major \time 2/4
  g4-1 d | g d | g d | e d |
  g4 fis | e c | d c | b,8-3 d g4 |
  c4-3 e-1 | c-2 g,-5 | g-1 d | g b,-4 |
  c4-3 e-1 | c-3 cis-2 | d-1 d | g,8-5 d g4 |
}
verse = \lyricmode {
  Yan -- kee Doo -- dle went to town, a -- rid -- ing on a po -- ny, Stuck a feath -- er in his cap and called it mac -- a -- ro -- ni. Yan -- kee Doo -- dle, keep it up, Yan -- kee Doo -- dle dan -- dy, Mind the mu -- sic and the step, and with the girls be han -- dy.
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
