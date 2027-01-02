import {archive,epilogue,script as endingScript,reader} from './endings.mjs?v=48';
import {keyboard} from './keybindings.mjs?v=45';
import {canReachTower,planFront,linkStory,towerPlan,intelligence,routeKey,sealed,concealed,briefing} from './front.mjs?v=42';
import {vitals,watchBell} from './watch-hud.mjs?v=41';
import {buildTrails,skyStep} from './vertical.mjs?v=41';
import {march,stock,danger,updateMarch,crossingCost,advance,report as marchReport} from './last-march.mjs?v=46';
import {tales,awards,fame,reach,itinerary,verdict,esc,elapsed} from './crossing-record.mjs?v=42';
import {paint,seal,badge,summary,missionRows,partyRows,accountText,fateText} from './watch-card.mjs?v=47';
import {setupTouch,mobile} from './touch-controls.mjs?v=45';
import {dialogueArt} from './dialogue-art.mjs?v=47';
import {quests} from './watch-story.mjs?v=41';
import {rating,points,maximum,par} from './standing.mjs?v=25';
import {descent,rooms,road,active,routes,contracts,beacons,roll} from './expedition.mjs?v=31';
import {liftHeight} from './crossings.mjs?v=18';
import {setAtlas,hue,light,stamp,tile,missile,manifestation,flash,validHue,validArt} from './fleet-effects.mjs?v=18';
import {makeKey,link,createInvite,roomFromLink,packMob,unpackMob,packHero,unpackHero} from './fleet-party.mjs?v=40';
import {createVoices} from './watch-voice.mjs?v=35';
import {defaults,arms,power,combo,chargedCombo,timing,plunge} from './eclipse-arms.mjs?v=25';
import {drawSoldier,muzzleAtContact,bladeLine} from './eclipse-soldier.mjs?v=40';
import {wardrobe,widths} from './eclipse-style.mjs?v=25';
import {muster,technique,schools,training,vitality,fresh,suits,sizes} from './muster.mjs?v=44';
import {disciplines,spell,mana,charms,equipState} from './disciplines.mjs?v=25';
import {captainMap} from './fleet-map.mjs?v=46';
import {names} from './fleet.mjs?v=18';
import {createSoundscape} from './audio.mjs?v=34';
import {killRenown,upgradeCost,grades,statNames} from './progression.mjs';
const $=s=>document.querySelector(s),canvas=$('canvas'),sound=createSoundscape();
let c=canvas.getContext('2d',{alpha:false}),forge;
const art={},key='ih.eclipse.fleet.1',max=Math.max,min=Math.min,abs=Math.abs,clamp=(v,a,b)=>max(a,min(b,v));
let n=0;
await Promise.all('reach choir watch shores vents coven ruins witch whale fiend flame march beasts deck visages supports relics arts crossings beacon comrades collars goblins floes sky lift vaults wingstep'.split(' ').map(async k=>{
 const im=art[k]=new Image();im.src='./assets/eclipse/'+k+'.webp';await im.decode();$('#load').textContent='Preparing the crossing  ·  '+ ++n+' / 29';
})).catch(e=>{$('#load').textContent='The crossing could not load. Check your connection and refresh.';throw e});
await Promise.all(Object.entries({cuirasses:'eclipse/cuirasses',mantles:'eclipse/mantles',shelter:'eclipse/shelter',base:'arbalist-rig/arbalist-east',limbs:'wardrobe-limbs',grips:'eclipse/inventory',gloves:'eclipse/gloves',fuller:'eclipse/fuller',bolt:'crossbow-bolt'}).map(async([k,file])=>{
 const im=art[k]=new Image();im.src='./assets/'+file+'.webp';await im.decode()
}));
art.fault=new Image();art.fault.src='./assets/eclipse/fault.svg';await art.fault.decode();
art.teeth=new Image();art.teeth.src='./assets/eclipse/iron-teeth.svg';await art.teeth.decode();
art.chart=new Image();art.chart.src='./assets/eclipse/chart.svg';await art.chart.decode();
setAtlas(art.arts);
const applyLook=wardrobe(art);
const trialKey=new URLSearchParams(location.search).get('trial');
const slice=trialKey==='ice'?29:trialKey==='sky'?30:0;
let save={};try{save=JSON.parse(localStorage.getItem(key))||{}}catch{}
let low=!!save.low,show=!!save.show,mute=!!save.mute;
function persist(){if(slice)return;try{localStorage.setItem(key,JSON.stringify({...save,low,show,mute}))}catch{}}
const keys=keyboard(save.keys,layout=>{save.keys=layout;persist()});
const mix=save.mix??={Music:55,Effects:67,Voice:90};
let hostFrozen=false;
const choices=['council','lens','lever','anchor'];
function stopped(){
 return speaking||choices.includes(mode)||(guest()?hostFrozen:role==='host'&&[...visits.values()].some(v=>v.listening>performance.now()))
}
let reading=false,endingBack='endings',memory=null;
const playback=reader(on=>{reading=on;levels()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)playback.stop()});
let speaking=false,returnTo='title';
const conversationAtlas={...art},dressSpeaker=wardrobe(conversationAtlas),still=dialogueArt(conversationAtlas);
const voices=createVoices($('#speech'),v=>{speaking=v;levels()},(speaker,look)=>{
 if(speaker<4)dressSpeaker(look);
 return still(speaker,look)
});
function levels(){
 sound.volume(mute?0:mix.Music*.01*((speaking||reading) ? .33 : 1),mute?0:mix.Effects*.01);
 voices.volume(mute?0:mix.Voice*.01)
}
function sfx(...args){if(!distant)sound.play(...args)}
function speech(k,site=zone){
 if(guest())return;
 playLine(k,run.look);
 lastSpeech={key:k,site,until:age+6};
 if(session)for(const [id,v] of visits){
  v.listening=performance.now()+800;
  if(v.sentRound!==v.round)v.arrival=k;
  else session.send({kind:'story',key:k,zone:site},id)
 }
}
function call(k){if(!distant)voices.play(k,run.look)}
document.addEventListener('visibilitychange',()=>voices.active(!!session||speaking||['play','won','council'].includes(mode)));
let W,S;
const zoom=.87,Y=545/zoom;
function resize(){
 W=720*innerWidth/innerHeight/zoom;S=min(low?.85:1.7,innerHeight*(low?1:devicePixelRatio)/720);
 canvas.width=Math.round(W*S*zoom);canvas.height=Math.round(720*S);c.imageSmoothingEnabled=true;
}
addEventListener('resize',resize);resize();
let requesting=false;
function fillPhone(){
 if(!mobile.matches||requesting||document.fullscreenElement||document.webkitFullscreenElement)return;
 const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
 if(!request)return;
 requesting=true;
 try{
  Promise.resolve(request.call(root,{navigationUI:'hide'})).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{}).finally(()=>{requesting=false;resize()})
 }catch{requesting=false}
}
document.addEventListener('click',e=>{
 if(mode==='wake'||mode==='practice'||['deploy','play','resume','retry'].includes(e.target.closest('[data-id]')?.dataset.id))fillPhone()
},true);
document.addEventListener('fullscreenchange',resize);
window.visualViewport?.addEventListener('resize',resize);

let exitBell=null,restCount=null;
const bellCanvas=document.createElement('canvas');
bellCanvas.width=2160;bellCanvas.height=340;bellCanvas.hidden=true;
bellCanvas.style.cssText='position:fixed;inset:0 auto auto 50%;transform:translateX(-50%);width:min(95vw,145vh,1100px);height:auto;pointer-events:none;z-index:999';
const toll=document.createElement('div');
document.body.append(toll);
toll.attachShadow({mode:'closed'}).append(bellCanvas);
const bellInk=bellCanvas.getContext('2d');
function announceMarch(from,to){
 if(from<=to)return;
 if(exitBell&&exitBell.to===from){
  // If the previous toll is fading, begin again at the displayed number.
  if(exitBell.last>=exitBell.from-from)exitBell=null;
  else {exitBell.to=to;return}
 }
 exitBell={from,to,time:0,last:-1}
}
function drawMarch(dt){
 bellCanvas.hidden=!exitBell||!['play','dead','won'].includes(mode);
 if(bellCanvas.hidden)return;
 bellInk.setTransform(2,0,0,2,0,0);bellInk.clearRect(0,0,1080,170);
 if(!watchBell(bellInk,1080,exitBell,exitBell.from,exitBell.to,sfx)){
  exitBell=null;bellCanvas.hidden=true;return
 }
 exitBell.time+=dt
}
let activeSlot="run",restWave=-10,inspectingArmor=false;
let dropId=0,stageTitle=0,rupture=null,room,run,rest,pan=0,prompt='',anchor=null,trail=[];
const won=i=>run.cleared.includes(i);
const pickups=[];
function receipt(icon,label,detail){
 if(icon===20){
  const coin=pickups.find(r=>r.icon===20);
  if(coin){coin.label+=label;coin.until=clock+1.5;return}
 }
 pickups.unshift({icon,label,detail,until:clock+(icon===20?1.5:3.8)});
 if(pickups.length>4)pickups.pop()
}
const charmIcons=[14,19,21];
// The party issues a personal cup. Keep the story pickup and solo unlock separate.
const cap=()=>session||run.charms.includes(0)?(won(14)?2:1):0;
const charmPool=()=>session&&!run.charms.includes(0)?[0,...run.charms]:run.charms;
let previousCharm=-1;
const soloCharm=()=>run.charm===0&&!run.charms.includes(0)?previousCharm:run.charm;
function bounty(){
 if(guest())return;
 for(const task of contracts)if(task.id===zone&&run[task.field].includes(zone)&&!run.paid.includes(zone)){
  run.paid.push(zone);renown(8)
 }
}
let drift=0;
const tide=()=>clock+drift;
function chime(site){
 if(!site||site.until>clock)return;
 if(guest()){session.send({kind:'ring',round,index:site.index});return}
 site.until=clock+7;
 for(const e of mobs)if(e.hp&&abs(e.x-site.x)<710){
  e.t=0;e.v=0;e.stun=e.elite?1.4:2.65;e.broken=3;e.mark=3;e.cd=1
 }
 shots=shots.filter(a=>!a.e||abs(a.x-site.x)>710);
 if(!distant)sfx('bell')
}
function scenery(){
 for(const b of routes[zone]){
  const x=b.x-cam;
  if(x< -600||x>W+400)continue;
  c.save();
  if(room.tier===0){
   c.globalAlpha=.89;
   c.drawImage(art.crossings,0,0,629,585,x-90,Y-305,330+8*Math.sin(clock*5),310);
   if(!low)for(let j=0;j<5;j++){
    const k=(clock*1.4+j*.21)%1;
    c.globalAlpha=.5*Math.sin(k*Math.PI);
    c.drawImage(art.crossings,236,153,388,325,x+90+k*397,Y-128-j*37,133,14)
   }
  }else if(room.tier===1){
   const h=282+28*Math.sin(clock*4+b.x);
   c.globalAlpha=.79;c.drawImage(art.crossings,644,0,610,590,x-114,Y-h,228,h+5);
   for(let j=0;j<3;j++){
    const q=(clock*1.3+j/3)%1;c.globalAlpha=Math.sin(q*Math.PI)*.54;
    c.drawImage(art.crossings,843,10,201,310,x-40+20*Math.sin(q*7),Y-100-q*340,80,138)
   }
  }else if(room.tier===2||b.bell){
   const left=b.until-clock,k=7-left;
   c.translate(x,Y-291);
   c.drawImage(art.crossings,699,600,34,365,-5,-466,10,467);
   c.rotate(left>0?.54*Math.sin(k*11)*Math.exp(-k):.037*Math.sin(clock*2));
   c.globalAlpha=left>0?.6:1;c.drawImage(art.crossings,75,595,480,658,-69,0,138,190);
   if(left>0){
    c.globalAlpha=.73;stamp(c,7,'e6a5ff',0,113,128,128,1,k*.5);
    if(k<.85){c.globalAlpha=1-k/.85;stamp(c,7,'e9c1ff',0,143,1410*k,760*k,1)}
   }
  }else{
   const y=Y-liftHeight(b.x,tide());
   for(const dx of [-95,95])c.drawImage(art.crossings,695,606,42,382,x+dx-9,y-851,18,630);
   c.save();c.beginPath();c.rect(x-135,y-226,270,Y-y+226);c.clip();
   c.drawImage(art.teeth,x-130,y+19,260,60);
   c.drawImage(art.crossings,627,595,627,659,x-133,y-225,266,280);c.restore()
  }
  c.restore()
 }
}
function group(){
 const plan=towerPlan(run);
 if(zone===11&&run.march.assault>0&&!won(11))return;
 room.lineup.forEach(([code,x],i)=>{
  const type=({g:"cutpurse",k:"springheel"})[code]||names[code.toLowerCase()]||'whale';
  const atFire=standingFire()&&abs(x-room.fire)<530;
  spawn(type,atFire?room.fire+(room.fire<right/2?1:-1)*(590+140*i):x);
  const e=mobs.at(-1);
  e.vanguard=room.captain===i;
  e.elite=code==='W'||code==='S'||room.captain===i;
  e.title=code==='W'?'THE HAG’S CANTOR':code==='S'?'THE IRON SACRISTAN':e.elite?'VANGUARD':'';
  e.max=e.hp=Math.round(e.hp*(e.elite?([13,15].includes(zone)?3.5:1.65):1)*(1+room.depth*.022+room.tier*.17));
  e.max=e.hp=Math.max(1,Math.round(e.hp*(1-(type==='whale'?plan.weakness:plan.relief)/100)));
  e.cd+=i*.26;
  if(type==='witch'&&room.tier===0)e.perch=198;
  if(type==="whale")e.coven=run.coven;
 });
 for(const [type,deck,elite] of room.guards||[]){
  const [x,base]=deck;spawn(type,x);
  const e=mobs.at(-1);
  Object.assign(e,{deck,optional:true,base,y:base+(type==='bat'?222:0),elite:!!elite,title:elite?'PIT SENTINEL':''});
  e.hp=e.max=Math.round(e.max*(elite?1.85:1)*(1+room.depth*.022+room.tier*.17))
 }
 specialGroup();
}
function escapeCourier(){
 const h=run.history;
 h.pursuit=null;h.missedCourier=true;run.coven=false;
 for(const e of mobs)if(e.story==='courier'){e.hp=0;e.dead=3}
 if(!mobs.some(e=>e.hp&&!e.optional))wait=.95;
 tellParty('The courier got through · the Executioner advances');publish();checkpoint()
}
// A party shares discoveries. Record the first visit before checkpointing,
// whichever player crossed the portal. Trials have their own introductions.
function arrivalHint(i){
 const r=rooms[i];
 if(!r||r.trial)return;
 if(r.tier===1)return 'deep';
 // A story passage can use the chapel background without any bells.
 if(r.tier===2&&routes[i]?.length)return 'choir'
}
function discoverRoom(i,from){
 if(run.seen.includes(i))return;
 const hint=arrivalHint(i);
 const first=hint&&!run.seen.some(j=>arrivalHint(j)===hint);
 run.seen.push(i);
 if(guest()||slice)return;
 if(rooms[i].trial)speech(i===29?'strait':'skyway',i);
 else if(from>=0&&i===11)speech(run.coven?'vesra':'boss',i);
 else if(from>=0&&first)speech(hint,i)
}
function enter(i,from=-1){
 if(i!==zone){voices.reset()}
 if(!guest()&&i!==zone&&zone===run.history.events[1].zone&&run.history.pursuit==='courier')escapeCourier();
 if(i===11&&!guest()&&!run.seen.includes(11))publish();
 if(role==='host'&&zone!==i){
  const old=snapshot();old.shots=old.shots.filter(a=>a.e);sectors.set(zone,old)
 }
 if(zone!==i||from>=0)stageTitle=3.2;
 p.floe=null;p.pursuit=0;p.boundUntil=0;p.snare=null;p.riding=null;p.stride=p.entryStride=p.linkFrom=p.linkOut=p.plant=p.gust=0;rest=false;prompt='';rupture=null;zone=i;room=rooms[i];right=room.width;left=0;wave=0;
 run.look.wear=max(run.look.wear||1,room.tier+1);applyLook(run.look);
 const door=room.doors.find(d=>d.to===from)??(from<0&&run.march.rally?.zone===i?run.march.rally:null);
 p.arrived=from;
 Object.assign(p,{skyRun:0,footing:new Map(),x:door?.x??(run.camp===i&&standingFire()?room.fire:260),y:door?.y??0,v:0,vy:0,ground:true,dir:door&&door.x>right/2?-1:1,swing:0,dash:0,hurt:0,inv:.65,jumps:0,air:false,grace:0,buffer:0,land:0,evade:0,drop:-1,dive:false,airStrike:false,airCuts:0,charged:false,slam:0,step:0,delay:0,guard:false});
 cam=clamp(p.x-W*.44,0,max(0,right-W));pan=max(0,p.y-218);
 traps=new Map();shots=[];drops=run.loose[zone]??=[];mobs=[];fx=[];trail=[];wait=freeze=chain=0;clear();
 discoverRoom(i,from);
 if(role==='host'&&sectors.has(i)){useSector(sectors.get(i));sectors.delete(i)}
 else if(!run.safe.includes(i))group();
 music();noticeTime=0;
}
function availableDoor(d){
 if(!d)return false;
 if(won(zone)||run.seen.includes(d.to))return true;
 if(room.chase)return false;
 // Passing a patrol never grants its bounty, shelter clearance or quest credit.
 return d.secret||road.includes(zone)&&road.indexOf(d.to)>road.indexOf(zone)
}
function discover(d){
 if(!d.secret||!concealed(run.march,d))return;
 (run.march.found??=[]).push(d.secret);tellParty('Hidden crossing · '+rooms[d.to].name);checkpoint()
}
function prepareTower(d){
 if(d.to===11&&!won(11)&&run.march.assault==null)run.march.assault=towerPlan(run).delay
}
function travelDoor(d){
 discover(d);prepareTower(d);if(crossingCost(run.march,run,road,zone,d.to))travelWatch();
 enter(d.to,zone);checkpoint()
}
function canSever(d){
 return !guest()&&p.arrived===d.to&&!sealed(run.march,zone,d)&&[...visits.values()].every(v=>v.zone===zone)
  &&canReachTower(rooms,beacons,run,zone,d.to)
}
function sever(d){
 (run.march.broken??=[]).push(routeKey(zone,d.to));
 run.march.rally={zone,x:d.x,y:d.y};run.home=run.camp=zone;
 for(const v of visits.values())v.camp=zone;
 spark(d.x,Y-d.y-95,255,'ffc17b',.65);sfx('shatter');
 tellParty('Gate severed · patrol health −'+towerPlan(run).relief+'%');checkpoint()
}
function locked(d){
 if(sealed(run.march,zone,d))return 'Anchor destroyed';
 if(slice)return 'Practice';
 if(room.trial)return d.returnGate&&!run.caches.includes(zone)?'Recover the case':'';
 if(d.returnOnly&&!won(28))return 'Open from inside';
 if(d.to===28)return '';
 if(zone===28){
  const source=rooms[run.history.events[0].zone];
  if(rooms[d.to].tier>source.tier&&beacons.some(i=>rooms[i].tier===source.tier&&!run.litFire.includes(i)))return 'Relay unlit';
  return ''
 }
 if(Number(d.needs)>0&&!won(+d.needs))return 'Opens from beyond';
 if(rooms[d.to].tier>room.tier||d.to===11){
  const dark=beacons.find(i=>i!==11&&rooms[i].tier<rooms[d.to].tier&&!run.litFire.includes(i));
  if(dark!==undefined)return rooms[dark].name+' unlit'
 }
 return '';
}
function unlock(key,id){
 if(run[key].includes(id))return;
 run[key].push(id);
 if(key==='charms'){
  if(run.charms.length===1&&run.charm<0)run.charm=id;
  if(id===0)p.heal=cap()
 }
 receipt(key==='charms'?charmIcons[id]:22,key==='charms'?charms[id][0]:key==='weapons'?arms[id][0]:suits[id]+' armor','Recovered')
}
function rewardStory(id){
 const q=quests.find(q=>q.id===id);
 if(!q)return;
 receipt(id,q.reward,q.effect);
 if(id===14&&run.charm===0)p.heal=cap();
 speech(q.voice)
}
function resolve(){
 if(!run.safe.includes(zone))run.safe.push(zone);
 if(!won(zone)){
  run.cleared.push(zone);bounty();
  if(quests.some(q=>q.id===zone)){
   rewardStory(zone);
   if(p.hp>0)checkpoint()
  }
  if(zone>=16)renown(10);
  if(zone===28){
   run.history.sideDone=true;
   if(run.history.events[0].id===0&&!run.history.events[0].choice)distinction(4);
   publish();checkpoint();tellParty(run.history.events[0].choice?'Evidence secured · commander health −12%':'Survivors reached the shore · defence shortened by 6 s')
  }
  if(zone===11){run.camp=run.home=11;checkpoint()}
  if(distant)return;
  p.focus=focusMax();
  if(zone===11)music()

  sfx('save');
 }
}
function doorway(){
 return room.doors.find(d=>!sealed(run.march,zone,d)&&abs(d.x-p.x)<105&&abs(d.y-p.y)<44);
}
const standingFire=()=>!!room.fire;
const smithHere=()=>standingFire()&&run.smith&&stock(run.march,zone)>0;
const byFire=()=>standingFire()&&abs(p.x-room.fire)<190&&p.y>=0&&p.y<175;
function discoveries(){
 if(guest()&&![16,17].includes(zone))return [];
 const out=[];
 if(zone===4&&!run.smith)out.push({x:room.fire+507,smith:true});
 const charm=({0:0,16:1,17:2})[zone];
 if(charm!==undefined&&!run.charms.includes(charm))out.push({x:charm?room.width-655:485,icon:charmIcons[charm],charm});
 if(!run.chart&&zone===1)out.push({x:room.width-530,icon:23,chart:true});
 return out
}
function signalX(){
 if(!beacons.includes(zone))return -1;
 if(room.signal>0)return room.signal;
 // Keep the fire clear of doors, vents, shelters and the shrine.
 const end=(room.fire||right)-(zone===17?1110:720);
 for(let x=end;x>400;x-=150)if(!vents[zone].some(v=>abs(v.x-x)<200)&&!room.doors.some(d=>abs(d.x-x)<185)&&!routes[zone].some(b=>abs(b.x-x)<175))return x;
 return end
}
function announceFire(){
 sfx('bell');
 if(run.litFire.includes(11)){voices.reset();speech('ending')}
 else speech(run.litFire.length===1?'order':'chain')
}
function drawBeacon(){
 const at=signalX(),x=at-cam;
 if(at<0||x< -215||x>W+215)return;
 const lit=run.litFire.includes(zone),scale=zone===11?.52:.389;
 c.save();c.translate(x,Y+2);c.scale(scale,scale);
 c.drawImage(art.beacon,lit?672:61,0,578,1171,-289,-1171,578,1171);
 if(lit){
  c.globalCompositeOperation='lighter';
  c.globalAlpha=.28+.12*Math.sin(age*12);
  c.drawImage(art.beacon,766,0,375,411,-195,-1170+Math.sin(age*9)*26,375,411);
  const glow=c.createRadialGradient(0,-850,0,0,-850,525);
  glow.addColorStop(0,'#ffc560');glow.addColorStop(1,'#ff730000');c.fillStyle=glow;c.fillRect(-525,-1375,1050,1050)
 }else if(zone!==11||won(zone))stamp(c,19,'ffc86c',0,-750,140,140,1,age);
 c.restore()
}
function discoverShelter(){
 if(guest()||!room.fire||run.march.shelters.includes(zone))return;
 const close=u=>u?.hp&&u.y>=0&&u.y<270&&abs(u.x-room.fire)<385;
 if(!distant&&close(p)||[...players.values()].some(a=>a.zone===zone&&close(a.p))){
  run.march.shelters.push(zone);
  // Persist discovery without changing the checkpoint or its saved health.
  const saved=save[activeSlot]?.world;
  if(saved?.seed===run.seed&&saved.march){
   saved.march.shelters=[...run.march.shelters];persist()
  }
 }
}
function interact(){
 discoverShelter();
 if(room.hatch){prompt='';anchor=null;if(chamber()){rest=false;return false}}
 if(offer())return mode!=='play';
 const d=!slice&&doorway(),open=availableDoor(d);
 if(d?.secret&&concealed(run.march,d)){
  if(!guest())discover(d);
  else if(!(p.revealAt>clock)){p.revealAt=clock+.45;session.send({kind:'reveal',round,to:d.to})}
 }
 if(d&&press.has('e')&&canSever(d)&&press.delete('e')){deciding=d.to;ballots.clear();panel('anchor');return true}
 const signal=signalX();
 if(!guest()&&signal>0&&(zone!==11||won(zone))&&!run.litFire.includes(zone)&&abs(p.x-signal)<145&&p.y<60){
  rest=false;prompt='Light';anchor=[signal,zone===11?405:305];
  if(press.delete('e')){
   if(zone===11){
    if(fractured())panel('lever');else finishRun('home');
    return true
   }
   run.litFire.push(zone);announceFire();prompt='';
   if(zone===11)run.camp=run.home=11;
   checkpoint()
  }
  return false
 }
 const bell=!byFire()&&routes[zone].find(b=>(room.tier===2||b.bell)&&abs(b.x-p.x)<126&&p.y<250&&clock>=b.until);
 const blocked=!!room.fire&&(wait>0||mobs.some(e=>e.hp&&abs(e.y)<130&&abs(e.x-room.fire)<390)||shots.some(a=>a.e&&abs(a.x-room.fire)<410));
 rest=byFire()&&won(zone)&&!blocked&&p.ground&&!p.swing&&!p.hurt;
 const near=point=>point&&abs(p.x-point[0])<91&&abs(p.y-point[1])<50;
 const find=discoveries().find(({x,chart,smith})=>(!guest()||!chart&&!smith)&&abs(p.x-x)<111&&(chart||p.y<50));
 const cache=near(room.cache)&&!run.caches.includes(zone);
 const seal=!guest()&&zone!==11&&near(room.ledges[0])&&!run.marks.includes(zone);
 const nearby=d=>abs(d.x-p.x)<122&&abs(p.y-(d.y||0))<75;
 const take=drops.reduce((best,item)=>nearby(item)&&(!best||abs(item.x-p.x)<abs(best.x-p.x))?item:best,null);
 prompt=find?.smith?'Free':find?'Take':cache?'Open':seal||take?'Take':bell?'Ring':rest&&!guest()?(stock(run.march,zone)?'Rest · '+stock(run.march,zone)+'/3':'Train'):d&&canSever(d)?'Anchor':d&&open&&!locked(d)?'Enter':'';
 anchor=find?[find.x,0]:cache?room.cache:seal?room.ledges[0]:take?[take.x,take.y||0]:bell?[bell.x,218]:rest?[room.fire,0]:d?[d.x,d.y]:null;
 // The captain lies across the route. Recover the story map on approach.
 if(!prompt||(!press.has('e')&&!find?.chart))return false;
 if(find||cache||seal||take){
  if(find){
   if(find.smith){run.smith=true;run.iron+=3;speech('smith');checkpoint();receipt(0,'Smith rescued','+3 salvage iron')}
   else if(find.chart){run.chart=true;speech('chart');checkpoint();receipt(23,'Captain’s map','Watchfires marked in gold')}
   else if(guest())session.send({kind:'findCharm',round});
   else foundCharm(find.charm)
  }else if(cache){
   if(guest())session.send({kind:'cache',round});else openCache();
  }else if(seal){
   const amount=run.marks.length===4?12:2;
   receipt(21,'Watch seal','+'+amount+' renown');run.marks.push(zone);renown(amount);bounty()
  }else for(let i=drops.length-1;i>=0;i--){
   const drop=drops[i];if(!nearby(drop))continue;
   if(guest())session.send({kind:'grab',round,uid:drop.uid});
   else{drops.splice(i,1);claim(drop)}
  }
  $('[data-k="h"]').hidden=run.charm!==0;if(find||seal)sfx('save');press.delete('e');prompt='';return false
 }
 if(bell){chime(bell);press.delete("e");return false}
 if(rest&&!guest()){
  run.camp=run.home=zone;
  if(run.march.rally?.zone===zone)run.march.rally={zone,x:room.fire,y:0};
  if(!stock(run.march,zone)){checkpoint();panel('stats');return true}
  run.march.uses[zone]=(run.march.uses[zone]||0)+1;
  restCount=run.march.left;spendWatch(1);run.loose={};run.safe=won(11)?[11]:[];
  sectors.clear();charmChanged();
  for(const [id,v] of visits){transfer(id,zone,-1,true);v.camp=zone;v.shelter=true}
  enter(zone);restWave=age;rest=true;p.hp=hp();p.heal=cap();p.focus=focusMax();p.st=100;
  checkpoint();sfx('save');panel('stats');return true;
 }
 if(d&&!locked(d)&&open){if(guest())session.send({kind:"travel",round,to:d.to});else{travelDoor(d)}return true}
 return false;
}
const school=()=>run.discipline[run.look.weapon];
function support(kind){
 if(kind==='weapon')return p.stats[arms[run.look.weapon][2]];
 return [p.stats[4],p.stats[3],Math.floor(p.stats.reduce((a,b)=>a+b,0)/5)][run.look.armor]
}
const ceiling=k=>support(k)-1;
const gradeText=n=>grades[n]||'Unranked';
const primary=k=>run.look.kit===k&&run.look.perk!==1;
const slotted=()=>school().use.map((rank,i)=>i).filter(i=>i<=min(school().skill,ceiling('weapon'))).sort((a,b)=>school().use[a]-school().use[b]);
function current(i=school().selected,rank=school().use[i]){
 if(!Number.isInteger(rank)||i>ceiling('weapon')||i>school().skill)return {name:'No art',cost:Infinity,rank:-1,factor:1};
 const a=spell(run.look.weapon,i,rank,run.look.kit);
 a.factor=1-min(.60,max(0,rank-temper('weapon'))*.15);
 return a
}
function cycle(n=1){
 const s=school(),slots=slotted();
 if(!slots.length)return;
 s.selected=slots[(slots.indexOf(s.selected)+n+slots.length)%slots.length];say(current().name)
}
function slotArt(i,rank){
 const s=school();
 if(!Number.isInteger(i)||rank<0||rank>s.levels[i]||i>min(ceiling('weapon'),s.skill))return;
 s.slots=s.slots.map(id=>id===i?null:id);if(rank>0){if(s.slots[rank]!=null)s.use[s.slots[rank]]=0;s.slots[rank]=i} s.use[i]=rank;s.selected=i
}
function weariness(){
 const h=run.history;
 return room.tier*5+(zone===11?5:0)+(h.sideDone?3:0)+(h.events[2].choice===1?4:0)
}
const strain=n=>Math.ceil(n*(100+weariness())/100);
function artsPage(){
 const w=run.look.weapon,s=school(),stat=arms[w][2],limit=ceiling('weapon'),i=s.selected;
 const next=disciplines[w][s.skill+1],price=skillPrice(s);
 const lesson=next?'<h2>Learn '+next[0]+' · '+grades[s.skill+1]+'</h2><p>'+next[2]+'</p>'+(atCamp()&&limit>s.skill?train('learn','Train style',price):'<p>Requires '+statNames[stat]+' '+grades[s.skill+2]+' and a shelter.</p>'):'<p>Mastered</p>';
 const left='<p>'+statNames[stat]+' '+gradeText(support('weapon'))+' → style and forge cap '+gradeText(limit)+'<br>Style '+gradeText(s.skill)+' → art cap '+gradeText(min(s.skill,limit))+'<br>Weapon '+gradeText(temper('weapon'))+' → full power through '+gradeText(temper('weapon'))+'</p><h2>Fighting style · '+gradeText(s.skill)+'</h2><p>'+technique(run.look)+'</p>'+s.levels.map((_,j)=>btn('art'+j,disciplines[w][j][0]+' · '+grades[s.use[j]],i===j)).join('')+lesson;
 if(!s.levels.length||limit<0)return split(left,'<h2>No art equipped</h2><p>Basic attacks work without training. Raise '+statNames[stat]+' to E to train your first F art.</p>');
 const a=current(),label=(j)=>{
  const old=s.slots[j],loss=Math.round((1-current(i,j).factor)*100);
  return grades[j]+(loss?' −'+loss+'%':'')+(old!=null&&old!==i?' · replaces '+disciplines[w][old][0]:'')
 };
 return split(left,'<canvas id="artPreview" width="250" height="250"></canvas><h2>'+a.name+' · '+grades[s.use[i]]+'</h2><p>'+a.note+' · '+a.cost+' focus · '+a.radius+' reach</p><p>Weapon '+gradeText(temper('weapon'))+' · F holds any number of arts. E and above hold one each. Replaced arts return to F.</p>'+
  Array.from({length:s.levels[i]+1},(_,j)=>btn('rank'+j,label(j),s.use[i]===j)).join('')+
  (a.factor<1?'<p style="color:#ffba82">Underpowered · −'+Math.round((1-a.factor)*100)+'% damage. Temper your weapon or lower the cast grade.</p>':'')+
  (atCamp()&&s.levels[i]<s.skill?train('raise','Improve art',rankPrice(i)):''))
}
function restore(n){
 if(p.hp>0&&p.hp<hp()){p.hp=min(hp(),p.hp+n);burst(0,p.x,Y-p.y-70,150,1,.29)}
}
function cast(){
 const a=current(),id=run.look.weapon,index=school().selected;
 if(!slotted().includes(index)||p.focus<a.cost)return;
 a.art=id*5+index;a.hue=hue(run.look);
 call('power'+(id*5+index));p.focus-=a.cost;sfx('spell');
 Object.assign(p,{entryStride:p.stride,linkFrom:0,linkOut:0,airStrike:!p.ground,charged:false,step:0,swing:.001,cut:5,end:.34+index*.041,wind:.12+index*.017,connected:false,casting:a,gesture:index+1});
 if(a.type==='fall')for(const e of positions(a,artTargets(a)))showArt(a,e.x,Y-e.y-149,p.dir,213+a.rank*14,p.wind,{pre:true});
}
function applyEffect(e,type,duration,x,d){
 if(type==='pull'&&e.type!=='whale')e.v=-d*min(2000,abs(e.x-x)*6);
 if(type==='stun'&&e.type!=='whale')e.stun=duration;
 if(type==='mark')e.mark=duration*3;
 if(type==='sun'){e.burn=duration;e.nextBurn=.3}
}
function showArt(a,x,y,d,size,life,extra={}){
 emit({id:0,art:a.art,hue:a.hue,x,y,d,size,t:life,life,...extra})
}
function artTargets(a){
 const {type,radius,targets}=a;
 return mobs.filter(e=>e.hp&&sameLayer(e)&&abs(e.x-p.x)<radius&&abs(e.y-p.y)<(type==='fall'?530:310)&&(type!=='mark'||(e.x-p.x)*p.dir>0))
  .sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x)).slice(0,targets)
}
function positions(a,victims){
 return victims.length?victims:Array.from({length:a.type==='mark'?1:Math.min(3,a.targets)},(_,j)=>({
  x:p.x+(a.type==='mark'?p.dir*.38:j*.63-.63)*a.radius,y:p.y
 }))
}
function release(a){
 const {rank,type,radius,targets,duration}=a;
 const damage=Math.round((32+9*p.stats[2]+4*p.stats[arms[run.look.weapon][2]]+rank*9+Math.floor(a.art%5)*7)*mastery()*a.factor);
 const x=p.x,y=p.y+87,dir=p.dir;
 if(['wave','fan','mirror','siphon'].includes(type)){
  const count=type==='fan'?targets:1;
  for(const d of type==='mirror'?[dir,-dir]:[dir])for(let j=0;j<count;j++){
   const slope=(j-(count-1)/2)*.18,v=type==='wave'?1120:820;
   shots.push({x:x+32*d,y,d,v,dy:slope*830,angle:-Math.atan(slope*830/v),art:a.art,hue:a.hue,rank,magic:true,hit:new Set(),power:damage*(count>1?.62:1),type,range:radius,targets})
  }
  return
 }
 const victims=artTargets(a),s=170+rank*14;
 for(const e of victims){
  const d=Math.sign(e.x-x)||dir;
  wound(e,damage*(type==='quake'?1.45:1),d,type==='rise'?710+rank*60:0,true);
  if(guest())session.send({kind:'effect',round,i:mobs.indexOf(e),type,duration});
  else applyEffect(e,type,duration,x,d)
 }
 if(type==='sun'||a.art===11||a.art===18||a.art===7){
  showArt(a,x,Y-y,dir,type==='sun'?390+rank*28:a.art===7?s*1.17:s*1.65,.72);
  for(const e of victims)spark(e.x,Y-e.y-78,125,a.hue);
  return
 }
 for(const e of positions(a,victims)){
  const d=Math.sign(e.x-x)||dir;
  if(a.art===6)showArt(a,x,Y-e.y-80,d,s,.5,{dx:e.x-x});
  else if(type==='mark')showArt(a,e.x,Y-e.y-97,d,s*.88,.81);
  else showArt(a,e.x,Y-e.y,d,type==='fall'?s*1.53:s*1.18,type==='fall'?.41:.56)
 }
}
let p,mobs,shots,fx,drops,zone,left,right,cam,mode,shake,freeze,age=0,chain,fade,notice,noticeTime,queued,wait,wave,clock=0,fps=0,hitCount;
const held=new Set(),press=new Set();
const scene=$('main'),menu=$('#menu'),touch=$('#touch');
function clear(){keys.clear();controls.reset();if(p)p.pendingArt=p.pendingHeal=p.evade=p.buffer=p.charge=0;held.clear();press.clear();queued=0;document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))}
const focusMax=()=>mana(p.stats)+(run.look.armor===2?30:0);
const hp=()=>vitality(p.stats,run.look.kit,run.look.armor),cost=i=>upgradeCost(p.stats[i]);
function spawn(type,x){
 const life={cutpurse:78,springheel:88,fiend:94,witch:123,hound:82,bat:70,shell:156,whale:820}[type];
 mobs.push({type,x,left:x,hp:life,max:life,y:0,vy:0,v:0,dir:-1,phase:0,t:0,cd:.5,stun:0,dead:0,flash:0,turn:0});
}
function init(resume=false,look=fresh()){
 drift=0;for(const row of routes)for(const b of row)b.until=0;
 pickups.length=0;
 const checkpoint=resume?structuredClone(guest()?guestBase:save[activeSlot]):null;
 run=checkpoint?.world||{cleared:[],seen:[],safe:[],items:[],equip:{},home:0,marks:[],look};
 run.seed??=checkpoint?0:crypto.getRandomValues(new Uint32Array(1))[0]||1;
 const coven=resetRoad(run.seed);
 serial=0;seenSerial=-1;deciding=null;lastSpeech=null;
 run.march??=march(road);updateMarch(run.march,road);
 run.history??=itinerary(run.seed,road,rooms,beacons,!!checkpoint);
 layout();
 run.coven??=coven;run.paid??=[];run.litFire??=run.cleared.includes(11)?beacons.slice():[];run.loose??={};run.caches??=[];run.look??=fresh();run.look.weapon??=0;run.look.size??=0;run.look.armor??=suits.indexOf(schools[run.look.kit][4]);equipState(run);
 run.iron??=0;run.temper??={weapon:[0,0,0,0,0],armor:[0,0,0]};
 dropId=Math.max(dropId,...Object.values(run.loose).flat().map(d=>d.uid||0));applyLook(run.look);
 zone=wave=0;left=0;right=1470;cam=0;
 p={x:260,y:0,v:0,vy:0,dir:1,stats:training(run.look),st:100,focus:mana(training(run.look)),heal:0,charge:0,cd:0,inv:0,hurt:0,step:0,delay:0,guard:false,slash:0,dash:0,swing:0,phase:0,xp:checkpoint?.xp||0};
 if(checkpoint)p.stats=checkpoint.stats;
 p.focus=focusMax();p.hp=min(hp(),checkpoint?.hp||hp());p.heal=min(cap(),checkpoint?.heal??cap());clock=checkpoint?.clock||0;hitCount=checkpoint?.hits||0;chain=fade=shake=freeze=noticeTime=wait=0;shots=[];drops=[];fx=[];mobs=[];rest=false;
 enter(run.home);stageTitle=3.2;
}
const front=id=>['practice','wake','title','endings','ending','board','restart','create','coop','visitor','characters','replaceGuest','retryJoin'].includes(id)||['settings','manual','bindings'].includes(id)&&returnTo!=='pause';
let session=null,invite=roomFromLink(location.href),role='',pending='',lobbyNote='',lobbyBack='title',round=0,netTime=0,remoteTarget='',guestShots=[];
const players=new Map(),connected=new Set();
const guest=()=>role==='guest';
function leaveParty(){
 openChat(false);log.replaceChildren();bubbles.clear();
 if(guest()&&round>=0)checkpoint();
 if(role==='host'&&!run.charms.includes(0)){run.charm=soloCharm();p.heal=0}
 hostFrozen=false;visits.clear();sectors.clear();guestBase=guestLook=null;
 const old=session;session=null;role=pending='';invite=null;
 connected.clear();players.clear();guestShots=[];old?.close();
 if(location.search.includes('room='))history.replaceState(null,'',location.pathname)
}
function lobby(){
 const field='<input id="invite" aria-label="Party invite" placeholder="Paste invite link" autocomplete="off">';
 if(session)return '<p id="connection"></p>'+(guest()?'':field+btn('copy','Copy invite')+btn('play','Return to ice',true))+btn('leave',guest()?'Cancel':'Stop hosting');
 return '<p id="connection"></p>'+btn('host',lobbyBack==='pause'?'Host this run':save.run||save.visitor?'Host saved run':'Host new run',true)+(lobbyBack==='pause'?'':'<h2>Join a crossing</h2>'+field+btn('join','Join'))+btn(lobbyBack,'Back')
}
function lobbyStatus(message){
 lobbyNote=message;
 if(mode!=='coop')return;
 $('#connection').textContent=message;
 if(role==='host'){
  $('#invite').value=createInvite(invite);$('#invite').readOnly=true
 }
}
function startParty(kind,key,retry=false){
 credited=0;role=kind;invite=key;round=guest()?-1:1;netTime=0;
 try{
  const roomLink=link(role,key,{
   available(){lobbyStatus(guest()?(retry?'Retrying direct connection…':'Finding host…'):'Invite ready · waiting for companions')},
   opened(id){
    connected.add(id);lobbyStatus('Connected · '+connected.size);
    if(guest()){session.send({kind:'ready'});lobbyStatus('Joining the party…')}
    else{run.history.party=true;visits.set(id,{earned:0,zone,round:1,x:p.x,y:p.y,charm:0});charmChanged();say('Companion joined')}
   },
   receive(packet,id){if(session===roomLink)receiveParty(packet,id)},
   disconnected(id){connected.delete(id);players.delete(id);visits.delete(id);if(!guest())charmChanged();if(!guest())session?.send({kind:"left",id});lobbyStatus('Connected · '+connected.size)},
   closed(reason){
    if(session!==roomLink)return;
    if(guest()&&round<0&&/direct connection|timed out|stopped responding/i.test(reason)){
     session=null;connected.clear();players.clear();
     if(!retry){startParty('guest',key,true);return}
     role='';panel('retryJoin');return
    }
    const back=guest()?'title':'pause';leaveParty();lobbyBack=back;panel('coop');lobbyStatus(reason)
   }
  });
  session=roomLink;
  if(kind==='host'){previousCharm=run.charm;run.charm=0;p.heal=cap();charmChanged()}
  panel('coop');lobbyStatus('Connecting…')
 }catch(err){leaveParty();panel('coop');lobbyStatus(err.message)}
}
// Host keeps a simulation for each occupied sector. Only the local view owns the camera.
const sectors=new Map(),visits=new Map();
let credited=0,localHero=null,distant=false,guestSlot,guestBase,guestLook,reviveAt=0,kitPage=0;
let traps=new Map();
const snapshot=()=>({mobs,shots,drops,rupture,wait,traps});
function useSector(state){({mobs,shots,drops,rupture,wait,traps=new Map()}=state)}
function inSector(i,fn){
 if(i===zone)return fn();
 const home=snapshot(),view={zone,room,right,cam,pan,fx,freeze,shake,chain,fade,queued};
 try{
  distant=true;zone=i;room=rooms[i];right=room.width;fx=[];
  const state=sectors.get(i);
  useSector(state||{mobs:[],shots:[],drops:run.loose[i]??=[],rupture:null,wait:0});
  if(!state&&!run.safe.includes(i))group();
  return fn()
 }finally{
  sectors.set(i,snapshot());useSector(home);
  ({zone,room,right,cam,pan,fx,freeze,shake,chain,fade,queued}=view);distant=false
 }
}
function transfer(id,i,from,revive=false){
 const visit=visits.get(id),door=rooms[i].doors.find(d=>d.to===from)??(from<0&&run.march.rally?.zone===i?run.march.rally:null);
 Object.assign(visit,{skyFailed:false,skyStart:0,zone:i,shelter:false,x:door?.x??(rooms[i].fire||260),y:door?.y??0,revive,round:visit.round+1});
 players.delete(id)
}
function returnToCamp(){
 if(guest()){session.send({kind:'revive',round});return}
 enter(run.camp??0);p.hp=hp();p.focus=focusMax();p.st=100;p.heal=cap();p.inv=2;panel('play');call('rise')
}
function renown(value,audible=true){
 (guest()?personal:run.history).earned+=value;
 (localHero||p).xp+=value;receipt(20,value,'');if(audible)sfx('renown');
 if(role==='host')for(const v of visits.values()){v.earned+=value;v.earnZone=zone}
 if(guest()){
  if(guestBase?.world.history)guestBase.world.history.earned+=value;
  checkpoint()
 }
}
function openCache(id){
 if(run.caches.includes(zone))return;
 if(id&&!session.send({kind:'reward',drop:{cache:true}},id))return;
 run.caches.push(zone);bounty();
 if(room.trial&&!won(zone))resolve()
 if(!id)claim({cache:true});
 renown(3);if(room.trial){checkpoint();if(slice)panel('trialDone')}
}
function claim(drop){
 if(drop.cache){
  run.iron+=3;p.focus=min(focusMax(),p.focus+35);
  receipt(22,'Signal cache','+3 iron   +35 focus')
 }else if(drop.type&&!run[drop.type].includes(drop.index))unlock(drop.type,drop.index);
 else{run.iron++;receipt(0,'Salvage iron',drop.type?'Duplicate salvaged  +1':'+1')}
 sfx('save');if(guest())checkpoint()
}
function partyHero(id,msg){
 const actor=unpackHero(msg);if(!actor)return;
 let other=players.get(id);
 if(!other){
  const atlas={...art,body:null};
  other={atlas,apply:wardrobe(atlas),x:actor.p.x,y:actor.p.y};players.set(id,other)
 }
 if(other.zone!==msg.zone){other.x=actor.p.x;other.y=actor.p.y}
 other.apply(actor.look);Object.assign(other,actor,{charm:guest()?msg.charm:visits.get(id)?.charm,badge:Number.isInteger(msg.badge)?msg.badge:-1,bars:Array.isArray(msg.bars)?msg.bars:[],activity:typeof msg.activity==='string'?msg.activity.slice(0,12):'',zone:msg.zone,precision:clamp(+msg.precision||0,0,5),bolts:Array.isArray(msg.bolts)?msg.bolts.filter(b=>b&&validHue(b.hue)&&[b.x,b.y,b.d].every(Number.isFinite)&&(!b.magic||validArt(b.art)&&[b.angle,b.rank].every(Number.isFinite))).slice(0,20):[],stamp:age})
}
function receiveParty(m,id){
 if(!connected.has(id))return;
 const visit=visits.get(id);
 if(!guest()&&(!visit||visit.round!==m.round))return;
 if(partyPacket(m,id,visit))return;
 if(!guest()&&run.history.end&&!['hero','ready'].includes(m.kind))return;
 if(m.kind==='hero'){
  if(!guest()&&visit.zone!==m.zone)return;
  if(!guest())visit.listening=m.listeningNow?performance.now()+600:0;
  partyHero(guest()?m.player:id,m);
  if(!guest()){
   const name=players.get(id)?.look.name;
   if(name&&!visit.name&&!run.history.end){
    visit.name=name;
    // Retain departed allies in the run. Reuse an inactive slot on reconnect.
    const allies=run.history.allies??=[];
    let slot=allies.findIndex((a,i)=>a.name===name&&![...visits.values()].some(v=>v.slot===i));
    if(slot<0)slot=allies.push({name,falls:visit.deaths||0})-1;
    visit.slot=slot;charmChanged()
   }
   m.charm=visit.charm
  }
  if(!guest())for(const peer of connected)if(peer!==id)session.send({...m,player:id},peer);
  return
 }
 if(m.kind==='visual'){
  if(!guest()&&m.zone!==visit.zone)return;
  if(m.zone===zone&&Array.isArray(m.list))for(const f of m.list.slice(0,12)){
   if((f.hue===undefined||validHue(f.hue))&&(f.art===undefined||validArt(f.art))&&Number.isInteger(f.id)&&f.id>=0&&f.id<=3&&f.t>0&&f.t<=1&&f.life>0&&f.size<=750&&[f.x,f.y,f.size,f.d].every(Number.isFinite))fx.push(f)
  }
  if(!guest())for(const peer of connected)if(peer!==id&&visits.get(peer)?.zone===m.zone)session.send(m,peer);
  return
 }
 if(guest()){
  if(m.kind==='world'&&(rooms[m.zone]||m.zone===28&&m.h?.events?.[0]?.choice!=null)&&Array.isArray(m.rows)){
   const first=round<0,move=m.round!==round;
   if(first){
    voices.reset();init(!!guestBase,guestLook);
    guestBase??=structuredClone({world:run,hp:p.hp,heal:p.heal,hits:0,clock:0});
    run.loose={};run.safe=[];run.camp=null;present=false;
    personal={earned:0,lost:0,spent:0,falls:0,upgrades:0,awards:[],join:rooms[m.zone]?.name||"Hidden passage"}
   }
   const newAwards=first?[]:quests.filter(q=>!won(q.id)&&m.cleared.includes(q.id));
   run.coven=m.coven;
   if(first&&Number.isInteger(m.seed)){run.seed=m.seed;resetRoad(run.seed)}
   if(m.hostLook)hostLook=m.hostLook;
   if(m.h)updateRecord(m.h,m.serial,m.coven,first);

   if(!first&&m.march){
    if(move&&m.shelter)restCount=run.march.left;
    else if(restCount===null)announceMarch(run.march.left,m.march.left)
   }
   run.litFire=m.litFire;if(m.march)run.march=m.march;
   Object.assign(run,{paid:m.paid,cleared:m.cleared,seen:m.seen,chart:m.chart,smith:m.smith,caches:m.caches,marks:m.marks,camp:m.camp});
   syncCharms(m,first);
   for(const q of newAwards)rewardStory(q.id);
   if(m.seconds!=null)run.history.seconds=m.seconds;
   if(move){
    if(!first&&!m.revive&&!m.shelter&&m.zone===11&&!won(11))speech(run.coven?'vesra':'boss');
    round=m.round;enter(m.zone);p.x=m.x;p.y=m.y;pan=max(0,p.y-218);p.dir=p.x>right/2?-1:1;cam=clamp(p.x-W*.45,0,max(0,right-W));
    if(m.revive){reviveAt=Infinity;p.hp=hp();p.inv=2;p.focus=focusMax();p.heal=cap();p.st=100;call('rise')}
    netTime=0;syncParty(0);
    if(m.shelter){forge?.close();forge=null;rest=true;restWave=age;sfx('save');panel('stats');checkpoint()}
    else if(first||m.revive){panel('play');checkpoint()}
   }
   hostFrozen=!!m.paused;
   if(m.decision&&mode!==m.decision&&choices.includes(m.decision)){
    deciding=m.ballot;panel(m.decision)
   }else if(!m.decision&&choices.includes(mode)){hostFrozen=false;panel('play');hostFrozen=!!m.paused}
   if(move&&m.story)playLine(m.story,hostLook);
   if(m.earned>credited){renown(m.earned-credited,m.earnZone===zone);credited=m.earned}
   rupture=m.mine;
   for(const [index,elapsed] of m.traps||[]){
    const tile=room.traps?.[index];
    if(tile&&!p.footing.has(tile))p.footing.set(tile,{start:clock-elapsed})
   }
   if(Number.isFinite(m.tide))drift=move?m.tide-clock:drift+.08*(m.tide-clock-drift);
   if(m.bells)routes[zone].forEach((b,i)=>{
    if(m.bells[i]>6.7&&b.until<=clock)sfx('bell');
    b.until=clock+m.bells[i]
   });
   const next=m.rows.map(unpackMob);
   for(let i=0;i<next.length;i++)Object.assign(mobs[i]??={},next[i]);
   mobs.length=next.length;drops=m.loot;guestShots=m.bolts;
   if(m.zone===11&&next.some(a=>a.type==='whale'&&a.hp&&a.hp<a.max)&&p.hp){
    present=true;personal.carried??=p.xp
   }
   if(run.history.end&&!first)complete(true)
  }
  if(round<0)return;

  if(m.kind==='reward')claim(m.drop);
  if(m.kind==='left')players.delete(m.id);
  if(m.kind==='kill')killReward(m.elite);
  if(m.kind==='hurt'&&m.zone===zone)hurt(mobs[m.i]||{hp:0},m.x,m.damage);
  return
 }
 const actor=players.get(id)?.p;
 if(m.kind==='fell'&&visit.fallenRound!==visit.round){
  visit.fallenRound=visit.round;visit.deaths=(visit.deaths||0)+1;
  if(run.history.allies?.[visit.slot])run.history.allies[visit.slot].falls++;
  spendWatch(1);checkpoint();return
 }
 if(m.kind==='revive'){transfer(id,visit.camp??run.camp??0,-1,true);return}
 if(!actor?.hp||stopped())return;
 inSector(visit.zone,()=>{
  if(m.kind==='relay'&&room.skyEnds&&!visit.skyFailed){
   const near=t=>abs(actor.x-t[0])<t[2]/2+140&&abs(actor.y-t[1])<152;
   if(m.event==='start'&&!visit.skyStart)visit.skyStart=near(room.skyBridge[0])?1:near(room.skyBridge.at(-1))?2:0;
   if(m.event==='miss')visit.skyFailed=true;
   if(m.event==='finish'&&visit.skyStart&&near(room.skyEnds[visit.skyStart===1?1:0]))winRelay()
  }
  if(m.kind==='plate'){
   const tile=room.traps?.[m.index];
   if(tile&&abs(actor.x-tile[0])<tile[2]/2+80&&abs(actor.y-tile[1])<95)trip(tile)
  }
  if(m.kind==='secret'&&Number.isInteger(m.i)&&room.shafts?.[m.i]&&abs(actor.x-room.shafts[m.i].stash)<165&&abs(actor.y-room.depthFloor)<65)retrieve(m.i);
  if(m.kind==='findCharm'&&[16,17].includes(zone)&&abs(actor.x-(right-655))<170&&actor.y<80)foundCharm(zone===16?1:2);
  if(m.kind==='wearCharm'&&Number.isInteger(m.index)){
   setCharm(m.index,visit);visit.charmsSent=-1
  }
  if(m.kind==='ring'&&(room.tier===2||zone===11)){
   const site=routes[zone][m.index];
   if(site&&(site.bell||room.tier===2)&&abs(site.x-actor.x)<180&&actor.y<310)chime(site)
  }
  if(m.kind==='reveal'){
   const d=room.doors.find(d=>d.secret&&d.to===m.to&&abs(actor.x-d.x)<165&&abs(actor.y-d.y)<90);
   if(d)discover(d)
  }
  if(m.kind==='travel'){
   const d=room.doors.find(d=>d.to===m.to&&abs(actor.x-d.x)<165&&abs(actor.y-d.y)<90);
   if(d&&availableDoor(d)&&!locked(d)){
    discover(d);prepareTower(d);
    if(d.to===11&&run.history.pursuit==='courier'){run.history.pursuit=null;run.history.missedCourier=true;run.coven=false;publish()}
    if(crossingCost(run.march,visit,road,zone,d.to))travelWatch();
    transfer(id,d.to,zone);discoverRoom(d.to,zone);checkpoint();
   }
  }
  if(m.kind==='cache'&&room.cache&&abs(actor.x-room.cache[0])<150&&abs(actor.y-room.cache[1])<88)openCache(id);
  if(m.kind==='effect'){
   const e=mobs[m.i];if(!e?.hp||abs(actor.x-e.x)>1200||!Number.isFinite(m.duration))return;
   applyEffect(e,m.type,clamp(m.duration,1,2.6),actor.x,Math.sign(e.x-actor.x)||1)
  }
  if(m.kind==='hit'){
   const e=mobs[m.i];
   if(!e?.hp||abs(actor.x-e.x)>1470||!Number.isFinite(m.damage))return;
   remoteTarget=id;
   try{
    wound(e,clamp(m.damage,1,600),m.dir===1?1:-1,clamp(Number(m.lift)||0,0,970),!!m.strong,!!m.airHit,!!m.counter&&abs(actor.x-e.x)<320);
    if(!e.hp)session.send({kind:'kill',elite:e.elite||e.type==='whale'},id)
   }finally{remoteTarget=''}
  }
  if(m.kind==='grab'){
   const i=drops.findIndex(d=>d.uid===m.uid&&abs(actor.x-d.x)<210&&abs(actor.y-(d.y||0))<105);
   if(i>=0&&session.send({kind:'reward',drop:drops[i]},id))drops.splice(i,1)
  }
 })
}
function syncParty(dt){
 if(!session||!connected.size||round<0)return;
 netTime-=dt;if(netTime>0)return;netTime=1/30;
 if(!guest())for(const [id,v] of visits)inSector(v.zone,()=>{
 const initial=v.synced==null,update=v.synced!==serial;
 if(session.send({...(update?{h:run.history,serial,hostLook:run.look}:{}),story:v.arrival||(initial&&lastSpeech&&speaking?lastSpeech.key:null),kind:'world',paused:stopped(),decision:choices.includes(mode)?mode:null,ballot:deciding,...v,shared:v.charmsSent!==charmVersion?{pool:run.charms,slot:v.charm,rows:wearers()}:null,seconds:run.history.seconds,seed:run.seed,march:run.march,coven:run.coven,litFire:run.litFire,paid:run.paid,camp:v.camp??run.camp,seen:run.seen,cleared:run.cleared,chart:!!run.chart,smith:!!run.smith,caches:run.caches,marks:run.marks,mine:rupture,tide:clock,bells:room.tier===2||zone===11?routes[zone].map(b=>max(0,b.until-clock)):null,
  traps:traps.size?[...traps].map(([tile,start])=>[room.traps.indexOf(tile),clock-start]):undefined,
  rows:mobs.map(packMob),loot:drops,bolts:shots.filter(a=>a.e).map(({x,y,d,wave,venom})=>({x,y,d,wave,venom}))},id)){v.charmsSent=charmVersion;v.synced=serial;v.sentRound=v.round;delete v.arrival}});
 const bolts=shots.filter(a=>!a.e).map(({x,y,d,basic,staff,magic,art,hue,angle,rank})=>({x,y,d,basic,staff,magic,art,hue,angle,rank}));
 session.send({kind:'hero',listeningNow:speaking,round,zone,charm:run.charm,badge:book.selected,bars:[p.hp/hp(),p.st/100,p.focus/focusMax()].map(x=>Math.round(x*100)/100),activity:mode==='play'?(p.v?'Moving':speaking?'Speaking':'Watching'):mode==='council'?'Choosing':mode==='chart'?'Map':mode==='won'?'Finished':'Menu',bolts,precision:p.stats[1],player:'host',...packHero(p,run.look)})
}
function companions(){
 for(const [peer,actor] of players){
  const {p:u,look}=actor;
  if(!u?.hp||actor.zone!==zone||room.hatch&&(u.y<0)!==(p.y<0))continue;
  if(!stopped()){actor.x+=(u.x-actor.x)*.55;actor.y+=(u.y-actor.y)*.55}
  const x=actor.x-cam,y=Y-actor.y;if(x< -220||x>W+220)continue;
  c.save();c.translate(x,y);c.scale(u.dir*widths[look.frame]*sizes[look.size],sizes[look.size]);
  drawSoldier(c,actor.atlas,u.swing?{...u,swing:min(u.end,u.swing+min(.055,age-actor.stamp))}:u,look.weapon,age);c.restore();
  if(u.charge>.35)stamp(c,1,hue(look),x+u.dir*14,y-142,90,90,u.dir,age*4);
  text(look.name,x,y-211,17,'#affff9','center');bubble(peer,x,y-237)
 }
}
function targetEnemy(e,dt){
 const visibleLayer=u=>!room.hatch||(u.y<0)===(e.base<0);
 let best=distant||!p.hp||!visibleLayer(p)?Infinity:Math.hypot(e.x-p.x,e.y-p.y),actor;
 for(const [id,other] of players){
  if(other.zone===zone&&other.p?.hp&&visibleLayer(other.p)&&Math.hypot(other.p.x-e.x,other.p.y-e.y)<best){
   best=Math.hypot(other.p.x-e.x,other.p.y-e.y);actor=other.p;remoteTarget=id
  }
 }
 if(!actor)return (!e.hp||best<Infinity||e.crossing||e.overEdge)&&enemy(e,dt);
 const self=p,view=cam,height=pan;
 try{localHero=self;p=actor;cam=p.x-W*.45;pan=p.y<0?p.y:max(0,p.y-218);enemy(e,dt)}
 finally{localHero=null;p=self;cam=view;pan=height;remoteTarget=''}
}

function music(){
 sound.state(mode==='ending'&&memory.fate!=='defeat'?'answer':front(mode)?'lament':mode==='won'&&run.history.end?.fate!=='defeat'?'answer':mode!=='play'?'rest':zone===11&&!won(11)?'boss':['whitewater','below','hollow','anchorfall'][room.tier]);levels()
}

const btn=(id,label,g=false)=>'<button data-id="'+id+'" class="'+(g?'gold':'')+'">'+label+'</button>';
const atCamp=()=>rest&&standingFire()&&run.camp===zone;
const skillPrice=a=>a.skill<0?4:Math.ceil(upgradeCost(a.skill)*.7);
const rankPrice=i=>Math.ceil(upgradeCost(school().levels[i])*.45);
const temper=k=>min(ceiling(k),run.temper[k][run.look[k]]);
const forgePrice=k=>[2+temper(k)*2,5*(temper(k)+1)];
const attackPower=()=>forgedPower();
const mastery=()=>1+.06*max(0,school().skill);
const forgedPower=()=>Math.round((power(run.look.weapon,p.stats)+max(0,temper('weapon'))*5)*mastery());
function smithMenu(){
 const options=['weapon','armor'].map(k=>{
  const n=temper(k),[iron,xp]=forgePrice(k);
  const title=k==='weapon'?arms[run.look.weapon][0]:suits[run.look.armor]+' armor';
  return '<h2>'+title+' · '+gradeText(n)+'</h2><p>'+(k==='weapon'?forgedPower()+' power · +5 base per rank':max(0,n)*6+'% resistance · +6% per rank')+'</p>'+
  (n>=ceiling(k)?'At limit · '+(k==='weapon'?statNames[arms[run.look.weapon][2]]:['Speed','Vitality','Average grade'][run.look.armor])+' must exceed equipment by one grade.':btn('smith-'+k,'Temper · '+iron+' iron · '+xp+' renown',run.iron>=iron&&p.xp>=xp))
 }).join('');
 return options+'<br>'+btn('stats','Shelter')
}
const metrics=rows=>'<div class="metrics">'+rows.map(([name,v])=>'<div>'+name+'<b>'+v+'</b></div>').join('')+'</div>';
const split=(a,b)=>'<div class="split"><article>'+a+'</article><article>'+b+'</article></div>';
const train=(id,label,price)=>p.xp>=price?btn(id,label+' · '+price,true):'<button disabled>'+label+' · Need '+(price-p.xp)+' more</button>';
function sheet(){
 const w=run.look.weapon;
 const info=metrics([['HP',p.hp+' / '+hp()],['Stamina',Math.floor(p.st)+' / 100'],['Mana',Math.floor(p.focus)+' / '+focusMax()],['Attack',attackPower()],['Defense',max(0,temper('armor'))*6+'%'],['Critical',p.stats[1]*7+'%']]);
 const rank=(label,k,title)=>'<div class="record"><strong>'+gradeText(k)+'</strong><div>'+label+'<b>'+title+'</b></div></div>';
 const detail=rank('Fighting style',school().skill,schools[run.look.kit][0])+rank('Weapon',temper('weapon'),arms[w][0])+rank('Armor',temper('armor'),suits[run.look.armor]+' armor');
 const rows=statNames.map((s,i)=>'<div class="record"><strong>'+grades[p.stats[i]]+'</strong><div><b>'+s+'</b>'+['Melee power','Staff, crossbow & crits','Mana & art power','Guard & plate health','Dash & light health'][i]+'</div>'+(cost(i)===Infinity?'Max':atCamp()?train('stat'+i,'Raise',cost(i)):cost(i)+' ◆')+'</div>').join('');
 return split('<h2>Combat profile</h2>'+info+detail+'<p>'+statNames[arms[w][2]]+' '+gradeText(support('weapon'))+' allows '+gradeText(ceiling('weapon'))+' weapon and style. '+['Speed','Vitality','Average grade'][run.look.armor]+' '+gradeText(support('armor'))+' allows '+gradeText(ceiling('armor'))+' armor.</p><p>'+technique(run.look)+'</p><p>March fatigue · +'+weariness()+'% stamina costs. Each region adds 5%, Crownwatch adds 5%, clearing a side passage adds 3% and risking the lens adds 4%.</p>','<h2>Training &nbsp; / &nbsp; '+p.xp+' renown</h2>'+rows+'<p>'+(atCamp()?'Spend renown to raise a grade.':'Train at a shelter. ◆ shows the cost in renown.')+'</p>')
}
function loadout(){
 const w=run.look.weapon,stat=arms[w][2];
 const list=(ids,prefix,names,active)=>'<div class="inventory">'+ids.map(j=>btn(prefix+j,names[j],j===active)).join('')+'</div>';
 if(!kitPage){
  const j=run.look.armor,idx=inspectingArmor?j+6:w;
  const lore=['Rotian line soldiers wore this narrow blade on long marches across the sea.','Steibach guards use its weight to split a shield wall.','Draegath scouts carry this hooked knife to cut frozen rigging.','Valcori cantors sight along the crystal to guide bolts through fog.','Hornbach outriders built a short stock for shooting from the saddle.','','Stitched hides keep the wind out without slowing a scout.','Overlapping steel plates protect the Kingdom’s front rank.','The choir embroiders a vow into every fold.'];
  const title=inspectingArmor?['Scout leathers','Watch plate','Choir robes'][j]:arms[w][0];
  const illustration='<div class="specimen" role="img" aria-label="'+title+'" style="background-position:'+idx%3*50+'% '+Math.floor(idx/3)*50+'%"></div>';
  const report=inspectingArmor?metrics([['Max HP',hp()],['Resistance',max(0,temper('armor'))*6+'%'],['Scales with',['Speed','Vitality','Grade'][j]]])+'<p>'+['14 HP per Speed grade.','14 HP per Vitality grade.','+30 maximum focus. Every stat point adds 2 HP.'][j]+'</p>':metrics([['Attack',attackPower()],['Stamina',strain(arms[w][4])],['Reach',arms[w][6]]])+'<p>'+statNames[stat]+' powers strikes and training. '+combo[w].length+' basic hits or '+chargedCombo[w].length+' charged. '+arms[w][7]+'</p>';
  return split('<div class="fitting"><canvas id="fitted" width="640" height="436" aria-label="Equipped hero"></canvas>'+btn('style','Equipment colors',true)+'</div><h2>Weapons</h2>'+list(run.weapons,'arm',arms.map(r=>r[0]),w)+'<h2>Armor</h2>'+list(run.armors,'suit',suits,run.look.armor),'<h2>Equipped · Grade '+gradeText(temper(inspectingArmor?'armor':'weapon'))+'</h2>'+illustration+'<h3>'+title+'</h3><p>'+lore[idx]+'</p><div class="report">'+report+'</div>')
 }
 if(kitPage===2)return healingPage();
 return artsPage()
}
let creatorView;
function panel(id){
 if(mode==='ending')playback.stop();
 if(id==='ending'&&run.history.end)voices.reset();
 if(slice&&['wake','title'].includes(id))id='practice';
 if(guest()&&hostFrozen&&choices.includes(mode)&&id==='play'&&!run.history.end)return;
 if(id==='play'&&!slotted().includes(school().selected))school().selected=slotted()[0]??0;
 if(id==='create'&&creatorView){
  const v=creatorView;creatorView=null;
  scene.replaceChildren(v.root);scene.className=v.style;scene.onclick=v.handler;
  v.scroll.scrollTop=v.top;mode='create';canvas.hidden=false;music();return
 }
 if(id==='settings'&&mode==='create'){
  const scroll=scene.querySelector('.scroll');
  creatorView={root:$('#forge'),handler:scene.onclick,style:scene.className,scroll,top:scroll.scrollTop};
  scene.onclick=handleMenu
 }
 if(id==='play'&&run.history.end)id='won';
 if(id==='settings'&&!['settings','manual','bindings'].includes(mode))returnTo=mode==='create'?'create':mode==='pause'?'pause':'title';
 if(['title','wake'].includes(id)){exitBell=null;restCount=null}
 if(id==='play'&&restCount!==null){
  announceMarch(restCount,run.march.left);restCount=null;stageTitle=0
 }
 if(id==='title'||id==='dead')voices.reset();
 voices.active(!!session||speaking||['play','won','council'].includes(id));if(id!=='play')openChat(false);
 canvas.hidden=front(id);scene.className=front(id)?(['title','wake'].includes(id)?'cover':'front'):'';
 mode=id;clear();menu.hidden=touch.hidden=id!=='play';$('[data-k="h"]').hidden=run.charm!==0;scene.hidden=id==='play';music();
 if(id==='play')return;
 const opts=(mobile.matches?btn('wide','Full screen'):'')+'<h2>Graphics detail</h2>'+btn('high',low?'High':'✓ High',!low)+btn('low',low?'✓ Low':'Low',low)+'<p>'+(low?'Low · Reduced resolution, snow and effects for slower devices.':'High · Sharper artwork, fuller snowfall and combat effects.')+'</p>'+btn('show','FPS '+(show?'on':'off'))+'<h2>Sound</h2>'+btn('mute',mute?'Unmute':'Mute');
 const help=(mobile.matches?'<p>Slide the left pad to run. Slide down to drop through a ledge or hold down and strike in midair to plunge. Hold Strike to charge and release to attack. Hold Guard to block. Tap Art to cast, or Cycle to switch learned arts. The gold button beside your right thumb interacts with nearby objects.</p>':'<p>'+keys.guide()+'</p><p>Hold '+esc(keys.label('s'))+' and strike in midair to plunge. Hold Strike for a charged attack. Mouse shortcuts · Left strike, right guard, middle art, wheel cycle. Esc opens the menu.</p>')+'<p>A basic combo ends after three greatsword, four staff, five crossbow, six sword or seven dirk strikes. Charged attacks have a separate, shorter combo.</p><p>A plunge hits on the way down and bursts on landing. Each enemy takes one hit. Side strikes and projectiles can interrupt you. Other air attacks carry your momentum. Holding down after starting an air attack suspends you at a focus cost. A launcher lets you jump after a target on impact.</p><p>Hold jump at a pennant or crystal spring for an assisted leap.</p>';
 const back=btn('play','Return to ice',true);
 let head='Winter Crossing',tag='Isekai Hell   ◆   Kingdom',body='';
 if(id==='title'||id==='wake'){
  const buttons=id==='wake'?btn('title','Press start',true):
   btn('start','Start game',true)+((save.run||save.visitor)?btn('resume','Continue'):'<button disabled>Continue</button>')+btn('coop','Co-op')+btn('book','Distinctions')+(book.cards.length?btn('endings','Endings'):'')+btn('board','Leaderboard')+btn('settings','Settings');
  scene.innerHTML='<section><small>Isekai Hell</small><h1>Winter<span>Crossing</span></h1><h2>The Hag’s Invasion</h2><nav>'+buttons+'</nav></section>';return
 }
 if(id==='replaceGuest'){head='New companion';body='<p>This replaces your saved companion and their solo progress when you join.</p>'+btn('visitor','Keep companion',true)+btn('confirmGuest','Replace companion')}
 if(id==='characters'){
  head='Continue';tag='Select a soldier';
  for(const k of ['run','visitor'])if(save[k]){
   const label=document.createElement('span'),w=save[k].world;
   label.textContent=w.look.name+' · '+schools[w.look.kit][0]+' · '+rooms[w.home].name;
   body+=btn('solo-'+k,label.innerHTML)
  }
  body+=btn('title','Back')
 }
 if(id==='visitor'){
  head='Join party';tag='Co-op   /   Choose a soldier';
  body='<p>Keep your loot, training and renown. Your own journey stays where you left it.</p>';
  for(const slot of ['run','visitor'])if(save[slot]){
   const name=document.createElement('span');name.textContent=save[slot].world.look.name;
   body+=btn('use-'+slot,(slot==='run'?'Continue · ':'Companion · ')+name.innerHTML)
  }
  body+=btn('guest-new','Create companion',true)+btn('title','Cancel')
 }
 if(id==='retryJoin'){
  head='Connection failed';tag='Co-op · Direct connection';
  body='<p>Your browser could not establish a direct connection to the host. Retry with this character or try a different network. The host can keep playing.</p>'+btn('retryJoinNow','Retry connection',true)+btn('title','Title')
 }
 if(id==='coop'){head='Co-op';tag='The Winter Watch';body=lobby()}
 if(id==='settings'){
  head='Settings';body=btn('manual','How to play')+btn('bindings','Key bindings')+'<h2>Combat</h2>'+btn('killStamina','Stamina on kill · '+(save.killStamina?'On':'Off'),!!save.killStamina)+'<p>Recover 20 stamina when you land the killing blow. Applies to your hero only.</p>'+opts+Object.entries(mix).map(([name,v])=>'<label class="mix">'+name+'<input type="range" min="0" max="100" data-volume="'+name+'" value="'+v+'"><output>'+v+'%</output></label>').join('')+'<details><summary>Controls</summary>'+help+'</details><br>'+btn(returnTo,returnTo==='create'?'Back to character':'Back',true)
 }
 if(id==='bindings'){
  head='Key bindings';tag='Keyboard · This device';
  body='<p>Select a key, then press its replacement. Occupied keys swap. Esc cancels.</p><div id="bindings"></div>'+btn('defaultsKeys','Restore defaults')+btn('settings','Back to settings',true)
 }
 if(id==='manual'){
  head='How to play';tag='Winter Crossing   ◆   Reference';
  body=btn('settings','Back to settings',true)+'<details><summary>Controls</summary>'+help+'</details>'+glossary+rules
 }
 if(id==='pause'){
  head=session?'Party menu':'Pause';body='<div class="inventory">'+back+(session?btn('roster','Party status'):'')+(guest()?btn('leave','Leave party'):btn('coop',session?'Party invite':'Co-op'))+btn('stats','Character info')+btn('book','Distinctions')+(run.chart?btn('chart','Map'):'')+btn('settings','Settings')+btn('title','Leave to title')+'</div>'
 }
 if(id==='chart'&&!run.chart)return panel('pause');
 if(id==='chart'){
  tag='The Winter Watch   ◆   '+run.cleared.length+' / '+active.length+' cleared';head='Map';
  body=captainMap(run,zone,locked,mapParty())+vaultNotes()+marchReport(run.march,rooms)+intelligence(run)+report()+fieldNotes()+'<div class="actions">'+back+(run.litFire.includes(11)?btn('won','Daybreak'):'')+'</div>';
 }
 if(id==='smith'&&atCamp()&&smithHere()){
  head='Forge';tag=run.iron+' salvage iron   ◆   '+p.xp+' renown';body=smithMenu()
 }
 if(id==='stats'||id==='kit'){
  head=atCamp()?'Shelter':'Character info';tag=p.xp+' renown   ◆   '+schools[run.look.kit][0];
  const tabs='<nav>'+btn('stats','Attributes',id==='stats')+['Equipment','Weapon arts','Healing'].map((name,i)=>btn('page'+i,name,id==='kit'&&i===kitPage)).join('')+'</nav>';
  body=tabs+(id==='stats'?(atCamp()?'<p>'+stock(run.march,zone)+' / 3 rests left · '+(smithHere()?'Forge open':!stock(run.march,zone)?'Training only. The smith has moved on.':'')+'</p>':'')+sheet()+(!slice?marchReport(run.march,rooms):'')+'<p>Vanguards · '+['Reach','Glass','Choir','Anchorfall'].map((name,i)=>((run.history.fronts||[]).includes(i)?'✓ ':'○ ')+name).join(' · ')+'<br>Scored orders · '+(questCredits())+'/5 · Pace target '+(road.length*2+10)+' min<br>'+((guest()?hostLook:run.look)?.lastStand?'Last Stand · If the host or solo hero falls fighting the commander, the run ends.':'Standard · Shelter retries enabled.')+'</p><p>Standing · '+fame[reach(p.xp)]+' · '+p.xp+' held<br>Carry 20 for the rolls or 60 for a proclamation. The balance locks when the commander engages.</p>'+btn('book','Distinctions'):loadout())+'<div class="actions">'+back+(atCamp()&&smithHere()?btn('smith','Forge · '+run.iron+' iron'):'')+(run.chart?btn('chart','Map'):'')+'</div>'
 }
 if(id==='restart'){head='New crossing';body='<p>Starting again will replace your shelter save on this device.</p>'+btn('new','Start over')+btn('title','Keep save',true)}
 if(id==='dead'){head='Fallen';tag='The last watch';body='<p>Your unspent renown was lost on the ice. Training endures.</p>'+btn('retry',run.march.rally?.zone===run.home?'Regroup':'Rise at shelter',true)+btn('title','Title')}
 if(id==='won'){head='Daybreak';tag='The warning reached the shore';body='<p>The Horde kept marching across the ice. On the second continent, the Kingdom’s soldiers were already taking their places on the wall.</p><h2>'+Math.floor(clock/60)+'m '+Math.floor(clock%60)+'s · '+hitCount+' hits · '+p.xp+' renown</h2><p>Your training and renown are saved at the far shelter.</p>'+btn('play','Explore',true)+btn('title','Title')}
 if(slice){
  const trial=rooms[slice];
  const links=btn('switchTrial',slice===29?'Try Gallows Rise':'Try Splinter Strait')+btn('fullGame','Main game');
  if(id==='practice'){
   head=trial.name;tag=trial.biome+'  ◆  Practice';
   body='<p>Recover the case on the far side. '+(slice===29?'Hold jump to clear the gaps. The water kills.':'Jump off the lifts before they sink into the clouds.')+' Stamina costs +'+trial.tier*5+'%. Your save is untouched.</p><div class="inventory">'+schools.map(([name],kit)=>btn('test'+kit,name)).join('')+'</div><p>'+links+'</p>'
  }
  if(id==='pause')body=back+btn('stats','Character info')+btn('settings','Settings')+btn('practice','Change class')+links;
  if(id==='dead'||id==='trialDone'){
   tag=trial.name+' · '+elapsed(clock);head=id==='dead'?'Fallen':'Case recovered';
   body='<p>'+run.history.kills+' foes defeated · '+weariness()+'% extra stamina cost</p>'+btn('test'+run.look.kit,'Run again',true)+btn('practice','Change class')+links
  }
 }
 if(id==='anchor'){
  const d=guest()?{to:deciding}:doorway();
  if(!d)return panel('play');
  const plan=towerPlan(run);
  head='Break the anchor?';tag=rooms[d.to].name+'  /  Return gate';
  body='<p>Shattering this gate cuts off the return route for everyone. Your company will regroup here after death until the next rest. Unfinished orders behind you may be lost.</p><p>New patrols lose '+min(24,plan.relief+4)+'% health in total. The tower defence shortens by up to two seconds per anchor.</p>'+(guest()?btn('adviseCut','Vote to break')+btn('adviseKeep','Vote to keep'):btn('sever','Break forever')+'<small id="votes0"></small>'+(!locked(d)&&availableDoor(d)?btn('backtrack','Travel back'):'')+back+'<small id="votes1"></small>')
 }
 const extra=extraPanel(id);
 if(extra)[head,tag,body]=extra;
 scene.classList.add('console','ui-'+id);if(id==='stats'&&age-restWave<.08)scene.classList.add('resting');
 scene.innerHTML='<section><small>'+tag+'</small><h1>'+head+'</h1>'+(session&&round>=0?'<span class="live">● Party live</span>':'')+body+'</section>';scene.scrollTop=0;if(id==='coop')lobbyStatus(lobbyNote);
 if(id==='bindings')keys.mount($('#bindings'));
 if(id==='ending'){
  const atlas={...art};wardrobe(atlas)(memory.look);
  $('#memoryArt').getContext('2d').drawImage(dialogueArt(atlas)(memory.look.form,memory.look),0,0)
 }
 if(id==='card')cardPreview();
 if(id==='board'&&leaders?.[position])cardPreview(leaders[position].card,true);
 if($('#fitted')){
  const ctx=$('#fitted').getContext('2d');ctx.translate(273,405);ctx.scale(1.61,1.61);
  preview(ctx,{ground:true,dir:1,v:0,phase:0,swing:0,charge:0},run.look.frame,run.look.weapon,run.look.size)
 }
 if($('#artPreview'))$('#artPreview').getContext('2d').drawImage(tile(run.look.weapon*5+school().selected,hue(run.look)),0,0);
 if(['chart','kit','stats','pause'].includes(id))scene.insertAdjacentHTML('beforeend','<button aria-label="Resume" class="exit" data-id="play">×</button>');
}
function checkpoint(){
 if(slice)return;
 if(guest()){
  if(round<0||!guestBase)return;
  const local=structuredClone(guestBase);
  for(const k of ['look','weapons','armors','discipline','temper','iron'])local.world[k]=structuredClone(run[k]);
  if(local.world.history)local.world.history.earned=max(local.world.history.earned,p.xp);
  local.stats=[...p.stats];local.xp=p.xp;save[guestSlot]=local
 }else{
  const loan=role==='host'&&!run.charms.includes(0);
  save[activeSlot]=structuredClone({hp:p.hp,heal:loan?0:p.hp?p.heal:cap(),stats:p.stats,xp:p.xp,world:loan?{...run,charm:soloCharm()}:run,clock,hits:hitCount})
 }
 persist()
}
addEventListener('pagehide',e=>{
 if(!session)return;
 if(e.persisted){if(guest())checkpoint();return}
 leaveParty()
});
scene.addEventListener('input',e=>{
 const k=e.target.dataset.volume;
 if(k&&Object.hasOwn(mix,k)){
  mix[k]=+e.target.value;e.target.nextElementSibling.textContent=mix[k]+'%';levels();persist()
 }
});
let lastHover=0;
function menuTone(e){
 const b=e.target.closest('button:enabled,[role=button]');
 if(!b||e.pointerType==='touch'||b.contains(e.relatedTarget)||performance.now()-lastHover<45)return;
 if(e.type==='focusin'&&!b.matches(':focus-visible'))return;
 lastHover=performance.now();sound.play('hover')
}
scene.addEventListener('pointerover',menuTone);
scene.addEventListener('focusin',menuTone);
// Capture before the activated panel is replaced. Gameplay controls have their own cues.
document.addEventListener('click',e=>{
 if(e.target.closest('[data-k],button:disabled,[aria-disabled="true"]'))return;
 if(!(mode==='wake'&&scene.contains(e.target))&&!e.target.closest('button,[role=button],summary,[data-id],[data-do],input[type=checkbox],input[type=radio]'))return;
 if(mode==='wake'||slice)sound.start();
 sound.play('confirm')
},true);
scene.onclick=handleMenu;
function handleMenu(e){
 if(mode==='wake'){sound.start();if(invite)panel('visitor');else panel('title');return}
 const a=e.target.closest('[data-id]')?.dataset.id;if(!a)return;sound.start();
 if(slice){
  if(a==='fullGame'){location.assign('./');return}
  if(a==='switchTrial'){location.assign('?trial='+(slice===29?'sky':'ice'));return}
  if(/^test[0-5]$/.test(a)){practice(+a[4]);return}
 }
 if(a==='killStamina'){save.killStamina=!save.killStamina;persist();panel('settings');return}
 if(a==='defaultsKeys'){keys.reset($('#bindings'));return}
 if(a==='wide'){fillPhone();return}
 if(mode==='anchor'&&guest()&&a.startsWith('advise')){session.send({kind:'vote',id:'anchor',n:a==='adviseCut'?0:1,round});return}
 if(mode==='anchor'&&['sever','backtrack'].includes(a)){
  const d=doorway();
  if(d&&canSever(d)){
   if(a==='backtrack'){if(!locked(d)&&availableDoor(d))travelDoor(d)}
   else sever(d)
  }
  panel('play');return
 }
 if(extraAction(a))return;
 if(a==='resume'){
  if(save.visitor&&save.run){panel('characters');return}
  activeSlot=save.run?'run':'visitor'
 }
 if(mode==='characters'&&['solo-run','solo-visitor'].includes(a)){
  activeSlot=a.slice(5);init(true);panel('play');return
 }
 if(a==='coop'){lobbyBack=mode;lobbyNote=session?'Connected · '+connected.size:''}
 if(a==='title')leaveParty()
 if(a==='host'){
  if(lobbyBack==='pause'||save.run||save.visitor){
   if(lobbyBack!=='pause'){activeSlot=save.run?'run':'visitor';init(true)}
   if(run.history.end){panel('won');return}
   startParty('host',makeKey())
  }else{pending='host';mode='create';scene.className='';canvas.hidden=false;forge=muster(scene,applyLook,fresh(),false,p.stats)}
  return
 }
 if(a==='retryJoinNow'){startParty('guest',invite,true);return}
 if(a==='join'){
  const id=roomFromLink($('#invite').value.trim());
  if(id){invite=id;panel('visitor')}else lobbyStatus('Paste a Winter Crossing invite link.');return
 }
 if(mode==='visitor'&&a.startsWith('use-')){
  guestSlot=a.slice(4);guestBase=structuredClone(save[guestSlot]);startParty('guest',invite);return
 }
 if(a==='guest-new'&&save.visitor){panel('replaceGuest');return}
 if(a==='guest-new'||a==='confirmGuest'){
  pending='guest';mode='create';scene.className='';canvas.hidden=false;forge=muster(scene,applyLook,fresh(),false,p.stats);return
 }
 if(a==='copy'){
  const input=$('#invite');input.select();
  navigator.clipboard?.writeText(input.value).then(()=>lobbyStatus('Invite copied')).catch(()=>input.select());return
 }
 if(a==='leave'){
  const back=guest()?'title':'play';leaveParty();if(back==='title')init();panel(back);return
 }
 if(['low','high','show','mute'].includes(a)){if(a==='low'||a==='high'){low=a==='low';resize()}if(a==='show')show=!show;if(a==='mute')mute=!mute;persist();panel(mode);return}
 if(['stats','kit'].includes(mode)&&/^page[012]$/.test(a)){kitPage=+a.at(-1);panel('kit');return}
 if(a==='kit')kitPage=0;
 if(a==='style'&&(mode!=='kit'||kitPage!==0))return;
 if(mode==='smith'&&smithHere()&&atCamp()&&['smith-armor','smith-weapon'].includes(a)){
  const k=a.slice(6),[iron,xp]=forgePrice(k);
  if(temper(k)<ceiling(k)&&run.iron>=iron&&p.xp>=xp){
   run.iron-=iron;spend(xp);run.temper[k][run.look[k]]++;sfx('block');checkpoint()
  }
  panel('smith');return
 }
 if(mode==='kit'&&kitPage===2&&(a==='unequipCharm'||/^charm[012]$/.test(a))){
  const index=a==='unequipCharm'?-1:+a.at(-1);
  if(guest())session.send({kind:'wearCharm',round,index});
  else{setCharm(index);checkpoint()}
  return
 }
 if(mode==='kit'&&/^(arm|suit|art|rank|learn|raise)/.test(a)){
  const i=Number(a.match(/\d+$/)?.[0]),w=run.look.weapon,s=school(),j=s.selected;
  const old=hp(),scroll=scene.scrollTop;
  if(a.startsWith('arm')&&run.weapons.includes(i)){
   inspectingArmor=false;
   run.look.weapon=i;p.swing=p.step=p.delay=0;p.dive=p.charged=p.airStrike=false
  }
  if(a.startsWith('suit')&&run.armors.includes(i)){inspectingArmor=true;run.look.armor=i}

  if(a.startsWith('art')&&i<=s.skill)s.selected=i;
  if(a.startsWith('rank')&&i<=s.levels[j])slotArt(j,i);
  if(a==='learn'&&atCamp()&&s.skill<4&&p.stats[arms[w][2]]>=s.skill+2&&p.xp>=skillPrice(s)){
   spend(skillPrice(s));s.selected=++s.skill;s.levels.push(0);s.use.push(0);slotArt(s.selected,0);sfx('save')
  }
  if(a==='raise'&&atCamp()&&s.levels[j]<s.skill&&p.xp>=rankPrice(j)){
   spend(rankPrice(j));slotArt(j,++s.levels[j]);sfx('save')
  }
  if(old!==hp())p.hp=min(p.hp,hp());
  p.focus=min(p.focus,focusMax());
  applyLook(run.look);if(atCamp()||guest())checkpoint();
  panel('kit');scene.scrollTop=scroll;return
 }
 if(a.startsWith('stat')&&a!=='stats'){let i=+a.slice(-1);if(atCamp()&&p.xp>=cost(i)){spend(cost(i));let h=hp();p.stats[i]++;p.focus=focusMax();p.hp=min(hp(),p.hp+hp()-h);sfx('save');if(rest)checkpoint()}panel('stats');return}
 if(a==='start'&&save.run){panel('restart');return}
 if(['start','new','style'].includes(a)){
  clear();scene.className='';canvas.hidden=false;mode=a==='style'?'edit':'create';
  forge=muster(scene,applyLook,a==='style'?run.look:fresh(),a==='style',p.stats);return
 }
 if(a==='cancel'||a==='deploy'){
  const draft=forge.draft;forge.close();forge=null;
  if(a==='cancel'){if(pending==='guest'){pending='';panel('visitor');return}pending='';applyLook(run.look);panel(mode==='edit'?'kit':'title');return}
  if(mode==='edit'){
   for(const key of ['Scarf','Coat','Armor','Trim'])run.look.colors[key]=draft.colors[key];
   run.look.aura=draft.aura;
   // Only dyes persist here. Preserve the last shelter, HP and story state.
   const saved=save[guest()?guestSlot:activeSlot]?.world.look;
   if(saved){saved.colors={...run.look.colors};saved.aura=draft.aura;persist()}
   applyLook(run.look);panel('kit');return
  }
  if(pending==='guest'){pending='';guestSlot='visitor';guestBase=null;guestLook=draft;startParty('guest',invite);return}
  activeSlot='run';init(false,draft);checkpoint();
  if(pending==='host'){pending='';startParty('host',makeKey());speech('opening')}
  else{panel('play');speech('opening')}return
 }
 if(a==='retry'&&session){returnToCamp();return}
 if(['resume','retry'].includes(a)){init(true);checkpoint();panel('play');if(a==='retry')call('rise');return}
 if(a==='title')init();panel(a);
};
menu.onclick=()=>panel('pause');
function down(k){
 if(stopped()||mode!=='play'||held.has(k))return;
 held.add(k);press.add(k);
 if(k==='j'){
  p.charge=0;p.downStrike=held.has('s')&&!p.ground;
  // Down + strike is uncharged. Commit on press, including a held touch.
  if(p.downStrike){queued=.55;p.heavy=false}
 }
}
function up(k){
 if(k==='j'&&held.has(k)&&!p.downStrike){
  queued=.55;p.downStrike=held.has('s')&&!p.ground;
  p.heavy=!p.downStrike&&(!!p.reversal||p.charge>=.4);p.charge=0
 }
 held.delete(k)
}
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();if(e.repeat)return;
 if(mode==='bindings'&&keys.capture(e,$('#bindings')))return;
 if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey&&k!=='control'&&!keys.owner('control'))return;
 const bound=mode==='play'||mode==='chart'?keys.press(e):null;
 if(mode==='wake'&&(k==='enter'||k===' ')){e.preventDefault();scene.click();return}
 if(bound==='t'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&session&&connected.size&&mode==='play'){e.preventDefault();openChat(true);return}
 if(mode==='ending'&&k==='escape'){panel(endingBack);return}
 if((mode==='board'||mode==='endings')&&k==='escape'){panel('title');return}
 if(k==='escape'&&['council','lens','lever','book','card','roster'].includes(mode)){panel(mode==='book'?bookBack:mode==='card'?cardBack:'play');return}
 if(k==='escape'&&['manual','bindings'].includes(mode)){panel('settings');return}
 if(k==='escape'&&mode==='settings'){panel(returnTo);return}
 if(forge&&mode!=='bindings'){if(k==='escape')$('[data-id=cancel]').click();return}
 if(k==='escape'){if(['play','pause','stats','kit','chart'].includes(mode))panel(mode==='play'?'pause':'play');return}
 if(bound==='m'&&mode==='chart'){panel('play');return}
 if(mode==='play'&&bound){
  e.preventDefault();
  if(bound==='m'){if(run.chart)panel('chart')}
  else if(bound==='i')panel('stats');
  else if(bound!=='t')down(bound)
 }
 else if(k==='enter'&&mode==='title'&&document.activeElement.tagName!=='BUTTON')$('[data-id=start]').click();
});
addEventListener('keyup',e=>{const action=keys.release(e);if(action)up(action)});
addEventListener('contextmenu',e=>e.preventDefault());
canvas.onwheel=e=>{if(mode==='play'){e.preventDefault();cycle(Math.sign(e.deltaY))}};
const controls=setupTouch(touch,canvas,down,up,k=>{
 held.delete(k);press.delete(k);if(k==='j')p.charge=0
},()=>{if(run.chart&&mode==='play')panel('chart')});
addEventListener('blur',()=>{if(mode==='play'){if(session)clear();else panel('pause')}});
function say(s){notice=s;noticeTime=2}
function emit(f){
 fx.push(f);
 if(session&&!distant&&!remoteTarget)session.send({kind:'visual',zone,round,list:[f]})
}
function burst(id,x,y,size,d=1,life=.25){emit({id,x,y,size,d,t:life,life})}
function spark(x,y,size,color=hue(run.look),life=.19){
 emit({id:2,spark:true,hue:color,x,y,d:1,size,t:life,life})
}
function ribbon(f,q){
 const w=f.arc;
 const tone=light(f.hue).css;
 const [ratio,angle,width]=[[.46,-.24,12],[.92,.42,27],[.17,-.47,7],[.84,.25,9],[.14,0,5]][w];
 c.save();c.translate(f.x-cam,f.y);c.scale(f.d,f.reverse?-1:1);c.rotate(f.rise?-1.12:angle);
 const r=f.size*(.82+.19*q),end=.88+q*1.42,start=-1.65+q*2.2;
 c.scale(1,ratio);
 if(!low){c.shadowColor=tone;c.shadowBlur=10}
 for(let i=0;i<(w===2||w===4?3:2);i++){
  const size=r-i*(w===2?12:5),thick=width*(1-q)*(i?.34:1)*(f.heavy?1.35:1);
  c.beginPath();c.arc(0,0,size,start,end);
  for(let j=32;j>=0;j--){
   const a=start+(end-start)*j/32,b=size-thick*Math.sin(Math.PI*j/32);
   c.lineTo(b*Math.cos(a),b*Math.sin(a))
  }
  c.fillStyle=i?'#edfaff':tone;c.fill()
 }
 c.restore()
}
function impact(x,y,power,weapon=false){if(distant)return;if(!weapon)burst(2,x,y,power?200:115);else if(!remoteTarget)spark(x,y,power?165:101);shake=max(shake,power?10:4);freeze=power?.075:.04;sfx('hit',0,power)}

const shielding=e=>e.type==='shell'&&e.hp>0&&!(e.broken>0)&&e.stun<=0&&(!e.t||e.t<e.wind*.72);
// Indices 0–4 are weapons, 5–7 are armor. Salvage iron is universal salvage.
const spoils={cutpurse:[2,5],springheel:[2,4],fiend:[0,5],witch:[3,7],hound:[2,5],bat:[4],shell:[1,6],whale:[1,6],coven:[3,7]};
function killReward(elite){
 if(!p.hp)return;
 if(save.killStamina)p.st=min(100,p.st+20);
 if(run.charm===1)restore(elite?24:14)
}
function wound(e,dmg,dir,lift=0,strong=false,airHit=false,counter=false,terrain=false){
 if(guest()){
  session.send({kind:'hit',round,i:mobs.indexOf(e),damage:dmg,dir,lift,strong,airHit,counter});
  spark(e.x,Y-e.y-90,117);return strong||!shielding(e)||dir===e.dir
 }
 if(e.hp<=0||e.morph>0)return;
 if(terrain){e.dodge=0;e.recover=1.55;e.broken=1.25;e.block=0}
 else if(e.type==='springheel'){
  if(counter){e.dodge=0;e.recover=1.55}
  else if(e.dodge>0)return false;
  else if(!(e.recover>0)&&!(e.stun>0)&&!e.t&&!e.burn){
   e.dodge=.235;e.recover=1.55;e.cd=.14;e.moving=true;
   e.v=dir*(e.deck&&dir*(e.x-e.left)>20?-980:980);
   spark(e.x,Y-e.y-66,82,'cab9ff');return false
  }
 }
 if(e.type==='whale')bossAttempt();
 e.engaged=true;
 const boss=e.type==='whale',crit=!terrain&&Math.random()<(remoteTarget?(players.get(remoteTarget)?.precision||0):p.stats[1])*.07;
 if(!terrain&&shielding(e)&&dir!==e.dir){
  if(!strong){
   if(!remoteTarget)p.step=p.delay=p.finish=chain=queued=0;e.block=.38;freeze=.055;sfx('block');
   burst(2,e.x+e.dir*72,Y-e.y-105,117);
   if(!remoteTarget&&abs(e.x-p.x)<260){p.v=-dir*240;p.hurt=.17;p.swing=0}
   return false
  }
  e.broken=1.65;sfx('shatter');
 }
 // Catching an airborne enemy before it lands rewards juggling and hunting fliers.
 if(!boss&&airHit&&e.y>85){dmg*=1.48;lift=max(lift,265)}
 const resistance=(1+danger(run.march)*.105)*(role==='host'?1+min(4,connected.size)*(boss?.74:.55):1);
 e.hp=max(0,e.hp-Math.max(1,Math.round(dmg/resistance*(e.mark>0?1.35:1)*(crit?1.55:1))));e.flash=.1;
 if(boss&&fractured()&&e.hp&&e.hp<=e.max*.18&&!e.warned){e.warned=true;tellParty('Tower lens exposed · west of the commander')}
 if(e.coven&&!e.rage&&e.hp<=e.max/2){
  Object.assign(e,{hp:Math.ceil(e.max/2),rage:true,morph:1.15,t:0,cd:.05,v:0,wind:0,done:false});
  shots=shots.filter(a=>a.e!==e);if(!distant){shake=14;sfx('shatter')}
 }
 if(!boss&&(!e.elite||strong||lift||e.turn===0)){e.v=dir*(lift?195:strong?510:190);e.stun=lift?.54:strong?.46:.23;e.vy=max(lift,e.vy);e.t=0}
 if(counter&&e.type==='springheel'){e.stun=1.12;e.t=0;e.v=-e.dir*395}
 if(!remoteTarget&&crit&&run.look.kit===4)p.focus=min(focusMax(),p.focus+8);
 if(!terrain){chain++;hitCount++;fade=1.65}
 if(!terrain||!distant&&sameLayer(e)&&abs(e.x-p.x)<690)impact(e.x-dir*(boss?88:20),Y-e.y-(boss?131:87),strong||crit,true);
 if(!e.hp){
  if(!terrain&&!remoteTarget&&!distant)killReward(e.elite||boss);
  if(e.reinforcement){if(!distant)sfx('shatter');return true}
  casualty(e);
  const value=killRenown(boss?'C':e.elite?'D':['witch','shell'].includes(e.type)?'E':'F');
  renown(value);
  const gearDrop=boss||Math.random()<(e.elite?.26:.085);
  if(gearDrop||value>=3||Math.random()<.13){
   const pool=spoils[e.coven?'coven':e.type],piece=pool[Math.floor(Math.random()*pool.length)];
   const at=room.trial&&e.x>westIce&&e.x<eastIce?(e.x<(westIce+eastIce)/2?westIce-120:eastIce+120):e.dropBank??e.x;
   drops.push({uid:++dropId,x:at,y:room.trial?0:e.base||0,item:gearDrop?(piece<5?16:17):0,type:gearDrop?(piece<5?'weapons':'armors'):null,index:piece%5})
  }
  if(!room.chase&&(room.hunt&&e.vanguard||zone===11&&boss)&&!won(zone))resolve();
  if(!distant)sfx('shatter');if(!room.chase&&!e.optional&&!mobs.some(a=>a.hp>0&&!a.optional)){shots=[];if(!distant)music();wait=.95}
 }
 return true;
}
function hurt(e,x,damage){
 if(remoteTarget){session.send({kind:'hurt',zone,round,i:mobs.indexOf(e),x,damage},remoteTarget);return}
 if(p.hp<=0)return;
 if(p.inv>0){
  if(p.dash>.09&&run.charm===2&&!p.evaded){p.evaded=true;restore(15)}
  return
 }
 damage=Math.round(damage*(1+room.depth*.012+room.tier*.11+danger(run.march)*.085)*(1-max(0,temper('armor'))*.06));
 const guard=p.guard&&(x-p.x)*p.dir>=-5;
 const drain=strain(max(8,damage*1.25-3*p.stats[3])*(run.look.kit===1?.75:1)*(won(13)?.8:1));
 if(guard&&(p.parry>0||p.st>=drain)){
  sfx('block');burst(2,p.x+p.dir*42,Y-p.y-96,130);
  if(p.parry>0){if(primary(5))p.reversal=true;call('guard');if(run.charm===2)restore(15);if(e.hp>0&&abs(e.x-p.x)<300)wound(e,28,p.dir,0,true,false,true);
   else if(e.hp>0&&e.type==='witch'){
    const dx=e.x-p.x,dy=e.y-p.y;
    shots.push({magic:true,art:20,hue:hue(run.look),angle:-Math.atan2(dy,abs(dx)),x:p.x,y:p.y+85,d:Math.sign(dx),v:940,dy:940*dy/abs(dx),range:abs(dx)+135,targets:1,hit:new Set(),power:48})
   }p.focus=min(focusMax(),p.focus+(won(15)?32:20));say('Counter')}else{
    p.st-=drain;p.hp=max(0,p.hp-max(1,Math.ceil(damage*.1)));
    if(!p.hp){fall();return}
   }
  p.inv=.2;return;
 }
 p.hp=max(0,p.hp-damage);p.guard=false;p.hurt=.28;p.inv=.7;p.step=p.swing=p.dash=0;p.dive=false;p.v=Math.sign(p.x-x)*330;
 impact(p.x,Y-p.y-94,true);sfx('hurt');if(p.hp)call('hurt');
 if(!p.hp)fall()
}
function fall(){
 if(mode==='dead')return;
 p.hp=0;
 if(guest())session.send({kind:'fell',round});else spendWatch(1);
 const record=guest()?personal:run.history;
 record.falls++;record.lost+=p.xp;
 if(!guest()&&zone===11&&run.look.lastStand&&!won(11)){
  record.carried??=p.xp;
  p.xp=0;forge?.close();forge=null;
  record.end={id:crypto.randomUUID(),duration:clock,rank:reach(record.carried),title:'The Silent Beacon',fate:'defeat'};
  checkpoint();publish();complete(false);syncParty(1);return
 }
 if(!won(11)){delete record.carried;if(!guest())publish()}
 p.xp=0;if(!session){run.loose={};run.safe=won(11)?[11]:[]}reviveAt=age+2.5;checkpoint();forge?.close();forge=null;panel('dead')
}
function sister(e,dt,dist){
 if(e.morph>0){e.morph=max(0,e.morph-dt);return}
 const fast=e.rage;
 if(!e.t){
  e.dir=p.x<e.x?-1:1;
  if(!e.engaged&&dist>800)return;
  e.engaged=true;
  if(dist>440||dist<220)e.x=clamp(e.x+e.dir*dt*(fast?360:190)*(dist<220?-1:1),115,right-115);
  if(e.cd<=0&&dist<780){
   e.t=.001;e.turn++;e.wave=e.turn%2===0;e.wind=fast?.47:.86;e.aim=p.y;e.done=false;
   if(!distant)sfx('alert')
  }
  return
 }
 e.t+=dt;
 if(!e.done&&e.t>=e.wind){
  e.done=true;
  if(e.wave){
   e.v=e.dir*(fast?2350:1620);
   for(const d of fast?[-1,1]:[1])shots.push({x:e.x+60*e.dir*d,y:33,d:e.dir*d,v:fast?670:420,e,wave:true,venom:true});
  }else{
   const speed=fast?670:435;
   for(const j of fast?[-2,-1,0,1,2]:[-1,0,1]){
    shots.push({x:e.x+92*e.dir,y:144,d:e.dir,v:speed,dy:speed*(clamp((e.aim-64)/max(125,dist-92),-.46,.52)+j*.24),e,venom:true})
   }
  }
  if(!distant)sfx(e.wave?'blast':'spell')
 }
 if(e.wave&&e.done&&e.t<e.wind+.31&&dist<182&&p.y<155)hurt(e,e.x,fast?32:23);
 if(e.t>e.wind+(fast?.34:.55)){e.t=0;e.cd=fast?.29:.65}
}
function drawSister(e,x,y,d){
 const pose=e.t?(e.done?2:1):0;
 const [sx,sy,w,h,cx,feet]=[
  [5,0,413,478,193,470],[424,0,447,478,241,466],[872,0,664,478,328,439],
  [0,480,404,544,189,1006],[407,480,465,544,257,1012],[874,480,662,544,350,984]
 ][pose+(e.rage?3:0)];
 const q=e.t?min(1,e.t/e.wind):0;
 const scale=(e.rage?.77:.62)*(1+min(1,e.morph||0)*.13);
 c.save();c.translate(x,y-10+Math.sin(age*3)*7+(e.dead||0)*100);
 c.scale(d*scale,scale);c.rotate(e.done&&e.t?-.055*Math.sin((e.t-e.wind)*9):.04*q);
 c.drawImage(art.coven,sx,sy,w,h,-cx,-(feet-sy),w,h);c.restore();
 if(e.morph>0){
  c.save();c.globalAlpha=min(1,e.morph*2);
  for(let i=0;i<5;i++)cell('flame',0,x+Math.cos(i*2+age*6)*100,y-140+i*21,324,396,1,.5,.5,age*2+i);
  c.restore()
 }
}
function enemy(e,dt){
 const boss=e.type==='whale',mage=e.type==='witch',dist=abs(p.x-e.x);
 e.broken=(e.broken||0)-dt;e.block=(e.block||0)-dt;
 if(e.hp&&e.burn>0){
  e.burn-=dt;e.nextBurn-=dt;
  if(e.nextBurn<=0){e.nextBurn+=.35;wound(e,9,p.dir,0,true)}
 }
 e.mark=(e.mark||0)-dt;
 e.flash-=dt;e.stun-=dt;e.cd-=dt;
 if(e.hp&&e.crossing){crossDeck(e,dt);return}
 if(e.hp&&room.trial&&e.type!=='bat'&&e.type!=='witch'&&trialFooting(e,dt))return
 e.x=clamp(e.x+e.v*dt,left+52,right-50);e.v*=Math.exp(-6*dt);e.vy-=1550*dt;e.y=max(e.base||0,e.y+e.vy*dt);if(e.y===(e.base||0))e.vy=0;
 if(!e.hp){e.dead+=dt;return}
 if(e.type==='springheel'){
  e.recover=(e.recover||0)-dt;
  if(e.dodge>0){e.dodge-=dt;e.phase+=dt*16;return}
 }
 if(boss&&(e.engaged||dist<800))bossAttempt();
 if(e.coven)return sister(e,dt,dist);
 if(e.stun>0)return;
 const fae=e.type==='cutpurse'||e.type==='springheel';
 const bat=e.type==='bat',dog=e.type==='hound',shell=e.type==='shell';
 if(bat||mage){
  const hover=bat?(e.base||0)+222+Math.sin(clock*3+e.left)*19:e.perch||min(240,p.y+25);
  const target=e.t?(bat&&e.done?min((e.base||0)+290,e.aim+51):e.alt):hover;
  e.y+=((target)-e.y)*(1-Math.exp(-dt*(bat&&e.done&&e.t?19:7)));e.vy=0}
 function pace(){
   const range=e.deck?e.deck[2]/2-47:boss?110:dog?176:138;
   e.patrol??=e.left%2<1?1:-1;
   if(e.x>=e.left+range)e.patrol=-1;
   if(e.x<=e.left-range)e.patrol=1;
   const speed=dog?87:bat?92:boss?36:53;
   const next=clamp(e.x+e.patrol*speed*dt,52,right-52);
   if(dangerAhead(e,next)){e.patrol*=-1;e.dir=e.patrol;e.moving=false;return}
   if(!e.deck&&standingFire()&&abs(next-room.fire)<430)e.patrol=Math.sign(e.x-room.fire)||-1;
   else e.x=next;
   e.dir=e.patrol;e.phase+=speed*dt/55;e.moving=true
  }
 if(e.deck&&abs(e.y-p.y)>(bat?392:144)){e.engaged=false;e.t=0;return pace()}
 if(!e.deck&&!e.engaged&&standingFire()&&abs(p.x-room.fire)<220&&p.y<60&&!boss)return pace();
 const aware=boss||mage||e.elite;
 const visible=e.x>=cam&&e.x<=cam+W&&Y-e.y+pan>0&&Y-e.y+pan<900;
 if(!e.engaged&&(dist>(aware?625:420)||abs(p.y-e.y)>370||(!aware&&!visible))){
  return pace()
 }
 if(!e.ambush&&(dist>(aware?1250:775)||(!aware&&!visible))){
  e.t=0;e.engaged=false;return pace()
 }
 e.engaged=true;e.moving=false;
 if(e.deck&&!bat&&!mage&&!e.t&&e.vy===0&&p.y*e.base>0&&tryDeckJump(e))return;
 if(fae)return ambusher(e,dt,dist);
 if(!e.t){
  e.dir=p.x<e.x?-1:1;
  const range=boss?300:mage?660:bat?330:dog?245:shell?155:164;
  if(dist>range||mage&&dist<290){
   e.moving=true;
   const speed=e.reinforcement&&room.chase?625:boss?127:mage?105:bat?244:dog?295:shell?115:183;
   e.x=clamp(e.x+e.dir*dt*speed*(mage&&dist<290?-1:1),left+45,right-45);
   e.phase+=dt*speed/55;
  }
  if(e.cd<=0&&(dist<=range||boss&&dist<650)){
   e.t=.001;e.turn++;e.wave=boss&&e.turn%3===2;e.wind=boss?(e.hp<e.max*.5?.66:.91):mage?.69:dog?.33:shell?.74:bat?.76:.49;
   e.alt=e.y;e.aim=p.y;e.done=false;if(boss)sfx('alert');
  }
 }else{
  e.t+=dt;
  if(e.t>=e.wind&&!e.done){
   e.done=true;
   if(mage){shots.push({x:e.x+e.dir*80,y:e.y+104,dy:clamp((e.aim-e.y)*390/max(dist-80,90),-540,540),d:e.dir,v:390,e});sfx('spell')}
   else{
    const range=boss?(e.wave?395:308):dog||bat?112:shell?187:215;
    e.v=e.dir*(boss?390:bat?2000:dog?1480:310);
    e.touch=false;
    if(shell){shake=7;shots.push({x:e.x+e.dir*65,y:e.y+20,d:e.dir,v:310,e,wave:true})}
    sfx(boss?'blast':'strike');
    if(boss&&!e.wave){
     shake=13;burst(2,e.x+e.dir*200,Y-20,290);
     shots.push({x:e.x+e.dir*190,y:24,d:e.dir,v:e.wave?530:350,e,wave:true});
     if(e.hp<e.max*.5)shots.push({x:e.x-e.dir*90,y:24,d:-e.dir,v:390,e,wave:true});
    }
    if(boss&&e.hp<e.max*.5&&e.turn%3===0&&!mobs.some(a=>a!==e&&a.hp)){
     spawn('bat',clamp(e.x+e.dir*290,96,right-96));say('The rigging stirs');
    }
    if(boss&&e.wave)burst(2,e.x+e.dir*230,Y-159,170);
    const reaches=boss?(p.x-e.x)*e.dir>-35&&abs(p.y-e.y)<(e.wave?118:155):horizontalReach(e,range,117);
    if(!bat&&!dog&&dist<range&&reaches)hurt(e,e.x,boss?31:shell?23:16);
   }
  }
  if((bat||dog)&&e.done&&!e.touch&&e.t<e.wind+.3&&dist<100&&abs(p.y-e.y)<111){
   hurt(e,e.x,bat?13:17);e.touch=true;
  }
  if(e.t>e.wind+(boss?.73:.33)){e.t=0;e.cd=boss?.51:mage?1.44:.69}
 }
}
// A level swing loses vertical reach at the tip. Lunges, boss attacks and
// projectiles keep their own collision rules.
function horizontalReach(e,reach,height){
 const x=(p.x-e.x)*e.dir,y=p.y-e.y;
 return x>=0&&x<reach&&y>-height&&(x/reach)**2+(max(0,y)/height)**2<1
}
function strikeCost(){return strain(arms[run.look.weapon][4]*(p.heavy?1.7:1))}
function swing(dt){
 if(!p.swing)return;
 const before=p.swing;p.swing+=dt;
 // Commit to a linked recovery only when another valid strike is buffered.
 if(p.connected&&p.step&&p.cut!==5&&!p.dive&&!p.blocked&&queued>0&&p.heavy===p.charged&&
    p.st>=strikeCost()&&p.swing<p.wind+.53*(p.end-p.wind))p.linkOut=1;
 if(!p.connected&&p.swing>=p.wind){
  p.connected=true;
  const heavy=p.charged,launch=p.cut===2,air=p.airStrike;
  if(p.cut===5){
   const a=p.casting;
   spark(p.x+p.dir*68,Y-p.y-94,93+a.rank*9,a.hue);
   release(a);return
  }
  if(p.dive){p.vy=-1470;sfx('strike');return}
  const id=run.look.weapon,w=arms[id];
  const reach=w[6]+(heavy?43:launch?22:p.cut===6?14:0);
  const base=attackPower();
  const beat=(heavy?chargedCombo:combo)[id].indexOf(p.cut)+1;
  const life=[.21,.32,.15,.24,.18][id]*(heavy?1.18:1);
  emit({id:1,hue:hue(run.look),arc:id,x:p.x+(id>=3?130:24)*p.dir,y:Y-p.y-97,size:[180,214,123,63,90][id],d:p.dir,reverse:beat%2===0,rise:launch&&id<3,heavy,t:life,life});
  if(launch||heavy)call(launch?'finish':'strike');sfx(w[1],beat,heavy||launch);
  if(beat===3&&run.look.kit===0)p.st=min(100,p.st+10);
  if(heavy)spark(p.x+p.dir*92,Y-p.y-105,181);
  if(launch){
   p.finish=.52;sfx('finish');
   spark(p.x+p.dir*73,Y-p.y-114,255,hue(run.look),.32);
  }
  if(id>=3){
   const staff=id===3;
   const [mx,my]=muzzleAtContact(art,p,id);
   const height=-my*sizes[run.look.size];
   const muzzle=mx*sizes[run.look.size]*widths[run.look.frame];
   shots.push({basic:true,airHit:air,hue:hue(run.look),staff,heavy,launch,x:p.x+muzzle*p.dir,d:p.dir,y:p.y+height,origin:p.x,v:(staff?720:1030)*([1,1,.94,1.23,1.08,1.31,1.31,1.31][beat]),
    range:reach-muzzle,hit:new Set(),damage:Math.round(base*(heavy?2.4:launch?1.42:1))});
   spark(p.x+muzzle*p.dir,Y-p.y-height,staff?94:51);
   return;
  }



 }
 if(run.look.weapon<3&&!p.dive&&p.cut!==5&&p.swing>=p.wind*.6&&before<p.wind+.39*(p.end-p.wind))bladeSweep(before);
 if(p.swing>p.end){p.swing=0;p.delay=p.charged?1.15:.86;p.airStrike=p.charged=false}
}

function travel(dt,dir){
 const ice=room.trial,ride=p.floe;
 if(ice&&ride!=null&&p.ground){
  const prev=floe(ride,tide()-dt),now=floe(ride,tide());
  p.x+=now.x-prev.x;p.y=now.h
 }
 p.floe=null;
 const rider=p.riding;
 if(rider&&p.ground&&abs(p.x-rider.x)<135)p.y=liftHeight(rider.x,tide());
 p.riding=null;
 const speed=493+14*p.stats[4];
 if(!p.hurt){
  const target=p.boundUntil>clock&&!p.ground?p.dir*860:dir*speed*(p.gust&&!p.ground?1.36:1)*(p.guard?.32:p.charge>.28?.5:1);
  if(p.dive)p.v=0;
  else if(p.dash)p.v=(p.withdraw?-1:1)*p.dir*(750+3100*p.dash);
  else if(p.swing){
   // Step into the hit, then stop the root while the weapon follows through.
   const q=clamp((p.swing/p.wind-.19)/.86,0,1);
   const distance=[48,55,37,28,24][run.look.weapon]*(p.charged?1.19:1);
   p.v=!p.ground?p.v:p.airStrike||p.cut===5?0:p.dir*distance*6*q*(1-q)/(.86*p.wind);
  }else{
   p.v+=(target-p.v)*(1-Math.exp(-dt*(p.ground?32:18)));
   if(!dir&&abs(p.v)<10)p.v=0;
  }
 }
 const prev=p.x;
 p.x=clamp(p.x+p.v*dt,46,right-46);
 if(ice&&p.y<0&&prev>westIce&&prev<eastIce)p.x=clamp(p.x,westIce+1,eastIce-1);
 if(!p.dash){
  for(const e of mobs){
   if(!e.hp||e.overEdge||e.crossing||!sameLayer(e)||abs(e.y-p.y)>116)continue;
   const gap=e.type==='whale'?109:59;
   if(prev<=e.x&&p.x>e.x-gap)p.x=min(prev>e.x-gap?prev:e.x-gap,p.x);
   if(prev>e.x&&p.x<e.x+gap)p.x=max(prev<e.x+gap?prev:e.x+gap,p.x)
  }
 }
 if(p.ground&&p.swing)p.plant=(p.plant||0)+(p.x-prev)*p.dir;
 const walking=p.ground&&!p.swing&&!p.hurt&&!p.dash;
 const amount=walking?min(1,abs(p.v)/340):p.swing&&p.ground&&!p.linkOut&&p.swing>p.wind+.5*(p.end-p.wind)&&dir?1:0;
 p.stride=amount+((p.stride||0)-amount)*Math.exp(-dt*(p.swing?34:20));
 if(p.ground){
  const before=Math.floor(p.phase/4);if(walking)p.phase+=abs(p.x-prev)/(p.guard?16:30);
  if(!p.swing&&!p.dash&&!p.hurt&&before!==Math.floor(p.phase/4))sfx('step',before%2);
 }
 const old=p.y;
 p.guardFloat=!p.ground&&p.airStrike&&p.swing&&held.has('s')&&!p.downStrike&&p.focus>0;
 if(p.guardFloat)p.v=0;
 if(p.dive)p.vy=p.connected?-1470:50;
 else if(p.airStrike&&p.swing&&!p.ground&&p.guardFloat&&p.focus>0){p.vy=0;p.focus=max(0,p.focus-dt*32)}
 else if(p.dash&&p.air)p.vy=0;
 else p.vy-=dt*(p.vy>0&&!held.has('w')&&p.jumping?3320:1800);
 p.y+=p.vy*dt;
 const water=ice&&p.x>westIce&&p.x<eastIce;
 const under=room.hatch&&old<0&&p.y<0;
 let floor=water||under?-Infinity:0;
 if(under){
  if(p.y<room.depthFloor-155&&p.hp){sfx('shatter');fall();return}
  if(p.vy<=0)for(const [x,h,w] of room.steps)if(old>=h&&abs(p.x-x)<w/2&&p.drop!==h)floor=max(floor,h)
 }
 if(ice&&p.vy<=0&&p.drop===-1)for(let i=0;i<10;i++){
  const f=floe(i,tide());
  if(abs(p.x-f.x)<=f.w/2&&p.y<=f.h&&(ride===i&&p.ground||old>=floe(i,tide()-dt).h-.1)){floor=f.h;p.floe=i;break}
 }
 if(ice&&p.y<=(zone===30?-96:-55)&&p.hp){sfx('shatter');fall();return}
 if(p.vy<=0)for(const [x,h,w] of room.ledges)if(h<=old+.1&&abs(p.x-x)<w*.5+4&&p.drop!==h)floor=max(h,floor);
 let temporary=null;
 if(room.fragile){
  updateFooting();
  if(!p.hp)return;
  if(p.vy<=0)for(const tile of room.fragile){
   const [x,h,w]=tile;
   if((h<0)!==!!under||h<floor||(h===floor&&tile[4]!=='strip')||old<h||p.y>h||abs(p.x-x)>w/2||p.drop===h||tile[3]!=='barbs'&&p.footing.get(tile)?.spent)continue;
   floor=h;temporary=tile
  }
 }
 let lift=null;
 if(p.y>=0&&room.tier===3&&p.vy<=0&&p.drop===-1)for(const b of routes[zone]){
  if(b.bell)continue;
  const h=liftHeight(b.x,tide());
  if(abs(p.x-b.x)<132&&h>floor&&(b===rider&&p.ground||old>=liftHeight(b.x,tide()-dt)-.01&&p.y<=h)){floor=h;lift=b}
 }
 if(p.dive&&p.connected&&p.y>floor)plungeSweep(old);
 if(p.y<=floor&&p.vy<=0){
  if(temporary&&floor===temporary[1]&&!p.footing.has(temporary)){
   p.footing.set(temporary,{start:clock,spent:false});
   if(temporary[3]){
    if(guest())session.send({kind:'plate',round,index:room.traps.indexOf(temporary)});
    else trip(temporary)
   }
   sfx(temporary[3]?'block':'snow')
  }
  p.riding=lift;p.gust=0;
  if(p.dive){
   // A fast dive can overshoot the surface for one tick. Resolve the landing
   // before sameLayer checks, so surface enemies aren't mistaken for a different floor.
   p.y=floor;
   const [radius,multiplier]=plunge[run.look.weapon];p.slamRadius=radius;
   p.dive=false;p.swing=0;p.step=0;p.slam=.26;p.delay=.25;freeze=.085;shake=radius/20;
   sfx('blast',0,true);sfx('shatter');spark(p.x,Y-floor-42,radius,hue(run.look),.32);
   for(const d of [-1,1])emit({id:1,hue:hue(run.look),arc:run.look.weapon,x:p.x,y:Y-floor-44,d,size:radius,t:.34,life:.34});
   for(const e of mobs)if(e.hp&&!p.contacts?.has(e)&&sameLayer(e)&&abs(e.x-p.x)<radius&&abs(e.y-floor)<radius*.66)wound(e,Math.round(forgedPower()*multiplier),Math.sign(e.x-p.x)||p.dir,532,true);
  }
  if(!p.ground&&p.vy< -265){p.land=.093;sfx('snow')}
  Object.assign(p,{airCuts:0,vy:0,y:floor,ground:true,grace:.094,jumps:0,jumping:false,air:false,drop:-1});
 }else {if(p.ground)p.jumps=1;p.ground=false}
 if(room.skyEnds&&!run.march.skyWins?.includes(zone)){
  const event=skyStep(room,p,temporary);
  if(event==='start')say('Sky relay · Cross cleanly for a free passage');
  if(event==='miss')say('Relay lost · The path stays open');
  if(event&&guest())session.send({kind:'relay',round,event});
  if(event==='finish'&&!guest())winRelay()
 }
 // Feet use the deck surface. Only the exposed underside reaches the body.
 if(p.y>=0&&room.tier===3&&p.hp&&p.inv<=0)for(const b of routes[zone]){
  if(b.bell||b===p.riding||abs(p.x-b.x)>128+13*widths[run.look.frame])continue;
  const h=liftHeight(b.x,tide()),head=p.y+(p.ground?(p.guard?146:162):146)*sizes[run.look.size];
  if(p.y>=h-23||head<h-76)continue;
  p.guard=false;p.vy=min(p.vy,-160);p.buffer=0;
  hurt({hp:0},b.x,24);
  if(p.x===b.x)p.v=330*p.dir;
  sfx('block');break
 }
 if(p.dash&&!low)trail.push({x:p.x,y:p.y,time:clock});
 trail=trail.filter(a=>clock-a.time<.12);
}
// A fixed vent has a hot lip throughout its cycle. The same plume height
// controls both contact and the painted jet on all peers.
const vents=rooms.map((r,i)=>{
 if(![4,5,6,9,10,17,19,22,23,26,27].includes(i))return [];
 const points=[];
 for(let x=905+i*19;x<(r.fire||r.width)-830;x+=1310+((i+x)%4)*83){
  if(r.doors.some(d=>abs(d.x-x)<220)||abs(x-(r.fire-507))<260)continue;
  points.push({x,acid:r.tier===1,offset:points.length*1.75})
 }
 return points
});
function plume(t){
 return 318*clamp(min((t-3.25)/.19,(4.31-t)/.43),0,1)
}
// Dormant patrols turn before entering danger. A shove or committed pursuit
// takes priority, even if the creature loses sight of its attacker mid-flight.
function exposed(e){
 return e.overEdge||e.engaged||e.stun>0||e.dodge>0||abs(e.v)>30||e.forcedUntil>clock||e.crossing
}
function dangerAhead(e,next){
 const approaching=(x,w)=>abs(next-x)<w+31&&abs(next-x)<abs(e.x-x);
 if(e.y>=0){
  if(vents[zone].some(v=>approaching(v.x,82)&&e.y<400))return true;
  if(room.tier===3&&routes[zone].some(b=>!b.bell&&approaching(b.x,141)))return true;
  if(room.hatch){
   const [gx,gy]=room.squall;
   if(abs(e.y-gy)<210&&approaching(gx,[350,73,210,73][room.tier]))return true;
   if(e.y<[570,118,370,670][room.tier]&&approaching(room.threat,[310,190,420,175][room.tier]))return true
  }
 }
 return room.traps?.some(([x,h,w])=>abs(e.y-h)<65&&approaching(x,w/2))
}
function terrainHit(e,x,damage,lift,key){
 if(!e.hp||e.morph>0||clock<(e[key]||0))return;
 e[key]=clock+(key==='plume'?2.8:.72);
 wound(e,damage,Math.sign(e.x-x)||-e.dir,lift,true,false,false,true)
}
// Deck guards commit to the jump. A plate may already be crumbling
// when they arrive, or the hero can stun them before the next leap.
function tryDeckJump(e){
 const from=e.deck,dx=p.x-e.x;
 if(abs(dx)<155||clock<e.landUntil)return false;
 const pit=room.shafts?.find(a=>a.pit&&a.ground.includes(from));
 let next;
 if(pit){
  const i=pit.ground.indexOf(from);
  if(i>2)return false;
  next=pit.ground[i+Math.sign(dx*(pit.stash-pit.cx))];
  if(!next||abs(next[0]-p.x)>=abs(dx))return false
 }else{
  const path=room.climbPath?.includes(from)?room.climbPath:room.tower;
  const i=path?.indexOf(from);
  if(!(i>=0)||abs(p.y-from[1])<74)return false;
  next=path[i+Math.sign(p.y-from[1])];
  if(!next||abs(next[0]-p.x)>next[2]/2+80)return false
 }
 const duration=.62;
 e.crossing={next,duration,t:0,x:e.x,y:e.y};
 e.dir=Math.sign(next[0]-e.x);e.v=0;e.moving=true;e.t=0;
 return true
}
function crossDeck(e,dt){
 const a=e.crossing;
 if(a.fall){
  e.vy-=1550*dt;e.y+=e.vy*dt;
  if(e.y<room.depthFloor-155){
   e.crossing=null;
   wound(e,1e6,e.dir,0,true,false,false,true)
  }
  return
 }
 const u=min(1,(a.t+=dt)/a.duration);
 e.x=a.x+(a.next[0]-a.x)*u;
 e.y=a.y+(a.next[1]-a.y)*u+425*u*(1-u);
 e.phase+=dt*12;
 if(u===1){
  e.deck=a.next;e.left=e.x;e.base=e.y;e.crossing=null;
  e.landUntil=clock+.31;e.vy=0
 }
}
// Trial pursuers can run off the shore. Moving floes can catch a launched enemy.
function trialFooting(e,dt){
 if(e.ride!=null){
  const f=floe(e.ride,tide());
  e.x+=f.x-floe(e.ride,tide()-dt).x;
  if(abs(e.x-f.x)<=f.w/2){
   e.base=f.h;
   if(!e.vy)e.y=f.h;
   if(e.y<=(zone===30?-96:-55)){wound(e,1e6,e.dir,0,true,false,false,true);return true}
   return false
  }
  e.ride=null;e.base=0
 }
 if(e.x<=westIce||e.x>=eastIce||!exposed(e))return false;
 e.overEdge=true;
 const prev=e.y;
 e.vy-=1550*dt;e.y+=e.vy*dt;
 e.x=clamp(e.x+(e.v+e.dir*(e.moving?190:0))*dt,westIce+1,eastIce-1);
 e.v*=Math.exp(-4*dt);
 for(let i=0;i<10;i++){
  const f=floe(i,tide());
  if(abs(e.x-f.x)<=f.w/2&&prev>=f.h&&e.y<=f.h){
   e.overEdge=false;e.ride=i;e.y=e.base=f.h;e.vy=0;break
  }
 }
 if(e.y<=(zone===30?-96:-55))wound(e,1e6,e.dir,0,true,false,false,true);
 return true
}
function enemyTerrain(e,dt){
 if(e.stun>0||e.dodge>0||abs(e.v)>30)e.forcedUntil=clock+.5;
 if(e.crossing)return;
 if(!exposed(e)&&!traps.size)return;
 for(const tile of room.traps||[]){
  const [x,y,w,kind]=tile;
  if(abs(e.x-x)>w/2||e.y<y-8||e.y>=y+65)continue;
  if(!traps.has(tile)&&(!exposed(e)||e.y>y+4||e.vy>0||e.type==='bat'||e.type==='witch'))continue;
  const elapsed=trip(tile);
  if(kind==='fall'&&elapsed>=0&&e.y<=y+4&&e.type!=='bat'&&e.type!=='witch'){
   const pit=room.shafts.find(a=>a.pit&&a.ground[1][0]===x);
   if(pit)e.dropBank=pit.stash;
   e.crossing={fall:true};e.vy=-165;e.t=0;return
  }
  if(kind==='barbs'&&elapsed>=0&&elapsed<.36)terrainHit(e,x,42+room.tier*6,310,'spikedUntil')
 }
 if(e.y<0||!exposed(e))return;
 if(room.tier===3)for(const b of routes[zone]){
  if(b.bell||abs(e.x-b.x)>=141)continue;
  const y=liftHeight(b.x,tide());
  if(e.y<y-23&&e.y+(e.type==='whale'?257:145)>y-76)terrainHit(e,b.x,48,0,'crushedUntil')
 }
 if(room.hatch)regionHazard(dt,false,e)
}

function fissure(dt){
 if(!vents[zone].length)return;
 const time=rupture=((rupture||0)+dt)%5.5;
 for(const {x,offset} of vents[zone]){
  const t=(time+offset)%5.5,h=plume(t);
  if(!distant&&abs(p.x-x)<720&&t>=3.25&&t-dt<3.25)sfx('blast');
  if(guest())continue;
  const contact=u=>u.hp&&u.y>=0&&abs(u.x-x)<(u.y<22?82:62)&&u.y<max(22,h);
  for(const e of mobs)if(contact(e)&&exposed(e))terrainHit(e,x,h?50:16,h?430:90,h?'plume':'lip');
  if(!distant&&contact(p)&&p.inv<=0)hurt({hp:0},x,h?21:10);
  for(const [id,actor] of players)if(actor.zone===zone&&contact(actor.p)&&clock>=(actor.burnUntil||0)){
   actor.burnUntil=clock+.68;session.send({kind:'hurt',zone,round,i:-1,x,damage:h?21:10},id)
  }
 }
}
function ventArt(){
 for(const v of vents[zone]){
  const x=v.x-cam;if(x< -150||x>W+150)continue;
  const t=((rupture||0)+v.offset)%5.5,h=plume(t);
  const heat=clamp((t-1.85)/1.4,0,1)*clamp((4.85-t)/.6,0,1);
  const row=v.acid?627:0;
  c.save();c.translate(x,Y+18);
  const drift=Math.sin(t*8)*4;
  c.drawImage(art.vents,0,row,625,626,-111,-108-heat*32-drift,222,112+heat*32+drift);
  c.globalCompositeOperation='lighter';
  let halo=c.createRadialGradient(0,-20,1,0,-20,122);
  halo.addColorStop(0,v.acid?'#95ff24':'#ff5c0a');halo.addColorStop(1,'#00000000');
  c.globalAlpha=.16+heat*(.42+.23*Math.sin(t*23));c.fillStyle=halo;c.fillRect(-125,-150,250,245);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  if(h>0){
   c.scale(Math.sin(29*t)>0?1:-1,1);
   c.drawImage(art.vents,630,row,624,624,-108,-h-14,216,h+14)
  }
  c.restore()
 }
}
function floorArt(){
 // The same biome index drives the sky, reflected light and foreground material.
 const pad=190,span=2010,offset=(zone*677)%span;
 c.fillStyle=['#111934','#031f2a','#19102a','#120d20'][room.tier];c.fillRect(0,Y+9,W,400);
 for(let i=Math.floor((cam+offset-pad)/span);i*span<cam+offset+W;i++){
  const x=Math.floor(i*span-cam-offset);
  c.save();c.translate(x,Y-19);
  if((zone+i)&1){c.translate(span+pad,0);c.scale(-1,1)}
  c.drawImage(art.shores,0,room.tier*181+1,2172,179,0,0,span+pad,216);
  c.restore()
 }
 const shadow=c.createLinearGradient(0,Y+90,0,Y+193);
 shadow.addColorStop(0,'#06142800');shadow.addColorStop(1,'#061428');c.fillStyle=shadow;c.fillRect(0,Y+90,W,104)
}
function sweep(){
 const q=(age-restWave)/1.12;
 if(q<0||q>=1||!room.fire)return;
 const cx=room.fire-cam,cy=Y-111;
 const radius=Math.hypot(max(cx,W-cx),cy)*(.04+1.14*q);
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=min(1,(1-q)*3);
 const glow=c.createRadialGradient(cx,cy,0,cx,cy,radius);
 for(const [stop,color] of [[0,'#2dbbfa21'],[.68,'#47bfff27'],[.94,'#54bfff77'],[.965,'#fff1c8ee'],[.98,'#66eeff88'],[1,'#58cfff00']])glow.addColorStop(stop,color);
 c.fillStyle=glow;c.fillRect(0,-pan,W,840);
 if(!low)for(let j=0;j<110;j++){
  const a=j*2.4,r=radius*(.5+.46*Math.sin(j*83)),x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;
  c.fillStyle=j%2?'#fff2c1':'#bcfaff';c.fillRect(x,y,2,6)
 }
 c.restore()
}
function tick(dt){
 if(freeze>0){freeze-=dt;return}
 if(mode==="play"&&interact())return;
 if(mode!=="play"&&rest&&!byFire())rest=false;
 clock+=dt;stageTitle=max(0,stageTitle-dt);noticeTime-=dt;fade-=dt;if(fade<0)chain=0;
 for(const k of ['slam','finish','delay','cd','hurt','inv','dash','parry','land','grace','buffer','evade'])p[k]=max(0,(p[k]||0)-dt);
 if(!p.delay&&!p.swing&&!held.has("j")&&queued<=0)p.step=0;
 if(p.charge&&!held.has('j'))p.charge=0;
 const dir=Number(held.has('d'))-Number(held.has('a'));
 if(!p.hurt&&!p.swing&&!p.dash&&dir&&p.dir!==dir){p.dir=dir;p.v=0;p.phase=0}
 if(held.has('j')&&!p.downStrike)p.charge+=dt;

 if(primary(0)&&p.connected&&p.swing&&!p.dive&&press.has('g'))p.swing=0;
 p.guard=!p.hurt&&!p.dash&&!p.swing&&held.has('g')&&p.st>0;
 if(p.guard&&press.has('g'))p.parry=.15;
 if(press.has('w'))p.buffer=mobile.matches?.2:.14;
 if(p.buffer&&p.pursuit>clock&&p.ground&&p.st>=strain(9)){
  p.st-=strain(9);p.pursuit=0;p.swing=p.buffer=p.delay=p.step=p.grace=0;
  p.ground=false;p.vy=845;p.v=p.dir*310;p.boundUntil=0;p.jumping=true;p.jumps=1;sfx('dodge')
 }
 if(mobile.matches){
  p.pendingArt=press.has('q')?.22:max(0,(p.pendingArt||0)-dt);
 }
 p.pendingHeal=press.has('h')&&run.charm===0&&p.heal>=.999&&p.hp<hp() ? .32 : max(0,(p.pendingHeal||0)-dt);
 if(press.has('shift'))p.evade=.12;
 if(run.look.perk===1)useTechnique();
 if(press.has('c'))cycle();
 if(press.has('s')&&!(primary(4)&&p.evade)&&p.ground&&p.y&&!p.riding&&p.floe==null){p.drop=p.y;p.ground=false;p.grace=0;p.vy=-140}
 if(p.evade&&!p.dive&&p.swing&&p.connected&&p.swing>p.wind+.068&&p.st>=strain(max(10,25-3*p.stats[4]))&&!p.cd&&(p.ground||primary(2)&&!p.air))p.swing=0;
 if(!p.hurt&&!p.dash&&!p.swing&&!p.dive){
  const dc=strain(max(10,25-3*p.stats[4]));
  if(p.evade&&p.st>=dc&&!p.cd&&(p.ground||primary(2)&&!p.air)){p.withdraw=primary(4)&&held.has('s');
   if(p.guard&&primary(1))for(const e of mobs)if(e.hp&&abs(e.y-p.y)<120&&(e.x-p.x)*p.dir>=0&&abs(e.x-p.x)<255){wound(e,18,p.dir,0,true);if(guest())session.send({kind:'effect',round,i:mobs.indexOf(e),type:'stun',duration:.54});else applyEffect(e,'stun',.54,p.x,p.dir)}
   p.air=!p.ground;p.dive=false;p.evade=0;call('dash');p.evaded=false;p.dash=.2;p.inv=.25;p.cd=run.look.kit===2?.294:.42;p.st-=dc;p.guard=false;sfx('dodge')}
  else if(!p.guard){
   if(p.buffer&&(p.grace||p.ground||primary(3)&&p.focus>=24)){
    const second=!p.ground&&!p.grace;
    if(second){p.focus-=24;burst(1,p.x,Y-p.y,118,p.dir)}
    const site=p.y>=0&&!second&&routes[zone].find(b=>abs(p.x-b.x)<(room.tier===0?173:122)&&p.y<180);
    const boost=site&&[1050,1290,1170,795][room.tier];
    p.gust=!!site&&room.tier===0;
    if(site&&room.tier===2)chime(site);
    if(site&&room.tier<3){sfx('spell');spark(p.x,Y-p.y-30,127,['94bcff','64fff6','df90ff'][room.tier])}
    Object.assign(p,{vy:second?752:boost||795,ground:false,buffer:0,grace:0,jumps:second?2:1,jumping:true,land:0});sfx('dodge')
   }
   if(run.charm===0&&p.pendingHeal&&p.heal>=.999&&p.hp<hp()){p.pendingHeal=0;p.heal=max(0,p.heal-1);p.hp=min(hp(),p.hp+44);sfx('save');burst(2,p.x,Y-p.y-87,225)}
   if(press.has('q')||p.pendingArt){p.pendingArt=0;cast()}
   else if(queued>0&&p.downStrike&&p.ground)queued=0;
   else if(queued>0&&p.st>=strikeCost()){
    p.dive=!p.ground&&(p.downStrike||held.has('s'));
    p.reversal=false;p.charged=p.heavy&&!p.dive;p.airStrike=!p.ground&&!p.dive;
    if(p.airStrike)p.airCuts=(p.airCuts||0)+1;
    if(p.chainHeavy!==p.charged)p.step=0;
    p.chainHeavy=p.charged;
    const sequence=(p.charged?chargedCombo:combo)[run.look.weapon];
    p.entryStride=p.stride||0;
    p.linkFrom=p.linkOut&&p.step&&p.delay>.8&&!p.dive?p.cut+1:0;
    p.linkOut=0;
    p.cut=p.dive?4:sequence[p.step];p.jumping=false;
    p.step=p.dive?0:(p.step+1)%sequence.length;
    p.st-=strikeCost();Object.assign(p,timing(p.cut,run.look.weapon));
    if(p.dive){p.wind=.073;p.end=10}
    else if(p.charged){const recovery=p.end-p.wind;p.wind*=p.step===1?1.12:.86;p.end=p.wind+recovery*(p.step?.83:1.1)}
    else if(p.airStrike){p.wind*=.79;p.end*=.79}
    p.plant=0;p.contacts=new Set();p.blocked=false;p.swing=.001;p.connected=false;queued=0;
   }
  }
 }
 if(!p.swing)p.linkOut=0;
 press.clear();queued-=dt;swing(dt);
 if(!p.swing&&!p.dash&&!p.guard)p.st=min(100,p.st+dt*(won(12)?36:31));
 travel(dt,dir);if(p.hp)regionHazard(dt,false);if(p.hp)encounters(dt);
}
function advanceFront(dt){
 const defence=zone===11&&run.march.assault>0;
 if(won(zone)||(!defence&&!room.chase))return;
 const marchers=distant?[]:[p];
 for(const a of players.values())if(a.zone===zone&&a.p.hp)marchers.push(a.p);
 const dir=room.tier%2?-1:1;
 const runner=marchers.filter(u=>u.hp&&u.y>=0).sort((a,b)=>dir*(b.x-a.x))[0];
 if(!runner)return;
 if(defence){
  run.march.assault=max(0,run.march.assault-dt);
  if(!run.march.assault){
   mobs=[];shots=[];group();wait=0;
   tellParty('Crownwatch · '+towerPlan(run).command+' has arrived');checkpoint();return
  }
 }else if((dir===1?right-runner.x:runner.x)<235){
  for(const e of mobs)if(e.reinforcement){e.hp=0;e.dead=2}
  shots=shots.filter(a=>!a.e?.reinforcement);
  resolve();tellParty('Pursuit escaped · '+room.name);return
 }
 // Reuse dead slots so waiting cannot grow the network snapshot forever.
 const waves=mobs.filter(e=>e.reinforcement);
 if(!defence)for(const e of waves)if(e.hp&&marchers.every(u=>(u.x-e.x)*dir>1220)){e.hp=0;e.dead=2}
 const n=waves.filter(e=>e.hp).length,cap=(defence?5:4)+min(3,marchers.length-1);
 if(n>=cap||waves.some(e=>e.nextWave>clock))return;
 const index=waves.reduce((a,b)=>max(a,b.ordinal),0)+1;
 const type=(defence?['hound','bat','cutpurse','fiend','springheel']:['hound','springheel','bat','hound'])[index%(defence?5:4)];
 const lead=defence?(runner.x<720?1:runner.x>right-720?-1:index%2?1:-1):-dir;
 const x=clamp(runner.x+lead*(defence?545:432),54,right-54);
 const slot=mobs.findIndex(e=>e.reinforcement&&!e.hp&&e.dead>1);
 spawn(type,x);const e=mobs.at(-1);
 Object.assign(e,{reinforcement:true,optional:true,ambush:true,engaged:true,ordinal:index,dir:-lead,cd:.61,
  nextWave:clock+(defence?1.95:1.16),y:type==='bat'?244:0});
 e.hp=e.max=Math.round(e.hp*(defence?1.2:1)*(1-min(24,(run.march.broken?.length||0)*4)/100));
 if(slot>=0)mobs[slot]=mobs.pop()
}
function encounters(dt){
 if(session)discoverShelter();
 if(!guest())advanceFront(dt);
 const h=run.history;
 if(!guest()&&zone===h.events[1].zone&&h.pursuit==='courier'&&(h.seconds-=dt)<=0)escapeCourier();
 if(!guest())for(const [tile,start] of traps)if(clock-start>tileDelay(tile)+2.6)traps.delete(tile);
 fissure(dt);
 if(!guest())for(const e of mobs){
  const before=e.x;
  if(e.hp&&!e.crossing&&!e.overEdge&&e.engaged&&!e.t&&e.type!=='whale')for(const a of mobs){
   if(a===e||!a.hp||abs(a.y-e.y)>105)continue;
   const gap=e.x-a.x;
   if(abs(gap)<114)e.x=clamp(e.x+Math.sign(gap||1)*(114-abs(gap))*dt*9,left+30,right-30);
  }
  targetEnemy(e,dt);
  if(!e.crossing&&!e.overEdge&&!distant&&sameLayer(e)&&e.hp&&!p.dash&&abs(e.y-p.y)<116){
   const gap=e.type==='whale'?109:59;
   if(before>p.x)e.x=min(right-40,max(e.x,p.x+gap));
   else e.x=max(40,min(e.x,p.x-gap))
  }
  if(e.hp)enemyTerrain(e,dt);
  if(e.deck&&!e.crossing){
   const edge=e.type==='bat'?380:e.deck[2]/2-37;
   e.x=clamp(e.x,e.left-edge,e.left+edge)
  }
  if(room.trial&&e.type!=='bat'&&!exposed(e)&&e.ride==null)e.x=e.left<westIce?min(westIce-62,e.x):max(eastIce+62,e.x);
 }
 shots=shots.filter(a=>{
  a.x+=a.v*a.d*dt;a.y+=(a.dy||0)*dt;
  if(a.basic){
   a.range-=a.v*dt;
   if(a.range<=0)return false;
   for(const e of mobs){
    if(!e.hp||!sameLayer(e)||a.hit.has(e)||(e.x-a.origin)*a.d< -25||(e.x-a.x)*a.d>(e.type==='whale'?123:58)||Math.abs(e.y+80-a.y)>(e.type==='whale'?280:120))continue;
    a.hit.add(e);if(!wound(e,a.damage,a.d,a.launch?370:0,a.heavy,a.airHit))return false;
    p.focus=min(focusMax(),p.focus+9);if(run.charm===0)p.heal=min(cap(),p.heal+.075);
    if(!a.heavy&&!a.launch)return false;
   }
   a.origin=a.x;
  }else if(a.magic){
   if((a.range-=a.v*dt)<=0)return false;
   for(const e of mobs)if(e.hp&&sameLayer(e)&&abs(e.x-a.x)<(e.type==='whale'?128:57)&&!a.hit.has(e)&&abs(e.y+81-a.y)<(e.type==='whale'?290:138)){a.hit.add(e);wound(e,a.power,a.d,0,true);if(a.type==="siphon"){p.st=min(100,p.st+12);showArt(a,e.x,Y-e.y-80,-a.d,91,.41,{returning:true,dx:p.x-e.x,dy:e.y-p.y})}if(a.hit.size>=a.targets)return false}
  }else if(!guest()&&players.size&&[...players].some(([id,{p:u}])=>{
   if(players.get(id).zone!==zone||!u.hp||abs(u.x-a.x)>=39||a.y<u.y||a.y>u.y+170)return false;
   session.send({kind:'hurt',zone,round,i:mobs.indexOf(a.e),x:a.x-a.d*45,damage:a.wave?19:14},id);return true
  }))return false;
  else if(!distant&&abs(p.x-a.x)<39&&a.y>=p.y&&a.y<=p.y+170){hurt(a.e,a.x-a.d*45,a.wave?19:14);return false}
  return a.x>left-100&&a.x<right+100;
 });
 if(wait>0&&(wait-=dt)<=0){
  wait=0;
  if(!room.trial)resolve();
 }
 if(distant)return;
 const target=clamp(p.x-W*.45+clamp(p.v*.11,-58,58),0,max(0,right-W));
 cam+=(target-cam)*(1-Math.exp(-dt*9));
 pan+=((room.hatch&&p.y<0?p.y:max(0,p.y-218))-pan)*(1-Math.exp(-dt*14));
 pan=clamp(pan,room.hatch&&p.y<0?p.y-125:max(0,p.y-335),p.y+60);
}

function cell(name,i,x,y,w,h,d=1,pivot=.5,base=1,rot=0){
 const im=art[name],cols=['stride','fiend'].includes(name)?4:2,sw=im.width/cols,sh=im.height/2;
 c.save();c.translate(x,y);c.scale(d,1);c.rotate(rot);
 c.drawImage(im,Math.round(i%cols*sw)+2,Math.floor(i/cols)*sh+2,sw-4,sh-4,-w*pivot,-h*base,w,h);c.restore();
}
function shadow(x,w,y=0){
 if(room.trial&&x+cam>westIce&&x+cam<eastIce&&y)return;
 c.fillStyle='#10163261';c.beginPath();c.ellipse(x,Y+2,w/(1+max(0,y)/240),6,0,0,7);c.fill()}
function hero(x,y,frame=run.look.frame,weapon=run.look.weapon,size=run.look.size){
 c.save();c.translate(x,y);c.scale(widths[frame]*sizes[size],sizes[size]);c.scale(p.dir,1);drawSoldier(c,art,p,weapon,age);c.restore()
}
function preview(ctx,state,frame,weapon,size){
 const saved=c,player=p;
 try{c=ctx;p=state;hero(0,0,frame,weapon,size)}finally{c=saved;p=player}
}
const sameLayer=e=>!room.hatch||(p.y<0)===(e.base<0);
function mob(e){
 const x=e.x-cam,b=e.type==='whale',m=e.type==='witch',t=e.t,hit=t>=e.wind;

 if(e.dead>1.1||x< -500||x>W+500)return;
 const y=Y-e.y-(m?24+Math.sin(age*3)*9:0),d=-e.dir;
 c.save();c.globalAlpha=clamp((1.1-e.dead)*2,0,1);if(!e.base)shadow(x,b?130:52,e.y);
 else{c.save();c.translate(0,-e.base);shadow(x,50,e.y-e.base);c.restore()}
 if(e.stun>0&&!b){
  const tilt=Math.sin(min(1,e.flash/.1)*Math.PI/2)*Math.sign(e.v||-e.dir)*.16;
  if(e.flash>0){c.translate(x,y);c.rotate(tilt);c.translate(-x,-y)}
 }
 if(e.flash>0&&!low)c.filter='brightness(1.9)';
 if(e.type==='cutpurse'||e.type==='springheel'){
  if(e.dodge>0){c.save();c.globalAlpha=.24;drawFae(e,x+e.dir*58,y,d);c.restore();c.globalAlpha=.64}
  drawFae(e,x,y,d)
 }
 else if(e.coven)drawSister(e,x,y,d);
 else if(['hound','bat','shell'].includes(e.type)){
  const row=['hound','bat','shell'].indexOf(e.type);
  const col=!e.hp||e.stun>0?2:row===2?(t&&!hit?1:0):(t&&hit||e.moving&&Math.floor(e.phase)%2)?1:0;
  const size=[215,184,234][row]*(e.elite?1.29:1);
  c.save();c.translate(x,y);c.scale(d,1);
  if(t&&!hit&&row===1){
   const q=t/e.wind,coil=Math.sin(Math.min(1,q*1.24)*1.57);
   c.translate(34*coil,-26*coil);c.rotate(.38*coil);
   if(q>.7&&!low)c.filter='brightness('+(1+(q-.7)*2.6)+')'
  }else if(t&&!hit)c.rotate(t/e.wind*.10);
  c.drawImage(art.beasts,col*418+4,row*418+4,410,410,-size*.52,-size*([.77,.94,.94][row]),size,size);c.restore()
 }else if(b){
  const j=!e.hp?3:t?hit?2:1:0;
  const phase=t/e.wind;
  if(e.hp&&((!t&&e.moving)||(t&&((phase>.86&&phase<1)||(e.wave&&hit))))){
   const frame=t?(hit?3:2):Math.floor(e.phase)%2;
   const [sx,sy,w,h,anchor,base]=[[0,0,592,585,230,568],[603,0,648,585,308,564],[0,639,588,608,373,1210],[588,639,666,608,410,1213]][frame];
   c.save();c.translate(x,y);c.scale(d*.8,.8);c.drawImage(art.march,sx,sy,w,h,-anchor,sy-base,w,h);c.restore();
  }else cell('whale',j,x,y,486,486,d,[.6,.56,.63,.61][j],[.95,.955,.91,.935][j],t&&!hit?.09*t/e.wind:Math.sin(age*2)*.017);
 }else if(m){
  cell('witch',!e.hp||e.stun>0?3:t?hit?2:1:0,x,y+min(70,e.dead*120),228,228,d,hit?.65:.5,.94);
 }else{
  let j=!e.hp?7:e.stun>0?6:t?hit?5:4:Math.floor(e.phase)%4;
  cell('fiend',j,x,y,254,254,d,j===5?.67:.59,[.81,.82,.81,.82,.82,.78,.71,.78][j],e.stun>0?-.13:0);
 }
 c.restore();
 if(e.hp&&t&&!hit){
  const q=t/e.wind;
  if(!b&&q>.48)stamp(c,m?15:e.type==='shell'?5:10,m?'99e236':'f8733e',x+e.dir*62,y-93,57+q*33,48+q*37,e.dir)
 }
 if(e.block>0)text('BLOCK',x,y-209,18,'#c8eeff','center');
 else if(shielding(e))text('◆ GUARD',x,y-210,14,'#ffdf96','center');
 if(e.title&&e.hp)text(e.title+(e.title==='COURIER'?' · '+Math.ceil(run.history.seconds||0)+'s':''),x,y-236,16,'#ffda83','center');
 if(!b&&e.hp&&e.hp<e.max){c.fillStyle='#141424';c.fillRect(x-32,y-184,64,5);c.fillStyle='#ec7158';c.fillRect(x-31,y-183,62*e.hp/e.max,3)}
}
const objects=[[0,440],[445,426],[884,330],[1215,559]];
function prop(i,x,h,opacity=1){
 const [a,w]=objects[i],width=w*h/800;
 if(x+width<0||x-width>W)return;
 c.globalAlpha=opacity;c.drawImage(art.ruins,a,0,w,780,x-width/2,Y-h+2,width,h);c.globalAlpha=1;
}
function text(s,x,y,size=18,color='#fff2d4',align='left'){
 c.font='bold '+size+'px Georgia';c.textAlign=align;c.fillStyle=color;c.shadowColor='#050a18';c.shadowBlur=4;c.fillText(s,x,y);c.shadowBlur=0;
}
function bar(x,y,w,r,color,h=11){
 c.save();c.translate(x,y);c.transform(1,0,-.52,1,0,0);c.fillStyle='#e7bc73';c.fillRect(-2,-2,w+4,h+4);
 c.fillStyle='#111527';c.fillRect(-1,-1,w+2,h+2);c.fillStyle=color;c.fillRect(1,1,(w-2)*clamp(r,0,1),h-2);c.restore();
}

// Bounds in the original illustrated atlas normalized to 540 pixels.
function itemArt(id,x,y,size,turn=1){
 if(id===23){c.drawImage(art.chart,x-size/2,y-size/2,size,size);return}
 const row=Math.floor(id/5),col=id%5;
 const edges=[[0,111,224,324,431,540],[0,110,218,320,427,540],[0,109,218,322,427,540],[0,109,212,320,425,540],[0,107,209,320,422,540]][row];
 const heights=[0,110,215,318,420,540];
 const scale=art.relics.width/540;
 c.drawImage(art.relics,edges[col]*scale,heights[row]*scale,(edges[col+1]-edges[col])*scale,(heights[row+1]-heights[row])*scale,x-size*turn/2,y-size/2,size*turn,size)
}
function loot(id,x,y){
 if(x< -90||x>W+90)return;
 const t=age*3+x*.002;
 const coin=id===20,chest=id===22;
 const size=chest?76:coin?38:58;
 const float=chest?0:10+Math.sin(t)*(coin?4:7);
 c.save();c.fillStyle='#08112888';c.beginPath();c.ellipse(x,y,size*.43,5,0,0,7);c.fill();
 c.translate(x,y-size*.5-float);
 if(!coin&&!chest)c.rotate(.11*Math.sin(t));
 itemArt(id,0,0,size,coin?.32+.68*Math.abs(Math.cos(t)):1);
 c.restore();

}
function platforms(){
 fragileArt(false);
 const row=[room.scene==='hold'?0:3,1,2,0][room.tier];
 const [top,height,dy]=[[20,56,21],[95,52,7],[160,62,8],[231,66,14]][row];
 const ratio=art.deck.width/310;
 for(const [x,h,w] of room.ledges){
  if(room.fire&&abs(x-room.fire)<w/2+390&&h<560){
   c.save();c.globalAlpha=abs(p.x-room.fire)<520&&p.y<h-32?.24:.76;
   const k=art.deck.width/310;
   c.drawImage(art.deck,13*k,top*k,284*k,height*k,x-cam-w/2,Y-h-dy*w/284,w,height*w/284);c.restore();continue
  }
  if(x<cam-w||x>cam+W+w||Y-h+pan>850)continue;
  const kind=[2,0,1,2][room.tier];
  if(h>410||room.tower?.some(step=>step[0]===x&&step[1]===h)||room.climbPath?.some(step=>step[0]===x&&step[1]===h)){shelf(x,h,w);continue}
  const tower=room.climb&&h>260&&x>=room.width-815;
  const bottom=tower?Math.max(0,h-286):0;
  const xx=x-cam-w*.5,yy=Y-h;
  if(yy+pan+(h-bottom)<-70)continue;
  c.save();c.globalAlpha=.87;
  c.drawImage(art.supports,kind*724+8,144,703,509,xx,yy+3,w,h-bottom+6);
  c.restore();
  c.drawImage(art.deck,13*ratio,top*ratio,284*ratio,height*ratio,x-cam-w/2,Y-h-dy*w/284,w,height*w/284);
 }
 if(room.cache&&!run.caches.includes(zone)){
  const [x,h]=room.cache;loot(22,x-cam,Y-h);
 }
 if(!guest()&&zone!==11&&room.ledges.length&&!run.marks.includes(zone)){
  const [x,h]=room.ledges[0];loot(21,x-cam,Y-h)
 }
 for(const d of room.doors){
  if(slice||sealed(run.march,zone,d))continue;
  const x=d.x-cam,y=Y-d.y;
  if(x< -80||x>W+80)continue;

  if(concealed(run.march,d)){
   stamp(c,7,'8ffbdc',x,y-55,67+9*Math.sin(age*3),97,1,age*.45);continue
  }
  const bright=!locked(d)&&availableDoor(d);
  const label=d.secret?'✧ '+rooms[d.to].name:rooms[d.to].trial?'◆ '+rooms[d.to].name:rooms[d.to].name;
  c.save();c.font='bold 19px Georgia';c.textAlign='center';
  const w=min(244,Math.ceil(c.measureText(label).width)+32);
  const cx=clamp(x,w/2+6,W-w/2-6),cy=y-229;
  c.fillStyle='#07142be8';c.strokeStyle=bright?'#9ae9ff':'#bca47c';c.lineWidth=1.5;
  c.beginPath();c.moveTo(cx-w/2,cy);c.lineTo(cx-w/2+10,cy-16);c.lineTo(cx+w/2-10,cy-16);c.lineTo(cx+w/2,cy);c.lineTo(cx+w/2-10,cy+16);c.lineTo(cx-w/2+10,cy+16);c.closePath();c.fill();c.stroke();
  c.fillStyle=bright?'#e1faff':'#ebd7af';c.fillText(label,cx,cy+6,w-22);c.restore();
  c.save();c.translate(x,y);
  c.globalAlpha=bright?1:.4;
  c.drawImage(art.watch,25,0,384,560,-75,-207,150,216);
  if(bright){
   const time=age*1.72+d.x;
   c.save();c.translate(0,-102);c.scale(1,1.91);c.beginPath();c.arc(0,0,34,0,7);c.clip();
   c.rotate(time*.41);c.globalCompositeOperation='screen';c.globalAlpha=.58+.14*Math.sin(time);
   c.drawImage(art.watch,145,116,140,261,-48,-48,96,96);c.restore();
   c.globalCompositeOperation='lighter';
   for(let i=0;i<6;i++){
    const t=time+i*Math.PI/3;
    c.globalAlpha=.45+.28*Math.sin(t*3);
    c.drawImage(art.watch,207,23,36,49,47*Math.cos(t)-6,85*Math.sin(t)-111,12,18)
   }
  }
  c.restore();


 }
}
const action=$('#action');
function displayAction(){
 if(mode==='play'&&mobile.matches){
  controls.update(p,prompt,run.chart,slotted().length||+(run.look.kit===3&&!primary(3)),p.guard&&!primary(3)&&run.look.kit===3?36:current().cost,run.charm===0&&p.heal>=.999&&p.hp<hp(),strain(arms[run.look.weapon][4]),!p.ground&&(!primary(2)||p.air)?Infinity:strain(max(10,25-3*p.stats[4])))
 }
 action.hidden=mode!=='play'||!prompt||!anchor;
 if(action.hidden)return;
 const [x,h]=anchor;
 const rise=prompt==='Rest'?545:prompt==='Enter'?267:prompt==='Free'?164:115;
 const above=abs(x-p.x)<84?Math.max(rise,209+p.y-h):rise;
 const label=(mobile.matches?'':keys.label('e')+'  ·  ')+prompt;
 if(action.textContent!==label)action.textContent=label;
 action.style.left=clamp((x-cam)/W*innerWidth,56,innerWidth-56)+'px';
 action.style.top=clamp((Y-h+pan-above)*zoom*innerHeight/720,52,innerHeight-64)+'px'
}
function telegraph(e){
 const q=e.t/e.wind,x=e.x-cam,d=e.dir;
 if(x< -620||x>W+620)return;
 c.save();c.globalAlpha=.33+.64*q;
 if(e.coven){
  if(e.wave){
   // The claw path travels with the reach of the lunge.
   const reach=e.rage?510:402;
   for(let j=0;j<3;j++){
    const u=(j+.45)/3;
    c.globalAlpha=(.22+.61*q)*clamp((q-u*.44)*4,0,1);
    stamp(c,10,'aaff28',x+d*reach*u,Y-32-25*q,reach*.47,86+42*q,d,-.22)
   }
  }else{
   const count=e.rage?5:3;
   for(let j=0;j<count;j++){
    const phi=(j-(count-1)/2)*.31;
    stamp(c,15,'90ff21',x+d*(93+q*122)*Math.cos(phi),Y-144+Math.sin(phi)*(126+q*101),66+47*q,62+39*q,d,phi)
   }
  }
 }else if(e.wave){
  stamp(c,0,'ed5824',x+d*186,Y-53,333+q*80,95+q*37,d,.17)
 }else{
  stamp(c,6,'ff7329',x+d*144,Y-46,311,140,d,.23);
  stamp(c,5,'ff8529',x+d*219,Y-21-29*q,202,44+75*q,d)
 }
 c.restore()
}
const behindHeroes=new Set([4,7,11,18,19]);
function render(){
 displayAction();if(canvas.hidden)return;
 if(forge){c.setTransform(S,0,0,S,0,0);c.drawImage(art.reach,0,0,1254,623,0,0,W,720);forge.draw(age,preview);return}
 c.setTransform(S*zoom,0,0,S*zoom,0,0);
 const jolt=low?0:shake;c.translate(jolt*(Math.random()-.5),jolt*(Math.random()-.5));
 const vw=max(W*1.12,1460),sky=room.tier<2?art.reach:art.choir;
 if(zone===30)c.drawImage(art.sky,-8-(vw-W)*cam/right,-14,vw+16,860);
 else c.drawImage(sky,0,room.tier%2?629:0,1254,622,-8-(vw-W)*min(1,cam/right),-12+min(9,pan*.05),vw+16,840);
 c.fillStyle=['#0a142937','#08173158','#100e2e39','#0b102241'][room.tier];c.fillRect(-10,-12,W+20,840);
 c.translate(0,pan);
 if(room.scene==='vista')for(let j=0;j<6;j++){prop(3,660+j*1050-cam*.74,278,.68);prop(1,1220+j*1050-cam*.74,445,.57)}

 if(room.scene==='vista')for(let j=0;j<6;j++)prop(0,1320+j*1230-cam,490,.89);
 if(room.trial){
  c.save();c.beginPath();c.rect(-20,0,westIce-cam+20,1200);c.rect(eastIce-cam,0,W+20+cam-eastIce,1200);c.clip();floorArt();c.restore();if(zone===30)skyArt();else soundArt()
 }else floorArt();
 const mist=c.createLinearGradient(0,235,0,Y);
 mist.addColorStop(0,'#ffffff00');mist.addColorStop(1,zone===30?'#c7ccff00':['#c7ccff60','#56e0e444','#ecd8ff4d','#ff98662e'][room.tier]);c.fillStyle=mist;c.fillRect(0,235,W,Y-235);
 if(room.fire){
  const x=room.fire-cam;
  if(x>-450&&x<W+450){
   c.save();if(!stock(run.march,zone))c.filter='saturate(.24) brightness(.65)';
   c.drawImage(art.shelter,x-435,Y-560,870,580);c.restore();
   text(stock(run.march,zone)?stock(run.march,zone)+' / 3 RESTS':'SUPPLIES SPENT',x,Y-336,17,'#ffdf9a','center');
   if(smithHere())c.drawImage(art.watch,446,0,560,546,x+48,Y-190,198,193);

  }
 }
 platforms();
 scenery();drawBeacon();cellar();regionHazard(0,true);
 if(pendingStory()){loot(23,eventX()-cam,Y);stamp(c,19,'ffc55e',eventX()-cam,Y-95,77,77,1,age)}
 if(zone===11&&fractured()&&mobs.some(e=>e.type==='whale'&&e.hp&&e.hp<=e.max*.18))loot(21,1210-cam,Y);
 ventArt();
 for(const e of mobs){
  if(e.hp&&e.type==='whale'&&e.t&&!e.done)telegraph(e);
  if(sameLayer(e))mob(e)
 }
 // The bodies stay on the ice after their belongings have been recovered.
 if(zone===0){
  c.save();c.globalAlpha=.72;
  if(run.charms.includes(0))c.drawImage(art.watch,0,562,758,462,485-cam-111,Y-131,222,135);

  c.restore()
 }
 if(zone===1)c.drawImage(art.fuller,room.width-530-cam-24,Y-258,390,260);
 for(const d of discoveries()){
  const x=d.x-cam;
  if(d.smith)c.drawImage(art.watch,1022,108,514,440,x-84,Y-136,168,144);
  else if(d.chart)stamp(c,19,'e9c987',x+21,Y-29,50,50,1,age);
  else if(d.charm===0)c.drawImage(art.watch,0,562,758,462,x-111,Y-131,222,135);
  else {loot(d.icon,x,Y);continue}
  if(abs(d.x-p.x)>=111)itemArt(d.icon??0,x,Y-165,32+Math.sin(age*3)*3)
 }
 for(const d of drops)if(!room.hatch||(d.y<0)===(p.y<0))loot(d.item??20,d.x-cam,Y-(d.y||0));
 const x=p.x-cam,y=Y-p.y;
 // Shadow size depends on clearance above the landing surface, not world elevation.
 if(!room.trial||p.ground||p.x<=westIce||p.x>=eastIce){
  let surface=0;
  if(p.ground)surface=p.y;
  else if(room.hatch&&p.y<0){
   surface=-Infinity;
   for(const [cx,h,w] of room.steps)if(h<=p.y&&abs(p.x-cx)<w/2)surface=max(surface,h)
  }
  for(const tile of room.fragile||[]){const [cx,h,w]=tile;if(h<=p.y&&abs(p.x-cx)<w/2&&(!p.footing.get(tile)?.spent||tile[3]==='barbs'))surface=max(surface,h)}
  if(Number.isFinite(surface)){c.save();c.translate(0,-surface);shadow(x,59,p.y-surface);c.restore()}
 }
 if(p.snare)stampSnare();
 if(p.dash&&!low){for(let i=0;i<trail.length;i+=5){const a=trail[i];c.globalAlpha=.32*(1-(clock-a.time)/.12);hero(a.x-cam,Y-a.y)}c.globalAlpha=1}
 // Keep large radial casts behind both players so the weapon pose stays readable.
 for(const f of fx)if(behindHeroes.has(f.art)&&f.t<=f.life)manifestation(c,f,1-f.t/f.life,cam,low);
 companions();hero(x,y);bubble("me",x,y-214);
 if(p.charge>.35)stamp(c,1,hue(run.look),x+p.dir*14,y-142,90,90,p.dir,age*4);
 for(const a of [...shots,...guestShots,...[...players.values()].flatMap(o=>o.zone===zone?o.bolts:[])])if(a.venom){
  c.save();c.translate(a.x-cam,Y-a.y);c.rotate(age*6);c.drawImage(art.vents,630,628,620,616,-36,-37,72,74);c.restore()
 }else if(a.magic)missile(c,a,a.x-cam,Y-a.y,age,low);
 else if(a.basic&&!a.staff){
  stamp(c,20,a.hue,a.x-cam-a.d*32,Y-a.y,125,71,a.d);
  c.save();c.translate(a.x-cam,Y-a.y);c.scale(a.d,1);c.drawImage(art.bolt,-40,-6,80,12);c.restore()
 }else if(a.basic)stamp(c,18,a.hue,a.x-cam,Y-a.y,80,80,a.d,age*6);
 else cell('flame',a.wave?2:3,a.x-cam,Y-a.y,a.wave?144:165,92,-a.d,.5,.5);
 for(const f of fx){let q=1-f.t/f.life;if(q<0||behindHeroes.has(f.art))continue;c.globalAlpha=min(1,2-2*q);if(validArt(f.art)){c.globalAlpha=1;manifestation(c,f,q,cam,low);continue}
 if(f.spark){flash(c,f.x-cam,f.y,q,f.size,f.hue,low);continue}
 if(Number.isInteger(f.arc)&&f.arc>=0&&f.arc<5){ribbon(f,q);continue}cell('flame',f.id,f.x-cam+(f.dx||0)*q,f.y+(f.start||0)+(f.dy||0)*q,f.size*(.81+q*.4),f.size*(.86+q*.21),f.d,.5,.5,(q-.4)*.36+(f.spin||0)*q)}c.globalAlpha=1;
 c.setTransform(S,0,0,S,0,0);
 weather(W*zoom);hud(W*zoom);c.setTransform(S*zoom,0,0,S*zoom,0,0);sweep();
}
const flakes=Array.from({length:360},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
function weather(width){
 const count=min(flakes.length,room.snow*width*(low?.06:.15));
 for(let i=0;i<count;i++){
  const [a,b,z,phase]=flakes[i],v=.45+z;
  const x=((a*width-age*132*v-cam*.06*v+14*Math.sin(phase*20+age))%width+width)%width;
  const y=(b*720+age*(40+phase*75)+pan*.08*v)%720;
  c.fillStyle=z<.5?'#ffffff70':'#ffffffc0';c.fillRect(x,y,3*v,1.5*v)
 }
}
function hud(W){
 if(mode==='title'||mode==='help')return;
 if(session&&connected.size)partyBars(W);
 if(!exitBell&&run.history.pursuit==='courier'&&zone===run.history.events[1].zone)text('COURIER   /   '+Math.ceil(run.history.seconds)+'s',W/2,112,21,'#ffdc9d','center')
 vitals(c,run.look.name+(session&&connected.size?'   ◆   '+(connected.size+(guest()?players.size:1))+' in party':''),[['HP',p.hp,hp()],['ST',p.st,100],['MP',p.focus,focusMax()]],strain(max(10,25-3*p.stats[4])));

 text((run.charm===0?'✧  '+Math.floor(p.heal+.001)+'   /   ':run.charm>0?charms[run.charm][0]+'   /   ':'')+p.xp+' RENOWN',28,126,16);
 text(slotted().length?current().name+' '+grades[current().rank]+'  ·  '+current().cost:'Untrained',28,156,17);if(show)text(fps+' FPS',28,181);
 if(run.charm===0&&p.heal<.999)bar(25,132,55,p.heal,'#ffe299',5);

 const boss=mobs.find(e=>e.type==='whale'&&e.hp);
 if(!exitBell){
 if(zone===11&&run.march.assault>0)text('HOLD CROWNWATCH   ◆   '+Math.ceil(run.march.assault)+' s',W/2,62,23,'#ffd49f','center');
 else if(room.chase&&!won(zone))text((room.tier%2?'◀   ':'')+'OUTRUN THE HORDE'+(room.tier%2?'':'   ▶'),W/2,61,21,'#ffcd98','center');
 else if(boss){bar(W/2-175,67,350,boss.hp/boss.max,'#b52439');text(boss.coven?(boss.rage?'VESRA  /  THE HOLLOW MAW':'VESRA  /  COVEN SISTER'):'THE DROWNED EXECUTIONER',W/2,53,18,'#fff2da','center')}
 else if(stageTitle>0){c.save();c.globalAlpha=min(1,stageTitle/.65);text(room.biome.toUpperCase()+'   /   '+room.name.toUpperCase(),W/2,58,19,'#fff2da','center');c.restore()}
 }
 if(p.finish>0)text('✦  FINISH  ✦',W-44,193,22,'#ffebaa','right');
 else if(p.step&&(p.swing||p.delay))text((p.chainHeavy?'HEAVY  ':'')+'◆'.repeat(p.step)+'◇'.repeat((p.chainHeavy?chargedCombo:combo)[run.look.weapon].length-p.step),W-44,193,19,'#ffdf8f','right');
 if(chain>1)text(chain+'   HITS',W-60,150,29,'#ffdc86','right');
 let slot=0;
 for(let i=pickups.length-1;i>=0;i--)if(pickups[i].until<=clock)pickups.splice(i,1);
 for(const r of pickups){
  const y=214+slot++*53;
  c.save();c.globalAlpha=clamp((r.until-clock)*3,0,1);
  c.fillStyle='#071025db';c.fillRect(22,y-24,244,49);
  itemArt(r.icon,47,y,42);
  text(r.icon===20?'+'+r.label+' renown':r.label,76,y+(r.detail?-2:6),17,'#ffdf95');
  if(r.detail)text(r.detail,76,y+16,r.detail.length>25?11:14,'#def5ff');
  c.restore()
 }
 if(noticeTime>0)text(notice,W/2,185,24,'white','center');

 }

// Generated encounters use a separate seed stream. Rebuild only the extra links and arena.
const crown=rooms[11],baseLedges=crown.ledges.slice(),baseRoutes=routes[11].slice();
const routeOrigin=routes.map(row=>row.map(site=>site.x));
const originalFires=rooms.map(r=>r.fire),originalVents=vents.map(v=>v.slice());
function resetRoad(seed){
 originalFires.forEach((fire,i)=>{routes[i].forEach((b,j)=>b.x=routeOrigin[i][j]);rooms[i].fire=fire;vents[i]=originalVents[i].slice()});
 rooms.length=28;routes.length=28;vents.length=28;
 crown.ledges=baseLedges.slice();routes[11]=baseRoutes.slice();vents[11]=[];
 const result=roll(seed);crown.fire=465;crown.signal=1000;relief(seed);strait(seed);planFront(road,rooms,beacons,seed);return result
}
function layout(){
 linkStory(rooms,run.history);
 const h=run.history,[path,,arena]=h.events;
 if(path.choice!==null&&!rooms[28]){
  const origin=rooms[path.zone],side=path.choice,index=road.indexOf(path.zone);
  const skip=side&&!beacons.includes(road[index+1])&&road[index+1]!==run.history.events[1].zone;
  const exit=road[index+(skip?2:1)];
  const tier=side?2:1,width=side?3450:3000;
  const ledges=Array.from({length:7},(_,i)=>[445+i*(side?410:336),[120,233,351,240,125,236,118][(i+path.id)%7],314]);
  const landing=r=>{
   for(let x=760;x<r.width-180;x+=185)if(!r.shafts?.some(a=>abs(a.cx-x)<200)&&r.doors.every(d=>abs(d.x-x)>225)&&abs((r.fire||0)-x)>590&&abs(x-signalFor(r.id))>195&&routes[r.id].every(b=>abs(b.x-x)>150)&&vents[r.id].every(v=>abs(v.x-x)>160))return x;
   return 765
  };
  const dest=rooms[exit];
  origin.doors.push({to:28,x:landing(origin),y:0});
  dest.doors.push({to:28,x:landing(dest),y:0,returnOnly:true});
  const pack=['hffs','bwhbw','shsb','bwbfs','ssfh','bshww','fwhs','wwwbh'][path.id*2+side];
  rooms[28]=({id:28,name:tales[path.id][7+side],depth:origin.depth+1,width,tier,scene:side?'abbey':'grotto',biome:side?'Hollow Choir':'Glass Below',snow:0,
   line:side?'The stolen record was sealed beneath the ice.':'The last footsteps led back toward the watch.',
   doors:[{to:path.zone,x:110,y:0},{to:exit,x:width-110,y:0}],ledges,cache:ledges[2],captain:pack.length-1,lineup:[...pack].map((k,i)=>[k,850+i*432])});
  Object.assign(rooms[28].doors[0],descent(rooms[28]));routes[28]=[];vents[28]=[{x:1520,acid:!side,offset:.6}];active.push(28)
 }
 crown.ledges=baseLedges.slice();routes[11]=baseRoutes.slice();vents[11]=[];
 if(arena.choice===null)return;
 const variant=arena.id*2+arena.choice;
 if([16,20].includes(variant))crown.ledges.push([1550,130,420],[1830,238,345],[2430,227,367]);
 if([17,20,23].includes(variant))vents[11]=[795,1220,1660,2190,2680,3010].map((x,i)=>({x,offset:i*2,acid:variant===20}));
 if(variant===18)routes[11].push({x:2090,index:routes[11].length,until:0,bell:true})
}
function signalFor(i){return rooms[i].signal??(beacons.includes(i)?(rooms[i].fire||rooms[i].width)-720:-1)}
function pendingStory(){
 return !run.history.end&&!run.seen.includes(11)&&run.history.events.find(e=>e.zone===zone&&e.choice===null)
}
function report(){
 const h=run.history;
 return '<div class="ordersheet"><div><h2>Witnesses on the ice</h2>'+h.events.map((e,i)=>{
  const t=tales[e.id],known=run.seen.includes(e.zone);
  return '<p>'+rooms[e.zone].name+' · '+(e.choice===null?(run.seen.includes(11)?'Passed':known?t[1]:'Unanswered signal'):t[3+2*e.choice]+(i?'':' · '+t[7+e.choice]+(h.sideDone?' ✓':'')))+'</p>'
 }).join('')+'</div></div>'
}
let deciding=null,ballots=new Map(),serial=0,seenSerial=-1;

function publish(){
 serial++;
 if(role==='host')session.send({kind:'record',serial,h:run.history,coven:run.coven})
}
function distinction(id){
 const h=run.history;
 if(!h.awards.includes(id)){h.awards.push(id);grant(id);publish()}
}
function tellParty(words){if(role==='host')session.send({kind:'notice',words});say(words)}
function commitChoice(n){
 const e=pendingStory();
 if(!e||e.id!==deciding||guest()||!p.hp)return panel('play');
 const h=run.history,t=tales[e.id];
 e.choice=n;deciding=null;ballots.clear();
 if(e===h.events[1]){
  run.coven=!n;
  if(e.id===4||n&&e.id===7){
   spawn(n?'witch':'hound',min(right-270,p.x+510));
   const a=mobs.at(-1);a.engaged=a.ambush=true;a.story=n?'adept':'courier';a.elite=true;a.title=n?'MIRROR ADEPT':'COURIER';a.max=a.hp=295;h.pursuit=a.story;if(!n)h.seconds=20;
   run.safe=run.safe.filter(i=>i!==zone);wait=0
  }
 }
 if(e.id===8){
  if(!n||h.warden)h.freed=true;
  if(n&&h.warden)distinction(5);
  for(const a of mobs)if(a.story==='warden'&&n){a.hp=0;a.dead=.01;if(!mobs.some(m=>m.hp&&!m.optional))wait=.9}
 }
 layout();publish();checkpoint();panel('play');sfx('bell');
 tellParty(e===h.events[0]?t[7+n]+' opened':e===h.events[1]?(h.pursuit==='courier'?'Intercept the courier · 20 seconds':towerPlan(run).command+' marches on Crownwatch'):towerPlan(run).fate)
}
function specialGroup(){
 const h=run.history,[,war,last]=h.events;
 if(zone===last.zone&&last.id===8&&last.choice===null&&!h.warden){
  spawn('shell',1330);Object.assign(mobs.at(-1),{story:'warden',elite:true,title:'CHAIN WARDEN',hp:410,max:410})
 }
 if(zone===war.zone&&h.pursuit){
  spawn(h.pursuit==='adept'?'witch':'hound',1160);Object.assign(mobs.at(-1),{story:h.pursuit,elite:true,title:h.pursuit==='adept'?'MIRROR ADEPT':'COURIER',hp:295,max:295})
 }
 if(zone===11&&last.choice!==null){
  const escort=({19:['shell','fiend'],21:['witch','bat'],22:['hound','hound','hound']})[last.id*2+last.choice]||[];
  escort.forEach((k,i)=>{spawn(k,right-1250-i*204);Object.assign(mobs.at(-1),{engaged:true,ambush:true})})
 }
}
function casualty(e){
 const h=run.history;
 if(h.end)return;
 h.kills++;
 if(e.vanguard&&road.includes(zone)){
  h.fronts??=[];
  if(!h.fronts.includes(room.tier)){h.fronts.push(room.tier);publish();receipt(21,'Vanguard defeated',h.fronts.length+' / 4 regions')}
 }
 if(e.type!=='whale'&&(e.optional||!road.includes(zone)||room.hunt&&!e.elite||won(zone)||e.story||run.seen.includes(road[road.indexOf(zone)+1])))h.optional++;
 if(e.story==='warden'){h.warden=true;tellParty('Gallery keys recovered · prisoners free')}
 if(e.story==='adept'){h.pursuit=null;h.adept=true;if(h.events[1].id===4)distinction(3)}
 if(e.story==='courier'&&!h.missedCourier){h.pursuit=null;h.seconds=0;distinction(2);tellParty('Orders intercepted · scouts safe')}
 if(e.story||e.type==='whale')publish();
 if(e.story)checkpoint()
}
function bossAttempt(){
 const h=run.history;
 if(h.carried==null&&!h.end){
  h.carried=(localHero||p).xp;
  for(const v of visits.values())v.present=v.zone===11;
  publish()
 }
}
function eventX(){return room.tier%2?right-420:420}
function offer(){
 const e=pendingStory(),h=run.history;
 if(!guest()&&e&&abs(p.x-eventX())<106&&p.y<60){
  prompt='Listen';anchor=[eventX(),0];rest=false;
  if(press.delete('e')){
   deciding=e.id;
   if(!guest()){ballots.clear();session?.send({kind:'council',id:e.id,zone})}
   panel('council')
  }
  return true
 }
 const boss=zone===11&&mobs.find(e=>e.type==='whale'&&e.hp&&e.hp<=e.max*.18);
 if(!guest()&&boss&&fractured()&&abs(p.x-1210)<127&&p.y<80){
  prompt='Lens';anchor=[1210,0];rest=false;
  if(press.delete('e'))panel('lens');
  return true
 }
 return false
}
const fractured=()=>run.history.events[2].choice===1;
function finishRun(fate){
 if(guest()||!p.hp||run.history.end)return;
 if(fate==='ashes'){
  const boss=mobs.find(e=>e.type==='whale'&&e.hp&&e.hp<=e.max*.18);
  if(zone!==11||!boss||!fractured())return panel('play');
  boss.hp=0;casualty(boss);mobs=[];shots=[];resolve()
 }else if(zone!==11||!won(11))return;
 const h=run.history;
 h.carried??=p.xp;
 run.camp=run.home=11;
 if(!run.litFire.includes(11))run.litFire.push(11);
 h.end={...verdict(h,fate),id:crypto.randomUUID(),duration:clock};
 checkpoint();publish();complete(false);syncParty(1);sfx('bell')
}


const book=save.book??={owned:[],cards:[],selected:-1};
let selectedCard=0,fullCard=false,bookBack='title',cardBack='book',personal={},present=false;
function grant(id){
 if(book.owned.includes(id))return;
 book.owned.push(id);persist();receipt(21,awards[id][0],'Distinction earned')
}
function spend(n){
 const h=guest()?personal:run.history;
 if(guest()&&guestBase?.world.history){guestBase.world.history.upgrades++;guestBase.world.history.spent+=n}
 h.spent+=n;h.upgrades++;p.xp-=n
}
function complete(companion){
 const h=run.history,r=h.end;
 if(!r||book.cards.some(a=>a.id===r.id))return;
 const stats=companion?personal:h,feats=companion?[...personal.awards]:[...h.awards];
 if(!companion&&r.fate!=='defeat'){
  if(!h.legacy&&!h.optional)feats.push(0);
  if(!h.legacy&&!h.upgrades)feats.push(1);
  if(!h.legacy&&!h.falls)feats.push(7);
  if(r.fate==='lever')feats.push(6);
  if(r.fate==='ashes')feats.push(10);
  if(r.rank===2)feats.push(9);
  if(r.account==='proof')feats.push(11)
 }else if(companion&&present&&r.fate!=='defeat')feats.push(8);
 const record={...r,stages:road.length,quests:questCredits(),fronts:h.fronts?.length||0,maxed:p.stats.filter(v=>v>=5).length,lastStand:!!(companion?hostLook:run.look)?.lastStand,title:companion?'Witness · '+r.title:r.title,companion,party:companion?'Companion · '+personal.join:h.party?'Co-op host':'Solo',
  name:run.look.name,look:structuredClone(run.look),build:schools[run.look.kit][0]+'   /   '+arms[run.look.weapon][0]+'   /   '+suits[run.look.armor]+' / '+technique(run.look).split(' · ')[0],
  feats,badge:book.selected,falls:stats.falls,earned:stats.earned,lost:stats.lost,spent:stats.spent,upgrades:stats.upgrades,
  carried:companion?personal.carried??p.xp:h.carried,kills:h.kills,seed:run.seed,enemy:run.coven?'Vesra':'Drowned Executioner',
  choices:h.events.map(e=>tales[e.id][1]+'   /   '+(e.choice==null?'Passed':tales[e.id][3+2*e.choice]))};
 if(h.allies?.length)record.members=[{name:(companion?hostLook:run.look)?.name||'Host',falls:h.falls},...h.allies.map(({name,falls})=>({name,falls}))];
 record.orders=orderFlags();
 record.vanguards=[...(h.fronts||[])];
 const event=h.events[0];
 record.passage=event.choice==null?tales[event.id][1]:tales[event.id][7+event.choice];
 record.narrator=(companion?hostLook:run.look)?.form??run.look.form;
 record.finishedAt=Date.now();
 record.stats=[...p.stats];record.route=[...road];
 record.gear='Weapon '+gradeText(temper('weapon'))+' · Armor '+gradeText(temper('armor'))+' · Style '+gradeText(school().skill)+' · '+(charms[run.charm]?.[0]||'No charm');
 record.arts=slotted().map(i=>{const a=current(i);return a.name+' '+gradeText(a.rank)}).join(' · ')||'No arts';
 if(eligible(record))record.pending=true;
 for(const f of feats)grant(f);
 book.cards.unshift(record);selectedCard=0;fullCard=false;cardBack='won';persist();checkpoint();
 voices.reset();panel('won');
 if(record.pending)void syncFinishes();
 for(const {key,form} of endingScript(record))playLine(key,{...record.look,form})
}
function fieldReport(r){
 const party=partyRows(r),orders=missionRows(r);
 return (party.length?'<h2>Party · Deaths</h2>'+party.map(s=>'<p>'+esc(s)+'</p>').join(''):'')+
  (orders.length?'<details><summary>Side missions · '+r.quests+' / 5</summary>'+orders.map(o=>'<p>'+esc(o.title)+' · '+esc(o.status)+'</p>').join('')+'</details>':'')
}
function cardPreview(r=book.cards[selectedCard],full=fullCard){
 const atlas={...art};
 wardrobe(atlas)(r.look);
 paint($('#recordArt'),r,full,dialogueArt(atlas)(r.look.form,r.look),art.reach)
}
function bookPage(){
 const current=bookBack==='title'?null:run.history;
 const missed=new Set();
 if(current&&!guest()){
  if(current.optional||current.legacy)missed.add(0);
  if(current.upgrades||current.legacy)missed.add(1);
  if(current.falls||current.legacy)missed.add(7)
 }
 return '<div class="honors">'+awards.map(([name,hint],i)=>{
  const have=book.owned.includes(i);
  const needed=({2:4,3:4,4:0,5:8})[i];
  const state=have?(book.selected===i?'Equipped · Remove':'Equip'):missed.has(i)?'Missed this run':current&&needed!==undefined&&!current.events.some(e=>e.id===needed)?'Other crossing':'Locked';
  return '<article class="'+(have?'earned':'')+'">'+badge(i)+'<h2>'+name+'</h2><p>'+hint+'</p>'+(have?btn('crest-'+i,state,book.selected===i):'<small>'+state+'</small>')+'</article>'
 }).join('')+'</div><h2>Chronicles · This browser</h2>'+book.cards.map((r,i)=>btn('record-'+i,esc(r.name)+' · '+esc(r.title)+' · '+elapsed(r.duration))).join('')+btn(bookBack,'Back')
}
function extraPanel(id){
 if(id==='endings')return archive(book.cards,btn);
 if(id==='ending')return epilogue(memory,btn);
 if(id==='board')return standings();
 const h=run.history;
 if(id==='roster')return ['Party','Companions on the ice','<div class="honors">'+[...players.values()].map(o=>'<article>'+badge(o.badge)+'<h2>'+esc(o.look.name)+'</h2><small>'+esc(awards[o.badge]?.[0]||'Kingdom soldier')+'</small><p>'+esc(rooms[o.zone]?.name||'Crossing')+' · '+esc(o.p.hp?o.activity:'Fallen')+'</p><p>'+charmName(o.charm)+'</p><p>'+['HP','Stamina','Focus'].map((label,i)=>label+' '+Math.round(100*clamp(+o.bars[i]||0,0,1))+'%').join(' · ')+'</p></article>').join('')+'</div>'+btn('pause','Back')+btn('play','Return to ice')];
 if(id==='book')return ['Distinctions',book.owned.length+' / '+awards.length+'   ◆   Titles and badges',bookPage()];
 if(id==='card'){
  const r=book.cards[selectedCard];
  return ['Chronicle','The Winter Watch','<div class="folio"><canvas id="recordArt"></canvas><article><h2>'+esc(r.title)+'</h2><p>'+esc(r.build)+'</p>'+btn('readEnding','Revisit ending')+fieldReport(r)+btn('detail',fullCard?'Compact card':'Show full run')+btn('png','Save PNG',true)+btn('copyText','Copy summary')+entryForm(r)+'<p id="copyNote" role="status"></p>'+btn(cardBack,'Back')+'</article></div>']
 }
 if(id==='council'){
  const t=tales[deciding];
  const consequence=i=>{
   if(deciding<4)return i?'Boss health −12% · Proof against desertion charges':'Crownwatch defense −6 seconds · Rescue credit';
   if(deciding<8)return i?'Disobey orders':deciding===4?'Failure risks a desertion charge':'Follow orders';
   return i?'Stamina costs +4 percentage points · Sacrifice optional at 18% boss health or after victory.':'No extra fatigue · Escape after victory.'
  };
  return [t[1],guest()?'Advise the keeper · Host decides':'The choice will hold for this crossing',t[2].split('\n').map(line=>'<p>'+esc(line)+'</p>').join('')+'<p class="intel">'+briefing(run,deciding)+'</p><div class="honors">'+[0,1].map(i=>'<article>'+btn('choose-'+i,t[3+i*2])+'<p>'+(deciding===8&&h.warden&&i?'Prisoners freed. Six fire vents threaten both sides.':t[4+i*2])+'</p><strong style="color:#ffda94">'+consequence(i)+'</strong><small id="votes'+i+'"></small></article>').join('')+'</div>'+(guest()?'':btn('play','Later'))]
 }
 if(id==='lens'||id==='lever'){
  const lens=id==='lens';if(!guest())ballots.clear();
  return [lens?'Shattered sun':'The outer lamps','Final choice   ◆   Permanent','<p>'+(lens?'Drop the lens to kill the commander and ignite the High Fire. You will die under the glass.':'The High Fire will warn the Kingdom. Hold the bypass lever as the tower falls to guide the wounded home. You will not survive.')+'</p>'+(lens?btn('play','Step away'):btn('out-home','Light and escape',true))+'<small id="votes0"></small>'+btn(lens?'out-ashes':'out-lever','Give my life')+'<small id="votes1"></small>'+(lens||guest()?'':btn('play','Step away'))]
 }
 if(id==='won'&&h.end){
  const r=book.cards.find(a=>a.id===h.end.id);
  if(!r)return ['Daybreak','The shore answered',btn('title','Title')];
  if(r.fate==='defeat')return [r.title,'Game over   ◆   Last Stand','<h2>The beacon stayed dark.</h2><p>The Horde reached the army before the warning did.</p>'+breakdown(r)+btn('readEnding','Revisit ending')+btn('showCard','View chronicle')+btn('title','Title')];
  return [r.title,rating(r)+'   ◆   '+fame[r.rank]+'   ◆   '+r.party,'<h2>'+fateText(r)+'</h2>'+accountText(r)+'<p>'+elapsed(r.duration)+' · '+r.carried+' renown carried · '+r.falls+(r.falls===1?' death':' deaths')+'</p>'+fieldReport(r)+r.feats.map(i=>badge(i)).join('')+'<br>'+posting(r)+btn('readEnding','Revisit ending')+btn('showCard','Share chronicle',true)+btn('book','Distinctions')+btn('title','Title')]
 }
}
function vote(n){
 session.send({kind:'vote',round,id:mode==='council'?deciding:mode,n});
 for(const i of [0,1])$('#votes'+i).textContent=i===n?'Your vote · Host decides':''
}
function extraAction(a){
 if(a==='closeEndings'){panel('title');return true}
 if(a==='endings'){panel('endings');return true}
 if(a==='readEnding'||/^ending-\d+$/.test(a)){
  memory=mode==='won'?book.cards.find(r=>r.id===run.history.end.id):book.cards[mode==='card'?selectedCard:Number(a.slice(7))];
  if(memory){endingBack=mode;panel('ending')}
  return true
 }
 if(mode==='ending'&&a==='listen'){playback.listen(memory,mute?0:mix.Voice*.01);return true}
 if(mode==='ending'&&a==='endingBack'){panel(endingBack);return true}
 if(a==='board'){void leaderboard();return true}
 if(a==='submitRun'||a==='recoverScores'){
  const cards=a==='recoverScores'?book.cards:[book.cards[selectedCard]];
  for(const r of cards)if(eligible(r)&&!r.published){r.pending=true;delete r.rejected}
  persist();if(a==='recoverScores')void leaderboard();else void syncFinishes();return true
 }
 if(a.startsWith('place-')){position=+a.slice(6);panel('board');return true}
 if(guest()&&['lens','lever'].includes(mode)&&(a==='play'||a.startsWith('out-'))){vote(+(a==='out-ashes'||a==='out-lever'));return true}
 if(a==='book'){if(mode!=='book'&&mode!=='card')bookBack=mode;panel('book')}
 else if(a.startsWith('crest-')){
  const i=+a.slice(6);if(book.owned.includes(i)){book.selected=book.selected===i?-1:i;persist();const y=scene.scrollTop;panel('book');scene.scrollTop=y}
 }
 else if(a==='showCard'||a.startsWith('record-')){
  cardBack=mode;selectedCard=a==='showCard'?book.cards.findIndex(r=>r.id===run.history.end.id):+a.slice(7);fullCard=false;panel('card')
 }else if(a==='detail'){fullCard=!fullCard;panel('card')}
 else if(a==='png'){
  const link=document.createElement('a');link.download='Winter-Crossing-'+book.cards[selectedCard].seed+'.png';link.href=$('#recordArt').toDataURL();link.click()
 }else if(a==='copyText'){
  const msg=summary(book.cards[selectedCard],fullCard),out=$('#copyNote');
  const fallback=()=>{out.textContent=msg;out.style.userSelect='text'};
  if(!navigator.clipboard)fallback();else navigator.clipboard.writeText(msg).then(()=>out.textContent='Copied').catch(fallback)
 }else if(a.startsWith('choose-')){
  const n=+a.at(-1);
  if(guest())vote(n);
  else commitChoice(n)
 }else if(a.startsWith('out-'))finishRun(a.slice(4));
 else return false;
 return true
}


let hostLook,lastChat=-10,lastSpeech=null;
const bubbles=new Map();
const chat=document.createElement('aside');
chat.id='partyChat';chat.hidden=true;
chat.innerHTML='<button aria-label="Party chat">Chat</button><form hidden><div role="log"></div><input maxlength="120" autocomplete="off" placeholder="Party message" aria-label="Party message"><button>Send</button></form>';
document.body.append(chat);
const chatForm=chat.querySelector('form'),input=chat.querySelector('input'),log=chat.querySelector('div');
function openChat(on){
 chatForm.hidden=!on;chat.firstChild.textContent=on?'Close':'Chat';
 if(on){clear();input.focus();log.scrollTop=log.scrollHeight}else input.blur()
}
chat.firstChild.onclick=()=>openChat(chatForm.hidden);
input.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')openChat(false)};
chatForm.onsubmit=e=>{
 e.preventDefault();
 const words=input.value.trim().slice(0,120);if(!words||age-lastChat<.5)return;
 lastChat=age;input.value='';
 addMessage('me',run.look.name,words);
 session?.send({kind:'chat',round,words,from:'host',name:run.look.name});
 openChat(false)
};
function addMessage(from,name,words){
 const line=document.createElement('p');line.textContent=name+' · '+words;log.append(line);
 if(log.children.length>50)log.firstChild.remove();
 log.scrollTop=log.scrollHeight;
 if(from!=='me'){sound.play('message');if(chatForm.hidden)chat.firstChild.textContent='Chat ◆'}
 bubbles.set(from,{words,until:age+min(9,3+words.length/18)})
}
function bubble(id,x,y){
 const msg=bubbles.get(id);
 if(!msg||msg.until<age)return;
 c.save();c.font='bold 19px system-ui';
 const parts=msg.words.match(/.{1,27}(?:\s+|$)|.{1,27}/gu)||[];
 const w=max(...parts.map(l=>c.measureText(l).width))+30;
 x=clamp(x,w/2+6,W-w/2-6);y=max(y,parts.length*25+12-pan);
 c.fillStyle='#071226ec';c.strokeStyle='#efc57f';c.beginPath();c.roundRect(x-w/2,y-25*parts.length-10,w,25*parts.length+15,11);c.fill();c.stroke();
 c.fillStyle='#fff8e6';c.textAlign='center';parts.forEach((s,i)=>c.fillText(s,x,y-25*(parts.length-i-1)-4));c.restore()
}
const pinColors=['#8fffe4','#ffcd83','#e3afff','#9dd6ff','#ff9ba3','#dcf595'];
let mapTime=0,mapKey='';
function mapParty(){
 const members=[];
 for(const o of players.values())if(rooms[o.zone])members.push({name:esc(o.look.name),zone:o.zone,number:members.length+1,color:pinColors[members.length%pinColors.length]});
 mapKey=JSON.stringify([members,run.march.found,run.march.broken,run.march.shelters,run.march.secrets,run.march.left]);return members
}
function partyBars(w){
 let j=0;
 c.save();
 for(const o of players.values()){
  if(!rooms[o.zone])continue;
  const x=w-218,y=82+42*j,color=pinColors[j%pinColors.length];
  if(y>536)break;
  c.fillStyle='#030e20be';c.fillRect(x,y,206,39);
  c.fillStyle=color;c.fillRect(x,y,3,39);
  c.font='bold 15px system-ui';c.textAlign='left';
  c.fillText(++j+' '+o.look.name,x+8,y+16,78);
  c.fillStyle='#fff3da';c.textAlign='right';c.font='14px system-ui';
  c.fillText(rooms[o.zone].name,x+200,y+16,110);
  ['#ed5170','#ffaf56','#44c5fa'].forEach((color,i)=>{
   c.fillStyle='#243347';c.fillRect(x+8,y+21+i*5,192,3);
   c.fillStyle=color;c.fillRect(x+8,y+21+i*5,192*clamp(+o.bars[i]||0,0,1),3)
  })
 }
 c.restore()
}
function playLine(k,look){
 voices.play(k,look||run.look,true)
}
function updateRecord(h,s,coven,first=false){
 if(!first&&s<=seenSerial)return;
 seenSerial=s;
 const old=run.history;
 run.history=h;run.coven=coven;
 if(first||h.events.some((e,i)=>e.choice!==old.events[i].choice))layout();
 if(!first){
  for(const id of h.awards)if(!old.awards.includes(id)){personal.awards.push(id);grant(id)}
  if(mode==='council'&&!h.events.some(e=>e.id===deciding&&e.choice===null))panel('play')
 }
}
function partyPacket(m,id,visit){
 if(m.kind==='chat'){
  if(typeof m.words!=='string'||!m.words.trim())return true;
  if(!guest()){
   if(!players.has(id)||age-(visit.lastChat??-10)<.45)return true;
   visit.lastChat=age;
   m={kind:'chat',from:id,name:players.get(id).look.name,words:m.words.slice(0,120)};
   for(const peer of connected)if(peer!==id)session.send(m,peer)
  }
  addMessage(m.from,String(m.name).slice(0,20),m.words.slice(0,120));return true
 }
 if(guest()&&round>=0){
  if(m.kind==='record'){updateRecord(m.h,m.serial,m.coven);return true}
  if(m.kind==='notice'){say(m.words);return true}
  if(m.kind==='story'){playLine(m.key,players.get('host')?.look||hostLook);return true}
  if(m.kind==='council'&&tales[m.id]){
   deciding=m.id;panel('council');return true
  }
 }
 if(!guest()&&m.kind==='vote'&&choices.includes(mode)&&m.id===(mode==='council'?deciding:mode)&&[0,1].includes(m.n)){
  ballots.set(id,m.n);
  for(const i of [0,1])$('#votes'+i).textContent=[...ballots].filter(a=>a[1]===i).map(([key])=>players.get(key)?.look.name).join(' · ');
  return true
 }
 return false
}

// Ownership belongs to the host's crossing. Guests only borrow their loadout.
let charmRows=[],charmVersion=0;
const charmName=i=>charms[i]?.[0]||'No charm';
function wearers(){
 if(guest())return charmRows;
 return [[run.look.name,run.charm],...[...visits].map(([id,v])=>[players.get(id)?.look.name||v.name||'Companion',v.charm??-1])]
}
function refreshHealing(){
 $('[data-k="h"]').hidden=run.charm!==0;
 if(mode==='kit'&&kitPage===2){const top=scene.scrollTop;panel('kit');scene.scrollTop=top}
}
function charmChanged(){
 charmVersion++;refreshHealing()
}
function assignable(id,rows){
 // The personal reliquary never competes for a slot in the shared pool.
 return id===-1||charmPool().includes(id)&&(id===0||!rows.some(([,slot])=>slot===id))
}
function setCharm(id,visit=null){
 if(!assignable(id,wearers()))return;
 if(visit)visit.charm=id;
 else run.charm=id;
 charmChanged()
}
function foundCharm(id){
 if(guest()||run.charms.includes(id))return;
 unlock('charms',id);
 charmChanged();
 if(id===0)speech('cup');
 checkpoint()
}
function syncCharms(m,first){
 const c=m.shared;
 if(!c)return;
 const gotCup=first||c.pool.includes(0)&&!run.charms.includes(0);
 const before=run.charm;
 run.charms=c.pool;run.charm=c.slot;charmRows=c.rows;
 if(gotCup)p.heal=cap();
 if(!first&&before!==run.charm)receipt(charmIcons[run.charm]??21,charmName(run.charm),'Party assignment');
 refreshHealing()
}
function fieldNotes(){
 const notes=[
  [run.chart,'Captain’s map','Light both relays before you reach Crownwatch. Together the three fires tell the Queen the Horde is behind our lines.'],
  [run.charms.includes(0),'Inside Tomas’s reliquary','Three knocks mean someone needs help. The witches have learned the signal. Listen for a second call from the drain.'],
  [run.marks.length,'Watch seal','The captain died before these orders were signed. Keep the forgery. You may need it to clear your name.'],
  [run.caches.length,'Quartermaster’s cache','The Chain Warden has the keys. Kill him before you drop the gallery or the prisoners will die.'],
  [run.charms.includes(1),'Blood tithe','This charm heals you when you land the killing blow.'],
  [run.charms.includes(2),'Mercy seal','A perfect guard or a last-second dodge restores health.']
 ].filter(([found])=>found);
 return notes.length?'<details class="fieldnotes"><summary>Field notes · '+notes.length+'</summary>'+notes.map(([,title,note])=>'<h2>'+title+'</h2><p>'+note+'</p>').join('')+'</details>':''
}
function healingPage(){
 const rows=wearers();
 const choices=charmPool().map(i=>{
  const holders=rows.filter(r=>r[1]===i).map(r=>esc(r[0])).join(', ');
  const active=run.charm===i,can=!active&&assignable(i,rows);
  return '<article><button data-id="charm'+i+'" '+(can?'':'disabled')+' class="'+(active?'gold':'')+'">'+(active?'Wearing · ':'')+charmName(i)+'</button><p>'+(i===0?charms[i][1].replace('Use H',mobile.matches?'Tap Heal':'Use '+esc(keys.label('h'))):charms[i][1])+'</p><small>'+(holders?'Worn by '+holders:'Available')+'</small></article>'
 }).join('');
 const summary=rows.map(([name,i])=>'<p>'+esc(name)+' · '+charmName(i)+'</p>').join('');
 return split('<h2>Healing charms · One slot</h2>'+(choices||'<p>No charms recovered.</p>')+(run.charm>=0?btn('unequipCharm','Return charm'):''),
 '<h2>'+(rows.length>1?'Party assignments':'Equipped')+'</h2>'+summary+'<p>Switch to any available charm here. Switching does not refill charges.</p>'+(rows.length>1?'<p>Each hero has a personal Watch reliquary. Passive charms are shared, with one wearer each.</p>':'')+fieldNotes())
}

const finishURL='https://winter-crossing-honors.handy-staircase.workers.dev/finishes';
let leaders,position=-1;
// Preserve individual patrol and trial results even when only half an order was completed.
function orderFlags(){
 return [...quests.map(q=>won(q.id)),!!run.history.sideDone,won(29),won(30)]
  .reduce((bits,done,i)=>bits|(Number(done)<<i),0)
}
function questCredits(){
 return quests.filter(q=>won(q.id)&&(q.id!==13||won(29))&&(q.id!==15||won(30))).length+Number(!!run.history.sideDone)
}
const glossary='<h2>Glossary</h2>'+[
 ['The crossing',[
  ['Stage and region','A stage is one area between portals. A region groups stages with a shared climate and threats. The route changes with each new crossing.'],
  ['Map and relay fires','The map records travel and orders once recovered. Relays carry the warning between regions. The last beacon warns the Kingdom.'],
  ['Watch order','A regional assignment that awards renown. Side orders are optional objectives that also count toward the scorecard.'],
  ['Portal anchor','A link between two gates. Breaking it permanently cuts the return route for the party and weakens reinforcements.'],
  ['Vanguard','An enemy leading a patrol. A vanguard kill counts once per region toward the score.'],
  ['Hidden stores','Optional supplies with lasting effects. The map records the latest recovery and the benefits already earned.']
 ]],
 ['Horde, shelters and death',[
  ['Watch','One unit of time on the Horde clock. A portal crossing, death or supplied rest costs one watch. The clock does not tick while you explore.'],
  ['Horde','Enemies grow tougher as the count falls. At zero the invasion reaches full strength.'],
  ['Shelter','Each shelter supplies three rests. Respawning costs no supplies. Resting replenishes resources and resets enemies. A depleted shelter still offers training and loadout changes without spending a watch. The smith moves on.'],
  ['Sky relay','Land on the first fragile platform at either end and reach the far bank without touching other ground. One attempt per visit. Success pays for the party’s next portal trip that would cost a watch. Each bridge pays once per run.'],
  ['Death','Unspent renown is lost. Training remains. Standard runs allow retries. In Last Stand, losing the host or solo hero in the final battle ends the run.']
 ]],
 ['Combat and resources',[
  ['HP','Health. Light armor scales with Speed, plate with Vitality and cloth with all five attributes.'],
  ['ST','Stamina pays for physical actions. Speed lowers dodge cost and Vitality reduces guard drain. Fatigue raises stamina costs.'],
  ['MP','Focus fuels weapon arts and some class techniques. Intelligence increases focus and art damage. Basic hits restore focus.'],
  ['Guard and stagger','An ordinary guard admits some damage. A perfect guard can interrupt an attacker. Stagger briefly prevents an enemy from acting.'],
  ['Pressure plates and vents','Terrain affects pursuers as well as heroes. A triggered trap can break a guard or interrupt a dodge.'],
  ['Healing charm','In co-op, everyone starts with a charged Watch reliquary. It heals 44 HP and recharges on hits. Switch charms anytime in Character info → Healing. Solo heroes recover their own reliquary on the ice.']
 ]],
 ['Training and equipment',[
  ['Renown','Earned in combat and from orders. It pays for training and forging. Death costs the balance you still hold.'],
  ['Grade','F, E, D, C, B and A in ascending order. Strength governs melee weapons. Precision governs staves and crossbows.'],
  ['Class technique','A class-specific action chosen at creation. Changing equipment preserves your technique.'],
  ['Fighting style','Training for one weapon type. The style and weapon each cap one grade below their governing attribute. Style training unlocks arts.'],
  ['Weapon art','A special action trained up to the style grade. Casting at a lower grade saves focus. Each grade above F holds one art. F can hold several.'],
  ['Forge','The smith uses iron and renown to improve damage or armor resistance. An art loses 15% power per grade above the weapon, up to 60%.']
 ]],
 ['Co-op and legacy',[
  ['Party','The host owns the world and initiates rests. The first forward crossing of each main gate costs one watch for the group. Repeat trips cost extra.'],
  ['Shared rewards','Party members earn equal renown. A picked-up equipment drop belongs to its collector. Guests retain their character progress while story choices stay in the host world.'],
  ['Reputation and standing','Decisions shape how the soldier is remembered. Unspent renown at the commander encounter determines how far that account travels.'],
  ['Scorecard','A record of the run. Its grade measures performance independently of reputation. Distinctions unlock titles and badges.']
 ]]
].map(([title,entries])=>'<details><summary>'+title+'</summary>'+entries.map(([term,meaning])=>'<p><b>'+term+'</b> · '+meaning+'</p>').join('')+'</details>').join('');
const rules='<h2>Scoring</h2><details><summary>How to earn 100 points</summary>'+
 '<p><b>Beacon · 20</b> for victory.</p><p><b>Vanguards · 20</b> at 5 per region.</p>'+
 '<p><b>Quests · 20</b> at 4 per credited side order or optional passage. Two orders also require their paired challenge case.</p>'+
 '<p><b>Pace · 20</b> through ten minutes plus two per main stage. Each additional two minutes or part thereof costs one point.</p>'+
 '<p><b>Survival · 10</b> less two per death.</p><p><b>Restraint · 10</b> less two per A-grade attribute.</p>'+
 '<p>S 100 · A 90–99 · B 80–89 · C 70–79 · D 60–69 · E below 60 · F defeat</p></details>';
function breakdown(r){
 return '<h2>Execution · '+rating(r)+'</h2><p>'+Object.entries(points(r)).map(([k,v])=>k+' '+v+'/'+maximum[k]).join(' · ')+'</p><p>'+(r.lastStand?'Last Stand':'Standard')+' · Full pace bonus through '+par(r)+' min</p>'
}
function eligible(r){
 return !slice&&r?.stages&&r.id&&!r.companion&&['home','lever','ashes'].includes(r.fate)
}
function posting(r){
 if(!eligible(r))return r.companion?'<p>The host records the party’s finish.</p>':'';
 const text=r.published?'Saved to the leaderboard as '+esc(r.published):r.rejected?'Score rejected. Your chronicle is saved here.':r.pending?'Waiting to sync · Your score will retry automatically.':'Share this earlier win publicly under your hero’s name.';
 return '<div id="scoreSync" role="status"><p>'+text+'</p>'+(!r.published?btn('submitRun',r.pending||r.rejected?'Retry score':'Publish score'):'')+'</div>'
}
function entryForm(r){
 return !r.stages?'<p>Legacy chronicle</p>':breakdown(r)+posting(r)
}
function runDetails(r){
 const info=[r.build,r.gear,r.arts,r.stats?.map((v,i)=>statNames[i]+' '+grades[v]).join(' · '),
  r.stages+' stages · '+r.kills+' kills · '+r.quests+' side orders',
  r.earned+' renown earned · '+r.spent+' spent · '+r.lost+' lost'];
 return info.filter(Boolean).map(x=>'<p>'+esc(x)+'</p>').join('')
}
// The chronicle is also the durable outbox. A lost response can be retried
// safely because the server stores a single row per crossing ID.
let syncing=null,retryTimer,retryDelay=5000;
function syncFinishes(){
 if(syncing)return syncing;
 clearTimeout(retryTimer);
 if(!book.cards.some(r=>eligible(r)&&r.pending))return Promise.resolve();
 syncing=flushFinishes().finally(()=>{
  syncing=null;
  if(book.cards.some(r=>eligible(r)&&r.pending)){
   retryTimer=setTimeout(syncFinishes,retryDelay);retryDelay=min(120000,retryDelay*2)
  }else retryDelay=5000
 });
 return syncing
}
async function flushFinishes(){
 for(const r of book.cards.filter(r=>eligible(r)&&r.pending)){
  // Send only the scorecard, never a save, invitation or browser identifier.
  const name=String(r.name||'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,20)||'Soldier';
  try{
   const res=await fetch(finishURL,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({username:name,card:{...r,name}}),signal:AbortSignal.timeout(12000)});
   if(res.status===400||res.status===413){r.rejected=true;delete r.pending}
   else{
    if(!res.ok)break;
    const result=await res.json();
    if(typeof result.listed!=='boolean')break;
    r.published=result.username||name;delete r.pending;delete r.rejected
   }
   persist();
   if((mode==='card'&&book.cards[selectedCard]===r)||(mode==='won'&&run.history.end?.id===r.id)){
    const status=$('#scoreSync');if(status)status.outerHTML=posting(r)
   }
  }catch{break}
 }
}
addEventListener('online',syncFinishes);
async function leaderboard(){

 leaders=null;position=-1;panel('board');await syncFinishes();
 try{
  const res=await fetch(finishURL,{signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error();leaders=await res.json()
 }catch{leaders=false}
 if(mode==='board')panel('board')
}
function standings(){
 const r=leaders?.[position]?.card;
 const past=book.cards.filter(r=>eligible(r)&&!r.published&&!r.pending&&!r.rejected).length;
 const recovery=past?'<p>Earlier victories on this browser can be posted with their hero names and story choices.</p>'+btn('recoverScores','Publish earlier wins ('+past+')'):'';
 const list=leaders===false?'Unavailable. '+btn('board','Try again'):!leaders?'Reading the rolls…':!leaders.length?'No finishes posted yet.':leaders.map(({username,score,card},i)=>'<div class="record">'+btn('place-'+i,(i+1)+' · '+esc(username),position===i)+'<div><b>'+rating(card)+'</b>'+card.party+' · '+elapsed(card.duration)+'</div></div>').join('');
 return ['Leaderboard','Top 25   ◆   Faster time breaks ties',btn('title','Title')+(r?'<div class="folio"><canvas id="recordArt"></canvas><article><h2>'+esc(leaders[position].username)+'</h2>'+breakdown(r)+runDetails(r)+'<p>'+esc(summary(r,true)).replaceAll('\n','<br>')+'</p>'+btn('place--1','All finishes')+'</article></div>':'<p>Solo and co-op victories are recorded automatically under the host hero’s name. Cards include party hero names, deaths, side missions and story choices.</p>'+recovery+list)]
}

function stampSnare(){
 stamp(c,21,hue(run.look),p.snare.x-cam,Y-p.snare.y-9,155,42)
}
function useTechnique(){
 const k=run.look.kit;
 const bind=(e,t)=>{
  if(guest())session.send({kind:'effect',round,i:mobs.indexOf(e),type:'stun',duration:t});
  else applyEffect(e,'stun',t,p.x,p.dir)
 };
 if(p.snare){
  const s=p.snare,target=mobs.find(e=>e.hp&&abs(e.x-s.x)<88&&abs(e.y-s.y)<95);
  if(target){bind(target,2.3);spark(s.x,Y-s.y-65,144,hue(run.look));sfx('block')}
  if(target||clock>s.until)p.snare=null
 }
 if(p.hurt||p.swing)return;
 if(k===2&&p.dash&&press.has('j')){
  const target=mobs.find(e=>e.hp&&abs(e.x-p.x)<190&&abs(e.y-p.y)<140);
  if(target){p.dir=Math.sign(target.x-p.x)||p.dir;p.dash=0;p.v=0;bind(target,1.3);p.heavy=false;queued=.3;held.delete('j');p.charge=0}
 }
 if(!p.guard)return;
 if(p.ground&&[0,1,5].includes(k)&&press.has('w')&&p.st>=strain(20)){
  p.st-=strain(20);p.buffer=p.grace=0;p.ground=p.guard=false;p.jumping=true;
  p.vy=[1060,820,0,0,0,930][k];p.riding=null;
  if(k===1)p.boundUntil=clock+.39;
  if(k===5){
   for(const e of mobs)if(e.hp&&abs(e.x-p.x)<168&&abs(e.y-p.y)<145)wound(e,attackPower(),p.dir,850,true);
   emit({id:1,hue:hue(run.look),arc:run.look.weapon,x:p.x+p.dir*56,y:Y-p.y-106,size:212,d:p.dir,rise:true,heavy:true,t:.27,life:.27});
   p.entryStride=p.linkOut=p.linkFrom=0;p.cut=2;p.airStrike=true;p.blocked=true;p.connected=true;p.swing=.01;p.wind=.12;p.end=.39;p.airCuts=4
  }
  sfx('dodge')
 }else if(k===3&&press.delete('q')&&p.focus>=36){
  p.focus-=36;p.pendingArt=0;
  for(const e of mobs)if(e.hp&&abs(e.x-p.x)<305&&abs(e.y-p.y)<220)bind(e,2);
  showArt({art:18,hue:hue(run.look)},p.x,Y-p.y-80,1,580,.6);sfx('spell')
 }else if(k===4&&p.ground&&press.has('j')&&p.focus>=20){
  held.delete('j');p.charge=queued=0;p.focus-=20;
  p.snare={x:p.x+55*p.dir,y:p.y,until:clock+12};sfx('block')
 }
}
// Both collision and painting sample the same party tide, even on a remote shore.
const westIce=1490,eastIce=5610;
function floe(i,t){
 if(zone===30){
  const fixed=i%2===0;
  return {x:1810+385*i,h:fixed?42:11+130*Math.cos(t*1.22+i*2.17),w:fixed?268:246,fixed}
 }
 const a=i*2.41+t*(.94+i%3*.19);
 return {x:1810+385*i+Math.sin(a)*51,h:41+[0,30,10,43,4][i%5]+19*Math.cos(a*1.27),w:[250,222,263,236][i%4]}
}
function strait(seed){
 // Reserve 28 for the branching story passage. Trials never enter the critical path.
 routes[28]=[];vents[28]=[];
 for(const id of [29,30]){
  const sky=id===30,tier=sky?3:1;
  const pool=road.map(i=>rooms[i]).filter(r=>r.tier===tier&&!r.fire&&r.id!==11);
  const parent=pool[(seed>>>(sky?10:3))%pool.length];
  let x=1420;
  while(x<parent.width-550&&(parent.shafts?.some(a=>abs(a.cx-x)<215)||abs(parent.signal-x)<220||parent.doors.some(d=>abs(d.x-x)<310)||routes[parent.id].some(b=>abs(b.x-x)<230)||vents[parent.id].some(v=>abs(v.x-x)<260)))x+=195;
  parent.doors.push({to:id,x,y:0});
  const lineup=sky?[['k',970],['b',1160],['b',2195],['b',3350],['b',4505],['b',5830],['g',6270]]:
   [['g',665],['k',907],['g',1175],['k',5910],['h',6110],['g',6315],['k',6500]];
  if(seed&4)lineup.at(-1)[0]=sky?'b':'g';
  lineup.forEach((pair,j)=>pair[1]+=((seed>>>(3*j))%127)-63);
  rooms[id]={id,tier,depth:parent.depth+1,biome:parent.biome,width:7100,trial:true,
   name:sky?'Gallows Rise':'Splinter Strait',scene:sky?'sky':'sound',snow:sky?.19:0,
   line:sky?'The lift crew cut the brakes to keep the Horde off the tower.':'We took back the flares the knife gang stole.',
   ledges:[[495,110,280],[878,219,270],[6105,116,315]],cache:[6630,0,200],lineup,captain:-1,
   doors:[{to:parent.id,x:115,y:0},{to:parent.id,x:6970,y:0,returnGate:true}]};
  routes[id]=[];vents[id]=[];active.push(id)
 }
 for(const id of [1,2,4,7,10,20,23,25,27]){
  const pack=rooms[id].lineup;
  pack[1][0]='g';pack[pack.length-2][0]='k'
 }
}
function soundArt(){
 const t=tide(),a=westIce-cam,b=eastIce-cam;
 if(a>W||b<0)return;
 c.save();c.beginPath();c.rect(a,Y-155,b-a,530);c.clip();
 const water=c.createLinearGradient(0,Y+52,0,Y+156);
 water.addColorStop(0,'#376999');water.addColorStop(.16,'#163960');water.addColorStop(1,'#040e25');
 c.fillStyle=water;c.fillRect(a,Y+55,b-a,320);
 c.globalAlpha=.37;
 for(let j=0;j<155;j+=low?6:3){
  const wave=9*Math.sin(j*.38+t*2)+6*Math.sin(j*2-t);
  c.drawImage(art.reach,8,1115-j*.8,1228,4,-30-cam*.04+wave,Y+55+j,W+375,low?6:3)
 }
 c.globalAlpha=1;
 // Narrow bands of reflected sky over the deep channel.
 for(let j=0;j<(low?65:195);j++){
  const x=(j*313.4-cam*.56+7500)%1780-105+Math.sin(j+t)*23;
  const y=Y+55+j*j%139+3*Math.sin(t*2+j);
  c.fillStyle=j%3?'#98dfff47':'#08183e80';c.fillRect(x,y,6+16*(1+Math.cos(t*2+j)),1+j%2)
 }
 for(let i=0;i<10;i++){
  const {x,h,w}=floe(i,t),u=x-cam;
  if(u< -175||u>W+175)continue;
  c.drawImage(art.floes,0,[158,510,875][i%3],1254,234,u-w/2,Y-h-19,w,h+105);
 }
 c.globalAlpha=.38;
 c.fillStyle=water;c.fillRect(a,Y+55,b-a,320);
 for(let j=0;j<5;j++){
  c.beginPath();
  for(let u=-10;u<W+12;u+=8)c.lineTo(u,Y+55+j*5+Math.sin((u+cam)*.037+t*2+j)*2+Math.sin(u*.11-t+j));
  c.strokeStyle=j===0?'#e0ffff':'#79cbff66';c.stroke()
 }
 c.restore();
 for(const edge of [a,b]){
  c.save();c.translate(edge,Y);c.scale(edge===a?1:-1,1);
  c.drawImage(art.floes,907,510,347,234,-80,-10,89,108);c.restore()
 }
}
function ambusher(e,dt,dist){
 const spring=e.type==='springheel',reach=spring?285:188;
 if(!e.t){
  e.dir=p.x<e.x?-1:1;
  if(dist>reach||e.cd>0&&dist<123){
   const speed=dist>reach?(e.reinforcement&&room.chase?573:256):-158;
   e.x=clamp(e.x+e.dir*speed*dt,52,right-52);
   e.phase+=abs(speed)*dt/55;e.moving=true
  }else if(e.cd<=0){
   e.turn++;e.t=.001;e.done=e.touch=false;
   e.wind=spring?.63:e.turn%2?.58:.43;
  }
  return
 }
 e.t+=dt;
 if(!e.done){
  // Give ground before the thrust. Commit to the original facing so rolls can punish it.
  if(!spring&&e.t<e.wind*.52)e.x=clamp(e.x-e.dir*dt*224,52,right-52);
  if(e.t<e.wind)return;
  e.done=true;e.v=e.dir*(spring?1590:1310);
  if(spring)e.vy=422;
  sfx('strike')
 }
 const elapsed=e.t-e.wind;
 if(!e.touch&&elapsed>.045&&elapsed<(spring?.49:.27)&&dist<133&&(spring?(p.x-e.x)*e.dir>=-24&&abs(p.y-e.y)<114:horizontalReach(e,133,114))){
  e.touch=true;hurt(e,e.x,spring?17:14)
 }
 if(elapsed>(spring?.72:.55)){e.t=0;e.cd=spring?.86:.57}
}
function drawFae(e,x,y,d){
 const spring=e.type==='springheel',q=e.t-e.wind;
 const moving=e.moving&&e.hp&&e.stun<=0;
 const frame=!e.hp||e.stun>0?5:e.t?(e.done?(q>(spring?.49:.27)?0:4):3):moving?[0,1,2,1][Math.floor(e.phase*2)%4]:0;
 const [sx,sy,w,h,anchor]=[[56,100,393,362,262],[535,63,477,398,237],[1065,68,380,397,205],
 [46,530,429,463,238],[422,605,645,372,337],[1075,565,455,430,237]][frame];
 const z=(spring?.384:.353)*(e.elite?1.24:1);
 c.save();c.translate(x,y-(moving?abs(Math.sin(e.phase*Math.PI))*8:0));c.scale(d*z,z);
 if(spring&&!low&&e.flash<=0)c.filter='hue-rotate(42deg) saturate(1.35)';
 if(!e.hp)c.rotate(min(1.24,e.dead*4));
 else if(frame===3)c.rotate((spring?-.14:.18)*e.t/e.wind);
 else if(frame===4)c.rotate(-.1+q*.43);
 else if(!moving)c.scale(1,1+.012*Math.sin(age*4+e.x*.04));
 if(frame===3||frame===4){
  // The knife in the thrust reaches into the adjacent cell above the planted boot.
  c.beginPath();
  if(frame===3){c.rect(-anchor,-h,w,182);c.rect(-anchor,-h+182,370,94);c.rect(-anchor,-h+276,w,h-276)}
  else {c.rect(-anchor,-h,w,208);c.rect(63-anchor,208-h,w-63,h-208)}
  c.clip()
 }
 c.drawImage(art.goblins,sx,sy,w,h,-anchor,-h,w,h);
 c.restore()
}
function practice(kit){
 const look={...fresh(),name:'Watch',kit,weapon:defaults[kit],armor:suits.indexOf(schools[kit][4]),point:schools[kit][2],form:slice===29?3:2};
 voices.reset();init(false,look);
 enter(slice,rooms[slice].doors[0].to);panel('play');
 if(!heard.has(slice)){heard.add(slice);speech(slice===29?'strait':'skyway')}
}
const heard=new Set();
function skyArt(){
 const t=tide();
 for(let i=0;i<10;i++){
  const {x,h,w,fixed}=floe(i,t),u=x-cam,y=Y-h;
  if(u< -190||u>W+190)continue;
  c.save();
  for(const d of [-1,1])c.drawImage(art.crossings,695,606,42,382,u+d*(w/2-8)-9,y-980,18,992);
  if(fixed)c.filter='saturate(.58) hue-rotate(155deg)';
  else if(h<10&&Math.sin(t*1.22+i*2.17)>0)c.filter='hue-rotate(-32deg) brightness('+(1.45+.4*Math.cos(t*16))+')';
  c.drawImage(art.lift,u-w/2-7,y-6,w+14,w*.245);
  c.restore()
 }
 const fog=c.createLinearGradient(0,Y+28,0,Y+174);
 fog.addColorStop(0,'#451b4d00');fog.addColorStop(.55,'#452948cc');fog.addColorStop(1,'#1c1232');
 c.fillStyle=fog;c.fillRect(0,Y+28,W,260);
 if(!low)for(let j=0;j<60;j++){
  const p=(t*.37+j*.61)%1;
  c.fillStyle='rgba(255,186,128,'+(.62*Math.sin(p*Math.PI))+')';
  c.fillRect((j*167+8200-cam*.7+p*102)%(W+90),Y+186-p*195,2,4)
 }
}
function winRelay(){
 const m=run.march;
 if((m.skyWins??=[]).includes(zone))return;
 m.skyWins.push(zone);m.freeTrips=(m.freeTrips||0)+1;
 tellParty('Sky relay secured · Next paid crossing is free');publish();checkpoint()
}
function travelWatch(){
 if(run.march.freeTrips>0){run.march.freeTrips--;tellParty('Sky relay · No watch spent');return}
 spendWatch(1)
}
function spendWatch(n){
 if(slice||guest()||won(11))return;
 const m=run.march,before=m.left;
 advance(m,n);
 if(restCount===null)announceMarch(before,m.left)
}
const targetSizes={whale:[118,260],hound:[68,95],bat:[46,90],shell:[65,172],cutpurse:[43,126],springheel:[43,126]};
const normalSize=[47,164];
// Sweep the space between the boots and the downward weapon tip. Resolve
// before enemy attacks, with one damage budget across the fall and landing.
function plungeSweep(old){
 const id=run.look.weapon;
 let tip;
 for(const e of mobs){
  if(!e.hp||!sameLayer(e)||p.contacts.has(e)||e.morph>0||abs(e.x-p.x)>240)continue;
  const [width,height]=targetSizes[e.type]||normalSize;
  if(old<e.y+height*.42||p.y>e.y+height+135)continue;
  if(!tip){
   const line=bladeLine(art,p,id,p.swing,age);
   const scale=sizes[run.look.size];
   const x=(id<3?line[2]:line[0])*p.dir*widths[run.look.frame]*scale;
   const down=(id<3?-line[3]:line[1])*scale;
   tip={x:clamp(x,-98,98),reach:clamp(down,0,135)}
  }
  const dx=e.x-p.x;
  if(dx<min(0,tip.x)-width-6||dx>max(0,tip.x)+width+6||p.y-tip.reach>e.y+height)continue;
  p.contacts.add(e);
  wound(e,Math.round(forgedPower()*plunge[id][1]),Math.sign(dx)||p.dir,532,true)
 }
}
// Sample the same grip and blade used for rendering. The contact window includes
// the leading edge and recovery, with closer bodies intercepting first.
function bladeSweep(before){
 if(p.blocked)return;
 const id=run.look.weapon,heavy=p.charged,launch=p.cut===2,air=p.airStrike;
 const start=max(before,.6*p.wind),end=min(p.swing,p.wind+.39*(p.end-p.wind));
 const sx=p.dir*widths[run.look.frame]*sizes[run.look.size],sy=sizes[run.look.size];
 const candidates=mobs.filter(e=>e.hp&&sameLayer(e)&&!p.contacts.has(e)&&(e.x-p.x)*p.dir>=-22&&abs(e.x-p.x)<430&&abs(e.y-p.y)<380)
  .sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x));
 if(!candidates.length)return;
 const base=attackPower(),n=max(1,Math.ceil((end-start)/min(.006,p.wind*.045)));
 for(let j=0;j<=n;j++){
  const at=start+(end-start)*j/n;
  const [x,y,u,v]=bladeLine(art,p,id,at,age);
  for(const e of candidates){
   if(p.contacts.has(e))continue;
   const [width,height]=targetSizes[e.type]||normalSize;
   const r=width+(id===1?15:7),h=height*.5+11;
   const ax=(p.x+x*sx-e.x)/r,ay=(p.y+y*sy-e.y-height*.5)/h;
   const dx=(u-x)*sx/r,dy=(v-y)*sy/h;
   const f=clamp(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
   if((ax+f*dx)**2+(ay+f*dy)**2>1)continue;
   p.contacts.add(e);
   const hit=id===0?base+Math.round((heavy?35:launch?12:air?14:0)*mastery()):Math.round(base*(heavy?2.3:launch?1.52:air?1.35:1));
   if(!wound(e,hit,p.dir,launch?790:id===1&&heavy?260:0,heavy,air)){p.blocked=true;return}
   if(launch&&e.hp&&e.type!=='whale')p.pursuit=clock+.32;
   if(!guest()){freeze=max(freeze,id===1?.065:id===0?.036:.021);shake=max(shake,id===1?8:3)}
   if(id===1&&!guest()&&e.type!=='whale'&&!e.elite&&!launch){e.v=p.dir*(heavy?640:325);e.stun=max(e.stun,.36)}
   p.focus=min(focusMax(),p.focus+11);if(run.charm===0)p.heal=min(cap(),p.heal+.10)
  }
 }
}
const vaults=[
 ['Rime pennant','Shelter from the squall behind a raised guard.','The outriders’ knot lets you brace against squalls without guarding.','a6dfff',21],
 ['Alchemist’s filter','Jump above the rising poison.','The glass workers’ filter protects you from low poison clouds while grounded.','8dffae',19],
 ['Mute clapper','Ring the bell before its echo strikes.','The broken clapper silences the echo that drains your focus.','e3a4ff',18],
 ['Governor gear','Move aside when the furnace sparks fall.','The lift crew’s governor stops the furnace from scattering burning slag.','ffad59',17]
];
function relief(seed){
 for(const id of road)if(id!==11)buildTrails(seed,rooms[id],routes[id],vents[id],beacons.includes(id));
 const annex=rooms[13];
 annex.fire=520;
 annex.lineup=annex.lineup.map(([code,x])=>[code,annex.width-x]);
 for(const id of [3,7,15]){
  const r=rooms[id];
  if(id===15)r.guards=[];
  r.guards.push(['bat',r.tower.at(-2)],['cutpurse',r.tower[3]])
 }
}
// Wing bridges remain personal. Pressure plates share a sector clock across the party.
function trip(tile){
 if(!traps.has(tile)){
  traps.set(tile,clock);
  if(!distant&&!p.footing.has(tile)){
   p.footing.set(tile,{start:clock});
   if(abs(p.x-tile[0])<750&&abs(p.y-tile[1])<520)sfx('block')
  }
 }
 return clock-traps.get(tile)-tileDelay(tile)
}
const tileDelay=tile=>tile[4]==='strip'?.26:tile[3]==='barbs'?.56:tile[3]==='fall'?.67:1.65;
function updateFooting(){
 if(!guest())for(const [tile,start] of traps)if(!p.footing.has(tile))p.footing.set(tile,{start});
 for(const [tile,state] of p.footing){
  const [x,h,w,kind]=tile,elapsed=clock-state.start-tileDelay(tile);
  if(elapsed<0)continue;
  if(elapsed>2.6){p.footing.delete(tile);continue}
  if(!state.spent){
   state.spent=true;
   if(abs(p.x-x)<740&&abs(p.y-h)<520){
    sfx(kind==='barbs'?'strike':'shatter');
    spark(x,Y-h,104,kind?'fc8358':'90ffff')
   }
   if(kind!=='barbs'&&p.ground&&p.y===h&&abs(p.x-x)<=w/2){p.ground=false;p.grace=0;p.vy=-165;p.jumps=1}
  }
  if(kind==='barbs'&&elapsed<.36&&abs(p.x-x)<w*.48&&p.y>=h-8&&p.y<h+65&&!state.hit){
   state.hit=true;hurt({hp:0},x,18+room.tier*3)
  }
 }
}
function fragileArt(below){
 for(const tile of room.fragile||[]){
  const [cx,h,w,kind]=tile,x=cx-cam-w/2,y=Y-h;
  if((h<0)!==below||x>W||x+w<0||y+pan< -120||y+pan>900)continue;
  const state=p.footing.get(tile),t=state?clock-state.start:0,delay=tileDelay(tile),elapsed=t-delay;
  c.save();
  if(state?.spent&&kind!=='barbs'){
   if(elapsed<.32){c.translate(0,elapsed*elapsed*1380);c.globalAlpha=max(0,1-elapsed/.32)}
   else if(elapsed<2.18){c.restore();continue}
   else c.globalAlpha=clamp((elapsed-2.18)/.42,0,1)
  }
  if(state&&!state.spent)c.translate(Math.sin(t*68)*3*t/delay,2*t/delay);
  if(!kind){
   if(!low){c.shadowColor='#03344a';c.shadowBlur=8}
   c.drawImage(art.wingstep,0,110,2172,485,x,y-w*.043,w,w*.31);
   c.shadowBlur=0;
   if(state&&!state.spent){
    c.globalAlpha=.45+.44*Math.cos(19*t);
    c.globalCompositeOperation='lighter';c.drawImage(art.wingstep,0,110,2172,485,x,y-w*.043,w,w*.31)
   }
  }else{
   if(tile[4]!=='strip')shelf(cx,h,w);
   c.globalAlpha=state&&!state.spent?.95:.69;
   c.drawImage(art.fault,x+3,y-6,w-6,39);
   if(kind==='barbs'&&state){
    const spike=elapsed<0?min(13,t*24):68*clamp(min(elapsed*22+.19,(.4-elapsed)*9),0,1);
    if(spike>0){c.translate(x,y+2);c.scale(1,-1);c.drawImage(art.teeth,0,0,w,spike)}
   }
  }
  c.restore()
 }
}
function shelf(cx,h,w){
 const x=cx-cam-w/2,y=Y-h,t=room.tier;
 if(x>W+40||x+w< -40||y+pan>850||y+pan< -190)return;
 if(t===3){
  for(const d of [13,w-23])c.drawImage(art.crossings,695,606,42,382,x+d,y-292,10,296);
  c.drawImage(art.lift,x,y-6,w,60);return
 }
 const [top,height,dy]=[[231,66,14],[95,52,7],[160,62,8]][t],k=art.deck.width/310;
 c.drawImage(art.supports,[2,0,1][t]*724+8,144,703,509,x+w*.12,y+6,w*.76,w*.33);
 c.drawImage(art.deck,13*k,top*k,284*k,height*k,x,y-dy*w/284,w,height*w/284)
}
let caveSky;
function cellar(){
 if(!room.hatch)return;
 const t=room.tier,def=vaults[t];
 if(p.y>=0){
  for(const {cx} of room.shafts){
   const x=cx-cam;if(x< -180||x>W+180)continue;
   c.save();c.globalAlpha=.87;c.drawImage(art.watch,25,0,384,560,x-49,Y-96,98,112);
   stamp(c,7,def[3],x,Y-38,72,72,1,age*.4);c.restore()
  }
 }
 // Let the shafts show through the underside of the ice as the camera follows the fall.
 const reveal=clamp((35-pan)/158,0,1);
 if(!reveal)return;
 const y=Y-room.depthFloor;
 if(caveSky?.tier!==t){
  caveSky=document.createElement('canvas');caveSky.width=1254;caveSky.height=604;caveSky.tier=t;
  const g=caveSky.getContext('2d'),fade=g.createLinearGradient(0,0,0,604);
  g.drawImage(art.vaults,0,Math.floor(t*313.5)+5,1254,302,0,0,1254,604);
  fade.addColorStop(0,'transparent');fade.addColorStop(.23,'black');fade.addColorStop(.73,'black');fade.addColorStop(1,'transparent');
  g.globalCompositeOperation='destination-in';g.fillStyle=fade;g.fillRect(0,0,1254,604)
 }
 c.save();
 c.globalAlpha=reveal;
 const shade=c.createLinearGradient(0,Y+45,0,y+65);
 shade.addColorStop(0,'#06142800');shade.addColorStop(.16,'#061428');shade.addColorStop(1,'#01020b');
 c.fillStyle=shade;c.fillRect(-30,Y+45,W+60,y-Y+740);
 c.globalAlpha=.89*reveal;c.drawImage(caveSky,-W*.03-cam/room.width*W*.23,Y-42,W*1.3,y-Y+111);
 c.restore();
 if(p.y>=0)return;
 for(const [x,h,w] of room.steps){
  if(w>900)c.drawImage(art.shores,0,t*181+1,2172,179,x-cam-w/2,y-16,w,195);
  else shelf(x,h,w)
 }
 fragileArt(true);
 room.shafts.forEach(({stash},i)=>{
  if(!run.march.secrets.includes(zone+i*100)){
   stamp(c,def[4],def[3],stash-cam,y-84,149,149,1,age*.25);loot(22,stash-cam,y)
  }
 })
}
function retrieve(i){
 const key=zone+i*100;
 if(run.march.secrets.includes(key))return;
 run.march.secrets.push(key);
 const t=room.tier,def=vaults[t];
 renown(5+t*2);tellParty(def[0]+' · +'+(5+t*2)+' renown');
 checkpoint()
}
function chamber(){
 const down=p.ground&&p.y===0&&room.shafts.find(a=>abs(p.x-a.cx)<85);
 const i=room.shafts.findIndex((a,j)=>p.ground&&p.y===room.depthFloor&&abs(p.x-a.stash)<100&&!run.march.secrets.includes(zone+j*100));
 if(!down&&i<0){
  if(p.y>=0)return false;
  const k=drops.findIndex(d=>abs(d.x-p.x)<122&&abs((d.y||0)-p.y)<75);
  if(k>=0){
   prompt='Take';anchor=[drops[k].x,drops[k].y||0];
   if(press.delete('e')){if(guest())session.send({kind:'grab',round,uid:drops[k].uid});else claim(drops.splice(k,1)[0])}
  }
  return true
 }
 prompt=down?'Descend':'Recover';anchor=[down?down.cx:room.shafts[i].stash,p.y];
 if(press.delete('e')){
  if(down){p.x=down.cx;p.y=-22;p.vy=-165;p.ground=false;p.grace=0;p.v=0;sfx('snow')}
  else if(guest())session.send({kind:'secret',round,i});else retrieve(i)
 }
 return true
}
function vaultNotes(){
 const log=run.march.secrets;
 const latest=rooms[log.at(-1)%100];
 const notes=vaults.map(([name,,lore],t)=>log.some(i=>rooms[i%100]?.tier===t)?'<p><b>'+name+'</b> · '+lore+'</p>':'').join('');
 return '<article><h2>Hidden stores · '+log.length+' recovered</h2>'+(latest?'<p>Last found in '+latest.name+'</p>':'')+notes+'</article>'
}
function regionHazard(dt,draw,mob=null){
 const uActor=mob||p;
 if(!room.hatch||uActor.y<0)return;
 const push=force=>{
  if(mob)mob.x=clamp(mob.x+force*dt,46,right-46);
  else p.x=clamp(p.x+force*dt,46,right-46)
 };
 const drain=amount=>{
  if(mob){mob.cd=max(.45,mob.cd);mob.broken=.55;mob.dodge=0;mob.recover=.65}
  else p.focus=max(0,p.focus-dt*amount)
 };
 const hit=(x,n)=>mob?terrainHit(mob,x,n*2,160,'zoneHitUntil'):hurt({hp:0},x,n);
 const [gx,gy,,side,phase]=room.squall;
 const beat=(tide()+phase)%5.8;
 if(room.tier===0&&beat<2.9){
  if(draw){
   c.save();c.translate(gx-cam,Y-gy);c.scale(-side,1);c.globalAlpha=.75*Math.sin(Math.PI*beat/2.9);
   for(let i=0;i<11;i++)c.drawImage(art.crossings,236,153,388,325,260-((beat*1.26+i*.39)%1)*690,111-i*37,192,19);
   c.restore()
  }else if(beat>.68&&beat<2.55&&!uActor.dash&&!uActor.guard&&abs(uActor.x-gx)<350&&abs(uActor.y-gy)<190)push(side*(uActor.ground?80:169))
 }
 if(room.tier&&beat>2&&(!draw||abs(gx-cam-W/2)<W/2+420)){
  const kind=room.tier,active=beat>3.6&&beat<4.49;
  if(draw){
   c.save();c.globalAlpha=active?.96:.53*clamp(min(beat-2,5.4-beat),0,1);
   if(kind===2)stamp(c,7,'d39aff',gx-cam,Y-gy-65,active?493:124,active?256:130,1,beat);
   else{
    const height=active?246:49+14*Math.sin(beat*14);
    c.drawImage(art.vents,kind===1?0:630,627,619,616,gx-cam-109,Y-gy-height+10,218,height)
   }
   c.restore()
  }else if(active&&!uActor.dash&&uActor.y>=gy-12&&uActor.y<gy+(kind===2?145:210)&&abs(uActor.x-gx)<(kind===2?210:73)){
   if(kind===2){if(!uActor.guard)drain(26)}
   else hit(gx,kind===1?11:17)
  }
 }
 const t=room.tier,x=room.threat,u=x-cam,q=(tide()+zone*.67)%6;
 const bell=routes[zone][0];
 const protectedHere=!mob&&run.march.secrets.some(id=>rooms[id%100]?.tier===t);
 const live=q>3.9&&q<5.35&&!(t===2&&bell?.until>clock);
 const width=[310,190,420,175][t],h=[570,118,370,670][t];
 if(t===3&&run.march.secrets.some(id=>rooms[id%100]?.tier===3))return;
 if(draw){
  if(u< -500||u>W+500||q<2.24||t===2&&bell?.until>clock)return;
  c.save();c.globalAlpha=live?.9:.52*clamp(q-2.24,0,1);
  if(!t){
   for(let i=0;i<10;i++)c.drawImage(art.crossings,236,153,388,325,u+240-((q*1.35+i*.31)%1)*620,Y-47-56*i,178,25)
  }else if(t===1){
   for(const d of [-1,1])c.drawImage(art.vents,0,627,625,626,u-205+(d+1)*90,Y-(live?125:31),230,live?143:48)
  }else if(t===2){
   stamp(c,7,'ca85ff',u,Y-145,live?840:173,live?450:160,1,q)
  }else{
   for(let i=0;i<7;i++){
    const v=(q*1.54+i*.27)%1;
    c.drawImage(art.vents,630,628,620,616,u-188+49*i,Y-770+v*(live?778:440),86,115)
   }
  }
  c.restore();return
 }
 if(!live||abs(uActor.x-x)>width||uActor.y>=h||uActor.dash)return;
 if(t===0){if(!uActor.guard&&!protectedHere)push(uActor.ground?-148:-235)}
 else if(t===2){if(!uActor.guard&&!protectedHere)drain(29)}
 else if(t===1?(!protectedHere||!uActor.ground):Math.abs((q*1.54+(Math.round((uActor.x-x+145)/49))*.27)%1*778-710+uActor.y)<96&&!protectedHere)hit(x,t===1?11:21)
}
init();panel('wake');void syncFinishes();
let last=performance.now(),frames=0,mark=last,rosterTime=0;
function frame(t){
 const dt=clamp((t-last)/1000,0,.06);last=t;const paused=stopped();if(!paused)age+=dt;else clear();
 frames++;if(t-mark>=600){fps=Math.round(1000*frames/(t-mark));frames=0;mark=t}
 if(!paused&&session&&!run.history.end&&mode==='dead'&&age>=reviveAt){reviveAt=Infinity;returnToCamp()}
 const live=session&&round>=0&&!run.history.end;
 chat.hidden=!live||!connected.size||mode!=='play';
 if(chat.hidden&&!chatForm.hidden)openChat(false);
 if(!paused&&(live||!run.history.end&&mode==='play'&&innerWidth>innerHeight)){
  for(let remaining=dt;remaining>0&&!stopped();remaining-=1/90){
   const step=min(remaining,1/90);
   if(mode==='play'||live&&p.hp)tick(step);
   else if(live&&!guest())encounters(step);
   if(!stopped()&&role==='host')for(const i of new Set([...visits.values()].map(v=>v.zone)))if(i!==zone)inSector(i,()=>encounters(step))
  }
  shake=max(0,shake-dt*55);fx=fx.filter(f=>(f.t-=dt)>0);
 }
 if(mode==='chart'&&session&&t>mapTime){
  mapTime=t+350;const last=mapKey;mapParty();
  if(last!==mapKey){const top=scene.scrollTop;panel('chart');scene.scrollTop=top}
 }
 if(mode==='roster'&&t>rosterTime){rosterTime=t+1000;const top=scene.scrollTop;panel('roster');scene.scrollTop=top}
 syncParty(dt);render();drawMarch(dt);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
