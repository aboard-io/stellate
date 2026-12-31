% London Bridge Is Falling Down
% Traditional, 1879. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  g4.-4\mf a8 g4 f | e f g2 | d4-1 e f2 | e4-2 f g2 |
  g4.-4 a8 g4 f | e f g2 | d2-1 g-4 | e4-3 c2. |
}
left = {
  \key c \major \time 4/4
  c2-5 g-1 | c e | g-1 d-4 | c e |
  c4 g e g | c g e c | f2-1 b,-5 | c4-4 g c2 |
}
verse = \lyricmode {
  Lon -- don Bridge is fall -- ing down, fall -- ing down, fall -- ing down, Lon -- don Bridge is fall -- ing down, my fair la -- dy.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 126 }
}
