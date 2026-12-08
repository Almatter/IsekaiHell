export const crossbowBash=Object.freeze({damage:9,reach:66,cost:18,windup:.23,end:.57});
export const castTiming=Object.freeze({windup:.24,end:.51});

export function inArc(origin, target, reach, cosine) {
  const x=target.x-origin.x,y=target.y-origin.y;
  const distance=Math.hypot(x,y);
  return distance<=reach&&(distance<8||x*origin.dx+y*origin.dy>=distance*cosine);
}

export function resolveGuard(hero, source, damage) {
  if(!hero.guard||!inArc(hero,source,Infinity,.42)) return {damage,cost:0,blocked:false,broken:false};
  const cost=Math.max(8,damage+6-(hero.field?.guardDiscount??0));
  if(hero.stamina<cost) return {damage,cost:hero.stamina,blocked:false,broken:true};
  return {damage:0,cost,blocked:true,broken:false};
}

export function crossesContact(before, after, contact) {
  return before<contact&&after>=contact;
}
