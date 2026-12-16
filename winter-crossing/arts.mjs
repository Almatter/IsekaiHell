import {catalog,training} from './schools.mjs';
// Each beat owns its contact time, link time, recovery, stamina, damage and forward travel.
const chains={
 sword:[['Draw',.145,.245,.38,14,1,21],['Return',.125,.23,.37,12,.88,20],['Pierce',.16,.29,.41,14,1.12,33],['Arc',.21,.39,.54,19,1.52,29]],
 heavy:[['Cleave',.29,.46,.64,24,1.08,26],['Rise',.25,.45,.61,22,1.13,25],['Breaker',.36,.58,.78,30,1.83,42]],
 dirk:[['Nick',.085,.16,.25,8,.76,15],['Reverse',.082,.155,.24,7,.75,12],['Fang',.09,.17,.26,8,.84,18],['Cutback',.08,.16,.25,8,.79,14],['Flicker',.115,.23,.36,12,1.4,32]],
 staff:[['Pommel',.14,.26,.39,11,1,16],['Sweep',.165,.28,.4,12,1.12,18],['Vault',.21,.35,.49,16,1.55,27]],
 crossbow:[['Loose',.16,.31,.44,10,1,0],['Snap',.135,.275,.39,10,.92,0],['Drive',.22,.39,.55,14,1.5,0]]
};
export function beat(weapon,index=0,rank=1){
  const list=chains[weapon];
  const k=Number.isInteger(index)&&index>=0&&index<list.length?index:0;
  const [name,windup,link,end,cost,mult,travel]=list[k];
  const tempo=1+Math.min(5,Math.max(0,rank-1))*.036;
  return {name,step:k,windup:windup/tempo,link:link/tempo,end:end/tempo,cost,mult,travel,final:k===list.length-1,length:list.length};
}
export const techniques={
  ...catalog,
  brace:[1,'Rotian Bulwark','Brace for a heavy blow and recover 30 stamina.'],
  spiral:[2,'Fuller’s Wheel','Sweep a circle around you with a blow that scales with Strength.'],
  star:[3,'Hornbach Star','Launch five bolts in a tight fan. Each hits harder than Volley.'],
  sundering:[4,'Split the Floe','Crush enemies in a broad arc ahead with a staggering blow.'],
  tempest:[5,'Sea of Arrows','Fire sixteen radiant bolts in a ring and recover all stamina.'],
  rush:[1,'Fuller’s Rush','Surge forward and cut through the line.'],
  rime:[1,'Rimecut Reversal','Frost burst around you. Recover 22 stamina.'],
  fan:[2,'Draegath Volley','Fire three radiant bolts in a fan.'],
  well:[2,'Black Tide','Draw nearby enemies toward a vortex ahead.'],
  rupture:[3,'Steibach Rupture','Shatter ice in a broad circle and knock foes back.'],
  fire:[3,'Cinderwake','Detonate the ice a short distance ahead.'],
  mercy:[4,'Sylithia’s Grace','Purge venom, restore 38 health and raise a ward.'],
  dawn:[5,'Dawn of Rotia','Call down light on every enemy within 290 strides.']
};
export const gates=[1,2,3,4,7,10];
export const lessons=Object.values(training).flat();
export function maxGrade(rank){
  return gates.reduce((n,r,i)=>rank>=r?i:n,0);
}
export const focusCost=(id,tier)=>tier===5?3:['rupture','fire','well','star'].includes(id)||tier>=4?2:1;
export function choices(p,tier){
  if(tier>maxGrade(p.rank))return [];
  return p.inventory.powers.filter(id=>techniques[id]?techniques[id][0]===tier:(p.powerRanks[id]??0)>=tier);
}
export function available(p){
  const learned=p.lessons??[];
  return (training[p.kit]??[]).filter(id=>techniques[id][0]<=maxGrade(p.rank)&&!p.inventory.powers.includes(id)&&!learned.includes(id));
}
export const credits=p=>Math.max(0,p.rank-1-(p.lessons?.length??0));
export function train(p,id){
  if(!credits(p)||!available(p).includes(id))return false;
  (p.lessons??=[]).push(id);
  p.inventory.powers.push(id);
  p.slots[techniques[id][0]]=id;
  syncArts(p);
  return true;
}
export function syncArts(p){
  p.slots=Array.from({length:6},(_,tier)=>{
    const options=choices(p,tier);
    if(options.includes(p.slots?.[tier]))return p.slots[tier];
    if(tier===0&&options.includes(p.spell))return p.spell;
    return options[0]??null;
  });
  if(!p.slots[p.powerTier])p.powerTier=0;
  p.spell=p.slots[p.powerTier];
}
export function nextTier(p,dir){
  const n=p.slots?.length??0;
  for(let i=1;i<=n;i++){
    const tier=(p.powerTier+Math.sign(dir)*i+n)%n;
    if(p.slots[tier])return tier;
  }
  return 0;
}
export function turnArt(p,dir){
  p.powerTier=nextTier(p,dir);
  p.spell=p.slots[p.powerTier];
}
