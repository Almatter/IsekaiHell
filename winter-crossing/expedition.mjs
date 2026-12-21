import {rooms as original,road as spine,regions} from './fleet.mjs?v=18';
import {formation,routesFor} from './crossings.mjs?v=17';

const extras=[
 ['Sailmaker’s Cut','The sails still strained against a wind the dead could not feel.','hffswh'],
 ['The Pale Convoy','Their carved prows faced east. Whatever banner they sailed under had rotted away centuries ago.','swfbhhf'],
 ['Turquoise Vault','I could see a company of men beneath my boots. None were moving.','bbwhsh'],
 ['The Split Keel','Fresh claw marks ran up both halves of the hull.','bhwhsbf'],
 ['Violet Vespers','Each toll stole a breath from the things that followed us.','wsfwbs'],
 ['Transept of Ash','The choir had nailed our banners over the saints.','sbwhsbf'],
 ['The Capstan','The old winch still turned. Fresh claw marks scored its handles.','shwbhsw'],
 ['The Scalding Yard','The Hag had poured burning pitch into the anchor wells.','whsbhshw']
];
const pool=original.concat(extras.map(([name,line,patrol],i)=>{
 const tier=i>>1,width=4900+(i%2)*1200;
 const profile=[[118,247,367,240,112],[128,260,386,246,118],[115,234,362,245,125],[120,260,393,251,126]][tier];
 const ledges=[];
 for(let x=430,j=0;x<width-260;x+=365+(i*77+j*31)%65,j++)
  ledges.push([x,profile[(j+(i%2)*4)%5],305+(j%3)*21]);
 return {id:i+20,name,line,patrol,width,tier,biome:regions[tier],scene:['hold','grotto','abbey','hold'][tier],snow:[.67,0,.08,.36][tier],doors:[],ledges,cache:ledges[2],depth:3+tier*4}
}));
export const routes=pool.map(routesFor);
export const rooms=pool;
export const road=[];
export const active=[];
export const contracts=[];
export const beacons=[];
const main=id=>spine.includes(id);
const exits=spine.slice(0,-1).map((id,j)=>rooms[id].doors.find(d=>d.to===spine[j+1]));
const branches=pool.map(r=>r.doors.filter(d=>!main(r.id)||!main(d.to)||Math.abs(spine.indexOf(d.to)-spine.indexOf(r.id))!==1));
const decks=pool.map(r=>r.ledges.slice());
let routeSeed=0;
export function descent(r,right=false){
 let key=(routeSeed^Math.imul(r.id+1,0x9e3779b1))>>>0;
 const roll=n=>{key=(Math.imul(key,1664525)+1013904223)>>>0;return Math.floor(n*key/4294967296)};
 const count=5+roll(3),start=161+roll(65),step=262+roll(51);
 let x,y=0;
 for(let i=0;i<count;i++){
  const inset=start+(i%2?step:0)+roll(24);
  x=right?r.width-inset:inset;y+=108+roll(23);
  r.ledges.push([x,y,i===count-1?302:202+roll(49)])
 }
 return {x,y}
}
export function roll(seed){
 routeSeed=seed;
 let state=seed>>>0;
 const random=n=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return Math.floor(n*state/4294967296)
 };
 const shuffle=a=>{
  for(let i=a.length-1;i>0;i--){const j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a
 };
 road.length=0;
 for(const r of rooms){
  r.ledges=decks[r.id].slice();
  r.doors=branches[r.id].map(d=>({...d}));
  if(r.id>=12&&r.id<=15)Object.assign(r.doors[0],descent(r,rooms[r.doors[0].to].tier%2===1));
  for(const b of routes[r.id])b.until=0
 }
 for(let t=0;t<4;t++){
  const row=spine.filter(i=>rooms[i].tier===t&&![0,1,11].includes(i));
  if(t===0)road.push(0,1);
  if(seed){
   row.push(...shuffle([20+t*2,21+t*2]).slice(0,random(3)));
   shuffle(row);
  }
  road.push(...row)
 }
 road.push(11);
 active.splice(0,active.length,...road,12,13,14,15);
 for(let j=0;j<road.length-1;j++){
  const a=rooms[road[j]],b=rooms[road[j+1]];
  const exit=exits[spine.indexOf(a.id)]||{x:a.width-110,y:0,needs:''};
  // A shortcut can coincide with a rolled main connection.
  a.doors=a.doors.filter(d=>d.to!==b.id);
  b.doors=b.doors.filter(d=>d.to!==a.id);
  const reverse=a.tier%2,drop=a.tier!==b.tier;
  const out=reverse?{x:110,y:0}:exit;
  a.doors.push({...out,to:b.id,needs:''});
  const high=b.tier%2===1;
  const entry=drop?descent(b,high):{x:high?b.width-110:110,y:0};
  b.doors.push({to:a.id,...entry,needs:''})
 }
 // Vary the old gate towers without moving their doorway off the top deck.
 for(const id of [3,7,15]){
  const r=rooms[id],top=r.climb.at(-1);
  const exit=r.doors.find(d=>d.x===top[0]&&d.y===top[1]);
  const base=r.climb[1][0],span=258+((seed^id*171)>>>0)%47;
  let y=125;
  r.tower=r.climb.map((old,i)=>{
   y+=115+((seed>>>i)+i*29+id)%18;
   const deck=[base-(i%2?0:span)+((seed>>>(i+2))+id*13+i*41)%37-18,y,i===3?333:223+((seed>>>(i+4))+i*11)%41];
   r.ledges[r.ledges.indexOf(old)]=deck;
   return deck
  });
  if(exit)[exit.x,exit.y]=r.tower.at(-1);
  if(id===15)r.cache=r.tower.at(-1)
 }
 // Depth always grows along the rolled route, even when a shelter moves.
 for(const r of rooms){
  const side=r.id>=12&&r.id<=15;
  r.depth=side?road.indexOf(r.doors[0].to)+1:road.indexOf(r.id);
  let pack=r.patrol;
  const fixed=[0,11,13,15].includes(r.id);
  if(!fixed){
   const types=['ffhws','bhbws','wsbwf','shwbw'][r.tier];
   const n=Math.max(5,pack.length+random(4)-1);
   while(pack.length<n)pack+=types[random(types.length)];
   pack=pack.slice(0,n);
   if(r.id!==1)pack=shuffle([...pack]).join('')
  }
  r.lineup=formation(r,pack).map(([code,x],i)=>[code,fixed||r.id===1&&i<2?x:x+random(127)-63]);
  if(r.id===11)r.lineup[0][1]=r.width*.39;
  r.captain=fixed||r.id===1?-1:Math.floor(r.lineup.length*.38)+random(Math.ceil(r.lineup.length*.56));
  r.hunt=r.captain>=0&&random(3)===0
 }
 contracts.length=0;
 for(let t=0;t<4;t++){
  const options=road.filter(i=>rooms[i].tier===t&&rooms[i].captain>=0);
  const id=options[random(options.length)];
  const [field,verb]=shuffle([['marks','Recover the watch seal'],['caches','Open the signal cache'],['cleared',rooms[id].hunt?'Hunt the vanguard':'Defeat the patrol']])[0];
  contracts.push({id,field,verb})
 }
 const sister=random(2)===1;
 // Place both relays away from the landing and the smith rescue.
 beacons.length=0;
 for(const t of [1,2]){
  const candidates=road.filter(i=>rooms[i].tier===t&&i!==4&&!rooms[i].climb);
  beacons.push(candidates[random(candidates.length)])
 }
 beacons.push(11);
 return sister
}
