% Deck the Halls (Nos Galan)
% Traditional, 1794. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  g4.-5\mf f8 e4 d | c d e c | d8-2 e f d e4.-3 d8 | c4-2 b,-1 c2 |
  g4.-5 f8 e4 d | c d e c | d8-2 e f d e4.-3 d8 | c4-2 b,-1 c2 |
  d4.-1\mp e8 f4 d | e4.-2 f8 g4 d-1 | e8-1 fis g4-3 a8-1 b c'4 | b-3 a g2 |
  g4.-5\f f8 e4 d | c d e c | a8-5 a a a g4. f8 | e4 d c2 |
}
left = {
  \key c \major \time 4/4
  c2-1 c4 g, | a,-4 g, c2 | g,-5 c | g, c |
  c4-5 g c g, | a,-4 g, c2 | g,-5 c | g,4 g, c2 |
  g4-1 d b, g, | c-1 g, c b, | c-5 e d c | g-1 d g,2 |
  c2-1 c4 g, | a,-4 g, c2 | f-2 c-5 | g,-5 <c g> |
}
verse = \lyricmode {
  Deck the halls with boughs of hol -- ly, Fa la la la la, la la la la. 'Tis the sea -- son to be jol -- ly, Fa la la la la, la la la la. Don we now our gay ap -- par -- el, Fa la la, la la la, la la la. Troll the an -- cient Yule -- tide car -- ol, Fa la la la la, la la la la.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 144 }
}
