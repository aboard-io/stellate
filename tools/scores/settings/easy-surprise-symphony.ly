% Surprise Symphony, theme
% Joseph Haydn, 1791. The tune is in the public domain.
% This setting was written for Stellate from the tune itself. No edition was copied.
% Copyright (c) 2026 Paul Ford. SPDX-License-Identifier: MIT
\version "2.18.2"

right = \fixed c' {
  \key c \major \time 2/4
  c8-1\p\staccato c\staccato e\staccato e\staccato | g-5\staccato g\staccato e4 | f8-4\staccato f\staccato d\staccato d\staccato | b,-3\staccato b,\staccato g,4-1 |
  c8-1\staccato c\staccato e\staccato e\staccato | g\staccato g\staccato e4-1 | c'8-5\staccato c'\staccato fis-2\staccato fis\staccato | g4-3 r |
  c8-1\pp\staccato c\staccato e\staccato e\staccato | g-5\staccato g\staccato e4 | f8-4\staccato f\staccato d\staccato d\staccato | b,-3\staccato b,\staccato g,4-1 |
  c8-1\staccato c\staccato e\staccato e\staccato | g\staccato g\staccato e4-1 | c'8-5\staccato c'\staccato fis-2\staccato fis\staccato | g4-3 <d g b>\ff |
}
left = {
  \key c \major \time 2/4
  c4-5 g-1 | e-3 c | d f | g,-5 g, |
  c4-5 g-1 | e-3 c | a,-4 d-1 | g,-5 r |
  c4-5 g-1 | e-3 c | d f | g,-5 g, |
  c4-5 g-1 | e-3 c | a,-4 d-1 | g,-5 <g, d g> |
}

\score {
  \new PianoStaff <<
    \new Staff = "right" \new Voice = "tune" \right
    \new Staff = "left" { \clef bass \left }
  >>
  \layout { }
  \midi { \tempo 4 = 72 }
}
