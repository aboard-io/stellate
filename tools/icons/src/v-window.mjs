// Window actions use the current ink so they also read on a pressed title bar.
export const icons = {
  windowClose: { is: 'close this view', 12: [
    '............',
    '..##....##..',
    '.####..####.',
    '.##########.',
    '..########..',
    '...######...',
    '...######...',
    '..########..',
    '.##########.',
    '.####..####.',
    '..##....##..',
    '............',
  ], 24: P => P.poly([[2,6],[6,2],[12,8],[18,2],[22,6],[16,12],[22,18],[18,22],[12,16],[6,22],[2,18],[8,12]],'#') },
  allColumns: { is: 'show every section in columns',
    12: P => {
      for (const x of [0,4,8]) P.rect(x,1,3,2,'#').rect(x,4,3,x===4?5:7,'#');
      return P;
    },
    24: P => {
      for (const x of [2,9,16]) P.rect(x,2,5,4,'#').rect(x,8,5,x===9?10:14,'#');
      return P;
    },
  },
};
