// A number in a cue sets the share of the rhythm genre in the lead.
// A role name toggles that part. The last four values are faders in Arrange.
/** @type {[string,string,string,number,[number,...(string|number)[]][],number[]][]} */
export const plans=[
  ['Palm Current','HIGHLIFE','ACID HOUSE',20,[
    [0,'drums','bass'],[1,'bass'],[2,'drums'],[6,49],[8,0,'melody'],[10,'melody'],
    [12,'drums','bass'],[13,'harmony'],[14,'bass',35],[16,0,'drums','harmony'],[19,'drums','bass']
  ],[83,49,37,66]],
  ['Folded River','SIZHU','DUB',12,[
    [0,'drums','harmony','bass'],[1,'bass'],[2,'drums'],[4,'harmony','melody'],[5,'melody'],
    [7,'drums'],[8,'drums','harmony'],[10,'melody','harmony'],[11,'bass','drums','melody','harmony']
  ],[54,78,36,72]],
  ['Red Steps','TANGO','TRAP',20,[
    [0,'drums','bass'],[2,'drums','harmony'],[4,'bass','harmony'],[7,'melody'],
    [8,'melody','drums'],[10,'bass'],[11,'harmony'],[12,'drums','bass','harmony'],
    [15,42],[16,0,'harmony'],[18,'drums','bass','harmony']
  ],[91,39,49,94]],
  ['Brass Orchard','BALKAN BRASS','FOOTWORK',24,[
    [0,'drums','harmony'],[2,'harmony'],[4,'drums'],[8,'melody'],[10,'melody','harmony',44],
    [12,0,'bass','drums','harmony'],[14,'bass'],[16,'drums'],[20,'harmony'],[23,'drums','bass']
  ],[95,67,28,59]],
  // Held back until the other four paths work. Check a non-12TET lead too.
  ['Blue Kiln','GAMELAN','POST-ROCK',12,[
    [0,'bass','drums','harmony'],[1,'harmony'],[2,'bass'],[4,'drums'],
    [6,'harmony'],[8,'harmony'],[10,'drums','bass'],[11,'harmony']
  ],[70,58,48,84]]
];
