% Frère Jacques
% Traditional, 1780. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  c4-1\p d e c | c d e c | e-3 f g2 | e4 f g2 |
  g8-4 a-5 g f e4 c | g8 a g f e4 c | c-4 g,-1 c2 | c4 g, c2 |
  c'4-1\mf d' e' c' | c' d' e' c' | e'-3 f' g'2 | e'4 f' g'2 |
  g'8-4 a'-5 g' f' e'4 c' | g'8 a' g' f' e'4 c' | c'-4 g-1 c'2 | c'4 g c'2 |
  e'4-3 f' g'2 | e'4\> d' c'2\p |
}
left = {
  \key c \major \time 4/4
  c4-1 g,-4 c2 | c4 g, c2 | c4 g, c2 | c4 g, c2 |
  c4 g, c2 | c4 g, c2 | c4-5 e c2 | c4 e c2 |
  c1 | c | c4-5 d e c | c d e c |
  e4-3 f g2 | e4 f g2 | g8-2 a-1 g f e4 c | g8 a g f e4 c |
  c4-1 g,-4 c2 | c4 g, c2 |
}
verse = \lyricmode {
  Frè -- re Jac -- ques, Frè -- re Jac -- ques, Dor -- mez vous? Dor -- mez vous? Son -- nez les ma -- ti -- nes, Son -- nez les ma -- ti -- nes, Din, din, don. Din, din, don.
  Frè -- re Jac -- ques, Frè -- re Jac -- ques, Dor -- mez vous? Dor -- mez vous? Son -- nez les ma -- ti -- nes, Son -- nez les ma -- ti -- nes, Din, din, don. Din, din, don. _ _ _ _ _ _
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 116 }
}
