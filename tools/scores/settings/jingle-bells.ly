% Jingle Bells, chorus
% James Lord Pierpont, 1857. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key g \major \time 4/4
  b4-3\mf b b2 | b4 b b2 | b4 d'-5 g4.-1 a8 | b1 |
  c'4-4 c' c'4. c'8 | c'4 b b b8 b | b4 a a b | a2( d')-5 |
  b4-3 b b2 | b4 b b2 | b4 d'-5 g4.-1 a8 | b1 |
  c'4-4\f c' c'4. c'8 | c'4 b b b8 b | d'4-5 d' c' a | g1-1 |
}
left = {
  \key g \major \time 4/4
  g4-1 d-4 g d | g d g d | g d b, d | g-1 fis e d |
  c4-5 e g e | g,-5 b, d g | a,-5 cis e cis | d-5 a-1 fis d |
  g4-1 d-4 g d | g d g d | g d b, d | g-1 fis e d |
  c4-5 e g e | g,-5 b, d g | d-5 a-1 fis d | g d g,2 |
}
verse = \lyricmode {
  Jin -- gle bells, jin -- gle bells, Jin -- gle all the way! Oh, what fun it is to ride In a one -- horse o -- pen sleigh! Jin -- gle bells, jin -- gle bells, Jin -- gle all the way! Oh, what fun it is to ride In a one -- horse o -- pen sleigh!
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Lyrics \lyricsto "tune" \verse
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 176 }
}
