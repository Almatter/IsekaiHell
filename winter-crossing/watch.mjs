// The host owns the calendar. Only completed watches survive retreats.
export const sites=[
  {name:'Crystal shrine',x:575,y:430,dir:'NW'},
  {name:'Sunken mast',x:500,y:1330,dir:'SW'},
  {name:'Bell tower',x:1950,y:450,dir:'NE'},
  {name:'Violet shard',x:1930,y:1400,dir:'SE'}
];
export const dial={x:1268,y:755,name:'Astrolabe'};
const seals=[[0,3],[1,2],[0,2],[1,3],[0,1],[2,3]];
const curses=[
  ['Emberfall','Cinderkin throw lingering fire. Leave the marked ice.'],
  ['Winter venom','The Hag’s poison lasts twice as long.'],
  ['Black tide','Every defeated monster leaves a delayed blast.'],
  ['Glass hunters','Patrols see farther and pursue faster.'],
  ['The toll','Hexers split their spells into three.']
];
export const blessings=[
  ['Mercy','Your reliquary refills in two hits.'],
  ['Resolve','Recover stamina faster, even when guarding.'],
  ['Clarity','Two strikes restore a point of focus.']
];
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
export function readWatch(v,live=false){
  const night=integer(v?.night,30)||1,finished=v?.finished===true;
  return {night,finished,blessing:integer(v?.blessing,2),
    marks:finished||live?integer(v?.marks,15):0};
}
export function plan(w){
  const n=w.night-1,required=seals[n%6],curse=n%5;
  const mask=(1<<required[0])|(1<<required[1]);
  return {required,mask,curse,name:curses[curse][0],rule:curses[curse][1],
    unlocked:(w.marks&mask)===mask};
}
export function brief(w){
  const p=plan(w);
  return 'Night '+w.night+' of 30 · '+p.name+'. '+p.rule+' Break the seals at '+p.required.map(i=>sites[i].name).join(' and ')+' after clearing their guards. Defeat the keeper at the dial. Each extra seal adds 3 renown to its drop. Break all four to learn Cinderwake (C). Rest or retreat resets unfinished seals.';
}
export function watchOrders(w){
  const p=plan(w);
  return sites.map((s,i)=>[!!(w.marks&(1<<i)),s.dir+' · '+s.name+(p.required.includes(i)?' · main seal':' · optional')]);
}
export function watchGoal(w,all){
  if(w.finished)return w.night===30?'Thirty nights held · East stair':'Night secured · East stair';
  const p=plan(w);
  if(!p.unlocked)return 'Night '+w.night+' · '+p.required.filter(i=>!(w.marks&(1<<i))).map(i=>sites[i].dir).join(' + ')+' seals';
  const keeper=all.get('keeper-0');
  return keeper?.hp>0?'Keeper · '+Math.ceil(keeper.hp)+' HP':'Clear the central dial';
}
export function nearbySeal(w,hero){
  if(w.finished||hero.hp===0||hero.alive===false)return -1;
  return sites.findIndex((s,i)=>!(w.marks&(1<<i))&&Math.hypot(s.x-hero.x,s.y-hero.y)<88);
}
export function breakSeal(w,hero,all){
  const index=nearbySeal(w,hero);
  if(index<0)return false;
  for(const e of all.values())if(e.active&&e.hp>0&&e.id.startsWith('seal'+index+'-'))return false;
  w.marks|=1<<index;
  return true;
}
const types=['horde','bandit','cinder','hexer'];
export const watchGroups=[...sites.map((s,i)=>'seal'+i),'keeper','retinue'];
export function watchType(id,index,night){
  if(id==='keeper'&&night===30)return 'hexer';
  if(id==='keeper')return ['cinder','hexer','horde'][(night-1)%3];
  return types[((id==='retinue'?1:Number(id.slice(-1)))+night+index)%4];
}
export function populate(all,w,size,reset=false){
  if(reset)all=new Map();
  if(w.finished)return all;
  const p=plan(w);
  const tier=Math.floor((w.night-1)/6);
  for(const [i,id] of watchGroups.entries()){
    if(i<4?w.marks&(1<<i):!p.unlocked)continue;
    const center=sites[i]??dial;
    const count=i===4?1:i===5?size-1+Math.min(2,tier):size+1+(tier>=3?1:0);
    for(let j=0;j<count;j++){
      const key=id+'-'+j,keeper=i===4;
      const type=watchType(id,j,w.night);
      const hp=Math.round((keeper?300+120*(size-1):type==='horde'?84:74)*(1+.12*tier));
      const old=all.get(key);
      if(old){
        old.active=true;
        if(old.hp>0)old.hp=Math.max(1,old.hp+hp-old.maxHP);
        old.maxHP=hp;
        continue;
      }
      const angle=(j*2.4+w.night*.73),radius=keeper?0:120+(j%3)*26;
      const x=center.x+Math.cos(angle)*radius,y=center.y+Math.max(-52,Math.sin(angle)*radius);
      all.set(key,{id:key,index:j,type,grade:keeper||type==='hexer'||type==='cinder'?'E':'F',
        route:[[x,y],[center.x+110,center.y],[center.x,center.y+85],[center.x-105,center.y]],
        x,y,viewX:x,viewY:y,dx:-1,dy:0,hp,maxHP:hp,defense:keeper?.12:.03,
        alert:false,swing:-1,recover:0,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,
        recoilX:0,recoilY:0,active:true});
    }
    for(const e of all.values())if(e.id.startsWith(id+'-')&&e.index>=count)e.active=false;
  }
  return all;
}
export function completeWatch(w,enemy,all){
  if(w.finished||!plan(w).unlocked||!enemy.loot||enemy.hp>0||!(/^(keeper|retinue)-/.test(enemy.id)))return false;
  for(const e of all.values())if(e.active&&e.hp>0&&/^(keeper|retinue)-/.test(e.id))return false;
  w.finished=true;
  const optional=sites.filter((_,i)=>w.marks&(1<<i)).length-2;
  enemy.loot.renown+=5+optional*3;
  return true;
}
