% Oh! Susanna
% Stephen Foster, 1848. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key d \major \time 4/4
  \partial 4 d8-1\mf e | fis4-3 a-5 a4. b8 | a4-4 fis d4. e8 | fis4 fis e d | e2. d8 e |
  fis4-3 a a4. b8 | a4-4 fis d4. e8 | fis4 fis e e | d2. r4 |
  g2-3\f g | b4-5 b2 b4 | a a fis d-1 | e2. d8-1\mf e |
  fis4-3 a a4. b8 | a4-4 fis d4. e8 | fis4 fis e e | d2.
}
left = {
  \key d \major \time 4/4
  \partial 4 r4 | d4-5 a-1 fis a | d a fis a | d2 g-1 | a,4-5 e-2 a-1 r |
  d4-5 a fis a | d a fis a | a,2-5 a-1 | d4-2 a,-5 d r |
  g2-1 b,-4 | g,4-5 d-2 g-1 d | fis2 d | a,4-5 cis e g |
  fis4-3 a d a | fis a d a | a,2 a | d4-2 a,-5 <d a>
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 144 }
}
