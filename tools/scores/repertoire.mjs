// SPDX-License-Identifier: MIT
// Title authorities for widely arranged pieces. An entry identifies a
// particular tune or movement, never every piece from the enclosing set.
const beethoven = 'Ludwig van Beethoven';
const bach = 'Johann Sebastian Bach';
const folk = 'Traditional';
const ballet = 'Pyotr Ilyich Tchaikovsky';
const tunes = [
  [/^(?:.*\b(?:fue?r elise|para elisa|lettre a elise)|.*\bwoo ?59)\b/,
    'Für Elise', beethoven, 'WoO 59', 'piano'],
  [/^(?:ode (?:to|an die) (?:joy|freude)|hymne an die nacht|joyful joyful|himno de la alegria|inno alla gioia)\b/,
    'Ode to Joy', beethoven, 'Op. 125, IV'],
  [/^(?:canon and gigue in d major p ?37|[ck]anon (?:in d|pachelbel)|pachelbel(?: s|s)? (?:canon|kanon))\b/,
    'Canon in D', 'Johann Pachelbel', 'P. 37', 'violin'],
  [/^(?:clair de lune|suite bergamasque .*clair de lune)\b/,
    'Clair de lune', 'Claude Debussy', 'L. 75, III', 'piano'],
  [/^(?:frere jacques|kia con buom vang|bruder jakob|are you sleeping brother john)\b/,
    'Frère Jacques', folk],
  [/^(?:greensleeves|green sleeves|what child is this)\b/, 'Greensleeves', folk],
  [/^amazing grace\b/, 'Amazing Grace', folk],
  [/^(?:silent night|stille nacht|noche de paz|douce nuit|noite feliz)\b/,
    'Silent Night', 'Franz Gruber'],
  [/^(?:carol of the bells|shchedryk|щедрик)\b/, 'Carol of the Bells', 'Mykola Leontovych'],
  [/^(?:air on (?:the )?g string|aria sulla quarta corda)\b/, 'Air on the G String', bach, 'BWV 1068, II'],
  [/^(?:we wish you a merry christmas)\b/, 'We Wish You a Merry Christmas', folk],
  [/^good king wenceslas\b/, 'Good King Wenceslas', folk],
  [/^the first no(?:el|well)\b/, 'The First Noel', folk],
  [/^the holly and the ivy\b/, 'The Holly and the Ivy', folk],
  [/^the twelve days of christmas\b/, 'The Twelve Days of Christmas', folk],
  [/^joy to the world$/, 'Joy to the World', 'Lowell Mason'],
  [/^(?:o holy night|cantique de noel)\b/, 'O Holy Night', 'Adolphe Adam'],
  [/^(?:adeste fideles|o come all ye faithful)\b/, 'Adeste Fideles', 'John Francis Wade'],
  [/^hark the herald angels sing\b/, 'Hark! The Herald Angels Sing', 'Felix Mendelssohn'],
  [/^(?:the )?star spangled banner\b/, 'The Star-Spangled Banner', 'John Stafford Smith'],
  [/^camptown races\b/, 'Camptown Races', 'Stephen Foster'],
  [/^oh? susanna\b/, 'Oh! Susanna', 'Stephen Foster'],
  [/^happy birthday(?: to you)?$/, 'Happy Birthday to You', 'Mildred J. Hill'],
  [/^daisy bell\b/, 'Daisy Bell', 'Harry Dacre'],
  [/^london bridge(?: is falling down)?$/, 'London Bridge Is Falling Down', folk],
  [/^mary had a little lamb$/, 'Mary Had a Little Lamb', folk],
  [/^row row row your boat$/, 'Row, Row, Row Your Boat', folk],
  [/^the parting glass$/, 'The Parting Glass', folk],
  [/^the blue bells of scotland$/, 'The Blue Bells of Scotland', folk],
  [/^the campbells are coming$/, 'The Campbells Are Coming', folk],
  [/^megalovania(?: from undertale)?$/, 'Megalovania', 'Toby Fox'],
  [/^the final countdown$/, 'The Final Countdown', 'Joey Tempest'],
  [/^take on me$/, 'Take On Me', 'a-ha'],
  [/^viva la vida$/, 'Viva la Vida', 'Coldplay'],
  [/^seven nation army$/, 'Seven Nation Army', 'Jack White'],
  [/^white christmas$/, 'White Christmas', 'Irving Berlin'],
  [/^feliz navidad$/, 'Feliz Navidad', 'José Feliciano'],
  [/^mr blue sky$/, 'Mr. Blue Sky', 'Jeff Lynne'],
  [/^fly me to the moon$/, 'Fly Me to the Moon', 'Bart Howard'],
  [/^por una cabeza$/, 'Por una cabeza', 'Carlos Gardel'],
  [/^the entertainer\b/, 'The Entertainer', 'Scott Joplin', '', 'piano'],
  [/^maple leaf rag\b/, 'Maple Leaf Rag', 'Scott Joplin', '', 'piano'],
  [/^jingle bells\b/, 'Jingle Bells', 'James Lord Pierpont'],
  [/^(?:auld lang syne|ce n est qu un au revoir)\b/, 'Auld Lang Syne', folk],
  [/^scarborough fair\b/, 'Scarborough Fair', folk],
  [/^deck the halls?\b/, 'Deck the Halls', folk],
  [/^(?:o christmas tree|o tannenbaum)\b/, 'O Tannenbaum', folk],
  [/^(?:twinkle twinkle little star|ah vous dirai je maman)\b/, 'Twinkle, Twinkle, Little Star', folk],
  [/^when the saints go marching in\b/, 'When the Saints Go Marching In', folk],
  [/^danny boy\b|^londonderry air\b/, 'Londonderry Air', folk],
  [/^(?:the )?flowers of edinburgh\b/, 'The Flowers of Edinburgh', folk],
  [/^yankee doodle\b/, 'Yankee Doodle', folk],
  [/^la marseillaise\b/, 'La Marseillaise', 'Claude Joseph Rouget de Lisle'],
  [/^(?:blue danube|the blue danube|an der schonen blauen donau)\b/,
    'The Blue Danube', 'Johann Strauss II', 'Op. 314'],
  [/^radetzky mars?ch\b/, 'Radetzky March', 'Johann Strauss I', 'Op. 228'],
  [/^flight of the bumblebee\b/, 'Flight of the Bumblebee', 'Nikolai Rimsky-Korsakov'],
  [/^hall of the mountain king\b|^in the hall of the mountain king\b/,
    'In the Hall of the Mountain King', 'Edvard Grieg', 'Op. 46 No. 4'],
];

export function identify(it) {
  const { name, detail, r } = it;
  const text = name + ' ' + detail;
  if (it.blocked || /\b(?:based on|inspired by|utilizing|parody|fantasia on|original composition)\b/.test(text))
    return;
  if (/^hopes and dreams$/.test(name) && /toby fox/i.test(it.comp))
    return ['Hopes and Dreams', 'Toby Fox'];
  if (/^3 gymnopedies/.test(name)) it.excerpt = true;
  if (/^swan lake\b/.test(name)) {
    it.owner = ballet;
    // Unlabelled extracts from a ballet need a musical witness.
    it.excerpt = true;
    if (/\b(?:theme|scene 10|swan theme)\b/.test(text) && !/suite|finale/.test(text))
      return ['Swan Lake — Swan Theme', ballet, 'Op. 20 No. 10'];
    return;
  }
  if (/\b(?:moonlight sonata|sonata no ?14 moonlight|piano sonata no ?14 op ?27 no ?2)\b/.test(name)) {
    if (r.bars > 400) {
      it.blocked = true;
      return;
    }
    const roman = /^(i{1,3})\b/.exec(detail)?.[1];
    const m = it.movement || roman?.length || (/allegretto/.test(text) ? 2 : /presto agitato/.test(text) ? 3 :
      /adagio sostenuto/.test(text) || r.bars >= 64 && r.bars <= 72 ? 1 : r.bars >= 250 && r.bars <= 270 ? 3 : 0);
    if (m && m <= 3) return ['Moonlight Sonata — ' + ['','I','II','III'][m],
      beethoven, 'Op. 27 No. 2', 'piano'];
    it.excerpt = true;
    return;
  }
  if (/^symphony no ?9 op ?125\b/.test(name) && !it.movement && r.bars < 120 &&
      (/beeth/i.test(it.comp) || !it.comp || /ode to joy/.test(detail)))
    return tunes[1].slice(1);
  if (/\bgymn(?:o)?pedie(?: no)? ?1\b|\b1(?:ere|st)? gymnopedie\b/.test(text))
    return ['Gymnopédie No. 1', 'Erik Satie', '', 'piano'];
  if (/\banh(?:ang)? ?114\b/.test(text) && !/115|g minor/.test(text) ||
      /^minuet in g(?: major)?$/.test(name) && [bach, 'Christian Petzold'].includes(it.comp))
    return ['Minuet in G major', 'Christian Petzold', 'BWV Anh. 114'];
  if (/\bbwv ?846\b/.test(text) && !/846 869/.test(text)) {
    if (r.bars === 27 || /fug/.test(detail) || /^fug/.test(name))
      return ['Fugue in C major', bach, 'BWV 846', 'piano'];
    if (r.bars === 62 || /prelude and fugue/.test(name) && r.bars !== 35) {
      it.blocked = true;
      return;
    }
  }
  if (/\bbwv ?846\b/.test(text) && !/846 869/.test(text) && !/fug/.test(detail)
      && (/prelude in c/.test(text) || r.bars === 35))
    return ['Prelude in C major', bach, 'BWV 846', 'piano'];
  if (/gigue/.test(detail) || /minor/.test(name) && /canon/.test(name)) return;
  for (const [pattern, ...entry] of tunes) if (pattern.test(name)) return entry;
  if (/^canon$/.test(name) && it.comp === 'Johann Pachelbel' && /canon in d/.test(detail))
    return tunes[2].slice(1);
}
