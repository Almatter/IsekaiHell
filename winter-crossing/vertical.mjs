// Coordinates are in world units above the ice. Build once per run on every peer.
export function buildTrails(seed,r,routes,vents,beacon){
 let state=(seed^Math.imul(r.id+31,0x9e3779b1))>>>0;
 const pick=n=>Math.floor(n*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296));
 const {width:w,tier:t}=r,reverse=t%2;
 if(reverse&&r.fire){
  r.fire=520;
  r.lineup=r.lineup.map(([type,x])=>[type,w-x])
 }
 // Keep the rest entrance and the first three jumps clear of lift spikes.
 if(r.fire&&reverse)for(const site of routes)if(site.x<955)site.x=1450;
 const space=(x,pad)=>r.doors.every(d=>Math.abs(d.x-x)>pad)&&routes.every(b=>Math.abs(b.x-x)>pad)&&(!r.fire||Math.abs(r.fire-x)>pad+415);
 r.signal=-1;
 if(beacon){
  const end=(r.fire?1240:720);
  for(let i=end;i<w/2;i+=120){
   const x=reverse?i:w-i;
   if(space(x,185)&&vents.every(v=>Math.abs(v.x-x)>205)){r.signal=x;break}
  }
  if(r.signal<0)r.signal=reverse?end:w-end
 }
 const clear=x=>space(x,225)&&!(r.id===4&&x<1320)&&(r.signal<0||Math.abs(x-r.signal)>235);
 if(reverse){
  for(let i=vents.length-1;i>=0;i--)if(!clear(vents[i].x))vents.splice(i,1);
  if(vents.length&&(pick(3)||r.id===4||r.id===10)){
   const count=3+pick(2);
   for(const vent of vents.slice().reverse()){
    const row=Array.from({length:count},(_,i)=>vent.x+i*199);
    if(row.some(x=>x>w-630||!clear(x)||vents.some(v=>v!==vent&&Math.abs(v.x-x)<185)))continue;
    row.forEach((x,i)=>{
     if(i)vents.push({...vent,x,offset:vent.offset+i*.54});
     r.ledges.push([x,104+12*(i%2),159])
    });
    break
   }
  }
 }
 r.guards=[];r.climbPath=[];
 let start=Math.floor(w*(.32+pick(34)/100));
 if(t===3){
  for(let x=0;x<w;x+=81){
   const point=880+(start+x)%(w-1760);
   if(routes.every(b=>Math.abs(point-b.x)>710)){start=point;break}
  }
 }
 const n=7+pick(4);
 let x=start,h=0,dir=pick(2)?1:-1;
 for(let i=0;i<n;i++){
  if(i){
   if(t===3&&i<3&&Math.abs(x-start)>196)dir=Math.sign(start-x);
   else if(Math.abs(x-start)>495||pick(3)===0)dir*=-1;
   x+=dir*(253+pick(65))
  }
  h+=112+pick(19);
  const step=[x,h,i===n-1||i===4?353:192+pick(45)];
  r.climbPath.push(step);r.ledges.push(step)
 }
 r.cache=r.climbPath.at(-1);
 r.guards.push(['bat',r.climbPath[n-2]]);
 if(pick(3))r.guards.push([pick(2)?'cutpurse':'fiend',r.climbPath[4]]);
 r.threat=t===2&&routes.length?routes[0].x:start;
 r.squall=[...r.climbPath[3+pick(n-4)],pick(2)?1:-1,pick(600)/100];
 const holes=[];
 for(let x=980+pick(85);x<w-970;x+=86)if(clear(x)&&vents.every(v=>Math.abs(v.x-x)>220))holes.push(x);
 const at=f=>holes.reduce((best,x)=>Math.abs(f*w-x)<Math.abs(f*w-best)?x:best,holes[0]??Math.round(w*f));
 const mouths=[at(.21+pick(9)/100)],far=at(.72+pick(9)/100);
 if(far-mouths[0]>2730&&(w>=7000||pick(2)))mouths.push(far);
 const levels=5+pick(3);
 r.depthFloor=-levels*119;r.steps=[];r.bridge=[];
 const pickShape=pick(3);
 r.shafts=mouths.map((cx,j)=>{
  const pit=pick(2)===1,base=r.depthFloor,side=j?-1:1;
  const pattern=(j+pickShape)%3;
  const count=levels+(pattern===1?1:0);
  const bends=[[0,1,0,1,0,1,0],[0,-1,0,1,0,-1,0],[0,1,2,1,0,-1,0]][pattern];
  const steps=Array.from({length:count-1},(_,i)=>{
   const dx=bends[i]*274+pick(41)-20;
   return [cx+side*dx,Math.round(base*(i+1)/count)+pick(13)-6,196+pick(48)]
  });
  const stash=cx+side*(593+pick(58));
  const ground=pit?[[cx,base,259],[cx+side*306,base+38,136],[stash,base,290]]:[[cx,base,1624]];
  const guard=pit?ground.at(-1):[stash-side*144,base,534];
  r.guards.push([pit?'springheel':pick(2)?'shell':'hound',guard,!pit]);
  if(!pit)r.guards.push(['cutpurse',[cx-side*275,base,448]]);
  if(Math.abs(steps.at(-1)[0]-cx)>200&&pit){
   const offset=Math.sign(steps.at(-1)[0]-cx);
   if(offset!==side)ground.push([cx+offset*305,base,175])
  }
  if(pick(2))r.guards.push(['bat',[cx,steps[2][1]-135,480]]);
  r.steps.push(...steps,...ground);
  return {cx,stash,pit,ground,steps}
 });
 r.hatch=mouths[0];r.stash=r.shafts[0].stash;
 if(mouths.length>1){
  const gap=mouths[1]-mouths[0]-1330,count=Math.ceil(gap/314);
  for(let i=1;i<count;i++)r.bridge.push([Math.round(r.hatch+665+i*gap/count),r.depthFloor+47+pick(68),173+pick(26)])
 }
 // Join the nearest high landings with ordinary running jumps in either direction.
 const upper=r.tower||r.ledges.filter(([x,y])=>y>520&&(x<620||w-x<620));
 r.skyBridge=[];
 if(upper.length){
  // Reject a whole span if a rim overlaps a tower. Try the next pair of landings.
  const spans=upper.flatMap(b=>r.climbPath.filter(a=>a[1]>=480).map(a=>[a,b]))
   .sort(([a,b],[u,v])=>Math.abs(b[1]-a[1])-Math.abs(v[1]-u[1]));
  for(const [origin,end] of spans){
   const distance=end[0]-origin[0],n=Math.ceil(Math.abs(distance)/312);
   if(n<3||Math.abs(end[1]-origin[1])>=n*88)continue;
   const tiles=[];
   for(let i=1;i<n;i++){
    const x=Math.round(origin[0]+distance*i/n),y=Math.round(origin[1]+(end[1]-origin[1])*i/n);
    if(r.ledges.some(([u,v,width])=>Math.abs(u-x)<width/2+97&&Math.abs(y-v)<105))break;
    tiles.push([x,y,187])
   }
   if(tiles.length===n-1){r.skyBridge=tiles;break}
  }
 }
 // Decoys are separate from the verified route. Leave its jump and drop lanes open.
 r.traps=[];
 function lure(path,below,kind){
  const taken=below?r.steps.concat(r.bridge):r.ledges.concat(r.skyBridge);
  const start=pick(path.length);
  for(let j=0;j<path.length;j++){
   const [x,y]=path[(j+start)%path.length];
   if(below?y<r.depthFloor+176:y<420)continue;
   const side=pick(2)?1:-1;
   for(const sign of [side,-side]){
    const u=x+sign*(277+pick(36)),v=y+pick(45)-24;
    if(u<120||u>w-120||below&&r.shafts.some(a=>Math.abs(u-a.cx)<128))continue;
    if(taken.concat(r.traps).some(([a,b,c])=>Math.abs(a-u)<c/2+119&&Math.abs(b-v)<140))continue;
    if(kind==='fall'&&taken.some(([a,b,c])=>b<v&&Math.abs(a-u)<c/2+84))continue;
    r.traps.push([u,v,201,kind]);return true
   }
  }
 }
 lure(r.climbPath,false,'barbs');
 if(r.tower)lure(r.tower,false,'barbs');
 for(const a of r.shafts){
  if(!lure(a.steps,true,'fall'))lure(a.steps,true,'barbs');
  if(pick(2))lure(a.steps,true,'barbs')
 }
 r.fragile=[...r.bridge,...r.skyBridge,...r.traps]
}
