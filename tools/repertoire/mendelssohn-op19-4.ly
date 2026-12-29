\version "2.24.0"
% Felix Mendelssohn, Song Without Words in A major, Op. 19 No. 4 ("Confidence").
% Written out from the printed page: Songs Without Words, G. Schirmer, New York, 1915, page 12
% (https://archive.org/details/schirmerslibrary00unse_omr), which is in the public domain.
% This file is in the public domain too. A bar to a line, numbered as in the print from its first bar.
\header { title = "Song Without Words" opus = "Op. 19 No. 4" composer = "Felix Mendelssohn (1809-1847)" license = "Public Domain" }

right = {
  \key a \major \time 4/4 \tempo "Moderato" 4 = 84
  <cis' a'>16\p( e' cis' e' a' e' <gis' b'> e' <a' cis''> e' cis' e' cis'' a' <b' d''> a' | % 1
  <cis'' e''>16\< a' <cis'' e''> a' <d'' fis''> a' <e'' gis''> a') << { b''8( a'' gis''\! fis'' } \\ { gis''16 a' fis'' a' e'' a' d'' a' } >> | % 2
  << { e''8 d'' cis'' b' a' cis'' b' gis') } \\ { cis''16 fis' b' fis' e' fis' d' fis' cis' e' cis'' e' d' e' gis' e' } >> | % 3
  <cis' a'>16( e' cis' e' a' cis'' e'' cis'') <cis' a'>8 r <cis' a'>8 r | % 4
  <cis' a'>8 r r e'8\mf <e' a'>4(\< <e' gis' b'>4 | % 5
  <e' a' cis''>4.)\! cis''8 <fis' a' cis''>8( cis'' e''8. d''16 | % 6
  <fis' cis''>4 b'8) b'8 <fis' d''>4( <eis' cis''>4 | % 7
  <cis' fis' a'>4.) a'8\p << { b'4.( cis''8 } \\ { a'4( gis'4) } \\ { d'2 } >> | % 8
  <cis' a'>4) r8 e'8\f <e' a'>4(\< <e' gis' b'>4 | % 9
  <e' a' cis''>4.)\! cis''8 << { cis''8( cis'' \grace cis''8 e''8. d''16 } \\ { <fis' a'>2 } >> | % 10
  <fis' cis''>4 b'8) b'8 <fis' d''>4(\dim <eis' cis''>4 | % 11
  <cis' fis' a'>4.) a'8\p << { b'4.( cis''8 } \\ { a'4( gis'4) } \\ { d'2 } >> | % 12
  <cis' a'>4) r4 <e' a' e''>4(\sf <b' d''>8 <a' cis''>8) | % 13
  <e' gis' cis''>4( b'8) r8 <e' a'>8(-. <e' a'>-. <d' gis'>-. <cis' fis'>-.) | % 14
  << { fis'4( e'4) ~ <cis' e'>8( <dis' fis'> <e' gis'> <fis' a'>) } \\ { <b d'>2 s2 } >> | % 15
  << { b'8( e'' b'8. gis'16 b'4 a'8 fis'8) } \\ { e'2. dis'4 } >> | % 16
  <a b dis' fis'>4( <gis e'>8) r8 <cis' e' cis''>4 <e' cis''>8( a'8) | % 17
  <d' gis'>4( fis'8) r8 <cis' e' cis''>4 <e' cis''>8( a'8) | % 18
  <d' gis'>4( fis'8) r8 << { fis''4(\rf cis''4) ~ } \\ { fis'2 ~ } >> | % 19
  <fis' cis''>8 <fis' b'>8-.(\p <fis' cis''>-. <fis' d''>-.) << { cis''4( b'8 e''8) } \\ { e'2 } >> | % 20
  <e' gis' d''>4( <a' cis''>8) e'8 << { a'4->( b'4-> } \\ { r8 e'8\cresc r8 <e' gis'>8 } >> | % 21
  << { cis''4.) cis''8 cis''8 cis''8( \grace cis''8 e''8. d''16) } \\ { r8 <e' a'>8 <e' a'> <e' a'> r8 <e' a'>8 <e' a'> <e' a'> } >> | % 22
  << { cis''4( b'8) b'8 } \\ { r8 a'8 a' a' } >> a''4\ff a''4 | % 23
  a''8( e'' cis'' fis''\dim e'' cis'' a' fis' | % 24
  << { e'2) ~ e'8(\p dis' d'8. b16) } \\ { r4 <a cis'>4 <gis b>2 } >> | % 25
  a16\pp( e' cis' e' a' e' <gis' b'> e' <a' cis''> e' cis' e' cis'' a' <b' d''> a' | % 26
  <cis'' e''>16\< a' <cis'' e''> a' <d'' fis''> a' <e'' gis''> a') << { b''8( a'' gis''\! fis'' } \\ { gis''16 a' fis'' a' e'' a' d'' a' } >> | % 27
  << { e''8 d'' cis'' b' a' cis'' b' gis') } \\ { cis''16 fis' b' fis' e' fis' d' fis' cis' e' cis'' e' d' e' gis' e' } >> | % 28
  <cis' a'>16\p( e' cis' e' a' cis'' e'' cis'') <a' e'' a''>8-. r <a' e'' a''>8-. r | % 29
  <a' e'' a''>8-. r8 r4 r2\fermata | % 30
}

left = {
  \key a \major \time 4/4 \clef bass
  <a, a>1 | % 1
  <a,, a,>4. <gis,, gis,>8 <fis,, fis,>2 ~ | % 2
  <fis,, fis,>4 <d, d>4 <e, e>2 | % 3
  <a, e>4 r4 <a, e>8 r <a, e>8 r | % 4
  <a, e>8 r r e8 <cis a>4( <e b>4 | % 5
  <a cis'>2) <fis a cis'>2 | % 6
  <d fis>2 <b, gis>4( <cis gis>4 | % 7
  <fis a>2) <e, e>2( | % 8
  <a, e>4) r8 e8 <cis a>4( <e b>4 | % 9
  << { cis'4. cis'8 cis'8 cis'8( e'8. d'16 } \\ { a2) <fis a>2 } >> | % 10
  << { cis'4 b8) r8 b,4( <cis gis>4 } \\ { d4 r4 s2 } >> | % 11
  <fis a>2) <e, e>2 | % 12
  << { r8 e8 e e e e e e } \\ { a,2 cis2 } >> | % 13
  << { r8 e8 e e e e-. e-. e-. } \\ { d2( cis8) cis-. b,-. a,-. } >> | % 14
  << { r8 e8 e e s4 b8 a8 } \\ { gis,2 e8 a,8 gis, fis, } >> | % 15
  << { gis2( fis4. a8) } \\ { b,1 } >> | % 16
  << { s2 a8 a a a } \\ { e,2 a,4 cis4 } >> | % 17
  << { a8 a a a a a a a } \\ { d2 a,4 cis4 } >> | % 18
  << { a8 a a a a a a a } \\ { d2 cis2 ~ } >> | % 19
  << { a8 a a a a4( gis4) } \\ { cis8 d-. cis-. b,-. e2 } >> | % 20
  a,2 r8 <cis e a>8 r8 <e gis b>8 | % 21
  r8 <a cis'>8 <a cis'> <a cis'> r8 <cis e a cis'>8 <cis e a cis'> <cis e a cis'> | % 22
  r8 <fis a dis'>8 <fis a dis'> <fis a dis'> <f a d'>8 <f a d'> <f a b d'> <f a b d'> | % 23
  <e a cis'>4 r4 r2 | % 24
  r4 e4 <e, d>2( | % 25
  << { cis4) s4 s2 } \\ { a,1 } >> | % 26
  <a,, a,>4. <gis,, gis,>8 <fis,, fis,>2 ~ | % 27
  <fis,, fis,>4 <d, d>4 <e, e>2 | % 28
  <a, e>4 r4 <a cis' e'>8-. r <a cis' e'>8-. r | % 29
  <a cis' e'>8-. r8 r4 r2\fermata | % 30
}

\score { \new PianoStaff << \new Staff = "RH" \right \new Staff = "LH" \left >> \layout { } \midi { } }
