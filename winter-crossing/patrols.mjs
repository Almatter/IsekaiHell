import {cleared} from './orders.mjs?v=2';

const tactics=[
  {name:'The Calling',rule:'Patrols move faster and alert their group on sight.'},
  {name:'Glass Eyes',rule:'Enemies see 50% farther. Crouch to evade them.'},
  {name:'White Hunt',rule:'The Horde pursues 30% faster and farther.'}
];
const routes={
  watchfire:[['western','Western road'],['southern','Southern ice']],
  beacon:[['beacon-bank','Western bank'],['beacon-tent','Signal tent'],['beacon-screen','Keep approach'],['beacon-hex','Northeast relay'],['beacon-tail','Southeast ruins']]
};
// Each omitted pair gives a different three-group route. The tactics rotate independently.
const omit=[[0,1],[2,3],[0,4],[1,2],[3,4],[0,2],[1,3],[2,4],[0,3],[1,4]];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999?n:0;
export function readPatrol(p){
  return {watchfire:count(p?.watchfire),beacon:count(p?.beacon),active:p?.active===true};
}
export function assignment(w){
  const n=w.patrol[w.zone],mode=n%3;
  const groups=w.zone==='beacon'?routes.beacon.filter((_,i)=>!omit[n%10].includes(i)):routes.watchfire;
  return {...tactics[mode],mode,groups,bonus:w.zone==='beacon'?5:2};
}
export function groupOf(e){return e.id.slice(0,e.id.lastIndexOf('-'));}
export function activeMode(w){return w.patrol?.active?w.patrol[w.zone]%3:-1;}
export function patrolBrief(w){
  const a=assignment(w);
  return a.name+' · '+w.patrol[w.zone]+' cleared here. '+a.rule+' Clear '+a.groups.map(g=>g[1]).join(' / ')+' in any order. Last target drops +'+a.bonus+' renown. Rest or reload resets the hunt. Crossing ends it.';
}
export function huntObjective(w,enemies){
  const {groups}=assignment(w);
  let closest=Infinity,label='',bearing='',left=0;
  for(const e of enemies){
    if(!e.active||e.hp<=0)continue;
    const prefix=groupOf(e),group=groups.find(([id])=>id===prefix);
    if(!group)continue;
    left++;
    const dx=e.x-w.x,dy=e.y-w.y,d=Math.hypot(dx,dy);
    if(d>=closest)continue;
    closest=d;label=group[1];
    bearing=d<72?'':' · '+['E','SE','S','SW','W','NW','N','NE'][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8];
  }
  return 'Hunt · '+left+' left'+(label?' · '+label+bearing:'');
}
export function finishHunt(w,enemy,all){
  if(!w.patrol?.active||!cleared(w)||enemy.hp>0||!enemy.active||!enemy.loot)return false;
  const {groups,bonus}=assignment(w);
  const marked=e=>groups.some(([id])=>id===groupOf(e));
  if(!marked(enemy)||all.some(e=>e.active&&e.hp>0&&marked(e)))return false;
  enemy.loot.renown+=bonus;
  w.patrol.active=false;
  w.patrol[w.zone]=(w.patrol[w.zone]+1)%1000000;
  return true;
}
