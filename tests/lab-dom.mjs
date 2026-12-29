// Only the DOM operations used by the real controls. Keep painting and timers out of this test.
export class Node {
  constructor(tag) {
    this.tag=tag;
    this.attrs={};
    this.children=[];
    this.dataset={};
    this.style={setProperty(k,v){this[k]=v;}};
    this.classList={
      contains:c=>this.className.split(' ').includes(c),
      toggle:(c,on)=>{
        const rest=this.className.split(' ').filter(x=>x && x!==c);
        this.className=(on?[...rest,c]:rest).join(' ');
      },
      add:c=>this.classList.toggle(c,true),
      remove:c=>this.classList.toggle(c,false)
    };
  }
  get className(){return this.attrs.class||'';}
  set className(v){this.attrs.class=v;}
  get childNodes(){return this.children;}
  get nextSibling(){
    const kids=this.parentElement.children;
    return kids[kids.indexOf(this)+1];
  }
  insertBefore(n,before){
    n.remove();
    this.children.splice(before?this.children.indexOf(before):this.children.length,0,n);
    n.parentElement=this;
  }
  get firstChild(){return this.children[0];}
  get lastChild(){return this.children.at(-1);}
  get textContent(){return this.children.map(e=>e.textContent??e).join('');}
  set textContent(v){this.children=[String(v)];}
  setAttribute(k,v){
    this.attrs[k]=v;
    if(k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g,(_,c)=>c.toUpperCase())]=v;
  }
  toggleAttribute(k,on){if(on)this.setAttribute(k,'');else this.removeAttribute(k);}
  hasAttribute(k){return k in this.attrs;}
  getAttribute(k){return this.attrs[k];}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,v){this['on'+k]=v;}
  append(...c){
    this.children.push(...c);
    for(const n of c) if(n instanceof Node) n.parentElement=this;
  }
  prepend(...c){this.children.unshift(...c);}
  replaceChildren(...c){this.children=[];this.append(...c);}
  remove(){
    if(this.parentElement) this.parentElement.children=this.parentElement.children.filter(n=>n!==this);
  }
  contains(n){return this===n||this.children.some(e=>e?.contains?.(n));}
  focus(){document.activeElement=this;}
  querySelectorAll(q){
    const matches=c=>q.split(',').some(s=>s==='*'||s===c.tag||
      s.startsWith('.')&&c.classList.contains(s.slice(1))||s==='[role=slider]'&&c.attrs.role==='slider');
    return this.children.flatMap(c=>c instanceof Node?[...(matches(c)?[c]:[]),...c.querySelectorAll(q)]:[]);
  }
  querySelector(q){return this.querySelectorAll(q)[0];}
}
