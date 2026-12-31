(function(){
'use strict';
  // Preview and indexing never evaluate script expressions.
  /** @param {LiteralNode} e @returns {LiteralValue} */
  function literal(e) {
    if (e.k==='lit') return e.v;
    if (e.k==='neg' && e.a.k==='lit' && typeof e.a.v==='number') return -e.a.v;
    if (e.k==='list') return e.items.map(literal);
    if (e.k==='map') return Object.fromEntries(e.kv.map((pair)=>[pair[0],literal(pair[1])]));
    throw Error('Use literal values in a preview');
  }
  /** @param {Record<string,LiteralNode>} args */
  const literalArgs=args=>Object.fromEntries(Object.entries(args).map(([k,v])=>[k,literal(v)]));
  window.S88Literal={literalArgs};
})();
