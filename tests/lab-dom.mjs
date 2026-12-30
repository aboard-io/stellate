// Only the DOM operations used by the real controls. Keep painting and timers out of this test.
export class Node {
  /** @type {Node|undefined} */
  parentElement;
  /** @type {Record<string, ((event:object)=>void)[]>} */
  events={};
  innerHTML='';
  title='';
  tabIndex=-1;
  share=0;
  /** @param {string} tag */
  constructor(tag) {
    this.tag=tag;
    /** @type {Record<string,string>} */
    this.attrs={};
    /** @type {(Node|string)[]} */
    this.children=[];
    /** @type {Record<string,string>} */
    this.dataset={};
    this.style={setProperty(/** @type {string} */ k,/** @type {string} */ v){Reflect.set(this,k,v);}};
    this.classList={
      contains:(/** @type {string} */ c)=>this.className.split(' ').includes(c),
      toggle:(/** @type {string} */ c,/** @type {boolean} */ on)=>{
        const rest=this.className.split(' ').filter(x=>x && x!==c);
        this.className=(on?[...rest,c]:rest).join(' ');
      },
      add:(/** @type {string} */ c)=>this.classList.toggle(c,true),
      remove:(/** @type {string} */ c)=>this.classList.toggle(c,false)
    };
  }
  get className(){return this.attrs.class||'';}
  set className(/** @type {string} */ v){this.attrs.class=v;}
  get childNodes(){return this.children;}
  get nextSibling(){
    const kids=this.parentElement?.children || [];
    return kids[kids.indexOf(this)+1];
  }
  /** @param {Node} n @param {Node|null} before */
  insertBefore(n,before){
    n.remove();
    this.children.splice(before?this.children.indexOf(before):this.children.length,0,n);
    n.parentElement=this;
  }
  get firstChild(){return this.children[0];}
  get lastChild(){return this.children.at(-1);}
  /** @returns {string} */
  get textContent(){return this.children.map(e=>typeof e==="string"?e:e.textContent).join('');}
  set textContent(/** @type {string} */ v){this.children=[String(v)];}
  /** @param {string} k @param {string} v */
  setAttribute(k,v){
    this.attrs[k]=v;
    if(k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase())]=v;
  }
  /** @param {string} k @param {boolean} on */
  toggleAttribute(k,on){if(on)this.setAttribute(k,'');else this.removeAttribute(k);}
  /** @param {string} k */
  hasAttribute(k){return k in this.attrs;}
  /** @param {string} k */
  getAttribute(k){return this.attrs[k];}
  /** @param {string} k */
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(/** @type {string} */ k,/** @type {(event:object)=>void} */ v){Reflect.set(this,'on'+k,v);}
  /** @param {...(Node|string)} c */
  append(...c){
    this.children.push(...c);
    for(const n of c) if(n instanceof Node) n.parentElement=this;
  }
  /** @param {...(Node|string)} c */
  prepend(...c){this.children.unshift(...c);}
  /** @param {...(Node|string)} c */
  replaceChildren(...c){this.children=[];this.append(...c);}
  remove(){
    if(this.parentElement) this.parentElement.children=this.parentElement.children.filter(n=>n!==this);
  }
  /** @param {Node} n @returns {boolean} */
  contains(n){return this===n||this.children.some(e=>e instanceof Node && e.contains(n));}
  focus(){Reflect.set(document,'activeElement',this);}
  /** @param {string} q @returns {Node[]} */
  querySelectorAll(q){
    const matches=(/** @type {Node} */ c)=>q.split(',').some(s=>s==='*'||s===c.tag||
      s.startsWith('.')&&c.classList.contains(s.slice(1))||s==='[role=slider]'&&c.attrs.role==='slider');
    return this.children.flatMap(c=>c instanceof Node?[...(matches(c)?[c]:[]),...c.querySelectorAll(q)]:[]);
  }
  /** @param {string} q */
  querySelector(q){return this.querySelectorAll(q)[0];}
}
