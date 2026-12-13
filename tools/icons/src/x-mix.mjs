// The button supplies the ink. The bypass path goes over the processor.
// The signal travels down through the horizontal fader. A branch
// above it stays open when the player pulls down the level.
const send = pre => ({
  preferred: true,
  is: pre ? 'a send above the fader, independent of level' : 'a send below the fader, following level',
  12: [
    '............',
    ...(pre ? branch : wire),
    '..###.......',
    '.########...',
    '.########...',
    '..###.......',
    ...(pre ? wire : branch),
    '............',
  ],
  24: p => {
    const y = pre ? 5 : 18;
    return p.rect(6,2,4,20,'#').rect(2,10,13,4,'#')
      .rect(8,y-1,10,3,'#').poly([[16,y-4],[22,y],[16,y+4]],'#');
  },
});
const wire = ['..###.......','..###.......','..###.......'];
const branch = ['..###..###..','..#########.','..###..###..'];
export const icons = {
  mixPolarity: {preferred:true, is:'a slashed circle to invert the polarity of a track',
    12:p=>p.ring(6,6,5,2,'#').line(1,10,10,1,'#',2),
    24:p=>p.ring(12,12,10,3,'#').line(2,21,21,2,'#',3),
  },
  mixMono: {preferred:true, is:'left and right joining one output for mono listening',
    12:p=>p.rect(1,1,2,4,'#').rect(9,1,2,4,'#').rect(1,4,10,2,'#')
      .rect(5,6,2,3,'#').rect(3,8,6,3,'#'),
    24:p=>p.rect(2,2,4,8,'#').rect(18,2,4,8,'#').rect(2,8,20,3,'#')
      .rect(10,11,4,7,'#').rect(6,16,12,6,'#'),
  },
  mixAlign: {preferred:true, is:'two pulses lined up in time by delay compensation',
    12:p=>p.rect(0,3,12,2,'#').rect(4,1,4,4,'#').rect(0,9,12,2,'#').rect(4,7,4,4,'#'),
    24:p=>p.rect(1,8,22,3,'#').rect(8,2,8,9,'#').rect(1,19,22,3,'#').rect(8,13,8,9,'#'),
  },
  mixReverbLast: {preferred:true, is:'a fading series of reflections at the end of the chain',
    12:p=>p.rect(0,1,2,10,'#').rect(3,3,2,8,'#').rect(6,5,2,6,'#').rect(9,7,2,4,'#'),
    24:p=>p.rect(1,2,4,20,'#').rect(7,6,4,16,'#').rect(13,10,4,12,'#').rect(19,14,4,8,'#'),
  },
  mixPre: send(true),
  mixPost: send(false),
  mixMute: {preferred:true, is:'a crossed speaker to mute a strip',
    12:[
      '............',
      '.....#......',
      '....##......',
      '...###.#...#',
      '######.##.##',
      '######..###.',
      '######..###.',
      '######.##.##',
      '...###.#...#',
      '....##......',
      '.....#......',
      '............',
    ],
    24:p=>p.rect(2,6,5,12,'#').poly([[5,9],[12,3],[12,21],[5,15]],'#')
      .line(15,9,21,15,'#',2).line(21,9,15,15,'#',2),
  },
  mixSolo: {preferred:true, is:'headphones for hearing a track or group with the other solos',
    12:[
      '............',
      '....####....',
      '..########..',
      '.###....###.',
      '.##......##.',
      '.##......##.',
      '.####..####.',
      '.####..####.',
      '.####..####.',
      '..###..###..',
      '...##..##...',
      '............',
    ],
    24:p=>p.ring(12,12,10,3,'#',Math.PI,2*Math.PI)
      .rect(2,11,6,9,'#').rect(16,11,6,9,'#').rect(6,10,3,12,'#').rect(15,10,3,12,'#'),
  },
  mixThrough: {preferred:true, is:'a signal passing through an active effect',
    12:p=>p.rect(0,5,12,2,'#').rect(2,2,8,8,'#').rect(4,4,4,4,'.').rect(4,5,4,2,'#'),
    24:p=>p.rect(1,11,22,3,'#').rect(5,5,14,15,'#').rect(8,8,8,9,'.').rect(8,11,8,3,'#'),
  },
  mixBypass: {preferred:true, is:'a path around a bypassed effect',
    12:p=>p.rect(0,1,12,2,'#').rect(0,3,2,5,'#').rect(10,3,2,5,'#')
      .rect(3,4,6,7,'#').rect(4,5,4,5,'.'),
    24:p=>p.rect(2,3,20,3,'#').rect(1,4,3,12,'#').rect(20,4,3,12,'#')
      .rect(6,8,12,13,'#').rect(8,10,8,9,'.'),
  },
};
