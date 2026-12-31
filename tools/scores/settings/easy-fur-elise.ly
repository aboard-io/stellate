% Für Elise, opening
% Ludwig van Beethoven, 1810. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key a \minor \time 3/8
  \partial 8 e'16-5\pp dis'-4 | e' dis' e' b-2 d'-4 c'-3 | a8-1 r16 c-1 e a | b8-4 r16 e-1 gis b | c'8-5 r16 e-1 e'-5 dis'-4 |
  e'16 dis' e' b-2 d'-4 c'-3 | a8-1 r16 c-1 e a | b8-4 r16 e-1 c'-4 b | a8 r e'16-5 dis'-4 |
  e'16 dis' e' b-2 d'-4 c'-3 | a8-1 r16 c-1 e a | b8-4 r16 e-1 gis b | c'8-5 r16 e-1 e'-5 dis'-4 |
  e'16 dis' e' b-2 d'-4 c'-3 | a8-1 r16 c-1 e a | b8-4 r16 e-1 c'-4 b | a4
}
left = {
  \key a \minor \time 3/8
  \partial 8 r8 | r4. | a,16-5 e-2 a-1 r r8 | e,16-5 e-1 gis r r8 | a,16-5 e a r r8 |
  r4. | a,16 e a r r8 | e,16 e gis r r8 | a,16 e a r r8 |
  r4. | a,16 e a r r8 | e,16 e gis r r8 | a,16 e a r r8 |
  r4. | a,16 e a r r8 | e,16 e gis r r8 | a,16 e a8
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 64 }
}
