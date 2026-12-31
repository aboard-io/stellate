% Canon in D major, easy
% Johann Pachelbel, 1690. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key d \major \time 4/4
  R1 | R1 |
  fis'4-4\p e' d' cis' | b-3 a b cis' |
  <d' fis'>4\mp <cis' e'> <b d'> <a cis'> | <g b> <fis a> <g b> <e cis'> |
  d8-1\mf fis a g fis d fis e | d-2 b,-1 d a-5 g b a g |
  fis8-3 d e cis'-5 d'-1 fis' a'-5 a-1 | b-2 g a fis d-1 d'-5 d'8. cis'16 |
  <d' fis'>4\f <cis' e'> <b d'> <a cis'> | <g b> <fis a> <g b>\> <e cis'> |
  <d fis d'>1\p |
}
left = {
  \key d \major \time 4/4
  d4-1 a,-4 b,-3 fis,-5 | g,-4 d-1 g, a, |
  d4-1 a,-4 b,-3 fis,-5 | g,-4 d-1 g, a, |
  d4-1 a,-4 b,-3 fis,-5 | g,-4 d-1 g, a, |
  d4-1 a,-4 b,-3 fis,-5 | g,-4 d-1 g, a, |
  d4-1 a,-4 b,-3 fis,-5 | g,-4 d-1 g, a, |
  d8-5 a-1 a,-5 e-1 b,-5 fis-1 fis,-5 cis-1 | g,-5 d-1 d,-5 a,-1 g,-5 d-1 a,-5 e-1 |
  <d, d>1 |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 66 }
}
