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
export function target(world){
  return world.zone==='beacon'&&world.scavenged?steps[readRelay(world.relay)]:undefined;
}
export function canSignal(world,hero,stage){
  const point=target(world);
  return !!point&&readRelay(world.relay)===stage&&hero.alive!==false&&hero.hp!==0&&Math.hypot(hero.x-point.x,hero.y-point.y)<72;
}
export function objective(world){
  if(!world.scavenged)return 'Recover the company dispatch';
  if(world.relay===steps.length)return 'Hornbach warned · Orders complete';
  if(world.zone!=='beacon')return 'Cross the eastern gate';
  const point=target(world),dx=point.x-world.x,dy=point.y-world.y;
  const compass=['E','SE','S','SW','W','NW','N','NE'];
  return point.objective+(Math.hypot(dx,dy)<72?'':' · '+compass[(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8]);
}
export function journal(world){
  if(!world.scavenged)return 'Search the fallen company for the captain’s sealed orders.';
  if(world.relay===steps.length)return steps.at(-1).result;
  if(world.zone!=='beacon')return 'Take the dispatch through the east gate beyond the Last Watchfire. The Queen’s Fullers need a safe route over the ice.';
  return (world.relay?steps[world.relay-1].result+' ':'')+target(world).orders;
}
