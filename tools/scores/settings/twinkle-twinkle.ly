% Twinkle, Twinkle, Little Star (Ah! vous dirai-je, maman)
% Traditional, 1761. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 4/4
  c4-1\p c g-4 g | a-5 a g2 | f4-4 f e e | d d c2 |
  g4-5\mf g f f | e e d2 | g4 g f f | e\> e d2 |
  c4-1\p c g-4 g | a a g2 | f4 f e e | d\> d c2\p |
}
left = {
  \key c \major \time 4/4
  c2-5 e | f-2 e | d-4 c | g,-5 c-2 |
  e2-3 d | c g | e d | c4 e g2 |
  c4-5 g-1 e g | f2-2 e4 g | d a-1 c g | g-1 g,-5 c2 |
}
verse = \lyricmode {
  Twin -- kle, twin -- kle, lit -- tle star, How I won -- der what you are! Up a -- bove the world so high, Like a dia -- mond in the sky. Twin -- kle, twin -- kle, lit -- tle star, How I won -- der what you are!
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
