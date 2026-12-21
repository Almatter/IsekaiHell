// Each seed hides a way past one patrol per region. Keep the relay on the route.
export const routeKey=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
export const sealed=(march,i,d)=>march.broken?.includes(routeKey(i,d.to));
export const concealed=(march,d)=>d.secret&&!march.found?.includes(d.secret);
export function planFront(road,rooms,beacons,seed){
 for(const id of road)rooms[id].chase=false;
 for(let t=0;t<4;t++){
  const row=road.filter(i=>rooms[i].tier===t&&i!==11);
  const options=row.slice(0,-2).filter((a,j)=>!beacons.includes(row[j+1])&&row[j+1]!==1&&!rooms[a].doors.some(d=>d.to===row[j+2]));
  if(!options.length)continue;
  const a=options[(seed>>>(t*4))%options.length],b=row[row.indexOf(a)+2];
  for(const [i,to] of [[a,b],[b,a]]){
   const r=rooms[i],step=r.climbPath.at(-3);
   r.doors.push({x:step[0],y:step[1],to,secret:routeKey(i,to)})
  }
 }
 // Keep an escape run away from shelters, choice prompts and map/story gates.
 for(let t=0;t<4;t++){
  const pool=road.filter(i=>rooms[i].tier===t&&i>=16&&!beacons.includes(i));
  if(pool.length)rooms[pool[(seed>>>(t*6+1))%pool.length]].chase=true
 }
}
export function linkStory(rooms,history){
 for(const e of history.events)rooms[e.zone].chase=false
}
export function towerPlan(run){
 const h=run.history,[path,war,last]=h.events;
 const cuts=run.march.broken?.length||0;
 const delay=Math.max(12,28-Math.min(cuts,5)*2-(h.sideDone&&path.choice===0?6:0));
 const weakness=(h.sideDone&&path.choice===1?12:0)+(h.adept?6:0);
 const relief=Math.min(24,cuts*4);
 const command=run.coven?'Vesra':'the Executioner';
 const fate=last.choice==null?'The tower is unchanged.':[
 'The engineers raise three platforms.','Six furnace vents erupt across the floor.',
 'A bell can stun the commander.','An iron guard and a fiend protect the lens.',
 'Raised platforms shelter you above poison vents.','A witch and a flier join the commander.',
 'Three hounds follow the refugees.','Six fire vents erupt in the trench.'
 ][(last.id-8)*2+last.choice];
 const evidence=h.sideDone?(path.choice?'The recovered evidence exposes the commander’s weakness.':'The survivors delay the Horde by six seconds.'):path.choice==null?'':'Clear the passage to secure help at the tower.';
 const lead=war.choice==null?'The enemy column is still moving.':h.pursuit==='courier'?'The courier can still change who reaches the tower.':h.missedCourier?'The hound delivered the orders.':'The column has split.';
 return {delay,weakness,relief,command,fate,evidence,lead,cuts}
}
export function briefing(run,id){
 const h=run.history,[path,war]=h.events,a=towerPlan(run);
 if(id<4)return 'The enemy is forging our signals. An escort can hold back the Horde for six seconds at Crownwatch. Proof of the forgery will instead weaken the commander by 12%. Clear your chosen passage to earn that help.';
 const first=h.sideDone?(path.choice?'The forgery matches the orders you recovered. The watch will believe your report.':'The people you saved are carrying a warning to Crownwatch. They can delay the first wave.'):'The watch has no witnesses from the ice. You’ll need proof if you disobey orders.';
 if(id<8)return first+' Two columns are marching on the High Fire. Only one can be stopped.';
 const column=war.choice===null?'Both columns are moving.':h.missedCourier?'The courier got through. The Executioner is coming.':(run.coven?'Vesra':'The Executioner')+' is coming for the High Fire.';
 return first+' '+column+' Hold the approach for '+a.delay+' seconds before facing the commander.'
}
export function intelligence(run){
 const a=towerPlan(run);
 return '<article><h2>Crownwatch · '+a.delay+' s defence</h2><p>'+a.evidence+' '+a.lead+' Expect '+a.command+' at the High Fire. '+a.fate+'</p><p>Anchors broken · '+a.cuts+' · Patrol health −'+a.relief+'%<br>Commander health −'+a.weakness+'% · Hidden crossings found '+(run.march.found?.length||0)+'</p></article>'
}

// Simulate the cut against known routes, including relay prerequisites. Never
// assume that a secret, a one-way passage or another player's position can save a run.
export function canReachTower(rooms,beacons,run,zone,to){
 const key=routeKey(zone,to),lit=new Set(run.litFire),seen=new Set([zone]);
 let progress=true;
 while(progress){
  progress=false;
  for(const id of seen){
   if(beacons.includes(id)&&id!==11&&!lit.has(id)){lit.add(id);progress=true}
   for(const d of rooms[id].doors){
    if(seen.has(d.to)||routeKey(id,d.to)===key||sealed(run.march,id,d)||concealed(run.march,d))continue;
    if(d.returnOnly&&!run.cleared.includes(28)||Number(d.needs)>0&&!run.cleared.includes(+d.needs))continue;
    const origin=id===28?rooms[run.history.events[0].zone]:rooms[id],target=rooms[d.to];
    if(d.to!==28&&(target.tier>origin.tier||d.to===11)&&beacons.some(i=>i!==11&&rooms[i].tier<target.tier&&!lit.has(i)))continue;
    seen.add(d.to);progress=true
   }
  }
 }
 return seen.has(11)&&beacons.every(i=>i===11||lit.has(i))
}
