// The blue square stays put. The gold one moves through it in the stack.
function layer(front) {
  return {
    preferred:true, is: front ? 'a gold square in front of a blue one' : 'a gold square behind a blue one',
    12:p=>p.rect(1,4,7,7,front?'b':'y').rect(4,1,7,7,front?'y':'b')
      .outline().rect(4,4,1,4,'K').rect(4,7,4,1,'K'),
    24:p=>p.rect(2,8,14,14,front?'b':'y').rect(8,2,14,14,front?'y':'b')
      .outline().rect(8,8,1,8,'K').rect(8,15,8,1,'K').rect(10,4,10,1,'W'),
  };
}
function key(add) {
  return {
    preferred:true, is: add ? 'a diamond with a plus to set a pose here' : 'a diamond with a minus to remove this pose',
    12:p=>{
      p.rect(0,5,12,2,'#').rect(5,0,2,12,'#').poly([[0,6],[6,0],[12,6],[6,12]],'#').rect(3,5,6,2,'.');
      if(add) p.rect(5,3,2,6,'.');
      return p;
    },
    24:p=>{
      p.poly([[1,12],[12,1],[23,12],[12,23]],'#').rect(6,10,12,4,'.');
      if(add) p.rect(10,6,4,12,'.');
      return p;
    },
  };
}
export const icons = {
  filmBehind:layer(false), filmFront:layer(true),
  filmSetKey:key(true), filmDropKey:key(false),
  filmSprite:{ preferred:true,
    is:'a little pixel creature cut from a painted picture',
    12:p=>p.rect(1,4,10,5,'c').rect(3,2,6,2,'c').rect(1,9,3,2,'b').rect(8,9,3,2,'b')
      .outline().rect(3,5,2,2,'K').rect(7,5,2,2,'K'),
    24:p=>p.rect(2,8,20,10,'c').rect(6,4,12,4,'c').rect(2,18,6,3,'b').rect(16,18,6,3,'b')
      .outline().rect(5,10,4,5,'K').rect(15,10,4,5,'K').rect(5,10,2,2,'W').rect(15,10,2,2,'W'),
  },
};
