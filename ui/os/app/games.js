// Written by node tools/spl_games.mjs from ui/spl/games. Change the scripts there.
'use strict';
window.S88App.games = {
"stoats": `game "STOATS"
  about "Stoats walk through the bar, and what they meet is what you hear."
  actor maud plays KICK
  actor orrin plays SNARE
  actor alder plays CLAP
  actor tick plays HAT
  actor fenn plays OPEN
  actor nettie plays RIM
  actor bram plays BELL
  actor otto plays TOM
  tile soft "o" strength 48
  tile hit "x" strength 96
  tile loud "X" strength 122
  tile burrow "|"
  when anyone meets soft strike
  when anyone meets hit strike
  when anyone meets loud strike
  when anyone meets burrow go home
  level four "FOUR ON FLOOR"
    set tempo 122
    set sky "dawn"
    set kit "Club machine kit"
    maud "x...x...x...x..."
    alder "....x.......x..."
    start maud "x...x.......x..."
  level backbeat "BACKBEAT"
    set tempo 104
    set sky "noon"
    set kit "Standard kit, sampled"
    maud "x.......x......."
    orrin "....X.......X..."
    tick "x.x.x.x.x.x.x.x."
    start orrin "X.......X......."
  level offbeat "OFF-BEAT HATS"
    set tempo 124
    set sky "dusk"
    set kit "Club machine kit"
    maud "x...x...x...x..."
    alder "....x.......x..."
    fenn "..x...x...x...x."
    start fenn "..x............."
  level tresillo "TRESILLO"
    set tempo 100
    set sky "noon"
    set kit "Boom machine kit"
    maud "x.......x......."
    nettie "x..x..x.x..x..x."
    start nettie "x...x...x..x..x."
  level clave "SON CLAVE"
    set tempo 96
    set sky "dusk"
    set kit "Boom machine kit"
    maud "x.......x......."
    nettie "X..X..X...X.X..."
    tick "x.x.x.x.x.x.x.x."
    start nettie "X..X..X...X....."
  level onedrop "ONE DROP"
    set tempo 74
    set sky "dusk"
    set shuffle 30
    set kit "Standard kit, sampled"
    maud "........X......."
    nettie "........X......."
    tick "x.x.x.x.x.x.x.x."
    start maud "X.......X......."
    start nettie "................"
  level boombap "BOOM BAP"
    set tempo 90
    set sky "rain"
    set shuffle 50
    set found 0
    set kit "Lo-fi kit, sampled"
    maud "X......x.xx....."
    orrin "....X.......X..."
    tick "x.x.x.x.x.x.x.xo"
    start maud "X.........x....."
  level breakbeat "BREAKBEAT"
    set tempo 108
    set sky "autumn"
    set shuffle 14
    set kit "Twelve-bit kit, sampled"
    maud "X.x....x..x....."
    orrin "....X..o.o..X..o"
    tick "x.x.x.x.x.x.x.x."
    start orrin "....X.......X..."
  level halftime "HALF TIME"
    set tempo 140
    set sky "storm"
    set kit "Loud room kit, sampled"
    maud "X..x......x....."
    orrin "........X......."
    tick "x...x...x...x..."
    start orrin "....X.......X..."
  level twostep "TWO-STEP"
    set tempo 172
    set sky "night"
    set kit "Twelve-bit kit, sampled"
    maud "X.........x....."
    orrin "....X..o....X..."
    tick "x.x.x.x.x.x.x.x."
    start maud "X.......x......."
  level trap "TRAP HATS"
    set tempo 140
    set sky "night"
    set kit "Boom machine kit"
    maud "X.....x....x...."
    alder "........X......."
    tick "x.x.x.x3.x.x.x2x2x."
    start tick "x.x.x.x.x.x.xxx."
  level dembow "DEMBOW"
    set tempo 95
    set sky "noon"
    set kit "Boom machine kit"
    maud "x...x...x...x..."
    orrin "...x..x....x..x."
    start orrin "...x..x........."
  level euclid "EVEN SPREAD"
    set tempo 112
    set sky "fog"
    set kit "Boom machine kit"
    maud "x....x....x....."
    bram "x..x..x..x..x..."
    tick "x..x.x.x..x.x.x."
    start bram "x..x..x..x......"
    start maud "x...x.....x....."
  level maybe "PERHAPS"
    set tempo 126
    set sky "fog"
    set kit "Club machine kit"
    maud "x...x...x...x..."
    tick "..xo?..xo?..xo?..xo?"
    nettie "...x?25..x?.....x?..x?25"
    start tick "..x...x...x...x."
    start nettie "...x..x.....x..x"
  level polymeter "POLYMETER"
    set tempo 118
    set sky "snow"
    set kit "Boom machine kit"
    maud "x...x...x...x..."
    nettie "x..x.x.|"
    tick "x.o|"
    start nettie "x..x.x..x..x.x.."
    start tick "x.ox.ox.ox.ox.ox"
end
`,
};
