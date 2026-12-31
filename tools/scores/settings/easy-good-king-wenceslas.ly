% Good King Wenceslas, easy
% Traditional, 1582. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key f \major \time 4/4
  f4-4\mf f f g | f f c2-1 | d4-2 c d e | f2 f |
  f4-4 f f g | f f c2-1 | d4-2 c d e | f2 f |
  c'4-5\mp bes a g | a g f2-1 | d4-2 c d e | f2 f |
  c4-1\mf c d e | f f g2 | c'4-5 bes a g | f2-1( bes-4) | f1-1 |
}
left = {
  \key f \major \time 4/4
  f2-1 d4 e | f2 a,-5 | bes,4-2 a, g, c | f c f,2-5 |
  f2-1 d4 c | f2 a,-5 | bes,4-2 a, g, c | f c f2 |
  a4-1 g f e | f c d2 | bes,4-2 a, g, c | f c f,2 |
  a,2-3 bes,4 c | d2 c | a4-1 g f e | d2-2 g,-5 | <f, c>1 |
}
verse = \lyricmode {
  Good King Wen -- ces -- las looked out On the feast of Ste -- phen, When the snow lay round a -- bout, Deep and crisp and e -- ven. Bright -- ly shone the moon that night, Though the frost was cru -- el, When a poor man came in sight, Gath -- 'ring win -- ter fu -- el.
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 132 }
}
