% Lullaby, easy (Wiegenlied, Op. 49 No. 4)
% Johannes Brahms, 1868. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key d \major \time 3/4
  \partial 4 fis8-2\p fis | a4.-4 fis8 fis4 | a2 fis8-2 a | d'4-5 cis'4. b8 | b4-4 a e8-1 fis |
  g4-3 e e8-1 fis | g2 e8-1 g | cis'8-5 b a4 cis'-4 | d'2-5 d8-1 d |
  d'2-5 b8 g | a2-4 fis8 d-1 | g4-3 a b | a2-4 d8-1 d |
  d'2-5 b8 g | a2-4 fis8 d-1 | g4-4\> fis e | d2\pp
}
left = {
  \key d \major \time 3/4
  \partial 4 r4 | d4-5 a-1 fis | d a fis | d a a, | d fis a |
  a,4-5 e g-1 | a, cis e | a, e g | d-5 fis a |
  g4-5 b d'-1 | d a fis | b,-3 a, g, | d-5 a fis |
  g4-5 b d'-1 | d a fis | e a a, | <d a>2
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 84 }
}
