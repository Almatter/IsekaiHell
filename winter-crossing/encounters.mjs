import {killRenown} from './progression.mjs?v=7';

const groups=[
  {id:'western',type:'horde',route:[[822,414],[954,533],[743,572],[680,439]],health:84,grade:'F'},
  {id:'southern',type:'bandit',route:[[1100,850],[1215,918],[1270,820],[1070,776]],health:72,grade:'F'}
];
export const restArea={x:1266,y:368,radius:122};
export function inRestArea(x,y){return Math.hypot(x-restArea.x,y-restArea.y)<restArea.radius;}
export function partyDefense(baseHP,size){
  const log=Math.log2(Math.max(1,size));
  return {maxHP:Math.round(baseHP*(1+.16*log+.05*(size-1))),defense:Math.min(.24,.038*log)};
}
export function rollLoot(enemy,random=Math.random){
  const item=enemy.type==='bandit'&&random()<.12?(random()<.5?'dirk':'banditLeather'):null;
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

export function prepareEncounters(existing,partySize,reset=false){
  const encounters=reset?new Map():existing;
  for(const group of groups){
    const {maxHP,defense}=partyDefense(group.health,partySize);
    for(let index=0;index<partySize;index++){
      const id=group.id+'-'+index;
      if(!encounters.has(id)){
        const column=index?((index-1)%4)-1.5:0;
        const row=index?Math.floor((index-1)/4)%3+1:0;
        const route=group.route.map(([x,y])=>[
          Math.max(64,Math.min(group.id==='southern'?1310:1460,x+column*68)),
          Math.max(85,Math.min(938,y+row*36))
        ]);
        const [x,y]=route[0];
        encounters.set(id,{
          id,type:group.type,index,route,x,y,viewX:x,viewY:y,dx:-1,dy:0,hp:maxHP,maxHP,defense,grade:group.grade,
          alert:false,swing:-1,recover:0,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,
          recoilX:0,recoilY:0,active:true
        });
      }
      const enemy=encounters.get(id);
      if(enemy.hp>0&&enemy.maxHP!==maxHP)enemy.hp=Math.max(1,maxHP-(enemy.maxHP-enemy.hp));
      enemy.maxHP=maxHP;enemy.defense=defense;
    }
  }
  for(const enemy of encounters.values()) enemy.active=enemy.index<partySize;
  return encounters;
}

export function liveEnemy(enemy){return enemy.active&&enemy.hp>0;}
export function presentEnemy(enemy){return enemy.active||enemy.drop;}

export const enemyFields=['x','y','dx','dy','hp','swing','hurt','vx','vy','dead','alert','drop','active'];

export function encodeEnemies(encounters){
  return [...encounters.values()].filter(presentEnemy)
    .map(enemy=>[enemy.id,...enemyFields.map(field=>typeof enemy[field]==='number'?Math.round(enemy[field]*100)/100:enemy[field])]);
}

export function readEnemy(encounters,row){
  const [id,...values]=Array.isArray(row)?row:[];
  if(typeof id!=='string'||!/^(western|southern)-\d{1,3}$/.test(id)||values.length!==enemyFields.length)return;
  if(!values.slice(0,10).every(Number.isFinite)||!values.slice(10).every(value=>typeof value==='boolean'))return;
  const [x,y]=values;
  const enemy=encounters.get(id)??{id,index:Number(id.split('-').at(-1)),type:id.startsWith('western')?'horde':'bandit',viewX:x,viewY:y,walk:0};
  for(const [i,field] of enemyFields.entries())enemy[field]=values[i];
  encounters.set(id,enemy);
}
