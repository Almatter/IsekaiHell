import {watchGroups,watchType} from './watch.mjs';
import {killRenown} from './progression.mjs?v=9';

const watchfire=[
  {id:'scouts',type:'horde',base:2,route:[[617,667],[695,690],[620,741]],health:60,grade:'F'},
  {id:'western',type:'horde',route:[[822,414],[954,533],[743,572],[680,439]],health:84,grade:'F'},
  {id:'southern',type:'bandit',route:[[1100,850],[1215,918],[1270,820],[1070,776]],health:72,grade:'F'}
];
const beacon=[
  {id:'beacon-bank',type:'horde',health:84,grade:'F',base:2,route:[[633,867],[775,752],[812,948],[630,1010]]},
  {id:'beacon-tent',type:'bandit',health:72,grade:'F',base:2,route:[[800,1160],[935,1270],[697,1350]]},
  {id:'beacon-screen',type:'horde',health:84,grade:'F',base:3,route:[[1300,580],[1430,688],[1320,792]]},
  {id:'beacon-hex',type:'hexer',health:104,grade:'E',base:1,route:[[1510,510],[1650,552],[1450,635]]},
  {id:'beacon-tail',type:'bandit',health:78,grade:'F',base:2,route:[[1850,1130],[1970,1172],[2044,1300]]}
];
const finale=[{id:'bellwether',type:'hexer'},{id:'bellguard',type:'horde'}];
const groupById=new Map([...watchfire,...beacon,...finale].map(group=>[group.id,group]));
export const restArea={x:1266,y:368,radius:122};
export function inRestArea(x,y){return Math.hypot(x-restArea.x,y-restArea.y)<restArea.radius;}
export function partyDefense(baseHP,size){
  const log=Math.log2(Math.max(1,size));
  return {maxHP:Math.round(baseHP*(1+.16*log+.05*(size-1))),defense:Math.min(.24,.038*log)};
}
export function rollLoot(enemy,random=Math.random){
  const item=enemy.type==='hexer'?(random()<.28?'orb':null):enemy.type==='bandit'&&random()<.12?(random()<.5?'dirk':'banditLeather'):null;
  return {renown:killRenown(enemy.grade),item};
}
export function claimDrop(enemy){
  if(!enemy?.drop||!enemy.loot)return null;
  const loot=enemy.loot;
  enemy.drop=false;enemy.loot=null;
  return loot;
}
export function claimLoot(enemy){
  if(!enemy?.drop||!enemy.loot)return null;
  const loot=enemy.loot;
  enemy.drop=false;enemy.loot=null;
  return loot;
}

export function prepareEncounters(existing,partySize,reset=false,zone='watchfire',groups=null){
  const encounters=reset?new Map():existing;
  for(const group of (groups??(zone==='beacon'?beacon:watchfire))){
    const chief=group.id.startsWith("warden-");
    for(let index=0;index<(chief?1:partySize+(group.base??1)-1);index++){
      const tutorial=group.id==='western'&&!index;
      const {maxHP,defense}=partyDefense(tutorial?210:group.health,partySize);
      const id=group.id+'-'+index;
      if(!encounters.has(id)){
        const column=index?((index-1)%4)-1.5:0;
        const row=index?Math.floor((index-1)/4)%3+1:0;
        const route=group.route.map(([x,y])=>[
          Math.max(64,Math.min(groups?9510:zone==='beacon'?2220:group.id==='southern'?1310:1460,x+column*68)),
          Math.max(85,Math.min(groups?6940:zone==='beacon'?1450:938,y+row*36))
        ]);
        const [x,y]=route[0];
        encounters.set(id,{
          id,type:group.type,index,route,x,y,viewX:x,viewY:y,dx:-1,dy:0,hp:maxHP,maxHP,defense,grade:tutorial?'E':group.grade,
          alert:false,swing:-1,recover:0,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,
          recoilX:0,recoilY:0,active:true
        });
      }
      const enemy=encounters.get(id);
      if(enemy.hp>0&&enemy.maxHP!==maxHP)enemy.hp=Math.max(1,maxHP-(enemy.maxHP-enemy.hp));
      enemy.maxHP=maxHP;enemy.defense=defense;
    }
  }
  for(const enemy of encounters.values()) if(!enemy.id.startsWith('bell'))enemy.active=enemy.index<partySize+((groups?.find(g=>enemy.id===g.id+'-'+enemy.index)??groupById.get(enemy.id.slice(0,enemy.id.lastIndexOf('-'))))?.base??1)-1;
  return encounters;
}

export function liveEnemy(enemy){return enemy.active&&enemy.hp>0;}
export function presentEnemy(enemy){return enemy.active||enemy.drop;}

export const enemyFields=['x','y','dx','dy','hp','swing','hurt','vx','vy','dead','alert','drop','active'];

export function encodeEnemies(encounters,visible=()=>true){
  return [...encounters.values()].filter(e=>presentEnemy(e)&&visible(e))
    .map(enemy=>[enemy.id,...enemyFields.map(field=>typeof enemy[field]==='number'?Math.round(enemy[field]*100)/100:enemy[field])]);
}

export function readEnemy(encounters,row,night=1){
  const [id,...values]=Array.isArray(row)?row:[];
  const match=typeof id==='string'&&/^(.*)-(\d{1,3})$/.exec(id);
  const group=match&&(/^(drift|warden)-(horde|bandit|hexer|cinder)-\d+$/.test(match[1])?{type:match[1].split('-')[1]}:groupById.get(match[1])??(watchGroups.includes(match[1])?{type:watchType(match[1],Number(match[2]),night)}:null));
  if(!group||values.length!==enemyFields.length)return;
  if(!values.slice(0,10).every(Number.isFinite)||!values.slice(10).every(value=>typeof value==='boolean'))return;
  const [x,y]=values;
  const enemy=encounters.get(id)??{id,index:Number(match[2]),type:group.type,viewX:x,viewY:y,walk:0};
  enemy.type=group.type;
  for(const [i,field] of enemyFields.entries())enemy[field]=values[i];
  encounters.set(id,enemy);
}
