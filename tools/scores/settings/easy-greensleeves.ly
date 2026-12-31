% Greensleeves, easy
% Traditional, 1580. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key e \minor \time 3/4
  \partial 4 e4-1\p | g2-3 a4 | b4.-5 cis'8 b4 | a2-4 fis4 | d4.-1 e8 fis4 |
  g2-4 e4 | e4.-3 dis8 e4 | fis2-4 dis4 | b,2-1 e4-1 |
  g2-3 a4 | b4.-5 cis'8 b4 | a2-4 fis4 | d4.-1 e8 fis4 |
  g4.-5 fis8 e4 | dis4.-2 cis8 dis4 | e2.~ | e2 r4 |
  d'2.-5\mf | d'4. cis'8 b4 | a2-4 fis4 | d4.-1 e8 fis4 |
  g2-4 e4 | e4.-3 dis8 e4 | fis2-4 dis4 | b,2.-1 |
  d'2.-5 | d'4. cis'8 b4 | a2-4 fis4 | d4.-1 e8 fis4 |
  g4.-5\> fis8 e4 | dis4.-2 cis8 dis4 | e2.~\p | e2
}
left = {
  \key e \minor \time 3/4
  \partial 4 r4 | e4-1 b,-4 e | e-5 g e | d-2 a,-5 d | d-5 fis d |
  e-4 g c-5 | c2 a,4 | b,-5 fis-1 b, | b,-1 a, g, |
  e4-1 b,-4 e | e-5 g e | d-2 a,-5 d | d-5 fis d |
  c2-3 a,4 | b,-5 fis-1 b, | e-1 b, g, | e,2-5 r4 |
  g4-5 b d'-1 | g b g | d-5 a-1 d | d fis d |
  e-4 g c-5 | c2 a,4 | b,-5 fis-1 b, | b,-5 d fis |
  g4-5 b d'-1 | g b g | d-5 a-1 d | d fis d |
  c2-3 a,4 | b,-5 fis-1 b, | e-1 b, g, | <e, b,>2
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 126 }
}
