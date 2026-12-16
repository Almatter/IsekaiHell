// A route belongs to the host world. The lens is a quest flag, never a loot roll.
export const steps=[
  {x:722,y:1340,label:'Take the signal lens',objective:'Search the southern tent',
   orders:'The last signal crew camped south of the western road. Search the crates outside their torn violet tent for the relay lens.',
   result:'A strip of cloth covers the signal lens. Beneath it, someone has scratched a warning. “The violet light lies.”'},
  {x:1562,y:471,label:'Fit the signal lens',objective:'Reach the northeast relay',
   orders:'Find the round keep northeast of the poisoned ice. Climb the southern stairs and fit the lens at the lip of the breach.',
   result:'The lens turns the Hag’s false signal white. A lantern answers from the northwest.'},
  {x:466,y:224,label:'Send the safe route',objective:'Signal from the northwest gate',
   orders:'The Fullers are waiting beyond the ice. Use the lantern beneath the northwest arch to send the safe route.',
   result:'Three short flashes answer across the ice. The Fullers have the route. The last order of your company is fulfilled.'}
];
export const readRelay=value=>Number.isInteger(value)&&value>=0&&value<=steps.length?value:0;
export const camps={
  inlet:{id:'inlet',zone:'floes',name:'Ice Landing',x:210,y:3520,radius:112},
  outlet:{id:'outlet',zone:'floes',name:'Last Anchorage',x:9310,y:3280,radius:112},
  quay:{id:'quay',zone:'dial',name:'Lantern Quay',x:250,y:820,radius:112},
  stair:{id:'stair',zone:'dial',name:'East Stair',x:2315,y:862,radius:112},
  start:{id:'start',zone:'watchfire',name:'Fallen Company',x:350,y:460,radius:105},
  watchfire:{id:'watchfire',zone:'watchfire',name:'Last Watchfire',x:1266,y:368,radius:122},
  beacon:{id:'beacon',zone:'beacon',name:'Western Landing',x:244,y:876,radius:108},
  hornbach:{id:'hornbach',zone:'beacon',name:'Hornbach Signal',x:466,y:224,radius:105}
};
export const gates={floes:['inlet','outlet'],dial:['quay','stair'],watchfire:['start','watchfire'],beacon:['beacon','hornbach']};
export const cleared=w=>w.zone==='floes'?!!w.run?.complete:w.zone==='dial'?w.watch?.finished===true:w.zone==='watchfire'?w.scavenged&&w.western:w.hexers&&w.relay===steps.length;
export function activeCamps(w){
  if(w.zone==='watchfire')return cleared(w)?[camps.watchfire]:[];
  const [first,last]=gates[w.zone];
  return cleared(w)?[camps[first],camps[last]]:[camps[first]];
}
export function campAt(w,hero,limit){
  return activeCamps(w).find(c=>Math.hypot(hero.x-c.x,hero.y-c.y)<(limit??c.radius));
}
export function sameCamp(w,host,party,enemies){
  const camp=campAt(w,host);
  return !!camp&&host.hp>0&&party.every(p=>!p.alive||campAt(w,p)===camp)
    &&!enemies.some(p=>p.active&&p.hp>0&&campAt(w,p)===camp);
}
export function clearedGroup(w,enemy,all){
  const group=enemy.id.slice(0,enemy.id.lastIndexOf('-'));
  const key=({western:'western',southern:'southern','beacon-hex':'hexers'})[group];
  if(!key||w[key]||all.some(e=>e.id.startsWith(group+'-')&&e.active&&e.hp>0))return false;
  w[key]=true;
  return true;
}
export function target(world){
  if(world.zone!=='beacon'||!world.scavenged||world.relay===1&&!world.hexers)return;
  return steps[readRelay(world.relay)];
}
export function canSignal(world,hero,stage){
  const point=target(world);
  return !!point&&readRelay(world.relay)===stage&&hero.alive!==false&&hero.hp!==0&&Math.hypot(hero.x-point.x,hero.y-point.y)<72;
}
function bearing(w,point){
  const dx=point.x-w.x,dy=point.y-w.y;
  if(!Number.isFinite(dx+dy)||Math.hypot(dx,dy)<72)return '';
  return ' · '+['E','SE','S','SW','W','NW','N','NE'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
}
export function objective(w,enemies=[]){
  if(!w.scavenged)return 'Recover the company dispatch';
  if(cleared(w)){
    if(w.zone==='watchfire')return 'Pass secured · East gate'+bearing(w,{x:1465,y:523});
    return 'Hornbach warned · Orders complete';
  }
  if(w.zone==='watchfire'||w.relay===1&&!w.hexers){
    const west=w.zone==='watchfire',prefix=west?'western-':'beacon-hex-';
    const group=[...enemies].filter(e=>e.active&&e.hp>0&&e.id.startsWith(prefix));
    const point=group[0]??(west?{x:822,y:414}:{x:1510,y:510});
    return (west?'Defeat the gate warden':'Break the hexer screen')+bearing(w,point);
  }
  const point=target(w);
  return point?point.objective+bearing(w,point):'Reach Hornbach Signal';
}
export function journal(w){
  if(w.zone==='floes')return w.run.complete?'The east arch leads to Hornbach’s relay. Take the southeast shrine to venture onto deeper ice.':['Defeat both marked sentries at six outposts and recover their logs.','Light five powder stores. Slip past the guards and dodge away before the blast. Enemies caught in it take damage.','Kill four marked captains. Bypass their escorts or use them to build focus. Each captain carries a bounty.'][(w.run.depth-1)%3]+' Slay the warden near the east arch to open both routes.';
  if(w.zone==='watchfire'){
    if(!w.scavenged)return 'Search the fallen company for the captain’s sealed orders.';
    if(!w.western)return 'Defeat the gate warden on the western road. Its fall opens the Last Watchfire.';
    return 'The pass is clear. Rest at the Last Watchfire before taking the dispatch through the east gate.';
  }
  if(cleared(w))return steps.at(-1).result+' Rest at Hornbach Signal beside the northwest arch.';
  if(w.relay===1&&!w.hexers)return 'The Hag’s hexers hold the stairs northeast of the poisoned ice. Defeat their patrol to break the seal on the relay.';
  return (w.relay?steps[w.relay-1].result+' ':'')+(target(w)?.orders??'Clear the hexers at the northeast stairs.');
}
export function sideOrders(w){
  if(w.zone==='floes')return Array.from({length:8},(_,i)=>[w.cacheClaims.includes('drift-'+i),['Search outpost ','Burn powder store ','Hunt captain '][(w.run.depth-1)%3]+(i+1)+' of 8, numbered north to south.']);
  return w.zone==='watchfire'?
    [[w.relic,'Recover Sylithia’s reliquary beside the fallen company.'],[w.southern,'Clear the southern bandits to learn Rimecut Reversal (E).']]:
    [[w.cacheClaims.includes('beacon-tent'),'Salvage the crossbow in the southern tent.'],[w.cacheClaims.includes('beacon-tail'),'Recover Radiant Lance and Black Tide (D) from the southeast ruins.']];
}
