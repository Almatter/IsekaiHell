export const statuses = {
  shadow: {name:'Shadow-woven Veil', color:'#ad8def', detail:'Conceals the hero from enemy detection.'},
  ward: {name:'Ranthor’s Ward', color:'#ffc772', detail:'Absorbs most of the next unguarded hit.'},
  orb: {name:'Black Orb Sight', color:'#78ddff', detail:'Reveals nearby enemies on the ice.'},
  rally: {name:'Rotian Rally', color:'#aff0c4', detail:'Replenishes stamina faster while recovering.'},
  venom: {name:'Hag’s Venom', color:'#dca0f2', detail:'Deals damage once per second until it expires.'}
};

export function activeStatuses(hero) {
  return Object.entries(statuses).filter(([id]) =>
    id==='orb'?hero.reveal>0:id==='rally'?hero.rally>0:id==='venom'?hero.venom>0:hero.veil>0&&hero.veilKind===id);
}

export function statusTime(hero,id) {
  return id==='orb'?hero.reveal:id==='rally'?hero.rally:id==='venom'?hero.venom:hero.veil;
}

export function learnRanks(raw,powers) {
  return Object.fromEntries(powers.map(id=>[id,Number.isInteger(raw?.[id])?Math.max(0,Math.min(5,raw[id])):0]));
}

export function powerTierCost(rank){return [4,9,18,36,64][rank]??Infinity;}

export function cyclePower(powers,powerRanks,current,rank,step) {
  const choices=powers.flatMap(id=>Array.from({length:(powerRanks[id]??0)+1},(_,tier)=>({id,tier})));
  const index=choices.findIndex(choice=>choice.id===current&&choice.tier===rank);
  return choices.length?choices[(index<0?(step<0?choices.length-1:0):(index+step+choices.length)%choices.length)]:null;
}
