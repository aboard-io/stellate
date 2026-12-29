import { fitted, point } from './core.mjs';
import { beater, strike } from '../../parts/stick/part.mjs';
import { drumShell } from '../../parts/shell/part.mjs';
import { membrane } from '../../parts/skin/part.mjs';
import { disc, pair } from '../../parts/cymbal/part.mjs';

export const optional = ['gauge','gap'];

export function reference(g) {
  const [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')];
  const [hoop] = g.all('hoop');
  return {
    hoop: hoop && { of: hoop.of, wall: hoop.wall, height: hoop.height },
    radius: rim?.radius ?? head.radius, of: head.of, wall: head.wall,
    tension: head.tension, stick: stick.of,
    shell: rim?.of, height: rim?.height, thickness: rim?.wall
  };
}

export function compile(parts, fit, g, shop) {
  const [base] = g.all('frame'), [rim] = g.all('shell'), [stick] = g.all('stick');
  const [head] = [...g.all('skin'), ...g.all('cymbal')], [hoop] = g.all('hoop');
  const { plank } = shop;
  const r = rim?.radius ?? head.radius, h = base.height + (rim?.height || 0);
  if (parts.front && rim) return kick(shop,parts,fit,base,rim,head,hoop,stick);
  const lower = parts.lower;
  const mounted = shop.hold(rim ? 'legs' : 'cymbal', {
    height: rim ? .70 : 1.04, grip:[0,h,0], seat:[0,rim ? base.height : lower ? h-(head.gap || 0)-lower.rise : h+head.rise-.001,0],
    footprint:r+(hoop?.wall || 0), strike:rim && rim.height/2+.04
  });
  if (!mounted) plank(base.of, [0, base.height/2, 0], [base.width, base.height, base.depth]);
  const ref = fit.data;
  let ratio, loss;
  const motion = { channel: 0, move: [0, lower ? -Math.min(.1,(head.gap || 0)*100) : -.1, 0] };
  if (rim) {
    if (parts[rim.after] !== base || parts[head.after] !== rim || head.type !== 'skin')
      throw Error('Join base, shell and skin');
    if (hoop && parts[hoop.after] !== rim) throw Error('Join hoops to shell');
    loss = drumShell(shop, rim, base.height, hoop, ref);
    ratio = membrane(shop, head, r, h, motion, ref);
  } else {
    if (head.type !== 'cymbal' || parts[head.after] !== base) throw Error('Join cymbal to stand');
    if (lower && (parts[lower.after] !== base || lower.radius !== r)) throw Error('Match cymbal rims');
    ({ ratio, loss } = lower ? pair(shop,head,lower,h,motion,ref) : disc(shop,head,h,motion,ref));
  }
  const controls = lower ? beater(shop,stick,h+head.rise/4,ref,loss,r*.65) :
    beater(shop, stick, h + (head.rise || head.wall), ref, loss);
  const part = Object.keys(parts).find(id => parts[id] === head);
  return fitted(fit.type, fit.model, { radius: [r] }, [[0,h,0]],
    [{ note: 0, channel: 0, part, ratio, controls }], (_, force) => [force]);
}

// The pedal faces the batter at -x. Turn shell, fittings and both heads
// together after building the floor hardware in Room axes.
function kick(shop, parts, fit, base, rim, head, hoop, stick) {
  const { front } = parts, ref = fit.data;
  if (parts[front.after] !== rim || parts[head.after] !== rim || parts[hoop.after] !== rim ||
      parts[rim.after] !== base) throw Error('Join both heads and hoops to the shell');
  const { shaft, block, box, plank } = shop;
  const r = rim.radius, half = rim.height/2, high = r+hoop.wall+.009+base.height;
  const toe = -half-stick.radius-head.wall, pivot = high-stick.length;
  plank(base.of, [-half-base.width/2+.01,base.height/2,0], [base.width,base.height,base.depth]);
  for (const side of [-1,1]) {
    shaft('iron',[toe,base.height,side*.036],.007,pivot-base.height);
    block('rubber',[-half-.007,base.height+.005,side*.024],[.012,.01,.014]);
  }
  shaft('iron',[toe,pivot,-.045],.006,.09,'z');
  const heel = -half-base.width+.025;
  block('iron',[heel,base.height+.011,0],[.021,.022,.065]);
  shaft('iron',[heel,base.height+.025,-.035],.005,.07,'z');
  shaft('iron',[toe,pivot,-.013],.014,.026,'z');
  block(base.of,[heel+.105,base.height+.025,0],[.21,.008,.061],
    {channel:0,pivot:point([heel,base.height+.025,0]),tip:.09,bias:1,gain:-1});
  box(base.of,[-half-base.width/2+.01,pivot/2+.008,0],[base.width,pivot+.016,.094]);
  const swing = {channel:0,pivot:point([toe,pivot,0]),tip:.63,bias:1,gain:-1};
  shaft('springSteel',[toe,pivot,0],.0035,stick.length,'y',swing);
  shaft('damperFelt',[toe-stick.radius,high,0],stick.radius,2*stick.radius,'x',swing);
  shop.bounds('springSteel',[[toe,pivot,0],[toe,high,0],[toe-stick.length*Math.sin(.63),high,0]],stick.radius*1.42);
  for (const side of [-1,1]) {
    const foot = [half-.078,.016,side*(r+.038)];
    const lug = [half-.112,high-.09,side*Math.sqrt(r*r-.09**2)];
    shaft('rubber',[foot[0],0,foot[2]],.016,foot[1]);
    shaft('iron',[lug[0]-.022,lug[1],lug[2]],.014,.044,'x');
    shop.add('chrome',[0,0,0],{line:[point(foot),point(lug)],radius:.8});
    shop.weigh('iron',Math.PI*.008**2*Math.hypot(...foot.map((v,i)=>v-lug[i])));
    shop.bounds('iron',[[foot[0],foot[1],foot[2]],[lug[0]-.006,lug[1],lug[2]]],.016);
  }
  const place = shop.across(half,high);
  const loss = drumShell(shop,rim,0,{...hoop,collar:true,phase:hoop.lugs%4 ? 0 : .5},ref);
  membrane(shop,front,r,-front.wall,null,ref);
  // The stretched batter bottoms out on the bearing edge.
  const ratio = membrane(shop,head,r,rim.height+.001,{channel:0,move:[0,-.1,0]},ref);
  return fitted(fit.type,fit.model,{radius:[r]},[place([0,rim.height,0])],
    [{note:0,channel:0,part:'head',ratio,controls:strike(stick,ref,loss)}],(_,force)=>[force]);
}
