% Silent Night, easy
% Franz Xaver Gruber, 1818. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 3/4
  g4.-3\p( a8) g4 | e2.-1 | g4.-3( a8) g4 | e2. |
  d'2-5 d'4 | b2.-3 | c'2-4 c'4 | g2.-1 |
  a2-2 a4 | c'4.-4( b8) a4 | g4.-3 a8 g4 | e2.-1 |
  a2-2 a4 | c'4.-4 b8 a4 | g4.-3 a8 g4 | e2.-1 |
  d'2-3\mf d'4 | f'4.-5 d'8 b4 | c'2.-2( | e'2.-4) |
  c'4-5\>( g-3) e | g4.-5 f8 d4 | c2.-1~\p | c |
}
left = {
  \key c \major \time 3/4
  c4-5 e g | c e g | c e g | c g-1 e |
  g,-5 d g | g-1 f d | c-5 e g | c g e |
  f-4 a c'-1 | f a c' | c-5 e g | c g e |
  f-4 c'-1 a | f a c' | c-5 e g | c g e |
  g,-5 d g | g, d g | c-5 e g | c'-1 g e |
  c-5 e g | g,-5 d f-1 | c-5 e g | <c g>2. |
}
verse = \lyricmode {
  Si -- lent night, ho -- ly night, All is calm, all is bright, Round yon Vir -- gin Moth -- er and Child, Ho -- ly In -- fant so ten -- der and mild, Sleep in heav -- en -- ly peace, Sleep in heav -- en -- ly peace.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 96 }
}
