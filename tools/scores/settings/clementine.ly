% Clementine
% Percy Montrose, 1884. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key f \major \time 3/4
  \partial 4 f8.-1\mp f16 | f4 c-1 a8.-3 a16 | a4 f-1 f8. a16 | c'4-5 c' bes8. a16 | g2 g8.-2 a16 |
  bes4-4 bes a8. g16 | a4 f-1 f8. a16 | g4 c-1 e8.-2 g16 | f2 f8.-1\mf f16 |
  f4 c-1 a8.-3 a16 | a4 f-1 f8. a16 | c'4-5 c' bes8. a16 | g2 g8.-2 a16 |
  bes4-4 bes a8. g16 | a4 f-1 f8. a16 | g4 c-1 e8.-2 g16 | f2
}
left = {
  \key f \major \time 3/4
  \partial 4 r4 | f2-1 c4 | f2 c4 | f-3 a-1 g | c2-5 e4 |
  c2 e4 | f2 a,4 | c2 c4 | f-1 c a, |
  f4-1 c a, | f c a, | f-3 a g | c-5 e c |
  c4 g-1 e | f c a, | c-5 g e | f,-5 <f, c>
}
verse = \lyricmode {
  In a cav -- ern, in a can -- yon, Ex -- ca -- vat -- ing for a mine, Dwelt a min -- er, for -- ty -- nin -- er, And his daugh -- ter Clem -- en -- tine. Oh my dar -- ling, oh my dar -- ling, Oh my dar -- ling Clem -- en -- tine, You are lost and gone for -- ev -- er, Dread -- ful sor -- ry, Clem -- en -- tine.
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
